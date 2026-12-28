# Baritone Songbook — setup guide for a Grok Bot

**Public repository:** https://github.com/neuresthetics/baritone-songbook

**Clone:** `git clone https://github.com/neuresthetics/baritone-songbook.git`

**Download ZIP:** https://github.com/neuresthetics/baritone-songbook/archive/refs/heads/main.zip

This file is for **your user's Grok Bot**. Open it directly from the repository (or drop it into the bot). Read it through, then help the user set up the Baritone Ukulele Songbook on their own computer, one step at a time, in plain English.

The app is a small songbook. Each song is an 8.5×11 Letter sheet with red chords in [brackets], and soprano and baritone chord diagrams side by side on the right. The browser files are already built in `web/`. **Node.js is not required to use the app.** Python 3 is enough.

Speak to the user warmly and clearly. Do one step, wait until they say it worked, then move on. Do not change other programs, other ports, or Tailscale settings unless they ask for the optional tablet step.

---

## Part 1 — Help the user set it up

### Step 1. Ask two questions first

Ask the user:

1. **What computer is this?** Mac, Windows, or Linux.
2. **Where does he want to use the songbook?** Only on that computer, or also on an iPad or iPhone at his music stand.

Remember both answers. The commands below change depending on the computer. Skip the iPad section if he only wants the computer.

### Step 2. Check for Python 3

Python 3 runs the songbook. It does not need any extra Python packages.

**Mac**

Ask him to open Terminal (Applications → Utilities → Terminal) and type:

```bash
python3 --version
```

If it prints something like `Python 3.12.1`, Python is ready. If macOS offers to install command line tools, let him accept that, then check again. If it still fails, install Python 3 from https://www.python.org/downloads/ and check again.

**Windows**

Ask him to open PowerShell and type:

```powershell
py -3 --version
```

If that fails, try:

```powershell
python --version
```

If neither prints a Python 3 version, install Python 3 from https://www.python.org/downloads/windows/ and tick **Add python.exe to PATH** during setup. Then close PowerShell, open it again, and check again.

**Linux**

```bash
python3 --version
```

If it is missing, install it with the system package manager, for example `sudo apt install python3` on Debian or Ubuntu. Ask before running a command that needs his password.

Do not install Node.js unless he later wants to change the app's code.

### Step 3. Download the songbook

The code is at **https://github.com/neuresthetics/baritone-songbook**.

**Easiest, no Git needed:** open that page, click the green **Code** button, then **Download ZIP**. Unzip it. The folder is usually called `baritone-songbook-main`. Move it somewhere easy to find, such as Documents, and remember that folder.

**Or clone with Git**, if Git is already installed:

```bash
git clone https://github.com/neuresthetics/baritone-songbook.git
cd baritone-songbook
```

Inside the folder he should see `server.py`, `web`, `src`, `README.md`, and this guide. The file `web/app.js` is the finished app. He does not need to build it.

### Step 4. Start the app and bookmark it

In Terminal or PowerShell, go into that folder. Example, if it is in Documents:

```bash
cd ~/Documents/baritone-songbook
python3 server.py
```

On Windows, from the songbook folder:

```powershell
py -3 server.py
```

He should see:

```text
Baritone Songbook on http://127.0.0.1:8780
```

Leave that window open while he uses the songbook. Closing it stops the app. His songs stay saved.

Open a browser and go to:

http://127.0.0.1:8780

Bookmark that page.

If the page does not load, check that the Terminal window is still open and still shows that line. If it says the port is in use, something else is already on port 8780. Do not stop an unknown program. Tell him what you found and ask before changing anything.

The server listens only on this computer. Other devices cannot open it yet. That is on purpose.

### Step 5. Optional: start it automatically when he logs in

Only do this if he wants it. The manual start in Step 4 is enough.

#### Mac (LaunchAgent)

Find the full path of the songbook folder (`pwd` inside that folder) and the full path of Python (`which python3`).

