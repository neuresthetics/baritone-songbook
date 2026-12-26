#!/usr/bin/env python3
"""Baritone Songbook server. Standard library only, listens on 127.0.0.1 only."""
import gzip, hashlib, json, os, re, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE / "web"
DATA = Path(os.environ.get("SONGBOOK_DATA", HERE / "data"))
SONGS, TRASH, SETTINGS = DATA / "songs", DATA / "trash", DATA / "settings.json"
FILES = {"/": ("index.html", "text/html; charset=utf-8"), "/index.html": ("index.html", "text/html; charset=utf-8"),
         "/app.js": ("app.js", "text/javascript; charset=utf-8"), "/style.css": ("style.css", "text/css; charset=utf-8")}
ID = re.compile(r"/api/songs/([a-z0-9-]{1,64})")
LOCK = threading.Lock()
LIMIT = 1_000_000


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

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    SONGS.mkdir(parents=True, exist_ok=True)
    TRASH.mkdir(exist_ok=True)
    print("Baritone Songbook on http://127.0.0.1:8780", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 8780), Handler).serve_forever()
