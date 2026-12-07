"""Sound for the King Eddie Stories (5 s each): python scenes/ig-story/audio.py 1..4 -> out/ig-story-N_audio_raw.wav
1 whoosh in, crown lands on a boom, happy groove · 2 the reel's own sound + Eddie's peek pop · 3 soft wondering groove, a pop per '?' · 4 drawer slide, glints, cash burst, groove"""
import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / '_vf'))
from vfaudio import *
S = int(sys.argv[1]); D = 5.0; m = Mix(D)
prog = [130.81, 110.0, 87.31, 98.0]; mel = [1046.5, 783.99, 880.0, 659.25, 1174.66, 880.0, 783.99, 659.25]
if S == 1:
    m.add(0, fade(swoosh(.9), .05), .4); m.add(.05, shimmer(1.0), .15)
    m.add(1.45, kick(1.6), .8); m.add(1.45, boom(1.4, 46), .45); m.add(1.45, clink(2093, .3), .3); m.add(1.5, fade(chime(1.2, 1046.5), .2), .2)
    for t in (.15, 1.05, 1.9, 2.3): m.add(t, snd('pop'), .25)
    groove(m, 1.45, D, prog, mel, .6)
if S == 2:
    m.add(0, load(str(HERE / 'reel.wav')), .9)
    m.add(.5, snd('pop'), .35); m.add(.55, blip(1318.5, .1), .18); m.add(1.0, snd('pop'), .2)
if S == 3:
    m.add(.2, fade(swoosh(.6), .05), .3); m.add(.1, snd('pop'), .25); m.add(.8, snd('pop'), .15)
    for i in range(4): m.add(1 + i * .25, snd('pop'), .25, (-.4, .4)[i % 2]); m.add(1 + i * .25, blip(880 * 2 ** (i / 6), .07), .12)
    groove(m, 0, D, prog, mel, .5, drums=False)
if S == 4:
    sl = bp(noise(.6), 300, 2500) * env(ix(.6), .05, .2); m.add(.5, sl, .4)
    for i in range(7): m.add(1.3 + i * .09, blip(1318.5 * 2 ** (i / 7), .07), .14, (i - 3) / 6)
    m.add(2.2, kick(1.6), .8); m.add(2.2, boom(1.3, 44), .45); m.add(2.2, snd('cash'), .4)
    for j in range(8): m.add(2.25 + j * .06, clink(1800 + 300 * (j % 4), .1), .12, (-.5, .5)[j % 2])
    for t in (.15, 2.25, 3.0): m.add(t, snd('pop'), .22)
    groove(m, 0, 2.2, prog, mel, .45, drums=False); groove(m, 2.2, D, prog, mel, .6)
finish(m, f'ig-story-{S}')
