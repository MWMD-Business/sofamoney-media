"""307 Intruder: near silence. Door CCTV, POV torch in the dark, creep to the desk, the card alarm (9c Buzz, 4.8 s),
maglock, shutter, then a distant police siren under the narrator. No music. All synthesised.
-> out/307-intruder_audio_raw.wav (48 kHz stereo, exactly T['total'] long). Same T as index.html."""
import sys, json, subprocess, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly, fftconvolve
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(open=.6, enter=1.6, inside=3.4, shut=3.6, pov=4.6, torch=5.4, land=9.4, cc1=10.2, walk=10.4, arrive=14.4, reach=15.6,
         touch=16.6, door2=17.8, lock=18.0, back2=19.2, photo=19.6, inc=20.2, back=21.4, vo=21.7, police=21.9, vo2=25.3, total=28.6)
D = T['total']; N = int(round(D * SR)); m = Mix(D); rg = np.random.default_rng(307); tt = np.arange(N) / SR
assert len(m.L) == N
def pov(t): return (T['pov'] <= t) & (t < T['cc1'])        # his POV; everything else up to T.back is a CCTV camera

def voice307(k):
    """am_echo, tape-slowed ~5 semitones, whisper-close (same as _p307-tag)."""
    x, sr = sf.read(str(HERE / 'vo' / f'{k}.wav')); x = x.mean(1) if x.ndim > 1 else x
    x = resample_poly(x, 4, 3); x = resample_poly(x, SR, sr) if sr != SR else x
    x = lp(hp(x, 90), 6500); return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .14
def glitch(d):
    x = noise(d) * (rg.random(int(round(d * SR))) > .6); return bp(x, 300, 6000) * env(int(round(d * SR)), .002, d * .6)
def swish(d=.35):
    """Cloth: band noise with a slow sweep and a fibre grain, not a clean whoosh."""
    x = bp(noise(d), 500, 3500) * (1 + .6 * np.clip(lp(noise(d), 60) * 6, -1, 1))
    return x * np.sin(np.linspace(0, np.pi, len(x))) ** 2 * .35
def shutter():
    a = bp(noise(.03), 2000, 9000) * np.exp(-t_(.03) * 200); y = np.zeros(int(.16 * SR)); y[:len(a)] += a
    i = int(.07 * SR); y[i:i + len(a)] += a * .8; w = bp(noise(.1), 800, 3000) * np.exp(-t_(.1) * 40) * .3; y[int(.02 * SR):int(.02 * SR) + len(w)] += w; return y
def clunk():
    t = t_(.5); return np.sin(2 * np.pi * 55 * t) * np.exp(-t * 16) + bp(noise(.5), 900, 3500) * np.exp(-t * 45) * .6 + np.sin(2 * np.pi * 1870 * t) * np.exp(-t * 30) * .08
def put(buf, at, x, g=1.0):
    i = int(round(at * SR)); e = min(len(buf), i + len(x)); buf[i:e] += x[:e - i] * g
def room(x, d=.45, wet=.25, k=10):
    ir = noise(d) * np.exp(-t_(d) * k); ir /= np.abs(ir).sum() / 8; return x + fftconvolve(x, ir)[:len(x)] * wet

def hinge(d, r0, r1, g=1.0):
    """Door hinge creak = stick-slip: an irregular pulse train (r0 -> r1 pulses/s) ringing a few metal/wood modes."""
    t = t_(d); r = np.linspace(r0, r1, len(t)) * (1 + .35 * np.clip(lp(noise(d), 4) * 25, -1, 1))
    ph = np.cumsum(r) / SR; p = np.diff(np.floor(ph), prepend=0) * rg.uniform(.4, 1, len(t))
    x = sum(a * bp(p, fc * .97, fc * 1.03) for fc, a in ((640, 1), (1130, .8), (1780, .6), (2650, .35)))
    gate_ = np.clip(lp(noise(d), 6) * 30 + .6, 0, 1)         # it sticks and slips, not one steady tone
    x = lp(x, 4000) * gate_ * env(len(t), d * .2, d * .35, 2); return x / np.max(np.abs(x)) * g
def handle():
    y = np.pad(click() * .8, (0, int(.3 * SR))); ring = sum(np.sin(2 * np.pi * f * t_(.25)) * np.exp(-t_(.25) * k) for f, k in ((1930, 30), (3170, 40), (4710, 55)))
    put(y, 0, ring, .05); put(y, .06, lp(noise(.04), 1500) * np.exp(-t_(.04) * 90) * .4); return y
