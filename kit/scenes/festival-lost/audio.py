"""Festival reel soundtrack: muffled festival beat + crowd, Safe Key tap, walkie voices, drop at the reunion, end sting.
Writes out/festival-lost_audio_raw.wav. Same T as index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
T = dict(B=2.6, C=4.2, tap=4.55, sent=4.9, nx=5.55, a1=5.75, kr=8.45, D=8.5, j1=8.65, s1=10.15, E=11.1, hug=11.9, END=12.8, total=15.6)
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def radio(k):
    x = load(str(HERE / 'vo' / f'{k}.wav')); x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .12
    y = np.tanh(bp(x, 380, 3300, 3) * 3.2) / 3.2 * 1.6
    return y + bp(noise(len(y) / SR), 1500, 6000) * .01
def kick():
    t = t_(.3); return np.sin(2 * np.pi * np.cumsum(130 * np.exp(-t * 26) + 44) / SR) * np.exp(-t * 8)
def hat(): return hp(noise(.05), 7000) * np.exp(-t_(.05) * 70) * .5
def beat(d, bpm=124, hats=True):
    out = np.zeros(int(round(d * SR))); b = 60 / bpm
    for i in range(int(d / (b / 2))):
        s = int(i * b / 2 * SR)
        for x, g, on in [(kick(), 1.0, i % 2 == 0), (hat(), .45, hats and i % 2 == 1)]:
            if on: e = min(len(out), s + len(x)); out[s:e] += x[:e - s] * g
    return out
def synth(d, root=110.0, bpm=124):
    t = t_(d); b = 60 / bpm; prog = [1, 1, 1.189, .891]
    f = root * np.array([prog[int(x / (b * 4)) % 4] for x in t])
    return lp(signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) + signal.sawtooth(2 * np.pi * np.cumsum(f * 1.5) / SR) * .5, 1200) * .25
crowd = lp(noise(D), 900) * .5 + bp(noise(D), 600, 2500) * .25
m.add(0, crowd, .35)
# festival music: muffled (far stage) until the reunion, then full
mus = beat(D) + synth(D)
far = lp(mus, 500); full = mus
cut = int(T['hug'] * SR)
m.add(0, far[:cut], .5); m.add(T['hug'], full[cut:], .55)
m.add(0, boom(2.0, 40), .6)
for tt in (T['B'], T['C'], T['D'], T['E']): m.add(tt - .1, load(SND + 'whoosh.wav'), .4)
m.add(T['tap'], load(SND + 'scanbeep.wav'), .8); m.add(T['sent'], chime(1.0, 1046), .35)
for kd in (T['nx'], T['j1'] - .2, T['s1'] - .45): m.add(kd, load(SND + 'chirp.wav'), .85)
for k in ('a1', 'j1', 's1'): m.add(T[k], radio(k), 2.4, voice=True)
m.add(T['hug'], boom(2.2, 38), .8); m.add(T['hug'], shimmer(1.5), .35)
m.add(T['END'], load(SND + 'chirp.wav'), .9); m.add(T['END'], warm_pad(D - T['END'], 146.83), .35); m.add(T['END'] + .05, chime(2.0, 784), .3)
out = m.render(duck=.65, fade_out=.25); out = hp(out.T, 25).T
sf.write(str(OUT / 'festival-lost_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok')
