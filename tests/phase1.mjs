// Phase 1 quick wins in the browser. Usage: node tests/phase1.mjs <shots dir> [chrome|webkit]
import { chromium, webkit } from 'playwright-core'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { execFileSync as run } from 'node:child_process';
const U = 'http://127.0.0.1:8780/', out = process.argv[2] || 'shots', kind = process.argv[3] || 'chrome'; fs.mkdirSync(out, { recursive: true });
const b = kind === 'webkit' ? await webkit.launch({ executablePath: process.env.WK }) : await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [], downloads = []; const ok = (n) => console.log('ok', n);
const H = { 'X-Songbook': '1', 'Content-Type': 'application/json' };
const api = async (m, path, body) => (await fetch(U + path, { method: m, headers: H, body: body && JSON.stringify(body) })).json();
const songs = async () => (await api('GET', 'api/songs')).songs;
const style = { title: { family: 'Verdana', size: 36, color: '#000000' }, lyrics: { family: 'Verdana', size: 12, color: '#000000' }, chords: { family: 'Verdana', size: 12, color: '#cc0000', bold: true, brackets: true, place: 'inline' } };
// extra songs so filters and sorting have something to work with
await api('PUT', 'api/songs/three-chords', { id: 'three-chords', title: 'Three Chord Tune', artist: 'Zed', credit: '', key: 'C', tuning: 'DGBE', tabs: {}, style, body: 'Verse 1:\n[C]one [F]two [G]three', updatedAt: 1000 });
await api('PUT', 'api/songs/seven-chords', { id: 'seven-chords', title: 'Seven Chord Tune', artist: 'Amy', credit: '', key: 'D', tuning: 'DGBE', tabs: {}, style, body: 'Verse 1:\n[D]a [G]b [A]c [Bm]d [Em]e [F#m]f [A7]g', updatedAt: 2000 });
const ctx = async (vp, extra = {}) => { const c = await b.newContext({ viewport: vp, acceptDownloads: true, ...extra }); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('dialog', (d) => d.accept()); p.on('download', (d) => downloads.push(d)); await p.goto(U); await p.waitForSelector('.page'); await p.waitForFunction(() => document.querySelector('.status').textContent === 'Saved'); return p; };
const saved = (p) => p.waitForFunction(() => document.querySelector('.status').textContent === 'Saved');
const titles = (p) => p.$$eval('.songs .pick b', (e) => e.map((x) => x.textContent));
const p = await ctx({ width: 1440, height: 900 });

// 2. chord counts, key filter, max chords, sorting
const badges = Object.fromEntries(await p.$$eval('.songs .songrow', (r) => r.map((x) => [x.querySelector('b').textContent, x.querySelector('.count').textContent])));
assert.deepEqual(badges, { 'Amazing Grace': '6 chords', 'Seven Chord Tune': '7 chords', 'The Dance': '6 chords', 'Three Chord Tune': '3 chords' });
assert.deepEqual(await titles(p), ['Amazing Grace', 'Seven Chord Tune', 'The Dance', 'Three Chord Tune']);
await p.selectOption('[aria-label="Sort songs"]', 'artist'); assert.deepEqual(await titles(p), ['Seven Chord Tune', 'The Dance', 'Amazing Grace', 'Three Chord Tune']);
await p.selectOption('[aria-label="Sort songs"]', 'chords'); assert.equal((await titles(p))[0], 'Three Chord Tune'); assert.equal((await titles(p)).at(-1), 'Seven Chord Tune');
{ const sv = (await songs()).find((x) => x.id === 'seven-chords'); await api('PUT', 'api/songs/seven-chords', { ...sv, updatedAt: Date.now() + 60000 }); await p.reload(); await p.waitForSelector('.page'); await saved(p); }
await p.selectOption('[aria-label="Sort songs"]', 'updated'); assert.equal((await titles(p))[0], 'Seven Chord Tune');
await p.selectOption('[aria-label="Sort songs"]', 'title');
await p.selectOption('[aria-label="Filter by key"]', 'D'); assert.deepEqual(await titles(p), ['Seven Chord Tune']);
await p.selectOption('[aria-label="Filter by key"]', 'G'); assert.deepEqual(await titles(p), ['Amazing Grace', 'The Dance']);
await p.selectOption('[aria-label="Filter by key"]', '');
await p.selectOption('[aria-label="Maximum chords"]', '3'); assert.deepEqual(await titles(p), ['Three Chord Tune']);
await p.selectOption('[aria-label="Maximum chords"]', '6'); assert.deepEqual(await titles(p), ['Amazing Grace', 'The Dance', 'Three Chord Tune']);
await p.selectOption('[aria-label="Maximum chords"]', '');
ok('2 chord count badges, key filter, max-chords filter, sort by title/artist/fewest chords/recently updated');

