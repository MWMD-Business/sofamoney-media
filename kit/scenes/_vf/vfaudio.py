"""Shared sound helpers for the 12 s looping reels (nt-city, sk-maze, p3-doodle). 125 bpm: 12 s is exactly 25 beats, so the groove loops."""
import re, sys, numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
KIT = Path(__file__).resolve().parents[2]; OUT = KIT / 'out'; OUT.mkdir(exist_ok=True); SND = str(KIT / 'sounds') + '/'
sys.path.insert(0, str(KIT / 'tools'))
from sfx import *
B = 60 / 125
ix = lambda t: int(round(t * SR))
def check_T(scene_dir, T):   # same timeline as the picture
    src = (scene_dir / 'index.html').read_text(encoding='utf-8')
    got = dict((k, float(v)) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const T=\{([^}]*)\}', src).group(1)))
    assert got == T, f'timeline differs from index.html: {set(got.items()) ^ set(T.items())}'
def load(p):
    x, sr = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x
def snd(name): return load(SND + name + '.wav')
def fade(x, d=.04):
    x = x.copy(); n = min(len(x), ix(d)); x[-n:] *= np.linspace(1, 0, n); return x
def kick(g=1.0):
    t = t_(.3); return g * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 10)
def snare(d=.14):
    t = t_(d); return bp(noise(d), 1200, 7000) * np.exp(-t * 28) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .4
def hat(): return hp(noise(.03), 8500) * np.exp(-t_(.03) * 120)
def pluck(f, d=.3):
    t = t_(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 10)
def bass(f, d=.4):
    t = t_(d); return np.tanh(2 * np.sin(2 * np.pi * f * t)) * env(len(t), .005, .15)
def clink(f, d=.12):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 32) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 48)) * (1 - np.exp(-t * 4000))
def swoosh(d=.4, up=True):   # band noise sweeping up (or down)
    t = t_(d); x = noise(d); y = np.zeros_like(x)
    for k in range(8):
        a, b = int(len(x) * k / 8), int(len(x) * (k + 1) / 8); f = 500 * 2 ** ((k if up else 7 - k) * .5); y[a:b] = bp(x, f, f * 2.5)[a:b]
    return y * np.sin(np.pi * t / d) ** 2
def groove(m, t0, t1, prog, mel, g=1.0, drums=True):
    i = int(np.ceil(-1e-9 + 0)); n = 0
    while t0 + n * B / 2 < t1 - .02:
        t = t0 + n * B / 2; bar = (n // 8) % len(prog)
        if n % 2 == 0:
            m.add(t, bass(prog[bar] / 2, .22), .35 * g)
            if drums: m.add(t, kick(.9), .45 * g)
        if drums and n % 4 == 2: m.add(t, snare(), .26 * g)
        if drums: m.add(t + B / 4, hat(), .09 * g, .25)
        m.add(t, pluck(mel[n % len(mel)], .22), .12 * g, (-.3, .3)[n % 2]); n += 1
def finish(m, name, drive=1.9):
    out = m.render(duck=.55, fade_out=.02); out = hp(out.T, 25).T
    out = out / np.max(np.abs(out)); out = np.tanh(drive * out) / np.tanh(drive)
    sf.write(str(OUT / f'{name}_audio_raw.wav'), out * .8, SR); print('ok')
