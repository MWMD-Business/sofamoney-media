"""Gold Dip (Sofa Money), no voice. -> out/sm-dip_audio_raw.wav (48 kHz).
ASMR hydro-dip: soft lo-fi bed, the paint film fizzing, a slow liquid push and glugs as the vase goes under, muffled
underwater hold, a wet pull-out with drips, then shimmer + cash as the price jumps, Eddie, and the end line."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(dip=1.8, deep=3.5, rise=4.3, out=6.0, spin=6.1, tag=6.9, eddie=7.4, msg=8.0, len=10.5)
src = (HERE / 'index.html').read_text(encoding='utf-8')
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
assert 'const t0=T.out-.3+i*.22' in src   # drip times
D = T['len']; m = Mix(D); R = np.random.default_rng(4); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def plink(f=900):   # water drop
    t = t_(.12); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.2 * (1 - np.exp(-t * 60)))) / SR) * np.exp(-t * 35) * (1 - np.exp(-t * 3000))
def glug(f=180):
    t = t_(.18); return np.sin(2 * np.pi * np.cumsum(f * (1 + .8 * t / .18)) / SR) * np.sin(np.pi * t / .18) ** 2
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.4):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7)
m.add(0, lp(noise(D), 500) * .025, 1.0)
m.add(0, bp(noise(T['dip'] + .5), 3000, 9000) * np.linspace(.6, 1, ix(T['dip'] + .5)) * .5, .05)   # film fizz
# soft lo-fi bed (Fmaj7 - Em7 feel), stops while it's under, back for the reveal
b = .75; chords = [[174.61, 220.0, 261.63, 329.63], [164.81, 196.0, 246.94, 293.66]]
for i in range(int(T['dip'] / b) + 1):
    t0 = i * b
    for f in chords[(i // 2) % 2]: m.add(t0, pluck(f, .7), .05, R.uniform(-.3, .3))
    if i % 2 == 0: m.add(t0, kick(.6), .2)
    m.add(t0 + b / 2, hat(), .04, .2)
# the dip
dd = T['deep'] - T['dip']
m.add(T['dip'], lp(noise(dd), 900) * np.sin(np.pi * np.linspace(0, 1, ix(dd))) * .8, .25)   # liquid push
for i in range(7): m.add(T['dip'] + .2 + i * dd / 7 + R.uniform(0, .1), glug(R.uniform(140, 260)), .18 * R.uniform(.6, 1), R.uniform(-.3, .3))
m.add(T['deep'] - .2, fade(lp(noise(T['rise'] - T['deep'] + .4), 250), .2), .15)   # muffled underwater
m.add(T['dip'], warm_pad(T['out'] - T['dip'], 130.81), .06)
ro = T['out'] - T['rise']
m.add(T['rise'], lp(noise(ro), 1400) * np.linspace(.3, 1, ix(ro)) ** 2, .2)   # wet pull-out
m.add(T['out'] - .15, bp(noise(.35), 400, 3000) * np.exp(-t_(.35) * 9), .25)
for i in range(10): m.add(T['out'] - .3 + i * .22 + .3, plink(R.uniform(700, 1300)), .12, R.uniform(-.4, .4))   # drips hit the water
# reveal
m.add(T['spin'], shimmer(1.6), .22); m.add(T['spin'], fade(riser(T['tag'] - T['spin']), .03), .1)
m.add(T['tag'], load(SND + 'pop.wav'), .3); m.add(T['tag'] + .03, load(SND + 'cash.wav'), .32); m.add(T['tag'], fade(chime(1.2, 1046.5), .3), .18)
m.add(T['eddie'], load(SND + 'pop.wav'), .28); m.add(T['eddie'] + .1, load(SND + 'levelup.wav'), .22)
m.add(T['msg'], load(SND + 'chirp.wav'), .22)
mel = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 880.0, 783.99]; i = 0
while True:
    t0 = T['tag'] + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.8), .35)
    for f in (chords[0] if (i // 4) % 2 == 0 else chords[1]) if i % 4 == 0 else []: m.add(t0, pluck(f, .7), .05)
    m.add(t0 + b / 4, hat(), .06, .25); m.add(t0, pluck(mel[i % 8], .3), .08, (-.3, .3)[i % 2]); i += 1
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-dip_audio_raw.wav'), out * .8, SR); print('ok')