def sneaker(w):
    """Soft sneaker on office carpet: heel, sole roll, toe, a little fibre grit."""
    d = .4; t = t_(d); x = lp(noise(d), 600) * np.exp(-t * 50) + np.sin(2 * np.pi * rg.uniform(75, 95) * t) * np.exp(-t * 40) * .35
    o = rg.uniform(.04, .07); r = np.zeros(len(t)); put(r, o, bp(noise(.14), 250, 1800) * np.sin(np.linspace(0, np.pi, int(.14 * SR))) ** 2 * .35)
    put(r, o + rg.uniform(.07, .12), lp(noise(.05), 1400) * np.exp(-t_(.05) * 70) * .45)
    x += r + hp(noise(d), 2500) * np.exp(-t * 35) * .04
    return lp(x, 1400 + 2600 * w) * env(len(t), .002, .1) * w
def scuff():
    """Stumbling step: the sole drags across the carpet, then the heel catches."""
    d = .32; x = bp(noise(d), 350, 3000) * (1 + .7 * np.clip(lp(noise(d), 80) * 8, -1, 1)) * np.sin(np.linspace(0, np.pi, int(d * SR))) * .3
    put(x, d * .7, sneaker(1.0) * 1.2); return x
def breath_noise(d, inhale):
    n = noise(d)
    if inhale: return bp(n, 1400, 6000) * .55 + bp(n, 380, 1000) * .3 + bp(n, 2100, 3000) * .35   # "hee", airy through the mouth
    return bp(n, 280, 1500) * .7 + bp(n, 1500, 3500) * .2                                          # "haa", lower and softer
def gasp():
    d = .4; t = t_(d); x = breath_noise(d, True) * 2.2
    v = signal.sawtooth(2 * np.pi * np.cumsum(np.linspace(210, 160, len(t))) / SR)               # a trace of voice in the gasp
    x += sum(a * bp(v, f * .9, f * 1.1) for f, a in ((650, .5), (1100, .35), (2500, .15))) * .25
    return x * np.minimum(1, t / .015) * np.exp(-t * 7)

# ---- room tone: HVAC + server racks + faint city, the whole way through (CCTV adds a faint camera hiss)
tone = lp(noise(D), 220) * .5 + bp(noise(D), 1800, 3600) * .03 + lp(np.sin(2 * np.pi * 60 * tt) + .4 * np.sin(2 * np.pi * 120 * tt), 300) * .25
m.add(0, tone, .2)
m.add(0, lp(noise(D), 120) * (.6 + .4 * np.sin(2 * np.pi * .13 * tt)), .1, pan=.6)          # distant traffic through the window
m.add(0, hp(noise(D), 3000) * lp(~pov(tt) & (tt < T['back']), 40, 1), .03)

# ---- 0-4.6 door camera: handle, slow creak open, he steps in, the door swings shut by itself, soft latch
door = np.zeros(N)
put(door, .48, handle(), .5)
put(door, T['open'], hinge(1.45, 45, 95), .45)
put(door, T['shut'], hinge(.75, 110, 60), .18); put(door, T['shut'] + .3, lp(noise(.6), 300) * env(int(.6 * SR), .3, .3, 2), .25)
put(door, 4.45, click(), .3); put(door, 4.45, thud(95), .12)
m.add(0, room(lp(door, 5000), .5, .35), 1.0, pan=-.15)

# ---- footsteps. steps.json (list of {"t", "foot": "L"/"R", "w": 0..1}) overrides the placeholders and is read on every run.
#      Placeholders: one step every 0.62 s during 1.7-3.3 and 10.5-14.3, alternating feet.
SJ = HERE / 'steps.json'
if SJ.exists(): steps = json.loads(SJ.read_text(encoding='utf-8'))
else: steps = [dict(t=float(s), foot='LR'[k % 2], w=.7) for k, s in enumerate(np.r_[np.arange(1.7, 3.3 + 1e-6, .62), np.arange(10.5, 14.3 + 1e-6, .62)])]
sb = np.zeros(N)
for s in steps:
    put(sb, s['t'], sneaker(s['w']), 1.0 if pov(s['t']) else .55)
if not any(T['touch'] < s['t'] < T['touch'] + 1 for s in steps):                     # the stumble back, unless steps.json has it
    put(sb, T['touch'] + .22, scuff(), .5); put(sb, T['touch'] + .62, scuff(), .35)
m.add(0, room(sb, .35, .2), 2.2)