Create `~/Library/LaunchAgents/com.baritone-songbook.plist` with this content, replacing the two paths:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.baritone-songbook</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/python3</string>
    <string>/Users/HIS_NAME/Documents/baritone-songbook/server.py</string>
  </array>
  <key>WorkingDirectory</key>
  <string>/Users/HIS_NAME/Documents/baritone-songbook</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
</dict>
</plist>
```

Then:

```bash
launchctl load ~/Library/LaunchAgents/com.baritone-songbook.plist
curl -s http://127.0.0.1:8780/api/health
```

A healthy reply looks like `{"ok": true, "app": "baritone-songbook"}`.

To turn auto-start off later:

```bash
launchctl unload ~/Library/LaunchAgents/com.baritone-songbook.plist
```

#### Windows (Startup folder)

1. In the songbook folder, create a file named `start-songbook.bat` containing:

```bat
@echo off
cd /d "%~dp0"
py -3 server.py
```

If `py` is not available but `python` is, use `python server.py` instead.

2. Press Windows+R, type `shell:startup`, and press Enter.
3. Put a shortcut to `start-songbook.bat` in that Startup folder.
4. Double-click the shortcut once to start it now, then open http://127.0.0.1:8780 .

A console window will appear at login. He can minimize it. Closing it stops the songbook until the next login or until he starts it again.

#### Linux (user service)

From the songbook folder:

```bash
bash install.sh
```

This installs a user service named `baritone-songbook.service` on `127.0.0.1:8780` only. It leaves Tailscale and every other port alone. If port 8780 is already taken by something else, it stops and changes nothing. Reinstalling keeps saved songs.

If it says the service starts only when he logs in, and he wants it at boot, it will print the linger command. Ask him before running a `sudo` command.

### Step 6. Optional: iPad or iPhone at the music stand

Only if he asked for this in Step 1.

The songbook has **no password**. Anyone who can open the address can read and edit the songs. Keep it private.

The server itself listens only on `127.0.0.1`, so the iPad cannot open `http://127.0.0.1:8780`. That address means "this same device."

**Do not:**

- Turn on Tailscale Funnel.
- Forward port 8780 on the router.
- Put the songbook on the public internet.

#### Recommended: Tailscale Serve (private to his own devices)

Tailscale Serve shares the local songbook only with devices signed into the same Tailscale account. It is not a public website.

1. Install Tailscale on the computer and on the iPad or iPhone, and sign both into the same Tailscale account.
2. Leave the songbook running on the computer.
3. On the computer, share only this local app:

```bash
tailscale serve --bg 8780
```

If that syntax is rejected, run `tailscale serve --help` and use the form that proxies to `http://127.0.0.1:8780`. Do not use `tailscale funnel`.

4. `tailscale serve status` shows the private address.
5. On the iPad or iPhone, open that address in Safari and add it to the Home Screen if he wants a bookmark.

To stop sharing later: `tailscale serve reset`. That does not delete songs.

#### Same home Wi-Fi, without Tailscale

This is possible, but weaker: anyone on that Wi-Fi could open and edit the songs, because there is no login. Prefer Tailscale. If he still wants it, do not change `server.py` to listen on every network unless he understands that risk. A small local proxy on the computer can forward the home Wi-Fi address to `127.0.0.1:8780`. Explain the risk first and get a clear yes. Never expose that proxy to the internet.

On the iPad, the sheet opens by itself. Tap **Songs** for the list, and **Editor** to change a song.

### Step 7. Back up his songs

Saved songs are in the `data` folder next to `server.py`, unless `SONGBOOK_DATA` was set to another folder.

That folder holds:

- `songs/` — his songs
- `trash/` — songs he deleted
- `settings.json` — default style, left-handed diagrams, finger numbers

To back up, copy the whole `data` folder to a USB drive, Documents, or cloud storage. It is safest to copy it when he is not in the middle of editing.

To restore, stop the app, put the copied `data` folder back next to `server.py`, and start the app again.

To keep songs somewhere else from the start:

```bash
SONGBOOK_DATA="$HOME/baritone-songbook-data" python3 server.py
```

### Step 8. Print or export a PDF

Open the song, then:

