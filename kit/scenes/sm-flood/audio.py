"""Coin Flood (Sofa Money), no voice. -> out/sm-flood_audio_raw.wav (48 kHz).
One coin clinks onto the toy sofa. Every doubling step: a kick, a rising pluck and a burst of clinks that gets denser,
the steps speed up into a riser, the house creaks, a beat of silence, then BOOM: wood cracks, a coin shower, the groove drops.
Step times are the same formula as index.html (self-checked below)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(drop=.55, g0=1.2, full=7.6, burst=8.2, eddie=9.6, msg=10.0, len=12.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
assert 't+=.85-.045*k}' in src, 'step formula differs'
DUR = [.85 - .045 * k for k in range(1, 12)]; STEP = list(T['g0'] + np.concatenate([[0], np.cumsum(DUR)[:-1]]))
assert abs(STEP[-1] + DUR[-1] - T['full']) < .05, (STEP[-1] + DUR[-1])
D = T['len']; m = Mix(D); R = np.random.default_rng(11); ix = lambda t: int(round(t * SR))

def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def clink(f, d=.18):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 40)) * (1 - np.exp(-t * 4000))
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.18); return bp(noise(.18), 1200, 6000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)

m.add(0, lp(noise(D), 400) * .02, 1.0)   # room tone
m.add(0, bp(noise(T['drop']), 900, 4000) * np.linspace(0, 1, ix(T['drop'])) ** 2, .1)   # coin falling
m.add(T['drop'], clink(2400, .4), .35); m.add(T['drop'], thud(120), .2); m.add(T['drop'] + .12, clink(2600, .15), .12)   # lands on the sofa
NOTE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]   # climbs every doubling
for k, (s0, d) in enumerate(zip(STEP, DUR)):
    n = 1 << k   # coins added this step
    m.add(s0, kick(.6 + .04 * k), .3 + .02 * k); m.add(s0, pluck(NOTE[k], .35), .16); m.add(s0, load(SND + 'pop.wav'), .1 + .01 * k)
    if k >= 4: m.add(s0 + d / 2, hat(), .06 + .01 * k, .2)
    for j in range(min(n, 60)):   # clinks: more, faster, quieter each
        m.add(s0 + .2 + j / min(n, 60) * d * .8, clink(R.uniform(2200, 5500), R.uniform(.05, .14)), (.16 if n < 8 else .5 / np.sqrt(min(n, 60))) * R.uniform(.6, 1), R.uniform(-.6, .6))
    if n >= 64: m.add(s0 + .2, bp(noise(d), 3000, 9000) * np.sin(np.pi * np.linspace(0, 1, ix(d))), .04 + .01 * (k - 5))   # pile hiss
m.add(STEP[6], fade(riser(T['full'] - STEP[6]), .05), .14)
# the house strains, a beat of silence, then BOOM
for c in (T['full'] + .05, T['full'] + .3): m.add(c, creak(.35), .3)
m.add(T['full'], lp(noise(T['burst'] - T['full'] - .1), 120) * np.linspace(0, 1, ix(T['burst'] - T['full'] - .1)), .35)
B = T['burst']
m.add(B, boom(1.5, 40), .6); m.add(B, kick(1.3), .5); m.add(B, bp(noise(.35), 500, 4000) * np.exp(-t_(.35) * 12), .4)   # wood cracks
for j in range(5): m.add(B + .02 * j, thud(160 + 40 * j), .12)
m.add(B, load(SND + 'cash.wav'), .3); m.add(B + .05, shimmer(1.5), .22)
for _ in range(320):   # coin shower raining down and settling
    t0 = B + .1 + R.gamma(2.0, .35); g = .1 * np.exp(-(t0 - B) * .8)
    if t0 < D - .2: m.add(t0, clink(R.uniform(2400, 6000), R.uniform(.05, .16)), g * R.uniform(.5, 1), R.uniform(-.8, .8))
# groove drops with the burst
b = .7; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]; i = 0
while True:
    t0 = B + b / 2 + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck(98.0, .25), .28)
    if i % 4 == 2: m.add(t0, snare(), .14)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .11, (-.3, .3)[i % 2]); i += 1
E = T['eddie']; m.add(E, load(SND + 'pop.wav'), .3); m.add(E + .1, load(SND + 'levelup.wav'), .22); m.add(E, fade(chime(1.2, 1046.5), .3), .2)
m.add(T['msg'], load(SND + 'chirp.wav'), .25)
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-flood_audio_raw.wav'), out * .8, SR); print('ok', [round(s, 2) for s in STEP])
