import { $, $$, esc, md, toast, dayKey, pick, shuffle } from './util.js';
import { S, P, save, restore, replaceState, reset, did, day, due, grade } from './store.js';
import { loadCourse, units, soundsUnit, NAME, OWN, me, lid, lessonDone, next, count, lessonSteps, reviewSteps, testSteps, REVIEW, phrases, quick, update } from './course.js';
import { run, talk, saveGrades, I, setPool } from './lesson.js';
import { play, manifest, saveAll, savedCount, dropOld, trackUrl, canCheck, canRecord, micMode, preload, clearFallBack } from './audio.js';
import { SCENE } from './scene.js';
const app = $('#app'), tabs = $('#tabs');
const IC = { today: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', course: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/>', talk: '<path d="M4 5h12v9H9l-5 4z"/><path d="M19 9h1v11l-4-3h-5"/>', listen: '<path d="M4 15v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4.5" height="6" rx="1.6"/><rect x="16.5" y="14" width="4.5" height="6" rx="1.6"/>', me: '<path d="M5 20V10M12 20V4M19 20v-7"/>' };
const TABS = [['today', 'Today'], ['course', 'Course'], ['talk', 'Talk'], ['listen', 'Listen'], ['me', 'Progress']];
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
const on = (sel, f) => $$(sel, app).forEach(e => e.addEventListener('click', () => f(e.dataset, e)));
const theme = () => { document.documentElement.dataset.lang = S.lang; $('meta[name=theme-color]').content = S.lang === 'el' ? '#1546B0' : '#B93A1E'; };
function frame(tab, html, hero = '') { theme(); document.body.classList.remove('staged'); app.innerHTML = hero + `<div class="page ${hero ? 'under' : ''}">${html}</div>`; tabs.innerHTML = TABS.map(([k, n]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>${n}</a>`).join(''); scrollTo(0, 0); }
const switcher = () => `<div class="sw" role="group" aria-label="Language">${['el', 'es'].map(l => { const n = due(l).length; return `<button data-lang-to="${l}" aria-pressed="${S.lang === l}" lang="${l}">${OWN[l]}${n ? `<i lang="en">${n} due</i>` : ''}</button>`; }).join('')}</div>`;
const wireSwitch = () => on('[data-lang-to]', d => { if (S.lang !== d.langTo) { S.lang = d.langTo; save(); route(); } });
const talks = () => units().filter(u => u.lessons.every(l => lessonDone(u, l)) || P().talks[u.id]);

// ---------------- Today ----------------
function today() {
  const d = day(), nx = next(), n = Math.min(due().length, REVIEW[S.set.min]), [dn, all] = count(), min = Math.round(d.sec / 60), open = talks(), old = open.filter(u => (P().talks[u.id]?.n || 0) < 3), rt = nx?.talk ? nx.u : old[0] || open[0];
  const items = [{ k: 'review', done: !n, t: n ? `Review ${n} ${n === 1 ? 'thing' : 'things'}` : 'Reviews all clear', s: n ? 'Just before you’d forget them, in new sentences' : 'What you learn comes back here at the right time', m: n ? `${Math.max(1, Math.round(n * .35))} min` : '' }];
  if (nx && !nx.talk) items.push({ k: 'lesson', done: d.lesson > 0, t: nx.l.name, s: `${nx.u.name}. ${nx.l.goal}`, m: '9 min' });
  if (rt) items.push({ k: 'talk', done: d.talk > 0, t: `Conversation: ${rt.talk.name}`, s: rt.talk.scene, m: '4 min' });
  if (S.set.min >= 20) items.push({ k: 'audio', done: d.audio > 0, t: 'Hands-free listening', s: 'Speak in the gaps while you walk or cook', m: '7 min' });
  const now = items.findIndex(x => !x.done), wk = []; for (let i = 6; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); const v = ['el', 'es'].some(l => { const y = P(l).days[dayKey(x)]; return y && (y.review || y.lesson || y.talk || y.audio || y.ears); }); wk.push(`<span class="${v ? 'y' : ''} ${i ? '' : 'n'}"><i></i>${'SMTWTFS'[x.getDay()]}</span>`); }
  const ios = /iPhone|iPad/.test(navigator.userAgent), alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, hi = { el: ['Γεια σου!', 'Hello!'], es: ['¡Hola!', 'Hello!'] }[S.lang];
  frame('today', `
  ${ios && !alone ? `<div class="note"><p><b>Install it before you start.</b></p><p>Tap Share, then <b>Add to Home Screen</b>, and open it from there. It then works offline, and your progress is kept in the installed app, not in this browser tab.</p></div>` : ''}
  ${!dn && S.lang === 'el' ? `<p class="lead">You can read the alphabet, so start speaking straight away. A quick look at the letter pairs that fool everyone is under Listen.</p>` : ''}
  <ol class="list">${items.map((x, i) => `<li class="${x.done ? 'done' : i === now ? 'now' : ''}"><button class="row" data-k="${x.k}"><span class="dot">${x.done ? '✓' : i + 1}</span><span class="t"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><span class="m">${x.m}</span></button></li>`).join('')}</ol>
  ${now >= 0 ? `<button class="btn main wide go" data-k="${items[now].k}">${items[now].k === 'review' ? 'Start with reviews' : items[now].k === 'lesson' ? 'Start the lesson' : items[now].k === 'talk' ? 'Start talking' : 'Start listening'}</button>` : `<p class="note"><b>Done for today.</b> ${nx && !nx.talk ? 'Another lesson is a bonus, not a debt.' : ''}</p>${nx && !nx.talk ? '<button class="btn wide" data-k="lesson">Do another lesson</button>' : ''}`}
  <button class="btn wide" data-k="find">Find a phrase</button>
  <div class="week" aria-label="Last seven days">${wk.join('')}</div>`,
  `<header class="hero"><div class="in">${switcher()}<h1 lang="${S.lang}">${hi[0]}</h1><p>${dn ? `${dn} of ${all} lessons done` : `${all} lessons to real conversations`}${min ? `, ${min} min today` : ''}</p></div>${SCENE[S.lang]}</header>`);
  wireSwitch(); on('[data-k]', d => ({ review, lesson: () => lesson(nx.u, nx.l), talk: () => talkTo(rt), audio: () => go('listen'), find: () => go('phrases') })[d.k]());
}
function ending(title, body, btns) { theme(); document.body.classList.add('staged'); app.innerHTML = `<div class="stage"><div class="body end"><h1>${title}</h1>${body}</div><div class="foot">${btns.map((b, i) => `<button class="btn ${i ? '' : 'main'} wide" data-b="${i}">${b[0]}</button>`).join('')}</div></div>`; on('[data-b]', d => btns[+d.b][1]()); }
const home = () => go('today');
async function lesson(u, l) {
  const r = await run(lessonSteps(u, l), { exit: route, unit: u.id }); if (!r) return; const k = lid(u, l), first = !P().lessons[k]; (P().lessons[k] ||= { n: 0 }).n++; P().lessons[k].at = Date.now();
  saveGrades(r.log, [...l.w.map(w => 'w|' + w[0]), ...l.p.map(p => 'p|' + p.t), ...l.q.map(q => 'q|' + q[0])]); did('lesson');
  const nx = next(); ending(first ? 'You can say that now' : 'Good practice', `<p class="mid">${esc(l.goal)}.</p><p class="dim">${r.right} of ${r.asked} right first time or close. Anything shaky comes back sooner.</p>`, [['Done', home], ...(nx ? [[nx.talk ? `Try the conversation: ${esc(nx.u.talk.name)}` : `Next: ${esc(nx.l.name)}`, () => (nx.talk ? talkTo(nx.u) : lesson(nx.u, nx.l))]] : [])]);
}
async function review() {
  const st = reviewSteps(REVIEW[S.set.min]); if (!st.length) { toast('Nothing to review yet'); return; }
  const r = await run(st, { exit: route }); if (!r) return; saveGrades(r.log); did('review'); const n = due().length;
  ending('Reviewed', `<p class="mid">${r.right} of ${r.asked} remembered.</p><p class="dim">Remembered ones wait longer before they return.</p>`, [['Done', home], ...(n ? [[`Keep going (${n} left)`, review]] : [])]);
}
async function talkTo(u) {
  const t = (P().talks[u.id] ||= { n: 0, best: 0 }), blind = t.n > 0, res = await talk(u, blind, route); if (!res) { if (!t.n) delete P().talks[u.id]; save(); return; }
  const { avg, log } = res; t.n++; t.best = Math.max(t.best, avg); saveGrades(log); did('talk');
  ending(avg > 2.4 ? 'That was a real conversation' : 'You got through it', `<p class="dim">${blind ? 'You did it by ear, the way it happens in real life.' : 'Next time you’ll only hear them, with nothing to read.'} Pick different replies and it goes another way.</p>`, [['Done', home], ['Again, by ear', () => talkTo(u)]]);
}
async function test(u) {
  const r = await run(testSteps(u), { exit: route, unit: u.id, max: 0 }); if (!r) return; const pass = r.right >= r.asked - 1;
  if (pass) { for (const l of u.lessons) { (P().lessons[lid(u, l)] ||= { n: 0 }).at = Date.now(); for (const k of [...l.w.map(w => 'w|' + w[0]), ...l.p.map(p => 'p|' + p.t)]) if (!P().cards[k]) grade(k, 3); } save(); }
  ending(pass ? 'You know this unit' : 'Worth doing the lessons', `<p class="mid">${r.right} of ${r.asked} right.</p><p class="dim">${pass ? 'It’s marked as done. Its words will come back for a check in a few days.' : 'You need all but one. The lessons are short, and you can test again any time.'}</p>`, [[pass ? 'Next unit' : 'Back to the course', () => go('course')]]);
}

// ---------------- Course ----------------
function course() {
  const nx = next();
  frame('course', `<h1>${NAME[S.lang]} course</h1><p class="lead">Do it in order, or jump to what you need this week.</p>${units().map((u, i) => { const d = u.lessons.filter(l => lessonDone(u, l)).length, all = d === u.lessons.length, cur = nx?.u === u;
    return `<details class="unit ${all ? 'pass' : cur ? 'cur' : ''}" ${cur ? 'open' : ''}><summary class="row"><span class="un">${all ? '✓' : i + 1}</span><span class="t"><b>${esc(u.name)}</b><small>${esc(u.can)}</small></span></summary><ul class="list">${u.lessons.map((l, j) => `<li><button class="row" data-u="${i}" data-l="${j}"><span class="dot ${lessonDone(u, l) ? 'y' : ''}">${lessonDone(u, l) ? '✓' : j + 1}</span><span class="t"><b>${esc(l.name)}</b><small>${esc(l.goal)}</small></span></button></li>`).join('')}<li><button class="row" data-t="${i}"><span class="dot ${P().talks[u.id] ? 'y' : ''}">${P().talks[u.id] ? '✓' : '“'}</span><span class="t"><b>Conversation: ${esc(u.talk.name)}</b><small>${esc(u.talk.scene)}</small></span></button></li>${all ? '' : `<li><button class="row" data-x="${i}"><span class="t"><b>I know this already</b><small>Ten quick questions to skip the unit</small></span></button></li>`}</ul></details>`; }).join('')}`);
  on('[data-l]', d => { const u = units()[d.u]; lesson(u, u.lessons[d.l]); }); on('[data-t]', d => talkTo(units()[d.t])); on('[data-x]', d => test(units()[d.x]));
}

// ---------------- Talk ----------------
function prompt() {
  const done = units().filter(u => u.lessons.some(l => lessonDone(u, l))), use = done.length ? done : units().slice(0, 1), l = NAME[S.lang];
  return `You are my ${l} conversation partner. I'm a beginner${S.lang === 'el' ? ' learning standard modern Greek, with family links to Cyprus' : ' learning the Spanish of Spain'}. So far I have covered: ${use.map(u => u.name.toLowerCase() + ' (' + u.can.toLowerCase() + ')').join('; ')}. Words I know include: ${shuffle(use.flatMap(u => u.lessons.filter(x => lessonDone(u, x) || !done.length).flatMap(x => x.w.map(w => me(w[0]))))).slice(0, 40).join(', ')}.\n\nPlay a scene with me about travel or family. Pick the scene and start it in ${l}. Rules: one or two short sentences at a time, always ending with something I can answer. Use mostly words I know, plus one or two new ones you explain in brackets. If I make a mistake, give the correct sentence in one line, then carry on. If I write in English, show me how to say it in ${l}. After ten turns, stop and tell me the three things most worth practising.`;
}
function talkTab() {
  const nx = next();
  frame('talk', `<h1>Talk</h1><p class="lead">You speak, they answer, and what you choose to say changes what happens. The first time you can read along. After that it’s by ear.</p><ul class="list">${units().map((u, i) => { const t = P().talks[u.id], r = u.lessons.every(l => lessonDone(u, l)); return `<li class="${nx?.talk && nx.u === u ? 'now' : ''}"><button class="row" data-t="${i}"><span class="dot ${t?.n > 1 ? 'y' : ''}">${t?.n > 1 ? '✓' : i + 1}</span><span class="t"><b>${esc(u.talk.name)}</b><small>${esc(u.talk.scene)}</small></span><span class="m">${t ? (t.n > 1 ? 'By ear' : 'Read along') : r ? 'Ready' : ''}</span></button></li>`; }).join('')}</ul>
  <h2>Talk freely with Claude</h2><p class="dim">For conversations nobody scripted. This opens Claude with a prompt that lists what you’ve learned so far. Switch to voice mode there to speak.</p><a class="btn main wide go" href="https://claude.ai/new?q=${encodeURIComponent(prompt())}" target="_blank" rel="noopener">Open in Claude</a><button class="btn wide" data-copy>Copy the prompt</button>`);
  on('[data-t]', d => talkTo(units()[d.t])); on('[data-copy]', async () => { try { await navigator.clipboard.writeText(prompt()); toast('Copied'); } catch { toast('Copying is blocked here'); } });
}

// ---------------- Listen ----------------
let player = null;
async function listenTab() {
  if (player) { player.pause(); player = null; }
  const m = (await manifest())[S.lang], heard = P().heard;
  frame('listen', `<h1>Listen</h1><p class="lead">Hands-free lessons: you hear the English, a gap to say it in ${NAME[S.lang]}, then the answer twice. Good for walks, the car and cooking.</p><div id="pl"></div><ul class="list">${units().map(u => { const t = m.tracks[u.id]; return t ? `<li><button class="row" data-a="${u.id}"><span class="dot ${heard[u.id] ? 'y' : ''}">${heard[u.id] ? '✓' : '♪'}</span><span class="t"><b>${esc(u.name)}</b><small>${esc(u.can)}</small></span><span class="m">${Math.round(t.s / 60)} min</span></button></li>` : ''; }).join('')}</ul>
  <h2>Prices, times and directions</h2><p class="dim">The things people say fast and you have to catch. Ten questions, about three minutes.</p><button class="btn main wide go" data-quick>Practise by ear</button>
  <h2>The sounds of ${NAME[S.lang]}</h2><p class="dim">Tap to hear each one. Then train your ear on words that sound nearly the same.</p><button class="btn main wide go" data-ear>Train my ear</button>
  <div class="snds">${soundsUnit().sounds.map((s, i) => `<button data-w="${i}"><span class="l" lang="${S.lang}">${esc(s[0])}</span><span><b lang="${S.lang}">${esc(s[2])}</b> <span class="dim">${esc(s[3])}</span><br><small class="dim">${esc(s[1])}</small></span></button>`).join('')}</div>`);
  const n = {}; on('[data-w]', d => play(soundsUnit().sounds[d.w][2], { v: n[d.w] = (n[d.w] ?? -1) + 1 })); on('[data-ear]', ear); on('[data-quick]', byEar);
  on('[data-a]', async d => {
    const u = units().find(x => x.id === d.a); $('#pl').innerHTML = '<p class="note">Loading the audio…</p>'; scrollTo({ top: 0, behavior: 'smooth' }); let src; try { src = await trackUrl(S.lang, u.id); } catch { $('#pl').innerHTML = '<p class="note">That lesson isn’t saved on your phone, and you’re offline.</p>'; return; }
    player?.pause(); $('#pl').innerHTML = `<div class="note"><p><b>${esc(u.name)}</b></p></div>`; player = new Audio(src); player.controls = true; player.setAttribute('aria-label', u.name); $('#pl .note').append(player); player.play().catch(() => {});
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: u.name, artist: `Milo ${NAME[S.lang]}`, artwork: [{ src: 'icons/512.png', sizes: '512x512', type: 'image/png' }] });
    const lang = S.lang; player.addEventListener('ended', () => { P(lang).heard[u.id] = (P(lang).heard[u.id] || 0) + 1; day(lang).audio++; day(lang).sec += Math.round(m.tracks[u.id].s); save(); toast('Lesson finished'); });
  });
}
async function byEar() {
  if (player) player.pause(); const r = await run(quick(), { exit: route, unit: 'nums' }); if (!r) return; did('ears'); ending('Well heard', `<p class="mid">${r.right} of ${r.asked} right.</p><p class="dim">Tap Faster after each answer to hear it closer to street speed.</p>`, [['Done', () => go('listen')], ['Again', byEar]]);
}
async function ear() {
  if (player) player.pause(); const ps = soundsUnit().pairs, st = shuffle([...ps, ...shuffle(ps).slice(0, 5)]).map(p => ({ k: 'pair', p, i: pick([0, 1]), v: pick([0, 1, 2]) }));
  const r = await run(st, { exit: route, unit: soundsUnit().id }); if (!r) return; P().sounds++; save(); ending('Ears trained', `<p class="mid">${r.right} of ${r.asked} right.</p><p class="dim">A few minutes most days works better than one long session.</p>`, [['Done', () => go('listen')], ['Again', ear]]);
}

