"""Turns content/*.txt into the app's course data and the list of clips to record."""
import re, sys, json, itertools, random, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def forms(s):
    """'cansad<o/a>' -> ['cansado', 'cansada']"""
    if '<' not in s: return [s]
    return [re.sub(r'<([^/>]*)/([^>]*)>', lambda m: m.group(i + 1), s) for i in (0, 1)]
def pair(s):
    a, b = s.split(' = ', 1); return a.strip(), b.strip()
def cap(s):
    i = next((i for i, c in enumerate(s) if c.isalpha()), None)
    return s if i is None else s[:i] + s[i].upper() + s[i + 1:]
def fill(t, d):
    for k, v in d.items(): t = t.replace('{%s}' % k, v)
    return t
def parse(lang):
    units, les, talk, pat = [], None, None, None
    for n, line in enumerate(open(f'{ROOT}/content/{lang}.txt', encoding='utf8'), 1):
        line = line.rstrip('\n')
        if not line.strip(): continue
        try:
            if line.startswith('# '):
                i, name, can = [x.strip() for x in line[2:].split(' | ')]
                units.append(dict(id=i, name=name, can=can, lessons=[], sounds=[], pairs=[])); les = talk = None; continue
            if line.startswith('## '):
                name, goal = [x.strip() for x in line[3:].split(' | ')]
                les = dict(id='abc'[len(units[-1]['lessons'])], name=name, goal=goal, w=[], g=[], b=[], p=[], q=[]); units[-1]['lessons'].append(les); continue
            k, v = line.split(':', 1); k = k.strip(); v = v.strip()
            if line[0] == ' ':
                pat['x'][k] = [[a.strip(), b.strip()] for a, b in re.findall(r'\s*(.+?)=([^;]+)(?:;\s*|$)', v)]; continue
            if k == 's': a, b = v.split(' :: '); h, e = pair(b); l, d = a.split(' = ', 1); units[-1]['sounds'].append([l, d, h, e])
            elif k == 'm': units[-1]['pairs'].append([[z.strip() for z in y.split('=')] for y in v.split(' / ')])
            elif k == 'w': v, _, note = v.partition(' // '); a, b = pair(v); les['w'].append([a, b, note.strip()])
            elif k == 'r': a, b = v.split(' :: '); les['r'] = [a, b]
            elif k == 'g':
                a, b = pair(v); m = re.search(r'\[([^\]]+)\]', a); o = m.group(1).split('|'); les['g'].append([a[:m.start()], o, a[m.end():], b])
            elif k == 'b': les['b'].append(list(pair(v)))
            elif k == 'p': a, b = pair(v); pat = dict(t=a, e=b, x={}); les['p'].append(pat)
            elif k == 'q': a, b = v.split(' >> '); les['q'].append([*pair(a), *pair(b)])
            elif k == 'c': les['c'] = v
            elif k == 'T': a, b, c = v.split(' | '); talk = units[-1]['talk'] = dict(name=a, scene=b, voice=c.strip(), lines=[])
            elif k == '<': talk['lines'].append(['<', *pair(v)])
            elif k == '>': v, h = v.split(' | '); talk['lines'].append(['>', *pair(v), h.strip()])
            else: raise ValueError(k)
        except Exception as ex: raise SystemExit(f'{lang}.txt:{n}: {ex!r}: {line}')
    # Every combination of a pattern, capped so audio stays small. Fixed seed keeps the choice stable.
    for u in units:
        for l in u['lessons']:
            for p in l['p']:
                combos = list(itertools.product(*p['x'].values())); random.Random(p['t']).shuffle(combos); combos = combos[:14]; ks = list(p['x'])
                p['s'] = [[cap(fill(p['t'], {k: c[i][0] for i, k in enumerate(ks)})), cap(fill(p['e'], {k: c[i][1] for i, k in enumerate(ks)}))] for c in combos]
                p['w'] = [[a, b] for k in ks for a, b in p['x'][k]]; del p['x']
                for a, b in p['s']: assert '{' not in a + b, (a, b)
    return units
def clips(units):
    """[(unit, text, voices, role)]; role: w word, s sentence, m minimal pair, tf/tm partner line."""
    out = {}
    def add(u, t, n, role):
        fs = forms(t)
        for j, f in enumerate(fs):
            if role == 's' and (len(fs) > 1 or 'ncantada' in f): role_ = 'sf' if j or 'ncantada' in f else 'sm'
            else: role_ = role
            if f not in out: out[f] = [u, f, n, role_]
            else: out[f][2] = max(out[f][2], n)
    for u in units:
        i = u['id']
        if 'talk' in u:   # partner lines first, so they keep the character's voice
            for x in u['talk']['lines']: add(i, x[1], 1, 't' + u['talk']['voice'] if x[0] == '<' else 's')
        for s in u['sounds']: add(i, s[2], 2, 'w')
        for p in u['pairs']:
            for x in p: add(i, x[0], 3, 'm')
        for l in u['lessons']:
            for x in l['w']: add(i, x[0], 2, 'w')
            for g in l['g']: add(i, g[0] + g[1][0] + g[2], 1, 's')
            for b in l['b']: add(i, b[0], 1, 's')
            for p in l['p']:
                for s in p['s']: add(i, s[0], 1, 's')
            for q in l['q']: add(i, q[0], 1, 's'); add(i, q[2], 1, 's')
    return list(out.values())
if __name__ == '__main__':
    for l in ('el', 'es'):
        u = parse(l); c = clips(u)
        print(l, len(u), 'units', sum(len(x['lessons']) for x in u), 'lessons', sum(len(y['w']) for x in u for y in x['lessons']), 'words', len(c), 'texts', sum(x[2] for x in c), 'clips')
        for x in u:
            for y in x['lessons']: assert y['g'] and y['b'] and y['p'] and y['q'] and 'r' in y, y['name']
        random.seed(3)
        for x in random.sample([s for x in u for y in x['lessons'] for p in y['p'] for s in p['s']], 45): print('  ', x[0], '=', x[1])
