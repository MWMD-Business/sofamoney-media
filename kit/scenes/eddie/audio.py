"""Euro Eddie reels. Usage: audio.py spa|remote|crown -> out/eddie-<ep>_audio_raw.wav (48 kHz stereo).
Bouncy cheeky groove, a sound on every cut, a 'petty' boing, the Sofa Money scan + cash, Eddie's voice (vo_<ep>/).
Beat times are the same as EP[...].beats / say in index.html."""
import sys, json, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
EP = sys.argv[1]; VO = HERE / f'vo_{EP}'
BEATS = {'spa': [(2.6, 'petty'), (4.6, 'cut'), (7.4, 'scan'), (9.6, 'treat'), (12.2, 'end')],
         'remote': [(2.8, 'petty'), (5.2, 'cut'), (7.8, 'scan'), (10.0, 'treat'), (12.2, 'end')],
         'crown': [(3.0, 'petty'), (5.0, 'cut'), (7.8, 'scan'), (9.8, 'crown'), (12.2, 'end')]}[EP]
SAY = [(x['id'], t) for x, t in zip(json.load(open(HERE / f'lines_{EP}.json', encoding='utf-8')),
       {'spa': [.3, 3.0, 5.0, 9.9, 12.5], 'remote': [.4, 3.2, 5.6, 10.2, 12.6], 'crown': [.3, 3.4, 5.4, 10.0, 12.5]}[EP])]
D = 14.6; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def pluck(f, d=.28):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 12)
def kick():
    t = t_(.25); return np.sin(2 * np.pi * np.cumsum(55 + 90 * np.exp(-t * 30)) / SR) * np.exp(-t * 14)
def boing(d=.45):   # cartoon 'petty' spring
    t = t_(d); f = 320 * np.exp(-t * 3) + 140; return np.sin(2 * np.pi * np.cumsum(f * (1 + .25 * np.sin(2 * np.pi * 18 * t))) / SR) * np.exp(-t * 5)
# music: bouncy staccato groove, 120 bpm, drops out on the 'petty' beat for a second (the awkward pause)
b8 = .25; notes = [392, 494, 587, 494, 440, 523, 659, 523]; petty = [t for t, k in BEATS if k == 'petty'][0]
end = [t for t, k in BEATS if k == 'end'][0]
for i in range(int((end - .1) / b8)):
    t0 = i * b8
    if petty <= t0 < petty + 1.2: continue
    m.add(t0, pluck(notes[i % 8] * (1 if (i // 16) % 2 == 0 else 1.122)), .13, (-.3, .3)[i % 2])
    if i % 4 == 0: m.add(t0, kick(), .35)
    if i % 2 == 1: m.add(t0, hp(noise(.04), 7000) * np.exp(-t_(.04) * 90), .08, .2)
m.add(0, warm_pad(end, 196.0), .1)
m.add(0, load(SND + 'pop.wav'), .8); m.add(0, chime(1.2, 988), .2)
for t, k in BEATS:
    m.add(t - .12, load(SND + 'whoosh.wav'), .45)
    if k == 'petty': m.add(t + .05, boing(), .35)
    if k == 'scan':
        m.add(t, load(SND + 'nightvision.wav'), .7); m.add(t + .3, load(SND + 'scanbeep.wav'), .6)
        nxt = [b for b, _ in BEATS if b > t][0]; lock = t + .62 * (nxt - t)
        m.add(t + .2, scan_hum(lock - t - .2), .2); m.add(lock, load(SND + 'cash.wav'), .9); m.add(lock, boom(1.0, 50), .3)
    if k in ('treat', 'crown'): m.add(t, load(SND + 'levelup.wav'), .3); m.add(t + .1, shimmer(.8), .1)   # quiet: Eddie talks at +.2
    if k == 'crown': m.add(t + .4, thud(160), .4)
    if k == 'end': m.add(t - .05, load(SND + 'chirp.wav'), .5)   # nothing under 'Link in bio'
for k, t in SAY: x = load(str(VO / f'{k}.wav')); m.add(t, x * (.22 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)   # same loudness every line
out = m.render(duck=.75, fade_out=.15); out = hp(out.T, 25).T
sf.write(str(OUT / f'eddie-{EP}_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR)
print('ok', EP)