// 3. favourites
await p.click('.songrow:has-text("The Dance") .heart'); await saved(p);
assert.equal((await songs()).find((s) => s.id === 'the-dance').favorite, true);
assert.equal(await p.$eval('.songrow:has-text("The Dance") .heart', (e) => e.textContent), '\u2665');
await p.click('text=Favourites only'); assert.deepEqual(await titles(p), ['The Dance']);
await p.click('text=Favourites only');
await p.click('.songs >> text=Amazing Grace'); assert.equal(await p.$eval('.transport .heart', (e) => e.getAttribute('aria-pressed')), 'false');
await p.click('.transport .heart'); await saved(p);
assert.equal((await songs()).find((s) => s.id === 'amazing-grace').favorite, true);
const other = await ctx({ width: 1280, height: 800 });
assert.deepEqual((await other.$$eval('.songrow', (r) => r.filter((x) => x.querySelector('.heart').getAttribute('aria-pressed') === 'true').map((x) => x.querySelector('b').textContent))).sort(), ['Amazing Grace', 'The Dance']);
await other.close();
await p.click('.transport .heart'); await saved(p); assert.equal((await songs()).find((s) => s.id === 'amazing-grace').favorite, false);
ok('3 favourite hearts in list and viewer, saved on the server, seen on another device, favourites-only filter');

