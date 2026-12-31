// Color-scheme button checks: placement, 3-scheme cycling, distinct icons, localStorage persistence, no-flash, WCAG AA contrast, and print unaffected.
// Usage: node tests/scheme.mjs [base url]
import { chromium, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
const U = process.argv[2] || 'http://127.0.0.1:8780/';
const kind = process.env.WK ? 'webkit' : 'chrome';
const b = process.env.WK ? await webkit.launch({ executablePath: process.env.WK }) : await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
function parseRgb(str) { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(str); if (!m) throw new Error('Bad rgb: ' + str); return [Number(m[1]), Number(m[2]), Number(m[3])]; }
function lum([r, g, b]) { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
function contrast(fg, bg) { const [l1, l2] = [lum(parseRgb(fg)), lum(parseRgb(bg))].sort((a, b) => b - a); return (l1 + 0.05) / (l2 + 0.05); }
function isRed(str) { const [r, g, b] = parseRgb(str); return r >= 150 && r > g * 1.3 && r > b * 1.3; }
const errs = [];
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(U); await p.waitForSelector('.page');
await p.waitForFunction(() => document.querySelector('.status')?.textContent === 'Saved');
const pos = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('.bar button')];
  const ed = btns.find((x) => x.textContent.trim() === 'Editor').getBoundingClientRect();
  const sc = document.querySelector('.schemebtn').getBoundingClientRect();
  return { last: btns[btns.length - 1].classList.contains('schemebtn'), rightOfEd: sc.left >= ed.right };
});
assert.equal(pos.last, true); assert.equal(pos.rightOfEd, true);
const icons = new Set();
for (const [id, name] of [['clean', 'Clean white'], ['paper', 'Easy viewing'], ['dark', 'Dark mode']]) {
  const st = await p.evaluate(() => {
    const btn = document.querySelector('.schemebtn');
    const g = (s, k) => getComputedStyle(document.querySelector(s))[k];
    return { scheme: document.documentElement.dataset.scheme, aria: btn.getAttribute('aria-label'), title: btn.getAttribute('title'), svg: btn.innerHTML, pageBg: g('.page', 'backgroundColor'), titleCol: g('.page .title', 'color'), chordCol: g('.page .chord', 'color'), panelBg: g('.pane.left', 'backgroundColor'), panelCol: g('.pane.left', 'color') };
  });
  assert.equal(st.scheme, id); assert.ok(st.aria.includes(name)); assert.ok(st.title.includes(name));
  assert.ok(contrast(st.titleCol, st.pageBg) >= 4.5, id + ' title contrast');
  assert.ok(contrast(st.chordCol, st.pageBg) >= 4.5, id + ' chord contrast');
  assert.ok(isRed(st.chordCol), id + ' chord red-family');
  assert.ok(contrast(st.panelCol, st.panelBg) >= 4.5, id + ' panel contrast');
  icons.add(st.svg);
  if (id !== 'dark') await p.click('.schemebtn');
}
assert.equal(icons.size, 3);
await p.emulateMedia({ media: 'print' });
const pr = await p.evaluate(() => ({ bg: getComputedStyle(document.querySelector('.page')).backgroundColor, title: getComputedStyle(document.querySelector('.page .title')).color, chord: getComputedStyle(document.querySelector('.page .chord')).color }));
assert.deepEqual(pr, { bg: 'rgb(255, 255, 255)', title: 'rgb(0, 0, 0)', chord: 'rgb(204, 0, 0)' });
await p.emulateMedia({ media: 'screen' });
await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { window.__early = document.documentElement.dataset.scheme; }); });
await p.reload(); await p.waitForSelector('.page');
const rel = await p.evaluate(() => ({ early: window.__early, now: document.documentElement.dataset.scheme, saved: localStorage.getItem('songbook.scheme') }));
assert.deepEqual(rel, { early: 'dark', now: 'dark', saved: '"dark"' });
await p.click('.schemebtn');
assert.equal(await p.evaluate(() => document.documentElement.dataset.scheme), 'clean');
assert.deepEqual(errs, []);
console.log('ok', kind, 'color scheme cycling, persistence, no-flash, contrast, and print unaffected');
await b.close();