// ---------------- Phrases ----------------
function find() {
  frame('today', `<h1>Find a phrase</h1><label class="dim" for="q">Search in English or ${NAME[S.lang]}</label><input class="search" id="q" type="search" autocomplete="off" placeholder="bill, toilet, how much"><div id="hits"></div>`);
  const draw = () => { const q = $('#q').value.trim(), h = phrases(q).slice(0, 60); $('#hits').innerHTML = h.length ? `<ul class="list">${h.map((x, i) => `<li><button class="ph" data-i="${i}"><span class="spk">${I.play}</span><span><b lang="${S.lang}">${esc(me(x.t))}</b><small class="dim">${esc(x.e)}</small></span></button></li>`).join('')}</ul>` : `<p class="note">Nothing in the course matches “${esc(q)}”. Try one simpler word.</p>`; $$('[data-i]', $('#hits')).forEach(b => b.addEventListener('click', () => play(me(h[+b.dataset.i].t)).then(r => r === 'offline' && toast('That sound isn’t saved, and you’re offline')))); };
  $('#q').addEventListener('input', draw); draw();
}

// ---------------- Progress ----------------
async function meTab() {
  const [d, n] = count(), c = Object.entries(P().cards), solid = c.filter(([, x]) => x.s >= 21).length, mins = Math.round(Object.values(P().days).reduce((a, x) => a + (x.sec || 0), 0) / 60), md_ = micMode();
  frame('me', `<h1>Progress</h1><p class="lead">${NAME[S.lang]}. Switch language on the Today screen.</p><div class="stats"><div><b>${d}</b><span>of ${n} lessons done</span></div><div><b>${solid}</b><span>of ${c.length} things in long-term memory</span></div><div><b>${mins}</b><span>minutes practised</span></div></div>
  <h2>A day’s practice</h2><div class="seg" role="group" aria-label="Minutes a day">${[10, 15, 20, 30].map(x => `<button data-min="${x}" aria-pressed="${S.set.min === x}">${x} min</button>`).join('')}</div><p class="dim small">This is for one language. Doing both? 15 minutes each fits in your 30. The end-of-day tick matters more than the exact minutes.</p>
  <h2>When you speak</h2><div class="seg" role="group" aria-label="Microphone">${[['check', 'Check my speech'], ['record', 'Record and compare'], ['off', 'No microphone']].map(([k, t]) => `<button data-mic="${k}" aria-pressed="${md_ === k}" ${(k === 'check' && !canCheck()) || (k === 'record' && !canRecord()) ? 'disabled' : ''}>${t}</button>`).join('')}</div><p class="dim small">Checking uses your phone’s own speech service, which may send the sound to Apple or Google. Recordings stay on your phone and are deleted straight away.</p>
  <h2>When you talk about yourself</h2><div class="seg" role="group" aria-label="Word forms">${[['m', 'Masculine forms'], ['f', 'Feminine forms']].map(([k, t]) => `<button data-self="${k}" aria-pressed="${S.self === k}">${t}</button>`).join('')}</div>
  <ul class="list"><li><label class="tog"><span>Play sounds automatically</span><input type="checkbox" data-set="auto" ${S.set.auto ? 'checked' : ''}></label></li><li><label class="tog"><span>Right and wrong chimes</span><input type="checkbox" data-set="sounds" ${S.set.sounds ? 'checked' : ''}></label></li></ul>
  <h2>Use it offline</h2><p class="dim" id="off">Checking what’s saved…</p><button class="btn wide go" data-save>Save all ${NAME[S.lang]} audio</button>
  <h2>Why it works this way</h2><div id="why"></div>
  <h2>Move to another phone</h2><p class="dim">Your progress lives only on this device. Copy it out now and then.</p><div class="go"><button class="btn wide" data-out>Copy my progress</button></div><details><summary class="dim">Restore from a copy</summary><textarea id="in" aria-label="Paste your copied progress"></textarea><button class="btn wide" data-in>Restore</button></details>
  <details style="margin-top:22px"><summary class="dim">Start again from zero</summary><p class="note">This deletes your progress in both languages.</p><button class="btn wide" data-zero>Delete my progress</button></details>
  <p class="dim small" style="margin-top:24px"><a href="LICENCES.txt">Licences and credits</a></p>`);
  on('[data-min]', x => { S.set.min = +x.min; save(); meTab(); }); on('[data-mic]', x => { clearFallBack(); S.set.mic = x.mic; save(); meTab(); }); on('[data-self]', x => { S.self = x.self; save(); meTab(); });
  $$('[data-set]').forEach(b => b.addEventListener('change', () => { S.set[b.dataset.set] = b.checked; save(); }));
  const off = async () => { const [a, b] = await savedCount(S.lang), e = $('#off'); if (e) e.textContent = a === b && b ? `All ${NAME[S.lang]} audio is saved on this device.` : `${a} of ${b} audio files are saved. Lessons you open are saved as you go.`; }; off();
  on('[data-save]', async (x, b) => { b.disabled = true; try { await saveAll(S.lang, true, (i, k) => { b.textContent = `Saving ${i} of ${k}`; }); b.textContent = 'Saved'; } catch { b.textContent = 'Couldn’t finish. Try again on wifi'; b.disabled = false; } off(); });
  on('[data-out]', async () => { try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Copied. Paste it into Notes'); } catch { toast('Copying is blocked here'); } });
  on('[data-in]', () => { try { replaceState(JSON.parse($('#in').value)); update(); toast('Restored'); go('today'); } catch { toast('That isn’t a copy from this app'); } }); on('[data-zero]', () => { reset(); hello(); });
  $('#why').innerHTML = WHY.map(([t, b, a]) => `<details class="unit"><summary class="row"><span class="t"><b>${t}</b></span></summary><p style="padding:0 16px 16px">${b} <span class="dim small">${a.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ')}</span></p></details>`).join('');
}
const WHY = [
  ['You review just before you forget', 'Spreading practice out beats cramming: a 2025 review of 22 classroom studies found a clear benefit. The timing here uses the open FSRS method, which predicted recall better than the older SM-2 method for nearly every learner tested.', [['Mawson and Kang 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12189222/'], ['FSRS benchmark', 'https://expertium.github.io/Benchmark.html']]],
  ['You get a short rule first', 'A review of 34 studies found that explaining how something works teaches grammar better than leaving you to guess it. So every lesson has one short rule, then uses it.', [['Goo and others 2015', 'https://www.degruyterbrill.com/document/doi/10.1075/sibil.48.18goo/html']]],
  ['You say it before you’re sure', 'A review of testing studies found that recalling an answer yourself helps memory more than picking it from a list. So lessons end with sentences you haven’t seen, said out loud.', [['Rowland 2014', 'https://pubmed.ncbi.nlm.nih.gov/25150680/']]],
  ['Forms are mixed up on purpose', 'In experiments with Spanish verbs, seeing the forms in order and then practising them shuffled worked better than one form at a time.', [['Pan and others 2019', 'https://sc-pan.github.io/pdf/PLPR_2019.pdf']]],
  ['Sentences keep changing', 'Repeating the same sentence teaches you that sentence. Here you learn a pattern and build new ones from it, so you can say things you’ve never been shown. This part is a design choice, borrowed from courses like Language Transfer.', [['Language Transfer', 'https://www.languagetransfer.org/about']]],
  ['You hear several voices', 'Training your ear on several voices helps you tell similar sounds apart, across 79 studies, and the gains last.', [['HVPT review', 'https://www.cambridge.org/core/product/6ABB8C1F32D88D53EA8D05A4565E76F6/core-reader']]],
  ['You have conversations with a goal', 'Practising dialogues with a computer improves speaking, with a medium effect overall.', [['Hou and Min', 'https://www.cambridge.org/core/product/31847710516602398819C5E594038E7B/core-reader']]],
  ['No hearts, leagues or streak threats', 'A study of Duolingo users found leagues and points pushed some of them to chase scores and learn less. Here a missed day costs nothing.', [['Gamification misuse study', 'https://arxiv.org/pdf/2203.16175.pdf']]],
];

// ---------------- First open ----------------
function hello() {
  theme(); document.body.classList.add('staged'); tabs.innerHTML = '';
  app.innerHTML = `<div class="hero" style="min-height:100dvh;display:flex;flex-direction:column"><div class="in" style="width:100%;flex:1"><h1>Milo</h1><p>Μιλώ is Greek for “I speak”. That’s the plan, in Greek and in Spanish.</p><p style="margin:26px 0 8px;font-weight:700">Start with</p><div class="sw">${['el', 'es'].map(l => `<button data-a="${l}" aria-pressed="${S.lang === l}" lang="${l}">${OWN[l]}</button>`).join('')}</div><p style="margin:22px 0 8px;font-weight:700">Some words change with who’s speaking. Teach me the</p><div class="sw">${[['m', 'masculine forms'], ['f', 'feminine forms']].map(([k, t]) => `<button data-f="${k}" aria-pressed="${S.self === k}">${t}</button>`).join('')}</div><p class="small" style="margin-top:8px">For example “tired”: κουρασμένος or κουρασμένη, cansado or cansada.</p><button class="btn wide go" data-ok style="margin-top:26px;background:#fff;color:#17213f" ${S.self ? '' : 'disabled'}>Let’s talk</button></div>${SCENE[S.lang]}</div>`; scrollTo(0, 0);
  on('[data-a]', d => { S.lang = d.a; save(); hello(); }); on('[data-f]', d => { S.self = d.f; save(); hello(); }); on('[data-ok]', () => go('today'));
}
function route() { if (!S.self) return hello(); if (player && location.hash !== '#listen') { player.pause(); player = null; } ({ today, course, talk: talkTab, listen: listenTab, me: meTab, phrases: find }[location.hash.slice(1)] || today)(); }

(async () => {
  theme();
  try { await restore(); await loadCourse(); } catch { app.innerHTML = '<p class="boot">Milo couldn’t load. Check your connection and open it again.</p>'; return; }
  setPool(() => { const u = next()?.u || units()[0]; return u.lessons.flatMap(l => l.b.map(b => b[0])); });
  addEventListener('hashchange', route); route();
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {});
  // Once the app is idle, save the speech for both languages so lessons work offline.
  setTimeout(() => { if (navigator.onLine && !navigator.connection?.saveData) saveAll(S.lang, false).then(() => saveAll(S.lang === 'el' ? 'es' : 'el', false)).then(dropOld).catch(() => {}); }, 6000);
})();
