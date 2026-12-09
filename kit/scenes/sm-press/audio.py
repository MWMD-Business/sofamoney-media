"""The Press (Sofa Money), no voice. -> out/sm-press_audio_raw.wav (48 kHz).
Hydraulic whine down, CRUNCH (can), SQUEAK (duck), squelch (candle), a tense pulse under it all. The toy car: slow descent,
heartbeat, the pulse cuts out, the press stops with an air hiss, dead silence, then the scan, the cash and the groove.
Times come from index.html (self-checked below)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(c1=.2, c2=2.1, c3=4.0, car=5.5, stop=6.6, tag=7.5, eddie=8.1, msg=8.7, len=11.5)
src = (HERE / 'index.html').read_text(encoding='utf-8')
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
assert 'const IN=[-9,T.c2-.7,T.c3-.7,T.car-.3];' in src, 'slide times differ'
D = T['len']; m = Mix(D); R = np.random.default_rng(7); ix = lambda t: int(round(t * SR))

def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def hyd(d, f0, f1):   # hydraulic whine: buzzy tone gliding f0 -> f1 plus pump hiss
    t = t_(d); f = np.linspace(f0, f1, len(t)); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(k * ph) / k for k in range(1, 7)); x = lp(x, 1400) + .5 * bp(noise(d), 300, 2500)
    return x * np.minimum(1, np.minimum(t / .05, (d - t) / .08))
def crunch(d=.5):   # metal can crumpling: random crackles + tinny rings + a dent
    x = np.zeros(ix(d))
    for _ in range(70):
        i = ix(R.uniform(0, d - .03) ** 1.4 / d ** .4); n = ix(R.uniform(.004, .02))
        x[i:i + n] += bp(noise(n / SR), R.uniform(1500, 3500), 9000) * np.exp(-t_(n / SR) * 300) * R.uniform(.3, 1)
    for f in (2900, 4300, 5600): x += .15 * np.sin(2 * np.pi * f * t_(d)) * np.exp(-t_(d) * 14)
    return x
def squeak(d, f0, f1, g=1.0):   # rubber squeak: bright tone with vibrato
    t = t_(d); f = np.linspace(f0, f1, len(t)) * (1 + .03 * np.sin(2 * np.pi * 28 * t)); ph = 2 * np.pi * np.cumsum(f) / SR
    return g * (np.sin(ph) + .4 * np.sin(2 * ph) + .2 * np.sin(3 * ph)) * np.sin(np.pi * t / d) ** .6
def squelch(d=.5):
    t = t_(d); return lp(noise(d), 600) * np.sin(np.pi * t / d) + .4 * bp(noise(d), 200, 900) * np.exp(-t * 5)
def hiss(d=1.0): t = t_(d); return hp(noise(d), 2500) * np.exp(-t * 3.5) * np.minimum(1, t / .01)
def scrape(d=.3): t = t_(d); return bp(noise(d), 500, 3000) * np.sin(np.pi * t / d)
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.18); return bp(noise(.18), 1200, 6000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)

m.add(0, lp(noise(D), 300) * .02, 1.0)   # room tone
CUT = T['stop'] - .3   # the music stops here
# tense pulse: bass 8ths + hats, kick on every crush
b = .25; i = 0
while i * b < CUT - .05:
    t0 = i * b; m.add(t0, pluck(55.0 if (i // 8) % 2 == 0 else 58.27, .22), .3)
    if i % 2 == 1: m.add(t0, hat(), .05, .3)
    i += 1
m.add(0, fade(drone(CUT, 41.2), .3), .25)
# three crushes
C = [T['c1'], T['c2'], T['c3']]
m.add(0, hyd(C[0], 150, 95), .1)   # frame 0: already coming down
for k, c in enumerate(C):
    if k: m.add(c - .4, hyd(.4, 160, 95), .1)
    m.add(c, kick(1.0), .4); m.add(c + .5, thud(55), .45); m.add(c + .5, boom(.6, 38), .3)
    m.add(c + .65, hiss(.5), .07); m.add(c + .65, hyd(.55, 90, 170), .06)
    if k == 0: m.add(c, crunch(.5), .55); m.add(c + .48, crunch(.15), .3)
    if k == 1: m.add(c, squeak(.5, 750, 1350), .18); m.add(c + .7, squeak(.35, 1100, 800, .6), .12)
    if k == 2: m.add(c - .05, lp(noise(.15), 2500) * np.exp(-t_(.15) * 20), .2); m.add(c, squelch(.5), .5)
for s in (T['c2'] - .7, T['c3'] - .7, T['car'] - .3): m.add(s, scrape(.3), .1)
# the car: slow descent, heartbeat, stop with an air hiss
cd = T['stop'] - T['car']
m.add(T['car'], hyd(cd, 140, 60) * np.linspace(1, .4, ix(cd)), .12)
m.add(T['car'], heartbeat(80, 130, cd + .4), .5)
m.add(T['stop'], hiss(1.2), .22); m.add(T['stop'], thud(90), .15)
# scan + price
A = T['tag']; m.add(A, load(SND + 'nightvision.wav'), .3); m.add(A + .1, load(SND + 'scanbeep.wav'), .25)
m.add(A + .6, load(SND + 'cash.wav'), .35); m.add(A + .6, fade(shimmer(1.2), .2), .2); m.add(A, hyd(.9, 90, 170), .05)
E = T['eddie']; m.add(E, load(SND + 'pop.wav'), .3); m.add(E + .1, load(SND + 'levelup.wav'), .22); m.add(E, fade(chime(1.2, 1046.5), .3), .2)
m.add(T['msg'], load(SND + 'chirp.wav'), .25)
# groove after the message
b = .6; mel = [659.25, 783.99, 987.77, 783.99, 880.0, 783.99, 1174.66, 987.77]; i = 0
while True:
    t0 = T['msg'] + .3 + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck(82.41, .25), .28)
    if i % 4 == 2: m.add(t0, snare(), .14)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .1, (-.3, .3)[i % 2]); i += 1
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-press_audio_raw.wav'), out * .8, SR); print('ok')
