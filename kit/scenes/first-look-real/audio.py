"""First Look, real screens (Sofa Money): no voice. Scan: soft camera hum, a blip + click per captured angle, shutter.
Then a beat drops, the camera dives into the phone, a whoosh per selling step, pops on highlights, clicks on taps, cash on 'I sold it', level-up on the board, a boom on the logo,
and a whoosh back into the loop. Usage: audio.py -> out/first-look-real_audio_raw.wav (48 kHz stereo)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(a1=.45, a2=1.25, a3=2.05, a4=2.85, shut=3.35, res=3.65, turn=3.75, app=4.75, tap0=6.75, s2=7.0, tapc=8.6, tap1=9.85, s3=10.1, tap2=12.2, s4=12.45, s5=13.9, rev=15.7, loop=17.2, total=17.5)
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
def tapclick(): t = t_(.04); return bp(noise(.04), 2000, 8000) * np.exp(-t * 180) + np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 220) * .3
def shutter(): t = t_(.12); x = bp(noise(.12), 1500, 7000) * (np.exp(-t * 90) + .6 * np.exp(-np.maximum(t - .05, 0) * 90) * (t > .05)); return x
m.add(0, lp(noise(D), 350) * .02, 1.0)
# --- scan: hum + pulse bed, a blip per angle ---
S = T['res']; m.add(0, scan_hum(S), .2); m.add(0, kick(.7), .4)
for i in range(int(S / .25)): m.add(i * .25, lp(noise(.12), 500) * np.exp(-t_(.12) * 25), .18)   # soft pulse
for i, k in enumerate(('a1', 'a2', 'a3', 'a4')): m.add(T[k], blip(1046.5 * 2 ** (i / 4), .09), .3); m.add(T[k], tapclick(), .3)
m.add(T['a4'] + .1, chime(.6, 1568.0), .15)
m.add(T['shut'] - .4, riser(.4), .2); m.add(T['shut'], shutter(), .7)
# --- the drop on the result ---
m.add(S, kick(1.6), .8); m.add(S, boom(1.4, 44), .5); m.add(S, shimmer(1.0), .2); m.add(T['turn'], load(SND + 'whoosh.wav'), .4)
b = 60 / 124; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
i = 0
while S + i * b / 2 < T['rev'] - .05:
    t0 = S + i * b / 2
    if i % 2 == 0: m.add(t0, kick(.9), .45); m.add(t0, pluck([98.0, 82.41, 65.41, 73.42][(i // 8) % 4], .25), .35)
    if i % 4 == 2: m.add(t0, snare(), .25)
    m.add(t0 + b / 4, hat(), .1, .25); m.add(t0, pluck(mel[i % 8], .25), .12, (-.3, .3)[i % 2]); i += 1
m.add(S, warm_pad(T['rev'] - S, 196.0), .12)
# --- the dive into the phone, then each selling step: whoosh in, pop on highlights, click on taps ---
m.add(T['app'] - .35, riser(.35), .2); m.add(T['app'], load(SND + 'whoosh.wav'), .4)
for k in ('s2', 's3', 's4', 's5'): m.add(T[k] - .1, load(SND + 'whoosh.wav'), .4)
for hl in (T['app'] + .25, T['s2'] + .2, T['s2'] + 2.0, T['s4'] + .25, T['s5'] + .8): m.add(hl, load(SND + 'pop.wav'), .3)
for i, f in enumerate((.2, .55, .9, 1.25)): m.add(T['s3'] + f, blip(880 * 2 ** (i / 6), .07), .25)   # form fields fill in
for k in ('tap0', 'tapc', 'tap1', 'tap2'): m.add(T[k], tapclick(), .6)
m.add(T['tapc'] + .1, chime(.4, 1318.5), .15)          # copied
m.add(T['tap1'] + .05, load(SND + 'cash.wav'), .45)    # sold
m.add(T['tap2'] + .05, load(SND + 'chirp.wav'), .4)    # sent
m.add(T['s5'] + .8, load(SND + 'levelup.wav'), .35)
# --- logo, then loop ---
R_ = T['rev'] + .25; m.add(R_, boom(1.2, 46), .6); m.add(R_, load(SND + 'chirp.wav'), .5); m.add(R_ + .02, chime(.9, 784), .2)
m.add(R_, warm_pad(T['loop'] - R_, 146.83), .2)
m.add(T['loop'] - .1, load(SND + 'whoosh.wav')[:int((D - T['loop'] + .1) * SR)], .4)
out = m.render(duck=.5, fade_out=.01); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(1.7 * out) / np.tanh(1.7)
sf.write(str(OUT / 'first-look-real_audio_raw.wav'), out * .8, SR); print('ok')
