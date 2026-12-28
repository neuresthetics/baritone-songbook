// Round trip: Export ChordPro, then Import, gives the identical song (apart from id and updatedAt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chordPro } from '../src/export.js';
import { parseFile } from '../src/import.js';
import { AMAZING_GRACE, THE_DANCE, DEFAULT_STYLE } from '../src/songs.js';

const content = (s) => { const { id, updatedAt, ...rest } = s; return JSON.parse(JSON.stringify(rest)); };
const roundTrip = (song) => {
  const [p] = parseFile('song.cho', chordPro(song));
  return { title: p.title, artist: p.artist || '', credit: p.credit || '', key: p.key || '', tuning: p.tuning || 'DGBE', tabs: p.tabs || {}, style: p.style || DEFAULT_STYLE, body: p.body, ...(p.intro ? { intro: p.intro } : {}), ...(p.favorite ? { favorite: true } : {}) };
};

test('Export ChordPro then Import restores the starter songs exactly', () => {
  for (const s of [AMAZING_GRACE, THE_DANCE]) assert.deepEqual(roundTrip(s), content(s), s.title);
});

test('Export ChordPro then Import keeps tuning, custom tabs, style and favourite', () => {
  const s = { ...AMAZING_GRACE, tuning: 'CGEA', favorite: true, tabs: { CGEA: 'C|--0--|\nG|--2--|', DGBE: 'D|--3--|' }, style: { ...DEFAULT_STYLE, lyrics: { family: 'Georgia', size: 14, color: '#222222' }, chords: { ...DEFAULT_STYLE.chords, place: 'above' } } };
  assert.deepEqual(roundTrip(s), content(s));
});

test('the server parser restores the same song too', () => {
  const code = 'import sys, json\nsys.path.insert(0, ".")\nimport songimport as S\nfor text in json.load(sys.stdin):\n    print(json.dumps(S.parse_file("song.cho", text)))\n';
  const out = execFileSync('python3', ['-c', code], { input: JSON.stringify([chordPro(AMAZING_GRACE), chordPro(THE_DANCE)]), encoding: 'utf8' });
  const parsed = out.trim().split('\n').map((l) => JSON.parse(l)[0]);
  [AMAZING_GRACE, THE_DANCE].forEach((s, i) => {
    const p = parsed[i];
    const back = { title: p.title, artist: p.artist || '', credit: p.credit || '', key: p.key || '', tuning: p.tuning || 'DGBE', tabs: p.tabs || {}, style: p.style || DEFAULT_STYLE, body: p.body, ...(p.intro ? { intro: p.intro } : {}), ...(p.favorite ? { favorite: true } : {}) };
    assert.deepEqual(back, content(s), s.title);
  });
});
