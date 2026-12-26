# OzBcoz (Jim's Ukulele Songbook) — Feature Catalog & Build Plan for Baritone Songbook

Prepared Friday, Dec 25, 2026 (PT) as reference material for the Baritone Songbook.

**What was inspected (live site, Dec 25, 2026):** home/blog `https://ozbcoz.com/index.php`; Songs Index `/Songs/index.php` (rendered in headless Chrome); a live song page, *Amazing Grace* in **Baritone Uke (DGBE)** `/Songs/song.php?ID=1638,baritone`, including its Change Key, Instrument, Files, Settings, Info and chord-diagram pop-ups and the Edit screen; Shared Favourites `/Songs/faves.php?ext=1`; Create Multi Faves `/Songs/multifav.php`; Songbooks `/Songs/songbooks.php`; OzBcoz Chords `/Songs/songchords.php`; ChordPro Files `/Songs/cp_index.php`; Thanks and Terms; Login; the help wiki `/Songs/myfaq/` (all 16 help pages); and the 12 most recent blog posts. The site's own scripts (`song.js`, `files_menu.js`) were read only to confirm features such as foot-pedal keys and OnSong support.
Pages behind a login (personal Favourites List, account profile) were **not** signed into; their features are catalogued from the site's own help pages and blog posts, and are marked *(from help)*.

**Our app compared against:** this repository — Preact front end (`src/main.jsx`, `Sheet.jsx`, `music.js`, `songs.js`, `pdf.js`, `store.js`) + Python stdlib server (`server.py`) on `127.0.0.1:8780`.

Status key: **Already have** · **Partial** (some of it exists) · **Missing**.
Effort key: **Quick** (hours to a day) · **Medium** (a few days) · **Large** (a week or more).

---

## Important copyright note (applies throughout)

OzBcoz's biggest asset is its **pre-populated library of "several thousand" songs** (the Songs Index shows 4,827 in the main "Songs" category, plus Christmas, Formby, Halloween, Medley, Spoof and Tutorials collections). Most of those songs are copyrighted, and OzBcoz's own Terms page says "The songs and songbooks may have copyright of their own. It is up to you to check that before using." Its Thanks page credits dozens of other chord sites. **We should not scrape, copy or clone that song database.**

What we *can* build cleanly is the **tools**: ChordPro / OnSong / plain-text **import**, ChordPro **export**, and **songbook compilation** from songs the players add themselves (typed in, pasted from their own copies, or imported from ChordPro files they downloaded for their own personal use). Public-domain songs (like *Amazing Grace*, already in our app) can be included in full. That gives them their own growing library without copying anyone's collection.

---

## 1. Song Library & Search

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 1.1 | Large built-in song library | Several thousand songs with chords, ready to open. | Missing (by design) | **Do not clone** (copyright, see above). Build the library from their own songs via import (7.x). |
| 1.2 | Song list with title + artist | Each song is a clickable box showing title and artist. | Already have | Left-hand picker lists title + artist. |
| 1.3 | Chord count on each song | The number in brackets after each title is how many different chords the song uses. | Missing | **Quick.** `chordsIn()` already exists; show the count beside each title. |
| 1.4 | Search by title/artist | Live search, minimum 3 letters, forgiving (fuzzy) matching via Fuse.js, Clear button. | Partial | We have a simple "contains" search on title + artist. **Quick:** make it fuzzy (small typo tolerance) and add Clear. |
| 1.5 | Search "+Info/Song" | Also searches writer, lyrics and extra info. | Missing | **Quick.** Include `credit` and `body` in the search. |
| 1.6 | "Exact" search toggle | Turns fuzzy matching off. | Missing | **Quick**, only useful once fuzzy search exists. |
| 1.7 | Filter by category | Christmas, Formby, Halloween, Medley, Songs, Songs-new, Spoof, Tutorials, with counts. | Missing | **Quick–Medium.** Add an optional `tags` list per song + a tag filter. Server already stores any extra JSON fields. |
| 1.8 | Filter by song type / genre | ~30 genres (Blues, Folk, Country, Rock, Hawaiian…). | Missing | Same tag system as 1.7. |
| 1.9 | Filter by number of chords | "Up to N chords", "N chords only", "Over 10 chords" — handy for beginners. | Missing | **Quick.** Compute from `chordsIn()`. |
| 1.10 | Filter by key | Multi-select of all 12 major and 12 minor keys. | Missing | **Quick.** Filter on the existing `key` field. |
| 1.11 | Sort list | Title, Artist, Added, Updated. | Partial | We sort by title only. **Quick:** add Artist / Recently edited (`updatedAt` exists). |
| 1.12 | A–Z jump bar | Click a letter to jump to that part of a long list. | Missing | **Quick**, and only worth it once the library is large. |
| 1.13 | Instrument selector on the index | Picks which instrument's diagrams a song opens with; remembered. | Partial | Our sheets always show soprano + baritone together; the tuning buttons only change the intro tab. Fine for two players. |
| 1.14 | Multiple versions of a song | Same song can appear more than once (different artist, arrangement or key). | Already have | Duplicate button. |
| 1.15 | "All songs (sitemap)" page | Plain list of every song. | Missing | Not needed for a private library. |
| 1.16 | Blog song search | "Find a Song" box on the blog opens results in the Songs Index. | Missing | Not needed. |

