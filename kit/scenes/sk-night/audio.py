"""Phone dies at 1 am (Safe Key): rain on a night street, the phone dies, the keys, one tap, Mom's phone lights up.
Usage: audio.py -> out/sk-night_audio_raw.wav (48 kHz stereo).
Frame 0: low-battery chime over rain and a sub hit. Tense bed (drone + slow heartbeat) under the rain. Power-down sweep when it dies.
Keys jingle, the tag hums on, a soft pop for the label, the tap clicks with an NFC chime and a "sent" ding.
Hard cut into Mom's quiet room: a hit and the phone buzzing on the wood, muffled rain on the window. Her lamp clicks on,
silence, then the drop and a calm groove under the end card. No effect sits on the start of a spoken line (asserted)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h=.2, die=2.0, crane=2.55, w1=2.85, keys=4.85, k1=5.3, lbl=6.34, ph2=6.85, t1=7.35, tap=8.85, sent=9.12, cut=9.45, p1=9.8,
         lamp=11.9, drop=12.35, end=12.65, c=12.95, total=15.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
VO = [('h', T['h']), ('w1', T['w1']), ('k1', T['k1']), ('t1', T['t1']), ('p1', T['p1']), ('c', T['c'])]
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
def buzz(d=.26):   # a phone vibrating on wood
    t = t_(d); return lp(np.sign(np.sin(2 * np.pi * 150 * t)) * .6 + noise(d) * .2, 900) * env(len(t), .01, .05)
# --- street bed: rain (stereo) + drone + slow heartbeat, all gone at the cut ---
C = T['cut']; tb = t_(C)
rl, rr_ = rain(C, 1.4), rain(C, 1.4); rE = np.interp(tb, [0, .02, C - .03, C], [0, 1, 1, 0])
dr = drone(C, 41.2) * .5 + heartbeat(58, 72, C) * .35
m.add(0, np.stack([rl * rE * .55 + dr * rE, rr_ * rE * .55 + dr * rE], 1), .6)
pad = warm_pad(T['tap'] - T['k1'] + .4, 110.0); m.add(T['k1'], fade(pad, .4), .09)   # hope comes in with the keys
# --- room bed: quiet room tone and muffled rain on the window, fades out under the punch line ---
Dr = T['drop'] - C; tr = t_(Dr); rmE = np.interp(tr, [0, .05, Dr - .6, Dr - .3], [0, 1, 1, 0])
m.add(C, np.stack([lp(rain(Dr, .8), 900) * rmE, lp(rain(Dr, .8), 900) * rmE], 1), .35)
m.add(C, drone(Dr, 55.0) * rmE, .25)
# --- frame 0: low battery ---
fx(0, kick(1.2), .5, sub=True); fx(0, boom(1.2, 40), .4, sub=True)
fx(0, blip(1046.5, .09), .45); fx(.085, blip(784.0, .09), .4)
# --- it dies ---
fx(T['die'], fade(sweep(.38, 520, 70) * np.exp(-t_(.38) * 4), .08), .35); fx(T['die'], click(), .3); fx(T['die'], thud(50), .5, sub=True)
fx(T['crane'] - .05, fade(bp(noise(.22), 300, 3000) * np.sin(np.pi * t_(.22) / .22), .05), .18)   # the camera rises
# --- the keys and the tag ---
fx(T['keys'], jingle(.16, 7), .3, -.2)
fx(T['k1'] + .35, fade(shimmer(.5), .15), .1, -.2); fx(T['k1'] + .35, fade(sweep(.5, 180, 360) * env(ix(.5), .1, .3), .1), .05, sub=True)
fx(T['lbl'], load(SND + 'pop.wav'), .18, -.3)
fx(T['ph2'], fade(bp(noise(.2), 600, 5000) * np.sin(np.pi * t_(.2) / .2), .04), .14, .4)
# --- the tap ---
fx(T['tap'], click(), .4, .3); fx(T['tap'] + .02, jingle(.1, 11), .12, .3)
fx(T['tap'] + .04, blip(1318.5, .07), .25, .3); fx(T['tap'] + .11, blip(1760.0, .09), .22, .3)
fx(T['sent'], fade(chime(.3, 1568.0), .1), .16, .3)
# --- cut to Mom's room: hit + buzz; her lamp clicks on ---
fx(C, thud(55), .6, sub=True); fx(C, boom(.8, 44), .4, sub=True)
fx(C + .02, buzz(), .3); fx(T['lamp'], click(), .35, -.3)
# --- silence, a breath in, the drop ---
B = T['drop']
fx(B - .4, load(SND + 'whoosh.wav')[::-1], .25)
fx(B, kick(1.5), .7, sub=True); fx(B, boom(1.3, 45), .5, sub=True); fx(B, load(SND + 'whoosh.wav'), .4); fx(B, shimmer(.4), .18)
fx(T['end'], fade(chime(.25, 1318.5), .1), .1)
b = .5; prog = [73.42, 61.74, 49.0, 55.0]; mel = [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]
for i in range(int((D - B) / (b / 2)) + 1):
    t0 = B + i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .7); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .45)
    if i % 4 == 2: m.add(t0, clap(), .6)
    m.add(t0 + b / 4, hat(), .14, .25)
    m.add(t0, pluck(mel[i % 8] * (1 if bar % 2 == 0 else .89)), .22, (-.35, .35)[i % 2])
m.add(B, warm_pad(D - B, 146.83), .2)
# --- narrator ---
for k, t0 in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(t0, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for (k, t0), (k2, t1) in zip(VO, VO[1:]):
    assert t0 + sf.info(str(HERE / 'vo' / f'{k}.wav')).duration < t1, f'{k} runs into {k2}'
for k, t0 in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < t0 + .2 and z > t0 - .02]
    assert not hit, f'effect on the start of {k} ({t0}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)
sf.write(str(OUT / 'sk-night_audio_raw.wav'), out * .8, SR)
print('ok')
