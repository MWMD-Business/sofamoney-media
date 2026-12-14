"""Pause gold (Sofa Money): 8 s seamless loop, no voice. A card flick on every video frame (30 a second, a fast riffle),
a 120 bpm groove (16 beats = exactly 8 s), ticking hats, a low pulse, and little Eddie squeaks. Nothing special on the GOLD frame,
so the sound gives nothing away. Tails past 8 s wrap round to the start so the loop has no seam.
Usage: audio.py -> out/pause-gold_audio_raw.wav (48 kHz stereo)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(total=8.0, gold=143)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
D = T['total']; N = int(round(D * SR)); buf = np.zeros((N, 2)); R = np.random.default_rng(3)
def add(t, x, g=1.0, pan=0.0):   # wraps round the loop
    i = int(round(t * SR)) % N; x = x * g; l, r = x * (1 - max(0, pan)), x * (1 + min(0, pan))
    idx = (i + np.arange(len(x))) % N; np.add.at(buf[:, 0], idx, l); np.add.at(buf[:, 1], idx, r)
def flick(): d = .018; t = t_(d); return bp(noise(d), 1800, 7500) * np.exp(-t * 260) + np.sin(2 * np.pi * 900 * t) * np.exp(-t * 400) * .2
def kick(g=1.0): t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(48 + 120 * np.exp(-t * 30)) / SR) * np.exp(-t * 9)
def snare(): t = t_(.16); return bp(noise(.16), 1200, 7000) * np.exp(-t * 26) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 130)
def bass(f, d): t = t_(d); return lp(np.sign(np.sin(2 * np.pi * f * t)) * .6 + np.sin(2 * np.pi * f * t), 500) * np.exp(-t * 4)
def squeak(f): t = t_(.09); return np.sin(2 * np.pi * np.cumsum(f * (1 + .6 * t / .09)) / SR) * env(len(t), .005, .04)
for f in range(int(round(D * 30))): add(f / 30, flick(), R.uniform(.35, .55), R.uniform(-.25, .25))   # one flick per frame, same level on GOLD
b = .5
for i in range(16):
    t0 = i * b; add(t0, kick(), .6)
    if i % 2: add(t0, snare(), .3)
    for h in range(4): add(t0 + h * b / 4, hat(), .12 if h % 2 else .07, .3)
    add(t0, bass([55.0, 55.0, 65.41, 49.0][(i // 4) % 4], .45), .35)
for t0 in (1.3, 3.7, 5.2, 7.1): add(t0, squeak(R.uniform(900, 1300)), .12, -.4)
add(0, lp(noise(D), 300) * .02, 1.0)
out = hp(buf.T, 25).T; out = out / np.max(np.abs(out)); out = np.tanh(1.6 * out) / np.tanh(1.6)
sf.write(str(OUT / 'pause-gold_audio_raw.wav'), out * .8, SR); print('ok')
