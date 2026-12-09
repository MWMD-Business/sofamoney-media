"""TikTok intro (@sofamoney.official): 12 s groove, whoosh on each cut, boom + pop + cash on the end card. -> out/tt-intro_audio_raw.wav"""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
KIT = Path(__file__).resolve().parents[2]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
CUTS = [2.25, 4.5, 6.75]; END = 9.0; D = 12.0
m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012))
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
b = .45; prog = [55.0, 49.0, 43.65, 41.2]; mel = [440.0, 523.25, 659.25, 523.25, 493.88, 523.25, 587.33, 659.25]
i = 0
while i * b / 2 < D - .1:
    t0 = i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .7); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .45)
    if i % 4 == 2: m.add(t0, clap(), .5)
    m.add(t0 + b / 4, hat(), .12, .25); m.add(t0, pluck(mel[i % 8]), .16, (-.35, .35)[i % 2]); i += 1
for c in CUTS: m.add(c - .25, load(SND + 'whoosh.wav'), .3)
m.add(END - .3, load(SND + 'whoosh.wav')[::-1], .25); m.add(END, boom(1.2, 40), .5); m.add(END + .05, load(SND + 'pop.wav'), .45); m.add(END + .15, load(SND + 'cash.wav'), .35)
out = m.render(fade_out=.4); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(3.0 * out) / np.tanh(3.0)
sf.write(str(OUT / 'tt-intro_audio_raw.wav'), out * .8, SR); print('ok')
