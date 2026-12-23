"""Builds the site from content/, app/ and recorded clips: pack.py <output folder>"""
import sys, os, json, hashlib, re, subprocess, shutil, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from parse import parse, clips, forms, ROOT
os.environ.setdefault('X', '')
OUT = sys.argv[1]; W = ROOT + '/work/'; MP = ROOT + '/mp3/'; SR = 24000; os.makedirs(MP, exist_ok=True)
key = lambda lang, slot, t: hashlib.sha1(f'{lang}|{slot}|{t}'.encode()).hexdigest()[:16]
h8 = lambda b: hashlib.sha1(b).hexdigest()[:10]
def enc(k):
    f = MP + k + '.mp3'
    if not os.path.exists(f) or os.path.getmtime(f) < os.path.getmtime(W + k + '.wav'): subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', W + k + '.wav', '-ac', '1', '-ar', '24000', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', f], check=True)
    return open(f, 'rb').read()
def slots(t, n, role):
    x = int(hashlib.sha1(t.encode()).hexdigest(), 16)
    s = ['f', 'm'] if role in 'wm' else [role[1]] if len(role) == 2 else ['fm'[x % 2]]
    return s + (['x'] if n == 3 else [])
for f in glob.glob(OUT + '/*'):
    if os.path.basename(f) not in ('.git',): shutil.rmtree(f) if os.path.isdir(f) else os.remove(f)
shutil.copytree(ROOT + '/app', OUT, dirs_exist_ok=True); os.makedirs(OUT + '/audio', exist_ok=True); os.makedirs(OUT + '/data', exist_ok=True)
man, missing = {}, []
for lang in ('el', 'es'):
    us = parse(lang); m = man[lang] = dict(packs={}, clips={}, tracks={}); cl = clips(us)
    all_k = [(u, t, [key(lang, s, t) for s in slots(t, n, r)]) for u, t, n, r in cl]
    have = {k for _, _, ks in all_k for k in ks if os.path.exists(W + k + '.json')}
    with ThreadPoolExecutor(4) as ex: data = dict(zip(have, ex.map(enc, have)))
    slot_of = {t: ks for _, t, ks in all_k}
    for u in us:
        buf = b''
        for i, t, ks in all_k:
            if i != u['id']: continue
            e = [i]
            for k in ks:
                if k in data: e.append([len(buf), len(data[k])]); buf += data[k]
                else: missing.append((lang, t))
            if len(e) > 1: m['clips'][t] = e
        name = f"{lang}-{u['id']}-{h8(buf)}.bin"; open(f'{OUT}/audio/{name}', 'wb').write(buf); m['packs'][u['id']] = name
        if not u['lessons']: continue
        # Hands-free lesson: English, a gap to speak in, the answer twice. Earlier words come round again.
        seq, sil = [], lambda s: seq.append(np.zeros(int(s * SR), 'float32'))
        rd = lambda lang, slot, t: sf.read(W + key(lang, slot, t) + '.wav', dtype='float32')[0] if os.path.exists(W + key(lang, slot, t) + '.wav') else None
        eng = lambda t: rd('en', 'n', re.sub(r'\s*\([^)]*\)', '', t))
        intro = rd('en', 'n', f"{'Greek' if lang == 'el' else 'Spanish'}. {u['name']}. Listen, then say it out loud in the gap.")
        if intro is not None: seq.append(intro); sil(1)
        def item(t, e, twice=True):
            en = eng(e); a = [[sf.read(W + k + '.wav', dtype='float32')[0] for k in slot_of[f] if os.path.exists(W + k + '.wav')] for f in forms(t)]
            if en is None or not all(a): missing.append(('track', t)); return
            one = np.concatenate([np.concatenate([x[0], np.zeros(SR // 3, 'float32')]) for x in a]); two = np.concatenate([np.concatenate([x[-1], np.zeros(SR // 3, 'float32')]) for x in a])
            seq.append(en); sil(1.3 + 1.3 * len(one) / SR); seq.append(one)
            if twice: sil(.7 + .9 * len(one) / SR); seq.append(two)
            sil(1.1)
        for l in u['lessons']:
            for j, x in enumerate(l['w']):
                item(x[0], x[1])
                if j >= 2 and j % 2 == 0: item(l['w'][j - 2][0], l['w'][j - 2][1], False)
            for x in l['b']: item(x[0], x[1])
            for p in l['p']:
                for x in p['s'][:3]: item(x[0], x[1])
        if len(seq) > 3:
            y = np.concatenate(seq); tag = h8((y[::7] * 32000).astype('int16').tobytes()); f = f"{lang}-{u['id']}-lesson-{tag}.mp3"; c = MP + f
            if not os.path.exists(c): sf.write(c + '.wav', y, SR); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', c + '.wav', '-b:a', '40k', '-ac', '1', c], check=True); os.remove(c + '.wav')
            shutil.copy(c, OUT + '/audio/' + f); m['tracks'][u['id']] = dict(f=f, s=round(len(y) / SR))
    json.dump(us, open(f'{OUT}/data/{lang}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(man, open(OUT + '/audio/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
files = ['./'] + sorted(os.path.relpath(f, OUT) for f in glob.glob(OUT + '/**/*', recursive=True) if os.path.isfile(f) and not f.endswith(('.bin', '.mp3', '.md', 'index.html', 'OFL.txt')))
v = h8(b''.join(open(OUT + '/' + ('index.html' if f == './' else f), 'rb').read() for f in files))
open(OUT + '/sw.js', 'w').write(open(ROOT + '/build/sw.tmpl.js').read().replace('__V__', v).replace('__F__', json.dumps(files)))
open(OUT + '/.nojekyll', 'w').close()
print('version', v, 'missing', len(missing), missing[:5]); subprocess.run(['du', '-sh', OUT + '/audio'])
