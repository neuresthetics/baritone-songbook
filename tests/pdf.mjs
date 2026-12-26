import { chromium, webkit } from 'playwright-core'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { execFileSync as run } from 'node:child_process';
const out = process.env.WK ? 'shots/pdf-webkit/' : 'shots/pdf/'; fs.mkdirSync(out, { recursive: true });
const b = process.env.WK ? await webkit.launch({ executablePath: process.env.WK }) : await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errors = [];
const watch = (p) => { p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); };
const load = async (p) => { await p.goto('http://127.0.0.1:8780/'); await p.waitForSelector('.page'); await p.waitForFunction(() => document.querySelector('.status').textContent === 'Saved'); };
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage(); watch(p); await load(p);
const words = (t) => t.replace(/\s+/g, '');
const save = async (name, tag, pages) => {
  const t = Date.now(); const [d] = await Promise.all([p.waitForEvent('download'), p.click('text="Export PDF"')]);
  assert.equal(d.suggestedFilename(), name); const f = out + (tag || '') + name; await d.saveAs(f); assert.equal(fs.readFileSync(f).subarray(0, 5).toString(), '%PDF-');
  const info = run('pdfinfo', [f]).toString(); assert.match(info, /612 x 792 pts \(letter\)/); assert.equal(Number(/Pages:\s+(\d+)/.exec(info)[1]), pages);
  assert.equal(await p.locator('.page').count(), pages);
  // every visible character is in the PDF as real text
  const count = (s) => { const m = {}; for (const c of words(s).replace(/\u200b/g, '')) m[c] = (m[c] || 0) + 1; return m; };
  assert.deepEqual(count(run('pdftotext', ['-layout', f, '-']).toString()), count((await p.$$eval('.page', (e) => e.map((x) => x.textContent))).join('')));
  assert.equal(run('pdfimages', ['-list', f]).toString().trim().split('\n').length, 2);
  console.log('ok', (tag || '') + name, pages, 'page(s)', fs.statSync(f).size, 'bytes', Date.now() - t, 'ms'); return f;
};
await p.click('.songs >> text=Amazing Grace');
let f = await save('Amazing-Grace-D-G-B-E.pdf', '', 1); console.log(run('pdffonts', [f]).toString());
await p.click('button:text-is("G-C-E-A")'); await save('Amazing-Grace-G-C-E-A.pdf', '', 1); await p.click('button:text-is("C-G-E-A")'); await save('Amazing-Grace-C-G-E-A.pdf', '', 1);
await p.click('button:text-is("D-G-B-E")'); await p.click('.songs >> text=The Dance'); await save('The-Dance-D-G-B-E.pdf', '', 2);
await p.click('text="Above lyrics"'); await p.selectOption('[aria-label="Lyrics font"]', 'Georgia'); await p.fill('[aria-label="Lyrics size in points"]', '14'); await p.fill('[aria-label="Chords color"]', '#0044cc'); await p.fill('[aria-label="Title size in points"]', '28');
await p.fill('.right .field input', "Dad's Tune / No. 1"); await p.fill('.body', 'Verse 1:\n[Bbm7]Señor’s “café” [F#m]déjà vu don’t—Привет\n[Ebm9]high [D/F#]up\n' + 'a long line that has to wrap around because it is far too wide for one row of the page '.repeat(2)); await save('Dads-Tune-No-1-D-G-B-E.pdf', 'styled-', 1);
// layout: nothing overlaps or leaves the page, soprano is inside and baritone outside
const layout = async (tag) => { const r = await p.$$eval('.page', (pages) => pages.map((g) => { const b = g.getBoundingClientRect(), k = b.width / 816, x = (e) => { const q = e.getBoundingClientRect(); return { l: (q.left - b.left) / k, r: (q.right - b.left) / k, t: (q.top - b.top) / k, b: (q.bottom - b.top) / k }; };
    const main = [...g.querySelectorAll('.beside .word, .beside pre, .beside .heading')].map((e) => { const q = document.createRange(); q.selectNodeContents(e); return x(q); });
    const col = (t) => [...g.querySelectorAll('.strip [data-tuning=' + t + '] svg')].map(x), strip = g.querySelector('.strip');
    return { main: Math.max(0, ...main.map((m) => m.r)), mb: Math.max(0, ...main.map((m) => m.b)), inn: col('GCEA'), out: col('DGBE'), names: [...g.querySelectorAll('.name')].map((e) => { const q = document.createRange(); q.selectNodeContents(e); return x(q); }), strip: strip && x(strip), head: Math.max(0, ...[...g.querySelectorAll('.block:not(.beside)')].map((e) => x(e).b)) }; }));
  for (const g of r) { assert.ok(g.main <= 613 && g.mb <= 1009, tag + ' main ' + g.main + ' ' + g.mb); if (!g.strip) continue;
    assert.equal(g.inn.length, g.out.length); assert.ok(g.strip.l > 620 && g.strip.t >= g.head - 1 && g.strip.b <= 1012, JSON.stringify(g.strip));
    g.inn.forEach((a, i) => { const o = g.out[i]; assert.ok(a.r <= o.l + 1 && Math.abs(a.t - o.t) < 1 && o.r <= 790 && g.names[i].b <= a.t + 4 && g.names[i].l > 615 && g.names[i].r < 800); if (i) assert.ok(a.t > g.inn[i - 1].b); }); }
  console.log('ok layout', tag, 'chords per page', r.map((g) => g.inn.length).join('+'), 'widest line', r.map((g) => Math.round(g.main)).join(',')); };
