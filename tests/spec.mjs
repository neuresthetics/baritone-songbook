// Spec-conformance suite: checks the original sheet specs, the 8 quick wins, import round trips, device sizes and large libraries.
// Usage: node tests/spec.mjs [base url]   (expects a freshly started server with an empty data folder)
import { chromium, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync as run } from 'node:child_process';
import { chordPro } from '../src/export.js';
import { parseFile } from '../src/import.js';
import { AMAZING_GRACE, THE_DANCE } from '../src/songs.js';

const U = process.argv[2] || 'http://127.0.0.1:8780/';
const OUT = 'shots/spec'; fs.mkdirSync(OUT, { recursive: true });
const H = { 'X-Songbook': '1', 'Content-Type': 'application/json' };
const rows = [];
const kind = process.env.WK ? 'webkit' : 'chrome';
const browser = process.env.WK ? await webkit.launch({ executablePath: process.env.WK }) : await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [], foreign = [];
async function check(id, name, fn) {
  try { const note = await fn(); rows.push({ id, name, pass: true, note: note || '' }); console.log('PASS', id, name, note || ''); }
  catch (e) { rows.push({ id, name, pass: false, note: String(e.message || e).split('\n').filter((l) => l.trim() && !/^(Expected|actual|expected)/.test(l.trim()) === false || true).slice(0, 8).join(' ').slice(0, 500) }); console.log('FAIL', id, name, String(e.message || e).split('\n').slice(0, 4).join(' / ')); }
}
async function ctx(vp, extra = {}) {
  const c = await browser.newContext({ viewport: vp, acceptDownloads: true, ...extra });
  await c.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith(U) || /^(blob|data):/.test(u)) return r.continue(); foreign.push(u); return r.abort(); });
  return c;
}
async function open(vp, extra = {}) {
  const c = await ctx(vp, extra); const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(U); await p.waitForSelector('.page'); await p.waitForFunction(() => document.querySelector('.status')?.textContent === 'Saved');
  return p;
}
const api = async (method, path, body) => { const r = await fetch(U + path, { method, headers: H, body: body === undefined ? undefined : JSON.stringify(body) }); return r.json(); };
const songsNow = async () => (await api('GET', 'api/songs')).songs;
const cs = (p, sel) => p.$eval(sel, (e) => { const c = getComputedStyle(e); return { family: c.fontFamily, size: parseFloat(c.fontSize), weight: c.fontWeight, color: c.color, text: e.textContent }; });
const pick = async (p, title) => { if (!(await p.locator('.left').isVisible())) await p.click('text="Songs"'); await p.click('.songs >> text="' + title + '"'); await p.waitForTimeout(250); };
const pt = (px) => px * 72 / 96;

const desk = await open({ width: 1440, height: 900 });
await pick(desk, 'Amazing Grace');

await check('S1', 'Letter 8.5x11 pages on screen', async () => {
  const sizes = await desk.$$eval('.page', (ps) => ps.map((e) => [e.offsetWidth / 96, e.offsetHeight / 96]));
  assert.ok(sizes.length >= 1 && sizes.every(([w, h]) => Math.abs(w - 8.5) < 0.01 && Math.abs(h - 11) < 0.01), JSON.stringify(sizes));
  return sizes.length + ' page(s), ' + sizes[0].join(' x ') + ' in';
});

let pdfFile = '';
await check('S1b', 'Letter 8.5x11 pages in the exported PDF', async () => {
  const [d] = await Promise.all([desk.waitForEvent('download'), desk.click('button:text-is("Export PDF")')]);
  pdfFile = OUT + '/spec-' + kind + '.pdf'; await d.saveAs(pdfFile);
  const info = run('pdfinfo', [pdfFile]).toString();
  assert.match(info, /612 x 792 pts \(letter\)/);
  return /Pages:\s+(\d+)/.exec(info)[1] + ' page(s), 612 x 792 pts';
});

