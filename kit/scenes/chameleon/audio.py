"""Chameleon (Sofa Money): find-the-chameleon puzzle, 3 tries, then the joke, the gold scan and Euro Eddie.
-> out/chameleon_audio_raw.wav (48 kHz stereo). All sound synthesised here + the Sofa Money sound pack.
Searches: tense pulse with a loud clock tick each second. TIME!: buzzer. Reveal: whoosh + sting.
Silence before the narrator, a rimshot after the punch line, night vision at the scan, pop + cash for Eddie,
then a short bright groove under the end card."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True); SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(t1=3.0, x1=4.2, t2=7.2, x2=8.4, t3=11.4, x3=12.6, n1=12.8, n2=15.0, scan0=16.6, eddie=17.2, scan1=17.4, endIn=18.6, n3=18.7, len=22.4)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
RS = [0, T['x1'], T['x2']]; RT = [T['t1'], T['t2'], T['t3']]
D = T['len']; m = Mix(D); R = np.random.default_rng(7); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def upto(x, t0, tend):   # cut an effect so it ends (faded) before tend: effects never run into a spoken line
    return fade(x[:max(1, ix(tend - t0))], .05)
mtof = lambda n: 440 * 2 ** ((n - 69) / 12)
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.2); return bp(noise(.2), 1200, 7000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def clocktick(hi=True):   # wooden clock tick: click + short resonant knock
    t = t_(.09); x = np.sin(2 * np.pi * (2400 if hi else 1800) * t) * np.exp(-t * 90) * .5; c = tick() * 1.4; x[:len(c)] += c; return x
def buzzer(d=.5):   # game-show TIME! buzzer
    t = t_(d); x = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (147, 151.5, 220)) / 3
    return lp(x, 2500) * env(len(t), .005, .06, 1)
def sting(notes, d=.7):
    x = np.zeros(ix(d))
    for n in notes:
        t = t_(d); f = mtof(n); x += (np.sin(2 * np.pi * f * t + 1.8 * np.exp(-t * 6) * np.sin(2 * np.pi * f * 3 * t))) * np.exp(-t * 4) * .25
    return fade(x, .15)
def drone(d, n):
    t = t_(d); x = sum(np.sin(2 * np.pi * mtof(n + o) * t + k) for k, o in enumerate((0, 7, 12, 12.08)))
    return lp(x, 900) * env(len(t), .05, .08, 1) * .25

m.add(0, lp(noise(D), 400) * .02, 1.0)                     # room tone
m.add(0, upto(rain(T['endIn'], .5), 0, T['endIn']), .05)   # rain on the window
# ---- three searches: tense pulse, clock tick every second, a little higher each try ----
for r in range(3):
    s, e = RS[r], RT[r]; root = 45 + r           # A, then up a semitone each try
    m.add(s, drone(e - s, root - 12), .5)
    k = 0
    while s + k * .25 < e - .01:
        tt = s + k * .25
        if k % 2 == 0: m.add(tt, kick(.9), .5)
        m.add(tt, pluck(mtof(root + (0, 12, 3, 12, 7, 12, 3, 15)[k % 8]), .2), .12, (-.3, .3)[k % 2])
        if k % 2 == 1: m.add(tt, hat(), .08 + .03 * r, .3)
        k += 1
    for j in range(3): m.add(s + j, clocktick(j % 2 == 0), .55)            # tick on every countdown number
    m.add(e - .6, fade(riser(.6), .02), .10 + .03 * r)
    # TIME! buzzer, then the push-in whoosh and the reveal sting
    m.add(e, buzzer(), .5); m.add(e, boom(.8, 50), .35)
    m.add(e + .1, load(SND + 'whoosh.wav'), .5)
    end = RS[r + 1] if r < 2 else T['n1'] - .08
    m.add(e + .5, upto(sting([69 + r, 73 + r, 76 + r, 81 + r], 1.0) + shimmer(1.0) * .25, e + .5, end), .7)   # colour change
    m.add(e + .5, upto(chime(.7, 1318.5), e + .5, end), .12)
    if r < 2: m.add(RS[r + 1] - .05, hp(load(SND + 'whoosh.wav'), 300), .35); m.add(RS[r + 1], kick(1.0), .5)   # cut to next try
# ---- the joke: dead quiet under the narrator, rimshot after the punch line ----
for k, t0 in (('n1', T['n1']), ('n2', T['n2'])): m.add(t0, load(str(HERE / 'vo' / f'{k}.wav')), 1.0, voice=True)
n2end = T['n2'] + len(load(str(HERE / 'vo' / 'n2.wav'))) / SR
rs = n2end + .02; m.add(rs, snare(), .35); m.add(rs + .13, snare(), .3); m.add(rs + .13, kick(1), .3); m.add(rs + .26, upto(hp(noise(.6), 6000) * np.exp(-t_(.6) * 5), 0, .3), .12)
# ---- the drop: Sofa Money scan + Euro Eddie ----
m.add(T['scan0'], load(SND + 'nightvision.wav'), .55)
m.add(T['scan0'], boom(1.2, 44), .4)
m.add(T['scan0'] + .1, scan_hum(T['scan1'] - T['scan0']), .2)
for k in range(4): m.add(T['scan0'] + .12 + k * .2, load(SND + 'scanbeep.wav'), .14, (-.4, -.1, .2, .5)[k])
m.add(T['eddie'], load(SND + 'pop.wav'), .5); m.add(T['eddie'] + .02, kick(1.0), .3)
m.add(T['eddie'] + .3, upto(load(SND + 'cash.wav'), T['eddie'] + .3, T['n3'] - .08), .42)
m.add(T['endIn'] - .1, upto(load(SND + 'whoosh.wav'), T['endIn'] - .1, T['n3'] - .05), .25)
# short bright groove from Eddie to the end (ducked under the narrator by Mix)
b = .5; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]; i = 0
while True:
    t0 = T['scan1'] + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck(98.0, .25), .28)
    if i % 4 == 2: m.add(t0, snare(), .14)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .09, (-.3, .3)[i % 2]); i += 1
m.add(T['n3'], load(str(HERE / 'vo' / 'n3.wav')), 1.0, voice=True)
out = m.render(duck=.6, fade_out=.25); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.0 * out) / np.tanh(2.0)
sf.write(str(OUT / 'chameleon_audio_raw.wav'), out * .8, SR); print('ok', out.shape[0] / SR, 's')
