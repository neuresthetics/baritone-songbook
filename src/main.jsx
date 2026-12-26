import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { TUNINGS, fitLyrics } from './music.js';
import { DEFAULT_STYLE } from './songs.js';
import { isTouch } from './device.js';
import { exportPdf, makeLyricsPdf, lyricsPdfName } from './pdf.js';
import { chordPro, lyricsOnly, uniqueChords, fileBase, saveFile } from './export.js';
import { store, prefs, pull, flush } from './store.js';
import { Sheet, PAGE, tabFor } from './Sheet.jsx';

const FONTS = ['Verdana', 'Arial', 'Helvetica', 'Tahoma', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New'];
const usePref = (k, d) => { const [v, s] = useState(() => prefs.get(k, d)); return [v, (n) => { s(n); prefs.set(k, n); }]; };
const newId = () => 'song-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const typing = (t) => t instanceof Element && t.closest('input, textarea, select, [contenteditable]');
const defaultStyle = () => store.settings.style || DEFAULT_STYLE;
const clone = (o) => JSON.parse(JSON.stringify(o));

function Heart({ song, where, toggle }) {
  const on = !!song.favorite;
  return <button class={'heart' + (on ? ' on' : '')} aria-pressed={on} aria-label={(on ? 'Remove ' : 'Add ') + (song.title || 'Untitled') + (on ? ' from favourites' : ' to favourites')} title={on ? 'Favourite' : 'Add to favourites'} onClick={(e) => { e.stopPropagation(); toggle(song); if (e.detail) e.currentTarget.blur(); }}>{on ? '\u2665' : '\u2661'}</button>;
}

function Picker({ songs, id, pick, add, copy, del, toggleFav }) {
  const [q, setQ] = useState('');
  const [key, setKey] = usePref('filterKey', ''), [max, setMax] = usePref('filterMax', ''), [sort, setSort] = usePref('sort', 'title');
  const [favOnly, setFavOnly] = usePref('favOnly', false);
  const keys = [...new Set(songs.map((s) => (s.key || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const counts = new Map(songs.map((s) => [s.id, uniqueChords(s)]));
  const needle = q.trim().toLowerCase();
  const hit = songs.filter((s) => (s.title + ' ' + s.artist).toLowerCase().includes(needle)
    && (!key || (key === '-' ? !(s.key || '').trim() : (s.key || '').trim() === key))
    && (!max || counts.get(s.id) <= Number(max))
    && (!favOnly || s.favorite));
  const by = {
    title: (a, b) => a.title.localeCompare(b.title),
    artist: (a, b) => (a.artist || '').localeCompare(b.artist || '') || a.title.localeCompare(b.title),
    chords: (a, b) => counts.get(a.id) - counts.get(b.id) || a.title.localeCompare(b.title),
    updated: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || a.title.localeCompare(b.title),
  };
  hit.sort(by[sort] || by.title);
  return (
    <nav class="pane left" aria-label="Songs">
      <h2>Songs</h2>
      <input type="search" placeholder="Find a song" aria-label="Find a song" value={q} onInput={(e) => setQ(e.target.value)} />
      <div class="filters">
        <select aria-label="Filter by key" value={key} onChange={(e) => setKey(e.target.value)}><option value="">All keys</option>{keys.map((k) => <option value={k}>Key of {k}</option>)}{songs.some((s) => !(s.key || '').trim()) && <option value="-">No key</option>}</select>
        <select aria-label="Maximum chords" value={max} onChange={(e) => setMax(e.target.value)}><option value="">Any chords</option>{[3, 4, 6, 8].map((n) => <option value={n}>{'\u2264 ' + n + ' chords'}</option>)}</select>
        <select aria-label="Sort songs" value={sort} onChange={(e) => setSort(e.target.value)}><option value="title">Sort: Title</option><option value="artist">Sort: Artist</option><option value="chords">Sort: Fewest chords</option><option value="updated">Sort: Recently updated</option></select>
        <button class={'favfilter' + (favOnly ? ' on' : '')} aria-pressed={favOnly} onClick={() => setFavOnly(!favOnly)}>{(favOnly ? '\u2665' : '\u2661') + ' Favourites only'}</button>
      </div>
      <ul class="songs">
        {hit.map((s) => <li key={s.id} class="songrow">
          <button class={'pick' + (s.id === id ? ' on' : '')} aria-current={s.id === id ? 'true' : undefined} onClick={() => pick(s.id)}><b>{s.title || 'Untitled'}</b><span>{s.artist}</span></button>
          <span class="count" title={counts.get(s.id) + ' different chords'} aria-label={counts.get(s.id) + ' different chords'}>{counts.get(s.id)}</span>
          <Heart song={s} toggle={toggleFav} />
        </li>)}
        {!hit.length && <li class="hint">{songs.length ? (favOnly ? 'No favourites match.' : 'No match.') : 'No songs yet.'}</li>}
      </ul>
      <button class="main" onClick={add}>New song</button>
      <div class="pair"><button onClick={copy} disabled={!id}>Duplicate</button><button onClick={del} disabled={!id}>Delete</button></div>
    </nav>
  );
}

function FontRow({ name, st, set, extra }) {
  const [size, setSize] = useState(String(st.size));
  useEffect(() => setSize(String(st.size)), [st.size]);
  const typed = (v) => { setSize(v); const n = Number(v); if (n >= 6 && n <= 96) set({ size: n }); };
  return (
    <fieldset><legend>{name}</legend>
      <div class="font">
        <select aria-label={name + ' font'} value={st.family} onChange={(e) => set({ family: e.target.value })}>{FONTS.map((f) => <option>{f}</option>)}</select>
        <input type="number" min="6" max="96" aria-label={name + ' size in points'} value={size} onInput={(e) => typed(e.target.value)} onBlur={() => setSize(String(st.size))} /><span>pt</span>
        <input type="color" aria-label={name + ' color'} value={st.color} onInput={(e) => set({ color: e.target.value })} />
      </div>{extra}
    </fieldset>
  );
}

function FindReplace({ song, change }) {
  const [find, setFind] = useState(''), [rep, setRep] = useState(''), [matchCase, setMatchCase] = useState(false), [note, setNote] = useState('');
  const from = useRef(0);
  const scan = (text) => {
    const hay = matchCase ? text : text.toLowerCase(), needle = matchCase ? find : find.toLowerCase(), hits = [];
    if (!needle) return hits;
    for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) hits.push(i);
    return hits;
  };
  const next = () => {
    const hits = scan(song.body);
    if (!hits.length) return setNote(find ? 'No match.' : 'Type what to find.');
    const at = hits.find((i) => i >= from.current) ?? hits[0];
    change({ body: song.body.slice(0, at) + rep + song.body.slice(at + find.length) });
    from.current = at + rep.length;
    const left = scan(song.body.slice(0, at) + rep + song.body.slice(at + find.length)).length;
    setNote('Replaced 1. ' + left + ' left.');
  };
  const all = () => {
    const hits = scan(song.body);
    if (!hits.length) return setNote(find ? 'No match.' : 'Type what to find.');
    let out = '', last = 0;
    for (const at of hits) { out += song.body.slice(last, at) + rep; last = at + find.length; }
    change({ body: out + song.body.slice(last) }); from.current = 0;
    setNote('Replaced ' + hits.length + '.');
  };
  const enter = (f) => (e) => { if (e.key === 'Enter') { e.preventDefault(); f(); } };
  return (
    <details class="findrep"><summary>Find &amp; Replace</summary>
      <div class="pair"><input aria-label="Find" placeholder="Find" value={find} onInput={(e) => { setFind(e.target.value); from.current = 0; setNote(''); }} onKeyDown={enter(next)} />
        <input aria-label="Replace with" placeholder="Replace with" value={rep} onInput={(e) => setRep(e.target.value)} onKeyDown={enter(next)} /></div>
      <label class="check"><input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />Match case</label>
      <div class="pair"><button onClick={next} disabled={!find}>Replace next</button><button onClick={all} disabled={!find}>Replace all</button></div>
      {note && <p class="hint" role="status">{note}</p>}
    </details>
  );
}

function Editor({ song, change }) {
  const [paste, setPaste] = useState(''), [note, setNote] = useState(''), [saved, setSaved] = useState('');
  const style = (part) => (p) => change({ style: { ...song.style, [part]: { ...song.style[part], ...p } } });
  const tick = (k, label) => <label class="check"><input type="checkbox" checked={song.style.chords[k]} onChange={(e) => style('chords')({ [k]: e.target.checked })} />{label}</label>;
  const text = (k, label) => <label class="field">{label}<input value={song[k] || ''} onInput={(e) => change({ [k]: e.target.value })} /></label>;
  const custom = song.tabs?.[song.tuning] !== undefined;
  const st = store.settings;
  const place = () => {
    const r = fitLyrics(song.body, paste);
    change({ body: r.body }); setPaste('');
    setNote(r.used + ' lines placed' + (r.extra ? ', ' + r.extra + ' added at the end without chords' : '') + '. Move any [Chord] that landed on the wrong word.');
  };
  return (
    <aside class="pane right" aria-label="Editor">
      <h2>Edit song</h2>
      <fieldset><legend>Intro tab tuning</legend>
        <div class="tunings">{Object.entries(TUNINGS).map(([id, t]) => <button aria-pressed={song.tuning === id} class={song.tuning === id ? 'on' : ''} onClick={() => change({ tuning: id })}>{t.label}</button>)}</div>
        <p class="hint">{TUNINGS[song.tuning].note}. {song.tuning === 'CGEA' ? 'The inner chord column shows C-G-E-A too.' : 'Chord diagrams always show soprano and baritone.'}</p>
      </fieldset>
      {text('title', 'Title')}{text('artist', 'Artist')}
      <div class="pair">{text('credit', 'Writer')}{text('key', 'Key')}</div>
      <label class="field">Lyrics and chords
        <textarea class="body" spellcheck={false} value={song.body} onInput={(e) => change({ body: e.target.value })} /></label>
      <p class="hint">Put a chord in brackets before its word: [G]word. End a section name with a colon: Verse 1:</p>
      <FindReplace song={song} change={change} />
      <details><summary>Paste lyrics into the chord lines</summary>
        <textarea aria-label="Lyrics to place" rows={6} value={paste} onInput={(e) => setPaste(e.target.value)} placeholder="One lyric line per row, without chords" />
        <button onClick={place} disabled={!paste.trim()}>Place lyrics</button>
      </details>
      {note && <p class="hint" role="status">{note}</p>}
      <label class="field">Intro tab for {TUNINGS[song.tuning].label}
        <textarea class="mono" rows={11} wrap="off" spellcheck={false} value={tabFor(song)} onInput={(e) => change({ tabs: { ...song.tabs, [song.tuning]: e.target.value } })} /></label>
      <p class="hint">{custom ? 'Your own tab for this tuning.' : song.intro ? 'The opening melody, written for this tuning.' : 'Made from the intro chords.'} Each tuning keeps its own tab.</p>
      {custom && <button onClick={() => { const { [song.tuning]: _, ...tabs } = song.tabs; change({ tabs }); }}>Use the automatic tab</button>}
      <h2>Fonts</h2>
      <FontRow name="Title" st={song.style.title} set={style('title')} />
      <FontRow name="Lyrics" st={song.style.lyrics} set={style('lyrics')} />
      <FontRow name="Chords" st={song.style.chords} set={style('chords')} extra={<>{tick('bold', 'Bold')}{tick('brackets', 'Square brackets')}
        <div class="place" role="group" aria-label="Chord placement"><span>Chord placement</span>{[['inline', 'Inline'], ['above', 'Above lyrics']].map(([v, label]) => { const on = (song.style.chords.place || 'inline') === v; return <button aria-pressed={on} class={on ? 'on' : ''} onClick={() => style('chords')({ place: v })}>{label}</button>; })}</div></>} />
      <fieldset><legend>Chord diagrams (all songs, every device)</legend>
        <label class="check"><input type="checkbox" checked={!!st.leftHanded} onChange={(e) => store.saveSettings({ leftHanded: e.target.checked })} />Left-handed diagrams</label>
        <label class="check"><input type="checkbox" checked={!!st.fingers} onChange={(e) => store.saveSettings({ fingers: e.target.checked })} />Finger numbers</label>
      </fieldset>
      <div class="pair"><button onClick={() => change({ style: clone(defaultStyle()) })}>Reset to default</button>
        <button onClick={() => { store.saveSettings({ style: clone(song.style) }); setSaved('Saved. New songs and Reset to default use this style on every device.'); }}>Save as default style</button></div>
      <p class="hint">{saved || (st.style ? 'A saved default style is in use.' : 'Using the standard style: Verdana, 36 pt title, 12 pt lyrics, red inline chords.')}</p>
    </aside>
  );
}

const SHORTCUTS = [
  ['S', 'Start or pause auto-scroll'], ['T', 'Jump to the top'],
  ['Page Down, \u2192, Space', 'Next screen'], ['Page Up, \u2190, Shift+Space', 'Previous screen'],
  ['+ / \u2212', 'Faster / slower auto-scroll'], ['Esc', 'Close this list'],
];

function ExportMenu({ song, busy, run }) {
  const [open, setOpen] = useState(false);
  const box = useRef();
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, [open]);
  const item = (label, f) => <button role="menuitem" onClick={(e) => { setOpen(false); run(f); if (e.detail) e.currentTarget.blur(); }}>{label}</button>;
  return (
    <span class="exports" ref={box}>
      <button class="main" onClick={(e) => { run(() => exportPdf(song)); if (e.detail) e.currentTarget.blur(); }}>Export PDF</button>
      <button class="main caret" aria-label="More export options" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{'\u25be'}</button>
      {open && <div class="menu" role="menu" aria-label="Export options">
        {item('ChordPro (.cho)', () => saveFile(new Blob([chordPro(song)], { type: 'text/plain;charset=utf-8' }), fileBase(song) + '.cho'))}
        {item('Lyrics only (.txt)', () => saveFile(new Blob([lyricsOnly(song)], { type: 'text/plain;charset=utf-8' }), fileBase(song) + '-lyrics.txt'))}
        {item('Lyrics-only PDF', () => saveFile(makeLyricsPdf(song), lyricsPdfName(song)))}
      </div>}
      {busy}
    </span>
  );
}

function Preview({ song, toggleFav }) {
  const box = useRef(), motion = useRef({ carry: 0, glide: null, down: null }).current;
  const [play, setPlay] = useState(false), [speed, setSpeed] = usePref('speed', 20), [tap, setTap] = usePref('tap', true);
  const [zoom, setZoom] = usePref('zoom', 1), [width, setWidth] = useState(PAGE.w), [help, setHelp] = useState(false);
  useLayoutEffect(() => {
    setWidth(box.current.clientWidth); // fit before the first paint, so the sheet never jumps in size
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(box.current); return () => ro.disconnect();
  }, []);
  const scale = Math.max(0.25, Math.min(1.5, (width - 24) / PAGE.w)) * zoom;
  const [pdf, setPdf] = useState('');
  const run = async (f) => {
    if (pdf === 'busy') return;
    setPdf('busy');
    try { await f(); setPdf(''); } catch (e) { console.error(e); setPdf('failed'); }
  };
  const top = () => { motion.glide = null; box.current.scrollTop = 0; };
  const move = (dir) => {
    const el = box.current, from = motion.glide ? motion.glide.to : el.scrollTop;
    const to = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, from + dir * Math.max(80, el.clientHeight - 56)));
    const g = { from: el.scrollTop, to, start: performance.now() };
    motion.glide = g;
    const step = (now) => {
      if (motion.glide !== g) return;
      const t = Math.min(1, Math.max(0, (now - g.start) / 350));
      el.scrollTop = g.from + (g.to - g.from) * (1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(step); else motion.glide = null;
    };
    requestAnimationFrame(step);
  };
  useEffect(() => { setPlay(false); top(); }, [song.id]);
  useEffect(() => {
    if (!play) return;
    let raf, last = performance.now(), lock, live = true;
    navigator.wakeLock?.request('screen').then((l) => { if (live) lock = l; else l.release(); }).catch(() => {});
    motion.carry = 0;
    const step = (now) => {
      const el = box.current, dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
      if (!motion.glide) {
        motion.carry += speed * dt;
        const px = Math.floor(motion.carry);
        if (px) { motion.carry -= px; el.scrollTop += px; }
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) { setPlay(false); return; }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { live = false; cancelAnimationFrame(raf); lock?.release(); };
  }, [play, speed]);
  const keys = useRef();
  keys.current = { move, top, play, speed, setPlay, setSpeed, help, setHelp };
  useEffect(() => {
    const key = (e) => {
      const k = keys.current;
      if (e.key === 'Escape' && k.help) { k.setHelp(false); return; }
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' && e.target.closest?.('button, summary, a')) return;
      const lower = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.key === 'PageDown' || e.key === 'ArrowRight' || (e.key === ' ' && !e.shiftKey)) { e.preventDefault(); k.move(1); }
      else if (e.key === 'PageUp' || e.key === 'ArrowLeft' || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); k.move(-1); }
      else if (lower === 's') { e.preventDefault(); k.setPlay(!k.play); }
      else if (lower === 't') { e.preventDefault(); k.top(); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); k.setSpeed(Math.min(120, k.speed + 4)); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); k.setSpeed(Math.max(4, k.speed - 4)); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  const click = (e) => {
    const d = motion.down;
    if (!tap || (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) || String(getSelection())) return;
    move(1);
  };
  const act = (f) => (e) => { f(); if (e.detail) e.currentTarget.blur(); };
  const view = { left: !!store.settings.leftHanded, fingers: !!store.settings.fingers };
  return (
    <main class="middle">
      <div class="transport">
        <button class="main play" onClick={act(() => setPlay(!play))}>{play ? 'Pause' : 'Scroll'}</button>
        <ExportMenu song={song} run={run} />
        <Heart song={song} toggle={toggleFav} />
        <label class="speed">Speed<input type="range" min="4" max="120" value={speed} onInput={(e) => setSpeed(Number(e.target.value))} aria-valuetext={speed + ' pixels per second'} /><output>{speed} px/s</output></label>
        <button onClick={act(top)}>Top</button>
        <button onClick={act(() => move(1))}>Next screen</button>
        <label class="check"><input type="checkbox" checked={tap} onChange={(e) => { setTap(e.target.checked); e.target.blur(); }} />Tap sheet to advance</label>
        <span class="zoom"><button aria-label="Smaller sheet" onClick={act(() => setZoom(Math.max(0.5, +(zoom - 0.1).toFixed(1))))}>{'\u2212'}</button><button aria-label="Fit sheet to width" onClick={act(() => setZoom(1))}>{zoom === 1 ? 'Fit' : Math.round(zoom * 100) + '%'}</button><button aria-label="Larger sheet" onClick={act(() => setZoom(Math.min(2, +(zoom + 0.1).toFixed(1))))}>+</button>
          <span class="help"><button aria-label="Keyboard and foot-pedal shortcuts" aria-expanded={help} onClick={() => setHelp(!help)}>?</button>
            {help && <div class="menu shortcuts" role="dialog" aria-label="Keyboard and foot-pedal shortcuts"><b>Keyboard &amp; foot pedal</b><dl>{SHORTCUTS.map(([k, d]) => [<dt>{k}</dt>, <dd>{d}</dd>])}</dl><small>Pedals that send these keys work too. Keys are ignored while typing.</small></div>}</span></span>
      </div>
      {pdf === 'failed' && <p class="problem" role="alert">The file could not be made. Use Print instead, or try again.</p>}
      <div class={'viewport' + (tap ? ' tap' : '')} ref={box} onPointerDown={(e) => { motion.down = { x: e.clientX, y: e.clientY }; }} onWheel={() => { motion.glide = null; }} onClick={click}>
        <Sheet song={song} scale={scale} view={view} />
      </div>
      <textarea id="chordpro" name="chordpro" class="chordpro" hidden aria-hidden="true" readOnly tabIndex={-1} value={chordPro(song)} />
    </main>
  );
}

function App() {
  const [, bump] = useState(0);
  const [id, setId] = usePref('current', 'amazing-grace');
  const wide = innerWidth >= 1000 && !isTouch(); // tablets and phones open on the sheet alone
  const [left, setLeft] = useState(wide), [right, setRight] = useState(wide);
  useEffect(() => {
    const off = store.subscribe(() => bump((n) => n + 1));
    pull();
    let was = innerWidth;
    const turn = () => { if (was >= 1000 && innerWidth < 1000) { setLeft(false); setRight(false); } was = innerWidth; };
    addEventListener('resize', turn);
    const vis = () => (document.hidden ? flush() : pull());
    document.addEventListener('visibilitychange', vis);
    return () => { off(); removeEventListener('resize', turn); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const songs = [...store.songs].sort((a, b) => a.title.localeCompare(b.title));
  const song = songs.find((s) => s.id === id) || songs[0];
  const make = (s) => { store.save(s); setId(s.id); };
  const add = () => make({ id: newId(), title: 'New song', artist: '', credit: '', key: '', tuning: song?.tuning || 'DGBE', tabs: {}, style: clone(defaultStyle()), body: 'Verse 1:\n[G]Type your [C]words here' });
  const pick = (x) => { setId(x); if (innerWidth < 1000) setLeft(false); };
  const toggleFav = (s) => store.save({ ...s, favorite: !s.favorite });
  const small = () => innerWidth < 1000;
  return (
    <div class={'app' + (left ? ' has-left' : '') + (right ? ' has-right' : '')}>
      <header class="bar">
        <button aria-pressed={left} onClick={() => { setLeft(!left); if (small()) setRight(false); }}>Songs</button>
        <strong>Baritone Songbook</strong><span class="status" role="status">{store.status}</span>
        <button onClick={() => print()} disabled={!song}>Print</button>
        <button aria-pressed={right} onClick={() => { setRight(!right); if (small()) setLeft(false); }}>Editor</button>
      </header>
      {left && <Picker songs={songs} id={song?.id} pick={pick} add={add} toggleFav={toggleFav}
        copy={() => make({ ...song, id: newId(), title: song.title + ' (copy)', favorite: false })}
        del={() => { if (confirm('Delete "' + song.title + '"?')) store.remove(song.id); }} />}
      {song ? <Preview song={song} toggleFav={toggleFav} /> : <main class="middle empty"><p>No songs yet.</p><button class="main" onClick={add}>New song</button></main>}
      {right && song && <Editor key={song.id} song={song} change={(p) => store.save({ ...song, ...p })} />}
    </div>
  );
}
history.scrollRestoration = 'manual';
render(<App />, document.getElementById('app'));
