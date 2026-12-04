"""Black hole: a black hole opens in the living room, eats the stuff nobody uses, pays for it, then turns out to be Sofa Money.
Usage: audio.py -> out/black-hole_audio_raw.wav (48 kHz stereo).
Tense bed from frame 0 (sub drone, cosmic hum, wind that swirls round the room faster and faster) until the collapse.
Each item: rattle, scan beep, tag pop, whoosh + a stretching zap into the hole, a gulp, a coin tick on the counter.
"Pays": cash + coins. Collapse: implosion, then near silence (the point's heartbeat only) under "It's not a black hole."
Boom: the 120 bpm gold groove, title whoosh + landing, Euro Eddie pop, cash at the end.
No effect sits on the start of a spoken line (asserted at the end). Times match T and FL in index.html (asserted)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly, sawtooth
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h1=.12, e1=2.4, p1=6.5, col=7.75, n1=8.25, boom=9.5, s1=10.05, fly=10.45, ed=11.3, c1=12.05, total=14.5)
VO = ('h1', 'e1', 'p1', 'n1', 's1', 'c1')
ITEMS = [(3.7, 4.45, 0.0), (4.5, 5.1, .55), (5.05, 5.6, .45), (5.55, 5.92, .35), (5.65, 6.04, .55), (5.75, 6.16, -.6)]   # grab, gone, pan (console, guitar, camera, headphones, drone, records)
PAY = T['p1'] + .28   # "pays"
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
assert [(float(a), float(b)) for a, b in re.findall(r"\['[^']+',\d+,\w+,([\d.]+),([\d.]+)\]", src)] == [i[:2] for i in ITEMS], 'FL differs from index.html'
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
def sweep(d, f0, f1):   # sine gliding from f0 to f1
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t_(d) / d)) / SR)
# --- groove instruments (same as Switching off) ---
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
# --- black hole sounds ---
def rattle(d, seed):   # an object shaking loose: knocks that speed up and get louder
    r = np.random.default_rng(seed); out = np.zeros(ix(d)); tt = 0.0
    while tt < d:
        k = tt / d; b = bp(noise(.012), 900, 3800) * np.exp(-t_(.012) * 300) * (.25 + .75 * k) * r.uniform(.5, 1)
        s = ix(tt); out[s:s + len(b)] += b[:len(out) - s]; tt += r.uniform(.6, 1.4) / (14 + 36 * k)
    return out
def zap(d):   # stretched toward the hole: a rising whine that gets thinner
    u = t_(d) / d; return (sweep(d, 160, 1500) * .6 + bp(noise(d), 1200, 5000) * .25) * u ** 2
def gulp():   # swallowed: a quick falling bloop
    return sweep(.13, 420, 60) * env(ix(.13), .004, .05)
def heart():   # the point's beat: low double thump
    out = np.zeros(ix(.45)); a, b = boom(.25, 48), boom(.25, 48) * .65
    out[:len(a)] += a; out[ix(.16):ix(.16) + len(b)] += b; return lp(out, 150)
def swell(d, f=45):   # a boom played backwards: grows into the hit
    return lp(boom(d, f)[::-1], 180)
# --- bed: tense from frame 0, swirls faster as the hole eats, sucked away at the collapse ---
Db = T['col'] + .3; tb = t_(Db); grow = np.minimum(tb, T['col']) / T['col']
for a, z, _ in ITEMS: grow += .5 * np.exp(-np.maximum(0, tb - z) * 5) * (tb > z)   # each gulp feeds it
hum = np.sin(2 * np.pi * 110 * tb) + .6 * np.sin(2 * np.pi * 164.81 * tb + .3 * np.sin(2 * np.pi * .23 * tb)) + .3 * np.sin(2 * np.pi * 220.7 * tb)
hum *= .6 + .4 * np.sin(2 * np.pi * .5 * tb) ** 2
ph = 2 * np.pi * np.cumsum(.6 + .35 * np.minimum(tb, T['col'])) / SR   # wind circles the room, like swirlAt()
wl = bp(noise(Db), 250, 2200) * (.5 + .5 * grow); wr = bp(noise(Db), 250, 2200) * (.5 + .5 * grow)
pulse = np.zeros(len(tb))
for t0 in np.arange(.5, T['col'], .5):   # soft sub pulse on the 120 bpm grid, so the drop lands in time
    k = lp(boom(.3, 44), 140); s = ix(t0); pulse[s:s + len(k)] += k[:len(pulse) - s] * (.5 + .5 * t0 / T['col'])
mono = drone(Db, 41.2) * .55 + hum * .05 + pulse * .45
cE = np.interp(tb, [0, T['col'], Db - .005, Db], [1, 1, 1.6, 0])   # swells as it collapses, then cut dead
bed = np.stack([(mono + wl * .2 * (.55 + .45 * np.sin(ph))) * cE, (mono + wr * .2 * (.55 - .45 * np.sin(ph))) * cE], 1)
bed[:ix(.004)] *= np.linspace(0, 1, ix(.004))[:, None]
m.add(0, bed, .55)
# --- hook ---
fx(0, kick(1.4), .65, sub=True); fx(0, boom(1.6, 40), .5, sub=True); fx(0, lp(noise(1.2), 180) * env(ix(1.2), .01, .9), .5, sub=True)   # it rips open
fx(0, bp(noise(.09), 300, 6000) * np.exp(-t_(.09) * 40), .4)   # crack, gone before "A"
fx(T['h1'] + .18, thud(60), .35, sub=True)   # "BLACK"
fx(T['e1'] - .4, fade(sweep(.2, 1800, 400) * env(ix(.2), .02, .08), .02), .1, .3)   # the hook text is pulled in...
fx(T['e1'] - .25, swell(.3), .5, sub=True); fx(T['e1'] + .05, thud(48), .35, sub=True)   # ...and swallowed (low only, keeps "It" clean)
# --- it eats: console, guitar, then camera, headphones, drone, records in a rush ---
for i, (t0, t1, pan) in enumerate(ITEMS):
    first = i < 2
    if first: fx(t0 - .5, rattle(.5, i), .3, pan)
    fx(t0 - .08, load(SND + 'scanbeep.wav'), .22 if first else .2, pan)
    fx(t0 + .02, load(SND + 'pop.wav'), .3 if first else .3, pan)
    fx(t1 - .37, load(SND + 'whoosh.wav'), .5 if first else .45, pan * .5)
    fx(t1 - .35, zap(.35), .14 if first else .12, pan * .3)
    fx(t1, gulp(), .4); fx(t1, thud(50), .5, sub=True)
    fx(t1 + .04, blip(2637, .07), .14); fx(t1 + .1, blip(3520, .06), .1)   # the counter ticks up
# --- it pays ---
fx(PAY, load(SND + 'cash.wav'), .35); fx(PAY, fade(sweep(.12, 90, 700) * env(ix(.12), .004, .04)), .2); fx(PAY, coins(8), .16)
for dt in (.18, .4, .65): fx(PAY + dt, coins(5), .1, (-.3, .3, 0)[int(dt * 10) % 3])
# --- collapse: implosion, then silence ---
c = T['col']
fx(c, swell(.3, 50), .7, sub=True); fx(c, sweep(.3, 300, 2400) * (t_(.3) / .3) ** 2, .12)
fx(c + .3, click(), .5); fx(c + .3, boom(1.0, 38), .55, sub=True)
for t0 in np.arange(c + .28, T['boom'] - .3, .5): fx(t0, heart(), .55, sub=True)   # the point's heartbeat, same beat as pointAt()
fx(T['boom'] - .3, riser(.3), .14)   # the point swells...
# --- BOOM into the gold money world ---
B = T['boom']
fx(B, kick(1.6), .7, sub=True); fx(B, boom(1.4, 45), .55, sub=True)
fx(B, bp(noise(.3), 200, 7000) * np.exp(-t_(.3) * 14), .45); fx(B, coins(6), .2); fx(B, shimmer(.4), .25)
b = .5; prog = [73.42, 61.74, 49.0, 55.0]   # D, B, G, A (bass roots)
mel = [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]
for i in range(int((D - B) / (b / 2)) + 1):
    t0 = B + i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .75); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .5)
    if i % 4 == 2: m.add(t0, clap(), .7)
    m.add(t0 + b / 4, hat(), .16, .25)
    m.add(t0, pluck(mel[i % 8] * (1 if bar % 2 == 0 else .89)), .26, (-.35, .35)[i % 2])
m.add(B, warm_pad(D - B, 146.83), .22)
# --- title + Eddie ---
f = T['fly']
fx(f, load(SND + 'whoosh.wav'), .55)
L = f + .72
fx(L, boom(1.4, 48), .5, sub=True); fx(L, coins(8), .2); fx(L, shimmer(.6), .2); fx(L, fade(chime(.65, 880)), .14)
fx(T['ed'], sweep(.07, 260, 520) * env(ix(.07), .005, .03), .12)   # Eddie pops up
fx(D - .9, load(SND + 'cash.wav'), .3)
# --- narrator ---
for k in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(T[k], x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for k in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < T[k] + .2 and z > T[k] - .02]
    assert not hit, f'effect on the start of {k} ({T[k]}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)   # soft-limit so the mix reaches -14 LUFS
sf.write(str(OUT / 'black-hole_audio_raw.wav'), out * .8, SR)
print('ok')
