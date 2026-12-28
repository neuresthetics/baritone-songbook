# Baritone Ukulele Songbook

A friendly songbook for **baritone and soprano ukulele**. Each song is an 8.5×11 Letter sheet with inline red bracketed chords, and a pair of chord diagrams on the right: soprano (or standard ukulele) beside baritone.

**Setting this up for someone?** Hand their Grok Bot this file and the repo link, and point it at **[SETUP_GUIDE_FOR_GROK_BOT.md](SETUP_GUIDE_FOR_GROK_BOT.md)**. That guide walks a Grok Bot through asking which computer they have, installing Python, starting the app, optional auto-start, optional iPad or iPhone use, backups, PDFs, and a Bluetooth foot pedal. The second half is the technical schematic for customizing the app later.

Repo: https://github.com/neuresthetics/baritone-songbook

## What it does

- 8.5×11 Letter sheets, with chords inline in red brackets (or above the lyrics).
- Right-side chord diagrams in two columns: Soprano / standard ukulele and Baritone.
- 822 verified chord shapes across three 4-string tunings: **D-G-B-E** (baritone), **G-C-E-A** (standard ukulele), and **C-G-E-A**.
- Tuning-aware intro tabs.
- **Export PDF**: phones and tablets get the share sheet (Save to Files, Print, AirDrop); computers download the file. **Print** is there too.
- Extra exports: ChordPro (`.cho`), lyrics only (`.txt`), and a lyrics-only PDF. A hidden ChordPro copy of the open song is on the page for OnSong.
- Song list with search, a unique-chord count on each song, filters by key and maximum chord count, favourites, and sorting by title, artist, fewest chords, or recently updated.
- Find & Replace in the editor.
- Save the current fonts and layout as the default style, shared across devices, and reset a song back to that default.
- Left-handed (mirrored) chord diagrams, and optional finger numbers 1–4 on the dots. Both show on screen, in print, and in Export PDF.
- Auto-scroll, zoom, and keyboard or Bluetooth foot-pedal shortcuts.
- Tablets and phones open on the sheet alone, with the song list and editor tucked away until you ask for them.
- Songs and shared settings sync through the small local server, and deleted songs go to a trash folder instead of being erased.
- **Import songs** from ChordPro, plain text, Word (.docx) and PDF files, several at once, with the Import button or by drag-and-drop.

Starter songs: *Amazing Grace* (public domain) and *The Dance* as a chord-chart template with blank lyric lines.

## Quick start

The browser app is already built in `web/`, so **you do not need Node.js just to use it**. You need **Python 3**.

```bash
git clone https://github.com/neuresthetics/baritone-songbook.git
cd baritone-songbook
python3 server.py
```

Then open http://127.0.0.1:8780 and bookmark it.

On Windows, if `python3` is not found, use `py -3 server.py`.

The server listens only on this computer (`127.0.0.1`). It does not open the songbook to the internet.

### Where songs are saved

By default, saved songs live in a `data/` folder next to `server.py`:

- `data/songs/` — one JSON file per song
- `data/trash/` — deleted songs
- `data/settings.json` — shared default style, left-handed diagrams, and finger numbers

To keep that folder somewhere else:

```bash
SONGBOOK_DATA="$HOME/baritone-songbook-data" python3 server.py
```

On Windows PowerShell:

```powershell
$env:SONGBOOK_DATA = "$HOME\baritone-songbook-data"
py -3 server.py
```

Back up the `data/` folder (or whatever `SONGBOOK_DATA` points at) to keep the songs.

## Import songs

Use **Import songs…** at the bottom of the song list, or drag files onto the page. You can pick several files at once. Imported songs are saved with the rest of the songbook.