- **Print** uses the browser's print dialog. Choose Letter paper.
- **Export PDF** makes an 8.5×11 PDF of the sheet, including the chord diagrams.
  - On a computer, the PDF downloads.
  - On an iPad or iPhone, the share sheet opens, so he can Save to Files, Print, or AirDrop.
- The small **▾** next to Export PDF offers:
  - **ChordPro (.cho)**
  - **Lyrics only (.txt)**
  - **Lyrics-only PDF**

### Step 9. Bluetooth foot pedal

Pair the pedal in the computer's or iPad's Bluetooth settings, the same way as a keyboard. Set the pedal to send these keys if it has a setup app:

| Key | What it does |
|---|---|
| S | Start or pause auto-scroll |
| T | Jump to the top |
| Page Down, Right arrow, or Space | Next screen |
| Page Up, Left arrow, or Shift+Space | Previous screen |
| + or − | Faster or slower auto-scroll |

Keys are ignored while he is typing in a box. The **?** button beside the zoom controls shows this same list.

He can also tap the sheet to advance, if **Tap sheet to advance** is checked, and use **Scroll** / **Pause**.

### Step 10. A quick tour, if he wants one

- **Songs**: search, filter by key, limit by number of chords, show favourites only, sort.
- Heart: mark a favourite.
- **Editor**: change the words and chords. Chords go in square brackets, like `[G]`. **Find & Replace** is in the editor.
- Tuning buttons change the intro tab. The diagrams on the right stay paired: standard ukulele beside baritone.
- **Left-handed diagrams** and **Finger numbers** are in the editor, under chord diagrams. They apply to every song and every device.
- **Save as default style** remembers the current fonts and layout. **Reset to default** puts a song back to that style.

### Step 11. Import songs, and bulk-load a collection

- **Import songs…** is at the bottom of the song list. He can also drag files onto the page. Several files at once are fine.
- ChordPro (`.cho`, `.chopro`, `.crd`, `.pro`), plain text (`.txt`, including chords written above the lyrics), Word (`.docx`), and PDFs with a text layer. A scanned PDF becomes a placeholder song with a note.
- Songs already there (same title and artist) are left alone unless he chooses to replace them.
- If he already uses this songbook somewhere else, he can export songs as ChordPro and import them here.

**Run your own copy.** Tell him plainly: the songbook is free, open-source software, and he can fork the repository and run his own copy on his own computer, shared with his own devices over his own Tailscale, with help from his own Grok Bot. The app shows this under **Run your own copy** in the song list and in the **?** help, with links to the repository and this guide.

**Works without Grok Bot.** If he asks whether the songbook keeps working if he stops using Grok Bot: yes. It is a local app with a small Python server. It does not contact Grok Bot or any online service, it bundles everything it needs (including the PDF reader in `web/pdfjs/`), and it works offline. Grok Bot only helps with setup and bulk-loading. The README has install steps for Mac, Windows and Linux that need no bot.

## Bulk-loading an existing music collection

Use this when the user has a folder, a Google Drive, or another song database and wants it all in the songbook. Ask before you start, and back up `data/` first.

1. Gather the files on his computer. From Google Drive or Google Docs, download or export each song as plain text (`.txt`) or Word (`.docx`). Export PDFs as they are, or convert them with `pdftotext -layout` so chords above the lyrics keep their columns.
2. Convert anything unusual into ChordPro or plain text with chords in [brackets], or with chords on the line above the lyrics.
3. Load them in one of two ways.

**Inbox folder.** Copy the files into `data/inbox/` (or `SONGBOOK_DATA/inbox/`). They load when the server starts. If it is already running:

```bash
curl -s -X POST -H "X-Songbook: 1" "http://127.0.0.1:8780/api/import/inbox"
```

Loaded files move to `data/inbox/imported/`. Files that could not be read move to `data/inbox/imported/failed/`. Inbox PDFs need `pdftotext` (poppler-utils); otherwise use the Import button in the app.

**POST /api/import.** Send a JSON array of native songs, raw ChordPro or text strings, or `{"filename": "...", "text": "..."}` items.

