// Chord parsing, playable voicings and the simple picked intro, for any 4-string tuning.
export const TUNINGS = {
  DGBE: { label: 'D-G-B-E', short: 'Baritone', note: 'Baritone ukulele', names: ['D', 'G', 'B', 'E'], midi: [50, 55, 59, 64] },
  CGEA: { label: 'C-G-E-A', note: 'Strings in the order C, G, E, A', names: ['C', 'G', 'E', 'A'], midi: [60, 67, 64, 69] },
  GCEA: { label: 'G-C-E-A', short: 'Soprano', note: 'Standard ukulele string order', names: ['G', 'C', 'E', 'A'], midi: [67, 60, 64, 69] },
};
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10], 9: [0, 4, 7, 10, 2], maj9: [0, 4, 7, 11, 2], m9: [0, 3, 7, 10, 2], add9: [0, 4, 7, 2],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8],
};
const ALIAS = { maj: '', M: '', min: 'm', '-': 'm', M7: 'maj7', min7: 'm7', '-7': 'm7', sus: 'sus4', '+': 'aug', o: 'dim', '°': 'dim', o7: 'dim7', add2: 'add9', M9: 'maj9' };
const pcOf = (s) => (NOTE[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? 11 : 0)) % 12;

export function parseChord(name) {
  const m = /^([A-G][#b]?)([^/\s]*)(?:\/([A-G][#b]?))?$/.exec(String(name).trim());
  if (!m) return null;
  const q = m[2] in ALIAS ? ALIAS[m[2]] : m[2];
  if (!Object.hasOwn(QUAL, q)) return null;
  const root = pcOf(m[1]);
  const tones = QUAL[q].map((i) => (root + i) % 12);
  if (m[3] && !tones.includes(pcOf(m[3]))) tones.push(pcOf(m[3]));
  return { root, quality: q, tones, fifth: QUAL[q].includes(7) ? (root + 7) % 12 : -1 };
}

// Familiar first-position shapes; everything else is worked out below. X = muted.
const DGBE = { G: '0003', C: '2010', D: '0232', Em: '2000', Am: '2210', Bm: '4432', F: '3211', A: '2220', E: '2100', Dm: '0231', G7: '0001', C7: '2313', D7: '0212', A7: '2223', E7: '0100', B7: '1202', Cadd9: '0010', Dsus4: '0233', Gm: '0333', Bb: '3331', B: '4442', 'F#m': '4222', 'C#m': '2120' };
const GCEA = { C: '0003', G: '0232', D: '2220', Em: '0432', Am: '2000', F: '2010', Bm: '4222', A: '2100', E: '4442', Dm: '2210', G7: '0212', C7: '0001', D7: '2223', A7: '0100', E7: '1202', B7: '2322', Cadd9: '0203', Dsus4: '0230', Gm: '0231', Bb: '3211', B: '4322', 'F#m': '2120', Cmaj7: '0002' };
const CGEA = Object.fromEntries(Object.entries(GCEA).map(([k, s]) => [k, s[1] + s[0] + s[2] + s[3]]));
export const COMMON = { DGBE, GCEA, CGEA };

export function fingersFor(frets) {
  const on = frets.map((f, i) => [f, i]).filter(([f]) => f > 0);
  if (!on.length) return { count: 0, barre: null };
  const low = Math.min(...on.map(([f]) => f));
  const at = on.filter(([f]) => f === low).map(([, i]) => i);
  const a = at[0], b = at[at.length - 1];
  const canBarre = at.length > 1 && frets.slice(a, b + 1).every((f) => f === null || f >= low);
  if (canBarre && on.length > 3) return { count: 1 + on.length - at.length, barre: { fret: low, from: a, to: b } };
  return { count: on.length, barre: null };
}

// Suggested finger for each string (0 = not pressed): the lowest fret takes finger 1, each fret higher the next finger.
// A barre (one finger across several strings) is finger 1, and the fingers above it start at 2.
export function fingerNumbers(frets) {
  const out = [0, 0, 0, 0];
  const on = frets.map((f, i) => [f, i]).filter(([f]) => f > 0);
  if (!on.length) return out;
  const { barre } = fingersFor(frets);
  let first = 1, low = Math.min(...on.map(([f]) => f));
  if (barre) {
    for (let i = barre.from; i <= barre.to; i++) if (frets[i] === barre.fret) out[i] = 1;
    const rest = on.filter(([, i]) => !out[i]);
    if (!rest.length) return out;
    first = 2; low = Math.min(...rest.map(([f]) => f));
  }
  on.forEach(([f, i]) => { if (!out[i]) out[i] = Math.min(4, first + f - low); });
  return out;
}

const cache = new Map();
export function voicing(name, tuningId) {
  const key = tuningId + '|' + name;
  if (!cache.has(key)) cache.set(key, find(name, tuningId));
  return cache.get(key);
}
function find(name, tuningId) {
  const chord = parseChord(name);
  if (!chord) return null;
  const common = COMMON[tuningId][name];
  if (common) return [...common].map((c) => (c === 'X' ? null : Number(c)));
  const { midi } = TUNINGS[tuningId];
  const choices = midi.map((open) => {
    const out = [null];
    for (let f = 0; f <= 12; f++) if (chord.tones.includes((open + f) % 12)) out.push(f);
    return out;
  });
  // Five-note chords don't fit on four strings: leave out the fifth, and the root too only if nothing else works.
  const must = chord.tones.filter((t) => t !== chord.fifth);
  return search(chord, midi, choices, must) || (chord.tones.length > 4 ? search(chord, midi, choices, must.filter((t) => t !== chord.root)) : null);
}
function search(chord, midi, choices, must) {
  let best = null, bestScore = Infinity;
  for (const a of choices[0]) for (const b of choices[1]) for (const c of choices[2]) for (const d of choices[3]) {
    const fr = [a, b, c, d];
    const heard = fr.map((f, i) => (f === null ? -1 : (midi[i] + f) % 12));
    if (!must.every((t) => heard.includes(t))) continue;
    const pressed = fr.filter((f) => f > 0);
    const hi = pressed.length ? Math.max(...pressed) : 0, lo = pressed.length ? Math.min(...pressed) : 0;
    if (hi - lo > 3) continue;
    const n = fingersFor(fr).count;
    if (n > 4) continue;
    const muted = fr.filter((f) => f === null).length;
    const noFifth = chord.fifth >= 0 && !heard.includes(chord.fifth) ? 3 : 0;
    const first = midi.indexOf(Math.min(...midi));
    const s = hi * 1.2 + (hi - lo) + n + muted * 7 + noFifth - (heard[first] === chord.root ? 0.8 : 0);
    if (s < bestScore) { bestScore = s; best = fr; }
  }
  return best;
}

export const isHeading = (line) => {
  const t = line.trim();
  const m = /^\[([^\]]+)\]$/.exec(t);
  if (m) return parseChord(m[1]) ? null : m[1];
  return /^[^[\]]{1,40}:$/.test(t) ? t.slice(0, -1) : null;
};
export function chordsIn(text) {
  return [...String(text || '').matchAll(/\[([^\]\n]+)\]/g)].map((m) => m[1].trim()).filter((c) => parseChord(c));
}

