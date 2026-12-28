#!/usr/bin/env python3
"""API checks for bulk import: POST /api/import and the inbox folder. Starts its own server on a free port with a temporary data folder.
Usage: python3 tests/import_api.py"""
import json, os, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
H = {"X-Songbook": "1", "Content-Type": "application/json"}
passed = 0


def ok(name, cond, detail=""):
    global passed
    if not cond:
        print("FAIL", name, detail)
        sys.exit(1)
    passed += 1
    print("ok", name)


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


class Server:
    def __init__(self, data):
        self.data, self.port = data, free_port()
        self.p = subprocess.Popen([sys.executable, str(ROOT / "server.py")], env={**os.environ, "SONGBOOK_DATA": str(data), "SONGBOOK_PORT": str(self.port)},
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{self.port}/api/health", timeout=1); return
            except Exception:
                time.sleep(0.1)
        raise SystemExit("server did not start: " + self.p.stdout.read())

    def call(self, method, path, body=None, headers=H):
        data = None if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode())
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}" + path, method=method, data=data, headers=headers)
        try:
            with urllib.request.urlopen(req) as r:
                raw = r.read()
                return r.status, json.loads(raw) if r.headers.get_content_type() == "application/json" else raw
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def songs(self):
        return {s["id"]: s for s in self.call("GET", "/api/songs")[1]["songs"]}

    def stop(self):
        self.p.terminate(); self.p.wait(5)


def pdf_bytes(lines):
    cw = 7.2
    content = "".join(f"BT /F1 12 Tf {72 + c * cw} {y} Td ({t}) Tj ET\n" for c, y, t in lines)
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            f"<< /Length {len(content)} >>\nstream\n{content}endstream", "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>"]
    out, offs = "%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offs.append(len(out)); out += f"{i} 0 obj\n{o}\nendobj\n"
    x = len(out)
    out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n" + "".join(f"{o:010d} 00000 n \n" for o in offs)
    out += f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF\n"
    return out.encode("latin-1")


