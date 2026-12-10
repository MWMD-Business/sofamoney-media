"""307 Intruder: near silence, torch click, breaths, steps, then the crew-card alarm (9c Buzz), CCTV, lock, shutter, voice.
-> out/307-intruder_audio_raw.wav. Same T as index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(torch=1.0, land=4.4, walk=4.8, arrive=7.0, self=7.3, reach=7.65, touch=8.0, zoom=8.25, cctv=8.55, lock=9.0, photo=9.45, inc=9.8, back=10.4, vo=10.65, total=14.2)
D = T['total']; m = Mix(D); rg = np.random.default_rng(307)
def voice307(k):
    """am_echo, tape-slowed ~5 semitones, whisper-close (same as _p307-tag)."""
    x, sr = sf.read(str(HERE / 'vo' / f'{k}.wav')); x = x.mean(1) if x.ndim > 1 else x
    x = resample_poly(x, 4, 3); x = resample_poly(x, SR, sr) if sr != SR else x
    x = lp(hp(x, 90), 6500); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .14
def glitch(d):
    x = noise(d) * (rg.random(int(round(d * SR))) > .6); return bp(x, 300, 6000) * env(int(round(d * SR)), .002, d * .6)
def swish(d=.35):
    x = bp(noise(d), 600, 4000); return x * np.sin(np.linspace(0, np.pi, len(x))) ** 2 * .35
def whoosh(d):
    t = t_(d); return bp(noise(d), 400, 5000) * (t / d) ** 2 * env(len(t), .01, .05)
def shutter():
    a = bp(noise(.03), 2000, 9000) * np.exp(-t_(.03) * 200); y = np.zeros(int(.16 * SR)); y[:len(a)] += a
    i = int(.07 * SR); y[i:i + len(a)] += a * .8; w = bp(noise(.1), 800, 3000) * np.exp(-t_(.1) * 40) * .3; y[int(.02 * SR):int(.02 * SR) + len(w)] += w; return y
def clunk():
    t = t_(.5); return np.sin(2 * np.pi * 55 * t) * np.exp(-t * 16) + bp(noise(.5), 900, 3500) * np.exp(-t * 45) * .6 + np.sin(2 * np.pi * 1870 * t) * np.exp(-t * 30) * .08

# room tone: HVAC + server racks + faint city, the whole way through
tone = lp(noise(D), 220) * .5 + bp(noise(D), 1800, 3600) * .03 + lp(np.sin(2 * np.pi * 60 * t_(D)) + .4 * np.sin(2 * np.pi * 120 * t_(D)), 300) * .25
m.add(0, tone, .22)
m.add(0, lp(noise(D), 120) * (.6 + .4 * np.sin(2 * np.pi * .13 * t_(D))), .12, pan=.6)          # distant traffic through the window
# entry
m.add(0, creak(.7, 150, 105), .25, pan=-.2); m.add(.55, click(), .35)
m.add(T['torch'], click(), .9, pan=.2); m.add(T['torch'] + .01, thud(180) * .2, .3)
for at in (1.4, 2.9, 4.6, 6.2): m.add(at, breath(1.1), .22)
for at in (1.8, 2.7, 3.5, 3.9): m.add(at, swish(.4), .25, pan=rg.uniform(-.3, .3))
# torch lands on the card
m.add(T['land'], boom(1.8, 38), .55); m.add(T['land'], blip(2637, .9) * np.exp(-t_(.9) * 3), .05)
for at in (4.85, 5.54, 6.25, 6.96): m.add(at, step(.8), .55, pan=rg.uniform(-.15, .15))
# he sees himself on the monitor
m.add(T['self'], boom(1.4, 34), .45); m.add(T['self'], strings(1.2, (233.08, 246.94)) * np.linspace(1, 0, int(1.2 * SR)), .18)
m.add(T['reach'] - .1, breath(.4, True), .3); m.add(T['reach'] - .1, swish(.35), .25)
# the card goes off: first cycle of the 9c Buzz alarm (L, W, R beeps + 4 fast hits), synced to the lights
al, sr = sf.read(str(OUT / '307-alarm_9c-buzz_raw.wav')); al = al[:int(2.4 * SR)]
al[-int(.15 * SR):] *= np.linspace(1, 0, int(.15 * SR))[:, None]
m.add(T['touch'], al, 1.3); m.add(T['touch'], boom(1.5, 44), .7); m.add(T['touch'], glitch(.25), .5)
# zoom into the monitor, cut to CCTV
m.add(T['zoom'], whoosh(T['cctv'] - T['zoom']), .5); m.add(T['zoom'] + .1, glitch(.25) * .6, .4)
m.add(T['cctv'], glitch(.2), .8); m.add(T['cctv'], hp(noise(T['back'] - T['cctv']), 3000) * .5, .05)
m.add(T['lock'], clunk(), 1.0); m.add(T['lock'] + .12, clunk() * .6, .6, pan=.3)
m.add(T['photo'], shutter(), .8); m.add(T['photo'], glitch(.12), .5)
for at, n in ((T['touch'] + .15, 29), (T['lock'], 14), (T['photo'] + .05, 28), (T['inc'], 30)):
    for k in range(0, n, 3): m.add(at + k * .012, blip(3200 + 300 * (k % 2), .012), .12)
# back to the card, voice
m.add(T['back'], boom(2.2, 36), .5); m.add(T['back'], hp(noise(.3), 4000) * np.exp(-t_(.3) * 20), .2)
m.add(T['back'] + .1, scan_hum(T['total'] - T['back'] - .1) * .3, .2)
m.add(T['vo'], voice307('n1'), 2.6, voice=True)
out = m.render(duck=.6, fade_out=.3); out = hp(out.T, 25).T
sf.write(str(OUT / '307-intruder_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok')