# ---- breathing, locked to the chest animation: f(t) Hz, phase = 2 pi * integral of f, inhale = first 40 % of a cycle
f = np.where(tt < T['walk'], .28, np.where(tt < T['touch'], .45, .6 + .6 * np.exp(-(tt - T['touch']) / 2.5)))
cyc = np.cumsum(f) / SR; u = cyc % 1; k = cyc.astype(int)
ei = np.where(u < .4, np.sin(np.pi * np.clip(u / .4, 0, 1)) ** 1.5, 0)
v = np.clip((u - .4) / .6, 0, 1); ee = np.where(u >= .4, v ** .3 * (1 - v) ** 1.6 / (.158 ** .3 * .842 ** 1.6), 0)
depth = np.clip(1 + .18 * rg.standard_normal(k.max() + 2), .7, 1.3)[k]                       # no two breaths alike
shake = 1 + .25 * np.clip(bp(noise(D), 4, 11, 1) * 20, -1, 1) * (f > .4)                     # fear makes it shaky
br = (breath_noise(D, True) * ei + breath_noise(D, False) * ee * 1.2) * depth * shake * (f / .28) ** .6
hold = np.ones(N); hold[(tt > T['touch'] - .6) & (tt < T['touch'] + .3)] = 0                  # held breath, then the gasp
hold = lp(hold, 12, 1) * (tt < T['back'])                                                     # gone at the hard cut
pmask = lp(pov(tt), 40, 1)
m.add(0, (br * pmask * .9 + lp(br, 2400) * (1 - pmask) * .28) * hold, .65)                     # close in POV, soft on CCTV

# ---- POV in the dark: torch click, sweeps, the card
m.add(T['torch'], click(), 1.0, pan=.2); m.add(T['torch'] + .01, thud(180) * .2, .25)
for at in (6.4, 7.4, 8.3, 8.8): m.add(at - .15, swish(.45), .6, pan=rg.uniform(-.3, .3))
m.add(T['land'], boom(1.8, 38), .2); m.add(T['land'], lp(noise(1.5), 90) * env(int(1.5 * SR), .02, 1.2, 2), .2)

# ---- desk camera: creep, stare, reach, held breath, touch
m.add(T['cc1'], glitch(.2), .45)
m.add(T['reach'], swish(.9), .3)
m.add(T['touch'], gasp(), .4); m.add(T['touch'] + .05, swish(.35), .3); m.add(T['touch'], boom(1.4, 44), .25)
# the card alarm: the whole 4.8 s 9c Buzz file (2 cycles, 0.6 s per step), untouched apart from its level. -10 dB vs the old mix (1.3): sits under the narrator.
AL = OUT / '307-alarm_9c-buzz_raw.wav'
if not AL.exists(): subprocess.run([sys.executable, str(KIT / 'scenes/307-alarm/audio.py'), '9c-buzz'], check=True)
al, sr = sf.read(str(AL)); assert sr == SR and len(al) == int(round(4.8 * SR))
m.add(T["touch"], al, 1.3 * 10 ** (-10 / 20))
m.add(T['door2'], glitch(.2), .45); m.add(T['lock'], clunk(), .6); m.add(T['lock'] + .12, clunk() * .6, .35, pan=.3)
m.add(T['back2'], glitch(.2), .45)
m.add(T['photo'], shutter(), .7); m.add(T['photo'], glitch(.12), .3)
m.add(T['inc'], blip(1568, .07), .25); m.add(T['inc'] + .08, blip(2093, .1), .25)               # incident logged

# ---- 21.4 hard cut to the card: alarm dead, near silence. A distant police siren comes up through the window.
def siren(d):
    t = t_(d); hi = lp((t / .6) % 2 >= 1, 9, 1)                                                   # two-tone, 0.6 s per note, quick glide
    fr = 440 * (1 + (587.3 / 440 - 1) * hi) * (1 + .006 * t / d + .002 * np.sin(2 * np.pi * .3 * t))   # slight approach (Doppler)
    ph = 2 * np.pi * np.cumsum(fr) / SR; x = sum(np.sin(k * ph) / k ** 1.1 for k in range(1, 11))
    x = hp(lp(x, 900, 4), 250) * np.clip(t / 4, 0, 1) ** 2 * (1 + .3 * np.clip(lp(noise(d), .7) * 60, -1, 1))  # far, behind glass, fading in
    for dl, a in ((.11, .5), (.23, .35), (.41, .2)): put(x, dl, lp(x[:-int(dl * SR)], 600) * a)  # slap back off the buildings
    rv = lambda: fftconvolve(x, noise(1.4) * np.exp(-t_(1.4) * 5))[:len(x)] / 140               # decorrelated room/street reverb
    return np.stack([x * .5 + rv(), x * .6 + rv()], 1)
m.add(T['police'], siren(T['total'] - T['police']), .14)

# ---- narrator
m.add(T['vo'], voice307('n1'), 2.6, voice=True)
m.add(T['vo2'], voice307('n2'), 2.6, voice=True)
out = m.render(duck=.6, fade_out=.5); out = hp(out.T, 25).T
assert out.shape == (N, 2)
sf.write(str(OUT / '307-intruder_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok')
