"""My voice flew across the city (NexTalk): walkie chirp + click, the voice whooshes away, six chirps as the crew picks up,
three COPY chirps back, a bright 125 bpm groove that loops with the picture. No voice. -> out/nt-city_audio_raw.wav"""
import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / '_vf'))
from vfaudio import *
T = dict(press=.15, launch=.55, chase=1.0, split=2.9, h1=3.7, h2=3.95, h3=4.2, wide=4.45, h4=4.6, h5=4.8, h6=5.0, back=5.6, recv=6.6, cp1=7.0, cp2=7.3, cp3=7.6, hand=8.2, idle=10.6, hook=11.3, total=12.0)
check_T(HERE, T); D = T['total']; m = Mix(D)
chirp = snd('chirp'); sq = bp(noise(.18), 1500, 5000) * env(ix(.18), .005, .08)
m.add(0, kick(1.2), .5); m.add(T['press'], click(), .5); m.add(T['press'] + .02, chirp, .45)
m.add(T['launch'], sq, .3); m.add(T['launch'], fade(swoosh(.5), .1), .4); m.add(T['launch'], shimmer(.6), .15)
m.add(T['chase'], fade(snd('whoosh'), .2), .45); m.add(T['chase'] + .3, fade(riser(T['split'] - T['chase'] - .3), .03), .25)
m.add(T['split'], boom(1.2, 45), .5); m.add(T['split'], kick(1.5), .7); m.add(T['split'], fade(swoosh(.6), .1), .35)
for i, k in enumerate(('h1', 'h2', 'h3', 'h4', 'h5', 'h6')):
    m.add(T[k], fade(chirp[:ix(.25)], .05), .3, (-.4, .4)[i % 2]); m.add(T[k], snd('pop'), .25); m.add(T[k] + .03, blip(784 * 2 ** (i / 6), .09), .2)
m.add(T['back'], fade(swoosh(1.0, up=False), .2), .3); m.add(T['recv'] - .5, fade(riser(.5), .03), .2)
m.add(T['recv'], kick(1.4), .6); m.add(T['recv'], chirp, .45); m.add(T['recv'], shimmer(.8), .2)
for k in ('cp1', 'cp2', 'cp3'): m.add(T[k], fade(chirp[:ix(.3)], .05), .35); m.add(T[k], sq[:ix(.08)], .2)
m.add(T['hand'], fade(chime(.8, 1318.5), .2), .15); m.add(T['idle'], click(), .35)
prog = [98.0, 130.81, 110.0, 146.83]; mel = [784.0, 987.77, 1174.66, 987.77, 880.0, 1174.66, 1318.51, 1174.66]
groove(m, 0, T['split'], prog, mel, .7, drums=False); groove(m, T['split'], D, prog, mel)
finish(m, 'nt-city')