tmp = Path(tempfile.mkdtemp(prefix="songbook-import-"))
data = tmp / "data"
(data / "inbox").mkdir(parents=True)
# inbox files waiting before the first start are imported on start
(data / "inbox" / "kettle.cho").write_text("{title: Kettle Song}\n{artist: Test Band}\n{start_of_verse}\n[C]Boil the [G]water\n{end_of_verse}\n")
(data / "inbox" / "notes.txt").write_text("Porch Song\n\nG      D\nSit on the porch\n")
srv = Server(data)
try:
    songs = srv.songs()
    ok("inbox files are imported when the server starts", "kettle-song" in songs and "porch-song" in songs, list(songs))
    ok("inbox ChordPro keeps its tab-free body and artist", songs["kettle-song"]["artist"] == "Test Band" and songs["kettle-song"]["body"] == "Verse:\n[C]Boil the [G]water", songs["kettle-song"])
    ok("inbox chords-above text becomes inline chords", songs["porch-song"]["body"] == "[G]Sit on [D]the porch", songs["porch-song"]["body"])
    imported = sorted(p.name for p in (data / "inbox" / "imported").iterdir())
    ok("imported inbox files move to inbox/imported", imported == ["kettle.cho", "notes.txt"] and not list((data / "inbox").glob("*.cho")), imported)
    ok("imported songs get the standard style", songs["kettle-song"]["style"]["chords"]["color"] == "#cc0000" and songs["kettle-song"]["tuning"] == "DGBE")

    ok("POST /api/import needs the app header", srv.call("POST", "/api/import", [], headers={"Content-Type": "application/json"})[0] == 403)
    ok("POST /api/import/inbox needs the app header", srv.call("POST", "/api/import/inbox", None, headers={})[0] == 403)

    cho = "{title: Lantern Song}\n{artist: Made Up}\n{key: G}\n[G]Little [C]lantern\n"
    r = srv.call("POST", "/api/import", [cho, {"filename": "river.txt", "text": "River Morning\nby Nobody\n\nG   C\nRow the boat"},
                                         {"id": "native-1", "title": "Native Song", "artist": "", "body": "[D]native", "tuning": "GCEA", "style": {}}])[1]
    ok("a JSON array of raw ChordPro, text and native songs imports", r["added"] == 3 and [x["status"] for x in r["results"]] == ["added"] * 3, r)
    songs = srv.songs()
    ok("native songs keep their id and tuning", songs.get("native-1", {}).get("tuning") == "GCEA", list(songs))
    ok("native songs with an empty style get the standard style", songs["native-1"]["style"].get("title", {}).get("size") == 36)

    r = srv.call("POST", "/api/import", {"songs": [{"title": "lantern  song!", "artist": "MADE UP", "body": "changed"}, cho]})[1]
    ok("duplicates by title + artist are skipped by default", r["skipped"] == 2 and r["added"] == 0, r)
    ok("skip leaves the saved song alone", srv.songs()["lantern-song"]["body"] == "[G]Little [C]lantern")

    r = srv.call("POST", "/api/import", {"songs": [{"title": "Lantern Song", "artist": "Made Up", "body": "[G]new words", "favorite": True}], "onDuplicate": "overwrite"})[1]
    s = srv.songs()["lantern-song"]
    ok("onDuplicate overwrite replaces the song and keeps its id", r["overwritten"] == 1 and s["body"] == "[G]new words" and s["id"] == "lantern-song", r)

    r = srv.call("POST", "/api/import?onDuplicate=overwrite", [{"filename": "two.cho", "chordpro": "{title: Twin}\n[G]a\n{new_song}\n{title: Twin Two}\n[C]b\n"}])[1]
    ids = [x["id"] for x in r["results"]]
    ok("{new_song} makes two songs, and each gets its own id", r["added"] == 2 and ids == ["twin", "twin-two"], r)

    r = srv.call("POST", "/api/import", [{"title": "Twin", "artist": "Other", "body": "x"}, 42, {"filename": "bad.json", "text": "{not json"}])[1]
    ok("same title with a different artist is not a duplicate", r["results"][0]["status"] == "added" and r["results"][0]["id"] == "twin-2", r)
    ok("bad items are reported one by one and do not stop the rest", [x["status"] for x in r["results"]] == ["added", "error", "error"], r)

    big = [{"title": f"Bulk {i}", "body": "[G]" + "la " * 400} for i in range(1200)]
    payload = json.dumps(big).encode()
    r = srv.call("POST", "/api/import", payload)[1]
    ok("a bulk payload over the old 1 MB limit imports", len(payload) > 1_000_000 and r["added"] == 1200, (len(payload), r.get("added")))

    ok("bad JSON is a 400", srv.call("POST", "/api/import", b"[nope")[0] == 400)
    ok("bad onDuplicate is a 400", srv.call("POST", "/api/import", {"songs": [], "onDuplicate": "merge"})[0] == 400)

    # inbox while running
    (data / "inbox" / "kettle.cho").write_text(cho.replace("Lantern", "Kettle").replace("Made Up", "Test Band"))
    (data / "inbox" / "broken.json").write_text("{oops")
    (data / "inbox" / "scan.pdf").write_bytes(pdf_bytes([]))
    (data / "inbox" / "orchard.pdf").write_bytes(pdf_bytes([(0, 740, "Orchard Song"), (0, 700, "G            C"), (0, 686, "Apples       falling down")]))
    r = srv.call("POST", "/api/import/inbox")[1]
    by_file = {x.get("file"): x for x in r["results"]}
    ok("POST /api/import/inbox imports new files", r["files"] == 4, r)
    ok("inbox duplicate is skipped", by_file["kettle.cho"]["status"] == "skipped", by_file.get("kettle.cho"))
    ok("unreadable inbox file is reported", by_file["broken.json"]["status"] == "error", by_file.get("broken.json"))
    if subprocess.run(["sh", "-c", "command -v pdftotext"], capture_output=True).returncode == 0:
        ok("inbox PDF text layer is read with pdftotext", by_file["orchard.pdf"]["status"] == "added" and "[G]Apples" in srv.songs()["orchard-song"]["body"], by_file.get("orchard.pdf"))
        ok("inbox scanned PDF becomes a placeholder song", "scanned" in by_file["scan.pdf"].get("note", ""), by_file.get("scan.pdf"))
    else:
        print("skip PDF inbox checks: pdftotext not installed")
    ok("failed inbox files move to inbox/imported/failed", (data / "inbox" / "imported" / "failed" / "broken.json").exists())
    ok("a repeated inbox name does not overwrite the earlier copy", (data / "inbox" / "imported" / "kettle-2.cho").exists(), sorted(p.name for p in (data / "inbox" / "imported").iterdir()))

    r = srv.call("POST", "/api/import/inbox?onDuplicate=overwrite")[1]
    ok("an empty inbox imports nothing", r["files"] == 0 and r["added"] == 0, r)

    for path in ("/pdfjs/pdf.min.mjs", "/pdfjs/pdf.worker.min.mjs"):
        code, body = srv.call("GET", path)
        ok(f"{path} is served from the app itself", code == 200 and len(body) > 100000, code)
finally:
    srv.stop()
print(f"all {passed} import API checks passed")
