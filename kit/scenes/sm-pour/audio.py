"""Coin pour (Sofa Money): ASMR coin clinks, one per landing coin (same schedule as the picture), a soft bed,
a ding + cash register when it's full, Eddie's pop, then a groove under the end card. No voice.
Usage: audio.py sofa|house -> out/sm-pour-<v>_audio_raw.wav (48 kHz stereo)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
VAR = sys.argv[1] if len(sys.argv) > 1 else 'sofa'
T = dict(full=9.2, eddie=9.45, line=9.9, end=11.3, total=13.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')
got = dict((k, float(v)) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)))
assert got == T, f'timeline differs from index.html: {set(got.items()) ^ set(T.items())}'
NC = 2600 if VAR == 'house' else 3000
assert "NC=VAR==='house'?2600:3000" in src   # same coin count as the picture
LANDS = [.25 + (T['full'] - .25) * ((i + 1) / NC) ** .82 for i in range(NC)]
D = T['total']; m = Mix(D)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def clink(f, d=.14):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 30) + .55 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 45)
                       + .3 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 70)) * (1 - np.exp(-t * 5000))
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012))
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
# --- clinks: every landing up to ~45 a second, the rest become a "shhh" of coins ---
r = np.random.default_rng(3); last = -1
for i, t0 in enumerate(LANDS):
    if t0 - last < 1 / 45: continue
    last = t0; f = r.uniform(2400, 5200); g = r.uniform(.05, .14) * (1.3 if t0 < 1.5 else 1)
    m.add(t0, clink(f), g, r.uniform(-.6, .6))
dens = np.zeros(ix(D))
for t0 in LANDS: dens[min(ix(t0), len(dens) - 1)] += 1
k = np.ones(ix(.15)) / ix(.15); dens = np.convolve(dens, k, 'same') / SR * ix(.15) / .15   # coins per second
sh = bp(noise(D), 2500, 9000) * np.clip(dens / 400, 0, 1)
m.add(0, np.stack([sh, np.roll(sh, 300)], 1), .25)
# --- bed: soft pad that rises with the pile ---
pad = warm_pad(T['full'] + .4, 110.0); pad *= np.interp(t_(len(pad) / SR), [0, .3, T['full'] - 1, T['full'] + .4], [0, .6, 1, 0])
m.add(0, fade(pad, .3), .12)
m.add(T['full'] - 1.2, fade(riser(1.2), .05), .12)
# --- full: ding + cash, Eddie pops ---
m.add(T['full'], fade(chime(1.4, 1046.5), .4), .3); m.add(T['full'], load(SND + 'cash.wav'), .4)
m.add(T['eddie'], load(SND + 'pop.wav'), .4)
# --- end card groove ---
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
sf.write(str(OUT / f'sm-pour-{VAR}_audio_raw.wav'), out * .8, SR)
print('ok', VAR)
