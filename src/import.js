// Turns ChordPro, plain-text and PDF song sheets into the app's song format (inline [chords], "Verse 1:" headings).
import { parseChord } from './music.js';

export const CHORDPRO_EXT = ['cho', 'chopro', 'crd', 'pro', 'chordpro'];
export const TEXT_EXT = ['txt', 'text', 'md', 'csv', 'tsv'];
export const extOf = (name) => (/\.([a-z0-9]+)$/i.exec(name || '')?.[1] || '').toLowerCase();
export const titleFromName = (name) => (name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Imported song';

const CHORD_TOKEN = /^[A-G][#b]?(?:m|min|maj|M|sus|sus2|sus4|dim|aug|add|\d|[#b+\-°o()]|M)*\d*(?:\/[A-G][#b]?)?$/;
const FILLER = /^(?:\|+|-+|:+|%|\/+|\(|\)|x\d+|\d+x|N\.?C\.?|\*)$/i;
// A line of chords written above the lyrics: every word is a chord name or a bar mark.
export function isChordLine(line) {
  const words = line.replace(/\[[^\]]*\]/g, (m) => m.slice(1, -1)).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  let chords = 0;
  for (const w of words) {
    const bare = w.replace(/^[|(]+/, '').replace(/[|),.]+$/, '');
    if (FILLER.test(w) || FILLER.test(bare)) continue;
    if (CHORD_TOKEN.test(bare) && parseChord(bare.replace(/[()]/g, ''))) { chords++; continue; }
    return false;
  }
  return chords > 0;
}
const SECTION = /^(?:(?:verse|chorus|refrain|bridge|intro|outro|ending|tag|interlude|instrumental|solo|pre-?chorus|hook|coda|vamp|breakdown|turnaround|repeat)\b[^\[\]]{0,30}|\d+\.?)\s*:?$/i;
const isSection = (line) => { const t = line.trim(); return !!t && !/\[/.test(t) && SECTION.test(t) && !isChordLine(t); };
const heading = (line) => { const t = line.trim().replace(/:$/, ''); return t + ':'; };
const TAB_LINE = /^\s*[A-Ga-g]\s*\|[-0-9|hpbr\/\\~xX()* .\u2013]*[-0-9hpbr\/\\~xX|][-0-9|hpbr\/\\~xX()* .\u2013]*$/;
const isTabLine = (line) => TAB_LINE.test(line) && /[-|]/.test(line);

// Chord positions in a chord-above line, as [column, chord] pairs. Columns count characters, tabs to every 8.
function chordSpots(line) {
  const spots = [];
  const re = /\S+/g;
  let m;
  const expanded = line.replace(/\t/g, '        ');
  while ((m = re.exec(expanded))) {
    const w = m[0], bare = w.replace(/^[|(\[]+/, '').replace(/[|)\],.]+$/, '');
    if (FILLER.test(w) || FILLER.test(bare) || !bare) continue;
    spots.push([m.index + w.indexOf(bare[0]), bare.replace(/[()]/g, '')]);
  }
  return spots;
}
function mergeAbove(chordLine, lyric) {
  const spots = chordSpots(chordLine);
  if (lyric === null) return spots.map(([, c]) => '[' + c + ']').join(' ');
  let out = lyric.replace(/\t/g, '        ').replace(/\s+$/, '');
  for (const [col, c] of [...spots].reverse()) {
    if (col >= out.length) out = out.padEnd(col, ' ') + '[' + c + ']';
    else out = out.slice(0, col) + '[' + c + ']' + out.slice(col);
  }
  return out;
}

// Chords-above-lyrics text -> inline brackets. Lines that already use [brackets] are left as they are.
// Runs of tab lines (D|--0--2--|) become one tab block, returned separately in tabs.
export function chordsAboveToInline(text, tabs = null) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (tabs && isTabLine(line)) {
      const block = [];
      while (i < lines.length && (isTabLine(lines[i]) || (!lines[i].trim() && isTabLine(lines[i + 1] || 'x')))) block.push(lines[i++].replace(/\s+$/, ''));
      i--;
      tabs.push(block.join('\n'));
      if (!out.some((l) => l.trim() === 'Tab:')) out.push('Tab:');
      continue;
    }
    if (!/\[[^\]]+\]/.test(line) && isChordLine(line)) {
      const next = lines[i + 1];
      const lyricNext = next !== undefined && next.trim() && !isChordLine(next) && !isSection(next) && !/\[[^\]]+\]/.test(next) && !(tabs && isTabLine(next));
      if (lyricNext) { out.push(mergeAbove(line, next)); i++; } else out.push(mergeAbove(line, null));
      continue;
    }
    out.push(isSection(line) ? heading(line) : line.replace(/\s+$/, ''));
  }
  return out.join('\n');
}