// "[G]one two [C]three" -> [[{chord:'G',text:'one'}],[{text:'two'}],[{chord:'C',text:'three'}]]
export function parseLine(line) {
  const words = [];
  let word = [], pending = null;
  const push = (text) => { word.push({ chord: pending, text }); pending = null; };
  const end = () => { if (pending !== null) push(''); if (word.length) words.push(word); word = []; };
  for (const part of line.split(/(\[[^\]]+\])/)) {
    const m = /^\[([^\]]+)\]$/.exec(part);
    if (m && parseChord(m[1])) { if (pending !== null) push(''); pending = m[1].trim(); continue; }
    part.split(/(\s+)/).forEach((t) => { if (/^\s+$/.test(t)) end(); else if (t) push(t); });
  }
  end();
  return words;
}

// Put pasted lyric lines under the chords already on the song's chord lines, in order.
export function fitLyrics(body, lyrics) {
  const lines = lyrics.split('\n').map((l) => l.trim()).filter((l) => l && !isHeading(l));
  let section = '';
  let used = 0;
  const out = body.split('\n').map((line) => {
    const h = isHeading(line);
    if (h) { section = h; return line; }
    const chords = chordsIn(line);
    if (!chords.length || /intro|outro|instrumental|solo/i.test(section) || used >= lines.length) return line;
    const words = lines[used++].split(/\s+/);
    const slots = words.map(() => '');
    const tail = [];
    chords.forEach((c, i) => {
      const at = Math.floor((i * words.length) / chords.length);
      if (slots[at] && at === words.length - 1) tail.push('[' + c + ']'); else slots[at] += '[' + c + ']';
    });
    return words.map((w, i) => slots[i] + w).concat(tail).join(' ');
  });
  return { body: out.concat(lines.slice(used)).join('\n'), used, extra: lines.length - used };
}