## 2. Song Viewer & Sheet Layout

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 2.1 | Song header | Title, artist, writer, "Key of X", capo if present. | Already have | We show title, artist, "Written by", "Key of". |
| 2.2 | Inline chord names in red brackets | Chords sit inside the lyric line in [brackets]. | Already have | Inline is our default; bold red brackets. |
| 2.3 | Chord-name placement: Inline / Above / Mini diagram | Three modes; "Mini diag" puts a small diagram above each chord. | Partial | We have Inline / Above lyrics. **Medium** for mini diagrams (layout + PDF drawing). |
| 2.4 | Diagram position: Top / Bottom / Right / Hide | Bar above the song moves diagrams. | Partial | Ours are fixed in the right-hand column (as requested). **Medium** to add Top/Bottom/Hide options. |
| 2.5 | Right-side diagrams | Diagrams in a column beside the lyrics. | Already have | Two columns: Soprano (inner) + Baritone (outer). |
| 2.6 | Hover/tap a chord name to see its diagram | When diagrams are hidden, hovering or tapping a chord name pops up its shape. | Missing | **Quick–Medium.** |
| 2.7 | Letter / A4 / full-screen width | Width setting. | Partial | We are Letter 8.5×11 only. A4 **Quick** if ever needed. |
| 2.8 | Multi-page sheets with page numbers | "Page n of m". | Already have | |
| 2.9 | Section headings | Verse, Chorus, etc. | Already have | Lines ending in ":" or a bracketed non-chord label. |
| 2.10 | Intro tab / tab blocks | `{sot}`…`{eot}` monospace tab sections. | Already have | Per-tuning intro tab, automatic or hand-edited. |
| 2.11 | YouTube link on the song | Link shown above the lyrics. | Missing | **Quick.** Optional link field. Embedding video would need a CSP change on the server. |
| 2.12 | Song Info panel | Title, artist, writer, key, genre. | Partial | Shown in the sheet header; no separate panel needed. |
| 2.13 | Columns (`{columns}`) | Split a song into columns (PDF shows 2). | Missing | **Medium.** Low priority. |
| 2.14 | Zoom | Editor/preview text zoom A− / A+. | Already have | Sheet zoom − / Fit / + (50–200%). |

