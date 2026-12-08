"""Infinite sofa (8 s loop): a soft dreamy 120 bpm loop (16 beats, so it repeats cleanly), a deep whum + sparkle each time a
new sofa fills the screen (0 s, 4 s), a riser into it, and coin clinks as the coins rush past. No voice. -> out/sm-zoom_audio_raw.wav"""
import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / '_vf'))
import vfaudio; vfaudio.B = .5   # 120 bpm: 8 s is exactly 16 beats
from vfaudio import *
T = dict(lvl=4.0, total=8.0)
check_T(HERE, T); D = T['total']; m = Mix(D)
for L in (0, T['lvl']):
    m.add(L, kick(1.4), .6); m.add(L, fade(boom(1.6, 40), .3), .35); m.add(L + .02, shimmer(1.2), .14)
    m.add(L + T['lvl'] - 1.0, fade(riser(1.0), .02), .22)
    m.add(L + .3, fade(swoosh(3.4), .4), .12)
    for j, dt in enumerate((2.55, 2.85, 3.2, 3.45)): m.add(L + dt, clink(1760 + 260 * j, .16), .2, (-.5, .4, -.2, .5)[j])
prog = [98.0, 82.41, 110.0, 87.31]; mel = [783.99, 987.77, 1174.66, 987.77, 880.0, 1046.5, 1318.51, 1046.5]
groove(m, 0, D, prog, mel, .5)
finish(m, 'sm-zoom')
