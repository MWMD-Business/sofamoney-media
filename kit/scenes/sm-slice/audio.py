"""The last slice (Sofa Money): ASMR knife through a velvet cushion, no voice.
Usage: audio.py -> out/sm-slice_audio_raw.wav (48 kHz stereo).
Each cut: a crunchy foam slice (dense tiny grains), plus coin clinks or paper rustle for what is inside, a wooden tock as the
knife hits the board, a soft thump as the slice falls. A quiet riser under the last cut (metal scrape on gold), a breath of
silence, then the burst: boom, cash, a cascade of coins, Eddie's pop, and a short bright groove to the end."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(s1=.15, s2=1.5, s3=2.85, s4=4.2, burst=4.95, ed=5.15, tag=5.7, total=7.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
S = [T['s1'], T['s2'], T['s3'], T['s4']]; DOWN = [.42, .42, .42, .7]
assert re.search(r'const DOWN=\[\.42,\.42,\.42,\.7\]', src), 'DOWN differs from index.html'
D = T['total']; m = Mix(D); R = np.random.default_rng(7)
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def grains(d, rate, lo, hi, seed):   # crunchy foam: lots of tiny clicks
    r = np.random.default_rng(seed); out = np.zeros(ix(d)); n = int(d * rate)
    for _ in range(n):
        s = ix(r.uniform(0, d)); g = bp(noise(.004), lo, hi) * np.exp(-t_(.004) * 900) * r.uniform(.2, 1); out[s:s + len(g)] += g[:len(out) - s]
    return out * env(len(out), .03, .08)
def clink(f, d=.15):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 30) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 45)) * (1 - np.exp(-t * 4000))
def rustle(d, seed): return bp(noise(d), 2500, 9000) * (np.abs(np.sin(np.cumsum(np.random.default_rng(seed).uniform(10, 40, ix(d))) / SR * 2 * np.pi)) ** 2) * env(ix(d), .03, .1)
def tock(): t = t_(.12); return np.sin(2 * np.pi * 210 * t) * np.exp(-t * 45) + bp(noise(.12), 800, 3000) * np.exp(-t * 80) * .6
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
# --- room tone so it never goes digitally silent ---
m.add(0, lp(noise(D), 400) * .02, 1.0)
fall = [s + d + .02 for s, d in zip(S, DOWN)]
for k, (s, d) in enumerate(zip(S, DOWN)):
    m.add(s - .3, fade(bp(noise(.3), 300, 2500) * np.sin(np.pi * t_(.3) / .3) ** 2, .05), .08, .1)   # knife moves into place
    m.add(s, grains(d, 2600, 1500, 7000, k), .55)                                                         # the crunch
    m.add(s, lp(noise(d), 600) * env(ix(d), .02, .05), .25)                                               # the squish
    if k == 0:
        for j in range(3): m.add(s + R.uniform(.15, d), clink(R.uniform(3000, 4200), .1), .12, R.uniform(-.3, .3))
    if k == 1:
        for j in range(10): m.add(s + R.uniform(.1, d), clink(R.uniform(2600, 4800), .12), .14, R.uniform(-.4, .4))
    if k == 2:
        m.add(s + .05, rustle(d, 3), .35)
        for j in range(5): m.add(s + R.uniform(.1, d), clink(R.uniform(2600, 4200), .1), .1, R.uniform(-.4, .4))
    if k == 3:   # the knife scrapes across gold
        t = t_(d); m.add(s + .2, fade(np.sin(2 * np.pi * (1800 + 400 * t) * t) * bp(noise(d), 1500, 5000) * .6 * env(len(t), .1, .1), .1)[:ix(d - .2)], .2)
    m.add(s + d, tock(), .5); m.add(fall[k] + .42, thud(75), .45); m.add(fall[k] + .42, lp(noise(.08), 1200) * np.exp(-t_(.08) * 40), .3)
# --- tension under the last cut, then a breath of silence ---
m.add(3.55, fade(riser(T['burst'] - .1 - 3.55), .05), .18)
# --- the burst ---
B = T['burst']
m.add(B, kick(1.6), .8); m.add(B, boom(1.5, 44), .6); m.add(B, fade(chime(1.2, 1046.5), .3), .3); m.add(B + .05, load(SND + 'cash.wav'), .35); m.add(B, shimmer(1.2), .25)
for j in range(40): m.add(B + .25 + R.uniform(0, 1.3), clink(R.uniform(2400, 5200), .12), .12 * R.uniform(.4, 1), R.uniform(-.6, .6))
m.add(B + .05, rustle(1.0, 9), .2)
m.add(T['ed'], load(SND + 'pop.wav'), .35); m.add(T['ed'] + .2, load(SND + 'levelup.wav'), .22)
b = 60 / 124; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]
for i in range(int((D - B) / (b / 2)) + 1):
    t0 = B + .1 + i * b / 2
    if t0 > D - .05: break
    if i % 2 == 0: m.add(t0, kick(.9), .45); m.add(t0, pluck(98.0 if (i // 8) % 2 == 0 else 110.0, .25), .35)
    m.add(t0 + b / 4, hat(), .1, .25); m.add(t0, pluck(mel[i % 8], .25), .14, (-.3, .3)[i % 2])
m.add(B, warm_pad(D - B, 196.0), .15)
out = m.render(duck=.55, fade_out=.25); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(1.8 * out) / np.tanh(1.8)
sf.write(str(OUT / 'sm-slice_audio_raw.wav'), out * .8, SR)
print('ok')
