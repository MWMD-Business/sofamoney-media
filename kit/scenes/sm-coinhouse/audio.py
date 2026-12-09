"""How Many Coins Fill a Real House? (Sofa Money), no voice. -> out/sm-coinhouse_audio_raw.wav (48 kHz).
A single coin settles with a ringing wobble, curious plucks under the maths cards, a whoosh for the zoom out, then the
rooms fill: a flood of clinks and a fast counter tick climbing into a riser, a cash hit when it's full, the house groans
under 1,650 tonnes, Eddie, groove. Times come from index.html (self-checked below)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(dims=2.2, pull=4.4, house=6.6, fill=7.2, full=10.4, res=10.6, eddie=12.7, msg=13.1, len=15.5)
src = (HERE / 'index.html').read_text(encoding='utf-8')
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
assert "[T.pull+1.3,T.house," in src and "[T.res+1.1,T.msg," in src, 'card times differ'
D = T['len']; m = Mix(D); R = np.random.default_rng(5); ix = lambda t: int(round(t * SR))

def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def clink(f, d=.18):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 40)) * (1 - np.exp(-t * 4000))
def wobble(d=1.6):   # a coin settling: ringing tone, taps speeding up, then still
    t = t_(d); rate = 6 + 40 * (t / d) ** 2; tap = (np.sin(2 * np.pi * np.cumsum(rate) / SR) > .95) * 1.0
    ring = np.sin(2 * np.pi * 3150 * t) * np.exp(-t * 2.2) + .4 * np.sin(2 * np.pi * 5230 * t) * np.exp(-t * 3)
    return ring * (.35 + .65 * lp(tap, 900) * 4) * np.minimum(1, (d - t) / .1)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.18); return bp(noise(.18), 1200, 6000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def tick(f=2200): t = t_(.012); return np.sin(2 * np.pi * f * t) * np.exp(-t * 400)
def whoosh(d, up=True):
    t = t_(d); e = np.sin(np.pi * t / d) ** 2; return bp(noise(d), 300, 5000) * e

m.add(0, lp(noise(D), 300) * .02, 1.0)   # room tone
m.add(0, wobble(1.6), .3); m.add(1.6, clink(3150, .5), .12)   # frame 0: the coin settles
# curious plucks under the maths (C minor-ish, sparse)
notes = [523.25, 622.25, 783.99, 698.46, 622.25, 587.33, 523.25, 466.16]
for i in range(int((T['fill'] - .3) / .4)): m.add(.3 + i * .4, pluck(notes[i % 8], .35), .1, (-.3, .3)[i % 2])
m.add(.3, fade(warm_pad(T['fill'] - .3, 130.81), .4), .12)
for c in (T['dims'], T['pull'] + 1.3, T['house']): m.add(c, load(SND + 'pop.wav'), .18); m.add(c, tick(1800), .15)
m.add(T['dims'], load(SND + 'scanbeep.wav'), .15)
m.add(T['pull'], whoosh(T['house'] - T['pull']), .25); m.add(T['pull'], fade(riser(T['house'] - T['pull']), .1), .06)
# the fill: clinks get denser, the counter ticks faster, a riser under it
F0, F1 = T['fill'], T['full']; FD = F1 - F0
m.add(F0, fade(riser(FD), .05), .16)
m.add(F0, bp(noise(FD), 2500, 9000) * np.linspace(.2, 1, ix(FD)) ** 1.5, .05)   # pour hiss
for _ in range(700):
    u = R.uniform(0, 1) ** .7; t0 = F0 + u * FD
    m.add(t0, clink(R.uniform(2400, 6200), R.uniform(.04, .12)), .05 * R.uniform(.4, 1), R.uniform(-.8, .8))
t0 = F0; i = 0
while t0 < F1:
    m.add(t0, tick(2000 + 1500 * (t0 - F0) / FD), .09); t0 += .11 - .07 * (t0 - F0) / FD; i += 1
b = .5; i = 0
while F0 + i * b < F1:
    m.add(F0 + i * b, kick(.7 + .3 * i * b / FD), .3); m.add(F0 + i * b + b / 2, hat(), .06, .3); i += 1
# full: cash hit, then the house groans
m.add(F1, load(SND + 'cash.wav'), .4); m.add(F1, boom(1.2, 45), .4); m.add(F1, fade(shimmer(1.5), .3), .22)
for c in (T['res'] + .05, T['res'] + 1.15): m.add(c, creak(.6, 150, 90), .3)
m.add(T['res'], thud(50), .4); m.add(T['res'] + 1.1, thud(45), .45); m.add(T['res'] + 1.1, lp(noise(.8), 150) * np.exp(-t_(.8) * 4), .4)
E = T['eddie']; m.add(E, load(SND + 'pop.wav'), .3); m.add(E + .1, load(SND + 'levelup.wav'), .22); m.add(E, fade(chime(1.2, 1046.5), .3), .2)
m.add(T['msg'], load(SND + 'chirp.wav'), .25)
b = .6; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]; i = 0
while True:
    t0 = T['eddie'] + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck(98.0, .25), .28)
    if i % 4 == 2: m.add(t0, snare(), .14)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .1, (-.3, .3)[i % 2]); i += 1
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-coinhouse_audio_raw.wav'), out * .8, SR); print('ok')
