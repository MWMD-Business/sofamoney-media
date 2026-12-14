"""The last slice 2 (14 Dec remake of sm-slice: frame-0 crunch, slow-mo gold burst, coin-flood clinks, loop).
Original: The last slice (Sofa Money): ASMR knife through a velvet cushion, no voice.
Usage: audio.py -> out/sm-slice2_audio_raw.wav (48 kHz stereo).
Each cut: a crunchy foam slice (dense tiny grains), plus coin clinks or paper rustle for what is inside, a wooden tock as the
knife hits the board, a soft thump as the slice falls. A quiet riser under the last cut (metal scrape on gold), a breath of
silence, then the burst: boom, cash, a cascade of coins, Eddie's pop, and a short bright groove to the end."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(s1=.15, s2=1.25, s3=2.35, s4=3.45, burst=4.2, ed=4.4, tag=4.75, v0=.3, slo=3.9, sloE=4.55, sp=.4, loop=6.25, total=6.6)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
S = [T['s1'], T['s2'], T['s3'], T['s4']]; DOWN = [.42, .42, .42, .7]
assert re.search(r'const DOWN=\[\.42,\.42,\.42,\.7\]', src), 'DOWN differs from index.html'
VS = T['slo'] - T['v0']; VE = VS + (T['sloE'] - T['slo']) / T['sp']
def vt(st):   # scene time -> video time (index.html stOf, inverted)
    if st < T['slo']: return st - T['v0']
    if st < T['sloE']: return VS + (st - T['slo']) / T['sp']
    return VE + (st - T['sloE'])
assert abs(vt(T['sloE']) - VE) < 1e-9 and abs(vt(T['v0'])) < 1e-9
D = T['total']; m = Mix(D); R = np.random.default_rng(7)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def slow(x, k):   # pitch + stretch down by factor k (tape slow-mo)
    return resample_poly(x, int(round(100 / k)), 100)
def grains(d, rate, lo, hi, seed):   # crunchy foam: lots of tiny clicks
    r = np.random.default_rng(seed); out = np.zeros(ix(d)); n = int(d * rate)
    for _ in range(n):
        s = ix(r.uniform(0, d)); g = bp(noise(.004), lo, hi) * np.exp(-t_(.004) * 900) * r.uniform(.2, 1); out[s:s + len(g)] += g[:len(out) - s]
    return out * env(len(out), .03, .08)
def clink(f, d=.15):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 30) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 45)) * (1 - np.exp(-t * 4000))
def rustle(d, seed): return bp(noise(d), 2500, 9000) * (np.abs(np.sin(np.cumsum(np.random.default_rng(seed).uniform(10, 40, ix(d))) / SR * 2 * np.pi)) ** 2) * env(ix(d), .03, .1)
def tock(): t = t_(.12); return np.sin(2 * np.pi * 210 * t) * np.exp(-t * 45) + bp(noise(.12), 800, 3000) * np.exp(-t * 80) * .6
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def add(st, x, g, pan=0.):   # place a sound at SCENE time; inside slow-mo it is slowed too
    v = vt(st)
    if 0 <= v < T['loop']: m.add(v, slow(x, T['sp']) if T['slo'] <= st < T['sloE'] else x, g, pan)
m.add(0, lp(noise(D), 400) * .02, 1.0)
# frame 0: the knife is already sinking, so the crunch starts at once, with a tock on top
m.add(0, tock(), .5); m.add(0, kick(.8), .35)
fall = [s + d + .02 for s, d in zip(S, DOWN)]
for k, (s, d) in enumerate(zip(S, DOWN)):
    if k: add(s - .3, fade(bp(noise(.3), 300, 2500) * np.sin(np.pi * t_(.3) / .3) ** 2, .05), .08)
    g = grains(d, 3200, 1500, 7000, k); sk = max(0., T['v0'] - s)   # first cut starts mid-way
    m.add(max(0, vt(s)), g[ix(sk):], .6) if k < 3 else None
    if k < 3: m.add(max(0, vt(s)), (lp(noise(d), 600) * env(ix(d), .02, .05))[ix(sk):], .28)
    if k == 3:   # last cut runs into the slow-mo: build it in scene time and stretch the slow part
        n1 = ix(T['slo'] - s); a, b = g[:n1], g[n1:]; sq = lp(noise(d), 600) * env(ix(d), .02, .05)
        m.add(vt(s), a, .6); m.add(VS, slow(b, T['sp']), .6); m.add(vt(s), sq[:n1], .28); m.add(VS, slow(sq[n1:], T['sp']), .28)
        t = t_(d); scr = fade(np.sin(2 * np.pi * (1800 + 400 * t) * t) * bp(noise(d), 1500, 5000) * .6 * env(len(t), .1, .1), .1)
        m.add(vt(s + .2), scr[:n1 - ix(.2)], .2); m.add(VS, slow(scr[n1 - ix(.2):ix(d - .2)], T['sp']), .2)
    if k == 0:
        for j in range(3): add(s + R.uniform(.32, d), clink(R.uniform(3000, 4200), .1), .14, R.uniform(-.3, .3))
    if k == 1:
        for j in range(12): add(s + R.uniform(.1, d), clink(R.uniform(2600, 4800), .12), .15, R.uniform(-.4, .4))
    if k == 2:
        add(s + .05, rustle(d, 3), .38)
        for j in range(5): add(s + R.uniform(.1, d), clink(R.uniform(2600, 4200), .1), .1, R.uniform(-.4, .4))
    add(s + d, tock(), .55); add(fall[k] + .42, thud(75), .45); add(fall[k] + .42, lp(noise(.08), 1200) * np.exp(-t_(.08) * 40), .3)
# --- tension under the cuts, then the slow-mo drop: a long downward sweep, heartbeat, the deep burst ---
m.add(vt(2.6), fade(riser(VS - vt(2.6)), .05), .2)
t = t_(.6); m.add(VS - .05, np.sin(2 * np.pi * np.cumsum(900 * np.exp(-t * 5) + 60) / SR) * env(len(t), .01, .2) * .5 + lp(noise(.6), 2000) * env(len(t), .01, .3) * .3, .35)   # time slows
m.add(VS, lp(noise(VE - VS), 180) * env(ix(VE - VS), .2, .3), .25)
for b in np.arange(VS + .2, VE, .55): m.add(b, thud(48), .45)
B = vt(T['burst'])
m.add(B, slow(kick(1.6), .6), .8); m.add(B, boom(2.2, 34), .7); m.add(B, fade(chime(1.6, 523.25), .4), .3); m.add(B, shimmer(1.6), .25)
for j in range(14): m.add(B + R.uniform(.05, VE - B), slow(clink(R.uniform(2400, 4200), .15), T['sp']), .1, R.uniform(-.6, .6))
m.add(VE - .25, fade(riser(.25), .02), .2)   # speed ramps back up
# --- the coin flood lands: one clink per coin on its first landing, a softer one on the bounce (same maths as index.html) ---
h2 = lambda x, y: (lambda s: s - np.floor(s))(np.sin(x * 127.1 + y * 311.7) * 43758.5453)
hs = lambda a, b=0: h2(a * 1.37 + .11, b * 2.11 + .37)
for i in range(90):
    vy = hs(i, 2) * .6 + .5; d0 = hs(i, 7) * .5; fy = .00125 + (i % 5) * .0005; G = 2
    tl = (vy + np.sqrt(vy * vy + 4 * G * (.09 - fy))) / (2 * G); vb = .28 * (2 * G * tl - vy)
    f = R.uniform(2600, 5200); p = R.uniform(-.6, .6)
    add(T['burst'] + d0 + tl, clink(f, .12), .11, p); add(T['burst'] + d0 + tl + 2 * vb / G, clink(f * 1.05, .08), .05, p)
add(T['burst'] + .05, rustle(1.0, 9), .2)
m.add(VE + .02, load(SND + 'cash.wav'), .3)
add(T['ed'], load(SND + 'pop.wav'), .35); m.add(vt(T['ed']) + .4, load(SND + 'levelup.wav'), .2)
bt = 60 / 124; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
for i in range(40):
    t0 = VE + i * bt / 2
    if t0 > T['loop'] - .05: break
    if i % 2 == 0: m.add(t0, kick(.9), .45); m.add(t0, pluck(98.0 if (i // 8) % 2 == 0 else 110.0, .25), .35)
    m.add(t0 + bt / 4, hat(), .1, .25); m.add(t0, pluck(mel[i % 8], .25), .14, (-.3, .3)[i % 2])
m.add(VE, warm_pad(T['loop'] - VE, 196.0), .15)
# --- loop: a whoosh back to the whole cushion, the knife comes in and the first crunch starts (it continues as frame 0) ---
L = T['loop']; m.add(L - .08, fade(load(SND + 'whoosh.wav'), .1)[:ix(D - L + .08)], .35)
g0 = grains(T['v0'] + .5, 3200, 1500, 7000, 0); m.add(L + (D - L) - (T['v0'] - T['s1']), g0[:ix(T['v0'] - T['s1'])], .6)
out = m.render(duck=.55, fade_out=.005); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(1.8 * out) / np.tanh(1.8)
sf.write(str(OUT / 'sm-slice2_audio_raw.wav'), out * .8, SR)
print('ok', D)
