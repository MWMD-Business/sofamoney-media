"""Safe Key breakdown soundtrack: slow-mo explosion, rewind snap, trailer beat, part blips, power hum, tap, end sting.
Writes out/safekey-breakdown_audio_raw.wav. Same T as index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
T = dict(snap=2.45, slam=2.75, ex=3.1, v1=.35, v2=3.2, v3=5.7, v4=7.9, v5=10.6, v6=13.6, v7=16.35, flip=7.6, unflip=9.5,
         phone=9.85, tap=10.6, zoom=11.3, press=14.6, sent=14.85, END=16.2, total=19.2)
LABELS = [3.35, 3.85, 4.4, 4.8, 8.2]
V2 = len(sys.argv) > 1 and sys.argv[1] == '2'   # second hook: own first line + file name
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def vo(k):
    x = load(str(HERE / 'vo' / f'{k}.wav')); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .1
whoosh = load(SND + 'whoosh.wav')
def kick():
    t = t_(.35); return np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t * 24) + 42) / SR) * np.exp(-t * 7)
def hat(): return hp(noise(.05), 7500) * np.exp(-t_(.05) * 70) * .45
# hook: slow-mo explosion (low, stretched) + crackle, building riser, then rewind snap
m.add(0, boom(3.0, 30), .9); m.add(0, lp(noise(2.4), 900) * np.exp(-t_(2.4) * 1.2) * .5, .5)
cr = np.zeros(int(2.4 * SR)); rs = np.random.default_rng(3)
for s in rs.integers(0, len(cr) - 2000, 120): cr[s:s + 400] += hp(noise(400 / SR), 2500) * np.exp(-np.arange(400) / 80) * rs.uniform(.2, .8)
m.add(0, cr, .3); m.add(.2, riser(2.2), .35); m.add(0, drone(2.6, 43.65), .4)
m.add(T['snap'] - .05, whoosh[::-1] * 1.0, .7)                    # rewind: reversed whoosh
m.add(T['slam'], boom(2.0, 50), 1.0); m.add(T['slam'], braam(2.0), .55); m.add(T['slam'], click(), .7)
# trailer beat from the slam to the end card
bpm = 100; b = 60 / bpm; bed = np.zeros(int(round((T['END'] - T['slam']) * SR)))
for i in range(int((T['END'] - T['slam']) / (b / 2))):
    s = int(i * b / 2 * SR)
    for x, g, on in [(kick(), 1.0, i % 2 == 0), (hat(), .5, i % 2 == 1)]:
        if on: e = min(len(bed), s + len(x)); bed[s:e] += x[:e - s] * g
m.add(T['slam'] + .3, bed, .4); m.add(T['slam'], warm_pad(T['END'] - T['slam'], 146.83), .3)
# parts
m.add(T['ex'] - .1, whoosh, .5); m.add(T['ex'] + .3, thud(90), .35)
for t0 in LABELS: m.add(t0, load(SND + 'pop.wav'), .35)
m.add(T['v3'], scan_hum(1.8), .3); m.add(T['v3'], shimmer(1.5), .25)        # power
m.add(T['flip'] - .05, whoosh, .45); m.add(T['unflip'], whoosh, .35); m.add(T['phone'], whoosh, .5)
# tap
m.add(T['tap'], load(SND + 'scanbeep.wav'), .8); m.add(T['tap'], chime(2.0, 1046.5), .45); m.add(T['tap'], boom(1.2, 60), .5)
m.add(T['zoom'], whoosh, .35)
m.add(T['press'], click(), .8); m.add(T['sent'], chime(1.2, 1318.5), .4); m.add(T['sent'] + .05, load(SND + 'levelup.wav'), .3)
# end card
m.add(T['END'] - .9, riser(.9), .35); m.add(T['END'], boom(2.5, 44), .8); m.add(T['END'], chime(2.5, 587.33), .35)
m.add(T['END'], warm_pad(D - T['END'], 146.83), .35); m.add(T['END'] + .6, load(SND + 'chirp.wav'), .5)
for k in ('v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'): m.add(T[k], vo('v1b' if V2 and k == 'v1' else k), 2.6, voice=True)
out = m.render(duck=.65, fade_out=.3); out = hp(out.T, 25).T
sf.write(str(OUT / (('safekey-v2' if V2 else 'safekey-breakdown') + '_audio_raw.wav')), out / np.max(np.abs(out)) * .8, SR); print('ok')
