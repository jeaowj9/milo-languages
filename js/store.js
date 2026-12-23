import { dayKey } from './util.js';
const KEY = 'milo.v1';
const lang = () => ({ lessons: {}, talks: {}, cards: {}, days: {}, seen: [], heard: {}, sounds: 0 });
const fresh = () => ({ v: 1, created: Date.now(), lang: 'el', self: '', set: { min: 15, mic: '', sounds: true, auto: true, install: false }, L: { el: lang(), es: lang() } });
const merge = (a, b) => ({ ...a, ...b, set: { ...a.set, ...b.set }, L: { el: { ...a.L.el, ...b.L?.el }, es: { ...a.L.es, ...b.L?.es } } });
export let S = load();
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1) return merge(fresh(), s); } catch {} return fresh(); }
// A second copy goes in IndexedDB, in case the browser clears one of them.
const idb = () => new Promise((r, j) => { const q = indexedDB.open('milo', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
let tm;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} clearTimeout(tm); tm = setTimeout(async () => { try { const d = await idb(); d.transaction('s', 'readwrite').objectStore('s').put(JSON.stringify(S), KEY); } catch {} }, 600); }
export async function restore() { try { if (localStorage.getItem(KEY)) return; const d = await idb(); const v = await new Promise(r => { const q = d.transaction('s').objectStore('s').get(KEY); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); if (v) { S = merge(fresh(), JSON.parse(v)); save(); } } catch {} }
export function replaceState(o) { if (!o || o.v !== 1 || typeof o.L?.el !== 'object' || typeof o.L?.es !== 'object') throw new Error('That isn’t a backup from this app.'); S = merge(fresh(), o); save(); }
export function reset() { S = fresh(); save(); }
export const P = (l = S.lang) => S.L[l];
export function day(l = S.lang) { return (P(l).days[dayKey()] ||= { review: 0, lesson: 0, talk: 0, audio: 0, sec: 0 }); }
export function did(kind, n = 1) { day()[kind] = (day()[kind] || 0) + n; save(); }
export function saw(t) { const a = P().seen; const i = a.indexOf(t); if (i >= 0) a.splice(i, 1); a.push(t); if (a.length > 150) a.splice(0, a.length - 150); }

// ---- Spaced review: the open FSRS-5 schedule with its published default weights, aiming for 90% recall ----
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DAY = 864e5, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), d0 = g => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);
export const recall = (c, now = Date.now()) => (1 + 19 / 81 * Math.max(0, now - c.last) / DAY / c.s) ** -0.5;
export function schedule(c, g, now = Date.now()) {  // g: 1 missed, 2 nearly, 3 got it, 4 easy
  if (!c) c = { s: W[g - 1], d: d0(g), n: 0, miss: 0 };
  else {
    const r = recall(c, now), d = c.d, s = c.s; c = { ...c };
    if (g === 1) { c.s = Math.min(s, W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r))); c.miss++; }
    else c.s = s * (1 + Math.exp(W[8]) * (11 - d) * s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : g === 4 ? W[16] : 1));
    c.d = clamp(W[7] * d0(4) + (1 - W[7]) * (d - W[6] * (g - 3) * (10 - d) / 9), 1, 10);
  }
  c.s = clamp(c.s, .1, 400); c.n++; c.last = now;
  const m = new Date(now); m.setHours(3, 0, 0, 0); c.due = m.getTime() + Math.max(1, Math.round(c.s)) * DAY; return c;
}
export function grade(key, g) { const C = P().cards; C[key] = schedule(C[key], g); save(); }
// Cards whose text has left the course stay saved but are never asked for.
let taught = () => true; export const setTaught = f => { taught = f; };
export const due = (l = S.lang) => Object.entries(P(l).cards).filter(([k, c]) => c.due <= Date.now() && taught(l, k)).sort((a, b) => recall(a[1]) - recall(b[1])).map(([k]) => k);