## 3. Chords & Multi-Instrument Tunings

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 3.1 | Many instruments/tunings | 21 choices: Ukulele gCEA, Baritone DGBE, Bb Uke, D (Formby) Uke, Guitar, Open D, Open G, DADGAD, Guitalele, Mandolin, Tenor Guitar, Banjo G, Banjo C, 4 Cigar Box, 4 Merlin Dulcimer. Grouped by family in the picker. | Partial | We support D-G-B-E, G-C-E-A and C-G-E-A (4-string). **Medium** per extra 4-string tuning (voicing search already works for any tuning); 6-string guitar is **Large**. |
| 3.2 | Dual-instrument diagrams | "Second instrument chords" shows a second instrument's diagrams; "Show secondary diagrams under primary diagrams" puts them next to the first. | Already have (better for them) | Our sheet always shows soprano + baritone side by side. |
| 3.3 | Piano chords | Piano keyboard diagrams for each chord. | Missing | **Medium.** Not needed for ukulele. |
| 3.4 | Alternative voicings | Clicking a diagram opens alternatives (e.g. A7 on baritone showed 8 alternatives, some marked "moveable"). | Missing | **Medium.** Our voicing search already scores candidates; keep the top few and let a tap swap one in for that song. |
| 3.5 | Right-click / long-press chord menu | Open chord in new tab (resizable up to ~2200 px for teaching), copy the `{define}`, delete a custom definition, delete all for a chord, delete all custom definitions. | Missing | **Quick–Medium** for "open big diagram"; the rest comes with custom chords (3.6). |
| 3.6 | Custom chord definitions | `{define: …}` including finger numbers and an OzBcoz `barre` extension. | Missing | **Medium.** Per-song overrides stored in the song JSON. |
| 3.7 | Chord Builder | Draw your own shape on a fret grid, set finger numbers, start fret, slide up/down the neck, insert into the song. | Missing | **Medium–Large.** Touch-friendly grid editor. |
| 3.8 | Finger numbers on diagrams | Shown by default; can be removed. | Missing | **Quick–Medium.** `fingersFor()` already computes fingers/barre. |
| 3.9 | Note names under chord names | Shows the notes in each chord. | Missing | **Quick.** |
| 3.10 | Left-handed diagrams | Mirror diagrams. | Missing | **Quick.** Mirror the SVG and PDF drawing. |
| 3.11 | Chords in 1 column / alphabetical order | Diagram layout options. | Partial | Our strip is one row per chord, in order of appearance. Alphabetical **Quick**. |
| 3.12 | Ignore common chords | Hide diagrams for chords you already know (default list Am, C, D, F, G, G7). | Missing | **Quick.** |
| 3.13 | Remove [ ] from chord names | Toggle brackets. | Already have | "Square brackets" checkbox. |
| 3.14 | Chord charts page | Look up any chord by instrument and root, with primary + alternative voicings, left-hand toggle, note names. Roots A–G#, many qualities (e.g. C, C6, C7, C9, Cmaj7, Cm7b5, Csus…). | Missing | **Medium.** A "Chords" screen reusing our `Diagram` component for both tunings. |
| 3.15 | Super Chords | Concept tool that calculates every voicing up the neck (not yet in the menus). | Missing | **Medium.** Low priority. |
| 3.16 | Simplified fallback notice | Warns when a chord had to be simplified for the instrument. | Partial | We show "No shape found". |

