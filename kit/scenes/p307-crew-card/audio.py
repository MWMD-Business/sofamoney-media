"""Project 307 crew card: cinematic synth bed, card spin/clicks, access zips, unlock chimes, the 9c-buzz denied alarm,
member card hits, narrator (am_echo via voice307). All synthesised (the buzz is our own 307-alarm render).
-> out/p307-crew-card_audio_raw.wav (48 kHz stereo, exactly T['total'] long). Same T as index.html."""
import sys, subprocess, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly, fftconvolve
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(vo1=.5, drop=3.0, slot=4.3, reveal=4.5, unlock=[5.5, 6.2, 6.9], lineDur=.55, vo2=5.0, wide=6.4, tier=8.6, vo3=8.7,
         swap=[10.4, 12.2], guest=14.2, buzz=14.5, dark=16.9, members=17.3, vo4=17.4, cards=[17.7, 18.62, 19.54, 20.46, 21.38],
         end=22.3, vo5=23.0, total=25.4)
EJ = .45
D = T['total']; N = int(round(D * SR)); m = Mix(D); rg = np.random.default_rng(307); tt = np.arange(N) / SR
assert len(m.L) == N
SW = [*T['swap'], T['guest']]

def voice307(k):
    """am_echo, tape-slowed ~5 semitones, whisper-close (same as _p307-tag)."""
    x, sr = sf.read(str(HERE / 'vo' / f'{k}.wav')); x = x.mean(1) if x.ndim > 1 else x
    x = resample_poly(x, 4, 3); x = resample_poly(x, SR, sr) if sr != SR else x
    x = lp(hp(x, 90), 6500); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .14
def put(buf, at, x, g=1.0):
    i = int(round(at * SR)); e = min(len(buf), i + len(x)); buf[i:e] += x[:e - i] * g
def room(x, d=.8, wet=.3, k=6):
    ir = noise(d) * np.exp(-t_(d) * k); ir /= np.abs(ir).sum() / 8; return x + fftconvolve(x, ir)[:len(x)] * wet
def glitch(d):
    x = noise(d) * (rg.random(int(round(d * SR))) > .6); return bp(x, 300, 6000) * env(int(round(d * SR)), .002, d * .6)
def saw(f, d):
    ph = np.cumsum(np.broadcast_to(f, (int(round(d * SR)),))) / SR; return 2 * (ph % 1) - 1
def kick(g=1.0):
    t = t_(.5); return (np.sin(2 * np.pi * (45 * t + 75 / 18 * (1 - np.exp(-t * 18)))) * np.exp(-t * 7) + lp(noise(.5), 900) * np.exp(-t * 60) * .3) * g
def hat():
    return hp(noise(.05), 7000) * np.exp(-t_(.05) * 90) * .25
def metal_hit(f=1870):
    """Card-on-metal: a click, a short bright ring and a low knock."""
    t = t_(.6); ring = sum(np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) * a for r, k, a in ((1, 18, 1), (1.53, 26, .6), (2.41, 34, .4), (3.7, 50, .25)))
    y = ring * .25 + np.sin(2 * np.pi * 90 * t) * np.exp(-t * 22) * .8; y[:int(.12 * SR)] += click() * 1.2; return y
def slot_click():
    y = np.zeros(int(.5 * SR)); put(y, 0, click(), 1.3); put(y, .03, thud(110), .7); put(y, .0, metal_hit(2400), .5); return y
