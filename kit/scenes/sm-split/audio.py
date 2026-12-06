"""Them vs You (Sofa Money): split screen, Them bins four things, You sells them; a hype-streamer host reacts.
Usage: audio.py -> out/sm-split_audio_raw.wav (48 kHz stereo).
Bouncy game-show music under the host. Them side (panned left a touch): each thing lands in the bin with a clatter
and a game-show "wrong" buzzer. You side (right): scan beep, then a ding + cash register when it sells.
The music stops for the overflow gag (lid bangs), Eddie pops, a drum roll under "Guess in the comments", crash on the loop.
No effect sits on the start of a spoken line (asserted)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h=.2, i1=2.0, i2=4.2, i3=6.5, i4=8.55, over=10.3, ed=10.55, c=11.0, loop=13.4, total=15.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
VO = [(k, T[k]) for k in ('h', 'i1', 'i2', 'i3', 'i4', 'c')]
A = [T[k] + .05 for k in ('i1', 'i2', 'i3', 'i4')]; HIT = [a + 1.3 for a in A]   # land in the bin / sold (same moment)
D = T['total']; m = Mix(D); FX = []
ix = lambda t: int(round(t * SR))
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fx(t, x, g=1.0, pan=0.0, sub=False):   # every effect goes through here so the check at the end knows where it is audible
    m.add(t, x, g, pan)
    e = np.nonzero(np.abs(x) * g > .01)[0]
    if not sub and len(e): FX.append((round(t + e[0] / SR, 3), round(t + e[-1] / SR, 3)))
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def snare(d=.14):
    t = t_(d); return bp(noise(d), 1200, 7000) * np.exp(-t * 28) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def tone(f, d, harm=(1, .5, .33, .25), dec=6.0):   # brassy/plucky tone
    t = t_(d); x = sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(harm)); return x * np.exp(-t * dec) * (1 - np.exp(-t * 400))
def stab(fs, d=.18): return sum(tone(f, d, (1, .7, .5, .4, .3), 9) for f in fs) / len(fs)
def buzzer(d=.32):   # game-show "wrong"
    t = t_(d); return lp(np.sign(np.sin(2 * np.pi * 140 * t)) + .6 * np.sign(np.sin(2 * np.pi * 147 * t)), 2500) * env(len(t), .005, .06) * .5
def clatter(seed):
    r = np.random.default_rng(seed); x = thud(90) * .8; y = np.zeros(ix(.35)); y[:len(x)] += x[:len(y)]
    for _ in range(5):
        s = ix(r.uniform(0, .2)); c = bp(noise(.05), 1500, 6000) * np.exp(-t_(.05) * 70) * r.uniform(.3, .8); y[s:s + len(c)] += c[:len(y) - s]
    return y
def lidbang(): x = thud(110) * .7; c = bp(noise(.08), 800, 4000) * np.exp(-t_(.08) * 50); x[:len(c)] += c; return x
# --- game-show music: oom-pah bass, offbeat chord stabs, bouncy glockenspiel; 128 bpm, C F G C ---
b = 60 / 128; CH = [(130.81, (261.63, 329.63, 392.0)), (174.61, (349.23, 440.0, 523.25)), (196.0, (392.0, 493.88, 587.33)), (130.81, (261.63, 329.63, 392.0))]
MEL = [784.0, 659.25, 784.0, 880.0, 784.0, 659.25, 587.33, 659.25, 698.46, 880.0, 1046.5, 880.0, 783.99, 987.77, 880.0, 783.99]
def groove(t0, t1, g=1.0):
    i = 0
    while t0 + i * b / 2 < t1 - .05:
        t = t0 + i * b / 2; beat = i // 2; root, ch = CH[(beat // 4) % 4]
        if i % 2 == 0:
            m.add(t, tone(root * (1 if beat % 2 == 0 else 1.5) / 2, .3, (1, .4, .2), 8), .5 * g); m.add(t, kick(.8), .35 * g)
            if beat % 2: m.add(t, snare(), .25 * g)
        else:
            m.add(t, stab(ch), .22 * g, .15); m.add(t, hat(), .1 * g, -.3)
        m.add(t, tone(MEL[i % 16], .2, (1, .2, .05), 14), .12 * g, (-.25, .25)[i % 2])
        i += 1
fx(0, kick(1.4), .6, sub=True); fx(0, boom(1.0, 45), .35, sub=True); fx(0, stab((523.25, 659.25, 784.0), .15), .35)
groove(0, T['over'])
# --- the four things ---
for i, a in enumerate(A):
    fx(a + .44, click(), .18, -.2, sub=True); fx(a + .44, click(), .18, .2, sub=True)                    # both hands grab
    fx(a + .6, fade(creak(.3, 260, 200), .05), .12, -.4)                                                # Them: bin lid opens
    fx(a + .92, load(SND + 'scanbeep.wav')[:ix(.35)], .22, .4)                                          # You: scan ring
    fx(HIT[i], clatter(i), .45, -.4); fx(HIT[i] + .06, buzzer(), .22, -.4)                              # Them: into the bin, WRONG
    fx(HIT[i], fade(chime(.6, 1318.5), .2), .25, .4); fx(HIT[i] + .05, fade(load(SND + 'cash.wav')[:ix(.6)], .15), .3, .4)  # You: sold
for a in HIT[2:]: fx(a + .25, lidbang(), .3, -.4)
# --- the overflow gag: music out, the lid slams on the pile three times; Eddie pops up ---
for k in (0, 2): fx(T['over'] + .143 + k * .571, lidbang(), .5 - .1 * k, -.4)   # the middle bang would sit on "So how much"
fx(T['ed'], load(SND + 'pop.wav'), .3, .4); fx(T['ed'] + .1, fade(shimmer(.28), .1), .12, .4)
# --- drum roll under the question, crash on the loop back to frame 0 ---
roll = np.zeros(ix(T['loop'] - T['c'])); n = 0
while n * .045 < T['loop'] - T['c'] - .05:
    s = ix(n * .045); x = snare(.06) * (.3 + .7 * (n * .045) / (T['loop'] - T['c'])); roll[s:s + len(x)] += x[:len(roll) - s]; n += 1
m.add(T['c'], roll, .3)
fx(T['loop'], hp(noise(1.2), 4000) * np.exp(-t_(1.2) * 3.5), .25, sub=True); fx(T['loop'], kick(1.4), .6, sub=True)
fx(T['loop'], stab((523.25, 659.25, 784.0, 1046.5), .5), .35)
groove(T['loop'] + .02, D, .8)
# --- host ---
for k, t0 in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(t0, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for (k, t0), (k2, t1) in zip(VO, VO[1:]):
    assert t0 + sf.info(str(HERE / 'vo' / f'{k}.wav')).duration < t1, f'{k} runs into {k2}'
for k, t0 in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < t0 + .2 and z > t0 - .02]
    assert not hit, f'effect on the start of {k} ({t0}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)
sf.write(str(OUT / 'sm-split_audio_raw.wav'), out * .8, SR)
print('ok')
