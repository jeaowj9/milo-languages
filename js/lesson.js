// Runs a list of steps full-screen: meeting words, building sentences, speaking, and whole conversations.
import { $, $$, esc, md, shuffle, close, soundsLike, sleep } from './util.js';
import { S, P, did, day, save, grade, saw } from './store.js';
import { play, stop, listen, ding, preload, micMode, fallBack } from './audio.js';
import { me, tiles, decoys, clean, NAME } from './course.js';
const app = $('#app');
export const I = { play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l5 5V4L8 9H4z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>', x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' };
let last = 0, tick = null;
function clock(on) { clearInterval(tick); if (!on) return; last = Date.now(); const poke = () => { last = Date.now(); }; addEventListener('pointerdown', poke); tick = setInterval(() => { if (Date.now() - last < 45000 && !document.hidden) { day().sec += 5; save(); } }, 5000); }
const say = (t, o) => play(me(t), o);
const sounds = t => (S.lang === 'el' ? `<p class="how">Sounds like: ${esc(soundsLike(me(t)))}</p>` : '');
const speaker = '<div class="snd"><button data-p>' + I.play + 'Play</button><button data-s>Slowly</button></div>';
// Plays on arrival, then again on request. Repeat taps switch between the voices that recorded it.
function wire(t, v = 0, auto = true) { let n = v; const b = $('[data-p]'), s = $('[data-s]'); b?.addEventListener('click', () => say(t, { v: n++ })); s?.addEventListener('click', () => say(t, { v: n, slow: true })); if (auto && S.set.auto) sleep(180).then(() => say(t, { v: n++ })).then(r => { if (r === 'offline') $('.body')?.insertAdjacentHTML('beforeend', '<p class="dim small">This sound isn’t saved on your phone yet, and you’re offline.</p>'); }); }

const SPOT = new Set(['hear', 'gap', 'reply', 'build', 'dict']);
// A miss comes back as something to say, not as the same question.
function again(st) {
  if (['hear', 'build', 'dict'].includes(st.k) && st.e[0] !== '(') return { ...st, k: 'say' };
  if (st.k === 'gap') { const [a, o, b, e] = st.g; return { k: 'say', t: a + o[0] + b, e }; }
  return st.k === 'reply' ? { ...st, k: 'answer' } : st;
}
export async function run(steps, { exit, unit, max = 2 }) {
  document.body.classList.add('staged'); clock(true); if (unit) preload(S.lang, unit);
  const q = steps.slice(), log = {}; let i = 0, total = q.length, right = 0, asked = 0, quit = false;
  const out = r => { quit = true; r?.(); };
  while (i < q.length && !quit) {
    const st = q[i]; const body = document.createElement('div'); let res;
    await new Promise(resolve => {
      app.innerHTML = `<div class="stage"><div class="top"><button class="x" aria-label="Leave">${I.x}</button><div class="bar"><i style="width:${Math.round(i / total * 100)}%"></i></div></div><div class="body"></div><div class="foot"></div></div>`; scrollTo(0, 0);
      $('.x').addEventListener('click', () => { stop(); out(resolve); });
      STEP[st.k](st).then(r => { res = r; resolve(); });
    });
    if (quit) break; stop();
    if (res && 'g' in res) {
      asked++; if (res.g > 1) right++;
      if (st.t) saw(st.t);
      // Spotting the right answer is easier than saying it, so on its own it never counts as fully known.
      if (st.card) (log[st.card] ||= []).push(SPOT.has(st.k) && !P().cards[st.card] ? Math.min(res.g, 2) : res.g);
      if (res.g === 1 && !st.test) { const n = (st.n || 0) + 1; if (n < max) { q.splice(Math.min(q.length, i + 4), 0, { ...again(st), n, tag: 'Once more', card: null }); total++; } }
    }
    i++;
  }
  stop(); clock(false); document.body.classList.remove('staged');
  if (quit) { exit?.(); return null; }
  return { log, right, asked };
}
// A step's worst first try decides how soon it comes back.
export function saveGrades(log, extra = []) { for (const [k, l] of Object.entries(log)) if (l.length) grade(k, Math.min(...l)); for (const k of extra) if (!log[k]?.length && !P().cards[k]) grade(k, 2); }

