// The course content, and how it becomes lessons, reviews and tests.
import { S, P, due, save, schedule, setTaught } from './store.js';
import { shuffle, pick } from './util.js';
const C = {};
export async function loadCourse() { for (const l of ['el', 'es']) C[l] = await (await fetch(`data/${l}.json`)).json(); for (const l of ['el', 'es']) index(l); setTaught((l, k) => !!X[l].cards[k]); update(); }
export const units = (l = S.lang) => C[l].filter(u => u.lessons.length), soundsUnit = (l = S.lang) => C[l][0];
export const NAME = { el: 'Greek', es: 'Spanish' }, OWN = { el: 'Ελληνικά', es: 'Español' };
export const me = t => t.replace(/<([^/>]*)\/([^>]*)>/g, S.self === 'f' ? '$2' : '$1');
export const lid = (u, l) => u.id + '.' + l.id;
const X = {};
function index(l) {
  const x = X[l] = { cards: {}, sents: [], proper: new Set() };
  for (const u of C[l]) for (const s of u.lessons) {
    const at = lid(u, s);
    s.w.forEach(w => { x.cards['w|' + w[0]] = { kind: 'w', at, u, l: s, w }; });
    s.p.forEach(p => { x.cards['p|' + p.t] = { kind: 'p', at, u, l: s, p }; });
    s.q.forEach(q => { x.cards['q|' + q[0]] = { kind: 'q', at, u, l: s, q }; });
    for (const b of s.b) x.sents.push({ t: b[0], e: b[1], at });
    for (const g of s.g) x.sents.push({ t: g[0] + g[1][0] + g[2], e: g[3], at });
    for (const q of s.q) x.sents.push({ t: q[2], e: q[3], at });
    for (const p of s.p) for (const b of p.s) x.sents.push({ t: b[0], e: b[1], at, made: true });
  }
  // Your own lines in a conversation come back later, with the line they answer.
  for (const u of C[l]) if (u.talk) u.talk.lines.forEach((y, i, all) => { if (y.w === '>') for (const o of y.o) x.cards['s|' + o[0]] ||= { kind: 's', at: u.id, u, o, prev: before(all, i) }; });
  // A word with a capital in the middle of a sentence is a name, so its tile keeps the capital.
  for (const s of x.sents) s.t.split(/\s+/).slice(1).forEach((w, i, a) => { const c = clean(w), before = s.t.split(/\s+/)[i]; if (/^\p{Lu}/u.test(c) && !/[.!?;…]$/.test(before) && !/^[¿¡]/.test(w)) x.proper.add(c); });
}
function before(lines, i) {
  const c = lines[i].c; for (let j = i - 1; j >= 0; j--) { const y = lines[j]; if (y.w !== '<' || (y.c && c && y.c !== c)) continue; return y.o[y.o.length > 1 && c ? 'ab'.indexOf(c) : 0]; } return null;
}
// Brings saved progress up to date when the course text changes: renamed cards keep their history, and new words in finished lessons get a card.
const RENAMED = {
  el: { 'p|Αν {a}, θα {b}.': 'p|Αν {a}, θα μείνω σπίτι.' },
  es: { 'p|Hola {a}, ¿cómo estás?': 'p|Hola, {a}, ¿cómo estás?', 'q|¿Dónde lo perdiste?': 'q|¿Dónde lo has perdido?', 'q|¡Perdí el avión!': 'q|¡He perdido el avión!', 'q|¿Qué tal fue tu día?': 'q|¿Qué tal el día?' },
};
export function update() {
  let n = 0; for (const l of ['el', 'es']) {
    const c = P(l).cards; for (const [a, b] of Object.entries(RENAMED[l])) if (c[a]) { c[b] ||= c[a]; delete c[a]; n++; }
    for (const [k, x] of Object.entries(X[l].cards)) if ((x.kind === 'w' || x.kind === 'p') && P(l).lessons[x.at] && !c[k]) { c[k] = schedule(null, 2); n++; }
  }
  if (n) save();
}
export const clean = w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
export const tiles = t => { const pr = X[S.lang].proper; return t.split(/\s+/).map(clean).filter(Boolean).map(w => (pr.has(w) ? w : w[0].toLowerCase() + w.slice(1))); };
export const card = k => X[S.lang].cards[k];
export const lessonDone = (u, l, g = S.lang) => !!P(g).lessons[lid(u, l)];
export function next(l = S.lang) { for (const u of units(l)) { for (const s of u.lessons) if (!lessonDone(u, s, l)) return { u, l: s }; if (!P(l).talks[u.id]) return { u, talk: true }; } return null; }
export const count = (l = S.lang) => { let n = 0, d = 0; for (const u of units(l)) for (const s of u.lessons) { n++; if (lessonDone(u, s, l)) d++; } return [d, n]; };
// Prefers sentences not met lately, so practice means building and not reciting.
const newest = a => { const seen = P().seen, r = a.map(s => [seen.indexOf(s.t), Math.random(), s]).sort((x, y) => x[0] - y[0] || x[1] - y[1]); return r[0]?.[2]; };
const S2 = x => ({ t: x[0], e: x[1] });
// Whole words only, accents included: "ver" is not in "divertida", and πότε is not ποτέ. "guapo, guapa" matches either one.
const parts = t => me(t).toLowerCase().split(/\s+/).map(clean).filter(Boolean);
const has = (sent, word) => { const s = ' ' + parts(sent).join(' ') + ' '; return me(word).split(',').some(w => { const p = parts(w); return p.length > 0 && s.includes(' ' + p.join(' ') + ' '); }); };
// Wrong options that are about as long as the right one.
export function decoys(answer, pool, n) { const seen = new Set([answer.toLowerCase()]), out = []; for (const p of shuffle(pool).sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length) + (Math.random() - .5) * 8)) { if (seen.has(p.toLowerCase())) continue; seen.add(p.toLowerCase()); out.push(p); if (out.length === n) break; } return out; }

