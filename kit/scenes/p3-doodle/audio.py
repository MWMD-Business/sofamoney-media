"""My doodle became an app (Project 307): pencil scratching ASMR, paper peeling, a tiny whoosh as each part flies and a crisp
click + pop + rising blip as it snaps onto the phone, build ticks, then a dark red 125 bpm beat that loops. No voice.
-> out/p3-doodle_audio_raw.wav"""
import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / '_vf'))
from vfaudio import *
T = dict(body=.9, e1=1.7, e2=2.3, e3=2.9, e4=3.5, e5=4.1, done=4.7, alive=4.8, next=6.4, hand=8.0, fold=10.4, hook=11.3, total=12.0)
check_T(HERE, T); D = T['total']; m = Mix(D); R = np.random.default_rng(9); FLY = .55
def scratch(d, seed):
    r = np.random.default_rng(seed); w = np.abs(np.sin(np.cumsum(r.uniform(6, 22, ix(d))) / SR * 2 * np.pi)) ** 3
    return bp(noise(d), 2500, 9000) * w * env(ix(d), .03, .08)
def peel(d=.25): t = t_(d); return bp(noise(d), 1200, 6000) * (np.abs(np.sin(np.cumsum(np.full(ix(d), 140.0)) / SR * 2 * np.pi)) ** 4) * env(len(t), .01, .06)
m.add(0, kick(1.1), .45); m.add(0, scratch(.8, 1), .35)
START = [T['body'], T['e1'], T['e2'], T['e3'], T['e3'] + .08, T['e3'] + .16, T['e4'], T['e5']]
for i, s in enumerate(START):
    m.add(s, peel(), .3); m.add(s + .05, fade(swoosh(.4), .05), .18, (-.3, .3)[i % 2])
    m.add(s + FLY, click(), .45); m.add(s + FLY, snd('pop'), .25); m.add(s + FLY + .02, blip(659.25 * 2 ** (i / 7), .08), .18)
m.add(T['alive'] - .6, fade(riser(.6), .03), .25)
m.add(T['alive'], kick(1.6), .8); m.add(T['alive'], boom(1.3, 42), .5); m.add(T['alive'], shimmer(.9), .18)
m.add(T['hand'], fade(chime(.8, 1174.66), .2), .15)
m.add(T['fold'], fade(swoosh(.9, up=False), .2), .3)
for j in range(6): m.add(T['fold'] + .1 + j * .12, peel(.15), .18)
prog = [110.0, 103.83, 82.41, 98.0]; mel = [880.0, 659.25, 783.99, 659.25, 987.77, 783.99, 659.25, 587.33]
groove(m, 0, T['alive'], prog, mel, .55, drums=False); groove(m, T['alive'], D, prog, mel)
finish(m, 'p3-doodle')