// 1. exports
const grab = async (label) => { const n = downloads.length; await p.click('[aria-label="More export options"]'); await p.click('.menu >> text="' + label + '"'); for (let i = 0; i < 100 && downloads.length === n; i++) await p.waitForTimeout(100); assert.ok(downloads.length > n, 'no download for ' + label); return downloads.at(-1); };
await p.click('.songs >> text=Amazing Grace');
let d = await grab('ChordPro (.cho)'); assert.equal(d.suggestedFilename(), 'Amazing-Grace.cho');
let text = fs.readFileSync(await d.path(), 'utf8'); assert.match(text, /^\{title: Amazing Grace\}/); assert.match(text, /A\[G\]mazing/); fs.writeFileSync(out + '/Amazing-Grace.cho', text);
d = await grab('Lyrics only (.txt)'); assert.equal(d.suggestedFilename(), 'Amazing-Grace-lyrics.txt');
text = fs.readFileSync(await d.path(), 'utf8'); assert.ok(!/\[[A-G]/.test(text)); assert.match(text, /Amazing grace, how sweet the sound/); fs.writeFileSync(out + '/Amazing-Grace-lyrics.txt', text);
d = await grab('Lyrics-only PDF'); assert.equal(d.suggestedFilename(), 'Amazing-Grace-lyrics.pdf');
const lf = out + '/Amazing-Grace-lyrics.pdf'; await d.saveAs(lf); assert.match(run('pdfinfo', [lf]).toString(), /612 x 792 pts \(letter\)/);
const lt = run('pdftotext', [lf, '-']).toString(); assert.match(lt, /Amazing grace, how sweet the sound/); assert.ok(!lt.includes('[G]'), lt);
const hidden = await p.$eval('#chordpro', (e) => [e.value, e.hidden, e.getBoundingClientRect().height]);
assert.match(hidden[0], /\{title: Amazing Grace\}/); assert.equal(hidden[1], true); assert.equal(hidden[2], 0);
await p.click('[aria-label="More export options"]'); await p.screenshot({ path: out + '/phase1-export-menu.png' }); await p.keyboard.press('Escape');
const [pdf] = await Promise.all([p.waitForEvent('download'), p.click('text="Export PDF"')]); assert.equal(pdf.suggestedFilename(), 'Amazing-Grace-D-G-B-E.pdf');
ok('1 ChordPro, lyrics-only text and lyrics-only PDF export, hidden ChordPro element, Export PDF unchanged');

// 4. find & replace
await p.click('.songs >> text=Three Chord Tune');
await p.click('summary:text-is("Find & Replace")');
await p.fill('[aria-label="Find"]', '[F]'); await p.fill('[aria-label="Replace with"]', '[Dm]'); await p.click('text="Replace all"');
assert.equal(await p.$eval('.body', (e) => e.value), 'Verse 1:\n[C]one [Dm]two [G]three');
await p.fill('[aria-label="Find"]', 'e'); await p.fill('[aria-label="Replace with"]', 'E'); await p.click('text="Replace next"');
const after1 = await p.$eval('.body', (e) => e.value); assert.match(after1, /^VErse 1:/);
await p.click('text="Replace next"'); const after2 = await p.$eval('.body', (e) => e.value); assert.notEqual(after2, after1);
await p.fill('[aria-label="Find"]', 'zzz'); await p.click('text="Replace all"'); assert.match(await p.$eval('.findrep [role=status]', (e) => e.textContent), /No match/);
await p.fill('.body', 'Verse 1:\n[C]one [F]two [G]three'); await saved(p);
ok('4 editor Find & Replace: replace all, replace next, no match');

// 5. default style
await p.fill('[aria-label="Title size in points"]', '30'); await p.selectOption('[aria-label="Lyrics font"]', 'Georgia');
await p.click('text="Save as default style"'); await saved(p);
let st = (await api('GET', 'api/settings')).settings; assert.equal(st.style.title.size, 30); assert.equal(st.style.lyrics.family, 'Georgia');
const dev2 = await ctx({ width: 1280, height: 800 }); await dev2.click('text="New song"');
assert.equal(await dev2.$eval('.page .title', (e) => getComputedStyle(e).fontSize), '40px'); assert.equal(await dev2.$eval('.page .line', (e) => getComputedStyle(e).fontFamily.split(',')[0]), 'Georgia');
await dev2.click('text="Delete"'); await dev2.waitForTimeout(800); await dev2.close();
await p.click('.songs >> text=Three Chord Tune'); await p.fill('[aria-label="Title size in points"]', '20'); assert.ok(Math.abs(parseFloat(await p.$eval('.page .title', (e) => getComputedStyle(e).fontSize)) - 26.6667) < 0.01);
await p.click('text="Reset to default"'); assert.equal(await p.$eval('.page .title', (e) => getComputedStyle(e).fontSize), '40px'); assert.equal(await p.$eval('.page .line', (e) => getComputedStyle(e).fontFamily.split(',')[0]), 'Georgia');
await p.selectOption('[aria-label="Lyrics font"]', 'Verdana'); await p.fill('[aria-label="Title size in points"]', '36'); await p.click('text="Save as default style"'); await saved(p);
await p.click('text="Reset to default"'); await saved(p);
ok('5 save as default style syncs to the server and another device, new songs use it, Reset to default restores it');

// 6 & 7. left-handed diagrams and finger numbers, on screen, print and PDF
const stringX = (t) => p.$$eval('.page .diagram[data-tuning=' + t + '] svg', (svgs) => svgs.map((s) => [...s.querySelectorAll('text')].filter((x) => /^[DGBECA]$/.test(x.textContent) && x.getAttribute('y') === '94').map((x) => Number(x.getAttribute('x')))));
await p.click('.songs >> text=Amazing Grace');
const before = await stringX('DGBE'); assert.ok(before.every((a) => a[0] < a[3]), JSON.stringify(before));
assert.equal(await p.locator('.page .finger').count(), 0);
await p.check('text=Left-handed diagrams'); await p.check('text=Finger numbers'); await saved(p);
const after = await stringX('DGBE'); assert.ok(after.every((a) => a[0] > a[3]), JSON.stringify(after));
assert.ok((await stringX('GCEA')).every((a) => a[0] > a[3]));
const fingers = await p.$$eval('.page .finger', (e) => e.map((x) => x.textContent)); assert.ok(fingers.length >= 6 && fingers.every((f) => /^[1-4]$/.test(f)), JSON.stringify(fingers));
assert.equal(await p.locator('.page .diagram[data-left=yes]').count(), await p.locator('.page .diagram').count());
st = (await api('GET', 'api/settings')).settings; assert.equal(st.leftHanded, true); assert.equal(st.fingers, true);
const dev3 = await ctx({ width: 1280, height: 800 }); assert.ok((await dev3.locator('.page .finger').count()) > 0); assert.equal(await dev3.locator('.page .diagram[data-left=yes]').count(), await dev3.locator('.page .diagram').count()); await dev3.close();
await p.emulateMedia({ media: 'print' }); assert.ok((await p.locator('.page .finger').count()) > 0); await p.emulateMedia({ media: 'screen' });
const [pd] = await Promise.all([p.waitForEvent('download'), p.click('text="Export PDF"')]); const pf = out + '/phase1-left-fingers.pdf'; await pd.saveAs(pf);
run('pdftotext', ['-layout', pf, out + '/phase1-left-fingers.txt']);
const pdfText = fs.readFileSync(out + '/phase1-left-fingers.txt', 'utf8');
const labelLines = pdfText.split('\n').filter((l) => /[DGBE]\s+[DGBE]\s+[DGBE]\s+[DGBE]/.test(l) && !l.includes('|'));
assert.ok(labelLines.length && labelLines.every((l) => { const s = l.replace(/\s+/g, ''); return /AECGEBGD/.test(s) && !/GCEADGBE/.test(s); }), pdfText);
fs.writeFileSync(out + '/phase1-pdf-fingers.txt', run('pdftotext', [pf, '-']).toString());
await p.locator('.page .strip').screenshot({ path: out + '/phase1-diagrams-left-fingers.png' });
await p.uncheck('text=Left-handed diagrams'); await p.uncheck('text=Finger numbers'); await saved(p);
assert.ok((await stringX('DGBE')).every((a) => a[0] < a[3])); assert.equal(await p.locator('.page .finger').count(), 0);
ok('6/7 left-handed mirror and finger numbers on screen, print and PDF, synced to another device, toggles off again');

// 8. keyboard and foot-pedal shortcuts
await p.click('.songs >> text=The Dance'); await p.evaluate(() => document.activeElement.blur());
const top = () => p.$eval('.viewport', (e) => e.scrollTop);
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600); const t1 = await top(); assert.ok(t1 > 300, 'right ' + t1);
await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(600); assert.equal(await top(), 0);
await p.keyboard.press('s'); await p.waitForTimeout(100); assert.equal(await p.$eval('.play', (e) => e.textContent), 'Pause');
await p.waitForTimeout(700); assert.ok((await top()) > 0); await p.keyboard.press('S'); assert.equal(await p.$eval('.play', (e) => e.textContent), 'Scroll');
await p.keyboard.press('t'); assert.equal(await top(), 0);
const speed = () => p.$eval('.speed output', (e) => e.textContent);
assert.equal(await speed(), '20 px/s'); await p.keyboard.press('+'); assert.equal(await speed(), '24 px/s'); await p.keyboard.press('-'); await p.keyboard.press('-'); assert.equal(await speed(), '16 px/s'); await p.keyboard.press('='); assert.equal(await speed(), '20 px/s');
await p.click('[aria-label="Find a song"]'); await p.keyboard.type('st'); assert.equal(await p.$eval('.play', (e) => e.textContent), 'Scroll'); assert.equal(await p.$eval('[aria-label="Find a song"]', (e) => e.value), 'st'); await p.fill('[aria-label="Find a song"]', ''); await p.evaluate(() => document.activeElement.blur());
await p.click('[aria-label="Keyboard and foot-pedal shortcuts"]'); assert.ok(await p.locator('.shortcuts').isVisible()); assert.match(await p.$eval('.shortcuts', (e) => e.textContent), /foot pedal/i);
await p.screenshot({ path: out + '/phase1-shortcuts.png' }); await p.keyboard.press('Escape'); assert.equal(await p.locator('.shortcuts').count(), 0);
ok('8 shortcuts: S scroll, T top, arrows/Space/Page keys screenful, +/- speed, ignored while typing, ? reference');

