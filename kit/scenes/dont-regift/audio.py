"""Sound for 'Don't Regift That' (Sofa Money reel). All music + effects synthesised here, plus the Sofa Money
sound pack (kit/sounds). Structure copied from scenes/hidden-room/audio.py. Writes out/dont-regift_audio_raw.wav (48 kHz stereo).
Run from anywhere: python scenes/dont-regift/audio.py"""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent
KIT = HERE.parents[1]
OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import SR, t_, env, bp, lp, hp, noise, boom, riser, shimmer, thud
from scipy.signal import resample_poly

D = 15.0; N = int(round(D * SR))
R = np.random.default_rng(1450)
# timeline (matches index.html)
CUTB, F1, F2, F3, FREEZE, CUTC = 2.7, 2.85, 3.45, 4.05, 4.5, 5.7
LID0, TAG, COUNT1, ED, GRAB0, GRAB1, LIFT1, ENDIN = 1.0, 6.4, 7.3, 6.9, 9.15, 9.45, 9.95, 11.1
VO = {'n1': .12, 'm1': 2.82, 'n2': 4.98, 'n3': 5.95, 'm2': 9.5, 'n4': 11.3}

mus = np.zeros((N, 2)); fx = np.zeros((N, 2)); vox = np.zeros(N)

def st(x, pan=0.0):
    if x.ndim == 2: return x
    return np.stack([x * np.cos((pan + 1) * np.pi / 4) * 1.414, x * np.sin((pan + 1) * np.pi / 4) * 1.414], 1)
def put(buf, t, x, g=1.0, pan=0.0):
    if buf.ndim == 2: x = st(x, pan)
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    e = min(len(buf), i + len(x))
    if e > i: buf[i:e] += x[:e - i] * g
def load(p, sr_to=SR):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    if sr != sr_to: x = resample_poly(x, sr_to, sr)
    return x
def fade(x, a=.004, r=.03):
    x = x.copy(); na = max(1, int(a * SR)); nr = max(1, int(r * SR)); x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- instruments ----------------
def celesta(m, d=.9, vel=1.0):   # music-box / celesta (FM bell, quick decay)
    f = mtof(m); t = t_(d); I = 1.8 * np.exp(-t * 9)
    x = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * 4.0 * t)) * np.exp(-t * 3.6)
    x += np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 7) * .25
    return fade(x * vel * .22, .001, .05)
def ep(f, d, vel=1.0):
    t = t_(d); I = 1.6 * np.exp(-t * 5) * vel + .22
    x = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * t)) * np.exp(-t * 1.0)
    x *= 1 + .16 * np.sin(2 * np.pi * 4.2 * t)
    return fade(x * vel, .003, .12)
def chord(notes, d, vel=1.0, spread=.014):
    out = np.zeros(int(round((d + spread * len(notes)) * SR)))
    for i, m in enumerate(notes):
        x = ep(mtof(m), d, vel * (.88 + .24 * R.random())); s = int(i * spread * SR); out[s:s + len(x)] += x
    return lp(out, 3400) * .2
def pad(notes, d, cut=1600):
    t = t_(d); x = np.zeros(len(t))
    for m in notes:
        for det in (-.12, .12):
            ph = 2 * np.pi * mtof(m + det) * t + R.random() * 6
            x += (2 * ((ph / (2 * np.pi)) % 1) - 1) * .06
    return lp(x, cut) * env(len(t), .35, .6, 2)
def kick(p=1.0):
    d = .42; t = t_(d); f = 44 + 120 * np.exp(-t * 30); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    c = hp(noise(.012), 1800) * np.exp(-t_(.012) * 380) * .45 * p; x[:len(c)] += c
    return np.tanh(x * 1.7) * .85
def softkick(): return lp(kick(.3), 900) * .8
def clap():
    d = .3; x = np.zeros(int(d * SR))
    for k, off in enumerate([0, .012, .024]):
        n = bp(noise(.25), 900, 6000) * np.exp(-t_(.25) * (70 if k < 2 else 16)); i = int(off * SR); m = min(len(n), len(x) - i); x[i:i + m] += n[:m]
    return x * .55
def hat(o=False):
    d = .28 if o else .055; return hp(noise(d), 7200, 4) * np.exp(-t_(d) * (11 if o else 85)) * .33
def sub(m, d):
    t = t_(d); f = mtof(m) * (1 + .9 * np.exp(-t * 45)); x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return fade(np.tanh(x * 2.0 * np.exp(-t * (1.2 / max(d, .2)))), .002, .04) * .62
