"""Safe Key POV fake-outs. Usage: audio.py drain|kid|town -> out/sk-<v>_audio_raw.wav. Same T as index.html.
Cinematic only (deep drone, braam, riser, a warm NFC chime at the tap). No soft pads, rain chimes or gentle pulses.
Narrator am_michael pitched down ~2 semitones (same length); Mom / Ava through a phone filter."""
import sys, subprocess, tempfile, numpy as np, soundfile as sf
from pathlib import Path
HERE = Path(__file__).resolve().parent; KIT = HERE.parents[1]; OUT = KIT / 'out'; SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
from scipy.signal import resample_poly
V = sys.argv[1]; VO = HERE / f'vo_{V}'
T = dict(n1=.12, freeze=3.0, relax=3.2, keys=4.0, ex=4.95, tap=6.3, page=6.6, press=7.9, sent=8.2, parent=8.5, mom=9.3, punch=11.4, total=13.6)
D = T['total']; m = Mix(D)
def load(p):
    x, sr = sf.read(str(p)); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def deep(k):
    """Pitch down 2 semitones, keep the length (asetrate + atempo)."""
    src = VO / f'{k}.wav'; sr = sf.info(str(src)).samplerate
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', str(src), '-af', f'asetrate={sr}*0.8909,aresample={sr},atempo=1.1225', f.name], check=True)
        x = load(f.name)
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .1
def phone(k):
    x = load(VO / f'{k}.wav'); x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .12
    return np.tanh(bp(x, 320, 3400, 3) * 2) / 2 * 1.5 + bp(noise(len(x) / SR), 2000, 5000) * .006
whoosh = load(SND + 'whoosh.wav')
# ---- hook (stops dead at the freeze)
F = T['freeze']; hook = np.zeros(int(F * SR))
def put(x, t0, g=1.0):
    s = int(t0 * SR); e = min(len(hook), s + len(x))
    if e > s: hook[s:e] += x[:e - s] * g
if V == 'drain':                                  # slow-mo clatter on the bars, then a deep splash below
    for i, t0 in enumerate([1.2, 1.45, 1.6]): put(hp(noise(.12), 1500) * np.exp(-t_(.12) * 30) + np.sin(2 * np.pi * (2400 - i * 300) * t_(.12)) * .3 * np.exp(-t_(.12) * 25), t0, .7)
    put(lp(noise(.9), 900) * env(int(.9 * SR), .01, .7), 1.9, .9); put(boom(.8, 55), 1.9, .5)
if V == 'kid':                                    # phone buzzing, call-failed beeps
    for k in range(3):
        put(lp(np.sin(2 * np.pi * 150 * t_(.35)) * (np.sin(2 * np.pi * 24 * t_(.35)) > 0), 400), k * .75, .8)
        for j in range(3): put(np.sin(2 * np.pi * [950, 1400, 1800][j] * t_(.07)) * .3 * env(int(.07 * SR), .005, .02), k * .75 + .4 + j * .07)
if V == 'town':                                   # low-battery blip, then the phone dies (power-down thunk), empty wind
    put(chime(.5, 880), .2, .3); put(chime(.5, 660), .45, .3); put(thud(60) * .8, 1.35, .9); put(lp(noise(F), 500) * .25, 0)
hook += drone(F, 41.2) * .6 + braam(F) * .25
n = int(.3 * SR); seg = hook[-n:]; pos = np.cumsum(np.linspace(1, 0, n)); hook[-n:] = np.interp(pos, np.arange(n), seg) * np.linspace(1, .2, n)   # tape stop
m.add(0, hook, .8); m.add(0, boom(2.0, 36), .7); m.add(.1, riser(2.3), .25)
m.add(T['n1'], deep('n1'), 2.4, voice=True)
# ---- "Relax." then the keys
m.add(T['relax'], deep('relax'), 2.4, voice=True)
m.add(T['keys'] - .1, whoosh, .5)
for i in range(4): m.add(T['keys'] + .25 + i * .18, hp(noise(.05), 4000) * np.exp(-t_(.05) * 60) * .5, .4)   # keys jingle
L = D - T['keys']; m.add(T['keys'], drone(L, 41.2) * .6, .35); m.add(T['tap'] - 1.0, riser(1.0), .3)
# ---- the tap: warm NFC chime + boom, then the help page
m.add(T['tap'], chime(2.2, 523.25), .55); m.add(T['tap'] + .08, chime(2.0, 784), .35); m.add(T['tap'], boom(1.5, 46), .7); m.add(T['tap'], braam(1.6), .35)
m.add(T['page'], whoosh, .3); m.add(T['press'], click(), .8); m.add(T['sent'], chime(1.2, 1046.5), .4)
if V == 'kid': m.add(T['parent'], blip(1600, .06), .5); m.add(T['parent'] + .1, blip(2100, .06), .4)
if (VO / 'ex.wav').exists(): m.add(T['ex'], deep('ex'), 2.4, voice=True)
m.add(T['mom'] - .15, click(), .4); m.add(T['mom'], phone('mom'), 2.4, voice=True)
m.add(T['punch'], boom(2.0, 44), .8); m.add(T['punch'], braam(1.5), .3); m.add(T['punch'] + .05, deep('punch'), 2.4, voice=True)
out = m.render(duck=.65, fade_out=.05); out = hp(out.T, 25).T
sf.write(str(OUT / f'sk-{V}_audio_raw.wav'), out / np.max(np.abs(out)) * .8, SR); print('ok', V)
