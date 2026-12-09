"""Wait for the Drop (Sofa Money), no voice. -> out/sm-drop_audio_raw.wav (48 kHz).
Every bounce plays the next note of an original 16-note tune (bell + clink), coins clink into the pile, a pad and riser
build under it. At the drop: silence for a beat, glass smash, bass drop, coin shower, then the groove.
Hit times come from sim.js through hits.mjs, so they match the picture exactly."""
import json, re, subprocess, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
H = json.loads(subprocess.run(['node', str(HERE / 'hits.mjs')], capture_output=True, text=True, check=True).stdout)
T = dict(big=1.6, drop=H['drop'], eddie=12.3, msg=12.7, len=15.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
FLY = .42; assert 'const FLY=.42;' in src
D = T['len']; m = Mix(D); R = np.random.default_rng(5); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def clink(f, d=.18):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 40)) * (1 - np.exp(-t * 4000))
def bell(f, d=.6):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t * 6) + .15 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 10)) * np.exp(-t * 5) * (1 - np.exp(-t * 3000))
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.18); return bp(noise(.18), 1200, 6000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
nt = lambda s: 440 * 2 ** (s / 12)   # semitones from A4
TUNE = [0, 3, 7, 10, 7, 3, 5, 7, 12, 10, 7, 5, 3, 5, 7, 3]   # original phrase, A minor pentatonic-ish
Dr = T['drop']
m.add(0, lp(noise(D), 400) * .02, 1.0)
m.add(0, fade(warm_pad(Dr, 130.81), .3), .12)                    # pad under the build
m.add(Dr - 3.0, fade(riser(2.9), .05), .16)
for h in H['hits']:
    if h['t'] >= Dr - .05: continue
    k = h['k']; f = nt(TUNE[k % 16] + (12 if k >= 32 else 0)) * (1 if h['kind'] == 1 else .5)
    m.add(h['t'], bell(f, .7), .2, float(np.clip(R.normal(0, .25), -.5, .5))); m.add(h['t'], clink(3600 + 300 * (k % 5), .08), .08)
    for j in range(min(h['m'], 8)):   # coins landing in the pile
        m.add(h['t'] + FLY + j * .02, clink(R.uniform(2400, 5200), R.uniform(.05, .12)), .07 / np.sqrt(min(h['m'], 8)), R.uniform(-.4, .4))
# THE DROP
m.add(Dr, bp(noise(.6), 2500, 12000) * np.exp(-t_(.6) * 7), .45)   # glass smash
for j in range(14): m.add(Dr + R.uniform(0, .5), clink(R.uniform(5000, 9000), .25), .08, R.uniform(-.8, .8))   # glass tinkles
m.add(Dr, boom(1.6, 38), .65); m.add(Dr, kick(1.3), .55); m.add(Dr, load(SND + 'cash.wav'), .28); m.add(Dr + .05, shimmer(1.5), .2)
for _ in range(260):
    t0 = Dr + .15 + R.gamma(2.0, .35); g = .1 * np.exp(-(t0 - Dr) * .8)
    if t0 < D - .2: m.add(t0, clink(R.uniform(2400, 6000), R.uniform(.05, .16)), g * R.uniform(.5, 1), R.uniform(-.8, .8))
b = .66; i = 0
while True:
    t0 = Dr + b / 2 + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(1.0), .45); m.add(t0, pluck(55.0 * 2 ** ((0, 0, 3, -2)[(i // 4) % 4] / 12), .3), .35)
    if i % 4 == 2: m.add(t0, snare(), .15)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, bell(nt(TUNE[i % 16] + 12), .3), .08, (-.3, .3)[i % 2]); i += 1
E = T['eddie']; m.add(E, load(SND + 'pop.wav'), .3); m.add(E + .1, load(SND + 'levelup.wav'), .22); m.add(E, fade(chime(1.2, 1046.5), .3), .2)
m.add(T['msg'], load(SND + 'chirp.wav'), .25)
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-drop_audio_raw.wav'), out * .8, SR); print('ok', len(H['hits']), 'hits')
