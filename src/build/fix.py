"""Extra takes for clips that still don't match: fix.py <shard> <of>. A full stop steadies single words."""
import sys, glob, json; sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2], 'check']
import voice as v, soundfile as sf
fs = [f for f in sorted(glob.glob(v.ROOT + '/work/*.json')) if (json.load(open(f)).get('q') or 1 if json.load(open(f)).get('q') is None else json.load(open(f))['q']) < .86]
for f in fs[v.shard::v.of]:
    d = json.load(open(f)); best = (d['q'], None, d['heard']); V = v.VOICE[d['lang']][d['slot']]
    for take in range(5):
        t = d['text'].replace('…', ''); t = t if t[-1] in '.?!;' else t + '.'
        y = v.tts(d['lang'], V[take % len(V)], t, take % 4); h = v.hear(d['lang'], y); q = v.score(d['lang'], d['text'], h)
        if q > best[0]: best = (q, y, h)
        if q >= .93: break
    if best[1] is not None: v.save(f[:-5], d['lang'], d['slot'], d['text'], round(best[0], 3), best[1], best[2])
    print(d['text'], d['q'], '->', round(best[0], 2), best[2][:30], flush=True)
