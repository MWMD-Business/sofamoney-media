"""First look at Sofa Money v2 (fast UI motion reel). Usage: audio.py -> out/first-look-v2_audio_raw.wav (48 kHz stereo).
Punchy 120 bpm groove (kick, clap, hats, bass) from frame 0, a hit on every camera punch, and a sound on every UI action:
coin bursts, whip, phone spin-in, shutter, scan sweep, price tags, ticking stopwatch, typing, post + confetti, rows falling,
tab pops, Euro Eddie, final title. Times match T in index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(h1=.12, whip=3.28, h2=3.35, dive=3.95, land=4.42, p1=4.45, scan=5.55, p2=5.8, secs=7.32, p3=7.4, sell=8.15, p4=8.3, tap=9.2,
         subs=9.42, p5=9.55, push=11.3, G=11.42, p6=11.5, circ=12.62, H=13.08, p7=13.15, I=14.25, fly=15.15, total=16.8)
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def kick(g=1.0):
    t = t_(.32); return g * np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 32)) / SR) * np.exp(-t * 9)
def clap():
    t = t_(.22); n = bp(noise(.22), 900, 3500); return n * (np.exp(-t * 30) + .5 * np.exp(-np.maximum(0, t - .012) * 26) * (t > .012) + .4 * np.exp(-np.maximum(0, t - .024) * 18) * (t > .024))
def hat(): return hp(noise(.035), 8500) * np.exp(-t_(.035) * 110)
def bass(f, d=.24):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 7) * (1 - np.exp(-t * 300))
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def key(): return hp(noise(.012), 2500) * np.exp(-t_(.012) * 380)
def tick(): return hp(noise(.008), 3500) * np.exp(-t_(.008) * 500)
def shutter():
    return np.concatenate([hp(noise(.02), 1800) * np.exp(-t_(.02) * 200), np.zeros(int(.03 * SR)), hp(noise(.05), 1200) * np.exp(-t_(.05) * 70) * .8])
def coins(n=6):
    out = np.zeros(int((.2 + n * .07) * SR))
    for i in range(n):
        f = 2400 + 900 * ((i * 37) % 7) / 7; t = t_(.12); c = np.sin(2 * np.pi * f * t) * np.exp(-t * 40) + .5 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t * 60)
        s = int((.03 + i * .07) * SR); out[s:s + len(c)] += c[:len(out) - s]
    return out
# --- groove: 120 bpm, bass line under it, short drop-outs on the big moments ---
b = .5; prog = [(73.42, 0), (61.74, 0), (49.0, 0), (55.0, 0)]   # D, B, G, A (bass roots)
mel = [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]
i = 0
while i * b / 2 < D - .25:
    t0 = i * b / 2; bar = int(t0 / 2) % 4
    drop = (T['whip'] - .05 < t0 < T['land']) or (T['fly'] - .3 < t0 < T['fly'] + .7)
    if not drop:
        if i % 2 == 0: m.add(t0, kick(1.0), .55)
        if i % 4 == 2: m.add(t0, clap(), .28)
        m.add(t0 + b / 4, hat(), .05, .25)
        if i % 2 == 0: m.add(t0, bass(prog[bar][0] * (2 if i % 4 == 2 else 1)), .32)
        m.add(t0, pluck(mel[i % 8] * (1 if bar % 2 == 0 else .89)), .055, (-.35, .35)[i % 2])
    i += 1
m.add(0, warm_pad(D, 146.83), .07)
# --- hook ---
m.add(0, boom(1.6, 45), .5); m.add(0, coins(8), .22); m.add(0, shimmer(1.4), .15)
m.add(T['h1'] + .32, coins(6), .18)
for j in range(8): m.add(j * .08, blip(1500 + 120 * j, .05), .05)
# --- whip + phone ---
m.add(T['whip'] - .1, riser(.25), .3); m.add(T['whip'], load(SND + 'whoosh.wav'), .65)
m.add(T['dive'], load(SND + 'whoosh.wav'), .45); m.add(T['land'], boom(1.0, 52), .4)
# --- camera ---
for o in (.36, .94): m.add(T['p1'] + o, tick(), .4)
m.add(T['p1'] + .98, shutter(), .6); m.add(T['p1'] + .98, load(SND + 'nightvision.wav'), .35)
# --- scan ---
m.add(T['scan'], load(SND + 'whoosh.wav'), .3); m.add(T['p2'] + .15, scan_hum(.95), .1); m.add(T['p2'] - .3, load(SND + 'scanbeep.wav'), .3)   # keep the 'S' of 'Sofa' clean
for j in range(4): m.add(T['p2'] + .78 + j * .14, load(SND + 'pop.wav'), .3); m.add(T['p2'] + .78 + j * .14, coins(2), .1)
m.add(T['p2'] + 1.18, load(SND + 'cash.wav'), .45)
# --- in seconds ---
m.add(T['secs'], load(SND + 'whoosh.wav'), .4)
for j in range(14): m.add(T['p3'] + j * .05, tick(), .18)
m.add(T['p3'], kick(1.3), .6); m.add(T['p3'] + .22, kick(1.5), .7); m.add(T['p3'] + .22, shimmer(.8), .15)
# --- listing ---
m.add(T['sell'], load(SND + 'whoosh.wav'), .4)
for j in range(22): m.add(T['p4'] + j * .042, key(), .12)
m.add(T['tap'], load(SND + 'pop.wav'), .5); m.add(T['tap'] + .05, load(SND + 'levelup.wav'), .3); m.add(T['tap'] + .05, coins(5), .16)
# --- subscriptions ---
m.add(T['subs'], load(SND + 'whoosh.wav'), .35)
for j in range(3): m.add(T['p5'] + .2 + j * .26, load(SND + 'pop.wav'), .3); m.add(T['p5'] + .45 + j * .26, thud(90), .25)
for j in range(18): m.add(T['p5'] + .56 + j * .055, tick(), .1)
m.add(T['push'], riser(.25), .2); m.add(T['push'] + .15, load(SND + 'whoosh.wav'), .4)
# --- tabs ---
for o in (0, .6, .98): m.add(T['p6'] + o, load(SND + 'pop.wav'), .35)
m.add(T['circ'], load(SND + 'whoosh.wav'), .3); m.add(T['circ'] + .22, shimmer(.9), .12)
# --- Eddie + coming soon ---
m.add(T['H'], load(SND + 'pop.wav'), .5); m.add(T['H'] + .05, chime(1.0, 1046.5), .15)
for j in range(10): m.add(T['p7'] + j * .055, key(), .1)
# --- final ---
m.add(T['I'], load(SND + 'whoosh.wav'), .3)
for j in range(10): m.add(T['I'] + .3 + j * .06, key(), .12)
m.add(T['fly'] - .25, riser(.35), .3); m.add(T['fly'], load(SND + 'whoosh.wav'), .55)
m.add(T['fly'] + .72, boom(1.6, 48), .55); m.add(T['fly'] + .72, coins(10), .22); m.add(T['fly'] + .72, shimmer(1.4), .2); m.add(T['fly'] + .72, chime(1.8, 880), .14)
m.add(D - .9, load(SND + 'chirp.wav'), .3)
# --- narrator ---
for k in ('h1', 'h2', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'):
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(T[k], x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
out = m.render(duck=.55, fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.1 * out) / np.tanh(2.1)   # soft-limit so the mix reaches -14 LUFS
sf.write(str(OUT / 'first-look-v2_audio_raw.wav'), out * .8, SR)
print('ok')
