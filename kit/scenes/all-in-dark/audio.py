"""All in on Sofa Money, dark cinematic cut. Usage: audio.py -> out/all-in-dark_audio_raw.wav (48 kHz stereo).
Rain + thunder, low drone, heavy clunks as the lights die, stone cracks, a riser as the orb rises,
a braam + boom on the burst, then a warm hopeful string swell under the app. Times match T in index.html."""
import sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True)
SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
T = dict(v1=.3, s1=3.6, s2=4.5, v2=5.3, v2b=7.7, rise=9.4, v3=10.0, drop=12.4, v4=13.0, zoom=14.6, app=15.4, soon=17.6, v5=17.8, black=20.8, total=22.0)
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
m.add(0, rain(D, .7), .22)
m.add(0, drone(T['drop'], 43.65), .35)
for a in (1.4, 9.7): m.add(a + .15, thunder(3.5), .45)
for s in ('s1', 's2'):
    m.add(T[s], click(), .9); m.add(T[s], thud(55), .9); m.add(T[s], boom(1.5, 38), .35)   # the light dies
    m.add(T[s] + .25, hp(noise(.5), 3000) * np.exp(-t_(.5) * 6), .05)                          # stone creeping over it
    m.add(T[s] + .95, thud(80), .7); m.add(T[s] + .95, hp(noise(.25), 900) * np.exp(-t_(.25) * 18), .35)   # lands and cracks
m.add(T['rise'], riser(T['drop'] - T['rise']), .4)
m.add(T['rise'], strings(D - T['rise'], (220, 277.18, 329.63, 440)), .16)
m.add(T['drop'] - .05, braam(2.6), .55); m.add(T['drop'], boom(3.0, 40), .8); m.add(T['drop'], shimmer(2.0), .2)
m.add(T['drop'], warm_pad(D - T['drop'], 110.0), .14)
m.add(T['zoom'], riser(T['app'] - T['zoom']), .25); m.add(T['app'] - .2, load(SND + 'whoosh.wav'), .45)
m.add(T['app'], load(SND + 'levelup.wav'), .22)
m.add(T['soon'], chime(2.0, 880), .15)
m.add(T['black'], boom(2.5, 36), .5)
for k in ('v1', 'v2', 'v2b', 'v3', 'v4', 'v5'):
    x = load(str(HERE / 'vo' / f'{k}.wav')); m.add(T[k], x * (.24 / (np.sqrt(np.mean(x ** 2)) + 1e-9)), 1.0, voice=True)
out = m.render(duck=.6, fade_out=.8); out = hp(out.T, 25).T
out = out / np.max(np.abs(out)); out = np.tanh(2.2 * out) / np.tanh(2.2)   # soft-limit the hits so the mix can reach -14 LUFS
sf.write(str(OUT / 'all-in-dark_audio_raw.wav'), out * .8, SR)
print('ok')
