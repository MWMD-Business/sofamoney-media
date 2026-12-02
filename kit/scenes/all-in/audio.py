"""All in on Sofa Money. Usage: audio.py -> out/all-in_audio_raw.wav (48 kHz stereo).
Big build and drop: ticking build under the products, a switch click + drum hit + stamp thump on each PAUSED,
a riser as the orb rises, a big warm drop on the burst, then a bright groove under the hologram tease.
Times are the same as T in index.html."""
import sys, json, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(v1=.25, s1=1.75, s2=2.45, v2=2.8, out=4.5, v3=5.3, rise=5.0, drop=6.8, v4=7.0, ed=6.95, h1=8.1, zoom=9.3, app=10.05, f1=10.25, sc2=12.75, f2=12.95, sc3=15.55, f3=15.75, sc4=17.7, f4=17.9, soon=19.85, f5=20.0, total=22.2)
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def kick(g=1.0):
    t = t_(.35); return g * np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-t * 28)) / SR) * np.exp(-t * 9)
def snare():
    t = t_(.3); return (hp(noise(.3), 1800) * .7 + np.sin(2 * np.pi * 190 * t) * .5) * np.exp(-t * 16)
def hat(): return hp(noise(.05), 7500) * np.exp(-t_(.05) * 80)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t)) * np.exp(-t * 9)
def switch():   # light switch click: two short clicks
    return np.concatenate([hp(noise(.006), 2500) * np.exp(-t_(.006) * 600), np.zeros(int(.012 * SR)), hp(noise(.008), 1800) * np.exp(-t_(.008) * 500) * .7])
# --- bouncy groove from the first frame (fun, not tense) ---
bpm = 112; b = 60 / bpm
mel = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25]   # C major, playful
i = 0
while i * b / 2 < T['drop'] - .35:   # short drop-out right before the burst
    t0 = i * b / 2
    m.add(t0, pluck(mel[i % 8] * (.5 if i % 4 == 0 else 1), .22), .1, (-.3, .3)[i % 2])
    if i % 2 == 0: m.add(t0, kick(.9), .4)
    if i % 4 == 2: m.add(t0, snare(), .2)
    m.add(t0 + b / 4, hat(), .06, .25); i += 1
m.add(0, warm_pad(T['drop'], 130.81), .08)
m.add(0, load(SND + 'whoosh.wav'), .4)
def boing(d=.45):   # cartoon spring for each pause
    t = t_(d); f = 320 * np.exp(-t * 3) + 140; return np.sin(2 * np.pi * np.cumsum(f * (1 + .25 * np.sin(2 * np.pi * 18 * t))) / SR) * np.exp(-t * 5)
for s in ('s1', 's2'):   # click (light off) -> boing + little hit
    m.add(T[s] - .08, switch(), .5); m.add(T[s], boing(), .4); m.add(T[s], kick(1.0), .45)
# rise: riser into the drop, 1 beat of silence-ish before the hit
m.add(T['rise'], riser(T['drop'] - T['rise']), .35)
m.add(T['out'] - .1, load(SND + 'whoosh.wav'), .3)
# --- drop ---
m.add(T['drop'], boom(2.5, 45), .9); m.add(T['drop'], kick(1.5), .9); m.add(T['drop'], shimmer(1.6), .25)
m.add(T['drop'], load(SND + 'levelup.wav'), .35); m.add(T['drop'] + .05, chime(2.0, 1318.5), .15)
m.add(T['drop'], warm_pad(D - T['drop'], 130.81), .16)
notes = [523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99]
i = 0
while T['drop'] + .6 + i * b / 2 < D - .2:
    t0 = T['drop'] + .6 + i * b / 2
    m.add(t0, pluck(notes[i % 8] * (.5 if i % 4 == 0 else 1)), .1, (-.3, .3)[i % 2])
    if i % 4 == 0: m.add(t0, kick(.9), .45)
    if i % 4 == 2: m.add(t0, snare(), .18)
    m.add(t0, hat(), .06, .2); i += 1
# hologram beats: Eddie pops, tags pop, coming soon
m.add(T['ed'], load(SND + 'pop.wav'), .6)
for j in range(4): m.add(T['h1'] + j * .18, load(SND + 'pop.wav'), .35)
m.add(T['h1'] + .2, load(SND + 'cash.wav'), .5)
m.add(T['zoom'], riser(T['app'] - T['zoom']), .3); m.add(T['app'] - .2, load(SND + 'whoosh.wav'), .6)
m.add(T['app'], load(SND + 'levelup.wav'), .35); m.add(T['app'], shimmer(1.2), .15)
for j in range(5): m.add(T['app'] + .05 + j * .08, load(SND + 'pop.wav'), .22)
# app tour: a swipe on each screen, typing, the post tap, slays, rank up, coming soon
for k in ('sc2', 'sc3', 'sc4'): m.add(T[k] - .05, load(SND + 'whoosh.wav'), .35)
for j in range(40): m.add(T['sc2'] + .3 + j * .045, click(), .06)
m.add(T['sc2'] + 2.2, load(SND + 'pop.wav'), .5); m.add(T['sc2'] + 2.3, load(SND + 'cash.wav'), .45)
for j in range(4): m.add(T['sc3'] + .5 + j * .32, load(SND + 'pop.wav'), .35)
m.add(T['sc4'] + 1.5, load(SND + 'levelup.wav'), .35)
m.add(T['soon'], chime(1.5, 1046.5), .2); m.add(D - .9, load(SND + 'chirp.wav'), .35)
# --- voice (am_fenrir), same loudness every line ---
for k in ('v1', 'v2', 'v3', 'v4', 'f1', 'f2', 'f3', 'f4', 'f5'):
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(T[k], x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
out = m.render(duck=.7, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)   # soft-limit the drum hits so the mix can reach -14 LUFS
sf.write(str(OUT / 'all-in_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR)
print('ok')