def bell(m, d=.7, vel=1.0):
    f = mtof(m); t = t_(d); I = 2.6 * np.exp(-t * 7)
    return fade(np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t * 4.5) * vel * .22, .001, .05)
def jingle(v=1.0):   # one shake of sleigh bells
    d = .22; out = np.zeros(int(round(d * SR)))
    for k in range(4):
        t = t_(d - k * .012); x = np.zeros(len(t))
        for f in R.uniform(4800, 10500, 6): x += np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t * R.uniform(22, 40))
        x += hp(noise(len(t) / SR), 6000) * np.exp(-t * 60) * .8
        i = int(k * .012 * SR); out[i:i + len(x)] += x * R.uniform(.5, 1)
    return fade(out * .06 * v, .001, .04)
def crash(d=2.2):
    t = t_(d); x = hp(noise(d), 4500, 2) * np.exp(-t * 2.2) * .5
    for k in range(10): x += np.sin(2 * np.pi * R.uniform(3000, 9000) * t + R.random() * 6) * np.exp(-t * 3) * .02
    return x
def whoosh(d=.5, up=True):
    t = t_(d); n = noise(d); out = np.zeros(len(t)); seg = int(.01 * SR)
    for i in range(0, len(t) - seg, seg):
        u = i / len(t); fc = 400 + (5000 if up else 3000) * (u if up else 1 - u)
        out[i:i + seg] = bp(n[i:i + seg + 200], fc * .6, min(fc * 1.6, 20000))[:seg]
    return out * np.sin(np.linspace(0, np.pi, len(t))) ** 1.5 * .9
def rev_cymbal(d=.7): return crash(d)[::-1] * np.linspace(0, 1, int(round(d * SR))) ** 1.5
def coin(f0, a=1.0):
    d = .55; t = t_(d); x = np.zeros(len(t))
    for r, k, g in [(1, 9, 1), (2.76, 14, .7), (5.4, 22, .45), (8.93, 30, .3)]:
        x += np.sin(2 * np.pi * f0 * r * t + R.random() * 6) * np.exp(-t * k) * g
    return x * .16 * a
def crackles(d, rate, lo=1500, hi=9000):   # paper: many tiny clicks
    x = np.zeros(int(round(d * SR)))
    for _ in range(int(d * rate)):
        i = R.integers(0, len(x) - 400); L = R.integers(40, 300)
        x[i:i + L] += noise(L / SR) * np.exp(-np.arange(L) / (L / 4)) * R.uniform(.1, 1)
    return bp(x, lo, hi)
def rip(d=.65):   # paper tearing: dense crackle + band noise that rises, ends in a snap
    t = t_(d); x = crackles(d, 900) * .9 + bp(noise(d), 1200, 7000) * .25 * (np.sin(np.linspace(0, 1, len(t)) * 40) * .3 + .7)
    x *= np.minimum(1, t / .03) * (.6 + .4 * t / d); x[-int(.04 * SR):] *= np.linspace(1, 0, int(.04 * SR))
    snap = hp(noise(.03), 2500) * np.exp(-t_(.03) * 120) * 1.4; x[-len(snap):] += snap
    return x * .55
def crinkle(d=.5): return crackles(d, 300, 1800, 9000) * env(int(round(d * SR)), .03, .2) * .45 + bp(noise(d), 2000, 6000) * env(int(round(d * SR)), .1, .2) * .05
def fwump():
    d = .45; t = t_(d); x = lp(noise(d), 700) * np.sin(np.linspace(0, np.pi, len(t))) ** 2 * .6
    return x + np.sin(2 * np.pi * (90 - 40 * t) * t) * np.exp(-t * 9) * .4
def puff(d=.8): return lp(noise(d), 1200) * env(int(round(d * SR)), .05, .6) * .25
def pop_up():
    d = .2; t = t_(d); f = 300 + 1400 * (1 - np.exp(-t * 25)); return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12) * .4, .001, .03)

# ---------------- HOOK (0 - 2.7): spooky music box in D minor + sleigh bells ----------------
B = .5  # 120 bpm
mel = [(0.0, 74, .9), (.25, 77, .7), (.5, 81, .8), (.75, 79, .6), (1.0, 77, .8), (1.25, 76, .6), (1.5, 74, .9), (2.0, 73, .7), (2.25, 74, .9)]
for t, m, v in mel: put(mus, t, celesta(m, 1.0, v), 1.0, .15)
put(mus, 0.0, pad([50, 53, 57, 62], 2.75, 1400), .9)
put(mus, 0.0, sub(38, 1.4), .5); put(mus, 1.5, sub(37, 1.2), .5)
for k in range(6):
    t = k * B; put(mus, t, softkick(), .65)
    put(mus, t + .25, jingle(.9), 1.0, -.3)
