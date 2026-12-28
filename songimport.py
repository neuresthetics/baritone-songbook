"""Turns ChordPro and plain-text song sheets into the app's song format. Mirrors src/import.js. Standard library only."""
import io, json, re, zipfile
from xml.etree import ElementTree

CHORDPRO_EXT = {"cho", "chopro", "crd", "pro", "chordpro"}
TEXT_EXT = {"txt", "text", "md", "csv", "tsv"}
DOC_EXT = {"pdf", "docx"}
JSON_EXT = {"json"}
KNOWN_EXT = CHORDPRO_EXT | TEXT_EXT | DOC_EXT | JSON_EXT

SCANNED_NOTE = ("This PDF looks like a scanned page (it has no text layer), so its words and chords could not be read automatically. "
                "Open the PDF beside this song and type or paste the song here, with chords in [brackets].")

DEFAULT_STYLE = {
    "title": {"family": "Verdana", "size": 36, "color": "#000000"},
    "lyrics": {"family": "Verdana", "size": 12, "color": "#000000"},
    "chords": {"family": "Verdana", "size": 12, "color": "#cc0000", "bold": True, "brackets": True, "place": "inline"},
}


def ext_of(name):
    m = re.search(r"\.([a-z0-9]+)$", name or "", re.I)
    return m[1].lower() if m else ""


def title_from_name(name):
    t = re.sub(r"\.[a-z0-9]+$", "", name or "", flags=re.I)
    t = re.sub(r"\s+", " ", t.replace("_", " ")).strip()
    return t or "Imported song"


def decode_text(data):
    if data.startswith(b"\xff\xfe") or data.startswith(b"\xfe\xff"):
        return data.decode("utf-16")
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", errors="replace")


# --- chord recognition (same rules as parseChord in src/music.js, only yes/no matters here) ---
QUALITIES = ["", "m", "min", "-", "7", "m7", "min7", "-7", "maj7", "M7", "Maj7", "6", "m6", "min6", "69", "6/9", "9", "m9", "maj9",
             "add9", "sus", "sus4", "sus2", "7sus4", "7sus", "dim", "dim7", "o", "aug", "+", "5", "m7b5", "11", "13", "7b9", "7#9"]
NOTE_PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def _note_pc(n):
    pc = NOTE_PC[n[0].upper()]
    for a in n[1:]:
        pc += 1 if a == "#" else -1 if a == "b" else 0
    return pc % 12


def parse_chord(name):
    m = re.match(r"^([A-G][#b]?)(.*?)(?:/([A-G][#b]?))?$", str(name or "").strip())
    if not m:
        return False
    q = m[2].replace("\u266f", "#").replace("\u266d", "b")
    return q in QUALITIES or q.replace("(", "").replace(")", "") in QUALITIES


CHORD_TOKEN = re.compile(r"^[A-G][#b]?(?:m|min|maj|M|sus|sus2|sus4|dim|aug|add|\d|[#b+\-°o()]|M)*\d*(?:/[A-G][#b]?)?$")
FILLER = re.compile(r"^(?:\|+|-+|:+|%|\/+|\(|\)|x\d+|\d+x|N\.?C\.?|\*)$", re.I)


def is_chord_line(line):
    words = [w for w in re.sub(r"\[([^\]]*)\]", r"\1", line).strip().split() if w]
    if not words:
        return False
    chords = 0
    for w in words:
        bare = re.sub(r"[|),.]+$", "", re.sub(r"^[|(]+", "", w))
        if FILLER.match(w) or FILLER.match(bare):
            continue
        if CHORD_TOKEN.match(bare) and parse_chord(bare.replace("(", "").replace(")", "")):
            chords += 1
            continue
        return False
    return chords > 0


SECTION = re.compile(r"^(?:(?:verse|chorus|refrain|bridge|intro|outro|ending|tag|interlude|instrumental|solo|pre-?chorus|hook|coda|vamp|breakdown|turnaround|repeat)\b[^\[\]]{0,30}|\d+\.?)\s*:?$", re.I)


