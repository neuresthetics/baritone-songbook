import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TUNINGS, voicing, fingersFor, fingerNumbers, chordsIn, isHeading, parseLine, parseChord, makeTab, melodyTab } from './music.js';
export const PAGE = { w: 816, h: 1056, m: 48, gap: 24 }; // 8.5 x 11 in at 96 px per inch
const FALL = { Verdana: 'Verdana, "DejaVu Sans", Geneva, sans-serif' };
const DEF_COLOR = { title: '#000000', lyrics: '#000000', chords: '#cc0000' };
const isDefColor = (c, part) => !c || c.toLowerCase() === DEF_COLOR[part];
const css = (s, part) => ({
  fontFamily: FALL[s.family] || '"' + s.family + '", sans-serif',
  fontSize: s.size + 'pt',
  ...(part && isDefColor(s.color, part) ? {} : { color: s.color }),
  fontWeight: s.bold ? 700 : 400,
});
const chordText = (c, st) => (st.brackets ? '[' + c + ']' : c);

export function Diagram({ name, tuning, scale, left = false, fingers = false }) {
  const v = voicing(name, tuning), { names, label } = TUNINGS[tuning];
  const pressed = v ? v.filter((f) => f > 0) : [];
  const hi = pressed.length ? Math.max(...pressed) : 0;
  const base = hi > 4 ? Math.min(...pressed) : 1;
  // Left-handed players see the diagram mirrored: string positions flip, but the text stays readable.
  const x = (i) => (left ? 62 - i * 15 : 18 + i * 15), y = (f) => 16 + f * 16;
  const barre = v && fingersFor(v).barre;
  const nums = v && fingers ? fingerNumbers(v) : null;
  const nutL = Math.min(x(0), x(3)) - 1;
  return (
    <div class="diagram" data-chord={name} data-tuning={tuning} data-frets={v ? v.map((f) => f ?? 'X').join(',') : ''} data-left={left ? 'yes' : undefined} data-fingers={nums ? nums.join(',') : undefined}>
      {v ? (
        <svg width={80 * scale} height={98 * scale} viewBox="0 0 80 98" role="img" aria-label={name + ' in ' + label + (left ? ', left-handed' : '') + ': ' + v.map((f, i) => names[i] + ' ' + (f === null ? 'muted' : f || 'open') + (nums && nums[i] ? ', finger ' + nums[i] : '')).join(', ')}>
          {[0, 1, 2, 3, 4].map((f) => <line x1={x(0)} x2={x(3)} y1={y(f)} y2={y(f)} stroke="var(--diag-ink, #111)" stroke-width="1" />)}
          {[0, 1, 2, 3].map((i) => <line x1={x(i)} x2={x(i)} y1={y(0)} y2={y(4)} stroke="var(--diag-ink, #111)" stroke-width="1" />)}
          {base === 1 ? <rect x={nutL} y={y(0) - 3} width={47} height={4} fill="var(--diag-ink, #111)" />
            : <text x={left ? 69 : 11} y={y(0) + 12} font-size="9" fill="var(--diag-ink, #111)" text-anchor={left ? 'start' : 'end'}>{base}</text>}
          {barre && <rect x={Math.min(x(barre.from), x(barre.to)) - 5} y={y(barre.fret - base) + 3} width={Math.abs(x(barre.to) - x(barre.from)) + 10} height="10" rx="5" fill="var(--diag-ink, #111)" />}
          {v.map((f, i) => (f > 0 ? <circle cx={x(i)} cy={y(f - base) + 8} r="5.5" fill="var(--diag-ink, #111)" />
            : f === 0 ? <circle cx={x(i)} cy="7" r="3.6" fill="none" stroke="var(--diag-ink, #111)" stroke-width="1.2" />
              : <text x={x(i)} y="11" font-size="11" fill="var(--diag-ink, #111)" text-anchor="middle">X</text>))}
          {nums && v.map((f, i) => (f > 0 && nums[i] ? <text class="finger" x={x(i)} y={y(f - base) + 11} font-size="8" font-weight="700" fill="var(--diag-finger, #fff)" text-anchor="middle">{nums[i]}</text> : null))}
          {names.map((n, i) => <text x={x(i)} y="94" font-size="10" fill="var(--diag-ink, #111)" text-anchor="middle">{n}</text>)}
        </svg>
      ) : <div class="nodiagram">No shape found</div>}
    </div>
  );
}

// Right-hand strip: soprano next to the lyrics, baritone by the page edge, one row per chord.
const STRIP_HEAD = 34;
const rowHeight = (scale, label) => label + 98 * scale + 5;
function planStrip(count, label, rooms) { // rooms(n) = height free on page n; returns [{ from, to, scale }] per page
  const out = [];
  for (let from = 0, n = 0; from < count; n++) {
    const free = rooms(n) - STRIP_HEAD, left = count - from;
    const scale = Math.max(0.7, Math.min(1, (free / left - label - 5) / 98));
    const to = Math.min(count, from + Math.max(1, Math.floor(free / rowHeight(scale, label) + 0.001)));
    out.push({ from, to, scale }); from = to;
  }
  return out;
}
function Strip({ chords, st, inner, top, scale, label, view }) {
  return (
    <div class="strip" style={{ top: top + 'px' }}>
      <div class="striphead">{[inner, 'DGBE'].map((t) => <div>{TUNINGS[t].short && <b>{TUNINGS[t].short}</b>}<span>{TUNINGS[t].label}</span></div>)}</div>
      {chords.map((c) => (
        <div class="chordrow" key={c} style={{ height: rowHeight(scale, label) + 'px' }}>
          <div class="name" style={{ ...css(st.chords, 'chords'), height: label + 'px', lineHeight: label + 'px' }}>{chordText(c, st.chords)}</div>
          <div class="duo"><Diagram name={c} tuning={inner} scale={scale} {...view} /><Diagram name={c} tuning="DGBE" scale={scale} {...view} /></div>
        </div>))}
    </div>
  );
}

