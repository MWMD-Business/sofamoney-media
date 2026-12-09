"""Perfect fit (Sofa Money): ASMR drops into a velvet cushion, no voice. -> out/sm-fit_audio_raw.wav (48 kHz).
Each piece: a soft air swish as it falls, a velvet squeeze, then a deep satisfying THOCK + metal clink. A soft pulse builds
under the first four, Eddie's click lands with a chime + cash, a short bright groove, then a puff of pops as everything vanishes (loop)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(c1=.45, c2=1.35, c3=2.25, c4=3.15, c5=4.35, shine=4.6, tag=4.9, out=6.35, total=7.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
C = [T['c1'], T['c2'], T['c3'], T['c4'], T['c5']]; FALLD = [.42, .42, .42, .42, .6]
D = T['total']; m = Mix(D); R = np.random.default_rng(3); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def clink(f, d=.18):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 40)) * (1 - np.exp(-t * 4000))
def thock(f=150):   # deep wooden-felt click
    t = t_(.2); return np.sin(2 * np.pi * np.cumsum(f + 90 * np.exp(-t * 60)) / SR) * np.exp(-t * 28) + bp(noise(.2), 600, 2500) * np.exp(-t * 120) * .5
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
m.add(0, lp(noise(D), 400) * .02, 1.0)   # room tone
NOTE = [523.25, 587.33, 659.25, 783.99, 1046.5]   # each click a step higher: rising = addictive
for i, (c, d) in enumerate(zip(C, FALLD)):
    sw = d + .2; x = bp(noise(sw), 500, 4000) * np.sin(np.pi * np.linspace(0, 1, ix(sw))) ** 3
    m.add(max(0, c - sw), x, .12, (-.3, .3)[i % 2])                       # swish as it falls
    m.add(c - .12, lp(noise(.14), 900) * env(ix(.14), .03, .05), .25)     # velvet squeeze
    m.add(c, thock(140 - i * 8), .75); m.add(c, thud(70), .35)
    m.add(c + .005, clink(NOTE[i] * 4, .22), .16); m.add(c, pluck(NOTE[i], .5), .22)
    m.add(c + .03, clink(R.uniform(3500, 5000), .1), .06, R.uniform(-.5, .5))
# soft pulse under the build, getting faster
b = .45
for k in range(int(C[4] / b)): m.add(k * b, kick(.5), .25 + .1 * k / 10)
m.add(C[3] + .1, fade(riser(C[4] - C[3] - .1), .05), .12)
# Eddie lands: chime + cash + pop, then a short groove
E5 = C[4]; m.add(E5, boom(1.0, 46), .35); m.add(E5, fade(chime(1.2, 1046.5), .3), .3); m.add(T['shine'] - .05, load(SND + 'cash.wav'), .3)
m.add(E5 + .25, load(SND + 'pop.wav'), .3); m.add(T['shine'], shimmer(1.0), .2)
mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
i = 0
while True:
    t0 = T['shine'] + i * b / 2
    if t0 > T['out'] - .05: break
    if i % 2 == 0: m.add(t0, kick(.9), .45); m.add(t0, pluck(98.0, .25), .3)
    m.add(t0 + b / 4, hat(), .1, .25); m.add(t0, pluck(mel[i % 8], .25), .13, (-.3, .3)[i % 2]); i += 1
# everything pops out and vanishes (into the loop)
for k in range(5):
    o = T['out'] + k * .04; m.add(o, clink(NOTE[4 - k] * 2, .15), .14, (-.4, -.2, 0, .2, .4)[k]); m.add(o + .3, load(SND + 'pop.wav'), .15, (-.4, -.2, 0, .2, .4)[k])
m.add(T['out'] - .1, load(SND + 'whoosh.wav')[::-1][:ix(.5)], .2)
out = m.render(fade_out=.08); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-fit_audio_raw.wav'), out * .8, SR); print('ok')