```bash
curl -s -X POST -H "X-Songbook: 1" -H "Content-Type: application/json" \
  --data '[{"filename": "kettle.cho", "text": "{title: Kettle Song}\n[C]Boil the [G]water\n"}]' \
  http://127.0.0.1:8780/api/import
```

Duplicates (same title and artist) are skipped by default. To replace them, send `{"onDuplicate": "overwrite", "songs": [...]}` or add `?onDuplicate=overwrite`. The reply lists each song as added, overwritten, skipped, or error. Check it and tell the user what happened.

If the open browser does not show the new songs, reload the page.

---

## Part 2 — Technical schematic

Use this half when the user later asks their Grok Bot to customize the app. Do not rebuild features they did not ask for.

Source: https://github.com/neuresthetics/baritone-songbook

### Architecture

```mermaid
flowchart LR
  Browser["Browser on computer, iPad, or phone"]
  Static["web/index.html, web/app.js, web/style.css"]
  API["server.py JSON API"]
  Data["data/songs, data/trash, data/settings.json, data/inbox"]
  Browser --> Static
  Browser -->|"GET/PUT/DELETE, header X-Songbook: 1 on writes"| API
  API --> Data
```

```text
  [ Browser ]
      |  GET /, /app.js, /style.css
      v
  web/   <--- built from src/ by esbuild (already built in the repo)
      |
      |  /api/songs , /api/settings , /api/health
      v
  server.py   Python standard library, 127.0.0.1:8780
      |
      v
  data/   or the folder named by SONGBOOK_DATA
```

The front end is Preact. Songs are also kept in the browser's localStorage, then copied to the server, so a device can keep working if the server is briefly unreachable. The status line says **Saved**, **Saving**, or **Saved on this device only**.

### File map

| Path | Role |
|---|---|
| `server.py` | Static files plus the JSON API, bulk import, and the inbox folder. Binds `127.0.0.1:8780`. |
| `songimport.py` | ChordPro and plain-text parsers for server-side import (same rules as `src/import.js`). Standard library only. |
| `install.sh` | Optional Linux user-systemd install. Does not touch Tailscale or other ports. |
| `package.json`, `package-lock.json` | Build scripts and dependencies (Preact, jsPDF, esbuild). |
| `src/main.jsx` | App shell, song list, filters, favourites, editor, Find & Replace, export menu, shortcuts, tablet drawers. |
| `src/Sheet.jsx` | Letter page layout, inline chords, intro tab, right-side dual diagrams. |
| `src/music.js` | Chord parsing, voicings, finger numbers, tabs. |
| `src/songs.js` | Default style and the two starter songs. |
| `src/store.js` | localStorage plus sync with the server. |
| `src/pdf.js` | Vector Letter PDF and lyrics-only PDF. |
| `src/export.js` | ChordPro, lyrics-only text, download or share. |
| `src/import.js` | ChordPro, plain-text and chords-above parsers for Import in the browser. |
| `src/pdftext.js` | Reads PDF text (pdf.js, lazy-loaded from `web/pdfjs/`) and Word .docx text in the browser. |
| `web/pdfjs/` | Bundled pdf.js library and worker, plus its Apache-2.0 license. Loaded only when a PDF is imported. |
| `src/device.js` | Detects touch devices, including iPads that report themselves as Macs. |
| `src/style.css`, `src/index.html` | Styles and page shell. Copied into `web/` by the build. |
| `src/fonts/` | Embedded sans fonts for PDF, plus the DejaVu license. |
| `src/empty.js` | Empty stand-in so unused jsPDF extras are not bundled. |
| `web/` | Pre-built app the server actually serves. |
| `data/inbox/` | Drop folder for bulk import. Loaded files move to `data/inbox/imported/`. |
| `tests/` | Unit, API, browser, PDF, tablet, and install checks. |
| `ozbcoz_feature_catalog.md` | Reference comparison only. |
| `SETUP_GUIDE_FOR_GROK_BOT.md` | This guide. |
| `SCHEMATIC.md` | Same guide, under the schematic filename. |

### Data model

One song is one JSON file, `data/songs/<id>.json`.

