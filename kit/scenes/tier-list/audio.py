"""Soundtrack for 'Attic Tier List'. Writes out/tier-list_audio_raw.wav (48 kHz stereo).
All synthesised (tools/sfx.py + code here) plus the Sofa Money sound pack (whoosh, pop, night vision, scan beep, cash).
Timings are the same T as in index.html. 120 bpm: every slap lands on a beat."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent
KIT = HERE.parents[1]
OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly

T = dict(n1=.12, s=[.3, 1.3, 2.3, 3.3, 4.3], n2=4.95, scan=5.35, eddie=5.5, sweep=5.55, rev=6.9, e1=7.25, sort=8.75,
         land=[9.35, 9.55, 9.75, 9.95, 10.15], n3=10.45, end=12.2, n4=12.45, total=15.0)
PASS = [5.69, 5.92, 6.37, 6.59, 6.64]          # scan line passes lamp, trophy, game, comics, phone
D = T['total']; m = Mix(D)
rg = np.random.default_rng(1200)
BEAT = .5


def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def vo(name): return load(str(HERE / 'vo' / f'{name}.wav'))
def cut(x, d): n = int(round(d * SR)); return x[:n] if len(x) >= n else np.concatenate([x, np.zeros(n - len(x))])
def fade(x, a=.01, r=.05):
    x = x.copy(); na, nr = int(a * SR), int(r * SR)
    if na: x[:na] *= np.linspace(0, 1, na)
    if nr: x[-nr:] *= np.linspace(1, 0, nr)
    return x

# ---------- instruments ----------
def kick():
    t = t_(.32); f = 45 + 95 * np.exp(-t * 32); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8)
def clap():
    x = np.zeros(int(.2 * SR))
    for k, a in [(0, .6), (.011, .8), (.022, 1)]:
        b = bp(noise(.18), 900, 5200) * np.exp(-t_(.18) * 26) * a; i = int(k * SR); x[i:i + len(b)] += b[:len(x) - i]
    return x * .7
def hat(): return hp(noise(.05), 7000) * np.exp(-t_(.05) * 90) * .5
def pluck(f, d=.5, damp=7.0):
    t = t_(d); x = np.zeros(len(t))
    for k, a in [(1, 1), (2, .45), (3, .22), (4, .1)]:
        x += np.sin(2 * np.pi * f * k * t) * np.exp(-t * (damp + k * 1.5)) * a
    return x * env(len(t), .003, .08) * .35
def bass(f, d=.22):
    t = t_(d); x = signal.sawtooth(2 * np.pi * f * t) * .6 + np.sin(2 * np.pi * f * t)
    return lp(x, 700) * env(len(t), .004, .08) * .5

ROOTS = [55.0, 55.0, 43.65, 49.0]                       # A, A, F, G (one per bar)
MEL = [[659.3, 0, 784.0, 880.0, 0, 784.0, 659.3, 587.3], [659.3, 0, 784.0, 880.0, 0, 1046.5, 987.8, 784.0],
       [698.5, 0, 880.0, 1046.5, 0, 880.0, 698.5, 659.3], [587.3, 0, 784.0, 987.8, 0, 784.0, 587.3, 0]]

def groove(t0, t1, mel=True, g=1.0):
    k = 0
    while True:
        tt = t0 + k * BEAT / 2
        if tt >= t1 - .05: break
        beat, eighth = divmod(k, 2); bar = (beat // 4) % 4; inbar = beat % 4
        if eighth == 0:
            m.add(tt, kick(), .55 * g)
            if inbar in (1, 3): m.add(tt, clap(), .32 * g, .1)
        m.add(tt, hat(), (.12 if eighth else .07) * g, .35)
        if eighth == 0 or inbar in (1, 3):
            r = ROOTS[bar]; m.add(tt, bass(r * (2 if eighth else 1)), .32 * g)
        if mel:
            f = MEL[bar][(inbar * 2 + eighth) % 8]
            if f: m.add(tt, pluck(f, .3, 12), .16 * g, -.3 + .6 * (k % 2))
        k += 1

# ---------- sound effects ----------
def slap(kind):
    d = .5; t = t_(d)
    body = np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 40)) * t) * np.exp(-t * 16)
    smack = bp(noise(d), 500, 5000) * np.exp(-t * 55) * 1.1
    knock = bp(noise(d), 180, 900) * np.exp(-t * 22) * .8
    dust = hp(noise(d), 3000) * np.exp(-t * 7) * .12
    x = body + smack + knock + dust
    if kind == 'metal':
        for f, a in [(2350, .25), (3710, .15), (5120, .08)]: x += np.sin(2 * np.pi * f * t) * np.exp(-t * 9) * a
    if kind == 'paper': x += bp(noise(d), 1500, 7000) * np.exp(-t * 14) * .35
    if kind == 'plastic': x += bp(noise(d), 2500, 8000) * np.exp(-t * 80) * .6
    return x
def scratch():
    out = []
    for a, b, d in [(260, 1500, .09), (1500, 180, .11), (300, 1100, .07)]:
        t = t_(d); f = np.linspace(a, b, len(t)); ph = 2 * np.pi * np.cumsum(f) / SR
        x = signal.sawtooth(ph) * .5 + bp(noise(d), 800, 6000) * .5
        out.append(x * np.sin(np.linspace(0, np.pi, len(t))) ** .5)
    return lp(np.concatenate(out), 7000) * .9
def boing():
    t = t_(.22); f = 300 + 700 * (t / .22) ** .5; return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), .004, .1) * .5
def womp():
    t = t_(.28); f = 330 * np.exp(-t * 3.5); return lp(signal.sawtooth(2 * np.pi * np.cumsum(f) / SR), 1600) * env(len(t), .005, .08) * .35

# ================= ATTIC AIR all the way through =================
m.add(0, lp(noise(D), 400) * .05, 1.0)
m.add(2.85, creak(.7, 170, 120), .12, -.6)

# ================= HOOK + RANKING (0 - 5.35) =================
m.add(-.1, load(SND + 'whoosh.wav'), .9, .3)                   # sound from frame 0: the lamp flying in
m.add(0, riser(.3) * .6, .5)
KIND = ['metal', 'metal', 'paper', 'paper', 'plastic']
for i, ts in enumerate(T['s']):
    if i: m.add(ts - .38, load(SND + 'whoosh.wav'), .6, .3 - .15 * i)
    m.add(ts, slap(KIND[i]), 1.0, -.1 + .05 * i)
    m.add(ts + .04, load(SND + 'pop.wav'), .45)
m.add(T['s'][0] + .08, chime(.6, 2093) * .5, .25, -.2)         # the shiny lamp glints
groove(T['s'][0], T['scan'])
# ================= SOFA MONEY SCAN (5.35 - 6.9) =================
m.add(T['scan'] - .05, load(SND + 'nightvision.wav'), .85)
m.add(T['sweep'], scan_hum(1.25), .5)
m.add(T['eddie'], boing(), .6, .3)
gp = warm_pad(T['rev'] - T['scan'], 110.0); m.add(T['scan'], fade(gp, .2, .05), .5)
for i in range(12):                                            # ticking 16ths keep the tension
    m.add(T['scan'] + .1 + i * .125, hat(), .1, .4)
for i, tp in enumerate(PASS):
    m.add(tp, load(SND + 'pop.wav'), 1.0, (-.3, .3, -.2, .1, .3)[i])
    m.add(tp, load(SND + 'scanbeep.wav'), .3)
    m.add(tp + .02, blip(1200 + 200 * i, .05), .18)
# ================= THE REVEAL: record scratch, then silence for Eddie =================
m.add(T['rev'] - .02, scratch(), .9)
m.add(T['rev'], boom(1.2, 42) * .7, .5)
m.add(T['rev'] + .05, cut(shimmer(.3), .25), .25)
# ================= RE-SORT BY VALUE (8.75 - 10.15) =================
m.add(T['sort'], riser(T['land'][0] - T['sort']), .5)
m.add(T['sort'] + .1, load(SND + 'whoosh.wav'), .6, -.2)
NOTES = [880.0, 1046.5, 1174.7, 1318.5, 0]
KIND2 = ['paper', 'plastic', 'paper', 'metal', 'metal']           # comics, phone, game, trophy, lamp
for k, tl in enumerate(T['land']):
    m.add(tl - .3, load(SND + 'whoosh.wav'), .35, -.3 + .15 * k)
    m.add(tl, slap(KIND2[k]), .9, -.1 + .05 * k)
    if NOTES[k]: m.add(tl, pluck(NOTES[k], .45, 6), .45)
m.add(T['land'][0] + .02, cut(load(SND + 'cash.wav'), .3), .6)    # comics hit S tier
m.add(T['land'][4] + .02, womp(), .5)                            # the shiny lamp hits F tier
groove(T['land'][0] + .15, D, mel=True, g=.85)
# ================= END CARD: the drop =================
m.add(T['end'], boom(2.2, 44), .55)
m.add(T['end'], cut(chime(2.0, 587.33), .24), .3)
m.add(T['end'], warm_pad(D - T['end'], 110.0), .35)
# ================= VOICES =================
for k, g in (('n1', 3.4), ('n2', 3.4), ('e1', 3.6), ('n3', 3.4), ('n4', 3.4)):
    m.add(T[k], vo(k), g, voice=True)
out = m.render(duck=.65)
out = hp(out.T, 25).T
sf.write(str(OUT / 'tier-list_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR)
for k in ('n1', 'n2', 'e1', 'n3', 'n4'):
    print(k, 'from', T[k], 'to', round(T[k] + len(vo(k)) / SR, 2))
print('ok', round(len(out) / SR, 2), 's')
