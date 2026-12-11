"""Recipe for €200 (Sofa Money): bouncy cooking-show groove from frame 0, a glassy clunk for every ingredient,
whisk rattle, oven hum + timer beeps, a big DING, a beat of silence, sizzle + sparkle on the plate, night-vision scan,
counter ticks, cash, Eddie's pop, then the end groove under "Recipe by Sofa Money. Link in bio."
Usage: audio.py -> out/junk-recipe_audio_raw.wav (48 kHz stereo)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(d1=.42, d2=2.9, d3=4.05, d4=5.95, wi=7.0, wo=8.6, ov=8.8, tm=9.45, ding=10.6, rv=10.85, scan=11.25, lock=11.85, ed=11.95, end=13.75, total=16.75)
src = (HERE / 'index.html').read_text(encoding='utf-8')
got = dict((k, float(v)) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)))
assert got == T, f'timeline differs from index.html: {set(got.items()) ^ set(T.items())}'
VO = dict(n1=.85, n2=3.32, n3=4.68, n4=6.42, n5=9.22, e1=12.68, n6=13.95)
D = T['total']; m = Mix(D); FX = []
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def fx(t, x, g, pan=0.0):
    m.add(t, x, g, pan); FX.append((t, t + len(x) / SR))
def ring(fs, d, dec=9.0):   # glass / metal ring from a few partials
    t = t_(d); return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dec * (1 + i * .4)) for i, (f, a) in enumerate(fs)) * (1 - np.exp(-t * 3000))
def clink(f, d=.14):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 30) + .55 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 45)
                       + .3 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 70)) * (1 - np.exp(-t * 5000))
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-t * 34)) / SR) * np.exp(-t * 10)
def snap():
    t = t_(.09); return bp(noise(.09), 1400, 5000) * np.exp(-t * 60)
def shaker(): return hp(noise(.05), 6000) * np.sin(np.linspace(0, np.pi, ix(.05))) ** 2
def pizz(f, d=.32):   # plucked bass
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t)) * np.exp(-t * 9) * (1 - np.exp(-t * 600))
def marimba(f, d=.35):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 9) + .25 * np.sin(2 * np.pi * f * 3.9 * t) * np.exp(-t * 30)) * (1 - np.exp(-t * 900))
def tick(): return bp(noise(.012), 3000, 9000) * np.exp(-t_(.012) * 300)
r = np.random.default_rng(11)
# --- cooking groove, 120 bpm, frame 0 to the oven cut ---
b = .5; BASS = [87.31, 87.31, 116.54, 130.81]            # F F Bb C
MEL = [698.46, 880.0, 1046.5, 880.0, 783.99, 698.46, 587.33, 523.25, 698.46, 880.0, 1174.66, 1046.5, 932.33, 880.0, 783.99, 880.0]
end_g = T['ov'] - .05; i = 0
while i * b / 2 < end_g:
    t0 = i * b / 2; bar = (i // 8) % 4
    if i % 2 == 0: m.add(t0, kick(.9 if i % 4 == 0 else .6), .5); m.add(t0, pizz(BASS[bar] * (1.5 if i % 4 == 2 else 1)), .42)
    if i % 4 == 2: m.add(t0, snap(), .32, .2)
    m.add(t0 + b / 4, shaker(), .07, -.3); m.add(t0, shaker(), .05, .3)
    if i % 2 == 0 or i % 8 == 7: m.add(t0, marimba(MEL[i % 16] if i % 2 == 0 else MEL[(i + 1) % 16]), .15, (-.4, .4)[(i // 2) % 2])
    i += 1
fx(0, fade(marimba(349.23, .5) + marimba(440, .5) + marimba(523.25, .5), .1), .22)   # chord stab on frame 0
# --- the drops (one whoosh in, one clunk/clink on landing) ---
fx(0, load(SND + 'whoosh.wav')[ix(.1):], .3)
fx(T['d1'], thud(85) * .9, .6); fx(T['d1'], ring([(1320, 1), (2650, .5), (4170, .3)], .4, 7), .22); fx(T['d1'] + .17, clink(3400, .1), .1)
fx(T['d2'] - .35, load(SND + 'whoosh.wav'), .25)
fx(T['d2'], thud(110) * .7, .5); fx(T['d2'], ring([(1480, 1), (2950, .5)], .4, 7), .15)
for k, dt in enumerate((.0, .05, .11)): fx(T['d2'] + dt, bp(noise(.03), 1500, 6000) * np.exp(-t_(.03) * 120), .25, (-.3, .3)[k % 2])
fx(T['d2'] + .02, bp(noise(.3), 800, 4000) * np.exp(-t_(.3) * 10), .1)    # cable swish
fx(T['d3'] - .32, fade(shimmer(.35), .1), .25)
for k in range(14):   # shortcut: coin landings jitter with their own seed, not the picture's (14 clinks in 0.5 s, the ear can't tell)
    fx(T['d3'] + k * .034 + r.uniform(0, .02), clink(r.uniform(2800, 5600)), r.uniform(.12, .22), r.uniform(-.5, .5))
fx(T['d4'] - .35, load(SND + 'whoosh.wav'), .25)
fx(T['d4'], thud(95) * .6, .45); fx(T['d4'], clink(2600, .2), .3); fx(T['d4'], ring([(1390, 1), (2780, .4)], .45, 7), .15)
for k in range(2): fx(T['d4'] + .25 + k * .12, tick(), .18)                # the watch still ticks
# --- whisk: wires rattling round the glass ---
w0, w1 = T['wi'] + .25, T['wo'] - .25
fx(T['wi'], load(SND + 'whoosh.wav'), .2)
sc = bp(noise(w1 - w0), 2500, 8000) * (.6 + .4 * np.sin(2 * np.pi * 2.07 * t_(w1 - w0))) * np.sin(np.linspace(0, np.pi, ix(w1 - w0))) ** .5
fx(w0, sc, .16)
t0 = w0
while t0 < w1: fx(t0, clink(r.uniform(2200, 4800), .08), r.uniform(.06, .14), r.uniform(-.5, .5)); t0 += r.uniform(.05, .1)
# --- oven: door clunk, hum, timer beeps, riser, DING, silence ---
O = T['ov']
fx(O - .25, load(SND + 'whoosh.wav'), .35)
fx(O, thud(70), .55); fx(O + .02, click(), .3)
hum_d = T['ding'] - O
hum = (np.sin(2 * np.pi * 98 * t_(hum_d)) * .5 + bp(noise(hum_d), 200, 1200) * .6) * np.interp(t_(hum_d), [0, .3, hum_d - .1, hum_d], [0, 1, 1, 0])
m.add(O, hum, .14)   # a bed under the line, like the music
fx(T['ding'] - 1.0, fade(riser(1.0), .03), .18)
for k in range(10): fx(T['tm'] + k * (T['ding'] - T['tm']) / 10, blip(1900, .05), .12)
fx(T['ding'], fade(chime(1.1, 1567.98), .2) + .6 * fade(ring([(3135.96, 1), (4700, .4)], 1.1, 3), .2), .5)
# --- reveal: sizzle + sparkle, then the scan ---
R = T['rv']
fx(R - .05, fade(shimmer(1.0), .2), .35)
sz_d = 1.3; sz = hp(noise(sz_d), 3000) * (.5 + .5 * (r.random(ix(sz_d)) > .997)) * np.exp(-t_(sz_d) * 1.8)
fx(R, sz, .12)
fx(R, boom(1.0, 55), .35)
fx(T['scan'], load(SND + 'nightvision.wav'), .4); fx(T['scan'] + .05, load(SND + 'scanbeep.wav'), .25)
t0, k = T['scan'] + .08, 0
while t0 < T['lock'] - .04: fx(t0, clink(2400 + k * 90, .05), .07); t0 += .045; k += 1
fx(T['lock'], load(SND + 'cash.wav'), .4)
fx(T['ed'], load(SND + 'pop.wav'), .45)
# --- end groove (drops in with the end card) ---
B = T['end']
fx(B - .3, load(SND + 'whoosh.wav')[::-1], .2); m.add(B, kick(1.3), .6)
i = 0
while B + i * b / 2 < D - .05:
    t0 = B + i * b / 2; bar = (i // 8) % 4
    if i % 2 == 0: m.add(t0, kick(.9), .5); m.add(t0, pizz(BASS[bar] * (1.5 if i % 4 == 2 else 1)), .4)
    if i % 4 == 2: m.add(t0, snap(), .3, .2)
    m.add(t0 + b / 4, shaker(), .06, -.3)
    if i % 2 == 0: m.add(t0, marimba(MEL[i % 16]), .13, (-.4, .4)[(i // 2) % 2])
    i += 1
# --- voices: narrator am_fenrir, Eddie am_puck ---
for k, t in VO.items():
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(t, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for k, t in VO.items():   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < t + .2 and z > t - .02]
    assert not hit, f'effect on the start of {k} ({t}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.0 * out) / np.tanh(2.0)
sf.write(str(OUT / 'junk-recipe_audio_raw.wav'), out * .8, SR)
print('ok')