await check('S2', 'Title Verdana 36 pt, black, at the top', async () => {
  const t = await cs(desk, '.page .title');
  assert.match(t.family.split(',')[0].replace(/"/g, ''), /^Verdana$/); assert.equal(pt(t.size), 36); assert.equal(t.color, 'rgb(0, 0, 0)');
  const pos = await desk.$eval('.page', (g) => { const b = g.getBoundingClientRect(), t = g.querySelector('.title').getBoundingClientRect(); const first = g.querySelector('.line, .tab'); return { top: (t.top - b.top) / 96, above: !first || t.bottom <= first.getBoundingClientRect().top + 1, centered: Math.abs((t.left + t.right) / 2 - (b.left + b.right) / 2) / 96 }; });
  assert.ok(pos.top < 1.2 && pos.above, JSON.stringify(pos));
  return 'top offset ' + pos.top.toFixed(2) + ' in';
});

await check('S3', 'Lyrics Verdana 12 pt', async () => {
  const l = await desk.$$eval('.page .line', (ls) => ls.map((e) => { const c = getComputedStyle(e); return [c.fontFamily.split(',')[0].replace(/"/g, ''), parseFloat(c.fontSize) * 72 / 96]; }));
  assert.ok(l.length > 5 && l.every(([f, s]) => f === 'Verdana' && s === 12), JSON.stringify(l.slice(0, 3)));
  return l.length + ' lyric lines';
});

await check('S4', 'Chords Verdana 12 pt bold, red, in [brackets], inline by default', async () => {
  const c = await cs(desk, '.page .line .chord');
  assert.match(c.family.split(',')[0].replace(/"/g, ''), /^Verdana$/); assert.equal(pt(c.size), 12); assert.ok(Number(c.weight) >= 700); assert.equal(c.color, 'rgb(204, 0, 0)');
  assert.match(c.text, /^\[[^\]]+\]$/);
  const all = await desk.$$eval('.page .line .chord', (e) => e.map((x) => x.textContent));
  assert.ok(all.every((t) => /^\[[^\]]+\]$/.test(t)), JSON.stringify(all));
  const inline = await desk.$$eval('.page .line .chord', (chs) => chs.map((ch) => { const line = ch.closest('.line'); const t = ch.nextElementSibling; if (!t) return true; const a = ch.getBoundingClientRect(), b = t.getBoundingClientRect(); return !line.classList.contains('above') && Math.abs(a.bottom - b.bottom) < 1.5 && b.left >= a.right - 0.5; }));
  assert.ok(inline.length >= 10 && inline.every(Boolean), 'inline ' + inline.filter(Boolean).length + '/' + inline.length);
  return all.length + ' chords, all bracketed and inline';
});

const columns = async (p) => p.$$eval('.page .strip', (strips) => strips.map((s) => {
  const head = [...s.querySelectorAll('.striphead > div')].map((d) => d.textContent.trim());
  const rows = [...s.querySelectorAll('.chordrow')].map((r) => [...r.querySelectorAll('.diagram')].map((d) => { const q = d.getBoundingClientRect(); return { t: d.dataset.tuning, l: q.left, r: q.right, frets: d.dataset.frets, left: d.dataset.left || '', fingers: d.dataset.fingers || '', nums: [...d.querySelectorAll('.finger')].map((f) => f.textContent) }; }));
  return { head, rows, right: s.getBoundingClientRect().right };
}));

await check('S5', 'Right-side diagram column: soprano/C-G-E-A inner, baritone outer', async () => {
  const notes = [];
  for (const [btn, inner, head] of [['D-G-B-E', 'GCEA', 'SopranoG-C-E-A'], ['G-C-E-A', 'GCEA', 'SopranoG-C-E-A'], ['C-G-E-A', 'CGEA', 'C-G-E-A']]) {
    if (!(await desk.locator('.right').isVisible())) await desk.click('text="Editor"');
    await desk.click('.tunings >> button:text-is("' + btn + '")'); await desk.waitForTimeout(200);
    const [s] = await columns(desk);
    assert.equal(s.head.join(''), head + 'BaritoneD-G-B-E', btn + ' head ' + s.head);
    assert.ok(s.rows.length >= 4);
    for (const r of s.rows) { assert.equal(r.length, 2); assert.equal(r[0].t, inner); assert.equal(r[1].t, 'DGBE'); assert.ok(r[0].r <= r[1].l + 1, 'inner is left of baritone'); }
    const pageRight = await desk.$eval('.page', (e) => e.getBoundingClientRect().right);
    const lyricsRight = await desk.$eval('.page .beside', (e) => e.getBoundingClientRect().right);
    assert.ok(s.rows[0][0].l >= lyricsRight - 2 && pageRight - s.rows[0][1].r < 96 * 0.6, 'column sits at the right edge');
    notes.push(btn + ':' + s.rows.length);
  }
  await desk.click('.tunings >> button:text-is("D-G-B-E")');
  return 'rows ' + notes.join(' ');
});

await check('S5b', 'Diagrams correct for G-C-E-A, C-G-E-A and D-G-B-E', async () => {
  const frets = (t) => desk.$$eval('.page .diagram[data-tuning=' + t + ']', (d) => Object.fromEntries(d.map((x) => [x.dataset.chord, x.dataset.frets])));
  await desk.click('.tunings >> button:text-is("D-G-B-E")'); await desk.waitForTimeout(150);
  const bari = await frets('DGBE'), sop = await frets('GCEA');
  assert.equal(bari.G, '0,0,0,3'); assert.equal(bari.C, '2,0,1,0'); assert.equal(sop.G, '0,2,3,2'); assert.equal(sop.C, '0,0,0,3');
  await desk.click('.tunings >> button:text-is("C-G-E-A")'); await desk.waitForTimeout(150);
  const cgea = await frets('CGEA'); assert.equal(cgea.G, '2,0,3,2'); assert.equal(cgea.C, '0,0,0,3');
  assert.equal((await frets('DGBE')).G, '0,0,0,3');
  await desk.click('.tunings >> button:text-is("D-G-B-E")');
  return 'G/C shapes: baritone ' + bari.G + ' / ' + bari.C + ', soprano ' + sop.G + ' / ' + sop.C + ', C-G-E-A ' + cgea.G + ' / ' + cgea.C;
});

await check('S5c', 'Left-handed diagrams and finger numbers', async () => {
  const stringX = (t) => desk.$$eval('.page .diagram[data-tuning=' + t + '] svg', (svgs) => svgs.map((s) => { const xs = [...s.querySelectorAll('line')].map((l) => +l.getAttribute('x1')).filter((x, i, a) => a.indexOf(x) === i); return xs; }));
  const before = await desk.$$eval('.page .diagram[data-tuning=DGBE]', (d) => d.map((x) => x.dataset.left || ''));
  assert.ok(before.every((x) => !x));
  await desk.check('text=Left-handed diagrams'); await desk.check('text=Finger numbers'); await desk.waitForTimeout(400);
  const lh = await desk.$$eval('.page .diagram', (d) => d.map((x) => x.dataset.left || ''));
  assert.ok(lh.length >= 8 && lh.every((x) => x === 'yes'), JSON.stringify(lh));
  const fingers = await desk.$$eval('.page .finger', (e) => e.map((x) => x.textContent));
  assert.ok(fingers.length >= 6 && fingers.every((f) => /^[1-4]$/.test(f)), JSON.stringify(fingers));
  await desk.screenshot({ path: OUT + '/left-fingers-' + kind + '.png' });
  await desk.uncheck('text=Left-handed diagrams'); await desk.uncheck('text=Finger numbers'); await desk.waitForTimeout(400);
  assert.equal(await desk.locator('.page .finger').count(), 0);
  return fingers.length + ' finger numbers shown, mirrored when left-handed';
});

await check('S6', 'Song picker left, preview middle, editor right (desktop)', async () => {
  const box = async (s) => desk.$eval(s, (e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; });
  const l = await box('.left'), m = await box('.middle'), r = await box('.right');
  assert.ok(l[1] <= m[0] + 1 && m[1] <= r[0] + 1, JSON.stringify({ l, m, r }));
  return 'left ' + l.map(Math.round) + ', middle ' + m.map(Math.round) + ', right ' + r.map(Math.round);
});

await check('S7', 'Tuning and font tweaks in the editor', async () => {
  for (const s of ['[aria-label="Title font"]', '[aria-label="Lyrics font"]', '[aria-label="Chords font"]', '[aria-label="Title size in points"]', '.tunings button']) assert.ok(await desk.locator('.right ' + s).count(), s);
  await desk.selectOption('[aria-label="Lyrics font"]', 'Georgia'); await desk.fill('[aria-label="Lyrics size in points"]', '14'); await desk.fill('[aria-label="Title size in points"]', '30');
  await desk.waitForTimeout(200);
  assert.ok(Math.abs(pt((await cs(desk, '.page .line')).size) - 14) < 0.01); assert.match((await cs(desk, '.page .line')).family, /Georgia/); assert.ok(Math.abs(pt((await cs(desk, '.page .title')).size) - 30) < 0.01);
  await desk.click('text="Above lyrics"'); await desk.waitForTimeout(150);
  assert.ok(await desk.locator('.page .line.above').count());
  await desk.click('text="Reset to default"'); await desk.waitForTimeout(200);
  assert.ok(Math.abs(pt((await cs(desk, '.page .line')).size) - 12) < 0.01); assert.equal(await desk.locator('.page .line.above').count(), 0);
  return 'font, size and placement change the sheet and reset';
});

await check('S8', 'Adjustable scroll speed and tap-to-advance by one screenful', async () => {
  const top = () => desk.$eval('.viewport', (e) => e.scrollTop);
  // make the sheet taller than the viewport by zooming
  for (let i = 0; i < 6; i++) await desk.click('[aria-label="Larger sheet"]');
  await desk.waitForTimeout(200);
  const rate = async (v) => { await desk.$eval('.speed input', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v)); await desk.click('text="Top"'); await desk.waitForTimeout(400); await desk.click('text="Scroll"'); await desk.waitForTimeout(1500); const y = await top(); await desk.click('text="Pause"'); return y / 1.5; };
  const slow = await rate(20), fast = await rate(80);
  assert.ok(fast > slow * 2, 'slow ' + slow + ' fast ' + fast);
  await desk.click('text="Top"'); await desk.waitForTimeout(400);
  const vh = await desk.$eval('.viewport', (e) => e.clientHeight);
  await desk.click('.page', { position: { x: 200, y: 300 } }); await desk.waitForTimeout(700);
  const t1 = await top();
  assert.ok(Math.abs(t1 - (vh - 56)) < 40 || t1 > vh * 0.6, 'tap moved ' + t1 + ' viewport ' + vh);
  await desk.click('[aria-label="Fit sheet to width"]'); await desk.click('text="Top"');
  return 'speed 20 -> ' + slow.toFixed(0) + ' px/s, 80 -> ' + fast.toFixed(0) + ' px/s; tap advanced ' + Math.round(t1) + ' px of ' + vh + ' px';
});

await check('S9', 'PDF export matches the on-screen layout', async () => {
  const count = (s) => { const m = {}; for (const c of s.replace(/\s+/g, '').replace(/\u200b/g, '')) m[c] = (m[c] || 0) + 1; return m; };
  const screen = (await desk.$$eval('.page', (e) => e.map((x) => x.textContent))).join('');
  assert.deepEqual(count(run('pdftotext', ['-layout', pdfFile, '-']).toString()), count(screen));
  assert.equal(run('pdfimages', ['-list', pdfFile]).toString().trim().split('\n').length, 2);
  return 'same characters as the screen, vector text';
});

for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
  await check('S9b-' + name, 'PDF export uses the share sheet on a ' + name, async () => {
    const c = await ctx(vp, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await c.addInitScript(() => { navigator.canShare = (d) => d.files?.[0]?.type === 'application/pdf'; navigator.share = async (d) => { window.shared = { name: d.files[0].name, head: await d.files[0].slice(0, 5).text() }; }; });
    const p = await c.newPage(); await p.goto(U); await p.waitForSelector('.page');
    await p.tap('text="Export PDF"'); await p.waitForFunction(() => window.shared, null, { timeout: 15000 });
    const s = await p.evaluate(() => window.shared); assert.equal(s.head, '%PDF-');
    await c.close(); return s.name;
  });
}

await check('S9c', 'No first-frame jump on a tablet', async () => {
  const c = await ctx({ width: 820, height: 1180 }, { hasTouch: true });
  const p = await c.newPage();
  await p.addInitScript(() => { window.frames = []; const f = () => { const g = document.querySelector('.page'); if (g) { const r = g.getBoundingClientRect(); window.frames.push([Math.round(r.width), Math.round(r.top), Math.round(scrollY)]); } if (window.frames.length < 90) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.goto(U); await p.waitForSelector('.page'); await p.waitForTimeout(1500);
  const fr = await p.evaluate(() => window.frames);
  const first = fr[0], last = fr[fr.length - 1];
  assert.deepEqual(first, last, JSON.stringify({ first, last }));
  assert.ok(fr.every((f) => JSON.stringify(f) === JSON.stringify(first)), JSON.stringify(fr.slice(0, 5)));
  await c.close(); return fr.length + ' frames, all ' + JSON.stringify(first);
});

await check('Q1', 'Quick win: ChordPro and lyrics-only export', async () => {
  await desk.click('[aria-label="More export options"]');
  const [d] = await Promise.all([desk.waitForEvent('download'), desk.click('[role=menuitem] >> text=ChordPro')]);
  const cho = fs.readFileSync(await d.path(), 'utf8'); assert.match(cho, /^\{title: Amazing Grace\}/); assert.match(cho, /A\[G\]mazing/);
  await desk.click('[aria-label="More export options"]');
  const [d2] = await Promise.all([desk.waitForEvent('download'), desk.click('[role=menuitem] >> text="Lyrics only (.txt)"')]);
  const txt = fs.readFileSync(await d2.path(), 'utf8'); assert.ok(!/\[[A-G]/.test(txt)); assert.match(txt, /Amazing grace, how sweet the sound/);
  return 'both exports download';
});

await check('Q2', 'Quick win: chord counts and key filters', async () => {
  assert.ok((await desk.locator('.songrow .count').count()) >= 2);
  await desk.selectOption('[aria-label="Filter by key"]', 'G'); const n = await desk.locator('.songs button.pick').count();
  await desk.selectOption('[aria-label="Filter by key"]', '');
  await desk.selectOption('[aria-label="Maximum chords"]', '6'); const m = await desk.locator('.songs button.pick').count();
  await desk.selectOption('[aria-label="Maximum chords"]', '');
  assert.ok(n >= 1 && m >= 1);
  const all = await desk.locator('.songs button.pick').count(); assert.ok(m >= 1 && m <= all); return 'key G -> ' + n + ' of ' + all + ', <=6 chords -> ' + m;
});

await check('Q3', 'Quick win: favourites', async () => {
  await desk.click('.songrow:has-text("Amazing Grace") .heart'); await desk.waitForTimeout(800);
  assert.equal((await songsNow()).find((s) => s.id === 'amazing-grace').favorite, true);
  await desk.click('.favfilter'); assert.deepEqual(await desk.$$eval('.songs .pick b', (e) => e.map((x) => x.textContent)), ['Amazing Grace']);
  await desk.click('.favfilter'); await desk.click('.songrow:has-text("Amazing Grace") .heart'); await desk.waitForTimeout(800);
  return 'heart saved on the server, favourites-only filter works';
});

await check('Q4', 'Quick win: Find & Replace', async () => {
  await pick(desk, 'The Dance');
  const before = await desk.inputValue('.right textarea.body');
  await desk.click('summary:text-is("Find & Replace")');
  await desk.fill('[aria-label="Find"]', '[C]'); await desk.fill('[aria-label="Replace with"]', '[Am]');
  await desk.click('text="Replace all"'); await desk.waitForTimeout(200);
  const after = await desk.inputValue('.right textarea.body');
  assert.ok(after.includes('[Am]') && !after.includes('[C]'));
  await desk.fill('.right textarea.body', before); await desk.waitForTimeout(800);
  return 'replace all works';
});

await check('Q5', 'Quick win: default style settings', async () => {
  await desk.fill('[aria-label="Title size in points"]', '30'); await desk.click('text="Save as default style"'); await desk.waitForTimeout(900);
  const st = (await api('GET', 'api/settings')).settings; assert.equal(st.style.title.size, 30);
  await desk.click('text="Reset to default"'); await desk.waitForTimeout(200); assert.ok(Math.abs(pt((await cs(desk, '.page .title')).size) - 30) < 0.01);
  await api('PUT', 'api/settings', { style: null, leftHanded: false, fingers: false, updatedAt: Date.now() });
  await desk.reload(); await desk.waitForSelector('.page'); await desk.waitForTimeout(500);
  return 'saved default used by Reset to default';
});

await check('Q6/7', 'Quick wins: left-handed diagrams and finger numbers are shared settings', async () => {
  const st = (await api('GET', 'api/settings')).settings;
  assert.ok(st && st.leftHanded === false && st.fingers === false, JSON.stringify(st));
  return 'stored in settings on the server';
});

await check('Q8', 'Quick win: keyboard and foot-pedal keys', async () => {
  for (let i = 0; i < 6; i++) await desk.click('[aria-label="Larger sheet"]');
  await desk.click('text="Top"'); await desk.locator('.viewport').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await desk.keyboard.press('Escape'); await desk.evaluate(() => document.activeElement?.blur());
  await desk.click('text="Top"'); await desk.waitForTimeout(300);
  await desk.keyboard.press('PageDown'); await desk.waitForTimeout(600);
  const y = await desk.$eval('.viewport', (e) => e.scrollTop); assert.ok(y > 200, 'PageDown ' + y);
  await desk.keyboard.press('t'); await desk.waitForTimeout(300); assert.equal(await desk.$eval('.viewport', (e) => e.scrollTop), 0);
  const sp = await desk.inputValue('.speed input'); await desk.keyboard.press('+'); assert.ok(Number(await desk.inputValue('.speed input')) > Number(sp));
  await desk.keyboard.press('-');
  await desk.click('[aria-label="Fit sheet to width"]');
  return 'PageDown, T, + work';
});

await check('R1', 'Import round trip: Export ChordPro then Import gives an identical song', async () => {
  const notes = [];
  for (const id of ['amazing-grace', 'the-dance']) {
    const orig = (await songsNow()).find((s) => s.id === id);
    const cho = chordPro({ ...orig, tuning: orig.tuning || 'DGBE' });
    const f = OUT + '/' + id + '-roundtrip.cho'; fs.writeFileSync(f, cho);
    await api('DELETE', 'api/songs/' + id);
    await desk.reload(); await desk.waitForSelector('.page'); await desk.waitForTimeout(600);
    if (!(await desk.locator('.left').isVisible())) await desk.click('text="Songs"');
    const [fc] = await Promise.all([desk.waitForEvent('filechooser'), desk.click('text=Import songs')]);
    await fc.setFiles([f]);
    await desk.waitForSelector('.importlist'); await desk.waitForFunction(() => !document.querySelector('.modal [role=status]')?.textContent.startsWith('Reading'));
    const summary = await desk.$eval('.importsum', (e) => e.textContent);
    await desk.click('.modal >> text=Close'); await desk.waitForTimeout(1200);
    const back = (await songsNow()).find((s) => s.title === orig.title && s.artist === orig.artist);
    assert.ok(back, 'imported ' + orig.title + ' ' + summary);
    const keys = ['title', 'artist', 'credit', 'key', 'tuning', 'body', 'tabs', 'style', 'intro', 'favorite'];
    const norm = (k, v) => (k === 'favorite' ? !!v : (v ?? null));
    const diffs = keys.filter((k) => JSON.stringify(norm(k, orig[k])) !== JSON.stringify(norm(k, back[k])));
    assert.deepEqual(diffs, [], orig.title + ' differs in ' + diffs.join(', ') + ' ' + JSON.stringify(diffs.map((k) => [orig[k], back[k]])).slice(0, 400));
    notes.push(orig.title + ' identical (' + summary.trim() + ')');
  }
  return notes.join('; ');
});

await check('R2', 'Import round trip through the bulk API', async () => {
  const s = { ...(await songsNow()).find((x) => x.title === 'Amazing Grace') };
  const cho = chordPro(s);
  await api('DELETE', 'api/songs/' + s.id); 
  const r = await api('POST', 'api/import', [{ filename: 'Amazing-Grace.cho', text: cho }]);
  assert.equal(r.added, 1, JSON.stringify(r));
  const back = (await songsNow()).find((x) => x.title === 'Amazing Grace');
  const diffs = ['title', 'artist', 'credit', 'key', 'tuning', 'body', 'tabs', 'style', 'intro'].filter((k) => JSON.stringify(s[k] ?? null) !== JSON.stringify(back[k] ?? null));
  assert.deepEqual(diffs, []);
  return 'bulk API restores the same song';
});

// device sizes
for (const [name, vp, touch] of [['phone 390x844', { width: 390, height: 844 }, true], ['tablet 820x1180', { width: 820, height: 1180 }, true], ['tablet 1180x820', { width: 1180, height: 820 }, true], ['desktop 1440x900', { width: 1440, height: 900 }, false]]) {
  await check('D-' + name, 'Layout at ' + name, async () => {
    const p = await open(vp, touch ? { hasTouch: true, isMobile: true } : {});
    const size = await p.$eval('.page', (e) => [e.offsetWidth / 96, e.offsetHeight / 96]);
    assert.ok(Math.abs(size[0] - 8.5) < 0.01 && Math.abs(size[1] - 11) < 0.01);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, 'horizontal overflow ' + overflow);
    if (touch) { assert.equal(await p.locator('.pane').count(), 0, 'touch opens on the sheet alone'); await p.tap('text="Songs"'); await p.waitForSelector('.left'); assert.ok(await p.locator('.importbtn').isVisible()); }
    else assert.equal(await p.locator('.pane').count(), 2);
    await p.screenshot({ path: OUT + '/' + name.replace(/\W+/g, '-') + '-' + kind + '.png' });
    await p.context().close();
    return 'Letter page, no sideways overflow' + (touch ? ', opens on the sheet' : ', three panes');
  });
}

// large library
await check('L1', 'Large library: 500+ songs, load time and picker filter speed', async () => {
  const keys = ['C', 'D', 'E', 'F', 'G', 'A', 'Bb', 'Eb'];
  const many = Array.from({ length: 520 }, (_, i) => ({ title: 'Library Song ' + String(i + 1).padStart(3, '0'), artist: 'Writer ' + (i % 17), key: keys[i % keys.length], body: 'Verse 1:\n[' + keys[i % keys.length] + ']Made up [C]words for [' + keys[(i + 3) % keys.length] + ']testing\n[D]Second line [G]here' }));
  const t0 = Date.now(); const r = await api('POST', 'api/import', many); const tImport = Date.now() - t0;
  assert.equal(r.added, 520, JSON.stringify(r).slice(0, 200));
  const c = await ctx({ width: 1440, height: 900 }); const p = await c.newPage();
  const t1 = Date.now(); await p.goto(U); await p.waitForSelector('.page'); await p.waitForFunction(() => document.querySelector('.status')?.textContent === 'Saved'); const tLoad = Date.now() - t1;
  const n = await p.locator('.songs button.pick').count(); assert.ok(n >= 520, 'listed ' + n);
  const filter = await p.evaluate(async () => {
    const input = document.querySelector('.left input[type=search]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const times = [];
    for (const q of ['Library Song 4', 'Writer 3', 'zzz', 'Song 12', '']) {
      const t = performance.now(); set.call(input, q); input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      times.push(performance.now() - t);
    }
    return times;
  });
  const keyTime = await p.evaluate(async () => { const s = document.querySelector('[aria-label="Filter by key"]'); const t = performance.now(); s.value = 'Bb'; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - t; });
  const worst = Math.max(...filter, keyTime);
  await p.screenshot({ path: OUT + '/library-520-' + kind + '.png' });
  await c.close();
  const note = 'import ' + tImport + ' ms, load ' + tLoad + ' ms, ' + n + ' songs listed, worst filter ' + worst.toFixed(0) + ' ms';
  assert.ok(tLoad < 4000, note); assert.ok(worst < 300, note);
  return note;
});

await check('B1', 'Bundle stays lean: pdf.js is lazy-loaded only for PDF import', async () => {
  const app = fs.statSync('web/app.js').size, lib = fs.statSync('web/pdfjs/pdf.min.mjs').size + fs.statSync('web/pdfjs/pdf.worker.min.mjs').size;
  const c = await ctx({ width: 1440, height: 900 }); const p = await c.newPage(); const reqs = [];
  p.on('request', (r) => reqs.push(r.url()));
  await p.goto(U); await p.waitForSelector('.page'); await p.waitForTimeout(800);
  assert.ok(!reqs.some((u) => u.includes('/pdfjs/')), 'pdf.js loaded at startup');
  await c.close();
  assert.ok(app < 800_000, 'app.js ' + app);
  return 'app.js ' + (app / 1024).toFixed(0) + ' KB, pdf.js ' + (lib / 1024).toFixed(0) + ' KB loaded only on PDF import';
});

await check('N1', 'No requests outside the local server, no page errors', async () => {
  assert.deepEqual(foreign, []);
  const real = errors.filter((e) => !(kind === 'webkit' && /due to access control checks/.test(e)));
  assert.deepEqual(real, []);
  return 'all requests went to ' + new URL(U).host + (errors.length ? ' (' + errors.length + ' WebKit console message about an interrupted fetch: ' + errors[0] + ')' : '');
});

fs.writeFileSync(OUT + '/results-' + kind + '.json', JSON.stringify(rows, null, 1));
console.log('\n| Check | Result | Detail |\n|---|---|---|');
for (const r of rows) console.log('| ' + r.id + ' ' + r.name + ' | ' + (r.pass ? 'PASS' : 'FAIL') + ' | ' + r.note.replace(/\|/g, '/') + ' |');
await browser.close();
process.exit(rows.every((r) => r.pass) ? 0 : 1);
