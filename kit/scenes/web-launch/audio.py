"""Web launch teaser (Sofa Money): epic trailer sound. -> out/web-launch_audio_raw.wav (48 kHz).
Frame 0: braam + boom + camera whip under "WHO'S #1?". The climb: a tick for every row passed (speeding up), taiko drums,
a sting on Eddie's peek, a hit on #30 / #20 / #10 (sparks crackle at #10), a riser and wind. Slam stop at #1: huge boom.
Eddie rolls (metal roll), arm pops out. "YOU COULD BE AT THE TOP!": three drum hits + string stab. Flash cut: whoosh + hit,
low strings and slow drums under the narrator, small hits on the end-card punches, then the phone drops and a rising
whoosh pulls back into frame 0 (loop)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(peek=1.9, stop=4.2, slide=5.0, you=5.55, cut=7.0, n1=7.35, n2=9.75, drop=11.3, loop=11.75, total=12.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
MS = [T['stop'] * ((40 - r) / 39) ** (1 / 2.7) for r in (30, 20, 10)]   # same as MS in index.html
D = T['total']; m = Mix(D); R = np.random.default_rng(5); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def taiko(g=1.0, f=62):
    t = t_(.7); body = np.sin(2 * np.pi * np.cumsum(f + 70 * np.exp(-t * 25)) / SR) * np.exp(-t * 6)
    skin = lp(noise(.7), 900) * np.exp(-t * 30) * .6; return g * (body + skin)
def crash(d=2.0):
    t = t_(d); return hp(noise(d), 3000) * np.exp(-t * 2.2) * .5 + bp(noise(d), 600, 3000) * np.exp(-t * 5) * .3
def tk(f=2400):
    t = t_(.05); return np.sin(2 * np.pi * f * t) * np.exp(-t * 90) + hp(noise(.05), 5000) * np.exp(-t * 160) * .4
def roll(d):
    t = t_(d); return bp(noise(d), 1500, 6000) * (.6 + .4 * np.sin(2 * np.pi * 14 * t)) * np.sin(np.pi * t / d) ** .5
def stab(d=1.4, root=110.0):
    return strings(d, (root, root * 1.5, root * 2, root * 2.4)) * np.exp(-t_(d) * 1.5)
def whip(d=.35, up=True):
    t = t_(d); f = np.linspace(500, 4000, len(t)) if up else np.linspace(4000, 500, len(t))
    x = bp(noise(d), 400, 6000) * np.sin(np.pi * t / d) ** 2; return x * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(f) / SR / 40))
def crackle(d=.8):
    x = np.zeros(ix(d))
    for _ in range(60):
        p = int(R.uniform(0, len(x) - 400)); x[p:p + 400] += hp(noise(400 / SR), 3000) * np.exp(-t_(400 / SR) * 300) * R.uniform(.3, 1)
    return x * np.linspace(1, .2, len(x))
# ---- frame 0: hit + whip up ----
m.add(0, braam(2.2), .5); m.add(0, boom(2.0, 40), .6); m.add(0, whip(.35), .35); m.add(0, taiko(1.0, 55), .45)
m.add(0, fade(drone(T['stop'] + .1), .1), .22)
# ---- climb: one tick per row passed, drums speed up ----
for n in range(1, 40):
    t = T['stop'] * (n / 39) ** (1 / 2.7)
    m.add(t, tk(2000 + 30 * n), .08 + .1 * n / 39, R.uniform(-.4, .4))
for k in range(12):
    t = T['stop'] * (1 - (1 - k / 12) ** 1.6) * .97
    if t > .5: m.add(t, taiko(.5 + .4 * k / 12), .3)
m.add(1.4, thud(60), .3); m.add(1.4, tk(1500), .2)                                   # "40 FLOORS"
m.add(T['peek'], whip(.25, False), .3); m.add(T['peek'], stab(.5, 146.8), .2)       # Eddie peeks down
m.add(T['peek'] + .2, load(SND + 'pop.wav'), .2); m.add(T['peek'] + .45, whip(.25), .3)
for i, t in enumerate(MS):                                                             # #30, #20, #10
    m.add(t, taiko(.9 + .15 * i, 52), .5); m.add(t, boom(.8, 50), .3); m.add(t, crash(.6), .1)
m.add(MS[2], crackle(.9), .3, .3); m.add(MS[2] + .02, crackle(.9), .3, -.3)
m.add(3.3, thud(55), .25)                                                             # "ALMOST..."
m.add(1.2, fade(riser(T['stop'] - 1.2), .03), .3)
w = T['stop'] - .8; m.add(.8, bp(noise(w), 300, 3000) * np.linspace(0, 1, ix(w)) ** 2, .28)
m.add(T['stop'] - .45, load(SND + 'whoosh.wav'), .35)
# ---- slam stop at #1 ----
s = T['stop']; m.add(s, boom(2.6, 36), 1.0); m.add(s, braam(2.2), .55); m.add(s, taiko(1.2, 50), .6); m.add(s, crash(2.2), .28)
m.add(s + .25, fade(warm_pad(T['cut'] - s - .25), .3), .14)
# ---- Eddie rolls off and points ----
m.add(T['slide'], roll(.5), .22); m.add(T['slide'] + .45, load(SND + 'pop.wav'), .35); m.add(T['slide'] + .5, blip(1800, .1), .12)
m.add(T['slide'] + .1, shimmer(1.2), .15)
# ---- "YOU COULD / BE AT / THE TOP!" ----
for i in range(3):
    y = T['you'] + i * .12; m.add(y, taiko(.8 + .3 * i, 58), .5); m.add(y, thud(60), .3)
m.add(T['you'] + .24, stab(1.4), .3); m.add(T['you'] + .24, crash(1.0), .18); m.add(T['you'] + .3, shimmer(1.4), .2)
m.add(T['cut'] - .55, fade(riser(.55), .02), .3)
# ---- flash cut to the end card (short hits, so they end before the narrator) ----
c = T['cut']; m.add(c - .25, load(SND + 'whoosh.wav'), .4); m.add(c, boom(1.1, 44), .6); m.add(c, fade(chime(1.0, 880), .2), .1); m.add(c, crash(.9), .15)
m.add(c + .2, fade(strings(T['drop'] - c, (110, 164.8, 220, 277.2)), .4), .16)
for k in range(4): m.add(c + .9 + k * 1.0, taiko(.4, 55), .2)
for b in (8.6, 10.9): m.add(b, taiko(.6, 60), .3); m.add(b, tk(3000), .12)
# ---- narrator ----
m.add(T['n1'], load(HERE / 'vo' / 'n1.wav'), 1.0, voice=True)
m.add(T['n2'], load(HERE / 'vo' / 'n2.wav'), 1.0, voice=True)
# ---- phone drops, rising whip back into frame 0 (loop) ----
m.add(T['drop'], whip(.45, False), .4); m.add(T['drop'] + .4, thud(50), .3)
m.add(T['loop'], fade(riser(D - T['loop']), .01), .35); m.add(T['loop'], whip(D - T['loop']), .35)
out = m.render(duck=.3, fade_out=.02); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.0 * out) / np.tanh(2.0)
sf.write(str(OUT / 'web-launch_audio_raw.wav'), out * .8, SR); print('ok')