function Line({ line, st }) {
  const ch = css(st.chords, 'chords');
  const words = parseLine(line);
  const hasChords = words.some((w) => w.some((p) => p.chord));
  const hasText = words.some((w) => w.some((p) => p.text));
  const above = st.chords.place === 'above' && hasChords && hasText;
  return (
    <div class={'line' + (above ? ' above' : '')} style={css(st.lyrics, 'lyrics')}>
      {words.map((w) => [
        <span class="word">{w.map((p) => (
          <span class="piece">
            {(above || p.chord) && <span class="chord" style={ch}>{p.chord ? chordText(p.chord, st.chords) : '\u200b'}</span>}
            {(p.text || above) && <span>{p.text || '\u200b'}</span>}
          </span>))}</span>, ' '])}
    </div>
  );
}

function Tab({ text, st }) {
  const widest = Math.max(...text.split('\n').map((l) => l.trimEnd().length));
  return <pre class="tab" style={{ fontSize: Math.min(10, 700 / widest) + 'pt' }}>{text.split(/(\[[^\]\n]+\])/).map((p) => {
    const m = /^\[(.+)\]$/.exec(p);
    return m && parseChord(m[1]) ? <b style={isDefColor(st.chords.color, 'chords') ? undefined : { color: st.chords.color }}>{p}</b> : p;
  })}</pre>;
}

export const tabFor = (song) => song.tabs?.[song.tuning] ?? (song.intro ? melodyTab(song.intro, song.tuning) : makeTab(song.body, song.tuning));

function blocksFor(song) {
  const st = song.style, out = [];
  const add = (el, keep, head) => out.push({ el, keep, head });
  add(<h1 class="title" style={css(st.title, 'title')}>{song.title || 'Untitled'}</h1>, false, true);
  add(<div class="meta">{[song.artist, song.credit && 'Written by ' + song.credit, song.key && 'Key of ' + song.key].filter(Boolean).join('   |   ')}</div>, false, true);
  const tab = tabFor(song);
  if (tab.trim()) {
    add(<div class="heading" style={{ ...css(st.lyrics, 'lyrics'), fontWeight: 700 }}>Intro tab ({TUNINGS[song.tuning].label})</div>, true);
    tab.split(/\n\s*\n/).forEach((t) => add(<Tab text={t} st={st} />));
  }
  song.body.split('\n').forEach((line) => {
    const h = isHeading(line);
    if (h) add(<div class="heading" style={{ ...css(st.lyrics, 'lyrics'), fontWeight: 700 }}>{h}</div>, true);
    else if (!line.trim()) add(<div class="blank" />);
    else add(<Line line={line} st={st} />);
  });
  return out;
}

const blockClass = (b) => 'block' + (b.head ? '' : ' beside');
export function Sheet({ song, scale, view }) {
  const blocks = useMemo(() => blocksFor(song), [song]);
  const chords = useMemo(() => [...new Set([...chordsIn(song.body), ...chordsIn(tabFor(song))])], [song]);
  const label = Math.round(song.style.chords.size * 1.6);
  const [strips, setStrips] = useState([]);
  const ruler = useRef();
  const [pages, setPages] = useState([]);
  useLayoutEffect(() => {
    const measure = () => {
      if (!ruler.current) return;
      const hs = [...ruler.current.children].map((c) => c.getBoundingClientRect().height);
      const room = PAGE.h - 2 * PAGE.m, out = [[]];
      let used = 0;
      hs.forEach((h, i) => {
        const need = h + (blocks[i].keep ? hs[i + 1] || 0 : 0);
        if (used && used + need > room) { out.push([]); used = 0; }
        out[out.length - 1].push(i); used += h;
      });
      const head = hs.reduce((sum, h, i) => sum + (blocks[i].head ? h : 0), 0);
      const plan = planStrip(chords.length, label, (n) => room - (n ? 0 : head)).map((p, n) => ({ ...p, top: PAGE.m + (n ? 0 : head) }));
      while (out.length < plan.length) out.push([]);
      setPages(out); setStrips(plan);
    };
    measure();
    let live = true; document.fonts?.ready.then(() => live && measure());
    return () => { live = false; };
  }, [blocks, chords, label]);
  const h = pages.length * (PAGE.h + PAGE.gap) - PAGE.gap;
  return (
    <>
      <div class="ruler" aria-hidden="true"><div ref={ruler}>{blocks.map((b) => <div class={blockClass(b)}>{b.el}</div>)}</div></div>
      <div class="scaled" style={{ width: PAGE.w * scale + 'px', height: Math.max(0, h) * scale + 'px' }}>
        <div class="pages" style={{ transform: 'scale(' + scale + ')' }}>
          {pages.map((ids, n) => (
            <section class="page" aria-label={'Page ' + (n + 1)}>
              {ids.map((i) => blocks[i] && <div class={blockClass(blocks[i])}>{blocks[i].el}</div>)}
              {strips[n] && <Strip chords={chords.slice(strips[n].from, strips[n].to)} st={song.style} inner={song.tuning === 'CGEA' ? 'CGEA' : 'GCEA'} label={label} view={view} {...strips[n]} />}
              {pages.length > 1 && <footer>Page {n + 1} of {pages.length}</footer>}
            </section>))}
        </div>
      </div>
    </>
  );
}
