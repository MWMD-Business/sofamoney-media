"""Under the floorboard (Sofa Money): tense drone + heartbeat under the torch, board rattles and creaks, dusty thud,
tin lid creak, night-vision scan, pops per price tag, cash at the total, Eddie's pop, silence, then the end groove.
No voice. -> out/sm-floor_audio_raw.wav (48 kHz stereo)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(rattle=.3, lift=1.8, pull=2.4, c1=2.0, dust=2.7, c2=3.3, lid=4.4, c3=4.8, scan=6.0, p0=6.6, p1=7.1, p2=7.6,
         total=8.1, eddie=8.35, c4=9.3, c5=10.4, end=11.6, len=14.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')
got = dict((k, float(v)) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)))
assert got == T, f'timeline differs from index.html: {set(got.items()) ^ set(T.items())}'
D = T['len']; m = Mix(D)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def knock(g=1.0):   # wooden rattle tap
    t = t_(.07); return g * (bp(noise(.07), 300, 2200) * np.exp(-t * 70) + .6 * np.sin(2 * np.pi * 210 * t) * np.exp(-t * 50))
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012))
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
# --- tense bed: drone + heartbeat from frame 0 until the scan, then dead air before the drop ---
dr = drone(T['scan'] + .3); dr *= np.interp(t_(len(dr) / SR), [0, .05, T['lid'], T['scan'] + .3], [0, .8, 1, 0])
m.add(0, dr, .35)
m.add(0, fade(heartbeat(70, 100, T['scan']), .2), .4)
m.add(0, boom(1.6, 38), .35)
# --- the loose board: rattles (same rhythm as the picture: |sin(a*38)| pulses), creaks up, slides away ---
r = np.random.default_rng(5); a = 0.0
while T['rattle'] + a < T['lift'] - .05:
    k = max(0.0, np.sin(a * 3.2))
    if k > .15: m.add(T['rattle'] + a, knock(k), .25, r.uniform(-.2, .2))
    a += np.pi / 38
m.add(T['lift'], creak(.6, 240, 150), .5)
m.add(T['pull'], fade(bp(noise(.6), 200, 1800) * np.interp(t_(.6), [0, .1, .6], [0, 1, 0])), .3)   # scrape
m.add(T['dust'], thud(65), .5); m.add(T['dust'], fade(lp(noise(1.2), 900) * np.exp(-t_(1.2) * 3), .2), .15)   # dust whoomp
m.add(T['c2'] - .3, fade(riser(1.1), .05), .12)
# --- the lid creaks open ---
m.add(T['lid'] - .05, click(), .4); m.add(T['lid'], creak(.55, 520, 330), .45)
m.add(T['lid'] + .3, fade(shimmer(1.2), .3), .15)
# --- scan: night vision, pops, cash at the total, Eddie ---
m.add(T['scan'], load(SND + 'nightvision.wav'), .5)
m.add(T['scan'], fade(scan_hum(T['c4'] - T['scan']), .2), .12)
for p in (T['p0'], T['p1'], T['p2']): m.add(p, load(SND + 'pop.wav'), .4); m.add(p, blip(1400, .06), .12)
m.add(T['total'], load(SND + 'cash.wav'), .45)
m.add(T['eddie'], load(SND + 'pop.wav'), .35); m.add(T['eddie'] + .05, chime(1.0, 1318.5), .15)
# --- punch lines over a soft pad, then the end-card groove ---
pad = warm_pad(T['end'] - T['c4'] + .3); m.add(T['c4'], fade(pad, .3), .15)
B = T['end']; b = .5; prog = [55.0, 49.0, 43.65, 41.2]; mel = [440.0, 523.25, 659.25, 523.25, 493.88, 523.25, 587.33, 493.88]
m.add(B - .4, load(SND + 'whoosh.wav')[::-1], .2); m.add(B, kick(1.4), .7); m.add(B, boom(1.2, 40), .45)
i = 0
while B + i * b / 2 < D - .05:
    t0 = B + i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .7); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .45)
    if i % 4 == 2: m.add(t0, clap(), .5)
    m.add(t0 + b / 4, hat(), .12, .25); m.add(t0, pluck(mel[i % 8]), .18, (-.35, .35)[i % 2]); i += 1
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(1.6 * out) / np.tanh(1.6)
sf.write(str(OUT / 'sm-floor_audio_raw.wav'), out * .8, SR)
print('ok')
