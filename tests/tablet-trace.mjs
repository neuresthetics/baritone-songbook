// Records what is on screen, frame by frame, while the page loads on a tablet. Usage: tablet-trace.mjs [saved song id]
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
const b = process.env.WK ? await webkit.launch({ executablePath: process.env.WK }) : await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [w, h] of [[768, 1024], [820, 1180], [1024, 768], [1180, 820]]) for (const cur of ['none', 'amazing-grace', 'the-dance']) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await c.addInitScript(() => { window.log = []; let last = ''; const f = () => { const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); };
    const v = document.querySelector('.viewport'); const s = JSON.stringify({ title: document.querySelector('.page .title')?.textContent, page: g('.page'), left: g('.left'), right: g('.right'), bar: g('.transport'), top: v?.scrollTop, win: scrollY, iw: innerWidth, st: document.querySelector('.status')?.textContent }); if (s !== last) { last = s; window.log.push(Math.round(performance.now()) + ' ' + s); } requestAnimationFrame(f); }; f(); });
  const p = await c.newPage(); await p.route('**/api/songs', async (r) => { await new Promise((q) => setTimeout(q, 300)); await r.continue(); });
  await p.goto('http://127.0.0.1:8780/'); await p.waitForTimeout(1200);
  if (cur !== 'none') { await p.evaluate((x) => localStorage.setItem('songbook.current', JSON.stringify(x)), cur); await p.reload(); await p.waitForTimeout(1200); }
  console.log('##', w + 'x' + h, cur); const seen = (await p.evaluate(() => window.log)).map((l) => JSON.parse(l.slice(l.indexOf('{')))).filter((s) => s.page);
  const steady = new Set(seen.map(({ st, ...s }) => JSON.stringify(s))); assert.equal(steady.size, 1, [...steady].join('\n')); assert.equal(seen.at(-1).st, 'Saved'); assert.equal(seen[0].left, null); assert.equal(seen[0].right, null); assert.equal(seen[0].top, 0); assert.equal(seen[0].win, 0);
  assert.equal(seen[0].title, cur === 'the-dance' ? 'The Dance' : 'Amazing Grace'); console.log('ok steady from first paint', seen[0].page);
  if (cur === 'none') { await p.screenshot({ path: 'shots/tablet-' + w + 'x' + h + (process.env.WK ? '-webkit' : '') + '.png' });
    if (w >= 1000) { await p.tap('text="Songs"'); await p.tap('text="Editor"'); await p.waitForSelector('.right'); await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(300); assert.equal(await p.locator('.pane').count(), 0); console.log('ok turning the tablet closes the panels'); } }
  await c.close();
}
await b.close();