def is_section(line):
    t = line.strip()
    return bool(t) and "[" not in t and bool(SECTION.match(t)) and not is_chord_line(t)


def heading(line):
    return re.sub(r":$", "", line.strip()) + ":"


TAB_LINE = re.compile(r"^\s*[A-Ga-g]\s*\|[-0-9|hpbr\/\\~xX()* .\u2013]*[-0-9hpbr\/\\~xX|][-0-9|hpbr\/\\~xX()* .\u2013]*$")


def is_tab_line(line):
    return bool(TAB_LINE.match(line)) and bool(re.search(r"[-|]", line))


def chord_spots(line):
    spots = []
    expanded = line.replace("\t", "        ")
    for m in re.finditer(r"\S+", expanded):
        w = m[0]
        bare = re.sub(r"[|)\],.]+$", "", re.sub(r"^[|(\[]+", "", w))
        if FILLER.match(w) or FILLER.match(bare) or not bare:
            continue
        spots.append((m.start() + w.index(bare[0]), bare.replace("(", "").replace(")", "")))
    return spots


def merge_above(chord_line, lyric):
    spots = chord_spots(chord_line)
    if lyric is None:
        return " ".join("[" + c + "]" for _, c in spots)
    out = lyric.replace("\t", "        ").rstrip()
    for col, c in reversed(spots):
        if col >= len(out):
            out = out.ljust(col) + "[" + c + "]"
        else:
            out = out[:col] + "[" + c + "]" + out[col:]
    return out


def _lines(text):
    return re.sub(r"\r\n?", "\n", text).split("\n")


def chords_above_to_inline(text, tabs=None):
    lines = _lines(text)
    out = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if tabs is not None and is_tab_line(line):
            block = []
            while i < len(lines) and (is_tab_line(lines[i]) or (not lines[i].strip() and i + 1 < len(lines) and is_tab_line(lines[i + 1]))):
                block.append(lines[i].rstrip())
                i += 1
            tabs.append("\n".join(block))
            if not any(l.strip() == "Tab:" for l in out):
                out.append("Tab:")
            continue
        if not re.search(r"\[[^\]]+\]", line) and is_chord_line(line):
            nxt = lines[i + 1] if i + 1 < len(lines) else None
            lyric_next = (nxt is not None and nxt.strip() and not is_chord_line(nxt) and not is_section(nxt)
                          and not re.search(r"\[[^\]]+\]", nxt) and not (tabs is not None and is_tab_line(nxt)))
            if lyric_next:
                out.append(merge_above(line, nxt))
                i += 2
                continue
            out.append(merge_above(line, None))
            i += 1
            continue
        out.append(heading(line) if is_section(line) else line.rstrip())
        i += 1
    return "\n".join(out)


def tidy(body):
    body = "\n".join(l.rstrip() for l in body.split("\n"))
    return re.sub(r"\n{3,}", "\n\n", body).strip()


def tab_map(tabs):
    tabs = [t for t in tabs if t.strip()]
    return {"DGBE": "\n\n".join(tabs)} if tabs else {}


META = re.compile(r"^\s*(title|artist|by|key|written by|words(?: and music)? by)\s*[:\-]\s*(.+)$", re.I)


