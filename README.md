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

## Customize the app (optional)

Node.js is only needed if you change the source in `src/`.

```bash
npm install
npm run build
python3 server.py
```

`npm run build` rebuilds `web/app.js`, `web/index.html`, and `web/style.css` from `src/`.

Unit tests:

```bash
node --test tests/music.test.mjs tests/phase1.test.mjs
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
