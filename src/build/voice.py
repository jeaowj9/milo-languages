"""Records every clip, checks each one by transcribing it back, and keeps the best take.
Usage: voice.py <shard> <of>. Output: work/<lang>/<hash>.wav and .json"""
import sys, os, json, hashlib, re, unicodedata, difflib, warnings
warnings.filterwarnings('ignore')
os.environ['OMP_NUM_THREADS'] = '1'
import numpy as np, soundfile as sf, sherpa_onnx as s
from scipy.signal import resample_poly
from parse import parse, clips, forms, ROOT
D = os.environ.get('VOICES', '/home/user/tts/dl/'); SR = 24000
shard, of = int(sys.argv[1]), int(sys.argv[2])
d = D + 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'
sup = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(d + 'duration_predictor.int8.onnx', d + 'text_encoder.int8.onnx', d + 'vector_estimator.int8.onnx', d + 'vocoder.int8.onnx', d + 'tts.json', d + 'unicode_indexer.bin', d + 'voice.bin'), num_threads=1)))
from piper import PiperVoice, SynthesisConfig
pip = {v: PiperVoice.load(D + f'vits-piper-es_ES-{v}-medium/es_ES-{v}-medium.onnx') for v in ('davefx', 'sharvard')}
w = D + 'sherpa-onnx-whisper-small/small-'
wb = D + 'sherpa-onnx-whisper-base/base-'
def rec(w, l): return s.OfflineRecognizer.from_whisper(encoder=w + 'encoder.int8.onnx', decoder=w + 'decoder.int8.onnx', tokens=w + 'tokens.txt', language=l, task='transcribe', num_threads=1, tail_paddings=200)
asr = {'el': rec(w, 'el'), 'es': rec(w, 'es'), 'quick': rec(wb, 'es')} if sys.argv[3:] == ['check'] else {}
# Voice slots: f = woman, m = man, then alternates.
VOICE = json.load(open(os.path.join(os.path.dirname(__file__), 'voices.json')))
def tts(lang, voice, text, take):
    text = text.replace('…', '')
    if lang == 'es':
        v, sid = voice; c = SynthesisConfig(speaker_id=sid, length_scale=1.12 + .04 * take, noise_scale=.6, noise_w_scale=.7)
        y = np.concatenate([x.audio_float_array for x in pip[v].synthesize(text, c)]); y = resample_poly(y, 160, 147)
    else:
        g = s.GenerationConfig(); g.sid = voice; g.num_steps = 8 + 2 * take if lang == 'el' else 6; g.speed = .92 if lang == 'el' else 1.0; g.extra = {'lang': lang}
        a = sup.generate(text, g); y = resample_poly(np.array(a.samples), 80, 147)
    # Trim the silence, but keep soft openings: Greek theta is far quieter than the vowel after it.
    e = np.abs(y); on = np.where(e > max(.012, e.max() * .03))[0]; soft = np.where(e > max(.0025, e.max() * .006))[0]
    if len(on): y = y[max(0, on[0] - 4300, soft[0] - 700):min(on[-1] + 5000, soft[-1] + 1400)]
    rms = np.sqrt(np.mean(y ** 2)) + 1e-6; y = y * min(.09 / rms, .92 / (np.abs(y).max() + 1e-6))
    n = 240; y[:n] *= np.linspace(0, 1, n); y[-n * 3:] *= np.linspace(1, 0, n * 3)
    return y.astype('float32')
def hear(lang, y):
    y = resample_poly(y, 2, 3).astype('float32'); st = asr[lang].create_stream(); st.set_option('max_tokens_per_second', '14')
    st.accept_waveform(16000, np.concatenate([np.zeros(6400, 'float32'), y, np.zeros(9600, 'float32')])); asr[lang].decode_stream(st); return st.result.text
NUM = {}
def norm(t, lang):
    t = unicodedata.normalize('NFD', t.lower()); t = ''.join(c for c in t if not unicodedata.combining(c)); t = re.sub(r'[^\w]', '', t)
    if lang == 'el':  # compare by sound, since Greek spells one sound many ways. The transcriber often writes a correct theta as sigma
        for a, b in (('ει', 'ι'), ('οι', 'ι'), ('υι', 'ι'), ('αι', 'ε'), ('ου', 'U'), ('αυ', 'αβ'), ('ευ', 'εβ'), ('η', 'ι'), ('υ', 'ι'), ('ω', 'ο'), ('ς', 'σ'), ('θ', 'σ'), ('γγ', 'γκ')): t = t.replace(a, b)
        t = re.sub(r'(.)\1', r'\1', t)
    else: t = t.replace('v', 'b').replace('h', '')
    return t
