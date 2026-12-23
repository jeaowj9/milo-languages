// The course content, and how it becomes lessons, reviews and tests.
import { S, P, due } from './store.js';
import { shuffle, pick, norm } from './util.js';
const C = {};
export async function loadCourse() { for (const l of ['el', 'es']) C[l] = await (await fetch(`data/${l}.json`)).json(); for (const l of ['el', 'es']) index(l); }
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
    for (const p of s.p) for (const b of p.s) x.sents.push({ t: b[0], e: b[1], at, made: true });
  }
  // A word with a capital in the middle of a sentence is a name, so its tile keeps the capital.
  for (const s of x.sents) s.t.split(/\s+/).slice(1).forEach((w, i, a) => { const c = clean(w), before = s.t.split(/\s+/)[i]; if (/^\p{Lu}/u.test(c) && !/[.!?;…]$/.test(before) && !/^[¿¡]/.test(w)) x.proper.add(c); });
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
const has = (sent, word) => { const w = norm(me(word), S.lang); return w.length > 2 && norm(me(sent), S.lang).includes(w); };
// Wrong options that are about as long as the right one.
export function decoys(answer, pool, n) { const seen = new Set([answer.toLowerCase()]), out = []; for (const p of shuffle(pool).sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length) + (Math.random() - .5) * 8)) { if (seen.has(p.toLowerCase())) continue; seen.add(p.toLowerCase()); out.push(p); if (out.length === n) break; } return out; }

export function lessonSteps(u, l) {
  const st = [], used = new Set(), key = p => 'p|' + p.t, warm = due().slice(0, 3);
  if (warm.length) st.push(...warm.map(k => reviewStep(k)).filter(Boolean).map(x => ({ ...x, tag: 'Warm-up' })));
  st.push({ k: 'intro', u, l });
  l.w.forEach((w, i) => { st.push({ k: 'meet', w }); if (i % 2) { const back = l.w[i - 1 - (i > 2 ? pick([0, 1, 2]) : 0)]; st.push({ k: 'hear', t: back[0], e: back[1], pool: l.w.map(x => x[1]), card: 'w|' + back[0], v: 1 }); } });
  if (l.r) st.push({ k: 'rule', r: l.r });
  shuffle(l.g).slice(0, 3).forEach(g => st.push({ k: 'gap', g }));
  const all = [...l.b.map(S2), ...l.p.flatMap(p => p.s.map(S2))], pool = all.map(s => s.e), take = (p, tag) => { const s = newest(p.s.map(S2).filter(x => !used.has(x.t))); if (!s) return null; used.add(s.t); return { ...s, card: key(p), tag }; };
  const b = shuffle(l.b.map(S2));
  st.push({ k: 'hear', ...b[0], pool });
  st.push({ k: 'build', ...b[1] });
  l.p.forEach((p, i) => { const s = take(p, 'New sentence'); if (s) st.push({ k: i % 2 ? 'dict' : 'build', ...s }); });
  l.q.slice(0, 1).forEach(q => st.push({ k: 'reply', q, pool: units().flatMap(x => x.lessons.flatMap(y => y.q.map(z => z[2]))), card: 'q|' + q[0] }));
  const sayW = shuffle(l.w.filter(w => w[1][0] !== '(')).slice(0, 2); sayW.forEach(w => st.push({ k: 'say', t: w[0], e: w[1], card: 'w|' + w[0] }));
  b.slice(-2).forEach(s => st.push({ k: 'say', ...s }));
  l.p.forEach(p => { const s = take(p, 'New sentence'); if (s) st.push({ k: 'say', ...s }); });
  l.q.slice(-1).forEach(q => st.push({ k: 'answer', q, card: 'q|' + q[0] }));
  if (l.c) st.push({ k: 'cyprus', c: l.c });
  return st;
}
export function reviewStep(k) {
  const c = card(k); if (!c) return null; const st = P().cards[k], strong = st && st.s > 4, done = X[S.lang].sents.filter(s => P().lessons[s.at] || s.at === c.at), pool = done.map(s => s.e);
  if (c.kind === 'q') return { k: strong || Math.random() < .6 ? 'answer' : 'reply', q: c.q, pool: units().flatMap(x => x.lessons.flatMap(y => y.q.map(z => z[2]))), card: k };
  if (c.kind === 'p') { const s = newest(c.p.s.map(S2)); return { k: pick(strong ? ['say', 'say', 'dict'] : ['say', 'build', 'hear']), ...s, pool: [...pool, ...c.p.s.map(x => x[1])], card: k }; }
  const inside = done.filter(s => has(s.t, c.w[0])), s = inside.length && Math.random() < (strong ? .85 : .6) ? newest(inside) : null;
  if (s) return { k: pick(['say', 'say', 'hear', 'build']), t: s.t, e: s.e, pool, card: k, focus: c.w };
  return { k: c.w[1][0] === '(' ? 'hear' : strong ? 'say' : pick(['say', 'hear']), t: c.w[0], e: c.w[1], pool: c.l.w.map(x => x[1]), card: k, v: pick([0, 1]) };
}
export const REVIEW = { 10: 10, 15: 14, 20: 18, 30: 26 };
export const reviewSteps = n => shuffle(due().slice(0, n)).map(reviewStep).filter(Boolean);
// Eight mixed questions across a unit, for skipping what is already known.
export function testSteps(u) {
  const st = []; for (const l of u.lessons) { const ps = l.p.flatMap(p => p.s.map(S2)), pool = [...l.b.map(x => x[1]), ...ps.map(s => s.e)]; st.push({ k: 'gap', g: pick(l.g) }, { k: 'build', ...pick(ps) }, { k: pick(['hear', 'dict']), ...pick(l.b.map(S2)), pool }); }
  return shuffle(st).slice(0, 8).map(x => ({ ...x, test: true }));
}
// Every phrase, for looking one up on the spot.
export function phrases(q) {
  const seen = new Set(), out = [], n = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''), words = n(q).split(/\s+/).filter(Boolean);
  for (const u of units()) for (const l of u.lessons) for (const [t, e] of [...l.w, ...l.b, ...l.q.flatMap(x => [[x[0], x[1]], [x[2], x[3]]]), ...l.p.flatMap(p => p.s)]) { if (seen.has(t)) continue; seen.add(t); const h = n(me(t) + ' ' + e); if (words.every(w => h.includes(w))) out.push({ t, e, u }); }
  return q ? out.sort((a, b) => a.t.length - b.t.length) : out.filter(x => x.t.includes(' '));
}