## 4. Transposing & Key Tools

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 4.1 | Change Key | "CHANGE KEY" opens a grid of the 12 keys (C, C#, D, E♭, E, F, F#, G, G#, A, B♭, B) and marks the original key. Every chord moves together. Help calls this the most useful feature on the site. | Missing | **Medium.** Transpose each `[chord]` (root + slash bass), pick sensible sharps/flats for the target key, update the "Key of" line, and redraw diagrams and the automatic intro tab. Client-side only. |
| 4.2 | Semitone up/down | "←" back button and "+0 semitones" readout in the key bar. | Missing | Comes with 4.1. |
| 4.3 | Change key while editing | Key can be changed inside the Edit screen; kept on Done. | Missing | Comes with 4.1. |
| 4.4 | Notation: Standard / Roman / Nashville | Show chords as letters, Roman numerals or Nashville numbers. | Missing | **Medium.** Needs the song key. |
| 4.5 | Capo display | `{capo}` shown in the header. | Missing | **Quick**, rarely used on ukulele. |

## 5. Editing & Formatting Options

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 5.1 | Edit the song text | Editor on the right of our app; OzBcoz has a full-screen Edit window. | Already have | |
| 5.2 | Live ChordPro preview while editing | Side-by-side source + preview, drag divider, "Preview on left", "Use tabs" mode, A−/A+ zoom per pane. | Partial | Our middle preview updates live as you type. Pane options are **Quick** but not needed. |
| 5.3 | Find & Replace in the editor | Find, Replace All, case-sensitive option. | Missing | **Quick.** |
| 5.4 | Done / Cancel | Edits apply only on Done. | Missing | We save as you type (autosave). Fine for a private app. |
| 5.5 | Convert chords-above-lyrics text | Detects chords written on the line above the lyrics and offers to convert them inline. | Partial | Our "Paste lyrics into the chord lines" does the reverse direction. **Medium** for an importer of above-the-lyrics charts. |
| 5.6 | New Song template | Blank song with a ChordPro template. | Already have | "New song". |
| 5.7 | ChordPro directives | Headers (`{title}`, `{artist}`, `{key}`, `{capo}`, `{time}`, `{tempo}`, `{columns}`), sections (verse/chorus/bridge/tab/grid, `{sos}`/`{eos}` solo highlight), comments (`{c:}`, `{comment_box}`, `{highlight}`), formatting (`{textcolour}`, `{textback}`, bold/italic), `{define}`. | Partial | We understand `[Chord]` and section headings only. **Medium** to parse common directives on import (see 7.1). |
| 5.8 | Special chord markings | `[NC]` no chord, strum marks `*`, `↓`, `↑`, `[G/]` strum beats, `[D7-alt]` alternate shapes. | Missing | **Quick–Medium.** Show them as annotations instead of dropping them. |
| 5.9 | Fonts | Lyrics font choice incl. Low vision (Atkinson Hyperlegible) and Dyslexia (OpenDyslexic); tab font. | Partial | We offer 8 fonts (Verdana default). **Quick** to add more; bundling a font for PDF needs the font file. |
| 5.10 | Text size | 10–24 pt. | Already have | 6–96 pt per part. |
| 5.11 | Title / subtitle size and title colour | Header 100–250%, subtitle 80–160%, title colour. | Partial | Title font/size/colour yes; no subtitle. |
| 5.12 | Line spacing | 1 to 3. | Missing | **Quick.** |
| 5.13 | Colours | Chord colour, tab colour, page/content backgrounds. | Partial | Colour pickers for title, lyrics, chords. Backgrounds **Quick**. |
| 5.14 | Bold options | Lyrics, tabs, headings, comments bold; remove bold from chord names. | Partial | Chord bold toggle exists. Others **Quick**. |
| 5.15 | Diagram size | XS, VS, S, M, L, XL. | Partial | Our strip auto-scales to fit. Manual size **Quick**. |
| 5.16 | Hide section headings | Toggle. | Missing | **Quick.** |
| 5.17 | Monochrome theme | Stronger contrast. | Missing | **Quick.** |
| 5.18 | Site themes | Legacy, Teal, Red, Dark. | Missing | **Quick–Medium.** Cosmetic. |
| 5.19 | Save settings per song | Save Settings / Remove for this song. | Already have | Style is stored per song. |
| 5.20 | Default settings for all songs | "Save current view as defaults", Defaults panel on the Songs Index, Delete Defaults. Priority: song settings > defaults > site standard. | Partial | New songs copy the current song's style; "Reset defaults" returns to Verdana defaults. **Quick** to add "Make this my default". |
| 5.21 | Autosave toggle | Auto-save on/off for favourites. | Partial | We always autosave and sync. |

## 6. Favourites, Setlists & Songbooks

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 6.1 | Favourites (♥ Fave) | Save songs to "All Favourites"; tied to a login. | Missing | **Quick.** A ★ on each song; no login needed on our private Tailscale app. |
| 6.2 | Sub-lists | Named lists (practice, jam night, Christmas…); a song can be in many lists. Add / Rename / Delete list. | Missing | **Medium.** Store lists in a small JSON file on the server so they sync across devices. |
| 6.3 | Order songs in a list | Drag to reorder (grab handle ↕ on mobile), sort by Title, Key or Chords, Save Order. | Missing | **Medium.** Drag on desktop, up/down buttons on tablet. |
| 6.4 | Bulk actions | Select several songs: Copy, Move, Delete/Remove from list, Select all. | Missing | **Quick–Medium.** |
| 6.5 | Multi-Faves | Tick many songs from the index and add them to a list at once. | Missing | **Quick** once lists exist. |
| 6.6 | Saved PDFs per favourite | Keep a finished PDF layout per song (up to 75) to speed up songbooks. | Missing | Not needed: our PDFs are generated instantly in the browser. |
| 6.7 | Build a songbook PDF | Combine selected songs into one PDF, with cover text, table of contents, page numbers, paper size, instrument, left/right hand, margins. | Missing | **Medium.** Loop our existing `makePdf()` over a list, add a cover page and contents page with jsPDF. |
| 6.8 | Lyrics-only songbook | Songbook without chords. | Missing | **Quick** once 6.7 exists. |
| 6.9 | Zip downloads | Zip of song PDFs, or zip of ChordPro files. | Missing | **Medium** (needs a zip library in the browser, e.g. fflate which is already installed, or Python `zipfile`). |
| 6.10 | Shared Favourites | A leader shares a list by alias with a group; members can copy songs to their own favourites. | Missing | **Medium.** Our songs already sync to every device on the Tailscale link, so shared setlists come almost for free once lists exist. |
| 6.11 | Ready-made PDF songbooks | Downloadable books per instrument: Ukulele, **Baritone Uke**, Guitar, Bb, D Formby, Guitalele, Mandolin, Celtic, Tenor Guitar, Banjo G/C, Roman, Nashville, Lyrics only, left-handed versions, Christmas; some split into Vol 1 (A–K) / Vol 2 (L–Z); list of new songs. | Missing (by design) | These are OzBcoz's copyrighted compilations — **do not copy**. Our own songbook export (6.7) replaces this for their library. |
| 6.12 | Play through a setlist | Not observed as a dedicated mode on OzBcoz. | Missing | Optional idea for us: Next/Previous song buttons inside a list. **Quick.** |

## 7. Import / Export / Print / OnSong / ChordPro

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 7.1 | ChordPro import | Songs are stored as ChordPro; New Song accepts ChordPro text. | Partial | We use ChordPro-style `[Chord]` inline but don't read `{directives}`. **Medium:** Import button that reads a `.cho/.chordpro/.txt` file or pasted text, maps `{title}`/`{artist}`/`{key}`, turns `{sov}`/`{soc}` into headings, keeps tab blocks, ignores unknown directives. |
| 7.2 | ChordPro Files index | Separate index for downloading songs as `.chordpro`/`.txt`, written for the chosen instrument, for use in OnSong, SongBook Pro, etc. | Missing (content) | Don't copy their files. Add our own **Export ChordPro** (7.3). |
| 7.3 | Create Song TXT | Whole song as plain text with ChordPro brackets. | Missing | **Quick.** Generate ChordPro from our song JSON and download/share it. |
| 7.4 | Create Lyrics TXT / Lyrics PDF | Words only. | Missing | **Quick.** Strip `[...]`. |
| 7.5 | OnSong support | Hidden ChordPro field + hidden title so the OnSong Safari extension / "Add to OnSong" can pick up the song as displayed (with key change). Blog: OnSong support is being tested. | Missing | **Quick.** Add the same hidden field; also covered by ChordPro export. |
| 7.6 | Print | Printer icon; prints without menus/ads. | Already have | Print button. |
| 7.7 | Print preview | Printer icon shows printed page. | Partial | Our middle pane is already a true Letter-page preview. |
| 7.8 | Create PDF | PDF of the song with current settings. | Already have | Export PDF, with share sheet on phone/tablet. |
| 7.9 | Existing Songbook / Lyrics PDF | Pre-built downloads. | Missing | Not needed. |
| 7.10 | PDF options | Compress, Fit to one page, reduce top space, remove blank space, wide left/right margins, hide headings, remove links, remove tabs, hide footer, landscape, number pages, title in header, repeat chord diagrams after a page break. | Partial | We do page numbers and fit diagrams automatically. **Quick** each: fit-to-one-page, hide headings, margins, landscape. |
| 7.11 | Word .docx export | Editable Word document (login required). | Missing | **Medium.** Low priority. |
| 7.12 | Image of song (PNG) | Song as a picture. | Missing | **Quick–Medium.** |
| 7.13 | Backup / restore whole library | Not observed on OzBcoz (they offer zips of ChordPro). | Missing | **Quick–Medium.** Export all songs as one JSON or zip; useful safety net. |

## 8. Playback, Scrolling, Audio & Extras

| # | OzBcoz feature | What OzBcoz does | Our status | What it would take for us |
|---|---|---|---|---|
| 8.1 | Auto-scroll | ▶ Start / ■ Stop, speed slider 1–10 (starts at 5). | Already have | Scroll/Pause, speed 4–120 px/s. |
| 8.2 | Scroll keyboard shortcuts | S start, Space restart from top, ← slower, → faster, ↓ pause, ↑ resume, T toggle pause. | Partial | We have Space / PageDown next screen, Shift+Space / PageUp previous. **Quick** to add speed and pause keys. |
| 8.3 | Bluetooth foot pedal | S and T keys are supported for Bluetooth pedals that send key presses. | Partial | Works today only if the pedal sends Space/PageDown. **Quick** to accept S/T too. |
| 8.4 | Scroll behaviour | Diagrams stay in view, headers hide, mouse over song pauses ("scroll paused"), stops at end ("completed"), speed remembered (saved with favourite). | Partial | We stop at the end, remember speed, keep screen awake (wake lock). Pause-on-hover and hiding panels **Quick**. |
| 8.5 | Tap to advance a screenful | Not observed on OzBcoz. | Already have (ours) | Tap sheet, Next screen button. |
| 8.6 | Mobile chord controls | Phone "Chords" button: scrollable top chords, right, hide, all top chords; mobile Scroll pop-up. | Partial | Tablet layout with collapsible panels. |
| 8.7 | Audio playback / metronome | None observed. | Missing | Not an OzBcoz feature. |
| 8.8 | Screen reader mode (VI Song) | Chord names written out in words ("/ A seventh chord -"), fingerings as text, diagrams hidden; "VI Songs" toggle on the index. | Missing | **Medium.** |
| 8.9 | Accounts | Login / Register, forgot password/username; needed for favourites, saved settings, songbooks, PDF/Word creation. | Missing | Not needed: private Tailscale-only app, songs sync through our server. |
| 8.10 | Help system & videos | Full help wiki, help videos link. | Missing | **Quick.** A short in-app help sheet. |
| 8.11 | Contact form | Report wrong chords/lyrics/artist, invalid YouTube link, submit a song. | Missing | Not needed. |
| 8.12 | Blog, newsletter, comments | News, tips, songbook updates, tags, categories. | Missing | Not needed. |
| 8.13 | Donations, ads, privacy consent | PayPal donate, Ezoic ads, consent pop-ups. | Missing | Not wanted. |
| 8.14 | Sync across devices | Favourites follow your login. | Already have | Server sync with offline fallback ("Saved on this device only"). |
| 8.15 | Delete recovery | Not observed. | Already have (ours) | Deleted songs go to a trash folder on the server. |

---

## Summary: what we already have

- Three-pane app: song list with search, New / Duplicate / Delete; Letter 8.5×11 preview; editor.
- Inline red bold [chords] (or above lyrics), section headings, per-tuning intro tab.
- **Soprano + baritone diagrams side by side** on the right (OzBcoz needs its "second instrument" setting for this).
- Font, size and colour for title, lyrics and chords; bold and brackets toggles; reset defaults.
- Auto-scroll with speed, Top, Next screen, tap-to-advance, Space/PageDown keys, screen stays awake.
- Sheet zoom, Print, **Export PDF** (share sheet on phone/tablet).
- Live preview while editing, "Paste lyrics into the chord lines".
- Server sync across devices, offline fallback, trash for deleted songs.

## Top missing features (most useful first)

1. **Change Key / transpose** — Medium.
2. **ChordPro / text import** (plus above-the-lyrics chart conversion) — Medium.
3. **Setlists / songbooks**: favourites, named lists, ordering, combined songbook PDF with cover and contents — Medium.
4. **ChordPro export + OnSong support**, lyrics-only export — Quick.
5. **Library filters and sorting** (key, chord count, tags, artist, chord count shown) — Quick.
6. **Alternative chord shapes** and custom chords / Chord Builder — Medium to Medium–Large.
7. **Chord charts page** for both tunings — Medium.
8. Layout extras: line spacing, diagram position options, mini diagrams, left-handed, finger numbers, hide common chords, fit-to-one-page PDF — mostly Quick.
9. Foot-pedal keys and extra scroll shortcuts — Quick.

---

## Prioritized 3-phase roadmap (for baritone + soprano players)

### Phase 1 — Quick Wins
- Show chord count on each song in the list; sort by artist / recently edited; search lyrics and writer.
- Filters by key and by number of chords.
- Export ChordPro and lyrics-only text; hidden OnSong field.
- ★ Favourites and a "Favourites only" filter.
- Find & Replace in the editor; line-spacing control; "Make this my default" style.
- Foot-pedal keys (S / T) and ←/→ scroll-speed keys.
- Backup: download all songs as one file.

### Phase 2 — High-Value Upgrades
- **Change Key**: pick a target key or step up/down a semitone; chords, diagrams, key line and automatic intro tab all follow.
- **ChordPro / OnSong import** from a file or pasted text, including converting chords-above-lyrics charts; keep tab blocks and section directives.
- **Setlists and songbooks**: named lists, drag/button ordering, combined Letter PDF with cover text and table of contents, lyrics-only version.
- **Alternative voicings**: tap a diagram to pick another shape for that song, in both tunings.
- **Chord charts** screen for baritone and soprano.

### Phase 3 — Bigger Projects
- Custom chords and a touch Chord Builder.
- Roman / Nashville notation.
- More tunings (Bb uke, D/Formby uke, guitar) if they ever want them.
- Layout options: diagram position Top/Bottom/Hide, mini diagrams above chords, left-handed diagrams, finger numbers.
- Screen-reader mode, Word export, image export.
- Their own library grown through imports and public-domain songs — never a copy of OzBcoz's database.
