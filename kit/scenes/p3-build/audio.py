"""Your idea, built (Project 307): a notebook at 03:07, the sketch lifts off as red wireframe and becomes a real app, three apps, yours next.
Usage: audio.py -> out/p3-build_audio_raw.wav (48 kHz stereo).
Frame 0: deep hit and a red electric hum over a slow clock tick. The lamp buzzes and flickers as the cover closes ("die in a notebook").
"We build them": the cover bursts open, a riser as the lines lift, a hit per stage (design, code with key clicks, launch).
The phone splits into three (whoosh + thud), a blip per file, the fourth phone slides in, a low stamp hit on "next".
Silence, the drop and a dark groove under the end card. No effect sits on the start of a spoken line (asserted)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h=.2, w1=2.3, close=3.2, k1=4.9, lift=5.0, s1=5.6, s2=6.28, s3=6.9, t1=7.7, split=7.9, p1=10.0, stamp=11.05,
         drop=12.35, end=12.65, c=12.95, total=15.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
VO = [('h', T['h']), ('w1', T['w1']), ('k1', T['k1']), ('t1', T['t1']), ('p1', T['p1']), ('c', T['c'])]
RADIO = ()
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
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012))
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def clink(f=2600, d=.12):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 38) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 55)) * (1 - np.exp(-t * 4000))
def jingle(d=.16, seed=5):
    out = np.zeros(ix(d)); r = np.random.default_rng(seed)
    for _ in range(9):
        c = clink(r.uniform(3200, 5200), .06) * r.uniform(.4, 1); s = ix(r.uniform(0, d - .07)); out[s:s + len(c)] += c[:len(out) - s]
    return out
def radio(x):   # walkie-talkie voice: thin band, a little crunch
    x = bp(x, 350, 3200); x = np.tanh(2.5 * x / (np.max(np.abs(x)) + 1e-9)); return x + bp(noise(len(x) / SR), 2000, 6000) * .015
def ping(f):   # a message notification
    x = fade(blip(f * 1.5, .09), .03) * .6; x[:ix(.07)] += fade(blip(f, .07), .02); return x
def buzz(d=.26):   # a phone vibrating on wood
    t = t_(d); return lp(np.sign(np.sin(2 * np.pi * 150 * t)) * .6 + noise(d) * .2, 900) * env(len(t), .01, .05)
# --- bed: sub drone + red hum + a slow clock tick, darker through the notebook part; a pulse under the build; gone after "next." ---
E = T['p1'] + 1.75; tb = t_(E); bE = np.interp(tb, [0, .02, E - .4, E], [0, 1, 1, 0])
hum = (np.sin(2 * np.pi * 50 * tb) * .5 + np.sin(2 * np.pi * 100 * tb) * .25 + np.sin(2 * np.pi * 150 * tb) * .1) * .25
tk = np.zeros(len(tb))
for i in range(int(E)):
    s = ix(i + .5); c = tick(); tk[s:s + len(c)] += c[:len(tk) - s]
mono = drone(E, 36.7) * .6 + hum + tk * .35
m.add(0, np.stack([mono * bE, mono * bE], 1), .5)
pt = t_(T['t1'] - T['k1']); pulse = np.sin(2 * np.pi * 55 * pt) * (np.sin(np.pi * 4 * pt) > 0) * .3
m.add(T['k1'], fade(lp(pulse, 300), .2), .35)
m.add(T['t1'], fade(warm_pad(E - T['t1'], 110.0), .3), .1)
# --- frame 0 ---
fx(0, kick(1.3), .55, sub=True); fx(0, boom(1.6, 34), .5, sub=True); fx(0, fade(bp(noise(.16), 800, 6000) * np.exp(-t_(.16) * 30), .03), .25)
# --- "die in a notebook": the cover creaks shut, the lamp buzzes and flickers ---
fx(T['close'] + .1, fade(creak(.6, 200, 140), .1), .16, -.3)
fb = t_(T['k1'] - .05 - (T['close'] + .9)); fx(T['close'] + .9, fade(bp(np.sign(np.sin(2 * np.pi * 120 * fb)), 200, 2000) * (.6 + .4 * np.sin(fb * 40) * np.sin(fb * 13)), .05), .06)
# --- "We build them": cover bursts open, the lines lift, a hit per stage ---
fx(T['k1'] + .22, fade(load(SND + 'whoosh.wav'), .1), .3); fx(T['k1'] + .22, thud(60), .4, sub=True)
fx(T['lift'] + .25, fade(riser(.35), .05), .18)
for k in ('s1', 's2', 's3'): fx(T[k], thud(70), .35, sub=True); fx(T[k], blip(880 if k != 's3' else 1318.5, .08), .14)
r = np.random.default_rng(7)
for i in range(9): fx(T['s2'] + .05 + i * .065, click(), .08 + .06 * r.random(), r.uniform(-.3, .3))
fx(T['s3'], fade(chime(.4, 1046.5), .15), .12)
# --- three apps ---
fx(T['split'], fade(load(SND + 'whoosh.wav'), .1), .3); fx(T['split'], boom(.8, 44), .4, sub=True)
for i in range(3): fx(T['split'] + .35 + i * .12, blip(1318.5 + 220 * i, .06), .12, (-.4, 0, .4)[i])
# --- yours could be next ---
fx(T['p1'] + .25, fade(bp(noise(.22), 500, 4000) * np.sin(np.pi * t_(.22) / .22), .05), .14, .4)
fx(T['stamp'], thud(48), .7, sub=True); fx(T['stamp'], boom(.9, 40), .5, sub=True)
# --- silence, the drop ---
B = T['drop']
fx(B - .4, load(SND + 'whoosh.wav')[::-1], .25)
fx(B, kick(1.5), .7, sub=True); fx(B, boom(1.4, 38), .55, sub=True); fx(B, load(SND + 'whoosh.wav'), .4)
fx(T['end'], fade(bp(noise(.12), 800, 6000) * np.exp(-t_(.12) * 25), .03), .15)
b = .5; prog = [55.0, 49.0, 43.65, 41.2]; mel = [440.0, 523.25, 659.25, 523.25, 493.88, 523.25, 587.33, 493.88]
for i in range(int((D - B) / (b / 2)) + 1):
    t0 = B + i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .75); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .5)
    if i % 4 == 2: m.add(t0, clap(), .6)
    m.add(t0 + b / 4, hat(), .14, .25)
    m.add(t0, pluck(mel[i % 8]), .2, (-.35, .35)[i % 2])
m.add(B, drone(D - B, 55.0), .2)
# --- narrator ---
for k, t0 in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav'))
    if k in RADIO: x = radio(x)
    m.add(t0, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for (k, t0), (k2, t1) in zip(VO, VO[1:]):
    assert t0 + sf.info(str(HERE / 'vo' / f'{k}.wav')).duration < t1, f'{k} runs into {k2}'
for k, t0 in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < t0 + .2 and z > t0 - .02]
    assert not hit, f'effect on the start of {k} ({t0}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)
sf.write(str(OUT / 'p3-build_audio_raw.wav'), out * .8, SR)
print('ok')