```json
{
  "id": "amazing-grace",
  "title": "Amazing Grace",
  "artist": "Traditional",
  "credit": "John Newton",
  "key": "G",
  "tuning": "DGBE",
  "tabs": {},
  "style": {
    "title": { "family": "Verdana", "size": 36, "color": "#000000" },
    "lyrics": { "family": "Verdana", "size": 12, "color": "#000000" },
    "chords": { "family": "Verdana", "size": 12, "color": "#cc0000", "bold": true, "brackets": true, "place": "inline" }
  },
  "body": "Verse 1:\nA[G]mazing [G7]grace, how [C]sweet the [G]sound",
  "updatedAt": 0,
  "favorite": false
}
```

- `id` must match `[a-z0-9-]{1,64}` and must equal the id in the URL.
- `tuning` is `DGBE`, `GCEA`, or `CGEA`.
- `body` is plain text. Chords are written in square brackets. `___` marks a blank lyric slot on the chord-chart template.
- `tabs` may hold a custom tab per tuning.
- `intro` is optional. *Amazing Grace* uses it for the opening melody, as `[MIDI note, length in eighths]` per bar.
- `favorite` is optional.
- `style.chords.place` is `inline` or `above`.
- `updatedAt` is milliseconds. A PUT with `updatedAt` of `0` will not replace a song that is already saved. That protects an edited starter.

`data/settings.json`:

```json
{
  "style": null,
  "leftHanded": false,
  "fingers": false,
  "updatedAt": 0
}
```

`style` is either `null` or a style object like the song style. `leftHanded` and `fingers` are booleans shared by every song and every device.

Trash: `DELETE /api/songs/<id>` moves `data/songs/<id>.json` to `data/trash/<id>.<unix-time>.json`. `GET /api/songs` returns those ids in `trashed`, so a deleted starter is not added back. `data/.used` marks that the library has been written, so `fresh` is false after the first save or delete.

Starter songs in `src/songs.js`:

- `amazing-grace` — *Amazing Grace*, public domain.
- `the-dance` — *The Dance*, chord-chart template with blank lyric lines.

### HTTP API

The server listens on `127.0.0.1:8780` only.

| Method | Path | Header | Result |
|---|---|---|---|
| GET | `/api/health` | none | `{"ok": true, "app": "baritone-songbook"}` |
| GET | `/api/songs` | none | `{"songs": [...], "fresh": true or false, "trashed": ["id", ...]}` |
| PUT | `/api/songs/<id>` | `X-Songbook: 1` | Saves the JSON body. `{"ok": true}`. `400` if the body is not a valid song. `403` if the header is missing. |
| DELETE | `/api/songs/<id>` | `X-Songbook: 1` | Moves the song to trash. `{"ok": true}`. |
| GET | `/api/settings` | none | `{"settings": {...}}` or `{"settings": null}` |
| PUT | `/api/settings` | `X-Songbook: 1` | Saves settings. `400` if invalid. `403` if the header is missing. |
| POST | `/api/import` | `X-Songbook: 1` | Bulk import. JSON array of native songs, raw ChordPro/text, or `{"filename", "text"}`. Duplicates (title + artist) skipped, or replaced with `onDuplicate: "overwrite"`. Returns per-song results. |
| POST | `/api/import/inbox` | `X-Songbook: 1` | Imports `data/inbox/` now and moves files to `data/inbox/imported/`. |

`X-Songbook: 1` is a CSRF check. A page on another site cannot send that header unless this server allows it, and it never does.

A song PUT must be a JSON object whose `id` matches the URL, with string `title`, `artist`, `body`, and `tuning`, and an object `style`. Body limit is 1,000,000 bytes. Settings limit is 100,000 bytes. Import limit is 50,000,000 bytes.

Static files: `/`, `/index.html`, `/app.js`, `/style.css`, `/pdfjs/pdf.min.mjs`, `/pdfjs/pdf.worker.min.mjs`, `/pdfjs/LICENSE.txt`. Responses use ETags and gzip when the browser asks.

### Chord and diagram engine

