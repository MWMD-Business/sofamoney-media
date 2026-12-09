"""Are you broke? (Sofa Money): crickets + a creaky wallet + a moth, then the night-vision scan drop, pops on the tags,
Eddie's pop + walkie chirp, a light groove under the narrator. -> out/sm-broke_audio_raw.wav (48 kHz)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(vo1=.35, open=1.15, moth=1.4, whip=2.55, vo2=2.9, scan=3.2, tag1=3.45, tag2=3.7, tag3=3.95, total=4.3, eddie=5.0, vo3=5.4, top=7.55, handle=8.4, len=10.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
D = T['len']; m = Mix(D); R = np.random.default_rng(5); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def vo(n): return load(str(HERE / 'vo' / f'{n}.wav'))
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def cricket():   # three quick chirps
    t = t_(.24); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 12.5 * t) > .3) * np.exp(-t * 4) * (1 - np.exp(-t * 400))
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
# --- the broke part: room tone, crickets, low drone ---
m.add(0, lp(noise(D), 300) * .03, 1.0)
m.add(0, fade(drone(T['whip'] + .2, 43.65), .3), .25)
for t0 in (.05, .9, 1.75): m.add(t0, cricket(), .1, .5)
m.add(T['open'] - .05, creak(.45, 260, 170), .4)                       # leather creak
m.add(T['open'] + .35, thud(90), .25)                                   # lid lands
ma = T['moth']; d = 1.4; flap = bp(noise(d), 150, 900) * (.5 + .5 * np.sin(2 * np.pi * 11 * t_(d))) ** 2 * env(ix(d), .1, .5)
m.add(ma, flap, .35, -.2)                                               # moth wings
# --- the turn: whoosh, night-vision scan, pops on the tags, cash ---
m.add(T['whip'] - .2, load(SND + 'whoosh.wav'), .4)
m.add(T['scan'] - .05, load(SND + 'nightvision.wav'), .4); m.add(T['scan'], fade(scan_hum(1.0), .2), .12)
for k in ('tag1', 'tag2', 'tag3'): m.add(T[k], load(SND + 'pop.wav'), .45); m.add(T[k], load(SND + 'scanbeep.wav'), .15)
m.add(T['total'], load(SND + 'cash.wav'), .3)
# light groove from the scan to the end, under the voice
b = 60 / 120; mel = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 880.0, 783.99]; i = 0
while True:
    t0 = T['scan'] + i * b / 2
    if t0 > D - .1: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck((98.0, 87.31, 110.0, 98.0)[(i // 8) % 4], .3), .3)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .1, (-.3, .3)[i % 2]); i += 1
m.add(T['scan'], warm_pad(D - T['scan'], 196.0), .1)
# --- Eddie pops out, walkie chirp before the ask, a little sparkle on "top comment" ---
m.add(T['eddie'], load(SND + 'pop.wav'), .5); m.add(T['eddie'], boom(.8, 50), .25); m.add(T['eddie'] + .05, load(SND + 'levelup.wav'), .2)
m.add(T['vo3'] - .25, load(SND + 'chirp.wav'), .35)
m.add(T['top'], fade(chime(.8, 1318.5), .2), .15)
# --- narrator ---
for k, n in (('vo1', 'n1'), ('vo2', 'n2'), ('vo3', 'n3')): m.add(T[k], vo(n), 3.3, voice=True)
for k, n in (('vo1', 'n1'), ('vo2', 'n2'), ('vo3', 'n3')): print(n, 'from', T[k], 'to', round(T[k] + len(vo(n)) / SR, 2))
out = m.render(duck=.6, fade_out=.5); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(1.6 * out) / np.tanh(1.6)
sf.write(str(OUT / 'sm-broke_audio_raw.wav'), out * .8, SR); print('ok')
