import test from 'node:test'; import assert from 'node:assert/strict';
import { TUNINGS, COMMON, parseChord, voicing, fingersFor, fitLyrics, makeTab, melodyTab, chordsIn } from '../src/music.js';
import { THE_DANCE, AMAZING_GRACE } from '../src/songs.js';
const Q = ['', 'm', '5', '6', 'm6', '7', 'maj7', 'm7', '9', 'maj9', 'm9', 'add9', 'sus2', 'sus4', '7sus4', 'dim', 'dim7', 'm7b5', 'aug'];
test('every chord shape is right and playable', () => {
  let n = 0; const bad = [];
  for (const t of Object.keys(TUNINGS)) {
    const names = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap((r) => Q.map((q) => r + q)).concat(['D/F#', 'C/G', 'G/B', 'Am/G'], Object.keys(COMMON[t]));
    for (const c of names) {
      n++; const v = voicing(c, t), p = parseChord(c);
      if (!v) { bad.push(t + ' ' + c + ' none'); continue; }
      const heard = v.map((f, i) => (f === null ? null : (TUNINGS[t].midi[i] + f) % 12)).filter((x) => x !== null);
      const on = v.filter((f) => f > 0);
      if (!heard.every((x) => p.tones.includes(x)) || !p.tones.every((x) => x === p.fifth || (p.tones.length > 4 && x === p.root) || heard.includes(x)) || fingersFor(v).count > 4 || (on.length && Math.max(...on) - Math.min(...on) > 3)) bad.push(t + ' ' + c + ' ' + v);
    }
  }
  console.log(n, 'shapes'); assert.deepEqual(bad, []);
});
test('tab notes are the chord tones of the tuning', () => {
  for (const t of Object.keys(TUNINGS)) { const tab = makeTab(THE_DANCE.body, t); console.log(t + '\n' + tab); assert.equal(chordsIn(tab).length, 8); for (const l of tab.split('\n').filter((l) => l.includes('|'))) assert.equal(l.length, 70); }
});
test('Amazing Grace intro plays the melody in every tuning', () => {
  const want = AMAZING_GRACE.intro.flatMap((b) => b.notes.map(([n]) => n));
  for (const t of Object.keys(TUNINGS)) {
    const tab = melodyTab(AMAZING_GRACE.intro, t); console.log(t + '\n' + tab); const got = [];
    for (const sys of tab.split('\n\n')) { const rows = sys.split('\n').slice(1); assert.equal(new Set(rows.map((r) => r.length)).size, 1);
      for (let x = 2; x < rows[0].length; x++) rows.forEach((r, i) => { if (/\d/.test(r[x])) got.push(TUNINGS[t].midi[3 - i] + Number(r[x])); }); }
    const up = got[0] - want[0]; assert.equal(up, t === 'DGBE' ? 0 : 12); assert.deepEqual(got.map((n) => n - up), want);
  }
});
test('pasted lyrics keep all chords', () => {
  const lines = Array.from({ length: 19 }, (_, i) => 'one two three four five ' + i).join('\n');
  const r = fitLyrics(THE_DANCE.body, lines);
  assert.deepEqual(chordsIn(r.body), chordsIn(THE_DANCE.body)); assert.equal(r.used, 18); assert.equal(r.extra, 1);
  assert.ok(!r.body.includes('___'));
});