// Slot words for a pattern that no earlier lesson has used, so nothing has to be guessed.
function fresh(u, l, p) {
  if (p.e === '{a}.') return []; const seen = new Set(), add = t => parts(t).forEach(w => seen.add(w));
  for (const x of units()) for (const y of x.lessons) { if (y === l) { l.w.forEach(w => add(w[0])); return p.w.filter(w => parts(w[0]).some(t => !seen.has(t))); } y.w.forEach(w => add(w[0])); y.b.forEach(b => add(b[0])); y.q.forEach(q => { add(q[0]); add(q[2]); }); y.p.forEach(q => q.s.forEach(b => add(b[0]))); }
  return [];
}
// Things from finished lessons that have gone longest without practice: one pattern and three words, in sentences where there are any.
function older(at, skip) {
  const C2 = P().cards, x = X[S.lang], old = (kind, n) => shuffle(Object.entries(x.cards).filter(([k, c]) => c.kind === kind && c.at !== at && P().lessons[c.at] && C2[k] && !skip.has(k)).sort((a, b) => C2[a[0]].last - C2[b[0]].last).slice(0, n + 3)).slice(0, n), out = [];
  for (const [k, c] of old('p', 1)) out.push({ k: 'say', ...newest(c.p.s.map(S2)), card: k, tag: 'From earlier' });
  for (const [k, c] of old('w', 3)) { const s = newest(x.sents.filter(s => P().lessons[s.at] && has(s.t, c.w[0]))) || (c.w[1][0] !== '(' && { t: c.w[0], e: c.w[1] }); if (s) out.push({ k: 'say', t: s.t, e: s.e, card: k, focus: c.w, tag: 'From earlier' }); }
  return shuffle(out);
}
export function lessonSteps(u, l) {
  const st = [], used = new Set(), key = p => 'p|' + p.t, warm = due().slice(0, 3), at = lid(u, l), old = older(at, new Set(warm));
  st.push(...warm.map(k => reviewStep(k)).filter(Boolean).map(x => ({ ...x, tag: 'Warm-up' })));
  st.push({ k: 'intro', u, l });
  // Every second new word, one from a few steps back has to be said from memory.
  l.w.forEach((w, i) => { st.push({ k: 'meet', w }); if (i % 2) { const b = l.w[i - 1 - (i > 2 ? pick([0, 1, 2]) : 0)], q = { t: b[0], e: b[1], card: 'w|' + b[0] }; st.push(b[1][0] === '(' ? { k: 'hear', ...q, pool: l.w.map(x => x[1]), v: 1 } : { k: 'say', ...q }); } });
  if (l.r) st.push({ k: 'rule', r: l.r });
  shuffle(l.g).slice(0, 2).forEach(g => st.push({ k: 'gap', g }));
  const all = [...l.b.map(S2), ...l.p.flatMap(p => p.s.map(S2))], pool = all.map(s => s.e), near = [...l.g.flatMap(g => g[1]), ...l.b.map(b => b[0])], take = (p, tag) => { const s = newest(p.s.map(S2).filter(x => !used.has(x.t))); if (!s) return null; used.add(s.t); return { ...s, card: key(p), tag, near }; };
  const b = shuffle(l.b.map(S2));
  st.push({ k: 'hear', ...b[0], pool }, { k: 'build', ...b[1], near });
  l.p.forEach((p, i) => { const w = fresh(u, l, p); if (w.length) st.push({ k: 'parts', w }); const s = take(p, 'New sentence'); if (s) st.push({ k: i % 2 ? 'dict' : 'build', ...s }); });
  l.q.slice(0, -1).forEach(q => st.push({ k: 'answer', q, card: 'q|' + q[0] }));
  if (IN[at]) for (let i = 0; i < IN[at][1]; i++) st.push(numStep(IN[at][0]));
  [b[0], ...b.slice(2)].forEach(s => st.push({ k: 'say', ...s }));
  // The end is all speaking: sentences never shown before, mixed with older ones.
  for (let i = 0; i < 3; i++) { const s = take(l.p[i % l.p.length], 'New sentence'); if (s) st.push({ k: 'say', ...s }); st.push(...old.slice(i, i === 2 ? 4 : i + 1)); }
  l.q.slice(-1).forEach(q => st.push({ k: 'answer', q, card: 'q|' + q[0] }));
  if (l.c) st.push({ k: 'cyprus', c: l.c });
  return st;
}
export function reviewStep(k) {
  const c = card(k); if (!c) return null; const st = P().cards[k], strong = st && st.s > 4, done = X[S.lang].sents.filter(s => P().lessons[s.at] || s.at === c.at), pool = done.map(s => s.e);
  if (c.kind === 's') return c.prev ? { k: 'answer', q: [c.prev[0], c.prev[1], c.o[0], c.o[1]], hint: c.o[2], card: k } : { k: 'say', t: c.o[0], e: c.o[1], card: k };
  if (c.kind === 'q') return { k: strong || Math.random() < .6 ? 'answer' : 'reply', q: c.q, pool: units().flatMap(x => x.lessons.flatMap(y => y.q.map(z => z[2]))), card: k };
  if (c.kind === 'p') { const s = newest(c.p.s.map(S2)); return { k: pick(strong ? ['say', 'say', 'dict'] : ['say', 'build', 'hear']), ...s, pool: [...pool, ...c.p.s.map(x => x[1])], card: k }; }
  const inside = done.filter(s => has(s.t, c.w[0])), s = inside.length && Math.random() < (strong ? .85 : .6) ? newest(inside) : null;
  if (s) return { k: pick(['say', 'say', 'hear', 'build']), t: s.t, e: s.e, pool, card: k, focus: c.w };
  return { k: c.w[1][0] === '(' ? 'hear' : strong ? 'say' : pick(['say', 'hear']), t: c.w[0], e: c.w[1], pool: c.l.w.map(x => x[1]), card: k, v: pick([0, 1]) };
}
// ---- By-ear practice with prices, times and directions ----
const NUMS = () => C[S.lang].find(u => u.id === 'nums').nums, IN = { 'u3.b': ['route', 3], 'u8.a': ['price', 4], 'u8.b': ['price', 2], 'u8.c': ['time', 4], 'u13.b': ['time', 3] };
const numStep = kind => { const i = newest(shuffle(NUMS()[kind]).slice(0, 12).map(x => ({ t: x[0], e: x[1], a: x[2] }))); return { k: 'num', kind, ...i }; };
export function quick(n = 10) {
  const open = ['route', 'price', 'time'].filter(k => P().lessons[{ route: 'u3.b', price: 'u8.a', time: 'u8.c' }[k]]), use = open.length ? open : ['route', 'price', 'time'];
  return Array.from({ length: n }, (_, i) => { const s = numStep(use[i % use.length]); return i % 5 === 4 ? { k: 'say', t: s.t, e: s.e } : s; });
}
export const REVIEW = { 10: 10, 15: 14, 20: 18, 30: 26 };
export const reviewSteps = n => { const st = shuffle(due().slice(0, n)).map(reviewStep).filter(Boolean); return st.length && P().lessons['u8.a'] ? [...st, ...quick(2)] : st; };
// Ten mixed questions across a unit, four of them spoken, for skipping what is already known.
export function testSteps(u) {
  const st = []; for (const l of u.lessons) { const ps = l.p.flatMap(p => p.s.map(S2)), pool = [...l.b.map(x => x[1]), ...ps.map(s => s.e)]; st.push({ k: 'gap', g: pick(l.g) }, { k: 'build', ...pick(ps) }, { k: pick(['hear', 'dict']), ...pick(l.b.map(S2)), pool }); }
  const say = shuffle(u.lessons.flatMap(l => l.p)).slice(0, 4).map(p => ({ k: 'say', ...pick(p.s.map(S2)) }));
  return [...shuffle(st).slice(0, 10 - say.length), ...say].map(x => ({ ...x, test: true }));
}
// Every phrase, for looking one up on the spot.
export function phrases(q) {
  const seen = new Set(), out = [], n = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''), words = n(q).split(/\s+/).filter(Boolean);
  for (const u of units()) for (const l of u.lessons) for (const [t, e] of [...l.w, ...l.b, ...l.q.flatMap(x => [[x[0], x[1]], [x[2], x[3]]]), ...l.p.flatMap(p => p.s)]) { if (seen.has(t)) continue; seen.add(t); const h = n(me(t) + ' ' + e); if (words.every(w => h.includes(w))) out.push({ t, e, u }); }
  return q ? out.sort((a, b) => a.t.length - b.t.length) : out.filter(x => x.t.includes(' '));
}
