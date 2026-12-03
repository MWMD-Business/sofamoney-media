"""First look at Sofa Money (UI motion reel). Usage: audio.py -> out/first-look_audio_raw.wav (48 kHz stereo).
Airy synth pads + a soft plucky groove, and a small sound on every UI action (pills, dive, notification, camera ticks,
shutter, typing, results, whooshes, slider ticks, tab pops, Euro Eddie, final title). Times match T in index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(l1=.35, l1b=2.12, dive=2.3, B=3.0, l2=3.2, C=5.55, l3=5.75, D=7.2, l4=7.4, E=9.05, l5=9.25, win=10.05, F=10.6, l6=10.95,
         push=13.05, G=13.3, l7=13.55, circ=14.95, H=15.58, l8=15.7, I=16.7, fly=17.75, total=20.2)
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def pluck(f, d=.35):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 8)
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 90 * np.exp(-t * 30)) / SR) * np.exp(-t * 11)
def hat(): return hp(noise(.04), 8000) * np.exp(-t_(.04) * 90)
def key():   # soft keyboard tick
    return hp(noise(.012), 2500) * np.exp(-t_(.012) * 380)
def shutter():
    return np.concatenate([hp(noise(.02), 1800) * np.exp(-t_(.02) * 200), np.zeros(int(.03 * SR)), hp(noise(.05), 1200) * np.exp(-t_(.05) * 70) * .8])
# --- music: four airy chords, then a soft groove once the UI starts ---
for i, root in enumerate([146.83, 123.47, 98.0, 110.0, 146.83, 123.47, 98.0, 110.0, 146.83]):
    t0 = i * 2.4
    if t0 < D: m.add(t0, warm_pad(min(2.9, D - t0), root), .1)
arp = [587.33, 739.99, 880.0, 1108.73, 880.0, 739.99, 493.88, 739.99]
b8 = 60 / 96 / 2; i = 0
while T['B'] + i * b8 < D - .3:
    t0 = T['B'] + i * b8
    m.add(t0, pluck(arp[i % 8] * (.5 if i % 8 == 0 else 1)), .07, (-.35, .35)[i % 2])
    if i % 4 == 0: m.add(t0, kick(.8), .28)
    m.add(t0 + b8 / 2, hat(), .03, .3); i += 1
# --- opener ---
m.add(0, shimmer(2.0), .12)
for k in (2, 5): m.add(T['l1'] + [0, .3, .36, .54, .74, .86][k] - .03, load(SND + 'pop.wav'), .28)
m.add(T['dive'] - .5, riser(.8), .25); m.add(T['dive'], load(SND + 'whoosh.wav'), .55); m.add(T['B'], boom(1.4, 48), .35)
# --- UI sounds ---
m.add(T['B'] + .05, chime(.8, 1318.5), .16); m.add(T['B'] + .05, blip(1760, .06), .12)
m.add(T['C'], load(SND + 'whoosh.wav'), .3)
for o in (.36, .98): m.add(T['l3'] + o, click(), .35)
m.add(T['l3'] + 1.06, shutter(), .55); m.add(T['l3'] + 1.0, load(SND + 'scanbeep.wav'), .3)
m.add(T['D'], load(SND + 'whoosh.wav'), .25)
for j in range(26): m.add(T['l4'] + .16 + j * .044, key(), .12)
m.add(T['l4'] + 1.32, load(SND + 'pop.wav'), .3)
m.add(T['E'] - .05, load(SND + 'whoosh.wav'), .4); m.add(T['l5'], kick(1.0), .4); m.add(T['l5'] + .24, kick(1.2), .5)
m.add(T['win'] + .4, load(SND + 'whoosh.wav'), .45); m.add(T['F'], load(SND + 'whoosh.wav'), .25)
for j in range(22): m.add(T['l6'] + .58 + j * .057, click(), .1)
m.add(T['push'], riser(.35), .2); m.add(T['push'] + .25, load(SND + 'whoosh.wav'), .4)
for o in (0, .34): m.add(T['l7'] + o, blip(1320, .05), .12)
for o in (.62, 1.0): m.add(T['l7'] + o, load(SND + 'pop.wav'), .3)
m.add(T['circ'], load(SND + 'whoosh.wav'), .3); m.add(T['circ'] + .25, shimmer(1.0), .12)
m.add(T['H'], load(SND + 'pop.wav'), .45); m.add(T['H'] + .05, chime(1.2, 1046.5), .14)
for j in range(10): m.add(T['l8'] + j * .06, key(), .1)
m.add(T['I'], load(SND + 'whoosh.wav'), .3)
for j in range(10): m.add(T['I'] + .35 + j * .08, key(), .12)
m.add(T['fly'] - .1, riser(.4), .25); m.add(T['fly'], load(SND + 'whoosh.wav'), .5)
m.add(T['fly'] + .75, shimmer(1.6), .2); m.add(T['fly'] + .75, chime(2.0, 880), .14); m.add(T['fly'] + .75, boom(1.6, 55), .25)
m.add(D - 1.0, load(SND + 'chirp.wav'), .3)
# --- narrator ---
for k in ('l1', 'l1b', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8'):
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(T[k], x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
out = m.render(duck=.6, fade_out=.4); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.0 * out) / np.tanh(2.0)   # soft-limit so the mix reaches -14 LUFS
sf.write(str(OUT / 'first-look_audio_raw.wav'), out * .8, SR)
print('ok')
