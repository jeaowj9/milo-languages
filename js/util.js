export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2800); }

// Plain letters for comparing answers. Greek is compared by sound, because one sound has many spellings.
export function norm(t, lang) {
  t = t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '');
  if (lang === 'el') { for (const [a, b] of [['ει', 'ι'], ['οι', 'ι'], ['υι', 'ι'], ['αι', 'ε'], ['ου', 'U'], ['αυ', 'αβ'], ['ευ', 'εβ'], ['η', 'ι'], ['υ', 'ι'], ['ω', 'ο'], ['ς', 'σ'], ['γγ', 'γκ']]) t = t.replaceAll(a, b); return t.replace(/(.)\1/g, '$1'); }
  return t.replaceAll('v', 'b').replaceAll('h', '').replaceAll('ll', 'y');
}
// 0 to 1: how close what was heard is to what was meant (edit distance).
// Speech services often write numbers as digits, so spell them out again (0 to 100).
const N = {
  es: 'cero uno|una dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno|veintiuna veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' '),
  el: 'μηδέν ένα|ένας|μία δύο τρία|τρεις τέσσερα|τέσσερις πέντε έξι επτά οκτώ εννιά|εννέα δέκα έντεκα δώδεκα δεκατρία|δεκατρείς δεκατέσσερα|δεκατέσσερις δεκαπέντε δεκαέξι δεκαεπτά δεκαοκτώ δεκαεννιά|δεκαεννέα'.split(' '),
  esT: '_ _ _ treinta cuarenta cincuenta sesenta setenta ochenta noventa cien'.split(' '),
  elT: '_ _ είκοσι τριάντα σαράντα πενήντα εξήντα εβδομήντα ογδόντα ενενήντα εκατό'.split(' '),
};
function words(n, lang) {
  const u = N[lang]; if (n < u.length) return u[n].split('|');
  const t = N[lang + 'T'][Math.floor(n / 10)], r = n % 10; if (!t || n > 100) return [String(n)];
  return r ? u[r].split('|').map(x => t + (lang === 'es' ? ' y ' : ' ') + x) : [t];
}
function spellings(h, lang) {
  h = h.replace(/(\d+)\s*€|€\s*(\d+)/g, (_, a, b) => (a || b) + (lang === 'el' ? ' ευρώ' : ' euros'))
    .replace(/(\d+):(15|30)/g, (_, a, m) => a + (lang === 'el' ? (m === '30' ? ' και μισή' : ' και τέταρτο') : (m === '30' ? ' y media' : ' y cuarto')));
  let out = [''];
  for (const p of h.split(/(\d+)/)) out = (/^\d+$/.test(p) ? words(+p, lang) : [p]).flatMap(w => out.map(o => o + w)).slice(0, 16);
  return out;
}
const NOT = { el: /(?<!\p{L})(δεν|δε|μην|μη)(?!\p{L})/giu, es: /(?<!\p{L})no(?!\p{L})/giu };
export function close(a, b, lang) {
  const nots = s => (s.match(NOT[lang]) || []).length, best = Math.max(...spellings(b, lang).map(x => score(a, x, lang)));
  return nots(a) === nots(b) ? best : Math.min(best, .8);   // a missing or extra "not" is never "Understood you"
}
function score(a, b, lang) {
  a = norm(a, lang); b = norm(b, lang); if (!a || !b) return 0;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return 1 - p[b.length] / Math.max(a.length, b.length);
}
// Rough English spelling of how Greek sounds. The accent shows the stressed part.
const HARD = 'θκξπσςτφχψ';
export function soundsLike(s) {
  const word = w => {
    let o = '', i = 0; w = w.toLowerCase();
    const plain = c => c.normalize('NFD').replace(/[\u0301]/g, '').normalize('NFC'), stressed = c => /\u0301/.test(c.normalize('NFD'));
    const isI = k => { const a = w[k], b = w[k + 1]; if (!a) return false; if ('ιηυ'.includes(plain(a))) return true; return 'εο'.includes(a) && b && 'ιυ'.includes(plain(b)) && !(a === 'ο' && plain(b) === 'υ') && !(a === 'ε' && plain(b) === 'υ'); };
    const isE = k => { const a = w[k], b = w[k + 1]; return !!a && (plain(a) === 'ε' || (a === 'α' && b && plain(b) === 'ι')); };
    const vowel = c => c && 'αεηιουω'.includes(plain(c));
    while (i < w.length) {
      const c = w[i], d = w[i + 1], p = plain(c), q = d ? plain(d) : '';
      const st = d && stressed(d), two = (a, b) => (st ? b : a);
      if (c === 'ο' && q === 'υ') { o += two('oo', 'óo'); i += 2; continue; }
      if (c === 'α' && q === 'ι') { o += two('e', 'é'); i += 2; continue; }
      if ((c === 'ε' || c === 'ο' || c === 'υ') && q === 'ι' && d !== 'ϊ') { const v = w[i + 2]; if (!st && vowel(v) && o) { o += /y$/.test(o) ? '' : 'y'; } else o += two('i', 'í'); i += 2; continue; }
      if ((c === 'α' || c === 'ε') && q === 'υ' && d !== 'ϋ') { const n = w[i + 2]; o += (c === 'α' ? two('a', 'á') : two('e', 'é')) + (n && n !== 'φ' && n !== 'β' && (!HARD.includes(n)) ? 'v' : n === 'φ' || n === 'β' ? '' : 'f'); i += 2; continue; }
      if (c === 'μ' && d === 'π') { o += 'b'; i += 2; continue; }
      if (c === 'ν' && d === 'τ') { o += i ? 'nd' : 'd'; i += 2; continue; }
      if (c === 'γ' && d === 'γ' && w[i + 2] === 'ν') { o += 'gh'; i += 2; continue; }
      if (c === 'γ' && (d === 'κ' || d === 'γ')) { o += i ? 'ng' : 'g'; i += 2; continue; }
      if (c === 'τ' && d === 'ζ') { o += 'dz'; i += 2; continue; }
      if (c === 'γ') { if (isI(i + 1) || isE(i + 1)) { o += 'y'; const k = i + 1, len = 'εο'.includes(w[k]) && isI(k) ? 2 : 1; if (isI(k) && !stressed(w[k + len - 1]) && vowel(w[k + len])) { i = k + len; continue; } } else o += 'gh'; i++; continue; }
      if (p === 'ι' && !stressed(c) && vowel(d) && o && c !== 'ϊ') { o += 'y'; i++; continue; }
      const one = { α: 'a', ά: 'á', β: 'v', δ: 'dh', ε: 'e', έ: 'é', ζ: 'z', η: 'i', ή: 'í', θ: 'th', ι: 'i', ί: 'í', ϊ: 'i', ΐ: 'í', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'ks', ο: 'o', ό: 'ó', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'i', ύ: 'í', ϋ: 'i', φ: 'f', χ: 'h', ψ: 'ps', ω: 'o', ώ: 'ó' }[c];
      if (d === c && !'αεηιουω'.includes(p)) { i++; continue; }
      o += one ?? c; i++;
    }
    return o;
  };
  return s.replace(/[\p{L}\p{M}]+/gu, word).replaceAll(';', '?');
}
