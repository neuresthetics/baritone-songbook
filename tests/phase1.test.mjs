import test from 'node:test'; import assert from 'node:assert/strict';
import { fingerNumbers, fingersFor } from '../src/music.js';
import { chordPro, lyricsOnly, uniqueChords, fileBase } from '../src/export.js';
import { AMAZING_GRACE, THE_DANCE } from '../src/songs.js';

test('quick win 7: suggested finger numbers', () => {
  assert.deepEqual(fingerNumbers([0, 0, 0, 3]), [0, 0, 0, 1]); // baritone G: one finger
  assert.deepEqual(fingerNumbers([2, 0, 1, 0]), [2, 0, 1, 0]); // baritone C: fret 1 = finger 1, fret 2 = finger 2
  assert.deepEqual(fingerNumbers([0, 2, 3, 2]), [0, 1, 2, 1]); // baritone D
  assert.deepEqual(fingerNumbers([3, 2, 1, 1]), [3, 2, 1, 1]); // baritone F
  assert.deepEqual(fingerNumbers([2, 2, 2, 0]), [1, 1, 1, 0]); // same fret, same finger
  assert.deepEqual(fingerNumbers([0, 0, 0, 0]), [0, 0, 0, 0]);
  const barre = [1, 3, 3, 1];
  assert.ok(fingersFor(barre).barre);
  assert.deepEqual(fingerNumbers(barre), [1, 2, 2, 1]);
  for (const v of [[4, 4, 3, 2], [5, 7, 7, 5], [2, 1, 2, 0]]) assert.ok(fingerNumbers(v).every((n) => n >= 0 && n <= 4));
});

test('quick win 1: ChordPro export', () => {
  const cp = chordPro(AMAZING_GRACE);
  assert.match(cp, /^\{title: Amazing Grace\}\n\{artist: Traditional\}\n\{composer: John Newton\}\n\{key: G\}\n/);
  assert.match(cp, /\{start_of_tab\}\n[\s\S]+\{end_of_tab\}/);
  assert.match(cp, /A\[G\]mazing \[G7\]grace/);
  assert.ok(cp.endsWith('\n'));
  assert.match(chordPro(THE_DANCE), /\{title: The Dance\}/);
});

test('quick win 1: lyrics-only export drops every chord and keeps headings', () => {
  const t = lyricsOnly(AMAZING_GRACE);
  assert.ok(!/\[[A-G]/.test(t), t);
  assert.match(t, /^Amazing Grace\nTraditional {3}\| {3}Written by John Newton\n\nVerse 1:\nAmazing grace, how sweet the sound\n/);
  const d = lyricsOnly(THE_DANCE);
  assert.ok(!/\[/.test(d), d);
  assert.ok(!d.includes('___'), d);
  assert.match(d, /Chorus:/);
  assert.equal(fileBase({ title: "Dad's Tune / No. 1" }), 'Dads-Tune-No-1');
});

test('quick win 2: unique chord count', () => {
  assert.equal(uniqueChords(AMAZING_GRACE), 6); // G G7 C Em D D7
  assert.equal(uniqueChords(THE_DANCE), 6);
  assert.equal(uniqueChords({ ...AMAZING_GRACE, body: '[G]a [G]b [C]c', intro: null, tabs: {} }), 2);
});