def zip_up(d=.55):
    """Access line shooting out: a fast rising tone + air."""
    t = t_(d); f = 300 * (12 ** (t / d)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .25 + bp(noise(d), 1500, 9000) * .5
    return x * (t / d) ** 1.5 * np.exp(-np.maximum(0, t - d * .9) * 40)
def ratchet(d=.6, rate=34):
    y = np.zeros(int(round(d * SR)))
    for k in range(int(d * rate)): put(y, k / rate, tick(), .6 + .4 * rg.random())
    return bp(y, 1500, 8000)
def whoosh(d=.5, lo=300, hi=4000):
    x = bp(noise(d), lo, hi); return x * np.sin(np.linspace(0, np.pi, len(x))) ** 2
def spin_whirr(d):
    """The hook spin: a swish on every half turn, slowing down with the card (same easing as the picture)."""
    t = t_(d); u = np.clip(t / 1.6, 0, 1); ang = (4 * np.pi + .55) * (1 - u) ** 3
    gate = np.abs(np.cos(ang)) ** 6 * (1 - u) ** .7                        # a swish each time the card goes edge-on
    return bp(noise(d), 800, 7000) * lp(gate, 60) * 1.5
def tape_stop(x, d=.35):
    n = int(round(d * SR)); idx = np.cumsum(np.linspace(1, 0, n)); idx = idx[idx < len(x) - 1]
    return np.interp(idx, np.arange(len(x)), x) * np.linspace(1, 0, len(idx))

# ---------------- music bed (D minor). Sections: hook (drone + heartbeat), vault groove 4.5-14.2 (tape stop at the guest card),
#                  silence for the alarm, members pulse 17.3-22.3, end chord.
mus = np.zeros(N)
dr = drone(D, 36.71) * (.5 + .5 * np.clip(tt / 3, 0, 1)); mus += lp(dr, 200) * .5
for at in np.arange(.0, T['drop'], .85): put(mus, at, kick(.55)); put(mus, at + .17, kick(.35))
pad_ch = [73.42, 87.31, 110.0, 146.83, 164.81]
pad = sum(saw(f * (1 + d), D) for f in pad_ch for d in (-.003, .003)) / 10
pad = lp(pad, 900) * (1 + .25 * np.sin(2 * np.pi * .2 * tt))
pmask = np.clip((tt - T['reveal']) / 1.5, 0, 1) * (tt < T['guest']) + np.clip((tt - T['members']) / .3, 0, 1) * np.clip((T['total'] - tt) / 2.5, 0, 1)
mus += pad * lp(pmask.astype(float), 8, 1) * .32
grv = np.zeros(N); BEAT = .6
notes = [73.42, 73.42, 87.31, 73.42, 110.0, 98.0, 87.31, 73.42]
for n, at in enumerate(np.arange(T['reveal'] + 1.9, T['guest'], BEAT / 2)):
    if n % 2 == 0: put(grv, at, kick(.9 if n % 4 == 0 else .6))
    else: put(grv, at, hat())
    put(grv, at, lp(saw(notes[n % 8], .28), 500) * np.exp(-t_(.28) * 9) * .35)
# members: driving pulse locked to the card landings (every 0.46 s)
land = T['cards'][0] + .38
for n, at in enumerate(np.arange(land - .46, T['end'], .46)):
    put(grv, at, kick(1.0)); put(grv, at + .23, hat()); put(grv, at, lp(saw(73.42 if n % 4 < 3 else 87.31, .4), 600) * np.exp(-t_(.4) * 6) * .45)
mus += grv
gs, ms = int(round(T['guest'] * SR)), int(round(T['members'] * SR))
stop = tape_stop(mus[gs:gs + int(1.2 * SR)].copy(), .4)                # the guest card goes in: the music tape-stops
mus[gs:ms] = 0; put(mus, T['guest'], stop)
m.add(0, room(mus, .9, .2), .55)

# ---------------- hook: spin, shimmer, macro sweep
m.add(0, metal_hit(2200), .5); m.add(0, boom(1.6, 40), .5); m.add(0, glitch(.15), .25)
m.add(0, spin_whirr(1.8), .35, pan=-.1)
m.add(.3, shimmer(2.2), .18)
m.add(1.2, whoosh(1.6, 200, 2500), .15, pan=.3)
# ---------------- drop into the reader
m.add(T['drop'], whoosh(1.0, 150, 1800), .35)
m.add(T['slot'], slot_click(), .9); m.add(T['slot'], boom(1.4, 46), .45)
for i, f in enumerate((1400, 1800, 1400)): m.add(T['slot'] + .08 * i, blip(f, .07), .22, pan=(i - 1) * .4)
# ---------------- reveal + access lines + unlocks
m.add(T['reveal'], braam(2.6), .55); m.add(T['reveal'], boom(2.2, 38), .55); m.add(T['reveal'] - .3, riser(.35), .2)
for i, u in enumerate(T['unlock']):
    pan = (-.5, 0, .5)[i]
    m.add(u - T['lineDur'], zip_up(T['lineDur']), .45, pan=-pan)
    m.add(u - .25, ratchet(.55), .22, pan=pan)
    m.add(u, thud(60), .7); m.add(u, click(), .5, pan=pan)
    m.add(u + .02, chime(2.2, (587.33, 698.46, 880.0)[i]), .3, pan=pan)
    for j in range(4): m.add(u + .25 + .07 * j, blip(2200 + 200 * j, .04), .08, pan=pan)
# ---------------- tiers: each card swap = eject swish, flip, click in, reader blips, layer ticks, low hit
LAY = [[1, 1, 1, 1], [0, 1, 1, 0], [0, 0, 0, 1]]
m.add(T['tier'], boom(1.2, 52), .35)
for j in range(4): m.add(T['tier'] + .15 + .07 * j, blip(2000 + 150 * j, .04), .1)
for L, S in enumerate(SW):
    m.add(S - EJ, whoosh(EJ, 600, 5000), .3); m.add(S - EJ + .02, click(), .35)
    m.add(S, slot_click(), .75)
    if L < 2:
        m.add(S, boom(1.0, 55), .3)
        for i, f in enumerate((1400, 1800, 1400)): m.add(S + .08 * i, blip(f, .07), .16, pan=(i - 1) * .4)
        for j in range(4):
            if LAY[L + 1][j]: m.add(S + .07 * j, blip(2000 + 150 * j, .05), .14)
# ---------------- denied: the 9c-buzz (first 2.4 s round, our own 307-alarm render), red boom, power-down after
AL = OUT / '307-alarm_9c-buzz_raw.wav'
if not AL.exists(): subprocess.run([sys.executable, str(KIT / 'scenes/307-alarm/audio.py'), '9c-buzz'], check=True)
al, sr = sf.read(str(AL)); assert sr == SR and len(al) == int(round(4.8 * SR))
al = al[:int(round(2.65 * SR))].copy(); fo = int(.25 * SR); al[-fo:] *= np.linspace(1, 0, fo)[:, None]
m.add(T['buzz'], al, 1.3 * 10 ** (-6 / 20)); m.add(T['buzz'], boom(1.5, 44), .5); m.add(T['buzz'], glitch(.25), .4)
pd = t_(.5); m.add(T['dark'], np.sin(2 * np.pi * np.cumsum(np.linspace(420, 40, len(pd))) / SR) * np.exp(-pd * 4) * .5 + lp(noise(.5), 400) * np.exp(-pd * 8) * .4, .5)
m.add(T['dark'] + .05, thud(50), .5)
# ---------------- members: flash-cut impact, a whoosh + metal hit per card, LED blips
m.add(T['members'], boom(2.0, 40), .7); m.add(T['members'], braam(1.8), .4); m.add(T['members'] - .25, riser(.25), .25); m.add(T['members'], metal_hit(1600), .5)
for k, c in enumerate(T['cards']):
    side = 1 if k % 2 == 0 else -1
    m.add(c, whoosh(.4, 400, 6000), .4, pan=side * .6)
    m.add(c + .36, metal_hit((1870, 2010, 1760, 2140, 1940)[k]), .55, pan=side * .15)
    for i in range(3): m.add(c + .38 + .08 * i, blip((1400, 1800, 1400)[i], .05), .1, pan=(i - 1) * .4)
    if k < 4: m.add(c + .78, whoosh(.42, 200, 2000), .15, pan=-side * .3)
# ---------------- end: the deck settles, final hit, ringing tail under "Members only."
m.add(T['end'], whoosh(.45, 200, 2500), .3); m.add(T['end'] + .4, boom(3.0, 36), .7); m.add(T['end'] + .4, braam(2.8), .35)
m.add(T['end'] + .4, chime(3.0, 293.66) * .6 + chime(3.0, 440.0) * .4, .3); m.add(T['end'] + .5, shimmer(2.5), .15)
# ---------------- narrator
for k in ('vo1', 'vo2', 'vo3', 'vo4', 'vo5'):
    m.add(T[k], voice307('n' + k[-1]), 2.6, voice=True)
out = m.render(duck=.6, fade_out=.4); out = hp(out.T, 25).T
assert out.shape == (N, 2)
sf.write(str(OUT / 'p307-crew-card_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok', out.shape[0] / SR)
