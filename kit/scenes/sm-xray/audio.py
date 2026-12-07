"""X-ray vision (Sofa Money): POV, the phone's gold x-ray finds what everything on the desk is worth. No voice.
Usage: audio.py -> out/sm-xray_audio_raw.wav (48 kHz stereo).
Frame 0: a hit and the low tense bed. The phone boots with the night-vision switch-on. A soft scan hum and sonar pings
while it pans; each gold price tag pops with a pop + rising blip and a tick-up of coins as the total climbs.
The total lands with a cash register and a drop into a bright groove; Euro Eddie pops out; the end card rides the groove."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(boot=.6, t1=1.9, t2=2.9, t3=4.0, t4=5.1, t5=6.3, back=7.0, sum=8.3, ed=8.8, end=9.6, total=12.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
TAGS = [T[k] for k in ('t1', 't2', 't3', 't4', 't5')]
D = T['total']; m = Mix(D); R = np.random.default_rng(3)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def snare(d=.14):
    t = t_(d); return bp(noise(d), 1200, 7000) * np.exp(-t * 28) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def sonar(f=1400): t = t_(.6); return np.sin(2 * np.pi * f * t) * np.exp(-t * 7) * (1 - np.exp(-t * 600))
def clink(f, d=.1):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 35) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 50)) * (1 - np.exp(-t * 4000))
# --- tense bed until the total lands ---
S = T['sum']; tb = t_(S); bE = np.interp(tb, [0, .02, S - .1, S], [0, 1, 1, 0])
bed = drone(S, 41.2) * .5 + heartbeat(84, 110, S) * .3
m.add(0, np.stack([bed * bE, bed * bE], 1), .5)
m.add(0, kick(1.3), .55); m.add(0, boom(1.0, 42), .35)
# --- boot + scanning ---
m.add(T['boot'], load(SND + 'nightvision.wav'), .4)
m.add(T['boot'] + .1, fade(scan_hum(S - T['boot'] - .1), .3), .12)
for k in range(9): m.add(1.3 + k * .8, sonar(1250 + 60 * (k % 3)), .07, (-.3, .3)[k % 2])
# --- each tag pops, the total ticks up ---
for i, t0 in enumerate(TAGS):
    m.add(t0, load(SND + 'pop.wav'), .35); m.add(t0 + .03, blip(1046.5 * 2 ** (i / 12 * 2), .09), .22); m.add(t0 + .06, blip(1568.0 * 2 ** (i / 12 * 2), .1), .18)
    for j in range(8 + 2 * i): m.add(t0 + .12 + j * .05, clink(R.uniform(2800, 4600)), .08, R.uniform(-.4, .4))
    m.add(t0, fade(shimmer(.4), .1), .08 + .04 * (i == 4))
m.add(TAGS[4] - .35, fade(riser(.35), .03), .12)   # the biggest one gets a lift
m.add(T['back'], fade(load(SND + 'whoosh.wav'), .2), .25)
m.add(S - .9, fade(riser(.9), .05), .2)
# --- the total lands: cash + drop ---
m.add(S, kick(1.6), .8); m.add(S, boom(1.4, 44), .55); m.add(S + .02, load(SND + 'cash.wav'), .45); m.add(S, shimmer(1.2), .2)
m.add(T['ed'], load(SND + 'pop.wav'), .35); m.add(T['ed'] + .15, load(SND + 'levelup.wav'), .25)
m.add(T['end'], fade(chime(.8, 1318.5), .2), .15)
b = 60 / 124; prog = [98.0, 82.41, 65.41, 73.42]; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
for i in range(int((D - S) / (b / 2)) + 1):
    t0 = S + i * b / 2; bar = int(i / 8) % 4
    if t0 > D - .05: break
    if i % 2 == 0: m.add(t0, kick(.9), .5); m.add(t0, pluck(prog[bar], .25), .4)
    if i % 4 == 2: m.add(t0, snare(), .3)
    m.add(t0 + b / 4, hat(), .1, .25); m.add(t0, pluck(mel[i % 8], .25), .14, (-.3, .3)[i % 2])
m.add(S, warm_pad(D - S, 196.0), .15)
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(1.9 * out) / np.tanh(1.9)
sf.write(str(OUT / 'sm-xray_audio_raw.wav'), out * .8, SR)
print('ok')