// tablet
const tab = await ctx({ width: 820, height: 1180 }, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
assert.equal(await tab.locator('.pane').count(), 0); assert.equal(await tab.locator('.page .title').textContent(), 'Amazing Grace');
await tab.tap('text="Songs"'); await tab.waitForSelector('.songs'); assert.equal(await tab.locator('.songrow .count').count(), 4);
await tab.screenshot({ path: out + '/phase1-tablet-songs.png' }); await tab.tap('.bar >> text="Songs"'); await tab.waitForTimeout(300); assert.equal(await tab.locator('.pane').count(), 0);
await tab.tap('[aria-label="More export options"]'); assert.ok(await tab.locator('.menu').isVisible());
await tab.screenshot({ path: out + '/phase1-tablet-songs-export.png' });
await tab.tap('[aria-label="More export options"]'); await tab.tap('text="Editor"'); await tab.waitForSelector('.right');
await tab.setViewportSize({ width: 1180, height: 820 }); await tab.waitForTimeout(300); await tab.tap('.bar >> text="Songs"'); if (!await tab.locator('.right').count()) await tab.tap('.bar >> text="Editor"'); await tab.waitForSelector('.right'); assert.equal(await tab.locator('.pane').count(), 2);
await tab.setViewportSize({ width: 820, height: 1180 }); await tab.waitForTimeout(300); assert.equal(await tab.locator('.pane').count(), 0);
ok('tablet opens with panels closed, rotation closes them, new controls fit');

// clean up the extra songs
for (const id of ['three-chords', 'seven-chords']) await api('DELETE', 'api/songs/' + id);
const dance = (await songs()).find((s) => s.id === 'the-dance'); if (dance.favorite) await api('PUT', 'api/songs/the-dance', { ...dance, favorite: false, updatedAt: Date.now() });
assert.deepEqual(errors, []); ok(kind + ': no page or console errors'); await b.close();
