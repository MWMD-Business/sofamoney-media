"""NexTalk POV fake-outs. Usage: audio.py mates|chat|vnote -> out/nt-<v>_audio_raw.wav. Same T as index.html.
Hook chaos sound, tape stop + silence, "Relax.", walkie chirp (hero sound) on every key-down, crew through a radio filter,
an upbeat beat after the twist."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
V = sys.argv[1]; VO = HERE / f'vo_{V}'
T = dict(n1=.2, freeze=3.0, relax=3.2, app=4.2, ex=4.8, press=7.9, you=8.05, release=9.45, c1=9.65, c2=10.45, c3=11.25, all=11.9, punch=12.5, total=14.0)
NC = {'mates': 3, 'chat': 3, 'vnote': 1}[V]
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(str(p)); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def vo(k, rms=.1): x = load(VO / f'{k}.wav'); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * rms
def radio(k):
    y = np.tanh(bp(vo(k, .12), 380, 3300, 3) * 3.2) / 3.2 * 1.6; sq = bp(noise(.12), 1500, 6000) * np.exp(-t_(.12) * 25) * .25
    return np.concatenate([y + bp(noise(len(y) / SR), 1500, 6000) * .012, sq])
chirp, whoosh = load(SND + 'chirp.wav'), load(SND + 'whoosh.wav')
def kick(): t = t_(.3); return np.sin(2 * np.pi * np.cumsum(130 * np.exp(-t * 26) + 46) / SR) * np.exp(-t * 8)
def hat(): return hp(noise(.05), 7500) * np.exp(-t_(.05) * 70) * .45
# ---- hook: the chaos (stops dead at the freeze)
F = T['freeze']; hook = np.zeros(int(F * SR))
def put(x, t0, g=1.0):
    s = int(t0 * SR); e = min(len(hook), s + len(x))
    if e > s: hook[s:e] += x[:e - s] * g
if V == 'mates':                                  # ring tone, then "call failed" beeps, over and over
    for k in range(4):
        t0 = k * .6; tt = t_(.35); put((np.sin(2 * np.pi * 440 * tt) + np.sin(2 * np.pi * 480 * tt)) * .25 * env(len(tt), .01, .05), t0)
        for j in range(3): tt = t_(.07); put(np.sin(2 * np.pi * [950, 1400, 1800][j] * tt) * .3 * env(len(tt), .005, .02), t0 + .38 + j * .07)
if V == 'chat':                                   # notification blips piling up
    for k in range(16): put(blip(1500 + 300 * (k % 3), .07), k * .15, .6)
if V == 'vnote':                                  # a mate droning on (muffled babble)
    tt = t_(F); f0 = 120 + 25 * np.sin(2 * np.pi * 3.1 * tt) + 15 * np.sin(2 * np.pi * 7.3 * tt)
    babble = signal.sawtooth(2 * np.pi * np.cumsum(f0) / SR) * (.5 + .5 * np.sin(2 * np.pi * 4.2 * tt) ** 2)
    put(lp(bp(babble, 200, 2500), 1500) * .5, 0)
hook += drone(F, 43.65) * .4 + lp(noise(F), 300) * .05
# tape stop: the last .35 s slows to a halt
n = int(.35 * SR); seg = hook[-n:]; pos = np.cumsum(np.linspace(1, 0, n)); hook[-n:] = np.interp(pos, np.arange(n), seg) * np.linspace(1, .2, n)
m.add(0, hook, .8); m.add(0, boom(1.6, 40), .5)
m.add(T['n1'], vo('n1'), 2.4, voice=True)
# ---- twist: silence, "Relax." then the app
m.add(T['relax'], vo('relax'), 2.4, voice=True)
if (VO / 'ex.wav').exists(): m.add(T['ex'], vo('ex'), 2.4, voice=True)
m.add(T['app'] - .1, whoosh, .5); m.add(T['app'], shimmer(1.0), .2)
bpm = 120; b = 60 / bpm; L = D - T['app']; bed = np.zeros(int(round(L * SR)))
for i in range(int(L / (b / 2))):
    s = int(i * b / 2 * SR)
    for x, g, on in [(kick(), 1.0, i % 2 == 0), (hat(), .5, i % 2 == 1)]:
        if on: e = min(len(bed), s + len(x)); bed[s:e] += x[:e - s] * g
bass = lp(signal.sawtooth(2 * np.pi * 55 * t_(L)), 300) * (np.sin(2 * np.pi * bpm / 60 * t_(L)) > 0)
m.add(T['app'], bed + bass * .25, .4)
# ---- hold to talk: chirp on every key-down
m.add(T['press'], chirp, .9); m.add(T['press'], boom(.8, 60), .3)
m.add(T['you'], radio('you'), 2.4, voice=True); m.add(T['release'], chirp, .6)
for i in range(NC): k = f'c{i + 1}'; m.add(T[k] - .16, chirp, .7); m.add(T[k], radio(k), 2.4, voice=True)
if V == 'mates':
    for i in range(8): m.add(T['all'] + i * .05, chirp, .35, (i % 2 * 2 - 1) * .5)
m.add(T['punch'], boom(1.5, 50), .7); m.add(T['punch'], click(), .5); m.add(T['punch'] + .05, vo('punch'), 2.4, voice=True)
out = m.render(duck=.65, fade_out=.05); out = hp(out.T, 25).T
sf.write(str(OUT / f'nt-{V}_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok', V)
