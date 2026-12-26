// Builds a Letter PDF from the sheet on screen: every word and diagram line is copied at its exact position as vectors.
import { jsPDF } from 'jspdf';
import sans from './fonts/sans.ttf';
import sansBold from './fonts/sans-bold.ttf';
import { isTouch } from './device.js';
import { TUNINGS, isHeading } from './music.js';
import { lyricsOnly, fileBase } from './export.js';
const PT = 0.75; // CSS px to points

// Verdana can't be shipped with the app, so its close free match DejaVu Sans is embedded instead.
const faceFor = (family, text) => {
  if (/[^\x20-\x7e\xa0-\xff‘’“”–—…•]/.test(text)) return 'Sheet';
  if (/^["']?(arial|helvetica)/i.test(family)) return 'helvetica';
  if (/^["']?(georgia|times)/i.test(family)) return 'times';
  return /^["']?courier/i.test(family) ? 'courier' : 'Sheet';
};
const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);

export function pdfName(song) {
  const clean = (song.title || '').normalize('NFC').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return (clean || 'Song') + '-' + TUNINGS[song.tuning].label + '.pdf';
}

export function makePdf(song) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
  for (const [file, data, weight] of [['sans.ttf', sans, 'normal'], ['sans-bold.ttf', sansBold, 'bold']]) {
    doc.addFileToVFS(file, data); doc.addFont(file, 'Sheet', weight);
  }
  doc.setProperties({ title: song.title || 'Untitled', author: song.artist || '', creator: 'Baritone Songbook' });
  const pen = document.createElement('canvas').getContext('2d');

  const word = (text, x, base, width, size, cs) => {
    doc.setFont(faceFor(cs.fontFamily, text), Number(cs.fontWeight) >= 600 ? 'bold' : 'normal');
    doc.setFontSize(size * PT); doc.setTextColor(...rgb(cs.color));
    const natural = doc.getTextWidth(text);
    doc.text(text, x * PT, base * PT, { horizontalScale: natural > 0 ? (width * PT) / natural : 1 });
  };

  document.querySelectorAll('.page').forEach((page, n) => {
    if (n) doc.addPage();
    const box = page.getBoundingClientRect(), k = box.width / page.offsetWidth;
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, (t) => (t.parentElement.closest('svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    const range = document.createRange();
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const cs = getComputedStyle(node.parentElement), size = parseFloat(cs.fontSize);
      pen.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const m = pen.measureText('x'), up = m.fontBoundingBoxAscent, tall = up + m.fontBoundingBoxDescent;
      const put = (text, at) => {
        range.setStart(node, at); range.setEnd(node, at + text.length);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        if (rects.length > 1 && text.length > 1) { let i = at; for (const c of text) { put(c, i); i += c.length; } return; }
        const r = rects[0]; if (!r) return;
        const top = (r.top - box.top) / k, h = r.height / k;
        word(text, (r.left - box.left) / k, top + (h - tall) / 2 + up, r.width / k, size, cs);
      };
      for (const w of node.data.matchAll(/[^\s\u200b]+/g)) put(w[0], w.index);
    }
    page.querySelectorAll('svg').forEach((svg) => {
      const at = svg.getBoundingClientRect(), ox = (at.left - box.left) / k, oy = (at.top - box.top) / k, z = at.width / k / svg.viewBox.baseVal.width, P = PT * z;
      const num = (e, a) => Number(e.getAttribute(a) || 0), X = (v) => (ox + v * z) * PT, Y = (v) => (oy + v * z) * PT;
      for (const e of svg.children) {
        doc.setDrawColor(17, 17, 17); doc.setFillColor(17, 17, 17); doc.setLineWidth(num(e, 'stroke-width') * P);
        if (e.tagName === 'line') doc.line(X(num(e, 'x1')), Y(num(e, 'y1')), X(num(e, 'x2')), Y(num(e, 'y2')));
        else if (e.tagName === 'rect') { const r = num(e, 'rx') * P; doc.roundedRect(X(num(e, 'x')), Y(num(e, 'y')), num(e, 'width') * P, num(e, 'height') * P, r, r, 'F'); }
        else if (e.tagName === 'circle') doc.circle(X(num(e, 'cx')), Y(num(e, 'cy')), num(e, 'r') * P, e.getAttribute('fill') === 'none' ? 'S' : 'F');
        else if (e.tagName === 'text') {
          const cs = getComputedStyle(e), width = e.getComputedTextLength(), anchor = e.getAttribute('text-anchor');
          word(e.textContent, ox + (num(e, 'x') - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0)) * z, oy + num(e, 'y') * z, width * z, parseFloat(cs.fontSize) * z, { fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, color: cs.fill && cs.fill !== 'none' ? cs.fill : cs.color || 'rgb(17,17,17)' });
        }
      }
    });
  });
  return doc.output('blob');
}

// Phones and tablets get the share sheet (Save to Files, Print, AirDrop); computers get an ordinary download.
export async function exportPdf(song) {
  const file = new File([makePdf(song)], pdfName(song), { type: 'application/pdf' });
  if (isTouch() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Lyrics-only Letter PDF: title, artist and the words with every [Chord] removed, no diagrams or tab.
export function makeLyricsPdf(song) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
  for (const [file, data, weight] of [['sans.ttf', sans, 'normal'], ['sans-bold.ttf', sansBold, 'bold']]) {
    doc.addFileToVFS(file, data); doc.addFont(file, 'Sheet', weight);
  }
  doc.setProperties({ title: (song.title || 'Untitled') + ' (lyrics)', author: song.artist || '', creator: 'Baritone Songbook' });
  const M = 54, W = 612 - 2 * M, bottom = 792 - M;
  let y = M + 22;
  doc.setFont('Sheet', 'normal'); doc.setFontSize(24); doc.setTextColor(0, 0, 0);
  for (const l of doc.splitTextToSize(song.title || 'Untitled', W)) { doc.text(l, 306, y, { align: 'center' }); y += 30; }
  const sub = [song.artist, song.credit && 'Written by ' + song.credit].filter(Boolean).join('   |   ');
  if (sub) { doc.setFontSize(11); doc.setTextColor(60, 60, 60); doc.text(sub, 306, y - 4, { align: 'center' }); y += 16; }
  y += 10;
  const lines = lyricsOnly(song).split('\n').slice(sub ? 3 : 2);
  for (const raw of lines) {
    const line = raw.trim(), head = isHeading(line);
    if (!line) { y += 9; continue; }
    doc.setFont('Sheet', head ? 'bold' : 'normal'); doc.setFontSize(12); doc.setTextColor(0, 0, 0);
    for (const l of doc.splitTextToSize(line, W)) {
      if (y > bottom) { doc.addPage(); y = M + 12; }
      doc.text(l, M, y); y += 17;
    }
    if (head) y += 2;
  }
  return doc.output('blob');
}
export const lyricsPdfName = (song) => fileBase(song) + '-lyrics.pdf';
