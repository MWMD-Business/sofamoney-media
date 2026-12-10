"""Team story (Instagram Story, 7.5 s), no voice. Ends by flipping over to the 307 BACKEND CREW badge. -> out/sm-teamstory_audio_raw.wav (48 kHz).
Eddie rattles and swells over a riser, BOOM + cash + a shower of coin tinks, a pop and a rising note for each name,
a whoosh for the note, a level-up chime for the follow card, and a short beat from the boom to the end.
Times match T in index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(boom=.95, names=[1.2, 1.62, 1.8, 1.98, 2.16], note=2.45, promo=2.95, flip=5.0, len=7.5)
D = T['len']; m = Mix(D); R = np.random.default_rng(5); B = T['boom']

def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def tink(f, d=.12):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 38)
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.18); return bp(noise(.18), 1200, 6000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)

# 0 - boom: riser, low rumble and a rattle that speeds up as Eddie trembles
m.add(0, riser(B), .35)
m.add(0, lp(noise(B), 120) * np.linspace(.2, 1, int(round(B * SR))), .5)
t0 = .05
while t0 < B - .03:
    k = t0 / B; m.add(t0, tink(R.uniform(2400, 3400), .05), .05 + .12 * k, R.uniform(-.3, .3)); t0 += .11 - .085 * k
# the boom
m.add(B, boom(1.6, 45), .9); m.add(B, hp(noise(.25), 1500) * np.exp(-t_(.25) * 18), .35); m.add(B + .03, load(SND + 'cash.wav'), .35)
for i in range(60):   # coins raining out
    t = B + .03 + R.exponential(.35)
    if t < D - .3: m.add(t, tink(R.uniform(2600, 6500)), R.uniform(.03, .09) * np.exp(-(t - B) * 1.2), R.uniform(-.8, .8))
# a pop and a rising note as each name lands
t = T['names'][0]   # the founder lands big
m.add(t, boom(.9, 70), .35); m.add(t, load(SND + 'cash.wav'), .3); m.add(t, chime(1.0, 783.99), .18); m.add(t + .1, shimmer(.8), .12)
for k, f in enumerate([587.33, 659.25, 783.99, 1046.5], 1):
    t = T['names'][k]; m.add(t, load(SND + 'pop.wav'), .3, (-.4, .4, -.2, .2)[k - 1]); m.add(t, pluck(f, .35), .14)
m.add(T['note'] - .1, load(SND + 'whoosh.wav'), .12)
m.add(T['promo'], load(SND + 'levelup.wav'), .22); m.add(T['promo'] + .3, chime(1.4, 1046.5), .16)
# a short beat from the boom to the end
b = .5; mel = [392.0, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25]; i = 0
while True:
    t = B + .25 + i * b / 2
    if t > T['flip'] - .1: break
    if i % 2 == 0: m.add(t, kick(.9), .42); m.add(t, pluck(98.0, .25), .26)
    if i % 4 == 2: m.add(t, snare(), .14)
    m.add(t + b / 4, hat(), .07, .25); m.add(t, pluck(mel[i % 8], .22), .07, (-.3, .3)[i % 2]); i += 1
# the flip to the 307 badge: whoosh as the card turns, a heavy hit as the badge lands, then a slow pulse
F = T['flip']
m.add(F - .05, load(SND + 'whoosh.wav'), .3); m.add(F + .6, boom(1.4, 42), .8); m.add(F + .6, kick(1.0), .6); m.add(F + .62, hp(noise(.2), 2000) * np.exp(-t_(.2) * 25), .3)
m.add(F + .75, shimmer(1.2), .14); m.add(F + .8, chime(1.6, 659.25), .12)
for k in range(1, 4): m.add(F + .6 + k * .5, kick(.8), .3); m.add(F + .6 + k * .5, pluck(98.0, .3), .2)
out = m.render(fade_out=.35); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-teamstory_audio_raw.wav'), out * .8, SR); print('ok', D, 's')
