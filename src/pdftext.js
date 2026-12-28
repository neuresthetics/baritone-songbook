// Pulls the text out of a PDF in the browser, keeping the layout so chords written above the lyrics stay in their columns.
// pdf.js is loaded only when a PDF is imported, so the main app stays small.
let lib = null;
async function pdfjs() {
  if (!lib) {
    const base = new URL('.', location.href);
    // Older Safari and Chrome lack a few newer built-ins that pdf.js uses.
    Promise.withResolvers ||= function () { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
    Promise.try ||= function (f, ...a) { return new Promise((r) => r(f(...a))); };
    const [pdf, worker] = await Promise.all([import(new URL('pdfjs/pdf.min.mjs', base).href), import(new URL('pdfjs/pdf.worker.min.mjs', base).href)]);
    globalThis.pdfjsWorker = worker; // parse on this thread: no separate worker to start, and nothing leaves the device
    lib = pdf;
  }
  return lib;
}

// Character width for column positions: the median width of one non-space character on the page.
function charWidth(items) {
  const widths = [];
  for (const i of items) {
    const n = i.str.replace(/\s/g, '').length;
    if (n && i.w > 0) widths.push(i.w / n);
  }
  widths.sort((a, b) => a - b);
  return widths.length ? widths[Math.floor(widths.length / 2)] : 6;
}

// Items on one visual line -> a string whose character columns follow the page positions, so chords written above
// the lyrics stay over the same letters. pdf.js hands runs of spaces over as one short item, so positions come from x, not from counting spaces.
function lineText(items, left, cw) {
  items.sort((a, b) => a.x - b.x);
  let out = '';
  for (const it of items) {
    if (!it.str.trim()) continue;
    const col = Math.max(0, Math.round((it.x - left) / cw));
    if (col > out.length) out += ' '.repeat(col - out.length);
    else if (out.length && col <= out.length && !out.endsWith(' ') && it.x - (left + out.length * cw) > cw * 0.3) out += ' ';
    out += it.str;
  }
  return out.replace(/\s+$/, '');
}

export async function pdfText(buffer) {
  const pdf = await pdfjs();
  const task = pdf.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: true, disableFontFace: true });
  const doc = await task.promise;
  const pages = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items = content.items.filter((i) => typeof i.str === 'string').map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0, h: Math.abs(i.transform[3]) || 10 }));
      const cw = charWidth(items);
      const inked = items.filter((i) => i.str.trim());
      const left = inked.length ? Math.min(...inked.map((i) => i.x)) : 0;
      const lines = [];
      for (const it of items) {
        if (!it.str.trim() && !it.str) continue;
        const line = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.4));
        if (line) line.items.push(it); else lines.push({ y: it.y, items: [it] });
      }
      lines.sort((a, b) => b.y - a.y);
      const text = [];
      let prev = null;
      for (const l of lines) {
        const s = lineText(l.items, left, cw);
        if (prev !== null && prev - l.y > 22 && text.length && text.at(-1) !== '') text.push('');
        text.push(s);
        prev = l.y;
      }
      pages.push(text.join('\n'));
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return pages.join('\n\n').replace(/\u00a0/g, ' ');
}

// Word .docx: a zip file. Read word/document.xml with the browser's own unzip (DecompressionStream).
async function unzipEntry(buf, want) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a .docx file');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
    if (name === want) {
      const lNameLen = v.getUint16(local + 26, true), lExtraLen = v.getUint16(local + 28, true);
      const data = u8.subarray(local + 30 + lNameLen + lExtraLen, local + 30 + lNameLen + lExtraLen + size);
      if (method === 0) return new TextDecoder().decode(data);
      if (method !== 8) throw new Error('unsupported compression in .docx');
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(stream).text();
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('no document text in this .docx');
}
export async function docxText(buffer) {
  const xml = await unzipEntry(buffer, 'word/document.xml');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return [...doc.getElementsByTagNameNS(W, 'p')].map((p) => {
    let s = '';
    const walk = (node) => {
      for (const c of node.children) {
        if (c.namespaceURI === W && c.localName === 't') s += c.textContent;
        else if (c.namespaceURI === W && c.localName === 'tab') s += '\t';
        else if (c.namespaceURI === W && (c.localName === 'br' || c.localName === 'cr')) s += '\n';
        else walk(c);
      }
    };
    walk(p);
    return s;
  }).join('\n');
}