# "worst present" sad two-note when the camera shows
put(mus, 1.55, celesta(69, 1.0, 1.0), .9); put(mus, 1.85, celesta(68, 1.4, 1.0), .9)

# ---------------- MOM RE-WRAPS (2.7 - 4.5): perkier, tense, building ----------------
G = CUTB
for k in range(4):
    t = G + k * B
    if t >= FREEZE: break
    put(mus, t, softkick(), .8); put(mus, t + .25, jingle(1.0), 1.0, .3)
    for h in (0, .25): put(mus, t + h + .125, hat(), .3, -.2)
mel2 = [(0, 74), (.25, 76), (.5, 77), (.75, 79), (1.0, 81), (1.25, 82), (1.5, 81), (1.75, 79)]
for t, m in mel2: put(mus, G + t, celesta(m, .6, .75), .85, .1)
put(mus, G, pad([46, 50, 53, 57], 1.85, 1700), .8); put(mus, G, sub(34, .9), .5); put(mus, G + 1.0, sub(33, .8), .5)
put(fx, G + .6, riser(1.2), .18)
# record scratch made from the music itself, then hard silence
i0 = int(FREEZE * SR)
snip = mus[int((FREEZE - .34) * SR):i0].mean(1).copy()
mus[i0:int(CUTC * SR)] *= 0

# ---------------- DROP (5.7 - 9.15): gold groove with sleigh bells ----------------
G0 = CUTC
prog = [(G0, 38, [57, 60, 62, 65]), (G0 + 1.0, 34, [57, 58, 62, 65]), (G0 + 2.0, 36, [55, 60, 64, 67]), (G0 + 3.0, 33, [57, 61, 64, 67])]
for t, b, ch in prog:
    put(mus, t, chord(ch, 1.05, .9), 1.2); put(mus, t, pad(ch, 1.05, 2200), .5)
    put(mus, t, sub(b, .45), 1.0); put(mus, t + .75, sub(b, .2), .8)
for k in range(7):
    t = G0 + k * B
    if t >= GRAB0: break
    put(mus, t, kick(), 1.0)
    if k % 2 == 1: put(mus, t, clap(), .9)
    put(mus, t + .25, jingle(1.1), 1.0, .25)
    for h in (.125, .375): put(mus, t + h, hat(), .3, -.25)
arp = [[74, 77, 81, 86], [74, 77, 82, 86], [72, 76, 79, 84], [73, 76, 81, 85]]
for bi, (t, _, _) in enumerate(prog[:3]):
    for s in range(8): put(mus, t + s * .125, bell(arp[bi][s % 4], .35, .55 if s % 2 else .8), .5, .35 if s % 2 else -.35)
put(mus, COUNT1, crash(2.0), .45)

# ---------------- SNATCH (9.15 - 11.1): tape-stop, then a cheeky little music box under Mom ----------------
g0 = int(GRAB1 * SR); L = int(.35 * SR)
seg = mus[g0:g0 + L].copy(); rate = np.linspace(1, .15, L); pos = np.cumsum(rate); pos = pos[pos < L - 1]
ts = np.stack([np.interp(pos, np.arange(L), seg[:, c]) for c in (0, 1)], 1) * np.linspace(1, 0, len(pos))[:, None]
mus[g0:] = 0; mus[g0:g0 + len(ts)] += ts
for t, m in [(10.05, 74), (10.3, 78), (10.55, 81), (10.8, 79)]: put(mus, t, celesta(m, .7, .6), .7)

# ---------------- END CARD (11.1 - 15.0): warm D major cadence ----------------
cad = [(ENDIN + .1, 31, [55, 59, 62, 67], 1.0), (ENDIN + 1.1, 33, [57, 61, 64, 69], .9), (ENDIN + 2.0, 38, [57, 62, 66, 69, 74], 1.9)]
for t, b, ch, d in cad:
    put(mus, t, chord(ch, d + .05, .8), 1.0); put(mus, t, pad(ch, d + .05, 2000), .5); put(mus, t, sub(b, d), .7)
for k in range(6): put(mus, ENDIN + .1 + k * .5, softkick(), .6)
for k in range(3): put(mus, ENDIN + .35 + k * .5, jingle(.8), .9, .2)   # bells stop before 'link in bio'
for s, m in enumerate([74, 78, 81, 86, 90]): put(mus, 14.82 + s * .03, bell(m, .3, .8), .5)   # after the last word
put(fx, 14.82, shimmer(.18), .2)

