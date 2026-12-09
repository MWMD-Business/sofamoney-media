"""0% vs 100% coins inside a cushion (Sofa Money), no voice. -> out/sm-zero100_audio_raw.wav (48 kHz).
A chrome ball drops onto the cushion five times: soft fwump at 0%, more coin jingle each time, a hard crunch at 75%,
then at 100% the cushion bursts into a coin shower. A slow beat builds under the drops and the groove drops at the burst.
Ball contact times come from the same spring-damper physics as the picture (PHYS in index.html)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(s1=2.8, s2=5.6, s3=8.4, s4=11.2, i0=.9, i1=3.6, i2=6.4, i3=9.2, i4=12.5, eddie=13.4, q=14.4, len=17.0)
G, DH, K, C = 4.0, .45, [445, 1000, 2950, 11000, 40000], [19, 19, 21.7, 25, 30]
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline + physics as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
assert f'const G={G},DH={DH},K={K},C={C}'.replace(' ', '').replace('0.', '.') in src.replace(' ', ''), 'physics differs'
SEG = [0, T['s1'], T['s2'], T['s3'], T['s4']]; IMP = [T['i0'], T['i1'], T['i2'], T['i3'], T['i4']]
D = T['len']; m = Mix(D); R = np.random.default_rng(7); ix = lambda t: int(round(t * SR))

def contacts(k, until):   # (time, impact speed) each time the ball touches the cushion, same integrator as sim()
    fall = np.sqrt(2 * DH / G); pen, v, tt, out, inC, dt = 0.0, -G * fall, IMP[k], [(IMP[k], G * fall)], True, 1 / 1000
    while tt < until:
        a = -G
        if pen > 0: a += K[k] * pen - C[k] * v
        elif inC: inC = False
        if pen > 0 and not inC:
            inC = True
            if tt > IMP[k] + .01: out.append((tt, -v))
        v += a * dt; pen -= v * dt; tt += dt
    return out
assert contacts(0, SEG[1])[0] == (IMP[0], G * np.sqrt(2 * DH / G))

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
def fwump(soft):   # velvet squash: soft = 1 deep pillow, 0 hard
    d = .35 - .15 * (1 - soft); t = t_(d)
    return lp(noise(d), 300 + 900 * (1 - soft)) * np.exp(-t * (9 + 25 * (1 - soft))) * 2.2 + np.sin(2 * np.pi * np.cumsum(60 + 80 * np.exp(-t * 40)) / SR) * np.exp(-t * (8 + 20 * (1 - soft)))
def jingle(n, spread, g):   # coins shifting inside the cushion
    for _ in range(n):
        yield R.uniform(0, spread), clink(R.uniform(2600, 5200), R.uniform(.06, .14)), g * R.uniform(.4, 1), R.uniform(-.4, .4)

m.add(0, lp(noise(D), 400) * .02, 1.0)   # room tone
b = .7   # one beat; each segment is 4 beats
for k in range(4):
    s0 = SEG[k]
    if k: m.add(s0 - .25, load(SND + 'whoosh.wav')[:ix(.4)], .18, (-.3, .3)[k % 2]); m.add(s0, clink(1760, .1), .1)
    m.add(s0 + .05, load(SND + 'pop.wav'), .12)                                          # percent number pops
    for j in range(4):
        m.add(s0 + j * b, kick(.6 + .1 * k), .2 + .06 * k)
        if k >= 2: m.add(s0 + j * b + b / 2, hat(), .06 + .02 * k, .2)
    fall = np.sqrt(2 * DH / G); sw = fall + .1
    m.add(IMP[k] - sw, bp(noise(sw), 700, 3500) * np.linspace(0, 1, ix(sw)) ** 2, .12)    # air as the ball drops
    soft = 1 - k / 3
    for c, vel in contacts(k, SEG[k + 1] - .05):
        g = min(1, vel / (G * fall))
        if g < .06: continue
        m.add(c, fwump(soft), .5 * g); m.add(c, clink(3400 + 400 * k, .06), .05 * g * (k + 1))     # chrome tick on contact
        for dt_, x, gg, pan in jingle(int(4 * k * k * g), .08 + .05 * k, .05 + .02 * k): m.add(c + dt_, x, gg * g, pan)
    if k == 3: m.add(IMP[3], thud(55), .4); m.add(IMP[3], bp(noise(.12), 1500, 7000) * np.exp(-t_(.12) * 30), .2)   # crunch
# build into 100%: riser + snare roll, then a beat of silence before the hit
m.add(T['s4'], load(SND + 'pop.wav'), .14); m.add(T['s4'] - .25, load(SND + 'whoosh.wav')[:ix(.4)], .2)
m.add(T['s4'], fade(riser(IMP[4] - T['s4'] - .15), .05), .16)
for j in range(8): m.add(T['s4'] + .1 + j * (IMP[4] - T['s4'] - .3) / 8, snare(), .05 + .02 * j)
fall = np.sqrt(2 * DH / G); m.add(IMP[4] - fall - .1, bp(noise(fall + .1), 700, 3500) * np.linspace(0, 1, ix(fall + .1)) ** 2, .14)
B = IMP[4]   # BURST
m.add(B, boom(1.4, 42), .6); m.add(B, kick(1.2), .5); m.add(B, bp(noise(.5), 800, 5000) * np.exp(-t_(.5) * 8), .35)   # fabric rips
m.add(B, load(SND + 'cash.wav'), .3); m.add(B + .05, shimmer(1.5), .25)
for _ in range(260):   # coin shower raining down and settling on the floor
    t0 = B + .25 + R.gamma(2.0, .4); g = .1 * np.exp(-(t0 - B) * .9)
    if t0 < D - .2: m.add(t0, clink(R.uniform(2400, 6000), R.uniform(.05, .16)), g * R.uniform(.5, 1), R.uniform(-.8, .8))
for n in (1, 2, 3): m.add(B + n * np.pi / 7, clink(3200, .08), .12 * np.exp(-n * .7)); m.add(B + n * np.pi / 7, thud(90), .15 * np.exp(-n * .7))   # ball hops
# groove drops with the burst
mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
i = 0
while True:
    t0 = B + b / 2 + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck(98.0, .25), .28)
    if i % 4 == 2: m.add(t0, snare(), .14)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .11, (-.3, .3)[i % 2]); i += 1
E = T['eddie']; m.add(E, load(SND + 'pop.wav'), .3); m.add(E + .1, load(SND + 'levelup.wav'), .22); m.add(E, fade(chime(1.2, 1046.5), .3), .2)
m.add(T['q'], load(SND + 'chirp.wav'), .25); m.add(T['q'] + .6, clink(2093, .2), .1)
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-zero100_audio_raw.wav'), out * .8, SR); print('ok', [len(contacts(k, SEG[k + 1] - .05)) for k in range(4)])