const focus = f => (f ? `<p class="small dim">Practising: <b lang="${S.lang}">${esc(me(f[0]))}</b>, ${esc(f[1])}</p>` : '');
const paint = (st, ask, html, foot = '') => { $('.body').innerHTML = (st.tag ? `<span class="tag">${esc(st.tag)}</span>` : '') + (ask ? `<p class="ask">${ask}</p>` : '') + html; $('.foot').innerHTML = foot; };
const cont = (label = 'Continue') => new Promise(r => { $('.foot').innerHTML = `<button class="btn main wide" data-c>${label}</button>`; const b = $('[data-c]'); b.addEventListener('click', () => r()); if (matchMedia('(hover:hover)').matches) b.focus({ preventScroll: true }); });
const result = (ok, t, e, extra = '') => { S.set.sounds && ding(ok); const d = document.createElement('div'); d.className = 'res' + (ok ? '' : ' no'); d.setAttribute('role', 'status'); d.innerHTML = `<b>${ok ? 'Yes' : 'Not quite'}</b><p class="big" lang="${S.lang}">${esc(me(t))}</p>${sounds(t)}<p>${esc(e)}</p>${extra}`; $('.body').append(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
function choose(options, answer) { return new Promise(r => { $$('.opts button').forEach(b => b.addEventListener('click', () => { const ok = b.dataset.v === answer; $$('.opts button').forEach(x => { x.disabled = true; if (x.dataset.v === answer) x.classList.add('ok'); }); if (!ok) b.classList.add('no'); r(ok); })); }); }
const optHtml = (a, l) => `<div class="opts">${a.map(o => `<button data-v="${esc(o)}" ${l ? `lang="${l}"` : ''}>${esc(o)}</button>`).join('')}</div>`;

// The microphone part, shared by every speaking step. Shows the model answer, then asks how it went.
async function speak({ t, e, free = false, foot = $('.foot'), box = $('.body'), hint = true, after, focus: f }) {
  const off = micMode() === 'off'; const area = document.createElement('div'); area.style.cssText = 'display:flex;flex-direction:column;gap:12px';
  area.innerHTML = off ? '<p class="mict">Say it out loud, then check.</p>' : `<button class="mic" aria-label="Speak">${I.mic}</button><p class="mict" role="status">Tap, then say it out loud</p>`; box.append(area);
  foot.innerHTML = `${hint ? '<button class="btn" data-h>Hint</button>' : ''}<button class="btn main" data-a>Show answer</button>`;
  let mine = null, heard = null, L = null, done, want = false;
  const shown = new Promise(r => { done = r; });
  $('[data-h]', foot)?.addEventListener('click', ev => { const w = me(t).split(/\s+/); const p = document.createElement('p'); p.className = 'mid'; p.lang = S.lang; p.textContent = w.map(x => { const c = clean(x); return x.replace(c, c.slice(0, c.length > 4 ? 2 : 1) + '…'); }).join(' '); area.prepend(p); ev.target.remove(); });
  $('[data-a]', foot).addEventListener('click', () => { if (L) { want = true; L.stop(); } else done(); });
  const mic = $('.mic', area), msg = $('.mict', area);
  mic?.addEventListener('click', async () => {
    if (L) { L.stop(); return; }
    mic.classList.add('on'); msg.textContent = 'Listening. Tap when you’ve finished'; const cur = L = listen(S.lang); const r = await cur.done; L = null; mic.classList.remove('on');
    if (r.error) {
      if (want) return done();
      if (['service-not-allowed', 'language-not-supported', 'network', 'failed', 'hung'].includes(r.error)) { fallBack(); msg.textContent = 'Speech checking isn’t working just now. Tap again to record yourself and compare.'; }
      else msg.textContent = r.error === 'aborted' ? 'Tap, then say it out loud' : r.error === 'not-allowed' ? 'The microphone is blocked. Say it out loud and check yourself.' : 'I didn’t catch that. Try again, or show the answer.'; return;
    }
    if (r.mine) { mine = r.mine; done(); return; }
    const best = r.heard.map(h => [close(me(t), h, S.lang), h]).sort((a, b) => b[0] - a[0])[0]; heard = best; done();
  });
  await shown; area.remove(); let left = false;
  const d = document.createElement('div'); d.className = 'res'; d.innerHTML = `<p class="big" lang="${S.lang}">${esc(me(t))}</p>${sounds(t)}<p>${esc(e)}</p>${focus(f)}${heard ? `<p style="margin-top:8px"><b>${heard[0] > .82 ? 'Understood you' : free ? 'You said' : heard[0] > .55 ? 'Close' : 'Heard something else'}:</b> <span lang="${S.lang}">${esc(heard[1])}</span></p>` : ''}<div class="snd" style="margin-top:12px"><button data-p>${I.play}Model</button>${mine ? '<button data-m>You</button>' : '<button data-s>Slowly</button>'}</div>`;
  (after || box).append(d); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  $('[data-p]', d).addEventListener('click', () => say(t)); $('[data-s]', d)?.addEventListener('click', () => say(t, { slow: true })); $('[data-m]', d)?.addEventListener('click', () => play('', { src: mine }));
  (async () => { if (mine) { await play('', { src: mine }); await sleep(250); } if (S.set.auto && !left) await say(t); })();
  const sug = heard && !(free && heard[0] <= .82) ? (heard[0] > .82 ? 3 : heard[0] > .55 ? 2 : 1) : 0;
  foot.innerHTML = '<p class="ask" style="width:100%">How close were you?</p>' + [[1, 'Not yet'], [2, 'Nearly'], [3, 'Got it']].map(([g, n]) => `<button class="btn ${sug === g ? 'main' : ''}" data-g="${g}">${n}</button>`).join('');
  const g = await new Promise(r => $$('[data-g]', foot).forEach(b => b.addEventListener('click', () => r(+b.dataset.g)))); left = true; stop(); if (mine) URL.revokeObjectURL(mine); return { g, d };
}

const MOVES = { S: 'Straight on', L: 'Left', R: 'Right', '1L': 'First left', '1R': 'First right', '2L': 'Second left', '2R': 'Second right' };
const STEP = {
  async intro({ u, l }) { paint({}, esc(u.name), `<h1 class="big">${esc(l.name)}</h1><p class="mid">${esc(l.goal)}.</p><p class="dim">Speak out loud whenever you can. Saying it is what makes it stick, even when it comes out wrong.</p>`); await cont('Start'); return {}; },
  async meet({ w }) { paint({}, 'New', `<p class="big" lang="${S.lang}">${esc(me(w[0]))}</p>${sounds(w[0])}<p class="mid">${esc(w[1])}</p>${speaker}${w[2] ? `<p class="note">${md(w[2])}</p>` : ''}<p class="dim">Listen, then say it out loud twice.</p>`); wire(w[0]); await cont(); return {}; },
  async rule({ r }) { paint({}, 'How it works', `<h1 class="big">${md(r[0])}</h1><div class="rule">${md(me(r[1]))}</div>`); await cont('Got it'); return {}; },
  async cyprus({ c }) { paint({}, 'In Cyprus', `<div class="rule">${md(c)}</div><p class="dim small">This is Cypriot Greek, so there is no sound for it: the recorded voice is standard Greek and would say it wrong.</p>`); await cont(); return {}; },
  async hear(st) {
    const o = shuffle([st.e, ...decoys(st.e, st.pool || [], 3)]); paint(st, 'What does it mean?', speaker + optHtml(o)); wire(st.t, st.v || 0);
    const ok = await choose(o, st.e); result(ok, st.t, st.e, focus(st.focus)); await cont(); return { g: ok ? 3 : 1 };
  },
  async gap(st) {
    const [a, o, b, e] = st.g, full = a + o[0] + b; paint(st, 'Fill the gap', `<p class="mid">${esc(e)}</p><p class="big" lang="${S.lang}">${esc(me(a))}<span class="slot">&nbsp;</span>${esc(me(b))}</p>` + optHtml(shuffle(o), S.lang));
    const ok = await choose(o, o[0]); $('.slot').textContent = o[0]; result(ok, full, e); say(full); await cont(); return { g: ok ? 3 : 1 };
  },
  async build(st) { return build(st, `<p class="big">${esc(st.e)}</p>`, 'Build it'); },
  async dict(st) { return build(st, speaker, 'Build what you hear', true); },
  async say(st) { paint(st, `Say it in ${NAME[S.lang]}`, `<p class="big">${esc(st.e)}</p>`); const r = await speak(st); return { g: r.g }; },
  async reply(st) {
    const q = st.q, o = shuffle([me(q[2]), ...decoys(me(q[2]), st.pool.map(me).filter(x => x !== me(q[2])), 2)]); paint(st, 'Someone says this. Pick the best reply', speaker + optHtml(o, S.lang)); wire(q[0]);
    const ok = await choose(o, me(q[2])); result(ok, q[2], q[3], `<p class="dim small" style="margin-top:8px">They said: <span lang="${S.lang}">${esc(me(q[0]))}</span> ${esc(q[1])}</p>`); await say(q[2]); await cont(); return { g: ok ? 3 : 1 };
  },
  async answer(st) { const q = st.q; paint(st, 'Someone says this. Answer out loud', `${speaker}<details><summary class="dim">Show what they said</summary><p class="mid" lang="${S.lang}">${esc(me(q[0]))}</p><p class="dim">${esc(q[1])}</p></details>${st.hint ? `<p class="mid">${esc(st.hint)}</p>` : '<p class="dim">Your own answer is fine. You’ll see one good reply.</p>'}`); wire(q[0]); const r = await speak({ t: q[2], e: q[3], free: true }); return { g: r.g }; },
  async parts({ w }) {
    paint({}, 'Pieces for the next sentences', `<ul class="list">${w.map((x, i) => `<li><button class="ph" data-i="${i}"><span class="spk">${I.play}</span><span><b lang="${S.lang}">${esc(me(x[0]))}</b><small class="dim">${esc(x[1])}</small></span></button></li>`).join('')}</ul><p class="dim">Tap each one and say it. You’ll put them into sentences next.</p>`);
    $$('[data-i]').forEach(b => b.addEventListener('click', () => say(w[+b.dataset.i][0]))); await cont(); return {};
  },
  // Prices, times and directions, taken down by ear.
  async num(st) {
    const route = st.kind === 'route', time = st.kind === 'time', keys = route ? Object.keys(MOVES) : ['1', '2', '3', '4', '5', '6', '7', '8', '9', time ? '' : '.', '0']; let v = [];
    const show = () => (route ? v.map((x, i) => (i ? 'then ' + MOVES[x].toLowerCase() : MOVES[x])).join(', ') : time ? (v.length > 2 ? v.slice(0, -2).join('') + ':' + v.slice(-2).join('') : v.join('')) : v.length ? '€' + v.join('') : '');
    paint(st, { route: 'Which way? Tap the two steps in order', time: 'What time does it leave?', price: 'How much is it?' }[st.kind], `${speaker}<p class="big read" aria-live="polite">&nbsp;</p><div class="pad ${route ? 'way' : ''}">${keys.map(k => (k ? `<button data-n="${k}">${route ? MOVES[k] : k}</button>` : '<span></span>')).join('')}<button data-del aria-label="Delete">⌫</button></div>`, '<button class="btn main wide" data-k disabled>Check</button>'); wire(st.t);
    const draw = () => { $('.read').textContent = show() || '\u00a0'; $('[data-k]').disabled = route ? v.length < 2 : time ? v.length < 3 : !v.length; };
    $$('[data-n]').forEach(b => b.addEventListener('click', () => { if (v.length < (route ? 2 : time ? 4 : 6)) v.push(b.dataset.n); draw(); })); $('[data-del]').addEventListener('click', () => { v.pop(); draw(); });
    await new Promise(r => $('[data-k]').addEventListener('click', r));
    const ok = route ? v.join(' ') === st.a : time ? show() === st.a : +v.join('') === +st.a; $('.pad').remove();
    result(ok, st.t, st.e, '<div class="snd" style="margin-top:12px"><button data-f>' + I.play + 'Faster</button></div>'); $('[data-f]').addEventListener('click', () => say(st.t, { rate: 1.3 })); say(st.t); await cont(); return { g: ok ? 3 : 1 };
  },
  async pair(st) {
    const o = shuffle(st.p.map(x => x[0])), a = st.p[st.i]; paint(st, 'Which one do you hear?', speaker + optHtml(o, S.lang)); wire(a[0], st.v);
    const ok = await choose(o, a[0]); result(ok, a[0], a[1], `<p class="dim small">The other one: <span lang="${S.lang}">${esc(st.p[1 - st.i][0])}</span>, ${esc(st.p[1 - st.i][1])}</p>`); await cont(); return { g: ok ? 3 : 1 };
  },
};
async function build(st, head, ask, hear) {
  const good = tiles(me(st.t)), lower = new Set(good.map(x => x.toLowerCase())), spare = a => shuffle([...new Set(a.flatMap(x => tiles(me(x))))].filter(x => !lower.has(x.toLowerCase()))), extra = [...new Set([...spare(st.near || []), ...spare(POOL())])].slice(0, good.length > 5 ? 2 : 3), bank = shuffle([...good, ...extra]), put = [];
  paint(st, ask, `${head}<div class="line" lang="${S.lang}" aria-label="Your sentence"></div><div class="bank" lang="${S.lang}">${bank.map((w, i) => `<button class="tile" data-i="${i}">${esc(w)}</button>`).join('')}</div>`); if (hear) wire(st.t);
  $('.foot').innerHTML = '<button class="btn main wide" data-k disabled>Check</button>';
  const draw = () => { $('.line').innerHTML = put.map(i => `<button class="tile" data-j="${i}">${esc(bank[i])}</button>`).join(''); $$('.bank .tile').forEach(b => b.classList.toggle('used', put.includes(+b.dataset.i))); $('[data-k]').disabled = !put.length; $$('.line .tile').forEach(b => b.addEventListener('click', () => { put.splice(put.indexOf(+b.dataset.j), 1); draw(); })); };
  $$('.bank .tile').forEach(b => b.addEventListener('click', () => { put.push(+b.dataset.i); draw(); }));
  await new Promise(r => $('[data-k]').addEventListener('click', r));
  const got = put.map(i => bank[i].toLowerCase()), want = good.map(x => x.toLowerCase()), ok = got.join(' ') === want.join(' '), mixed = !ok && got.slice().sort().join(' ') === want.slice().sort().join(' ');
  $$('.tile').forEach(b => { b.disabled = true; }); $('.bank').remove(); result(ok || mixed, st.t, st.e, (mixed ? '<p class="small">You used the right words. This is the usual order.</p>' : '') + focus(st.focus)); say(st.t); await cont(); return { g: ok ? 3 : mixed ? 2 : 1 };
}
let POOL = () => []; export const setPool = f => { POOL = f; };

// A whole conversation. First time through you can read their words, with the English one tap away. After that you only hear them.
// Some turns let you choose what to say, and some of their answers vary, so it doesn't run the same way twice.
export async function talk(u, blind, exit) {
  document.body.classList.add('staged'); clock(true); preload(S.lang, u.id); const T = u.talk; let quit = false, bye; const left = new Promise(r => { bye = r; });
  app.innerHTML = `<div class="stage"><div class="top"><button class="x" aria-label="Leave">${I.x}</button><div class="bar"><i style="width:0"></i></div></div><div class="body"><p class="ask">${esc(T.name)}</p><p class="mid">${esc(T.scene)}</p>${blind ? '<p class="dim">This time you only hear them. Tap a bubble twice if you need to read it.</p>' : ''}<div class="chat"></div><div class="turn"></div></div><div class="foot"></div></div>`; scrollTo(0, 0);
  $('.x').addEventListener('click', () => { quit = true; stop(); bye(); });
  const chat = $('.chat'), foot = $('.foot'), turn = $('.turn'), down = () => scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); let n = 0, sum = 0, c = 0; const log = {};
  const go = (async () => {
    foot.innerHTML = '<button class="btn main wide" data-c>Start talking</button>'; await new Promise(r => $('[data-c]').addEventListener('click', r)); foot.innerHTML = '';
    let path = '';
    for (const x of T.lines) {
      if (quit) return; $('.bar i').style.width = Math.round(n++ / T.lines.length * 100) + '%'; if (x.c && x.c !== path) continue;
      if (x.w === '<') {
        const i = Math.floor(Math.random() * x.o.length), [t, e] = x.o[i]; if (x.o.length > 1) path = 'ab'[i];
        const b = document.createElement('button'); b.className = 'bub'; b.lang = S.lang; let open = blind ? 0 : 1, taps = 0; const draw = () => { b.innerHTML = open ? `${esc(me(t))}<small lang="en">${open > 1 ? esc(e) : 'Tap for the English'}</small>` : 'Listen again<small lang="en">Tap twice to read it</small>'; }; draw();
        b.addEventListener('click', () => { if (++taps > (blind ? 1 : 0)) { open = 2; draw(); } say(t); }); chat.append(b); down(); await say(t); await sleep(200);
      } else {
        let i = 0;
        if (x.o.length > 1) { turn.innerHTML = `<p class="ask" style="margin-top:8px">Your turn. What do you want to say?</p><div class="opts">${x.o.map((o, k) => `<button data-o="${k}">${esc(o[2])}</button>`).join('')}</div>`; foot.innerHTML = ''; down(); i = await new Promise(r => $$('[data-o]', turn).forEach(b => b.addEventListener('click', () => r(+b.dataset.o)))); path = 'ab'[i]; if (quit) return; }
        const [t, e, h] = x.o[i];
        turn.innerHTML = `<p class="ask" style="margin-top:8px">Your turn</p><p class="mid">${esc(h)}</p>`; down(); const r = await speak({ t, e, box: turn, free: true }); if (quit) return; sum += r.g; c++; log['s|' + t] = [r.g]; turn.innerHTML = '';
        const b = document.createElement('button'); b.className = 'bub me'; b.lang = S.lang; b.innerHTML = `${esc(me(t))}<small lang="en">${esc(e)}</small>`; b.addEventListener('click', () => say(t)); chat.append(b); foot.innerHTML = ''; down();
      }
    }
  })();
  await Promise.race([go, left]); stop(); clock(false); document.body.classList.remove('staged'); if (quit) { exit(); return null; } return { avg: sum / c, log };
}
