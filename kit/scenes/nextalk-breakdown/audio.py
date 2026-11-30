"""NexTalk breakdown soundtrack: slow-mo radio shockwave hook, rewind snap, trailer beat, feature pops, crew press, end sting.
Writes out/nextalk-breakdown_audio_raw.wav. Same T as index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
T = dict(snap=2.75, slam=3.0, v1=.3, v2=3.4, v3=6.5, v4=9.0, v5=12.1, v6=14.7, btn=3.5, lock=6.5, tiles=9.0, back=11.4,
         crew=11.7, press=12.3, release=14.2, END=14.5, total=17.4)
LABELS = [3.7, 4.3, 6.7, 9.2]
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def vo(k):
    x = load(str(HERE / 'vo' / f'{k}.wav')); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .1
whoosh, chirp = load(SND + 'whoosh.wav'), load(SND + 'chirp.wav')
def kick():
    t = t_(.35); return np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t * 24) + 42) / SR) * np.exp(-t * 7)
def hat(): return hp(noise(.05), 7500) * np.exp(-t_(.05) * 70) * .45
def static(d): return bp(noise(d), 800, 5000) * env(int(round(d * SR)), .01, d * .5)
# hook: walkie key-down, slow-mo shockwave boom, radio static under a riser, then a rewind snap
m.add(0, chirp, .9); m.add(0, boom(3.0, 32), .8); m.add(0, drone(2.9, 43.65), .4)
m.add(.05, static(1.2), .12); m.add(.2, riser(2.5), .3)
for k in range(5): m.add(.4 + k * .5, lp(boom(.6, 48), 200), .25)             # slow pulses = the shockwaves
m.add(T['snap'] - .05, whoosh[::-1], .7)
m.add(T['slam'], boom(2.0, 50), 1.0); m.add(T['slam'], braam(2.0), .55); m.add(T['slam'], click(), .7)
# trailer beat from the slam to the end card
bpm = 100; b = 60 / bpm; L = T['END'] - T['slam']; bed = np.zeros(int(round(L * SR)))
for i in range(int(L / (b / 2))):
    s = int(i * b / 2 * SR)
    for x, g, on in [(kick(), 1.0, i % 2 == 0), (hat(), .5, i % 2 == 1)]:
        if on: e = min(len(bed), s + len(x)); bed[s:e] += x[:e - s] * g
m.add(T['slam'] + .3, bed, .4); m.add(T['slam'], warm_pad(L, 138.59), .3)
# features popping out
for k in ('btn', 'lock', 'tiles'): m.add(T[k] - .1, whoosh, .45); m.add(T[k] + .25, thud(90), .3)
for t0 in LABELS: m.add(t0, load(SND + 'pop.wav'), .35)
m.add(T['v2'] + .6, click(), .6); m.add(T['v2'] + .62, chirp, .5)                # 3D button pressed
m.add(T['lock'] + .45, click(), .5); m.add(T['lock'] + .5, thud(130) * .5, .4)   # padlock clicks shut
for i in range(3): m.add(T['tiles'] + .1 + i * .12, blip(900 + 300 * i, .06), .35)
m.add(T['back'], whoosh, .4); m.add(T['crew'], whoosh, .45)
# the press: key-down chirp, crew phones light up
m.add(T['press'], chirp, .9); m.add(T['press'], boom(1.0, 60), .45); m.add(T['press'], shimmer(1.5), .25)
m.add(T['release'], chirp, .6)
# end card
m.add(T['END'] - .9, riser(.9), .35); m.add(T['END'], boom(2.5, 44), .8); m.add(T['END'], chime(2.5, 587.33), .35)
m.add(T['END'], warm_pad(D - T['END'], 138.59), .35)
for k in ('v1', 'v2', 'v3', 'v4', 'v5', 'v6'): m.add(T[k], vo(k), 2.6, voice=True)
out = m.render(duck=.65, fade_out=.3); out = hp(out.T, 25).T
sf.write(str(OUT / 'nextalk-breakdown_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok')