const tidy = (body) => body.split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
const tabMap = (tabs) => (tabs.length ? { DGBE: tabs.join('\n\n') } : {});

// Plain text (also text exported from Word or Google Docs). Returns { title, artist, body }.
export function parseText(text, filename = '') {
  let lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  let title = '', artist = '';
  const looksLikeTitle = (l) => l !== undefined && l.trim() && !isChordLine(l) && !/\[[^\]]+\]/.test(l) && !isTabLine(l) && l.trim().length <= 80;
  const meta = /^\s*(title|artist|by|key|written by|words(?: and music)? by)\s*[:\-]\s*(.+)$/i;
  if (lines.length && meta.test(lines[0])) {
    // leading "Title: ..." / "Artist: ..." lines
  } else if (looksLikeTitle(lines[0]) && !isSection(lines[0])) {
    title = lines[0].trim(); lines.shift();
    const by = lines.find((l) => l.trim());
    if (by && /^\s*by\s+\S/i.test(by) && by.trim().length < 60) { artist = by.trim().replace(/^by\s+/i, ''); lines.splice(lines.indexOf(by), 1); }
  }
  const key = { value: '' };
  while (lines.length) {
    const m = meta.exec(lines[0]);
    if (!m) { if (!lines[0].trim() && lines.length > 1 && meta.test(lines[1])) { lines.shift(); continue; } break; }
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'title') title = v; else if (k === 'key') key.value = v; else artist = artist || v.replace(/^by\s+/i, '');
    lines.shift();
  }
  if (!title) title = titleFromName(filename);
  const tabs = [];
  return { title, artist, key: key.value, body: tidy(chordsAboveToInline(lines.join('\n'), tabs)), tabs: tabMap(tabs) };
}

const DIRECTIVE = /^\s*\{\s*([^:}]+?)\s*(?::\s*(.*?))?\s*\}\s*$/;
const ENV = {
  soc: 'Chorus', chorus: 'Chorus', sov: 'Verse', verse: 'Verse', sob: 'Bridge', bridge: 'Bridge',
  start_of_chorus: 'Chorus', start_of_verse: 'Verse', start_of_bridge: 'Bridge',
};
const ENV_END = new Set(['eoc', 'end_of_chorus', 'eov', 'end_of_verse', 'eob', 'end_of_bridge']);
const TAB_START = new Set(['sot', 'start_of_tab', 'start_of_grid', 'sog']);
const TAB_END = new Set(['eot', 'end_of_tab', 'end_of_grid', 'eog']);

