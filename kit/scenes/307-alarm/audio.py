"""307 Backend Crew alarm samples (4.8 s each, loop with the wallpaper video). All synthesised.
-> out/307-alarm_<n>_raw.wav (48 kHz stereo). Run: python scenes/307-alarm/audio.py"""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import fftconvolve
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
sys.path.insert(0, str(KIT / 'tools'))
from sfx import SR, lp, hp, noise

D = 4.8; N = int(round(D * SR)); t = np.arange(N) / SR

def osc(f, odd=7, saw=False):
    """Band-limited-ish square (odd harmonics) or saw from a frequency curve."""
    ph = 2 * np.pi * np.cumsum(f) / SR; x = np.zeros(len(f))
    for k in (range(1, odd + 1) if saw else range(1, odd + 1, 2)):
        x += np.sin(k * ph) / k * (f * k < 16000)
    return x
def gate(x, a=.004):
    n = int(a * SR); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); return x
def room(x, d=.5, wet=.22):
    ir = noise(d) * np.exp(-np.arange(int(d * SR)) / SR * 9); ir /= np.abs(ir).sum() / 8
    return x + fftconvolve(x, ir)[:len(x)] * wet
def beep(f, d):
    tt = np.arange(int(round(d * SR))) / SR; return gate(osc(np.full(len(tt), f), 9) * .6)
def put(buf, at, x, g=1.0):
    i = int(round(at * SR)); e = min(len(buf), i + len(x)); buf[i:e] += x[:e - i] * g

S = {}
# 1 WAIL: the classic slow police siren, two full rises per loop
S['1-wail'] = osc(700 + 650 * (.5 - .5 * np.cos(2 * np.pi * t / 2.4)), 9)
# 2 YELP: fast up-sweeps, 4 per second
S['2-yelp'] = osc(650 + 900 * ((t * 4) % 1) ** .55, 9)
# 3 HI-LO: two-tone nee-naw, in time with the light pattern (0.3 s per note)
S['3-hilo'] = osc(np.where((t / .3) % 2 < 1, 960, 760), 7, saw=True) * .8
# 4 RAID: hyper-fast warble with two air-horn blasts
x = osc(800 + 450 * (.5 + .5 * np.sin(2 * np.pi * 11 * t)), 7) * .7
horn = np.zeros(N)
for at in (0, 2.4):
    d = .7; n = int(d * SR); tt = np.arange(n) / SR
    h = osc(np.full(n, 233.08), 15, True) + osc(np.full(n, 293.66), 15, True) * .8 + osc(np.full(n, 349.23), 15, True) * .6
    put(horn, at, gate(lp(h, 3200), .01) * np.minimum(1, tt / .02) * .55)
    put(x, at, -x[int(at * SR):int(at * SR) + n] * .7)       # duck the warble under the horn
S['4-raid'] = x + horn
# 5 CODE 307: three beeps, a gap for the zero, seven fast beeps; twice per loop, over a low pulse
x = np.zeros(N)
for start in (0, 2.4):
    at = start
    for _ in range(3): put(x, at, beep(1480, .13)); at += .2
    at += .42
    for _ in range(7): put(x, at, beep(1760, .07), .9); at += .11
    for k in range(4):
        n = int(.25 * SR); tt = np.arange(n) / SR
        put(x, start + k * .6, np.sin(2 * np.pi * (110 - 40 * tt) * tt) * np.exp(-tt * 9) * .8)
S['5-code307'] = x
# 6 YELP 307 (Mohammed's pick, custom): one whoop per light, in time with the slow strobe (0.6 s per light:
#   left red, white, right red, white). Red = low whoop with a sub thump, white = short high chirp.
x = np.zeros(N)
def whoop(f0, f1, d, tail=.08):
    n = int(round((d + tail) * SR)); u = np.clip(np.arange(n) / SR / d, 0, 1)
    f = f0 + (f1 - f0) * u ** .55
    y = osc(f, 9) + osc(f * 1.006, 9) * .6                      # two slightly detuned voices = thicker
    e = np.minimum(1, np.arange(n) / SR / .006) * np.where(u < 1, 1, np.exp(-(np.arange(n) / SR - d) * 40))
    return np.tanh(1.8 * y * e) * .7
