"""Redesign teaser (Sofa Money): no voice. Old site: dark drone, slow pulse, ticks as the update bar fills, a riser.
Tiles flip with a ripple of card flicks, then the drop: boom, party pop, three studio-light clunks and a bright groove.
Whoosh for the scroll and the phone spin-in, a hit when the phone lands, pops on each new line, scan hum and finds,
clicks on the theme changes, a hit on "Coming soon", the end card chirp, and a whoosh back into the loop.
Usage: audio.py -> out/sm-redesign-teaser_audio_raw.wav (48 kHz stereo)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(upd=.45, flip=2.0, rev=2.3, web=3.45, scr=4.25, ph=5.7, s1=6.5, s2=7.7, res=8.4, s3=9.4, s4=10.55, s5=11.75, soon=13.35, end=14.45, loop=16.0, total=16.3)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def kick(g=1.0): t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(48 + 120 * np.exp(-t * 30)) / SR) * np.exp(-t * 9)
def snare(): t = t_(.16); return bp(noise(.16), 1200, 7000) * np.exp(-t * 26) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 130)
def pluck(f, d=.28): t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def flick(f=3500): t = t_(.03); return bp(noise(.03), f * .6, f * 1.6) * np.exp(-t * 160)          # one tile flipping over
def clunk(): t = t_(.5); return np.sin(2 * np.pi * np.cumsum(70 + 40 * np.exp(-t * 40)) / SR) * np.exp(-t * 11) + bp(noise(.5), 1500, 6000) * np.exp(-t * 90) * .5
def popper(): t = t_(.25); return bp(noise(.25), 700, 4500) * np.exp(-t * 28)                     # party popper
m.add(0, lp(noise(D), 300) * .015, 1.0)
# --- old: dark drone, slow pulse, update ticks, riser ---
R = T['rev']; m.add(0, drone(R + .2, 43.65), .22)
for i in range(5): m.add(i * .5, kick(.7), .22)
m.add(T['upd'], blip(880, .08), .25); m.add(T['upd'], load(SND + 'pop.wav'), .3)
for i in range(14): m.add(.75 + i * .08, blip(600 * 2 ** (i / 9), .05), .1, (-.2, .2)[i % 2])
m.add(1.88, chime(.5, 1568.0), .14)
m.add(R - 1.1, riser(1.1), .3)
# --- the tiles flip: one flick per tile as it lands (same timing as index.html) ---
for j in range(10):
    for i in range(16):
        d = i / 15 * .55 + j / 9 * .45
        m.add(T['flip'] + d + .42, flick(2600 + 140 * j + 60 * i), .045, (i / 15 * 2 - 1) * .6)
# --- the drop: boom, popper, three studio light banks switch on ---
m.add(R, kick(1.6), .8); m.add(R, boom(1.6, 44), .55); m.add(R, shimmer(1.2), .22); m.add(R, popper(), .5); m.add(R + .02, load(SND + 'pop.wav'), .35)
for x in (2.3, 2.48, 2.66): m.add(x, clunk(), .45)
b = 60 / 118; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]; bass = [98.0, 82.41, 65.41, 73.42]
def groove(a, z, drums=True):
    i = 0
    while a + i * b / 2 < z - .05:
        t0 = a + i * b / 2
        if drums and i % 2 == 0: m.add(t0, kick(.9), .42)
        if i % 2 == 0: m.add(t0, pluck(bass[(i // 8) % 4], .25), .33)
        if drums and i % 4 == 2: m.add(t0, snare(), .22)
        m.add(t0 + b / 4, hat(), .09, .25); m.add(t0, pluck(mel[i % 8], .25), .11, (-.3, .3)[i % 2]); i += 1
groove(R, T['ph'])
m.add(R, warm_pad(T['end'] - R, 196.0), .1)
m.add(T['web'], load(SND + 'pop.wav'), .3); m.add(T['web'], chime(.6, 1318.5), .1)
m.add(T['scr'], load(SND + 'whoosh.wav'), .22)
# --- the phone spins in (no drums), lands on a hit ---
for k in range(int((T['s1'] - T['ph']) / (b / 2))): m.add(T['ph'] + k * b / 2 + b / 4, hat(), .08, .25)
m.add(T['ph'], load(SND + 'whoosh.wav'), .45); m.add(T['ph'] + .35, load(SND + 'whoosh.wav'), .3); m.add(T['s1'] - .8, riser(.8), .25)
S1 = T['s1']; m.add(S1, kick(1.5), .75); m.add(S1, boom(1.0, 48), .35); m.add(S1, load(SND + 'pop.wav'), .3)
groove(S1, T['end'])
# --- each new screen: whoosh + pop ---
for k in ('s2', 's3', 's4'): m.add(T[k] - .08, load(SND + 'whoosh.wav'), .28); m.add(T[k], load(SND + 'pop.wav'), .25)
m.add(T['s2'] + .05, scan_hum(.7), .14); m.add(T['s2'] + .05, load(SND + 'scanbeep.wav'), .25)
m.add(T['res'], chime(.5, 1046.5), .12)
for k in range(6): m.add(T['res'] + .06 + k * .07, blip(1046.5 * 2 ** (k / 6), .06), .14, (-.3, .3)[k % 2])   # things found
m.add(T['s5'] - .45, load(SND + 'whoosh.wav'), .45); m.add(T['s5'], load(SND + 'pop.wav'), .25)
for k, x in enumerate((.7, 1.05, 1.4)): m.add(T['s5'] + x, click(), .35); m.add(T['s5'] + x, blip((1046.5, 1318.5, 1568.0)[k], .07), .12)
# --- coming soon, end card, loop ---
C = T['soon']; m.add(C, kick(1.4), .7); m.add(C, boom(1.2, 46), .45); m.add(C, shimmer(1.0), .2); m.add(C, chime(.8, 1568.0), .14)
E = T['end']; m.add(E, boom(1.2, 46), .5); m.add(E, load(SND + 'chirp.wav'), .45); m.add(E + .02, chime(.9, 784.0), .2)
m.add(E, warm_pad(T['loop'] - E, 146.83), .18)
m.add(T['loop'] - .1, load(SND + 'whoosh.wav')[:int((D - T['loop'] + .1) * SR)], .4)
out = m.render(duck=.5, fade_out=.01); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.4 * out) / np.tanh(2.4)
sf.write(str(OUT / 'sm-redesign-teaser_audio_raw.wav'), out * .8, SR); print('ok')