# ---------------- SOUND EFFECTS ----------------
put(fx, 0.0, boom(1.4, 38), .35)
put(fx, 0.0, rip(.68), 1.0, .2)                                     # frame 0: the paper rip
put(fx, LID0, fwump(), .8); put(fx, LID0 + .05, thud(60), .3)
put(fx, LID0 + .12, puff(.9), .8)                                    # dust puff
put(fx, CUTB - .08, load(SND + 'whoosh.wav'), .45, .3)
for w in (F1, F2, F3): put(fx, w, crinkle(.5), 1.0, (-.3 if w == F1 else .3 if w == F2 else 0))
# record scratch (DJ back-and-forth on the music), hidden-room method
d = .42; tt = t_(d)
pos = np.where(tt < .09, .12 + 2.0 * tt, np.where(tt < .21, .30 - 2.2 * (tt - .09), .036 + 1.2 * (tt - .21) * np.exp(-(tt - .21) * 5)))
rate = np.abs(np.gradient(pos)) * SR
scr = np.interp(np.clip(pos * SR, 0, len(snip) - 1), np.arange(len(snip)), snip)
scr = bp(scr, 250, 5000) * 2.2 + bp(noise(d), 1200, 4000) * .04 * rate
scr = fade(scr, .002, .06); scr = scr / (np.max(np.abs(scr)) + 1e-9) * .9
put(fx, FREEZE, scr, .95)
put(fx, CUTC - .55, rev_cymbal(.55), .4)
put(fx, CUTC, load(SND + 'nightvision.wav'), .9)                     # sound pack: night vision -> scan mode
put(fx, CUTC, boom(2.0, 40), .55)
put(fx, CUTC + .05, load(SND + 'scanbeep.wav'), .5)
put(fx, TAG, load(SND + 'pop.wav'), .8); put(fx, TAG + .02, bell(93, .6, 1.0), .7)
for k in range(10): put(fx, TAG + k * .09, coin(2600 + k * 90, .45), .6, (k % 2 - .5) * .4)   # counter ticks
c = load(SND + 'cash.wav'); put(fx, COUNT1, fade(c[:int(.36 * SR)], .001, .12), .9)          # sound pack: cash register
put(fx, ED, pop_up(), .8); put(fx, ED + .05, bell(98, .7, .9), .6, -.3)                     # Euro Eddie pops out
put(fx, GRAB0, whoosh(.35, True), .45, .4); put(fx, GRAB1, crinkle(.25), .7); put(fx, GRAB1 + .05, whoosh(.45, True), .5, .5)
put(fx, ENDIN - .03, load(SND + 'chirp.wav'), .8)                    # sound pack: walkie chirp on the end card

# ---------------- VOICE ----------------
for k, t in VO.items():
    x = hp(load(str(HERE / 'vo' / f'{k}.wav')), 70)
    sp_ = x[np.convolve(np.abs(x), np.ones(480) / 480, 'same') > np.max(np.abs(x)) * .03]
    x = x / (np.sqrt((sp_ ** 2).mean()) + 1e-9) * .15
    x = np.tanh(x * 1.4) / 1.4
    put(vox, t, x, 1.0)

# ---------------- MIX ----------------
e = lp(np.abs(vox), 9, 1); e = np.clip(e / (np.max(e) + 1e-9) * 5, 0, 1)
sh = int(.06 * SR); e = np.concatenate([e[sh:], np.zeros(sh)])
duck = 1 - .72 * lp(e, 6, 1).clip(0, 1)
duck[int(12.8 * SR):] = np.minimum(duck[int(12.8 * SR):], 1 - .85 * lp(e, 6, 1).clip(0, 1)[int(12.8 * SR):])   # clear 'link in bio'
mg = np.ones(N); mg[int(12.6 * SR):int(14.82 * SR)] = .35   # music way down under 'Sofa Money. Link in bio.'
bed = (mus * .55 * mg[:, None] + fx * .7) * duck[:, None]
mix = bed + st(vox) * .72
mix = np.tanh(mix * 1.15) / 1.15
mix = hp(mix.T, 28).T
mix /= np.max(np.abs(mix)) + 1e-9
assert mix.shape == (N, 2) and np.isfinite(mix).all()
sf.write(str(OUT / 'dont-regift_audio_raw.wav'), mix * .89, SR)
print('ok', mix.shape, D)
