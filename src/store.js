// Songs live in localStorage first and are copied to the server, so every device sees the same list.
import { STARTERS } from './songs.js';
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off or full */ } };
export const prefs = { get: (k, d) => get('songbook.' + k, d), set: (k, v) => set('songbook.' + k, v) };

let songs = get('songbook.songs', null) || STARTERS;
let dirty = get('songbook.dirty', {});
let status = 'Connecting', timer = 0, busy = false;
// Shared settings (default style, left-handed diagrams, finger numbers), kept on the server like the songs.
let settings = get('songbook.settings', null) || { style: null, leftHanded: false, fingers: false, updatedAt: 0 };
let settingsDirty = get('songbook.settingsDirty', false);
const subs = new Set();
const emit = () => { set('songbook.songs', songs); set('songbook.dirty', dirty); set('songbook.settings', settings); set('songbook.settingsDirty', settingsDirty); subs.forEach((f) => f()); };
export const store = {
  get songs() { return songs; }, get status() { return status; }, get settings() { return settings; },
  saveSettings(patch) { settings = { ...settings, ...patch, updatedAt: Date.now() }; settingsDirty = true; status = 'Saving'; emit(); later(); },
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
  save(song) {
    const s = { ...song, updatedAt: Date.now() };
    songs = songs.some((x) => x.id === s.id) ? songs.map((x) => (x.id === s.id ? s : x)) : [...songs, s];
    dirty = { ...dirty, [s.id]: 'put' }; status = 'Saving'; emit(); later();
  },
  remove(id) { songs = songs.filter((x) => x.id !== id); dirty = { ...dirty, [id]: 'del' }; status = 'Saving'; emit(); later(); },
};
const later = (ms = 500) => { clearTimeout(timer); timer = setTimeout(flush, ms); };
const call = async (method, path, body) => {
  const r = await fetch(path.startsWith('api/') ? path : 'api/songs' + path, { method, cache: 'no-store', headers: { 'X-Songbook': '1', 'Content-Type': 'application/json' }, body });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
export async function flush() {
  if (busy) return later();
  busy = true;
  try {
    for (const [id, op] of Object.entries(dirty)) {
      const song = songs.find((s) => s.id === id);
      if (op === 'put' && song) await call('PUT', '/' + id, JSON.stringify(song)); else await call('DELETE', '/' + id);
      if (songs.find((s) => s.id === id) === song) { const { [id]: _, ...rest } = dirty; dirty = rest; }
    }
    if (settingsDirty) { await call('PUT', 'api/settings', JSON.stringify(settings)); settingsDirty = false; }
    status = Object.keys(dirty).length || settingsDirty ? 'Saving' : 'Saved';
    if (status === 'Saving') later();
  } catch { status = 'Saved on this device only'; later(10000); }
  busy = false; emit();
}
export async function pull() {
  try {
    const r = await call('GET', '');
    if (r.fresh) songs.forEach((s) => { dirty[s.id] = 'put'; });
    else {
      const mine = new Map(songs.map((s) => [s.id, s]));
      const next = [];
      for (const s of r.songs) {
        const m = mine.get(s.id); mine.delete(s.id);
        if (dirty[s.id] === 'del') continue;
        if (dirty[s.id] === 'put' && m && m.updatedAt >= s.updatedAt) next.push(m);
        else { delete dirty[s.id]; next.push(s); }
      }
      for (const s of mine.values()) if (dirty[s.id] === 'put') next.push(s);
      songs = next;
    }
    // Add starter songs this server has never had. Ones already there, or deleted before, are left alone.
    for (const s of STARTERS) if (!songs.some((x) => x.id === s.id) && !dirty[s.id] && !r.trashed.includes(s.id)) { songs = [...songs, s]; dirty[s.id] = 'put'; }
    try {
      const got = (await call('GET', 'api/settings')).settings;
      if (got && !settingsDirty && (got.updatedAt || 0) >= (settings.updatedAt || 0)) settings = { ...settings, ...got };
    } catch { /* older server without settings: keep this device's copy */ }
    status = 'Saved'; emit(); if (Object.keys(dirty).length || settingsDirty) flush();
  } catch { status = 'Saved on this device only'; emit(); }
}