def parse_text(text, filename=""):
    lines = _lines(text.lstrip("\ufeff"))
    while lines and not lines[0].strip():
        lines.pop(0)
    title, artist, key = "", "", ""

    def looks_like_title(l):
        return l is not None and l.strip() and not is_chord_line(l) and not re.search(r"\[[^\]]+\]", l) and not is_tab_line(l) and len(l.strip()) <= 80

    if lines and META.match(lines[0]):
        pass
    elif lines and looks_like_title(lines[0]) and not is_section(lines[0]):
        title = lines[0].strip()
        lines.pop(0)
        by = next((l for l in lines if l.strip()), None)
        if by and re.match(r"^\s*by\s+\S", by, re.I) and len(by.strip()) < 60:
            artist = re.sub(r"^by\s+", "", by.strip(), flags=re.I)
            lines.remove(by)
    while lines:
        m = META.match(lines[0])
        if not m:
            if not lines[0].strip() and len(lines) > 1 and META.match(lines[1]):
                lines.pop(0)
                continue
            break
        k, v = m[1].lower(), m[2].strip()
        if k == "title":
            title = v
        elif k == "key":
            key = v
        else:
            artist = artist or re.sub(r"^by\s+", "", v, flags=re.I)
        lines.pop(0)
    if not title:
        title = title_from_name(filename)
    tabs = []
    return {"title": title, "artist": artist, "key": key, "body": tidy(chords_above_to_inline("\n".join(lines), tabs)), "tabs": tab_map(tabs)}


DIRECTIVE = re.compile(r"^\s*\{\s*([^:}]+?)\s*(?::\s*(.*?))?\s*\}\s*$")
ENV = {"soc": "Chorus", "chorus": "Chorus", "sov": "Verse", "verse": "Verse", "sob": "Bridge", "bridge": "Bridge",
       "start_of_chorus": "Chorus", "start_of_verse": "Verse", "start_of_bridge": "Bridge"}
ENV_END = {"eoc", "end_of_chorus", "eov", "end_of_verse", "eob", "end_of_bridge"}
TAB_START = {"sot", "start_of_tab", "start_of_grid", "sog"}
TAB_END = {"eot", "end_of_tab", "end_of_grid", "eog"}


def parse_chordpro(text, filename=""):
    songs = []

    def start():
        cur = {"title": "", "artist": "", "credit": "", "key": "", "capo": "", "body": [], "tabs": [], "tab": None, "meta": None}
        songs.append(cur)
        return cur

    cur = start()
    for raw in _lines(text.lstrip("\ufeff")):
        d = DIRECTIVE.match(raw)
        if d:
            name, v = d[1].lower().replace("-", "_"), (d[2] or "").strip()
            if cur["tab"] is not None and name not in TAB_END:
                cur["tab"].append(raw)
                continue
            if name in ("new_song", "ns"):
                if cur["title"] or cur["body"]:
                    cur = start()
                continue
            if name in ("title", "t"):
                cur["title"] = v
            elif name == "artist":
                cur["artist"] = v
            elif name in ("subtitle", "st", "su"):
                if not cur["artist"]:
                    cur["artist"] = v
                else:
                    cur["body"].append("(" + v + ")")
            elif name == "composer":
                cur["credit"] = v
            elif name == "key":
                cur["key"] = v
            elif name == "capo":
                cur["capo"] = v
            elif name in ("comment", "c", "comment_italic", "ci", "comment_box", "cb"):
                if v:
                    cur["body"].append(heading(v) if is_section(v) or v.endswith(":") else "(" + v + ")")
            elif name in ENV:
                cur["body"].append(heading(v or ENV[name]))
            elif name in ENV_END:
                pass
            elif name == "x_songbook":
                try:
                    from urllib.parse import unquote
                    cur["meta"] = json.loads(unquote(v))
                except ValueError:
                    pass
            elif name in TAB_START:
                cur["tab"] = []
                if v:
                    cur["body"].append(heading(v))
            elif name in TAB_END:
                if cur["tab"]:
                    cur["tabs"].append(re.sub(r"^\n+|\n+$", "", "\n".join(cur["tab"])))
                cur["tab"] = None
            continue
        if re.match(r"^\s*#", raw):
            continue
        if cur["tab"] is not None:
            cur["tab"].append(raw)
            continue
        cur["body"].append(raw)
    if cur["tab"]:
        cur["tabs"].append("\n".join(cur["tab"]))
    out = []
    for i, s in enumerate(songs):
        if i and not s["title"] and not any(l.strip() for l in s["body"]):
            continue
        body = tidy(chords_above_to_inline("\n".join(s["body"]), s["tabs"]))
        capo = "Capo " + s["capo"] if s["capo"] and s["capo"] != "0" else ""
        song = {"title": s["title"] or title_from_name(filename), "artist": s["artist"], "credit": s["credit"], "key": s["key"],
                "body": tidy("\n\n".join(x for x in (capo, body) if x)), "tabs": tab_map(s["tabs"])}
        if isinstance(s["meta"], dict):
            song["meta"] = s["meta"]
        out.append(song)
    return out