| File | What happens |
|---|---|
| ChordPro (`.cho`, `.chopro`, `.crd`, `.pro`, `.chordpro`) | Directives such as `{title}`, `{artist}`, `{key}`, `{comment}`, `{start_of_chorus}` and `{start_of_tab}` are read. `{new_song}` splits one file into several songs. |
| Plain text (`.txt`, `.md`), including text exported from Google Docs or Word | Chords already in `[brackets]` stay inline. Chords written on a line above the lyrics are moved into the lyrics at the same column. A first line that looks like a title becomes the title, and a `by …` line becomes the artist. |
| Word (`.docx`) | The document text is read the same way as plain text. |
| PDF with a text layer | The text is read in the browser, keeping columns, then treated like plain text. |
| Scanned PDF (no text layer) | A placeholder song is added, named after the file, with a note saying the page could not be read. Type or paste the song into it. |

If a song with the same title and artist is already in the songbook, the import leaves it alone and says so. The results list then offers to import those songs again and replace the old copies.

A ChordPro file exported by this app also carries the song's tuning, its own tabs, the written intro melody, style and favourite, so exporting a song as ChordPro and importing it again gives the same song back. Other ChordPro programs ignore that extra information.

Tab lines (such as `D|--0--2--|`) are kept as the song's baritone intro tab.

## Run your own copy

This songbook is free, open-source software. You can fork (copy) the repository and run your own Baritone Songbook on your own computer, shared with your own devices over your own Tailscale. Your own Grok Bot can set it up for you, or you can follow the steps below yourself. The same note is in the app, under **Run your own copy** at the bottom of the song list and in the **?** help.

- Repository: https://github.com/neuresthetics/baritone-songbook
- Setup guide for a Grok Bot: https://github.com/neuresthetics/baritone-songbook/blob/main/SETUP_GUIDE_FOR_GROK_BOT.md

To move songs from one copy to another, export each song as ChordPro (`.cho`) with the arrow beside **Export PDF**, then use **Import songs…** in the other copy. For a whole collection, see bulk-loading below.

## Works without Grok Bot

Yes. Once it is installed, the songbook keeps working if you stop using Grok Bot, or never use one.

- The app is plain HTML, JavaScript and CSS plus a small Python server. It runs on your own computer.
- It makes no calls to Grok Bot, Cursor, or any other online service. There is no account, no sign-in, and no analytics.
- Every file it needs is included: the PDF reader used by Import is bundled in `web/pdfjs/`, and the fonts are the ones already on your computer (Verdana and the other listed fonts), with nothing downloaded.
- It works with the internet disconnected. Your songs stay in the `data/` folder on your computer.
- Grok Bot is only a helper for setup and for bulk-loading a collection. Nothing in the app depends on it afterwards.

## Install and run it yourself (no bot needed)

You only need **Python 3**. Node.js is not needed to use the app.

### Mac

