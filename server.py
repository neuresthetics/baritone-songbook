#!/usr/bin/env python3
"""Baritone Songbook server. Standard library only, listens on 127.0.0.1 only."""
import gzip, hashlib, json, os, re, shutil, subprocess, sys, tempfile, threading, time
from urllib.parse import parse_qs
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import songimport

HERE = Path(__file__).resolve().parent
WEB = HERE / "web"
DATA = Path(os.environ.get("SONGBOOK_DATA", HERE / "data"))
SONGS, TRASH, SETTINGS = DATA / "songs", DATA / "trash", DATA / "settings.json"
INBOX, IMPORTED = DATA / "inbox", DATA / "inbox" / "imported"
FILES = {"/": ("index.html", "text/html; charset=utf-8"), "/index.html": ("index.html", "text/html; charset=utf-8"),
         "/app.js": ("app.js", "text/javascript; charset=utf-8"), "/scheme.js": ("scheme.js", "text/javascript; charset=utf-8"), "/style.css": ("style.css", "text/css; charset=utf-8"),
         # pdf.js, bundled locally and loaded only when a PDF is imported
         "/pdfjs/pdf.min.mjs": ("pdfjs/pdf.min.mjs", "text/javascript; charset=utf-8"),
         "/pdfjs/pdf.worker.min.mjs": ("pdfjs/pdf.worker.min.mjs", "text/javascript; charset=utf-8"),
         "/pdfjs/LICENSE.txt": ("pdfjs/LICENSE.txt", "text/plain; charset=utf-8")}
ID = re.compile(r"/api/songs/([a-z0-9-]{1,64})")
LOCK = threading.Lock()
LIMIT = 1_000_000
IMPORT_LIMIT = 50_000_000  # bulk imports can carry a whole collection
PORT = int(os.environ.get("SONGBOOK_PORT", "8780"))  # tests can pick another port; the app itself uses 8780
ID_OK = re.compile(r"[a-z0-9-]{1,64}")


def read_songs():
    songs = []
    for f in sorted(SONGS.glob("*.json")):
        try:
            songs.append(json.loads(f.read_text("utf-8")))
        except ValueError:
            print("skipped unreadable song", f, file=sys.stderr)
    return songs