NUMS = {'el': 'ένα έναν μία μια δύο τρία τρεις τέσσερα τέσσερις πέντε έξι επτά οκτώ εννιά δέκα έντεκα δώδεκα δεκαπέντε είκοσι τριάντα σαράντα πενήντα εξήντα ογδόντα εκατό και μισή τέταρτο κιλό'.split(), 'es': 'uno una un dos tres cuatro cinco seis siete ocho nueve diez once doce quince veinte veintidós veinticinco treinta cuarenta cincuenta sesenta setenta cien y media cuarto kilo de'.split()}
DIG = {}
def digits():
    for l in ('el', 'es'):
        for k, L in parse(l)[-1]['nums'].items():
            if k == 'price': DIG.update({(l, x[0]): x[2] for x in L})
def score(lang, text, heard):
    if not DIG: digits()
    want = DIG.get((lang, text)); got = re.search(r'\d+(?:[.,:]\d+)?', heard)
    if want and got: return 1.0 if got[0].replace(',', '.').replace(':', '.') == want else .5
    if re.search(r'\d', heard):  # the transcriber writes numbers as digits, so compare the other words
        bare = lambda t: ' '.join(w for w in re.sub(r'\d[\d.,:]*', ' ', t.lower()).split() if re.sub(r'\W', '', w) not in NUMS[lang] + ['kg'])
        text, heard = bare(text), bare(heard)
        if not norm(text, lang): return .95
    a, b = norm(text, lang), norm(heard, lang)
    if len(b) > 2 * len(a): b = b[:len(a)]  # it sometimes loops on short words
    return difflib.SequenceMatcher(None, a, b).ratio()
def key(lang, voice, text): return hashlib.sha1(f'{lang}|{voice}|{text}'.encode()).hexdigest()[:16]
def jobs():
    en = {}
    for lang in ('el', 'es'):
        us = parse(lang)
        for u, t, n, role in clips(us):
            h = int(hashlib.sha1(t.encode()).hexdigest(), 16)
            slots = ['f', 'm'] if role in 'wm' else [role[1]] if len(role) == 2 else ['fm'[h % 2]]
            if n == 3: slots.append('x')
            for sl in slots: yield lang, sl, t
        for u in us:
            for l in u['lessons']:
                for x in l['w'] + l['b'] + [y for p in l['p'] for y in p['s'][:3]]: en[re.sub(r'\s*\([^)]*\)', '', x[1])] = 1
        for u in us:
            en[f"{'Greek' if lang == 'el' else 'Spanish'}. {u['name']}. Listen, then say it out loud in the gap."] = 1
    for t in en: yield 'en', 'n', t
def save(f, lang, sl, t, q, y, h):
    sf.write(f + '.wav', y, SR); json.dump(dict(lang=lang, slot=sl, text=t, q=q, heard=h, v=2), open(f + '.json', 'w'), ensure_ascii=False)
if __name__ == '__main__':
    # "record" makes a first take of everything. "check" transcribes each take and re-records the ones that don't match.
    mode = sys.argv[3]; out = ROOT + '/work'; os.makedirs(out, exist_ok=True)
    for i, (lang, sl, t) in enumerate(jobs()):
        if i % of != shard: continue
        f = f'{out}/{key(lang, sl, t)}'; V = VOICE[lang][sl]
        if mode == 'record':
            if not os.path.exists(f + '.json') or (lang != 'en' and json.load(open(f + '.json')).get('v') != 2): save(f, lang, sl, t, None, tts(lang, V[0], t, 0), '')
            continue
        if not os.path.exists(f + '.json'): save(f, lang, sl, t, None, tts(lang, V[0], t, 0), '')
        if lang == 'en' or json.load(open(f + '.json'))['q'] is not None: continue
        y = sf.read(f + '.wav', dtype='float32')[0]; best = (-1, y, '')
        for take in range(3):
            if take: y = tts(lang, V[take % len(V)], t, take)
            h = hear('quick' if lang == 'es' and take == 0 else lang, y); q = score(lang, t, h)
            if lang == 'es' and take == 0 and q < .93: h = hear(lang, y); q = score(lang, t, h)
            if q > best[0]: best = (q, y, h)
            if q >= .93: break
        save(f, lang, sl, t, round(best[0], 3), best[1], best[2])
