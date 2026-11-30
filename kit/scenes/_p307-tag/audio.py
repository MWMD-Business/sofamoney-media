"""Project 307 end tag sound: glitch, server hum, digital shimmer typing, row ticks, stamp hit, CRT off. No music.
Usage: audio.py <file 0|2|3>  ->  out/p307-tag-<file>_audio_raw.wav. Same T as index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
F = sys.argv[1]
T = dict(hud=.15, type=.35, rows=1.05, stamp=2.4, name=3.1, off=4.4, eof=4.6, total=5.0, vo=.75)
D = T['total']; m = Mix(D); rg = np.random.default_rng(307)
def voice307(k):
    """am_echo, tape-slowed ~5 semitones (playing 48k samples as if 64k -> lower and slower), whisper-close."""
    x, sr = sf.read(str(HERE / 'vo' / f'{k}.wav')); x = x.mean(1) if x.ndim > 1 else x
    x = resample_poly(x, 4, 3)                       # 4/3 = +5 semitones of length -> pitch and speed drop
    x = resample_poly(x, SR, sr) if sr != SR else x
    x = lp(hp(x, 90), 6500); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .14
def glitch(d):
    x = noise(d) * (rg.random(int(round(d * SR))) > .6); return bp(x, 300, 6000) * env(int(round(d * SR)), .002, d * .6)
hum = lp(np.sin(2 * np.pi * 50 * t_(D)) + .5 * np.sin(2 * np.pi * 100 * t_(D)), 400) * .5 + bp(noise(D), 2000, 4000) * .03
m.add(0, hum, .35)
m.add(0, glitch(.3), .8); m.add(.02, boom(.6, 60), .5)
sh = shimmer(.75); m.add(T['type'], sh * np.linspace(1, .4, len(sh)), .3)          # digital shimmer, no key clicks
for i in range(3): m.add(T['rows'] + i * .22, blip(1400 + 200 * i, .05), .35)
m.add(T['stamp'], boom(1.2, 48), .9); m.add(T['stamp'], thud(70), .8); m.add(T['stamp'], click(), .6)
m.add(T['name'], glitch(.12), .35)
m.add(T['off'], blip(9000, .04), .3); m.add(T['off'], hp(noise(.15), 3000) * np.exp(-t_(.15) * 30), .4); m.add(T['off'] + .05, thud(50), .5)
m.add(T['vo'], voice307('t' + F), 2.6, voice=True)
out = m.render(duck=.6, fade_out=.05); out = hp(out.T, 25).T
sf.write(str(OUT / f'p307-tag-{F}_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok', F)
