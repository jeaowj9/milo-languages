// Recorded clips are stored in one file per unit. This finds a clip in its file and plays it.
import { S } from './store.js';
import { sleep } from './util.js';
export const CACHE = 'milo-audio';
let MAN; const packs = new Map(), urls = new Map();
export async function manifest() { return MAN ||= await (await fetch('audio/index.json')).json(); }
async function get(path) {
  let c = null; try { c = await caches.open(CACHE); const h = await c.match(path); if (h) return h.arrayBuffer(); } catch {}
  const r = await fetch(path); if (!r.ok) throw new Error('No sound file: ' + path);
  if (c) try { await c.put(path, r.clone()); } catch {}
  return r.arrayBuffer();
}
const pack = f => { if (!packs.has(f)) { packs.set(f, get('audio/' + f).catch(e => { packs.delete(f); throw e; })); if (packs.size > 6) packs.delete(packs.keys().next().value); } return packs.get(f); };
export async function preload(lang, unit) { try { const m = await manifest(); await pack(m[lang].packs[unit]); } catch {} }
async function url(lang, text, v) {
  const m = (await manifest())[lang], e = m.clips[text]; if (!e) return null;
  const [unit, ...c] = e, [off, len] = c[v % c.length], k = lang + text + (v % c.length);
  if (!urls.has(k)) { const b = await pack(m.packs[unit]); urls.set(k, URL.createObjectURL(new Blob([b.slice(off, off + len)], { type: 'audio/mpeg' }))); if (urls.size > 120) { const f = urls.keys().next().value; URL.revokeObjectURL(urls.get(f)); urls.delete(f); } }
  return urls.get(k);
}
const el = new Audio(); el.preload = 'auto';
// iPhones only allow sound after a tap, and then only from a player that was used in that tap.
const SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
let open = false; const unlock = () => { if (open || !el.paused) return; open = true; el.src = SILENT; el.play().catch(() => { open = false; }); };
for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, unlock, true);
let turn = 0;
let cancelMic = null;
export function stop() { turn++; el.pause(); cancelMic?.(); cancelMic = null; }
addEventListener('visibilitychange', () => { if (document.hidden) { cancelMic?.(); cancelMic = null; } });
export async function play(text, { v = 0, slow = false, rate = 1, lang = S.lang, src = null } = {}) {
  const t = ++turn; let u; try { u = src || await url(lang, text, v); } catch { return 'offline'; } if (!u) return 'none'; if (t !== turn) return 'stopped';
  el.src = u; el.preservesPitch = true; el.webkitPreservesPitch = true; el.playbackRate = slow ? .7 : rate;
  try { await el.play(); } catch { return 'blocked'; }
  await Promise.race([new Promise(r => { el.onended = r; el.onpause = r; el.onerror = r; }), sleep(20000)]); return 'played';
}
// Saves every clip for offline use. Audio lessons are bigger, so those are saved separately.
export async function saveAll(lang, tracks, onStep = () => {}) {
  const m = (await manifest())[lang], files = [...Object.values(m.packs), ...(tracks ? Object.values(m.tracks).map(t => t.f) : [])]; let n = 0;
  for (const f of files) { await get('audio/' + f); onStep(++n, files.length); }
}
export async function savedCount(lang) { try { const m = (await manifest())[lang], c = await caches.open(CACHE), f = [...Object.values(m.packs), ...Object.values(m.tracks).map(t => t.f)]; let n = 0; for (const x of f) if (await c.match('audio/' + x)) n++; return [n, f.length]; } catch { return [0, 0]; } }
export async function dropOld() { try { const m = await manifest(), c = await caches.open(CACHE), keep = new Set(['el', 'es'].flatMap(l => [...Object.values(m[l].packs), ...Object.values(m[l].tracks).map(t => t.f)])); for (const r of await c.keys()) if (!keep.has(new URL(r.url).pathname.split('/').pop())) await c.delete(r); } catch {} }
export async function trackUrl(lang, unit) { const t = (await manifest())[lang].tracks[unit]; return URL.createObjectURL(new Blob([await get('audio/' + t.f)], { type: 'audio/mpeg' })); }

// ---- microphone ----
const SR = self.SpeechRecognition || self.webkitSpeechRecognition;
export const canCheck = () => !!SR, canRecord = () => !!(navigator.mediaDevices?.getUserMedia && self.MediaRecorder);
const homeApp = () => navigator.standalone === true;   // iPhone Home Screen apps have often refused speech checking
let fallback = ''; export const fallBack = () => { fallback = 'record'; }, clearFallBack = () => { fallback = ''; };
export const micMode = () => (fallback && canRecord() ? fallback : '') || S.set.mic || (canCheck() && !homeApp() ? 'check' : canRecord() ? 'record' : 'off');
// Starts listening. stop() ends it. The promise gives { heard } or { mine: url } or { error }.
export function listen(lang) {
  stop(); const mode = micMode(); let stopIt = () => {};
  if (mode === 'check' && canCheck()) {
    const done = new Promise(res => {
      const r = new SR(); r.lang = lang === 'el' ? 'el-GR' : 'es-ES'; r.interimResults = false; r.maxAlternatives = 4; let out = null, over = false, cap, dead;
      const end = v => { if (over) return; over = true; clearTimeout(cap); clearTimeout(dead); res(v); };
      r.onresult = e => { out = { heard: [...e.results[e.results.length - 1]].map(x => x.transcript) }; };
      r.onerror = e => { out = { error: e.error }; }; r.onend = () => end(out || { error: 'no-speech' });
      // WebKit bug 321436: the recognizer can go silent and never send "end".
      stopIt = () => { try { r.stop(); } catch {} dead ||= setTimeout(() => { try { r.abort(); } catch {} end(out || { error: 'hung' }); }, 3000); };
      cancelMic = () => { try { r.abort(); } catch {} end({ error: 'aborted' }); };
      try { r.start(); } catch { end({ error: 'failed' }); return; } cap = setTimeout(stopIt, 9000);
    });
    return { mode, done, stop: () => stopIt() };
  }
  let quit = false; stopIt = () => { quit = true; }; cancelMic = () => stopIt();
  const done = (async () => {
    const as = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch {} };
    let st; try { as('play-and-record'); st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { as('auto'); return { error: e.name === 'NotAllowedError' ? 'not-allowed' : 'no-mic' }; }
    const off = () => { st.getTracks().forEach(x => x.stop()); as('playback'); };
    if (quit) { off(); return { error: 'aborted' }; }
    try {
      const rec = new MediaRecorder(st), bits = []; rec.ondataavailable = e => e.data.size && bits.push(e.data);
      const end = new Promise(r => { rec.onstop = r; rec.onerror = r; }); stopIt = () => { if (rec.state !== 'inactive') rec.stop(); }; rec.start(); const t = setTimeout(stopIt, 9000); await end; clearTimeout(t); off();
      return { mine: URL.createObjectURL(new Blob(bits, { type: rec.mimeType })) };
    } catch { off(); return { error: 'no-mic' }; }
  })();
  return { mode: 'record', done, stop: () => stopIt() };
}
let ac; export function ding(ok) { try { ac ||= new (self.AudioContext || self.webkitAudioContext)(); ac.resume?.(); (ok ? [[587, 0], [880, .09]] : [[220, 0]]).forEach(([f, t]) => { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(.09, n); g.gain.exponentialRampToValueAtTime(.001, n + .16); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + .18); }); } catch {} }
