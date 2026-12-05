"""Down the sofa: falling into the crack of a green velvet sofa with the coins, landing among lost things, the Sofa Money scan.
Usage: audio.py <sm|sk|nt|p3> -> out/sofa-dive-<v>_audio_raw.wav (48 kHz stereo).
Tense bed from frame 0 (sub drone + wind rushing past, louder and brighter as we fall). The coins clink as they land, a big
landing thud, one coin spins down like a top. Inside: a muffled hum, the old watch ticking, a jingle / sparkle as things are named.
Scan: night-vision power-up, beep and hum, a pop + counter blip per tag, Euro Eddie's bloop, cash at the lock.
"Sofa money. Literally.", then silence, then the drop: boom, whoosh and the 120 bpm gold groove under the end card.
Hooks: sm coin clink, sk key jingle, nt walkie chirp + radio voice, p3 deep hit. No effect sits on the start of a spoken line
(asserted at the end). Times match T and the coin landings in index.html (asserted)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
V = sys.argv[1] if len(sys.argv) > 1 else 'sm'
assert V in ('sm', 'sk', 'nt', 'p3'), 'version: sm | sk | nt | p3'
T = dict(h=.2, land=2.95, w1=3.55, i1=5.5, scan=8.6, tg1=8.88, tg2=9.13, tg3=9.38, tg4=9.63, ed=9.75, lock=9.88, p1=10.45,
         drop=12.35, end=12.65, c=12.95, total=15.0)
LAND = [2.42, 2.6, 2.76, 2.9]   # falling coins hit the deck (the last one spins down for .5 s)
RV = [T['i1'] + d for d in (0, .42, .88, 1.92)]   # "Coins." "Keys." "gold ring" "Grandad's old watch"
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
assert [float(x) for x in re.findall(r'tl:([\d.]+)', src)][:4] == LAND, 'coin landings differ from index.html'
H0 = .38 if V == 'nt' else T['h']   # NexTalk: the walkie chirps first, then the voice
VO = [('h_' + V, H0), ('w1', T['w1']), ('i1', T['i1']), ('p1', T['p1']), ('c_sm' if V == 'sm' else 'c_x', T['c'])]
D = T['total']; m = Mix(D); FX = []
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fx(t, x, g=1.0, pan=0.0, sub=False):   # every effect goes through here so the check at the end knows where it is audible
    m.add(t, x, g, pan)
    e = np.nonzero(np.abs(x) * g > .01)[0]
    if not sub and len(e): FX.append((round(t + e[0] / SR, 3), round(t + e[-1] / SR, 3)))
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def sweep(d, f0, f1):
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t_(d) / d)) / SR)
# --- groove instruments (same as Black hole) ---
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012) + .4 * np.exp(-np.maximum(0, t - .024) * 18) * (t > .024))
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def coins(n=6):
    out = np.zeros(ix(.2 + n * .07))
    for i in range(n):
        f = 2400 + 900 * ((i * 37) % 7) / 7; t = t_(.12); c = np.sin(2 * np.pi * f * t) * np.exp(-t * 40) + .5 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t * 60)
        s = ix(.03 + i * .07); out[s:s + len(c)] += c[:len(out) - s]
    return out
# --- sofa sounds ---
def clink(f=2600, d=.12):   # metal on metal: a bright ring with inharmonic partials
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 38) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 55)
                       + .3 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 80)) * (1 - np.exp(-t * 4000))
def land_coin(f):   # a coin hits the woven deck edge-first: soft thump + a muffled ring
    t = t_(.18); return lp(noise(.18), 400) * np.exp(-t * 40) * .8 + lp(clink(f, .18), 5000) * .5
def spin_down(d=.5):   # a coin spinning down like a top: rattles faster and faster, then one flat clack
    out = np.zeros(ix(d + .12)); tt = 0.0; r = np.random.default_rng(3)
    while tt < d:
        k = tt / d; c = clink(r.uniform(2400, 2700), .05) * .5; c[:ix(.01)] += bp(noise(.01), 1500, 6000) * np.exp(-t_(.01) * 400) * .4
        s = ix(tt); out[s:s + len(c)] += c[:len(out) - s] * (.5 + .5 * k); tt += 1 / (14 + 80 * k ** 1.6)
    c = clink(2550, .12); s = ix(d); out[s:s + len(c)] += c[:len(out) - s] * .7
    return out
def jingle(d=.16, seed=5):   # keys on a ring
    out = np.zeros(ix(d)); r = np.random.default_rng(seed)
    for _ in range(9):
        c = clink(r.uniform(3200, 5200), .06) * r.uniform(.4, 1); s = ix(r.uniform(0, d - .07)); out[s:s + len(c)] += c[:len(out) - s]
    return out
def tick():   # the old watch
    t = t_(.03); return bp(noise(.03), 2500, 7000) * np.exp(-t * 260) + np.sin(2 * np.pi * 4200 * t) * np.exp(-t * 300) * .3
def radio(x):   # walkie-talkie voice: thin band, a little crunch
    x = bp(x, 350, 3200); x = np.tanh(2.5 * x / (np.max(np.abs(x)) + 1e-9)); return x + bp(noise(len(x) / SR), 2000, 6000) * .015
# --- bed: drone + wind rushing past while we fall; inside, a muffled hum that builds into the scan; gone when the punch line ends ---
Db = T['p1'] + 1.5; tb = t_(Db); L0 = T['land']
fall = np.clip(tb / L0, 0, 1) ** 2; air = (tb < L0) * 1.0
air[ix(L0) - ix(.03):ix(L0)] = np.linspace(1, 0, ix(.03))   # cut dead on landing (the thud covers it)
wl = (lp(noise(Db), 700) * .5 + bp(noise(Db), 1200, 6000) * fall) * (.25 + .9 * fall) * air
wr = (lp(noise(Db), 700) * .5 + bp(noise(Db), 1200, 6000) * fall) * (.25 + .9 * fall) * air
ins = np.clip((tb - L0) / .4, 0, 1) * (1 + .8 * np.clip((tb - T['scan']) / .3, 0, 1))
hum = lp(noise(Db), 220) * .5 * ins + (np.sin(2 * np.pi * 82.4 * tb) * .12 + np.sin(2 * np.pi * 123.5 * tb) * .06) * ins
mono = drone(Db, 41.2) * .55 * (1 + .5 * fall) + hum
bE = np.interp(tb, [0, Db - .45, Db - .03, Db], [1, 1, .6, 0])   # fades under "Literally", silent from 11.92
bed = np.stack([(mono + wl * .45) * bE, (mono + wr * .45) * bE], 1); bed[:ix(.004)] *= np.linspace(0, 1, ix(.004))[:, None]
m.add(0, bed, .55)
pad = warm_pad(T['scan'] - L0 + .6, 110.0); m.add(L0, fade(pad, .6), .1)   # quiet mystery under "Welcome..."
# --- frame 0: we drop in ---
fx(0, kick(1.3), .6, sub=True); fx(0, boom(1.4, 40), .45, sub=True)
if V == 'sm': fx(0, clink(2700, .1), .35, -.2); fx(.06, clink(3150, .1), .25, .25)
if V == 'sk': fx(0, jingle(), .4)
if V == 'nt': fx(.14, load(SND + 'chirp.wav'), .35)
if V == 'p3': fx(0, boom(1.2, 34), .5, sub=True); fx(0, clink(2500, .1), .3)
# --- landing: the coins hit, we hit, one coin spins down ---
for i, t0 in enumerate(LAND[:3]): fx(t0, land_coin(2300 + 350 * i), .32, (-.4, .4, -.15)[i])
fx(LAND[3], spin_down(), .3, .2)
fx(L0, thud(55), .7, sub=True); fx(L0, boom(.9, 38), .5, sub=True); fx(L0, lp(noise(.3), 900) * np.exp(-t_(.3) * 12), .3)   # dust
# --- inside: the watch ticks; the named things answer ---
for s in range(3, 9): fx(float(s), tick(), .12, .25)
fx(RV[1] - .06, jingle(.16, 9), .14, -.3)
fx(RV[2] - .06, fade(shimmer(.3), .08), .12, .3)
fx(RV[3] - .06, fade(shimmer(.3), .08), .1, .15)
# --- scan ---
S = T['scan']
fx(S, load(SND + 'nightvision.wav'), .25); fx(S + .02, load(SND + 'scanbeep.wav'), .2)
fx(S + .05, scan_hum(.9), .16); fx(S + .05, fade(sweep(.85, 300, 1400) * (t_(.85) / .85), .1), .05)   # the band sweeps
for i, k in enumerate(('tg1', 'tg2', 'tg3', 'tg4')):
    fx(T[k], load(SND + 'pop.wav'), .32, (.3, -.3, .3, -.1)[i])
    if i != 1: fx(T[k] + .05, blip(2637 + 220 * i, .07), .12); fx(T[k] + .11, blip(3520 + 220 * i, .06), .08)   # the counter ticks up (keys add nothing)
fx(T['ed'], sweep(.07, 260, 520) * env(ix(.07), .005, .03), .14)   # Eddie pops up
fx(T['lock'], fade(load(SND + 'cash.wav')[:ix(.45)], .15), .32); fx(T['lock'], coins(4), .14); fx(T['lock'], boom(.6, 46), .4, sub=True)
# --- punch: hits on "money" and "Literally" (low only, keeps the words clean) ---
fx(T['p1'] + .44, thud(60), .35, sub=True); fx(T['p1'] + .96, boom(.9, 42), .5, sub=True)
# --- silence, a breath in, the drop ---
B = T['drop']
fx(B - .4, load(SND + 'whoosh.wav')[::-1], .3)
fx(B, kick(1.6), .7, sub=True); fx(B, boom(1.4, 45), .55, sub=True)
fx(B, load(SND + 'whoosh.wav'), .45); fx(B, bp(noise(.3), 200, 7000) * np.exp(-t_(.3) * 14), .4); fx(B, coins(4), .18); fx(B, shimmer(.4), .22)
fx(T['end'], fade(chime(.25, 1318.5), .1), .1)   # the white flash into the end card
b = .5; prog = [73.42, 61.74, 49.0, 55.0]; mel = [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]
for i in range(int((D - B) / (b / 2)) + 1):
    t0 = B + i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .75); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .5)
    if i % 4 == 2: m.add(t0, clap(), .7)
    m.add(t0 + b / 4, hat(), .16, .25)
    m.add(t0, pluck(mel[i % 8] * (1 if bar % 2 == 0 else .89)), .26, (-.35, .35)[i % 2])
m.add(B, warm_pad(D - B, 146.83), .22)
# --- narrator ---
for k, t0 in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav'))
    if k == 'h_nt': x = radio(x); fx(t0 + len(x) / SR + .05, load(SND + 'chirp.wav'), .25)   # squelch when he lets go
    m.add(t0, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
assert VO[0][1] + sf.info(str(HERE / 'vo' / f'{VO[0][0]}.wav')).duration < T['land'], 'hook line runs past the landing'
for k, t0 in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < t0 + .2 and z > t0 - .02]
    assert not hit, f'effect on the start of {k} ({t0}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)   # soft-limit so the mix reaches -14 LUFS
sf.write(str(OUT / f'sofa-dive-{V}_audio_raw.wav'), out * .8, SR)
print('ok', V)
