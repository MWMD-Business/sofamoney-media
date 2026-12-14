"""Sofa eats things 2 (14 Dec remake): the original soundtrack built in scene time, then varispeed-warped with the same WP
as index.html (tape slow-down on the phone gulp, quicker cave), a whoosh into the loop. Louder ASMR gulps and chews.
Original: The sofa that eats things (Sofa Money): crunchy, clinky ASMR, no voice.
Usage: audio.py -> out/sm-gulp2_audio_raw.wav (48 kHz stereo).
Outside: fabric rustle as the cushions part, the thing falls (remote clack / key jingle / phone buzz), a wet gulp and two chews.
The dive is a whoosh into the dark; inside, coins rain and clink, a thud on landing, the torch clicks on, a tense bed
and a little sound for each find. The scan pops price tags; the total lands with a drop into a groove and Eddie's pop.
The music cuts for the sofa's burp, the coin it spits out bounces, and the end card rides back in."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(g1=.25, g2=1.2, g3=2.1, dive=2.7, **{'in': 3.2}, land=4.55, c1=4.9, c2=5.7, c3=6.4, c4=7.1, c5=7.9, c6=8.8, back=9.7, scan=10.2,
         tg1=10.5, tg2=10.75, tg3=11.0, tg4=11.25, tg5=11.5, lock=11.75, ed=11.9, p1=12.35, out=13.2, burp=13.45, end=14.1, total=15.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
assert len(re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1))) == len(T)
D = T['total']; m = Mix(D); R = np.random.default_rng(21)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def snare(d=.14):
    t = t_(d); return bp(noise(d), 1200, 7000) * np.exp(-t * 28) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def clink(f, d=.12):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 32) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 48)) * (1 - np.exp(-t * 4000))
def rustle(d, seed):   # velvet rubbing: band noise with a slow scratchy wobble
    r = np.random.default_rng(seed); w = np.abs(np.sin(np.cumsum(r.uniform(8, 30, ix(d))) / SR * 2 * np.pi)) ** 2
    return bp(noise(d), 1800, 7000) * w * env(ix(d), .05, .1)
def gulp():            # wet click, then a low swallow sliding down
    t = t_(.34); x = np.sin(2 * np.pi * np.cumsum(55 + 200 * np.exp(-t * 9)) / SR) * env(len(t), .01, .12)
    c = bp(noise(.03), 600, 3000) * np.exp(-t_(.03) * 90); x[:len(c)] += c * 1.2
    return x + lp(noise(.34), 300) * np.exp(-t * 12) * .8
def chew(): t = t_(.12); return lp(noise(.12), 900) * np.exp(-t * 30) + np.sin(2 * np.pi * 85 * t) * np.exp(-t * 35) * .6
def fall(d=.55): t = t_(d); return bp(noise(d), 700, 4000) * (t / d) ** 2 * env(len(t), .02, .03)
def clack(): t = t_(.08); return bp(noise(.08), 1500, 5000) * np.exp(-t * 70) + np.sin(2 * np.pi * 640 * t) * np.exp(-t * 60) * .5
def buzz(d): t = t_(d); return np.sin(2 * np.pi * 150 * t) * (np.sin(2 * np.pi * 6 * t) > 0) * lp(np.sign(np.sin(2 * np.pi * 150 * t)), 600) * env(len(t), .01, .02)
def jingle(n, t0, g=.12):
    for j in range(n): m.add(t0 + R.uniform(0, .25), clink(R.uniform(3200, 6000), .14), g * R.uniform(.5, 1), R.uniform(-.4, .4))
def tick(): t = t_(.03); return bp(noise(.03), 3000, 9000) * np.exp(-t * 200)
def burp():            # a growly low saw with a wobble
    d = .55; t = t_(d); f = 95 + 25 * np.sin(2 * np.pi * 7 * t) - 30 * t
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (.6 + .4 * np.abs(np.sin(2 * np.pi * 23 * t)))
    return bp(x, 120, 1400) * env(len(t), .03, .2) + lp(noise(d), 250) * env(len(t), .02, .2) * .5
# --- room tone + tense bed until the total lands ---
m.add(0, lp(noise(D), 400) * .02, 1.0)
L = T['lock']; tb = t_(L); bE = np.interp(tb, [0, .02, T['in'], T['land'], L - .1, L], [0, .5, .5, 1, 1, 0])
bed = drone(L, 41.2) * .5 + heartbeat(80, 110, L) * .3
m.add(0, np.stack([bed * bE, bed * bE], 1), .45)
m.add(0, kick(1.2), .5); m.add(0, boom(.8, 45), .25)
# --- outside: three gulps ---
for k, g in enumerate((T['g1'], T['g2'], T['g3'])):
    m.add(g - .42, rustle(.4, k), .3, -.1)
    m.add(g - .55, fall(), .15, .15)
    if k == 0: m.add(g - .05, clack(), .3)
    if k == 1: jingle(6, g - .1, .12)
    if k == 2: m.add(g - .6, buzz(.75), .18)
    m.add(g + .02, gulp(), .9); m.add(g + .14, chew(), .5); m.add(g + .3, chew(), .4); m.add(g + .45, chew(), .25)
# --- the dive ---
m.add(T['dive'] - .3, rustle(.5, 9), .35)
m.add(T['dive'] - .05, fade(load(SND + 'whoosh.wav'), .2), .4)
m.add(T['dive'] + .1, fade(riser(T['in'] - T['dive'] - .1), .03), .2)
m.add(T['in'], fade(lp(noise(T['land'] - T['in']), 900) * np.linspace(.3, 1, ix(T['land'] - T['in'])), .05), .2)   # wind of the fall
for tl in (2.42, 2.6, 2.76, 2.9): m.add(T['in'] - 1.6 + tl, clink(R.uniform(2600, 3600), .25), .25, R.uniform(-.4, .4))
m.add(T['land'], thud(70), .6); m.add(T['land'], boom(.8, 42), .3); m.add(T['land'] + .35, click(), .25)   # torch on
# --- the finds ---
F = [T[k] for k in ('c1', 'c2', 'c3', 'c4', 'c5', 'c6')]
for i, c in enumerate(F):
    m.add(c - .04, fade(shimmer(.35), .1), .1); m.add(c, blip(880 * 2 ** (i / 6), .08), .12)
jingle(5, F[0]); jingle(7, F[1]); m.add(F[2], clink(2637, .6), .22)
for j in range(6): m.add(F[3] + j * .12, tick(), .2)
m.add(F[4], buzz(.5), .2); m.add(F[5], clack(), .35); m.add(F[5] + .15, clack(), .25)
m.add(T['back'], fade(load(SND + 'whoosh.wav'), .2), .35)
# --- scan ---
S = T['scan']
m.add(S, load(SND + 'nightvision.wav'), .4); m.add(S + .1, fade(scan_hum(L - S - .1), .3), .12)
for i, k in enumerate(('tg1', 'tg2', 'tg3', 'tg4', 'tg5')):
    t0 = T[k]; m.add(t0, load(SND + 'pop.wav'), .35); m.add(t0 + .03, blip(1046.5 * 2 ** (i / 6), .09), .2)
    for j in range(6 + 2 * i): m.add(t0 + .1 + j * .03, clink(R.uniform(2800, 4600), .1), .07, R.uniform(-.4, .4))
m.add(L - .8, fade(riser(.8), .05), .22)
m.add(L, kick(1.6), .8); m.add(L, boom(1.4, 44), .55); m.add(L + .02, load(SND + 'cash.wav'), .45); m.add(L, shimmer(1.2), .2)
m.add(T['ed'], load(SND + 'pop.wav'), .35); m.add(T['ed'] + .15, load(SND + 'levelup.wav'), .25)
b = 60 / 124; prog = [98.0, 82.41, 65.41, 73.42]; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
def groove(t0, t1, g=1.0):
    i = 0
    while t0 + i * b / 2 < t1 - .05:
        t = t0 + i * b / 2; bar = (i // 8) % 4
        if i % 2 == 0: m.add(t, kick(.9), .5 * g); m.add(t, pluck(prog[bar], .25), .4 * g)
        if i % 4 == 2: m.add(t, snare(), .3 * g)
        m.add(t + b / 4, hat(), .1 * g, .25); m.add(t, pluck(mel[i % 8], .25), .14 * g, (-.3, .3)[i % 2]); i += 1
groove(L, T['out']); m.add(L, fade(warm_pad(T['out'] - L, 196.0), .2), .15)
# --- back outside: music cuts, the sofa burps and spits a coin ---
m.add(T['out'], fade(load(SND + 'whoosh.wav'), .15), .2)
m.add(T['burp'], burp(), .8)
m.add(T['burp'] + .05, clink(2093, .3), .25)
for j, a in enumerate((.45, .62, .74, .82)): m.add(T['burp'] + .05 + a, clink(3000 + 300 * j, .15), .25 * .7 ** j)
m.add(T['end'], fade(chime(.8, 1318.5), .2), .15); m.add(T['end'], shimmer(.8), .12)
groove(T['end'], D, .8); m.add(T['end'], warm_pad(D - T['end'], 196.0), .12)
out = m.render(duck=.55, fade_out=.01); out = hp(out.T, 25).T
# --- time warp (same WP as index.html) ---
WP = {k: float(v) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const WP=\{([^}]*)\}', src).group(1))}
SEG = [(WP['v0'], WP['sa'], 1), (WP['sa'], WP['sb'], WP['ss']), (WP['sb'], WP['fa'], 1), (WP['fa'], WP['fb'], WP['fs']), (WP['fb'], WP['se'], 1)]
VEND = sum((e - f) / k for f, e, k in SEG); VT = VEND + WP['lp']
def st_of(v):
    if v >= VEND: return WP['v0'] - (VT - v)
    a = 0
    for f, e, k in SEG:
        d = (e - f) / k
        if v < a + d: return f + (v - a) * k
        a += d
tv = np.arange(int(round(VT * SR))) / SR; src_t = np.array([st_of(v) for v in tv[::48]]); src_t = np.interp(tv, tv[::48], src_t)
assert abs(st_of(0) - WP['v0']) < 1e-9 and abs(st_of(VT - 1e-9) - WP['v0']) < 1e-6
w = np.stack([np.interp(src_t * SR, np.arange(len(out)), out[:, c], left=0) for c in range(2)], 1)
lt = int(VEND * SR); n = int(.03 * SR); w[lt - n:lt] *= np.linspace(1, 0, n)[:, None]; w[lt:lt + n] *= np.linspace(0, 1, n)[:, None]   # declick the loop cut
wh = fade(load(SND + 'whoosh.wav'), .1)[:len(w) - lt + int(.1 * SR)]; w[lt - int(.1 * SR):lt - int(.1 * SR) + len(wh)] += .4 * wh[:, None]
out = w / np.max(np.abs(w)); out = np.tanh(1.9 * out) / np.tanh(1.9)
sf.write(str(OUT / 'sm-gulp2_audio_raw.wav'), out * .8, SR); print('video length', round(VT, 3))
print('ok')