1. Check Python: open **Terminal** (Applications, then Utilities) and run `python3 --version`. If macOS offers to install the command line tools, accept.
2. Download the songbook: on the [repository page](https://github.com/neuresthetics/baritone-songbook), click **Code**, then **Download ZIP**, and unzip it. Or, in Terminal:

`~bash
git clone https://github.com/neuresthetics/baritone-songbook.git
`~

3. Start it:

`~bash
cd ~/Downloads/baritone-songbook-main   # or: cd ~/baritone-songbook
python3 server.py
`~

4. Open http://127.0.0.1:8780 in your browser and bookmark it. Leave the Terminal window open while you use the songbook. Press Control+C there to stop it.

### Windows

1. Install Python from https://www.python.org/downloads/ if you do not have it. Tick **Add python.exe to PATH** in the installer.
2. On the [repository page](https://github.com/neuresthetics/baritone-songbook), click **Code**, then **Download ZIP**, and choose **Extract All**.
3. Open the extracted folder, click the address bar in File Explorer, type `cmd` and press Enter. Then run:

`~bat
py -3 server.py
`~

4. Open http://127.0.0.1:8780 and bookmark it. Leave the command window open while you use the songbook. Press Control+C there to stop it.

### Linux

`~bash
git clone https://github.com/neuresthetics/baritone-songbook.git
cd baritone-songbook
python3 server.py
`~

Open http://127.0.0.1:8780 and bookmark it. For automatic start, see "Optional Linux auto-start" below.

## Bulk-loading an existing music collection

A Grok Bot or a script can load a whole collection in one go. There are two ways.

**1. The inbox folder.** Put song files in `data/inbox/` (next to the saved songs; or `SONGBOOK_DATA/inbox/` if you moved the data folder). They are imported when the server starts, or right away with:

`~bash
curl -s -X POST -H "X-Songbook: 1" "http://127.0.0.1:8780/api/import/inbox"
`~

Each file is then moved to `data/inbox/imported/`. A file that could not be read goes to `data/inbox/imported/failed/`. The inbox reads ChordPro, `.txt`, `.md`, `.docx`, `.json` (songs exported in the app's own format) and `.pdf`. PDF files in the inbox need `pdftotext` (from poppler-utils). Without it, import PDFs with the Import button in the app instead.

**2. POST /api/import.** Send a JSON array. Each item can be a song in the app's own format (`title`, `artist`, `body` with `[chords]`, and optionally `key`, `tuning`, `tabs`), a raw ChordPro or text string, or `{"filename": "song.cho", "text": "..."}`.

`~bash
curl -s -X POST -H "X-Songbook: 1" -H "Content-Type: application/json" \
  --data '[{"filename": "kettle.cho", "text": "{title: Kettle Song}\n[C]Boil the [G]water\n"}]' \
  http://127.0.0.1:8780/api/import
`~

Duplicates are matched by title and artist. By default they are skipped. To replace them, add `"onDuplicate": "overwrite"`:

`~bash
curl -s -X POST -H "X-Songbook: 1" -H "Content-Type: application/json" \
  --data '{"onDuplicate": "overwrite", "songs": [{"filename": "kettle.cho", "text": "{title: Kettle Song}\n[C]Boil the [G]water again\n"}]}' \
  http://127.0.0.1:8780/api/import
`~

The reply lists every song with `added`, `overwritten`, `skipped` or `error`.

**From Google Drive, Google Docs or Sheets.** Download or export the files first: Google Docs as plain text (`.txt`) or Word (`.docx`), Sheets as `.txt` or `.csv` if each song is in its own file. Put them in the inbox folder, or send their text to `/api/import`. A Google Doc that holds many songs can be split into one file per song, or joined with `{new_song}` between ChordPro songs.

**From PDFs.** The Import button reads PDFs in the browser. For the inbox, convert them first if you like:

`~bash
pdftotext -layout "My Song.pdf" "My Song.txt"
`~

`-layout` keeps chords written above the lyrics in their columns. Scanned PDFs have no text, so they become placeholder songs.

## Customize the app (optional)

Node.js is only needed if you change the source in `src/`.

```bash
npm install
npm run build
python3 server.py
```

`npm run build` rebuilds `web/app.js`, `web/index.html`, and `web/style.css` from `src/`, and copies the bundled PDF reader into `web/pdfjs/`.

Unit tests:

```bash
node --test tests/music.test.mjs tests/phase1.test.mjs tests/import.test.mjs tests/roundtrip.test.mjs
python3 tests/import_api.py
node tests/spec.mjs        # spec checks; the app must be running on 127.0.0.1:8780 with a fresh data folder
bash tests/offline.sh      # runs the app with all network except this computer blocked
```

## Optional Linux auto-start

`install.sh` installs a **user** systemd service on `127.0.0.1:8780`. It does not change Tailscale or any other port. If something else is already using port 8780, it stops and changes nothing. Saved songs are kept when you reinstall.

```bash
bash install.sh
```

Mac and Windows auto-start steps are in the [setup guide](SETUP_GUIDE_FOR_GROK_BOT.md).

## Optional iPad or iPhone

The server stays on `127.0.0.1`, so a tablet cannot open it directly. The safe ways are in the setup guide: Tailscale Serve (private to your own Tailscale devices, not the public internet), or a home-network proxy only if you accept that anyone on that Wi-Fi can edit the songs. Do **not** use Tailscale Funnel, and do **not** forward port 8780 on the router. The app has no login.

## Reference

[ozbcoz_feature_catalog.md](ozbcoz_feature_catalog.md) is a feature comparison kept as reference material. It is not a to-do list.