function introChords(body) {
  let inside = false; const got = [];
  for (const l of body.split('\n')) {
    const h = isHeading(l);
    if (h) { if (inside) break; inside = /intro/i.test(h); } else if (inside) got.push(...chordsIn(l));
  }
  return (got.length ? got : chordsIn(body).slice(0, 4)).slice(0, 8);
}
export function makeTab(body, tuningId) {
  const { names } = TUNINGS[tuningId];
  const bars = introChords(body).map((c) => ({ c, v: voicing(c, tuningId) })).filter((b) => b.v);
  const pattern = [0, 1, 2, 3, 2, 1, 2, 1];
  const systems = [];
  for (let i = 0; i < bars.length; i += 4) {
    const set = bars.slice(i, i + 4);
    const rows = [3, 2, 1, 0].map((s) => names[s] + '|' + set.map(({ v }) => pattern.map((p) => {
      const f = p === s && v[s] !== null ? String(v[s]) : '-';
      return f.padEnd(2, '-');
    }).join('') + '|').join(''));
    systems.push(['  ' + set.map(({ c }) => ('[' + c + ']').padEnd(17)).join('').trimEnd(), ...rows].join('\n'));
  }
  return systems.join('\n\n');
}

// A written melody as tab: each note goes on the string that needs the lowest fret, up an octave if the tuning starts higher.
export function melodyTab(intro, tuningId) {
  const { names, midi } = TUNINGS[tuningId];
  const lowest = Math.min(...intro.flatMap((b) => b.notes.map(([n]) => n)));
  const up = Math.max(0, Math.ceil((Math.min(...midi) - lowest) / 12)) * 12;
  const bars = intro.map(({ chord, notes }) => {
    const rows = ['', '', '', ''];
    for (const [n, len] of notes) {
      const frets = midi.map((open) => n + up - open);
      const low = Math.min(...frets.filter((f) => f >= 0));
      const at = frets.indexOf(low);
      rows.forEach((_, s) => { rows[s] += (s === at ? String(low) : '').padEnd(len * 2, '-'); });
    }
    return { label: chord ? '[' + chord + ']' : '', rows };
  });
  const cut = bars.length > 5 ? 5 : bars.length;
  return [bars.slice(0, cut), bars.slice(cut)].filter((s) => s.length).map((set) => [
    '  ' + set.map((b) => b.label.padEnd(b.rows[0].length + 1)).join('').trimEnd(),
    ...[3, 2, 1, 0].map((s) => names[s] + '|' + set.map((b) => b.rows[s] + '|').join('')),
  ].join('\n')).join('\n\n');
}
