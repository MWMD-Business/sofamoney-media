"""Domino House (Sofa Money), no voice. -> out/sm-domino_audio_raw.wav (48 kHz).
Every item that tips knocks the next with its own sound (book thud, record slap, tray tink...), priced ones ring a small
cash pop, a groove builds as the run speeds up, the painting goes slow-mo (heartbeat, deep whoosh), lands with a boom,
then the shimmer of the whole house, Eddie and the groove. Times come from sim.js through times.mjs, so they match."""
import json, subprocess, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
J = json.loads(subprocess.run(['node', '--no-warnings', str(HERE / 'times.mjs')], capture_output=True, text=True, check=True).stdout)
T, IT = J['T'], J['items']
assert IT[-1]['type'] == 'painting' and abs(IT[-1]['t'] - T['last']) < 1e-9
D = T['len']; m = Mix(D); R = np.random.default_rng(3); ix = lambda t: int(round(t * SR))

def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def knock(f, q, d=.12):   # a short resonant knock: f = body pitch, q = brightness
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 45) + .6 * bp(noise(d), f * 1.5, min(f * q, 16000)) * np.exp(-t * 90))
SOUND = {'book': (180, 8), 'cookbook': (170, 8), 'dvd': (900, 6), 'frame': (420, 10), 'record': (300, 20), 'board': (380, 9),
         'tray': (1500, 6), 'laptop': (240, 12), 'game': (150, 10), 'comic': (700, 12), 'painting': (90, 12)}
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def snare():
    t = t_(.18); return bp(noise(.18), 1200, 6000) * np.exp(-t * 22) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)

m.add(0, lp(noise(D), 300) * .02, 1.0)   # room tone
m.add(T['push'] - .05, knock(2200, 3, .05), .2)   # the flick
L = T['last']
for k, it in enumerate(IT):
    f, q = SOUND[it['type']]; f *= R.uniform(.92, 1.08)
    if k: m.add(it['t'], knock(f, q), .32 if it['t'] < L else .5, R.uniform(-.5, .5))   # this one gets hit
    if it['type'] != 'painting' and it['land'] < D: m.add(it['land'], knock(f * .7, q * .6, .08), .12, R.uniform(-.5, .5))   # lands on the one in front
    if it['p'] >= 8 and it['t'] < L: m.add(it['t'] + .02, load(SND + 'pop.wav'), .07 + .0004 * it['p'])
# groove under the run: a beat every 4 items, so it speeds up with them; plucks climb per room
notes = [[261.63, 329.63], [293.66, 349.23], [329.63, 392.0], [349.23, 440.0]]
for k in range(0, len(IT) - 1, 4):
    t0 = IT[k]['t']
    if t0 >= L - .3: break
    m.add(t0, kick(.8), .3); m.add(t0, pluck(notes[IT[k]['room']][(k // 4) % 2], .3), .12, (-.3, .3)[(k // 4) % 2])
    if (k // 4) % 2: m.add(t0, snare(), .1)
    m.add(t0 + (IT[min(k + 2, len(IT) - 1)]['t'] - t0), hat(), .06, .3)
for r in range(1, 4):   # a swish each time the run goes through a door
    t0 = next(i['t'] for i in IT if i['room'] == r); m.add(t0 - .15, bp(noise(.3), 800, 6000) * np.sin(np.pi * t_(.3) / .3), .12)
m.add(T['push'], fade(riser(L - T['push']), .1), .1)
# the painting: slow-mo, heartbeat, deep whoosh, then the landing
m.add(L - .3, heartbeat(70, 60, T['end'] - L + .3), .45)
m.add(L, lp(noise(T['end'] - L), 400) * np.linspace(.2, 1, ix(T['end'] - L)) ** 2, .35)
E0 = T['end']; m.add(E0, boom(1.6, 40), .6); m.add(E0, knock(70, 14, .3), .6); m.add(E0, load(SND + 'cash.wav'), .35)
m.add(T['top'], fade(shimmer(1.6), .3), .25); m.add(T['top'] + .2, load(SND + 'whoosh.wav'), .2)
E = T['eddie']; m.add(E, load(SND + 'pop.wav'), .3); m.add(E + .1, load(SND + 'levelup.wav'), .22); m.add(E, fade(chime(1.2, 1046.5), .3), .2)
m.add(T['msg'], load(SND + 'chirp.wav'), .25)
b = .6; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 987.77, 1318.51, 1174.66]; i = 0
while True:
    t0 = T['top'] + .6 + i * b / 2
    if t0 > D - .3: break
    if i % 2 == 0: m.add(t0, kick(.9), .4); m.add(t0, pluck(98.0, .25), .28)
    if i % 4 == 2: m.add(t0, snare(), .14)
    m.add(t0 + b / 4, hat(), .08, .25); m.add(t0, pluck(mel[i % 8], .25), .1, (-.3, .3)[i % 2]); i += 1
out = m.render(fade_out=.3); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)
sf.write(str(OUT / 'sm-domino_audio_raw.wav'), out * .8, SR); print('ok', len(IT), 'items', round(D, 2), 's')
