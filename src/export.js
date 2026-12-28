// ChordPro and lyrics-only exports of one song, plus the file download / share helper.
import { isTouch } from './device.js';
import { chordsIn, isHeading, parseChord, makeTab, melodyTab } from './music.js';
const tabFor = (song) => song.tabs?.[song.tuning] ?? (song.intro ? melodyTab(song.intro, song.tuning) : makeTab(song.body, song.tuning));

export const chordPro = (song) => {
  const out = ['{title: ' + (song.title || 'Untitled') + '}'];
  if (song.artist) out.push('{artist: ' + song.artist + '}');
  if (song.credit) out.push('{composer: ' + song.credit + '}');
  if (song.key) out.push('{key: ' + song.key + '}');
  const tab = tabFor(song).trim();
  if (tab) out.push('', '{start_of_tab}', tab, '{end_of_tab}');
  // Everything else the song keeps (tuning, its own tabs, the written intro melody, style, favourite), so Import can restore the identical song.
  // Other ChordPro programs ignore directives they do not know.
  const meta = { v: 1, tuning: song.tuning || 'DGBE', tabs: song.tabs || {} };
  if (song.intro) meta.intro = song.intro;
  if (song.style) meta.style = song.style;
  if (song.favorite) meta.favorite = true;
  out.push('{x_songbook: ' + encodeURIComponent(JSON.stringify(meta)) + '}');
  out.push('', song.body.replace(/\s+$/, ''));
  return out.join('\n') + '\n';
};

const stripChords = (line) => line.replace(/\[([^\]\n]+)\]/g, (m, c) => (parseChord(c.trim()) ? '' : m)).replace(/_{2,}/g, '').replace(/[ \t]{2,}/g, ' ').trim(); // ___ marks an empty lyric slot
export const lyricsOnly = (song) => {
  const head = [song.title || 'Untitled', [song.artist, song.credit && 'Written by ' + song.credit].filter(Boolean).join('   |   ')].filter(Boolean);
  const lines = song.body.split('\n').map((l) => (isHeading(l) ? l.trim() : stripChords(l)));
  return [...head, '', ...lines].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
};
export const uniqueChords = (song) => [...new Set([...chordsIn(song.body), ...chordsIn(tabFor(song))])].length;

export const fileBase = (song) => {
  const clean = (song.title || '').normalize('NFC').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return clean || 'Song';
};

export async function saveFile(blob, name) {
  const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
  if (isTouch() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