- Tunings: **D-G-B-E** baritone, **G-C-E-A** standard ukulele, **C-G-E-A**.
- Familiar first-position shapes are listed in `COMMON`. Other chords are searched for a playable voicing.
- The unit test checks **822** shapes: every shape is made of the chord's tones, uses at most 4 fingers, and spans at most 3 frets.
- Left-handed diagrams mirror the fretboard horizontally. The chord name stays readable.
- Finger numbers 1–4 are suggested from the frets. A barre is finger 1.
- On the right of the sheet, each chord is a row with two diagrams: the standard/soprano shape and the baritone shape. If the song tuning is `CGEA`, the inner column uses C-G-E-A; otherwise it uses G-C-E-A. The outer column is always baritone D-G-B-E.
- Intro tab follows the song's tuning. A custom tab is stored per tuning.

### PDF and print

- `src/pdf.js` uses jsPDF to draw a vector **8.5×11 Letter** PDF from the sheet on screen.
- **Export PDF**: touch devices that can share files get the system share sheet; computers download the file.
- The **▾** menu exports ChordPro (`.cho`), lyrics only (`.txt`), and a lyrics-only Letter PDF.
- A hidden textarea, `#chordpro`, holds the open song as ChordPro for OnSong.
- **Print** prints the sheet from the browser.
- Left-handed diagrams and finger numbers are included in print and PDF.

### Tablet and iPad layout

- If the window is narrower than 1000 px, or the device is a touch screen, the song list and editor start closed. The sheet is shown alone.
- Wide non-touch screens start with both side panels open.
- If the window goes from 1000 px or wider to narrower than 1000 px, as when a tablet turns from landscape toward portrait, both panels close.
- The sheet width is measured before the first paint, so the page does not jump in size on load.
- Choosing a song on a narrow screen closes the song list.

### Keyboard and Bluetooth foot-pedal shortcuts

Ignored while typing in an input, textarea, select, or editable field, and ignored with Command, Control, or Alt.

| Key | Action |
|---|---|
| `S` | Start or pause auto-scroll |
| `T` | Jump to the top |
| `PageDown`, `ArrowRight`, `Space` | Next screen |
| `PageUp`, `ArrowLeft`, `Shift+Space` | Previous screen |
| `+` or `=` | Faster auto-scroll |
| `-` or `_` | Slower auto-scroll |
| `Esc` | Close the shortcut list |

A Bluetooth pedal works if it sends those keys.

### Build, test, and host

Clone:

```bash
git clone https://github.com/neuresthetics/baritone-songbook.git
cd baritone-songbook
python3 server.py
```

Open http://127.0.0.1:8780 .

Rebuild only after changing `src/`:

```bash
npm install
npm run build
```

Unit tests:

```bash
node --test tests/music.test.mjs tests/phase1.test.mjs tests/import.test.mjs tests/roundtrip.test.mjs
python3 tests/import_api.py
```

Browser, PDF, and API tests expect the app to already be running on `127.0.0.1:8780`, and the browser tests use Playwright. Do not start a second server on a port that is already in use. Do not stop or reconfigure other services.

`SONGBOOK_DATA` chooses the data folder. Default is `./data` beside `server.py`.

Hosting rules for another Grok Bot:

1. Keep the server on `127.0.0.1:8780` unless the user explicitly asks for tablet access and accepts the privacy tradeoff.
2. For an iPad, prefer `tailscale serve` to this local port. Never enable Funnel. Never forward the port on the router.
3. Do not change other ports, firewall rules, or unrelated services.
4. Back up `data/` before replacing an installed copy.
5. On Linux, `bash install.sh` is the supported auto-start. It refuses to overwrite a folder that is not this app, and refuses to take port 8780 if something else is listening.

### Sync behavior

- Edits save locally, then PUT to the server after a short delay.
- On load, and when the tab becomes visible again, the browser pulls the server list.
- If both sides changed a song, the newer `updatedAt` wins, unless this device has an unsent edit.
- If the server is new (`fresh: true`), this device's songs are uploaded.
- Starters are added only if the server has never stored them and they are not in trash.
