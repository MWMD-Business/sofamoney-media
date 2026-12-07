"""Lost in a maze (Safe Key): a tense low bed with a heartbeat, a thud and a hedge rustle on every DEAD END, the low-battery beep,
keys jingling, the tag tap (scan beep + chime), the phone powering down, then the flare: boom, sparkle as the orange line draws,
Mom's double beep, and a warm hopeful groove to the end. Loops. No voice. -> out/sk-maze_audio_raw.wav"""
import sys; from pathlib import Path; HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / '_vf'))
from vfaudio import *
T = dict(d1=.9, d2=1.7, d3=2.5, pov=3.3, keys=4.1, tap=4.9, dead=5.7, air=6.0, path=6.4, mom=7.9, walk=8.2, hand=8.4, rise=10.4, hook=11.3, total=12.0)
check_T(HERE, T); D = T['total']; m = Mix(D); R = np.random.default_rng(4)
A = T['air']; tb = t_(A); bE = np.interp(tb, [0, .02, A - .1, A], [0, 1, 1, 0])
bed = drone(A, 41.2) * .5 + heartbeat(90, 120, A) * .35; m.add(0, np.stack([bed * bE, bed * bE], 1), .45)
m.add(0, kick(1.2), .5); m.add(0, boom(1.0, 43), .3)
for k in ('d1', 'd2', 'd3'):
    m.add(T[k] + .25, thud(60), .6); m.add(T[k] + .25, boom(.6, 38), .3); m.add(T[k] + .05, bp(noise(.4), 1500, 6000) * env(ix(.4), .05, .2), .2)
    m.add(T[k], fade(swoosh(.3), .05), .2)
for j in range(3): m.add(T['pov'] + .1 + j * .25, np.sin(2 * np.pi * (880 - 220 * j) * t_(.14)) * env(ix(.14), .005, .05), .2)
for j in range(7): m.add(T['keys'] + R.uniform(0, .45), clink(R.uniform(3200, 6000), .14), .12 * R.uniform(.5, 1), R.uniform(-.4, .4))
m.add(T['tap'], snd('scanbeep'), .4); m.add(T['tap'], fade(chime(.9, 1046.5), .2), .25); m.add(T['tap'], shimmer(.6), .15)
t = t_(.5); m.add(T['dead'], np.sin(2 * np.pi * np.cumsum(600 * np.exp(-t * 5) + 40) / SR) * env(len(t), .005, .2), .2)
m.add(A, kick(1.6), .8); m.add(A, boom(1.4, 44), .55); m.add(A, fade(swoosh(.8), .1), .35)
m.add(T['path'], fade(riser(T['mom'] - T['path']), .05), .2); m.add(T['path'], shimmer(1.5), .15)
for j in range(2): m.add(T['mom'] + j * .18, np.sign(np.sin(2 * np.pi * 440 * t_(.12))) * env(ix(.12), .005, .03) * .5, .15)
m.add(T['mom'], fade(chime(.8, 1318.5), .2), .15); m.add(T['rise'], fade(swoosh(1.0, up=False), .2), .2)
prog = [110.0, 87.31, 130.81, 98.0]; mel = [659.25, 783.99, 880.0, 783.99, 1046.5, 880.0, 783.99, 659.25]
groove(m, A, D, prog, mel); m.add(A, warm_pad(D - A, 220.0), .14)
finish(m, 'sk-maze')
