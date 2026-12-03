"""Switching off: NexTalk and Safe Key paused, all in on Sofa Money. Usage: audio.py -> out/pause-look_audio_raw.wav (48 kHz stereo).
The 120 bpm groove plays only while the money world pulses (hook, NexTalk, Safe Key, final title) and tape-stops at each switch-off.
NexTalk: chirp, last chirp, knob click, static, old-TV power-down. Safe Key: click, flicker buzz, power-down.
Each fling: whoosh + a whirr that fades on the same distance curve as the picture (a key jingle for Safe Key).
Card: soft plucks, a tonal build that stops before "Sofa", the drop when the letters fly, coins when the title lands.
No effect sits on the start of a spoken line (asserted at the end). Times match T in index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly, sawtooth
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h1=.25, nt=2.3, n1=2.45, ntOff=3.45, ntFling=4.05, sk=5.0, s1=5.15, skOff=6.05, skFling=6.85, card=7.7, p1=7.95,
         a1=9.5, aon=10.7, fly=11.5, c1=12.95, total=14.8)
VO = ('h1', 'n1', 's1', 'p1', 'a1', 'c1')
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
# --- groove instruments (same as First Look) ---
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012) + .4 * np.exp(-np.maximum(0, t - .024) * 18) * (t > .024))
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def coins(n=6):
    out = np.zeros(ix(.2 + n * .07))
    for i in range(n):
        f = 2400 + 900 * ((i * 37) % 7) / 7; t = t_(.12); c = np.sin(2 * np.pi * f * t) * np.exp(-t * 40) + .5 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t * 60)
        s = ix(.03 + i * .07); out[s:s + len(c)] += c[:len(out) - s]
    return out
# --- switch-off and fling sounds ---
def sweep(d, f0, f1):   # sine gliding from f0 to f1
    return np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t_(d) / d)) / SR)
def power_down(d, f0):   # old TV / LED dying: pitch falls away to nothing
    return sweep(d, f0, 50) * (1 - t_(d) / d) ** 1.5
def static(d):
    n = ix(d); return (bp(noise(d), 700, 7000) * .5 + (rng.random(n) > .992) * rng.standard_normal(n) * 2.5) * env(n, .002, .03)
def buzz(d, steps):   # mains buzz switched like the tag light (steps = [(time, level)])
    t = t_(d); lv = np.ones(len(t))
    for s, v in steps: lv[ix(s):] = v
    return (bp(sawtooth(2 * np.pi * 100 * t), 150, 3500) * .5 + bp(noise(d), 2000, 6000) * .08) * lp(lv, 250, 1)
def away(d, fly=1.3):   # level of a flung object: same distance curve as the picture (about x60 in `fly` s), faded out by d
    u = np.minimum(t_(d) / fly, 1); dist = np.exp(np.log(60) * (1 - (1 - u) ** 2))
    return dist ** -.6 * env(ix(d), .01, .15, 1)
def whirr(d):   # spinning object: one swish per half turn, pitch darkens as it recedes
    t = t_(d); u = t / d; am = np.abs(np.sin(np.pi * np.cumsum(15 - 9 * u) / SR)) ** 3
    return (bp(noise(d), 700, 4200) * (1 - u) + bp(noise(d), 250, 1300) * u) * am * away(d)
def jingle(d, n, seed=3):   # key ring: metal tings with inharmonic partials
    r = np.random.default_rng(seed); out = np.zeros(ix(d + .25))
    for _ in range(n):
        f = r.uniform(2600, 5200); t = t_(.25); s = ix(r.uniform(0, d))
        out[s:s + len(t)] += (np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 2.76 * t) + .35 * np.sin(2 * np.pi * f * 5.4 * t)) * np.exp(-t * 30) * r.uniform(.5, 1)
    return out[:ix(d)] * away(d)
# --- groove (full length), then kept only where the picture pulses; tape-stop at each switch-off ---
b = .5; prog = [73.42, 61.74, 49.0, 55.0]   # D, B, G, A (bass roots)
mel = [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]
g = Mix(D)
for i in range(int((D - .25) / (b / 2)) + 1):
    t0 = i * b / 2; bar = int(t0 / 2) % 4
    if i % 2 == 0: g.add(t0, kick(1.0), .55); g.add(t0, bass(prog[bar] * (2 if i % 4 == 2 else 1)), .32)
    if i % 4 == 2: g.add(t0, clap(), .28)
    g.add(t0 + b / 4, hat(), .05, .25)
    g.add(t0, pluck(mel[i % 8] * (1 if bar % 2 == 0 else .89)), .055, (-.35, .35)[i % 2])
G = np.stack([g.L, g.R], 1); M = np.zeros_like(G)
for a, z in ((0, T['ntOff']), (T['sk'], T['skOff']), (T['fly'], D)):   # same spans as the rings in index.html (rips)
    M[ix(a):ix(z)] = G[ix(a):ix(z)]
    if a: M[ix(a):ix(a + .004)] *= np.linspace(0, 1, ix(.004))[:, None]
def tape_stop(x, t0, d=.35):   # playback slows to a halt, like pulling the plug on a turntable
    n = ix(d); u = np.arange(n) / n; pos = ix(t0) + np.cumsum(1 - u)
    return np.stack([np.interp(pos, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1) * np.sqrt(1 - u)[:, None]
for t0 in (T['ntOff'], T['skOff']): M[ix(t0):ix(t0 + .35)] = tape_stop(G, t0)
m.add(0, M, 1.0)
kt = [0, T['ntOff'], T['ntOff'] + .2, T['sk'] - .15, T['sk'], T['skOff'] + .35, T['skOff'] + .55, T['card'] - .15, T['card'], D]
m.add(0, warm_pad(D, 146.83) * np.interp(t_(D), kt, [1, 1, .3, .3, 1, 1, .3, .3, 1, 1]), .07)   # pad dips to near silence after each switch-off
# --- card bed: soft plucks (quarters, then 8ths under "Because..."), tonal build that stops before "Sofa" ---
for j, t0 in enumerate(np.arange(T['card'] + .3, T['aon'] - .1, .25)):
    if t0 < T['a1'] and j % 2: continue
    m.add(t0, pluck(mel[j % 8] / 2, .5), .045 + .05 * max(0, (t0 - T['a1']) / (T['aon'] - T['a1'])), (-.3, .3)[j % 2])
u = t_(1.1) / 1.1; fx(T['a1'] + .05, fade((sweep(1.1, 180, 720) + .4 * sweep(1.1, 270, 1080)) * u ** 2, .03), .1)
m.add(T['aon'], warm_pad(1.0, 196.0), .06)   # gold chord under "Sofa Money"
# --- hook ---
fx(0, kick(1.3), .6, sub=True); fx(0, boom(1.2, 45), .45, sub=True)
fx(0, bp(noise(.2), 300, 6000) * np.exp(-t_(.2) * 28), .35)   # impact crack, gone before the first word
fx(T['h1'] + .64, thud(60), .35, sub=True)                      # "two"
# --- NexTalk ---
fx(T['nt'] - .3, load(SND + 'whoosh.wav'), .45, .2)             # walkie zooms in
fx(T['nt'] - .08, load(SND + 'chirp.wav'), .5)                  # its chirp, done before "NexTalk"
fx(T['n1'] + .82, load(SND + 'chirp.wav'), .4)                  # one last chirp
o = T['ntOff']
fx(o - .02, click(), .6); fx(o, static(.13), .45, .1); fx(o + .13, power_down(.3, 1400), .25); fx(o, thud(55), .45, sub=True)
f = T['ntFling']
fx(f - .05, load(SND + 'whoosh.wav'), .6, .3); fx(f + .1, whirr(.9), .5, .5)   # thrown to the upper right
# --- Safe Key ---
fx(T['sk'] - .28, load(SND + 'whoosh.wav'), .4, -.2); fx(T['sk'], boom(.6, 50), .35, sub=True)
o = T['skOff']
fx(o - .02, click(), .6)
fx(o, buzz(.36, [(.05, 0), (.09, 1), (.15, 0), (.19, .9), (.26, .15), (.3, .6), (.35, 0)]), .22)   # same flicker as tagLevel()
fx(o + .35, power_down(.35, 900), .25); fx(o + .35, thud(55), .45, sub=True)
f = T['skFling']
fx(f - .05, load(SND + 'whoosh.wav'), .6, -.3); fx(f + .1, whirr(.7), .45, -.5); fx(f + .1, jingle(.7, 16), .3, -.45)   # thrown to the upper left
# --- card, paused, all in ---
c = T['card']
fx(c, load(SND + 'pop.wav'), .45); fx(c, thud(90), .3, sub=True)
fx(c + .03, blip(1760, .1), .18); fx(c + .09, blip(2637, .1), .14)   # glass ting, done before "Not gone"
fx(T['p1'] + .7, thud(120), .25, sub=True)                             # statuses flip to "Paused"
fx(T['aon'], boom(.8, 55), .35, sub=True)                              # toggle on: low only, keeps the "S" of "Sofa" clean
fx(T['aon'] + .25, sweep(.07, 260, 520) * env(ix(.07), .005, .03), .12)   # Eddie pops up
# --- drop + title ---
f = T['fly']
fx(f, kick(1.5), .65, sub=True); fx(f, boom(1.0, 48), .45, sub=True); fx(f, load(SND + 'whoosh.wav'), .6)
L = f + .72
fx(L, boom(1.4, 48), .55, sub=True); fx(L, coins(8), .2); fx(L, shimmer(.6), .2); fx(L, fade(chime(.65, 880)), .14)
fx(D - .9, load(SND + 'cash.wav'), .3)
# --- narrator ---
for k in VO:
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(T[k], x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
for k in VO:   # house rule: sound effects end before a spoken line starts
    hit = [(a, z) for a, z in FX if a < T[k] + .2 and z > T[k] - .02]
    assert not hit, f'effect on the start of {k} ({T[k]}): {hit}'
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)   # soft-limit so the mix reaches -14 LUFS
sf.write(str(OUT / 'pause-look_audio_raw.wav'), out * .8, SR)
print('ok')