def write_song(song):
    fd, tmp = tempfile.mkstemp(dir=SONGS, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(song, f, ensure_ascii=False, indent=1)
    os.replace(tmp, SONGS / f"{song['id']}.json")
    (DATA / ".used").touch()


def pdf_text(path):
    """Text layer of a PDF via pdftotext (poppler), keeping columns. None when pdftotext is not installed."""
    exe = shutil.which("pdftotext")
    if not exe:
        return None
    try:
        r = subprocess.run([exe, "-layout", "-enc", "UTF-8", str(path), "-"], capture_output=True, timeout=120)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else ""


def items_from_file(name, data):
    """One inbox file -> parsed songs (or native songs from JSON). Raises ValueError for unreadable files."""
    ext = songimport.ext_of(name)
    if ext == "json":
        obj = json.loads(songimport.decode_text(data))
        if isinstance(obj, dict) and isinstance(obj.get("songs"), list):
            obj = obj["songs"]
        return obj if isinstance(obj, list) else [obj]
    if ext == "pdf":
        with tempfile.NamedTemporaryFile(suffix=".pdf") as t:
            t.write(data)
            t.flush()
            text = pdf_text(t.name)
        if text is None:
            raise ValueError("PDF import on the server needs pdftotext (poppler-utils). Or import the PDF with the Import button in the app.")
        return songimport.parse_file(name, text, pdf=True)
    if ext == "docx":
        return songimport.parse_file(name, songimport.docx_text(data))
    return songimport.parse_file(name, songimport.decode_text(data))


def items_from_text(name, text):
    if songimport.ext_of(name) == "json":
        return items_from_file(name, text.encode())
    return songimport.parse_file(name, text)


def import_items(items, mode):
    """Adds songs, matching duplicates by title + artist. mode: 'skip' (default) or 'overwrite'. Caller holds LOCK."""
    by_key = {}
    for s in read_songs():
        by_key.setdefault(songimport.dup_key(s), s)
    taken = {f.stem for f in SONGS.glob("*.json")} | {f.name.split(".")[0] for f in TRASH.glob("*.json")}
    results = []
    for i, item in enumerate(items):
        source = None
        try:
            if isinstance(item, str):
                parsed = songimport.parse_file("", item)
            elif isinstance(item, dict) and isinstance(item.get("body"), str) and isinstance(item.get("title"), str):
                parsed = [item]  # a native song, as saved by the app
            elif isinstance(item, dict) and any(isinstance(item.get(k), str) for k in ("text", "chordpro", "content")):
                text = next(item[k] for k in ("text", "chordpro", "content") if isinstance(item.get(k), str))
                name = str(item.get("filename") or item.get("name") or ("song.cho" if "chordpro" in item else ""))
                source = name or None
                parsed = items_from_text(name, text)
            elif isinstance(item, dict) and isinstance(item.get("title"), str):
                parsed = [{**item, "body": ""}]
            else:
                raise ValueError("not a song, ChordPro or text")
        except Exception as e:  # one bad item never stops the rest
            results.append({"index": i, "status": "error", "error": str(e) or "could not read"})
            continue
        for p in parsed:
            res = {"index": i}
            if source:
                res["file"] = source
            try:
                title = str(p.get("title") or "").strip() or "Imported song"
                body = p.get("body", "")
                if not isinstance(body, str):
                    raise ValueError("body must be text")
                artist = p.get("artist") if isinstance(p.get("artist"), str) else ""
                key = songimport.dup_key({"title": title, "artist": artist})
                old = by_key.get(key)
                res.update({"title": title, "artist": artist})
                if p.get("scanned"):
                    res["note"] = "scanned PDF: added as a placeholder"
                if old is not None and mode != "overwrite":
                    res.update({"status": "skipped", "id": old.get("id"), "reason": "already in the songbook (same title and artist)"})
                    results.append(res)
                    continue
                if old is not None:
                    song = {**old}
                    for k in (("credit", "key", "tabs", "tuning", "intro", "style", "favorite") if p.get("meta") else ("credit", "key", "tabs")):
                        if k in p:
                            song[k] = p[k]
                    if p.get("meta"):
                        for k in ("intro", "favorite"):
                            if k not in p:
                                song.pop(k, None)
                    res["status"] = "overwritten"
                else:
                    want = p.get("id")
                    if isinstance(want, str) and ID_OK.fullmatch(want) and want not in taken:
                        sid = want
                        taken.add(sid)
                    else:
                        sid = songimport.slug_id(title, taken)
                    song = {"id": sid,
                            "credit": p.get("credit") if isinstance(p.get("credit"), str) else "",
                            "key": p.get("key") if isinstance(p.get("key"), str) else "",
                            "tuning": p.get("tuning") if p.get("tuning") in ("DGBE", "GCEA", "CGEA") else "DGBE",
                            "tabs": p.get("tabs") if isinstance(p.get("tabs"), dict) else {},
                            "style": p.get("style") if isinstance(p.get("style"), dict) and p["style"] else json.loads(json.dumps(songimport.DEFAULT_STYLE))}
                    if isinstance(p.get("favorite"), bool):
                        song["favorite"] = p["favorite"]
                    if isinstance(p.get("intro"), list):
                        song["intro"] = p["intro"]
                    res["status"] = "added"
                song.update({"title": title, "artist": artist, "body": body, "updatedAt": int(time.time() * 1000)})
                for k in ("title", "artist", "body", "tuning"):
                    if not isinstance(song.get(k), str):
                        raise ValueError(k + " must be text")
                if not isinstance(song.get("style"), dict):
                    song["style"] = json.loads(json.dumps(songimport.DEFAULT_STYLE))
                if not isinstance(song.get("tabs"), dict):
                    song["tabs"] = {}
                write_song(song)
                by_key[key] = song
                res["id"] = song["id"]
            except Exception as e:
                res.update({"status": "error", "error": str(e) or "could not save"})
            results.append(res)
    counts = {k: sum(1 for r in results if r["status"] == k) for k in ("added", "overwritten", "skipped", "error")}
    return {"ok": True, "onDuplicate": mode, **counts, "results": results}


def import_inbox(mode):
    """Imports every song file in data/inbox, then moves it to data/inbox/imported (or imported/failed)."""
    INBOX.mkdir(parents=True, exist_ok=True)
    IMPORTED.mkdir(exist_ok=True)
    files = sorted(f for f in INBOX.iterdir() if f.is_file() and not f.name.startswith(".") and songimport.ext_of(f.name) in songimport.KNOWN_EXT)
    results = []
    for f in files:
        try:
            r = import_items(items_from_file(f.name, f.read_bytes()), mode)
            for x in r["results"]:
                x["file"] = f.name
            results.extend(r["results"])
            failed = r["error"] > 0 and not (r["added"] or r["overwritten"] or r["skipped"])
        except Exception as e:
            results.append({"file": f.name, "status": "error", "error": str(e) or "could not read"})
            failed = True
        dest_dir = IMPORTED / "failed" if failed else IMPORTED
        dest_dir.mkdir(exist_ok=True)
        dest, n = dest_dir / f.name, 2
        while dest.exists():
            dest = dest_dir / f"{f.stem}-{n}{f.suffix}"
            n += 1
        shutil.move(str(f), str(dest))
    counts = {k: sum(1 for r in results if r["status"] == k) for k in ("added", "overwritten", "skipped", "error")}
    return {"ok": True, "onDuplicate": mode, "files": len(files), **counts, "results": results}


def mode_of(query, body=None):
    m = body.get("onDuplicate", body.get("on_duplicate")) if isinstance(body, dict) else None
    if m is None:
        m = (parse_qs(query).get("onDuplicate") or [None])[0]
    m = str(m or "skip").lower()
    if m not in ("skip", "overwrite"):
        raise ValueError("onDuplicate must be skip or overwrite")
    return m


class Handler(BaseHTTPRequestHandler):
    timeout = 30

    def reply(self, code, body, kind="application/json", extra=()):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        for k, v in (("Content-Type", kind), ("Content-Length", str(len(data))), ("Cache-Control", "no-cache"),
                     ("X-Content-Type-Options", "nosniff"), ("Content-Security-Policy",
                      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'"), *extra):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in FILES:
            name, kind = FILES[path]
            body = (WEB / name).read_bytes()
            tag = '"' + hashlib.sha256(body).hexdigest()[:20] + '"'
            if self.headers.get("If-None-Match", "").removeprefix("W/") == tag:
                self.send_response(304)
                self.send_header("ETag", tag)
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                return None
            extra = [("ETag", tag), ("Vary", "Accept-Encoding")]
            if "gzip" in self.headers.get("Accept-Encoding", ""):
                body = gzip.compress(body, 6)
                extra.append(("Content-Encoding", "gzip"))
            return self.reply(200, body, kind, extra)
        if path == "/api/health":
            return self.reply(200, {"ok": True, "app": "baritone-songbook"})
        if path == "/api/settings":
            with LOCK:
                try:
                    return self.reply(200, {"settings": json.loads(SETTINGS.read_text("utf-8"))})
                except (OSError, ValueError):
                    return self.reply(200, {"settings": None})
        if path == "/api/songs":
            songs = []
            with LOCK:
                for f in sorted(SONGS.glob("*.json")):
                    try:
                        songs.append(json.loads(f.read_text("utf-8")))
                    except ValueError:
                        print("skipped unreadable song", f, file=sys.stderr)
                return self.reply(200, {"songs": songs, "fresh": not (DATA / ".used").exists(),
                                        "trashed": sorted({f.name.split(".")[0] for f in TRASH.glob("*.json")})})
        self.reply(404, {"error": "not found"})

    do_HEAD = do_GET

    def target(self):
        # A page on another site can't send this header without permission, which this server never gives.
        m = ID.fullmatch(self.path)
        if not m or self.headers.get("X-Songbook") != "1":
            self.close_connection = True
            self.reply(403 if m else 404, {"error": "refused"})
            return None
        return m[1]

    def do_PUT(self):
        if self.path == "/api/settings":
            return self.put_settings()
        sid = self.target()
        if not sid:
            return
        try:
            size = int(self.headers.get("Content-Length", ""))
            if not 0 < size <= LIMIT:
                raise ValueError
            song = json.loads(self.rfile.read(size))
            if not isinstance(song, dict) or song.get("id") != sid or not all(isinstance(song.get(k), str) for k in ("title", "artist", "body", "tuning")) or not isinstance(song.get("style"), dict):
                raise ValueError
        except ValueError:
            self.close_connection = True
            return self.reply(400, {"error": "bad song"})
        with LOCK:
            if song.get("updatedAt") == 0 and (SONGS / f"{sid}.json").exists():
                return self.reply(200, {"ok": True})  # an untouched starter never replaces a saved song
            fd, tmp = tempfile.mkstemp(dir=SONGS, suffix=".tmp")
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(song, f, ensure_ascii=False, indent=1)
            os.replace(tmp, SONGS / f"{sid}.json")
            (DATA / ".used").touch()
        self.reply(200, {"ok": True})

    def put_settings(self):
        # Shared defaults (default song style, left-handed diagrams, finger numbers) so every device sees the same.
        if self.headers.get("X-Songbook") != "1":
            self.close_connection = True
            return self.reply(403, {"error": "refused"})
        try:
            size = int(self.headers.get("Content-Length", ""))
            if not 0 < size <= 100_000:
                raise ValueError
            st = json.loads(self.rfile.read(size))
            if not isinstance(st, dict) or not isinstance(st.get("updatedAt", 0), (int, float)):
                raise ValueError
            if st.get("style") is not None and not isinstance(st["style"], dict):
                raise ValueError
            if any(k in st and not isinstance(st[k], bool) for k in ("leftHanded", "fingers")):
                raise ValueError
        except ValueError:
            self.close_connection = True
            return self.reply(400, {"error": "bad settings"})
        with LOCK:
            fd, tmp = tempfile.mkstemp(dir=DATA, suffix=".tmp")
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(st, f, ensure_ascii=False, indent=1)
            os.replace(tmp, SETTINGS)
        self.reply(200, {"ok": True})

    def do_DELETE(self):
        sid = self.target()
        if not sid:
            return
        with LOCK:
            f = SONGS / f"{sid}.json"
            if f.exists():
                os.replace(f, TRASH / f"{sid}.{int(time.time())}.json")
            (DATA / ".used").touch()
        self.reply(200, {"ok": True})


    def do_POST(self):
        path, _, query = self.path.partition("?")
        if path not in ("/api/import", "/api/import/inbox"):
            self.close_connection = True
            return self.reply(404, {"error": "not found"})
        if self.headers.get("X-Songbook") != "1":
            self.close_connection = True
            return self.reply(403, {"error": "refused", "hint": "send the header X-Songbook: 1"})
        try:
            size = int(self.headers.get("Content-Length") or "0")
            if size > IMPORT_LIMIT:
                self.close_connection = True
                return self.reply(413, {"error": "too large", "limit": IMPORT_LIMIT})
            raw = self.rfile.read(size) if size > 0 else b""
            body = json.loads(raw) if raw.strip() else None
            mode = mode_of(query, body)
        except ValueError as e:
            self.close_connection = True
            return self.reply(400, {"error": "bad request: " + (str(e) or "not JSON")})
        if path == "/api/import/inbox":
            with LOCK:
                return self.reply(200, import_inbox(mode))
        if isinstance(body, dict) and isinstance(body.get("songs"), list):
            items = body["songs"]
        elif isinstance(body, list):
            items = body
        elif isinstance(body, (dict, str)):
            items = [body]
        else:
            return self.reply(400, {"error": "send a JSON array of songs, or {\"songs\": [...], \"onDuplicate\": \"skip\"}"})
        with LOCK:
            return self.reply(200, import_items(items, mode))

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    SONGS.mkdir(parents=True, exist_ok=True)
    TRASH.mkdir(exist_ok=True)
    INBOX.mkdir(exist_ok=True)
    if any(f.is_file() and songimport.ext_of(f.name) in songimport.KNOWN_EXT for f in INBOX.iterdir()):
        with LOCK:
            r = import_inbox("skip")
        print(f"Inbox: {r['files']} file(s), {r['added']} added, {r['overwritten']} overwritten, {r['skipped']} skipped, {r['error']} failed", flush=True)
    print(f"Baritone Songbook on http://127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