await p.click('.songs >> text=Amazing Grace'); await p.click('button:text-is("G-C-E-A")'); await layout('Amazing Grace'); await p.click('.songs >> text=Dad'); await p.click('text="Reset to default"');
for (const n of [8, 9, 20]) { const all = ['G', 'C', 'D', 'Em', 'Am', 'Bm', 'F#m7b5', 'D7sus4', 'C#dim7', 'E7', 'A7', 'B7', 'Gmaj7', 'Cadd9', 'Dsus4', 'Fm', 'Bb', 'Eb', 'Abmaj7', 'Gm']; await p.fill('.body', 'Verse:\n' + all.slice(0, n).map((c) => '[' + c + ']word').join(' ')); await layout(n + ' chords'); await save('Dads-Tune-No-1-D-G-B-E.pdf', n + '-chords-', n > 9 ? await p.locator('.page').count() : 1); }
// phone: a touch device that can share files gets the share sheet; if sharing fails, a download; if cancelled, nothing
for (const mode of ['share', 'refused', 'cancelled']) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, acceptDownloads: true });
  await c.addInitScript((mode) => { navigator.canShare = (d) => d.files?.[0]?.type === 'application/pdf'; navigator.share = async (d) => { window.shared = { name: d.files[0].name, size: d.files[0].size, active: navigator.userActivation?.isActive ?? true, head: await d.files[0].slice(0, 5).text() }; if (mode === 'refused') throw new DOMException('no', 'NotAllowedError'); if (mode === 'cancelled') throw new DOMException('no', 'AbortError'); }; }, mode);
  const m = await c.newPage(); watch(m); let got = 0; m.on('download', () => { got++; }); await load(m);
  const btn = await m.locator('text="Export PDF"').boundingBox(); assert.ok(btn.height >= 40 && btn.x >= 0 && btn.x + btn.width <= 390); if (mode === 'share') await m.screenshot({ path: out + 'phone.png' });
  await m.tap('text="Export PDF"'); await m.waitForFunction(() => window.shared); await m.waitForTimeout(500); const s = await m.evaluate(() => window.shared);
  assert.ok(s.active && s.head === '%PDF-' && /\.pdf$/.test(s.name)); assert.equal(got, mode === 'refused' ? 1 : 0); console.log('ok phone', mode, s.name, 'downloads', got);
}
await p.click('.songs >> text=Amazing Grace'); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(700); await p.screenshot({ path: out + 'button.png' });
assert.deepEqual(errors, []); console.log('ok no page or console errors'); await b.close();
