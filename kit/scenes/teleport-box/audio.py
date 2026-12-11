"""Sound for 'The Teleport Box' (Sofa Money). All music + effects synthesised here, plus the Sofa Money sound pack
(sounds/). Writes out/teleport-box_audio_raw.wav (48 kHz stereo). Run from anywhere: python scenes/teleport-box/audio.py
Dark sci-fi pulse + box hum under the hook; each shove: whoosh, clunk, suction, zap, then the phone ping + coin.
Record scratch made from its own music, dead silence, light switch, kitchen room tone. Night vision into the gold
scan groove, scan pops, cash on the total, Eddie's pop, walkie chirp on the end card. Times are read from index.html."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]
OUT = KIT / 'out'; OUT.mkdir(exist_ok=True); SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import SR, t_, env, bp, lp, hp, noise, rain, boom, riser, shimmer, click, thud
from scipy.signal import resample_poly

src = (HERE / 'index.html').read_text(encoding='utf-8')
T = {k: float(v) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1))}
m_ = re.search(r'IN=\[([^\]]*)\],OVER=\[([^\]]*)\],PUSH=\[([^\]]*)\]', src)
IN, OVER, PUSH = [[float(x) for x in g.split(',')] for g in m_.groups()]
GONE = [T['g1'], T['g2'], T['g3']]; PING = [T['p1'], T['p2'], T['p3']]; POPS = [T['s1'], T['s2'], T['s3']]
SCAN = T['scan0'] + .35   # the scan wave + HUD start here (index.html)
D = T['len']; N = int(round(D * SR))
R = np.random.default_rng(380)
VO = {'n1': .05, 'n2': 4.95, 'n3': 7.95, 'n4': 9.5, 'e1': T['bub'], 'n5': T['endIn'] + .1}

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
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, a=.004, r=.03):
    x = x.copy(); na = max(1, int(a * SR)); nr = max(1, int(r * SR)); x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- instruments (from hidden-room) ----------------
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
def kick(p=1.0):
    d = .42; t = t_(d); f = 44 + 120 * np.exp(-t * 30); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    c = hp(noise(.012), 1800) * np.exp(-t_(.012) * 380) * .45 * p; x[:len(c)] += c
    return np.tanh(x * 1.7) * .85
def clap():
    d = .3; x = np.zeros(int(d * SR))
    for k, off in enumerate([0, .012, .024]):
        n = bp(noise(.25), 900, 6000) * np.exp(-t_(.25) * (70 if k < 2 else 16)); i = int(off * SR); m = min(len(n), len(x) - i); x[i:i + m] += n[:m]
    return x * .55
def hat(o=False):
    d = .28 if o else .055; return hp(noise(d), 7200, 4) * np.exp(-t_(d) * (11 if o else 85)) * .33
def sub(m, d):
    t = t_(d); f = mtof(m) * (1 + .9 * np.exp(-t * 45)); x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    x = np.tanh(x * 2.0 * np.exp(-t * (1.2 / max(d, .2)))); return fade(x, .002, .04) * .62
def bell(m, d=.7, vel=1.0):
    f = mtof(m); t = t_(d); I = 2.6 * np.exp(-t * 7)
    return fade(np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t * 4.5) * vel * .22, .001, .05)
def pad(notes, d, cut=1600):
    t = t_(d); x = np.zeros(len(t))
    for m in notes:
        for det in (-.12, .12):
            ph = 2 * np.pi * mtof(m + det) * t + R.random() * 6
            x += (2 * ((ph / (2 * np.pi)) % 1) - 1) * .06
    return lp(x, cut) * env(len(t), .35, .6, 2)
def crash(d=2.2):
    t = t_(d); return hp(noise(d), 4500, 2) * np.exp(-t * 2.2) * .5
def whoosh(d=.5, up=True):
    t = t_(d); n = noise(d); out = np.zeros(len(t)); seg = int(.01 * SR)
    for i in range(0, len(t) - seg, seg):
        u = i / len(t); fc = 400 + (5000 if up else 3000) * (u if up else 1 - u)
        out[i:i + seg] = bp(n[i:i + seg + 200], fc * .6, min(fc * 1.6, 20000))[:seg]
    return out * np.sin(np.linspace(0, np.pi, len(t))) ** 1.5 * .9
def coin(f0, a=1.0):
    d = .55; t = t_(d); x = np.zeros(len(t))
    for r, k, g in [(1, 9, 1), (2.76, 14, .7), (5.4, 22, .45), (8.93, 30, .3)]:
        x += np.sin(2 * np.pi * f0 * r * t + R.random() * 6) * np.exp(-t * k) * g
    return x * .16 * a
def saw_pluck(m, d=.22, cut=2200):
    t = t_(d); ph = (mtof(m) * t) % 1; x = (2 * ph - 1) + (2 * ((mtof(m) * 1.007 * t) % 1) - 1)
    return lp(x * np.exp(-t * 11), cut) * .12
# ---------------- sci-fi sounds ----------------
def hum(d):   # the box: mains-style hum + slow shimmering overtones
    t = t_(d); x = np.sin(2 * np.pi * 55 * t) * .5 + np.sin(2 * np.pi * 110 * t) * .3 + np.sin(2 * np.pi * 165.4 * t) * .12
    x += bp(noise(d), 2000, 6000) * .03 * (1 + np.sin(2 * np.pi * .7 * t))
    x += np.sin(2 * np.pi * (880 + 30 * np.sin(2 * np.pi * .3 * t)) * t) * .025
    return x * (1 + .2 * np.sin(2 * np.pi * 3.1 * t))
def clunk():   # the item hits the rim
    t = t_(.3); x = np.sin(2 * np.pi * 140 * t) * np.exp(-t * 30) + bp(noise(.3), 300, 2500) * np.exp(-t * 45) * .7
    return x * .8
def suck(d):   # downward suction
    t = t_(d); f = 900 * np.exp(-t * 4) + 60; x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .4
    x += bp(noise(d), 200, 3000) * (t / d) ** 1.5 * .6
    return x * np.minimum(1, t / .03)
def zap(d=.9):   # teleport flash
    t = t_(d); f = 2400 * np.exp(-t * 9) + 90; x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.5) * .6
    x += hp(noise(d), 3000) * np.exp(-t * 14) * .5
    for k in (1, 1.5, 2.01): x += np.sin(2 * np.pi * 330 * k * t) * np.exp(-t * 5) * .08
    return x
def ping():    # phone notification: two soft tones
    out = np.zeros(int(.7 * SR))
    for i, (m, a) in enumerate([(88, 1.0), (95, .8)]):
        t = t_(.55); x = (np.sin(2 * np.pi * mtof(m) * t) + .25 * np.sin(4 * np.pi * mtof(m) * t)) * np.exp(-t * 7) * a
        s = int(i * .09 * SR); out[s:s + len(x)] += fade(x, .002, .05)
    return out * .35
def switch():   # light switch: two plastic clicks
    x = np.zeros(int(.12 * SR))
    for o, a in ((0, 1), (.018, .6)):
        c = bp(noise(.02), 1500, 7000) * np.exp(-t_(.02) * 260) * a; i = int(o * SR); x[i:i + len(c)] += c
    return x

# ---------------- MUSIC 1: dark sci-fi pulse (0 -> scratch) ----------------
B = .5   # 120 bpm
SCR = T['scratch']
arp = [50, 53, 57, 60, 57, 53, 62, 57]     # D minor
roots = [(0, 38), (2, 34), (4, 36), (6, 33)]   # D, Bb, C, A (bars of 2 s)
t0 = 0.0
while t0 < SCR - .05:
    bar = int(t0 // 2) % 4; root = roots[bar][1]
    for s in range(8):
        tt = t0 + s * .25
        if tt >= SCR: break
        put(mus, tt, saw_pluck(arp[s] + (0 if bar % 2 == 0 else -2), .22), .9, (-.35, .35)[s % 2])
        if s % 2 == 0: put(mus, tt, sub(root, .22), .7)
        put(mus, tt + .125, hat(), .25, .2)
    for b_ in range(4):
        tt = t0 + b_ * B
        if tt < SCR and t0 >= 1.0: put(mus, tt, kick(), .75)
        if b_ % 2 == 1 and tt < SCR and t0 >= 2.0: put(mus, tt, clap(), .45)
    t0 += 2.0
put(mus, 0, pad([50, 53, 57, 62], SCR + .2, 1200), .55)
# hard stop at the scratch (dead silence after)
i0 = int(SCR * SR); snip = mus[int((SCR - .34) * SR):i0].mean(1).copy(); mus[i0:] *= 0

# ---------------- MUSIC 2: gold scan groove (SCAN -> endIn) + end cadence ----------------
G0 = SCAN
prog = [(G0, 41, [53, 56, 60, 65]), (G0 + 1.0, 37, [53, 56, 61, 65]), (G0 + 2.0, 44, [56, 60, 63, 68]), (G0 + 3.0, 39, [55, 58, 63, 67])]
for t, b, ch in prog:
    if t >= T["endIn"] - .4: break
    d = min(1.05, T['endIn'] - t + .05)
    put(mus, t, chord(ch, d, .9), 1.2); put(mus, t, pad(ch, d, 2200), .55)
    put(mus, t, sub(b, .45), 1.0); put(mus, t + .75, sub(b, .2), .85)
for k in range(int((T['endIn'] - G0) / B)):
    t = G0 + k * B
    put(mus, t, kick(), 1.0)
    if k % 2 == 1: put(mus, t, clap(), .9)
    put(mus, t + .25, hat(True), .45, .2)
arp2 = [[65, 68, 72, 77], [65, 68, 73, 77], [68, 72, 75, 80], [67, 70, 75, 79]]
for bi, (t, _, _) in enumerate(prog):
    for s in range(8):
        if t + s * .125 < T['endIn'] - .05: put(mus, t + s * .125, bell(arp2[bi][s % 4], .35, .55 if s % 2 else .8), .5, .35 if s % 2 else -.35)
E = T['endIn']
cad = [(E + .1, 37, [53, 56, 61, 65], 1.4), (E + 1.5, 39, [55, 58, 63, 67], 1.0), (E + 2.5, 44, [56, 60, 63, 68, 72], 1.8)]
for t, b, ch, d in cad:
    put(mus, t, chord(ch, d + .05, .8), 1.0); put(mus, t, pad(ch, d + .05, 1800), .5); put(mus, t, sub(b, d), .7)
for k in range(8): put(mus, E + .1 + k * .5, kick(), .45)
for s, m in enumerate([68, 72, 75, 80, 84]): put(mus, E + 2.5 + s * .08, bell(m, .9, .9), .5)

# ---------------- EFFECTS ----------------
put(fx, 0.0, boom(1.6, 38), .45)                       # frame-0 hit
hb = hum(SCR); hb *= np.concatenate([np.ones(len(hb) - 2400), np.linspace(1, 0, 2400)])
put(fx, 0.0, hb, .22)
for i in range(3):
    if IN[i] > 0: put(fx, IN[i], whoosh(.45, True), .35, -.3)
    put(fx, OVER[i] + .12, clunk(), .55)                     # lands on the rim
    put(fx, PUSH[i] - .02, load(SND + 'whoosh.wav'), .4, -.1)  # the shove
    put(fx, PUSH[i], suck(GONE[i] - PUSH[i] + .1), .5)
    put(fx, GONE[i], zap(), .75); put(fx, GONE[i], boom(1.0, 46), .4)
    put(fx, GONE[i] + .3, whoosh(.3, False), .2, -.4)          # hand pulls back
    put(fx, PING[i], ping(), .9, .35); put(fx, PING[i] + .05, coin(2800 + 300 * i, .9), .7, .35)
# record scratch made from the music itself
d = .38; tt = t_(d)
pos = np.where(tt < .09, .12 + 2.0 * tt, np.where(tt < .21, .30 - 2.2 * (tt - .09), .036 + 1.2 * (tt - .21) * np.exp(-(tt - .21) * 5)))
rate = np.abs(np.gradient(pos)) * SR
scr = np.interp(np.clip(pos * SR, 0, len(snip) - 1), np.arange(len(snip)), snip)
scr = bp(scr, 250, 5000) * 2.2 + bp(noise(d), 1200, 4000) * .04 * rate
scr = fade(scr, .002, .06); scr = scr / (np.max(np.abs(scr)) + 1e-9) * .9
put(fx, SCR, scr, .95)
# lights on: switch, a dull cardboard tap, kitchen room tone + rain from here on
put(fx, T['rev'] - .02, switch(), .9); put(fx, T['rev'] + .05, thud(95) * .5, .35)
rt_ = lp(noise(D - T['rev']), 180) * .5 + np.sin(2 * np.pi * 50 * t_(D - T['rev'])) * .05
put(fx, T['rev'], rt_ * np.minimum(1, t_(D - T['rev']) / .3), .06)
rb_ = rain(D, .7); rb_ = np.stack([rb_, np.roll(rb_, 1100)], 1)
g = np.zeros(N); a = int(T['rev'] * SR); g[a:] = np.minimum(1, np.arange(N - a) / (.6 * SR)); fx += rb_ * g[:, None] * .045
rb2 = rain(SCR, .5); put(fx, 0, np.stack([rb2, np.roll(rb2, 900)], 1) * np.linspace(1, .6, len(rb2))[:, None], .025)
# the scan
put(fx, T['scan0'], whoosh(.5, True), .3)
put(fx, SCAN - .05, load(SND + 'nightvision.wav'), .8)      # sound pack: night vision -> scan mode
put(fx, SCAN, boom(2.0, 40), .5); put(fx, SCAN, crash(1.4), .3)
for i, p in enumerate(POPS):
    put(fx, p, load(SND + 'scanbeep.wav'), .45, -.4 + i * .4)
    put(fx, p + .02, bell([80, 84, 87][i], .6, 1.0), .8, -.4 + i * .4); put(fx, p + .02, coin(2600 + i * 250, .7), .6)
c = load(SND + 'cash.wav'); put(fx, T['total'], fade(c[:int(.36 * SR)], .001, .12), .9)   # ends before Eddie's line
put(fx, T['ed'], load(SND + 'pop.wav'), .9); put(fx, T['ed'] + .02, fade(shimmer(.8), .002, .2), .35)
put(fx, E - .03, load(SND + 'chirp.wav'), .8)                # sound pack: walkie chirp on the end card
put(fx, E - .05, whoosh(.4, True), .3); put(fx, E + 2.5, fade(shimmer(1.2), .002, .3), .2)

# ---------------- VOICE ----------------
for k, t in VO.items():
    x = hp(load(str(HERE / 'vo' / f'{k}.wav')), 70)
    sp_ = x[np.convolve(np.abs(x), np.ones(480) / 480, 'same') > np.max(np.abs(x)) * .03]
    x = x / (np.sqrt((sp_ ** 2).mean()) + 1e-9) * .15
    x = np.tanh(x * 1.4) / 1.4
    put(vox, t, x, 1.0)
# self-check: no two lines overlap and the last one ends before the video does
ends = sorted((t, t + sf.info(str(HERE / 'vo' / f'{k}.wav')).duration) for k, t in VO.items())
assert all(a[1] <= b[0] for a, b in zip(ends, ends[1:])), ends
assert ends[-1][1] < D - .2, ends[-1]

# ---------------- MIX ----------------
e = lp(np.abs(vox), 9, 1); e = np.clip(e / (np.max(e) + 1e-9) * 5, 0, 1)
sh = int(.06 * SR); e = np.concatenate([e[sh:], np.zeros(sh)])
duck = 1 - .7 * lp(e, 6, 1).clip(0, 1)
bed = (mus * .5 + fx * .7) * duck[:, None]
mix = bed + st(vox) * .72
mix = np.tanh(mix * 1.15) / 1.15
mix = hp(mix.T, 28).T
mix /= np.max(np.abs(mix)) + 1e-9
n = int(.25 * SR); mix[-n:] *= np.linspace(1, 0, n)[:, None]
sf.write(str(OUT / 'teleport-box_audio_raw.wav'), mix * .89, SR)
print('ok', mix.shape, D)
