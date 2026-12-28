// Parser checks for Import: ChordPro, plain text with inline or chords-above chords, tabs, scanned PDFs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFile, parseChordPro, parseText, chordsAboveToInline, isChordLine, slugId, dupKey, decodeText } from '../src/import.js';

test('ChordPro directives become title, artist, writer, key, headings and a tab', () => {
  const [s] = parseChordPro('{title: Lantern Song}\n{artist: Made Up}\n{composer: A. Person}\n{key: G}\n{capo: 2}\n{start_of_tab}\nD|--0--2--|\nG|--1-----|\n{end_of_tab}\n{comment: Verse 1}\n[G]Little [C]lantern [G]glowing\n# ignored\n{soc}\n[C]Shine on [D]home\n{eoc}\n');
  assert.equal(s.title, 'Lantern Song');
  assert.equal(s.artist, 'Made Up');
  assert.equal(s.credit, 'A. Person');
  assert.equal(s.key, 'G');
  assert.equal(s.body, 'Capo 2\n\nVerse 1:\n[G]Little [C]lantern [G]glowing\nChorus:\n[C]Shine on [D]home');
  assert.deepEqual(s.tabs, { DGBE: 'D|--0--2--|\nG|--1-----|' });
});

test('{new_song} splits a ChordPro file into several songs', () => {
  const songs = parseChordPro('{new_song}\n{title: One}\n[G]a\n{ns}\n{title: Two}\nAm  F\nwords here now\n');
  assert.deepEqual(songs.map((s) => s.title), ['One', 'Two']);
  assert.equal(songs[1].body, '[Am]word[F]s here now');
});

test('a byte-order mark and Windows line endings are fine', () => {
  const [s] = parseFile('bom.pro', '\uFEFF{title: BOM Song}\r\n[C]Hello\r\n');
  assert.equal(s.title, 'BOM Song');
  assert.equal(s.body, '[C]Hello');
});

test('plain text: title and "by" line, chords above lyrics placed by column, inline chords kept', () => {
  const s = parseText('River Morning\nby Nobody\n\nVerse 1\nG        C        G\nRow the boat along the stream\n   D\nHome again\n\nChorus:\n[Am]Already [F]inline\n', 'river.txt');
  assert.equal(s.title, 'River Morning');
  assert.equal(s.artist, 'Nobody');
  assert.equal(s.body, 'Verse 1:\n[G]Row the b[C]oat along[G] the stream\nHom[D]e again\n\nChorus:\n[Am]Already [F]inline');
});

test('plain text: Title:/Artist:/Key: lines and a chords-only intro', () => {
  const s = parseText('Title: Harbor Lights\nArtist: Someone Else\nKey: D\n\nIntro:\nD  A  Bm  G\n\nVerse 1:\nD              A\nLights across the water\n');
  assert.equal(s.title, 'Harbor Lights');
  assert.equal(s.artist, 'Someone Else');
  assert.equal(s.key, 'D');
  assert.equal(s.body, 'Intro:\n[D] [A] [Bm] [G]\n\nVerse 1:\n[D]Lights across t[A]he water');
});

test('plain text tab lines are kept as a tab', () => {
  const [s] = parseFile('tabs.txt', 'Tab Tune\n\nD|--0--2--3--|\nG|--1--------|\nB|-----------|\nE|-----------|\n\n[G]After the tab\n');
  assert.equal(s.title, 'Tab Tune');
  assert.equal(s.body, 'Tab:\n\n[G]After the tab');
  assert.equal(s.tabs.DGBE, 'D|--0--2--3--|\nG|--1--------|\nB|-----------|\nE|-----------|');
});

test('a file with no title line takes its title from the file name', () => {
  const [s] = parseFile('my_song.txt', '[G]Only [C]lines\n');
  assert.equal(s.title, 'Only lines'.replace('Only lines', 'my song'));
});

test('chord line detection', () => {
  for (const l of ['G  C  D', '| Am | F |', 'G/B  Dsus4  Em7', 'N.C.  G']) assert.ok(isChordLine(l), l);
  for (const l of ['Row the boat', 'A day in the life', 'Verse 1', '']) assert.ok(!isChordLine(l), l);
  assert.equal(chordsAboveToInline('[G]already inline'), '[G]already inline');
});

test('a PDF with no text layer becomes a placeholder song with a note', () => {
  const [s] = parseFile('Old_Scan.pdf', '', { pdf: true });
  assert.equal(s.title, 'Old Scan');
  assert.equal(s.scanned, true);
  assert.match(s.body, /scanned page/);
});

test('PDF text with chords above lyrics is converted by column', () => {
  const [s] = parseFile('orchard.pdf', 'Orchard Song\nby Test Writer\n\nG            C\nApples       falling down\n', { pdf: true });
  assert.equal(s.title, 'Orchard Song');
  assert.equal(s.artist, 'Test Writer');
  assert.match(s.body, /^\[G\]Apples +\[C\]falling down$/);
});

test('ids are url-safe and unique, duplicates match on title + artist ignoring case and punctuation', () => {
  const taken = new Set(['lantern-song']);
  assert.equal(slugId('Lantern Song', taken), 'lantern-song-2');
  assert.equal(slugId("Don't Stop!", taken), 'dont-stop');
  assert.equal(slugId('***', taken), 'song');
  assert.equal(dupKey({ title: 'Lantern  Song!', artist: 'MADE UP' }), dupKey({ title: 'lantern song', artist: 'made up' }));
  assert.notEqual(dupKey({ title: 'Lantern Song', artist: 'A' }), dupKey({ title: 'Lantern Song', artist: 'B' }));
});

test('Windows-1252 text decodes', () => {
  assert.equal(decodeText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]).buffer), 'café');
  assert.equal(decodeText(new TextEncoder().encode('caf\u00e9').buffer), 'café');
});