for k in range(8):
    at = k * .6; lit = [0, 1, 2, 1][k % 4]
    if lit == 1: put(x, at, whoop(980, 1900, .2), .55)
    else:
        put(x, at, whoop(560 if lit == 0 else 620, 1400 if lit == 0 else 1520, .34))
        n = int(.3 * SR); tt = np.arange(n) / SR; put(x, at, np.sin(2 * np.pi * (95 - 35 * tt) * tt) * np.exp(-tt * 10), .9)
S['6-yelp307'] = x
# 7 BEEP 307 (Mohammed: "more of the beep"): one clean alarm beep per light, same slow strobe as 6.
#   Red lights = low beep with a thump, white = higher beep. Beep length follows the light's fade.
x = np.zeros(N)
for k in range(8):
    at = k * .6; lit = [0, 1, 2, 1][k % 4]
    f = (880, 1320, 988)[lit]; d = .26 if lit != 1 else .18
    put(x, at, beep(f, d) + beep(f * 2.003, d) * .25)
    if lit != 1:
        n = int(.3 * SR); tt = np.arange(n) / SR; put(x, at, np.sin(2 * np.pi * (95 - 35 * tt) * tt) * np.exp(-tt * 10), .7)
S['7-beep307'] = x
# 8 DATA YELP (Mohammed: alarm 2 but custom, never heard before): a yelp whose up-sweep climbs in hard
#   digital steps (like data loading) with a bit-crushed edge. Matches the strobe: beep, beep, beep (left red,
#   white, right red: the same sweep each time, no tune), then one long big sweep under the full strobe.
from scipy.signal import lfilter
def dyelp(d, f0=640, f1=1600, steps=12):
    n = int(round(d * SR)); u = np.arange(n) / SR / d
    f = f0 + (f1 - f0) * np.floor(np.clip(u / .85, 0, 1) ** .6 * steps) / steps     # steps up, hold the top
    f = lfilter([.06], [1, -.94], f, zi=[.94 * f0])[0]                              # tiny glide so steps don't click
    y = osc(f, 9) + osc(f * 1.007, 9) * .6
    y = np.tanh(1.6 * (y * .65 + np.repeat(y[::5], 5)[:n] * .35))                 # 9.6 kHz sample-hold = digital grit
    e = np.minimum(1, u * d / .005) * np.minimum(1, (1 - u) * d / .04)
    return y * e * .7
def thump(g):
    n = int(.3 * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * (95 - 35 * tt) * tt) * np.exp(-tt * 10) * g
def voice(f):
    """Same tone as the beeps (two detuned squares + digital grit) on any pitch curve."""
    n = len(f); u = np.arange(n) / n; d = n / SR
    y = osc(f, 9) + osc(f * 1.007, 9) * .6
    y = np.tanh(1.6 * (y * .65 + np.repeat(y[::5], 5)[:n] * .35))
    return y * np.minimum(1, u * d / .005) * np.minimum(1, (1 - u) * d / .02) * .7
hn = int(.15 * SR); ht = np.arange(hn) / SR
# Strobe = 4 fast hits, one per flash; the single-light beeps never change.
#   8 = fast up-sweeps (Mohammed: sounds like a normal police siren). 9a-c = custom replacements.
hits = {
    '8-datayelp': dyelp(.15),
    '9a-zap': dyelp(.15, 1900, 600, 8),                                          # stepped sweep DOWN
    '9b-chatter': voice(np.repeat(np.random.default_rng(7).choice([700, 950, 1300, 1750, 2300], 12), hn // 12 + 1)[:hn]),  # computer data chatter
    '9c-buzz': voice(np.full(hn, 1600)) * (.5 + .5 * np.tanh(6 * np.sin(2 * np.pi * 45 * ht))),  # choppy robot buzz
}
for name, h in hits.items():
    x = np.zeros(N)
    for k in range(8):
        if k % 4 < 3: put(x, k * .6, dyelp(.32))
        else:
            for o in (0, .15, .3, .45): put(x, k * .6 + o, h)
        put(x, k * .6, thump(.6))
    S[name] = x

for name, x in S.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    x = hp(lp(room(x), 9000), 120); x = np.tanh(1.6 * x / np.max(np.abs(x))) / np.tanh(1.6)
    st = np.stack([x, x], 1) * .8
    sf.write(str(OUT / f'307-alarm_{name}_raw.wav'), st, SR); print('ok', name)
