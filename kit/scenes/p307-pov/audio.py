"""Project 307 POV fake-outs. Usage: audio.py red|bus|walkie -> out/p3-<v>_audio_raw.wav. Same T as index.html.
Sound effects only, no music: glitch, server hum, digital shimmer, stamp-like hits. The 307 voice (am_echo) pitched down
~5 semitones, same length (asetrate + atempo), whisper-close."""
import sys, subprocess, tempfile, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
V = sys.argv[1]; VO = HERE / f'vo_{V}'
T = dict(n1=.15, freeze=3.0, relax=3.2, open=4.6, f1=7.6, f2=10.8, f3=15.1, punch=18.5, total=20.0)
D = T['total']; m = Mix(D); rg = np.random.default_rng(307)
def load(p):
    x, sr = sf.read(str(p)); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def v307(k):
    src = VO / f'{k}.wav'; sr = sf.info(str(src)).samplerate
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', str(src), '-af', f'asetrate={sr}*0.7492,aresample={sr},atempo=1.3348', f.name], check=True)
        x = load(f.name)
    x = lp(hp(x, 90), 6500); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .1
def glitch(d):
    n = int(round(d * SR)); return bp(noise(d) * (rg.random(n) > .6), 300, 6000) * env(n, .002, d * .6)
hum = lp(np.sin(2 * np.pi * 50 * t_(D)) + .5 * np.sin(2 * np.pi * 100 * t_(D)), 400) * .5 + bp(noise(D), 2000, 4000) * .03
m.add(0, hum, .3)
# ---- hook, cut dead at the freeze
F = T['freeze']; hook = np.zeros(int(F * SR))
def put(x, t0=0.0, g=1.0):
    s = int(t0 * SR); e = min(len(hook), s + len(x))
    if e > s: hook[s:e] += x[:e - s] * g
if V == 'red':                                    # alarm tone pulsing + glitches
    tt = t_(F); put(np.sin(2 * np.pi * 620 * tt) * (np.sin(2 * np.pi * 2 * tt) > 0) * .25)
if V == 'bus':                                    # bus engine rumble + indicator ticks
    tt = t_(F); put(lp(noise(F), 120) * .8 + np.sin(2 * np.pi * 38 * tt) * .2)
    for k in range(5): put(click() * .6, .3 + k * .45)
if V == 'walkie':                                 # static + squelch bursts, red light blinking
    put(bp(noise(F), 1200, 5000) * .15)
    for t0 in (.0, .9, 1.8): put(bp(noise(.15), 1500, 6000) * np.exp(-t_(.15) * 20), t0, .6)
for t0 in (.05, .7, 1.35, 2.0): put(glitch(.18), t0, .8)
hook += drone(F, 41.2) * .5
n = int(.3 * SR); seg = hook[-n:]; pos = np.cumsum(np.linspace(1, 0, n)); hook[-n:] = np.interp(pos, np.arange(n), seg) * np.linspace(1, .2, n)   # tape stop
m.add(0, hook, .8); m.add(0, boom(1.8, 38), .6)
m.add(T['n1'], v307('n1'), 2.4, voice=True)
# ---- "Relax." then the files open
m.add(T['relax'], v307('relax'), 2.4, voice=True)
m.add(T['open'], glitch(.25), .6); sh = shimmer(.8); m.add(T['open'] + .1, sh * np.linspace(1, .4, len(sh)), .3)   # digital shimmer, no key clicks
if V == 'bus': m.add(T['open'], lp(noise(.4), 2500) * env(int(.4 * SR), .02, .3), .5)                             # folder flap
for k in ('f1', 'f2', 'f3'): m.add(T[k], boom(.8, 55), .5); m.add(T[k], thud(80), .6); m.add(T[k], blip(1400, .05), .3)
m.add(T['punch'], boom(1.6, 46), .8); m.add(T['punch'], glitch(.15), .5); 
for i in (1, 2, 3):
    if (VO / f'e{i}.wav').exists(): m.add(T[f'f{i}'] + .1, v307(f'e{i}'), 2.4, voice=True)
if V != 'red': m.add(T['punch'] + .05, v307('punch'), 2.4, voice=True)   # red ends on the name card, no punch line
out = m.render(duck=.6, fade_out=.05); out = hp(out.T, 25).T
sf.write(str(OUT / f'p3-{V}_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok', V)
