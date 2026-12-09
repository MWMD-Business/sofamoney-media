"""Mini Heart Attack (Sofa Money), no voice. -> out/sm-heart_audio_raw.wav (48 kHz).
Tense drone + speeding heartbeat while the vase rocks (a porcelain tick each time it settles), a deep slow-mo hit as it
tips, the heartbeat drops to slow motion, a soft thump on the sofa back, a fwump on the cushion, silence, a relieved
breath, then the gold scan (night vision), the price pop, Eddie and a light groove."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(tip=3.6, scan=6.6, tag=7.0, eddie=7.4, msg=8.0, len=10.5)
src = (HERE / 'index.html').read_text(encoding='utf-8')
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs'
for s_ in ('const SHY=1.35', 'COMY=.12', 'const SLOW=3,GR=9.8', 'V1=V(.06,1.0,.9)', '(.94-.565)', 'ROCK=[[0,.5,5],[.5,.95,-3],[.95,1.55,8],[1.55,2.0,-4],[2.0,2.9,12],[2.9,3.25,-3]]'): assert s_ in src, s_
SLOW, GR = 3, 9.8; TH1 = np.sqrt(2 * (1.35 + .12 - .94) / GR); TH2 = (1.0 + np.sqrt(1 + 2 * GR * (.94 - .565))) / GR
HIT = T['tip'] + TH1 * SLOW; LAND = HIT + TH2 * SLOW; SETTLE = [.5, .95, 1.55, 2.0, 2.9, 3.25]
D = T['len']; m = Mix(D); R = np.random.default_rng(9); ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def porcelain(f=1900, d=.25):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 30) + .6 * np.sin(2 * np.pi * f * 2.41 * t) * np.exp(-t * 45) + .3 * np.sin(2 * np.pi * f * 3.9 * t) * np.exp(-t * 60)) * (1 - np.exp(-t * 5000))
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def fwump(d=.35):
    t = t_(d); return lp(noise(d), 350) * np.exp(-t * 10) * 2.2 + np.sin(2 * np.pi * np.cumsum(60 + 70 * np.exp(-t * 40)) / SR) * np.exp(-t * 9)
tip = T['tip']
m.add(0, lp(noise(D), 400) * .02, 1.0)
m.add(0, fade(drone(tip + .2), .2), .3); m.add(0, fade(strings(tip + .2, (220, 233.08)), .2), .07)   # tense bed
m.add(0, heartbeat(80, 140, tip), .55)
for i, s in enumerate(SETTLE): m.add(s, porcelain(1800 + 60 * i, .22), .16 + .03 * i); m.add(s, thud(150), .08)   # it settles back each rock
m.add(tip - .9, fade(riser(.9), .03), .14)
# tip -> slow motion
m.add(tip, boom(2.5, 36), .55); m.add(tip, load(SND + 'whoosh.wav')[::-1][:ix(.5)], .2)
m.add(tip + .1, heartbeat(38, 34, LAND - tip - .2), .5)
m.add(tip, lp(bp(noise(LAND - tip), 200, 1200), 600) * np.sin(np.pi * np.linspace(0, 1, ix(LAND - tip))) ** 2, .12)   # slow air
m.add(HIT, fwump(.3), .35); m.add(HIT, porcelain(1500, .2), .05)
m.add(LAND, fwump(.4), .55); m.add(LAND + .02, porcelain(1700, .25), .08)
m.add(LAND + .45, breath(.9), .35)   # phew
# the scan + reward
S = T['scan']; m.add(S, load(SND + 'nightvision.wav'), .35); m.add(S + .1, fade(scan_hum(1.1), .2), .12); m.add(S + .2, load(SND + 'scanbeep.wav'), .2)
m.add(T['tag'], load(SND + 'pop.wav'), .3); m.add(T['tag'] + .05, load(SND + 'cash.wav'), .3); m.add(T['tag'], shimmer(1.2), .15)
m.add(T['eddie'], load(SND + 'pop.wav'), .28); m.add(T['eddie'] + .1, load(SND + 'levelup.wav'), .22)
m.add(T['msg'], load(SND + 'chirp.wav'), .25)
b = .6; mel = [659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99]; i = 0
while True:
    t0 = S + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.8), .35); m.add(t0, pluck(110.0, .25), .22)
    m.add(t0 + b / 4, hat(), .07, .25); m.add(t0, pluck(mel[i % 8], .25), .09, (-.3, .3)[i % 2]); i += 1
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-heart_audio_raw.wav'), out * .8, SR); print('ok hit', round(HIT, 2), 'land', round(LAND, 2))
