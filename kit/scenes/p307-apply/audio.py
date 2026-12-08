"""Apply to File 004 (Project 307): text + music only, no voice.
Usage: audio.py -> out/p307-apply_audio_raw.wav (48 kHz stereo).
Frame 0: deep hit over a dark red hum. The form fills in over a low, filtered groove with key clicks and select blips.
A riser and a beat of silence before SEND, then the tap. Whoosh as the form flies, the flap thuds shut, a heavy stamp.
Back on the phone it buzzes twice and pings. Drop into the full groove under the end card."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(c1=2.0, name=2.35, build=2.95, idea=3.3, c2=4.1, stage=5.55, check=5.95, c3=6.5, tap=6.62, fly=7.0, shut=8.25,
         stamp=8.7, c4=8.8, back=9.6, buzz=10.2, note=10.4, c5=10.45, end=12.0, total=14.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
got = dict((k, float(v)) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)))
assert got == T, f'timeline differs from index.html: {set(got.items()) ^ set(T.items())}'
D = T['total']; m = Mix(D)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012))
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def ping(f):
    x = fade(blip(f * 1.5, .09), .03) * .6; x[:ix(.07)] += fade(blip(f, .07), .02); return x
def buzz(d=.26):   # a phone vibrating on wood
    t = t_(d); return lp(np.sign(np.sin(2 * np.pi * 150 * t)) * .6 + noise(d) * .2, 900) * env(len(t), .01, .05)
def flutter(d=.6):   # paper through the air
    t = t_(d); return bp(noise(d), 1500, 6000) * (.5 + .5 * np.sin(2 * np.pi * 22 * t)) * np.sin(np.pi * t / d)
b = .5; prog = [55.0, 49.0, 43.65, 41.2]; mel = [440.0, 523.25, 659.25, 523.25, 493.88, 523.25, 587.33, 493.88]
def groove(t0, t1, g=1.0, cut=None, full=True):
    out = np.zeros((ix(t1 - t0) + SR, 2)); mm = Mix(t1 - t0 + 1)
    i = 0
    while i * b / 2 < t1 - t0 - .02:
        t = i * b / 2; bar = int(i / 8) % 4
        if i % 2 == 0: mm.add(t, kick(1.0), .75); mm.add(t, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .5)
        if full and i % 4 == 2: mm.add(t, clap(), .55)
        mm.add(t + b / 4, hat(), .12, .25)
        mm.add(t, pluck(mel[i % 8]), .18, (-.35, .35)[i % 2])
        i += 1
    x = mm.render(fade_out=.05)[:ix(t1 - t0)]
    if cut: x = np.stack([lp(x[:, 0], cut), lp(x[:, 1], cut)], 1)
    m.add(t0, x, g)
# --- frame 0: hit + dark bed ---
m.add(0, kick(1.3), .6); m.add(0, boom(1.6, 34), .5); m.add(0, fade(bp(noise(.16), 800, 6000) * np.exp(-t_(.16) * 30), .03), .25)
E = T['c1'] + .3; tb = t_(E); bE = np.interp(tb, [0, .02, E - .3, E], [0, 1, 1, 0])
hum = (np.sin(2 * np.pi * 50 * tb) * .5 + np.sin(2 * np.pi * 100 * tb) * .25) * .25
tk = np.zeros(len(tb))
for i in range(4):
    s = ix(i * .5 + .25); c = tick(); tk[s:s + len(c)] += c[:len(tk) - s]
mono = (drone(E, 36.7) * .6 + hum + tk * .4) * bE
m.add(0, np.stack([mono, mono], 1), .5)
m.add(1.4, fade(riser(.6), .05), .15)
# --- the form fills in: filtered groove, key clicks, select blips ---
groove(T['c1'], T['tap'] - .3, .8, cut=900, full=False)
m.add(T['c1'], thud(60), .4); m.add(T['c1'], fade(load(SND + 'whoosh.wav'), .1), .2)
r = np.random.default_rng(7)
for t0, n, d in ((T['name'], 4, .4), (T['idea'], 30, 2.0)):
    for i in range(n): m.add(t0 + i * d / n + r.uniform(0, .02), click(), .1 + .06 * r.random(), r.uniform(-.25, .25))
for k in ('build', 'stage'): m.add(T[k], blip(1318.5, .06), .14); m.add(T[k] + .07, blip(1760, .05), .1)
m.add(T['check'], click(), .3); m.add(T['check'], blip(2093, .05), .12)
# --- before SEND: a riser into a beat of silence, then the tap ---
m.add(T['tap'] - .9, fade(riser(.85), .05), .25)
m.add(T['tap'], kick(1.2), .7); m.add(T['tap'], thud(70), .5); m.add(T['tap'], blip(880, .07), .2)
m.add(T['tap'] + .13, fade(chime(.6, 1046.5), .2), .2)
# --- the form flies into the dossier ---
m.add(T['fly'], fade(load(SND + 'whoosh.wav'), .1), .4); m.add(T['fly'] + .2, fade(flutter(.8), .1), .12, .2)
groove(T['fly'], T['stamp'] - .1, .55, cut=1800, full=False)
m.add(T['shut'], thud(55), .6); m.add(T['shut'], fade(bp(noise(.08), 300, 3000) * np.exp(-t_(.08) * 40), .02), .3)
m.add(T['stamp'], kick(1.5), .8); m.add(T['stamp'], boom(1.2, 40), .6); m.add(T['stamp'], thud(48), .7)
# --- back on the phone: buzz, buzz, ping ---
m.add(T['back'], fade(load(SND + 'whoosh.wav'), .1), .25)
m.add(T['back'], fade(warm_pad(T['end'] - T['back'], 110.0), .4), .12)
m.add(T['buzz'], buzz(), .5); m.add(T['buzz'] + .38, buzz(), .45)
m.add(T['note'], ping(1318.5), .35)
# --- drop ---
B = T['end']
m.add(B - .4, load(SND + 'whoosh.wav')[::-1], .25)
m.add(B, kick(1.5), .7); m.add(B, boom(1.4, 38), .55); m.add(B, load(SND + 'whoosh.wav'), .35)
groove(B, D, 1.0)
m.add(B, drone(D - B, 55.0), .2)
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)
sf.write(str(OUT / 'p307-apply_audio_raw.wav'), out * .8, SR)
print('ok')
