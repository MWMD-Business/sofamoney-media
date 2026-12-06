"""Group chat chaos (NexTalk): the chat explodes out of the phone, NexTalk, hold to talk, three walkies answer "Copy."
Usage: audio.py -> out/nt-chat_audio_raw.wav (48 kHz stereo).
Frame 0: a burst of message pings and buzzes over a tense ticking bed that gets busier. Whoosh as it is all swept away,
a soft press, the walkie chirp, your radio voice, the release chirp, then a chirp after each "Copy." from the crew.
"Three seconds. Sorted.", silence, the drop and a groove under the end card. No effect sits on the start of a spoken line (asserted)."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h=.2, w1=2.5, app=4.1, k1=4.3, hold=4.92, ch1=5.88, r1=6.2, rel=7.86, crew=7.95, c1=8.0, c2=8.92, c3=9.77, p1=10.9,
         drop=12.35, end=12.65, c=12.95, total=15.0)
src = (HERE / 'index.html').read_text(encoding='utf-8')   # self-check: same timeline as the picture
for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)): assert abs(T[k] - float(v)) < 1e-9, f'T.{k} differs from index.html'
VO = [('h', T['h']), ('w1', T['w1']), ('k1', T['k1']), ('r1', T['r1']), ('c1', T['c1']), ('c2', T['c2']), ('c3', T['c3']), ('p1', T['p1']), ('c', T['c'])]
RADIO = ('r1', 'c1', 'c2', 'c3')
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
def sweep(d, f0, f1):
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t_(d) / d)) / SR)
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012))
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def clink(f=2600, d=.12):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 38) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 55)) * (1 - np.exp(-t * 4000))
def jingle(d=.16, seed=5):
    out = np.zeros(ix(d)); r = np.random.default_rng(seed)
    for _ in range(9):
        c = clink(r.uniform(3200, 5200), .06) * r.uniform(.4, 1); s = ix(r.uniform(0, d - .07)); out[s:s + len(c)] += c[:len(out) - s]
    return out
def radio(x):   # walkie-talkie voice: thin band, a little crunch
    x = bp(x, 350, 3200); x = np.tanh(2.5 * x / (np.max(np.abs(x)) + 1e-9)); return x + bp(noise(len(x) / SR), 2000, 6000) * .015
def ping(f):   # a message notification
    x = fade(blip(f * 1.5, .09), .03) * .6; x[:ix(.07)] += fade(blip(f, .07), .02); return x
def buzz(d=.26):   # a phone vibrating on wood
    t = t_(d); return lp(np.sign(np.sin(2 * np.pi * 150 * t)) * .6 + noise(d) * .2, 900) * env(len(t), .01, .05)
# --- bed: busy ticking + drone under the chaos, cut when NexTalk opens; a soft pad under the radio part ---
A = T['app']; tb = t_(A); bE = np.interp(tb, [0, .02, A - .05, A], [0, 1, 1, 0])
tk = np.zeros(len(tb)); 
for i in range(int(A * 8)):
    s = ix(i / 8); c = bp(noise(.02), 3000, 8000) * np.exp(-t_(.02) * 200) * (.5 + .5 * (i % 2)); tk[s:s + len(c)] += c[:len(tk) - s]
mono = drone(A, 43.65) * .5 * (1 + tb / A) + tk * .5
m.add(0, np.stack([mono * bE, mono * bE], 1), .55)
m.add(A, fade(warm_pad(T['p1'] + 1.2 - A, 110.0), .5), .1)
# --- frame 0 + the chaos: pings and buzzes, one every message (none on a spoken line, the check below skips them) ---
fx(0, kick(1.2), .5, sub=True); fx(0, boom(1.2, 40), .4, sub=True); fx(0, buzz(.16), .35, sub=True)
r = np.random.default_rng(4); t0 = .05
while t0 < A - .1:
    if not any(a - .02 - .12 < t0 < a + .2 for a in (T['h'], T['w1'])): fx(t0, ping(r.choice([1318.5, 1568.0, 1760.0, 2093.0])), .16, r.uniform(-.6, .6))
    t0 += .145
for k in range(1, 11): fx(k / 2.6, buzz(.12), .18, sub=True)
# --- swept away, NexTalk opens ---
fx(A - .12, fade(load(SND + 'whoosh.wav')[:ix(.3)], .1), .35); fx(A, thud(60), .4, sub=True)
fx(T['hold'] + .2, click(), .2)   # the button goes down (after "hold" starts)
fx(T['ch1'], load(SND + 'chirp.wav'), .35); fx(T['rel'] - .1, load(SND + 'chirp.wav'), .3)
# --- the crew: a chirp after each reply, walkie LED blip as it lights ---
fx(T['crew'] - .05, thud(55), .45, sub=True); fx(T['crew'] - .05, boom(.7, 46), .3, sub=True)
for k in ('c1', 'c2', 'c3'):
    e = T[k] + sf.info(str(HERE / 'vo' / f'{k}.wav')).duration; fx(e - .03, load(SND + 'chirp.wav'), .25, {'c1': -.5, 'c2': 0, 'c3': .5}[k])
# --- punch hits (low only), silence, the drop ---
fx(T['p1'], thud(60), .35, sub=True); fx(T['p1'] + .6, boom(.9, 42), .45, sub=True)
B = T['drop']
fx(B - .4, load(SND + 'whoosh.wav')[::-1], .25)
fx(B, kick(1.5), .7, sub=True); fx(B, boom(1.3, 45), .5, sub=True); fx(B, load(SND + 'whoosh.wav'), .4); fx(B, load(SND + 'chirp.wav'), .3)
fx(T['end'], fade(chime(.25, 1318.5), .1), .1)
b = .5; prog = [73.42, 61.74, 49.0, 55.0]; mel = [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]
for i in range(int((D - B) / (b / 2)) + 1):
    t0 = B + i * b / 2; bar = int(i / 8) % 4
    if i % 2 == 0: m.add(t0, kick(1.0), .7); m.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .45)
    if i % 4 == 2: m.add(t0, clap(), .6)
    m.add(t0 + b / 4, hat(), .14, .25)
    m.add(t0, pluck(mel[i % 8] * (1 if bar % 2 == 0 else .89)), .22, (-.35, .35)[i % 2])
m.add(B, warm_pad(D - B, 146.83), .2)
# --- narrator ---
for k, t0 in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav'))
    if k in RADIO: x = radio(x)
    m.add(t0, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for (k, t0), (k2, t1) in zip(VO, VO[1:]):
    assert t0 + sf.info(str(HERE / 'vo' / f'{k}.wav')).duration < t1, f'{k} runs into {k2}'
for k, t0 in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < t0 + .2 and z > t0 - .02]
    assert not hit, f'effect on the start of {k} ({t0}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)
sf.write(str(OUT / 'nt-chat_audio_raw.wav'), out * .8, SR)
print('ok')