def parse_file(filename, text, pdf=False):
    ext = ext_of(filename)
    if pdf and not text.strip():
        return [{"title": title_from_name(filename), "artist": "", "credit": "", "key": "", "body": SCANNED_NOTE, "tabs": {}, "scanned": True}]
    chordpro = ext in CHORDPRO_EXT or (not pdf and bool(re.search(r"^\s*\{\s*(title|t|new_song|ns)\s*[:}]", text, re.I | re.M)))
    if chordpro:
        return [restore_meta(p, text) for p in parse_chordpro(text, filename)]
    return [{"credit": "", **parse_text(text, filename)}]


def docx_text(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        xml = z.read("word/document.xml")
    W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    root = ElementTree.fromstring(xml)
    paras = []
    for p in root.iter(W + "p"):
        s = []
        for node in p.iter():
            if node.tag == W + "t":
                s.append(node.text or "")
            elif node.tag == W + "tab":
                s.append("\t")
            elif node.tag in (W + "br", W + "cr"):
                s.append("\n")
        paras.append("".join(s))
    return "\n".join(paras)


def norm(s):
    return re.sub(r"[\W_]+", " ", str(s or "").lower()).strip()


def dup_key(song):
    # \W is Unicode-aware for str, but keeps underscore; strip underscores too, like the browser's [^\p{L}\p{N}]
    return norm(song.get("title")) + "\u0000" + norm(song.get("artist"))


def slug_id(title, taken):
    import unicodedata
    t = unicodedata.normalize("NFKD", str(title or ""))
    t = "".join(c for c in t if not unicodedata.combining(c)).lower().replace("'", "").replace("\u2019", "")
    base = re.sub(r"-+$", "", re.sub(r"^-+|-+$", "", re.sub(r"[^a-z0-9]+", "-", t))[:56]) or "song"
    sid, n = base, 2
    while sid in taken:
        sid = base + "-" + str(n)
        n += 1
    taken.add(sid)
    return sid


TUNING_IDS = {"D-G-B-E": "DGBE", "G-C-E-A": "GCEA", "C-G-E-A": "CGEA"}


def restore_meta(p, text):
    """Applies the app's own {x_songbook} data and a tab label like {start_of_tab: G-C-E-A}. Mirrors restoreMeta in src/import.js."""
    out = dict(p)
    label = re.search(r"\{\s*(?:start_of_tab|sot)\s*:\s*([^}]+?)\s*\}", text or "", re.I)
    labelled = TUNING_IDS.get(label[1].strip().upper()) if label else None
    if labelled and out.get("tabs") and not p.get("meta"):
        out["tabs"] = {labelled: next(iter(out["tabs"].values()))}
    if labelled and not p.get("meta"):
        out["tuning"] = labelled
    m = p.get("meta")
    out.pop("meta", None)
    if isinstance(m, dict):
        if m.get("tuning") in ("DGBE", "GCEA", "CGEA"):
            out["tuning"] = m["tuning"]
        if isinstance(m.get("tabs"), dict):
            out["tabs"] = m["tabs"]
        if isinstance(m.get("intro"), list):
            out["intro"] = m["intro"]
        if isinstance(m.get("style"), dict):
            out["style"] = m["style"]
        if m.get("favorite") is True:
            out["favorite"] = True
        out["meta"] = True  # tells the importer this item carries the app's own data
    return out