// ChordPro -> one or more songs ({new_song} starts another).
export function parseChordPro(text, filename = '') {
  const songs = [];
  let cur = null, tab = null, tabs = [], env = '';
  const start = () => { cur = { title: '', artist: '', credit: '', key: '', capo: '', body: [], tabs: [] }; songs.push(cur); tabs = cur.tabs; tab = null; env = ''; };
  start();
  for (const raw of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')) {
    const d = DIRECTIVE.exec(raw);
    if (d) {
      const name = d[1].toLowerCase().replace(/-/g, '_'), v = (d[2] || '').trim();
      if (tab !== null && !TAB_END.has(name)) { tab.push(raw); continue; }
      if (name === 'new_song' || name === 'ns') { if (cur.title || cur.body.length) start(); continue; }
      if (name === 'title' || name === 't') cur.title = v;
      else if (name === 'artist') cur.artist = v;
      else if (name === 'subtitle' || name === 'st' || name === 'su') { if (!cur.artist) cur.artist = v; else cur.body.push('(' + v + ')'); }
      else if (name === 'composer') cur.credit = v;
      else if (name === 'key') cur.key = v;
      else if (name === 'capo') cur.capo = v;
      else if (name === 'comment' || name === 'c' || name === 'comment_italic' || name === 'ci' || name === 'comment_box' || name === 'cb') {
        if (v) cur.body.push(isSection(v) || /:$/.test(v) ? heading(v) : '(' + v + ')');
      } else if (ENV[name]) { env = v || ENV[name]; cur.body.push(heading(env)); }
      else if (ENV_END.has(name)) env = '';
      else if (name === 'x_songbook') { try { cur.meta = JSON.parse(decodeURIComponent(v)); } catch { /* not ours */ } }
      else if (TAB_START.has(name)) { tab = []; if (v) cur.body.push(heading(v)); }
      else if (TAB_END.has(name)) { if (tab && tab.length) tabs.push(tab.join('\n').replace(/^\n+|\n+$/g, '')); tab = null; }
      else if (name === 'define' || name === 'chord') { /* custom chord shapes are not used */ }
      continue;
    }
    if (/^\s*#/.test(raw)) continue;
    if (tab !== null) { tab.push(raw); continue; }
    cur.body.push(raw);
  }
  if (tab !== null && tab.length) tabs.push(tab.join('\n'));
  return songs.filter((s, i) => i === 0 || s.title || s.body.some((l) => l.trim())).map((s) => {
    const body = tidy(chordsAboveToInline(s.body.join('\n'), s.tabs));
    const capo = s.capo && s.capo !== '0' ? 'Capo ' + s.capo : '';
    return { title: s.title || titleFromName(filename), artist: s.artist, credit: s.credit, key: s.key, body: tidy([capo, body].filter(Boolean).join('\n\n')), tabs: tabMap(s.tabs.filter((t) => t.trim())), ...(s.meta && typeof s.meta === 'object' ? { meta: s.meta } : {}) };
  });
}

export const SCANNED_NOTE = 'This PDF looks like a scanned page (it has no text layer), so its words and chords could not be read automatically. Open the PDF beside this song and type or paste the song here, with chords in [brackets].';

// Picks a parser from the file name. pdfText is the text already pulled out of a PDF ('' when it has none).
export function parseFile(filename, text, { pdf = false } = {}) {
  const ext = extOf(filename);
  if (pdf && !text.trim()) return [{ title: titleFromName(filename), artist: '', credit: '', key: '', body: SCANNED_NOTE, tabs: {}, scanned: true }];
  const chordpro = CHORDPRO_EXT.includes(ext) || (!pdf && /^\s*\{\s*(title|t|new_song|ns)\s*[:}]/im.test(text));
  if (chordpro) return parseChordPro(text, filename).map((p) => restoreMeta(p, text));
  const one = parseText(text, filename);
  return [{ credit: '', ...one }];
}

// Text files are usually UTF-8; older ones may be Windows-1252.
export function decodeText(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch { return new TextDecoder('windows-1252').decode(buffer); }
}

const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const dupKey = (s) => norm(s.title) + '\u0000' + norm(s.artist);
export function slugId(title, taken) {
  const base = (String(title || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '')) || 'song';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = base + '-' + n;
  taken.add(id);
  return id;
}

const TUNING_IDS = { 'D-G-B-E': 'DGBE', 'G-C-E-A': 'GCEA', 'C-G-E-A': 'CGEA' };
// Applies the app's own {x_songbook} data, and a tab label such as {start_of_tab: G-C-E-A}, so Export ChordPro -> Import gives the same song back.
export function restoreMeta(p, text) {
  const out = { ...p };
  const label = /\{\s*(?:start_of_tab|sot)\s*:\s*([^}]+?)\s*\}/i.exec(text || '');
  const labelled = label && TUNING_IDS[label[1].trim().toUpperCase()];
  if (labelled && Object.keys(out.tabs || {}).length && !p.meta) out.tabs = { [labelled]: Object.values(out.tabs)[0] };
  if (labelled && !p.meta) out.tuning = labelled;
  const m = p.meta;
  delete out.meta;
  if (m && typeof m === 'object') {
    if (['DGBE', 'GCEA', 'CGEA'].includes(m.tuning)) out.tuning = m.tuning;
    if (m.tabs && typeof m.tabs === 'object') out.tabs = m.tabs;
    if (Array.isArray(m.intro)) out.intro = m.intro;
    if (m.style && typeof m.style === 'object') out.style = m.style;
    if (m.favorite === true) out.favorite = true;
    out.own = true; // came from this app's own ChordPro export
  }
  return out;
}
