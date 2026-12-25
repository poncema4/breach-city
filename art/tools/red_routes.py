"""Route table and forger's pen: the city plan as a relief, the places on it, the door, the lantern, the walker, the pen. blender -b --factory-startup -P art/tools/red_routes.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *

if want('town'):
    fresh(); mood(0.7, 2.6); r = random.Random(21); box(-20, -20, 340, 170, 4, 8, mat('plan', '#16323d', 0.7, 0, 0.3, 0.2, 1), 0); tones = [mat(f'block{i}', c, 0.6, 0, 0.3, 0.15) for i, c in enumerate(('#1d3f4c', '#21454f', '#1a3a47', '#264b56'))]; roof = mat('roof', '#2d5560', 0.5, 0.1, 0.25); win = mat('win', '#ffbf6a', 0.4, glow=0.9); tree = mat('planleaf', '#23504a', 0.9, 0, 0.3, 0.5)
    y = -6
    while y < 150:
        h, x = r.uniform(15, 21), -6 - r.uniform(0, 10)
        while x < 320:
            w = r.uniform(16, 32)
            if r.random() < 0.10: [ball(x + r.uniform(2, w - 2), y + r.uniform(2, h - 2), 3, r.uniform(1.6, 2.8), tree) for _ in range(9)]
            else:
                n = r.choice((1, 2, 2, 3)); q = x
                for k in range(n):
                    ww = w / n; d = r.uniform(-3.4, 2); m = r.choice(tones); box(q + 0.5, y + 0.5, q + ww - 0.5, y + h - 0.5, d, 5, m, 0.05); r.random() < 0.55 and ww > 7 and box(q + ww * 0.25, y + h * 0.3, q + ww * 0.6, y + h * 0.62, d - 1.2, d + 0.5, roof, 0.05); r.random() < 0.22 and box(q + ww * 0.68, y + h * 0.72, q + ww * 0.68 + 1.2, y + h * 0.72 + 1.2, d - 0.15, d, win, 0); q += ww
            x += w + r.choice((2.4, 2.4, 4.5))
        y += h + r.choice((2.6, 2.6, 5))
    shot('routes-town', 0, 0, 300, 130, px=2.4, tilt=0); level('routes-town', '#15333f', 0.8)
if want('spots'):
    for k, top, glow in (('spot', '#33505c', 0), ('near', '#f3e6c6', 0.5)): fresh(); catcher(1.5); rod((0, 0, -1), (0, 0, 1.5), 9, BRASS(), 48, 0.12); rod((0, 0, -1.9), (0, 0, -0.5), 6.6, mat('spottop' + k, top, 0.35, 0, 0.12, 0.05, glow=glow, coat=0.5), 48, 0.08); shot('routes-' + k, -12, -12, 13, 13, px=4, tilt=0)
if want('door'):
    fresh(); catcher(5); stone = COPE(); g = mat('doorgreen', '#2f9a74', 0.4, 0, 0.25, 0.12, coat=0.4, glow=0.25); top = lambda R, y=-6: [(p[0], p[1]) for p in arc(0, y, R, 180, 360, 0, 20)]
    plate([(-15, 17)] + top(15) + [(15, 17)], -3, 4, stone, 0.12, [[(-10.6, 17.5)] + top(10.6) + [(10.6, 17.5)]]); plate([(-10.4, 17)] + top(10.4) + [(10.4, 17)], -0.5, 4, g, 0.06)
    for x in (-7.8, 1.2): box(x, 3, x + 6.6, 13.6, -1.1, 0, g, 0.08); box(x, -7, x + 6.6, 0, -1.1, 0, g, 0.08)
    box(-0.4, -16, 0.4, 17, -0.8, 0, DARK(), 0); ball(3, 2, -2, 1.3, BRASS()); box(-17, 16, 17, 19.6, -7, 4, stone, 0.1); rod((0, -17.5, -3), (0, -20, -3), 1.2, DARK()); ball(0, -21, -3, 2.2, LAMP()); shot('routes-door', -19, -25, 20, 21.5, px=4.4, tilt=4)
if want('lantern'):
    fresh(); catcher(6); [ring(0, y, 0, 8.2, 1.3, DARK(), False) for y in (-7, 9)]; rod((0, 9, 0), (0, 12, 0), 9.6, DARK(), 40, 0.12); rod((0, -15, 0), (0, -7, 0), 2.6, DARK(), 40, r2=9.6); rod((0, -17, 0), (0, -14, 0), 3, BRASS(), 32, 0.08); ring(0, -20, 0, 4.4, 0.9, BRASS())
    ball(0, 1, 0, 6.4, mat('flame', '#ffc766', 0.4, glow=1.7), (0.8, 0.8, 1.1)); [rod((math.cos(a) * 8, -7, math.sin(a) * 8), (math.cos(a) * 8, 9, math.sin(a) * 8), 0.7, DARK(), 12) for a in (0.6, 2.54, 3.74, 5.68)]; point(0, 1, -14, 60); shot('routes-lantern', -13, -26, 14, 16, px=4.6, tilt=6)
if want('me'):
    fresh(); catcher(y=16); red = mat('pawn', '#e0482b', 0.3, 0, 0.18, 0.05, coat=0.6); rod((0, 16, 0), (0, 12, 0), 9.6, red, 56, 0.14); rod((0, 12, 0), (0, 10, 0), 7.6, BRASS(), 56, 0.06); rod((0, 10.4, 0), (0, -5, 0), 6.8, red, 56, r2=3.2); rod((0, -4, 0), (0, -6, 0), 5.2, red, 56, 0.08); ball(0, -11.5, 0, 6.4, red)
    shot('routes-me', -14, -20, 16, 20, px=4.6, tilt=28)
if want('pen'):
    fresh(); body = mat('penbody', '#1d3a4a', 0.2, 0.1, 0.12, 0.03, coat=0.9); rod((0, -17, 0), (0, -72, 0), 4.1, body, 56, r2=4.7); rod((0, -72, 0), (0, -76, 0), 4.9, BRASS(), 56, 0.05); rod((0, -76, 0), (0, -108, 0), 4.9, body, 56, r2=4.3); ball(0, -108, 0, 4.3, body); rod((0, -11, 0), (0, -18, 0), 3.1, DARK(), 48, r2=4.0); rod((0, -17.4, 0), (0, -19, 0), 4.4, BRASS(), 48, 0.04); box(3.6, -104, 5.6, -79, -1.4, 1.4, BRASS(), 0.08)
    plate([(0, 0), (1.5, -4), (3, -10), (2.6, -13), (-2.6, -13), (-3, -10), (-1.5, -4)], -1.3, -0.5, BRASS(), 0.03, [disc(0, -8.4, 0.6, 16)]); box(-0.14, -8.4, 0.14, -0.6, -1.5, -1.2, DARK(), 0); shot('pen-pen', -8, -114, 8, 1, px=4, tilt=0)
print('DONE')
