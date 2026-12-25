"""Breaker board: the offices above, the lamps and the brass beam between, and the heavy levers. blender -b --factory-startup -P art/tools/red_board.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *

NAMES = ['office-1', 'office-4', 'office-7', 'office-2', 'office-9', 'office-5', 'office-3', 'office-10', 'office-6', 'office-8', 'office-4', 'office-2']
TINT = ['#8c5b49', '#a98f72', '#7f8890', '#5e6d7d', '#6d5a5c', '#8a7a5c', '#7d4f42', '#93a09a', '#a98f72', '#5e6d7d', '#8c5b49', '#7f8890']
W, H = 32, 52
if want('city'):
    for lit in (1, 0):
        fresh(); mood(0.9 if lit else 0.4, 2.2 if lit else 0.5)
        for i, n in enumerate(NAMES):
            o = model(n, 0, 0, 0, 1, 0, {'Wall_main': TINT[i]}, lit=bool(lit)); bpy.context.view_layer.update(); P = [q.matrix_world @ Vector(c) for q in o for c in q.bound_box]; x0, x1, z1 = min(p.x for p in P), max(p.x for p in P), max(p.z for p in P)
            s = min((W - 1.5) / 10 / (x1 - x0), (H - 2 - (i * 5 % 4) * 4) / 10 / z1); print(n, round(x1 - x0, 2), round(z1, 2))
            for q in o: q.matrix_world = Matrix.Translation(((i + 0.5) * W / 10 - (x0 + x1) / 2 * s, 0, 0)) @ Matrix.Scale(s, 4) @ q.matrix_world
        shot('board-city' if lit else 'board-dark', 0, -H, W * 12, 0, px=2.3, tilt=6)
if want('slot'):
    fresh()
    plate(rounded(0.6, 0.6, 31.4, 119.4, 14), -2, 2, SLATE(), 0.08, [rounded(6, 6, 26, 114, 9.8)]); plate(rounded(4.4, 4.4, 27.6, 115.6, 11.4), -3, 0, BRASS(), 0.05, [rounded(6.6, 6.6, 25.4, 113.4, 9.3)])
    box(3, 3, 29, 117, 9, 11, RUBBER(), 0); shot('board-slot', 0, 0, 32, 120, px=4, tilt=0)
if want('lever'):
    for k, m in (('', RED()), ('-off', mat('dead', '#5d6d76', 0.5, 0.1, 0.3, 0.15))):
        fresh(); catcher(1.5); box(-6, -4, 6, 15, -6, 4, STEEL(), 0.12); rod((-31, 0, -9), (31, 0, -9), 9.4, m, 48, 0.22)
        for x in (-32, -24, 24, 32): rod((x - 1.4, 0, -9), (x + 1.4, 0, -9), 10.2, BRASS(), 48, 0.05)
        for x in range(-18, 19, 6): rod((x - 0.7, 0, -9), (x + 0.7, 0, -9), 9.9, m, 48, 0.05)
        shot('board-lever' + k, -36, -13, 36, 22, px=3.4, tilt=14)
if want('lamps'):
    for k, on in (('on', True), ('off', False)):
        fresh(); lamp(0, 0, 0, 9, on); shot(f'board-lamp-{k}', -10.5, -10.5, 10.5, 10.5, px=4.5, tilt=4)
        fresh(); box(-10, -10, 10, 10, -3, 3, SLATE(), 0.2); [screw(x, y, -3, 1.4) for x in (-7.6, 7.6) for y in (-7.6, 7.6)]; lamp(0, 0, -4, 7, on); shot(f'board-trunk-{k}', -10.5, -10.5, 10.5, 10.5, px=4.5, tilt=4)
        fresh(); ring(0, 0, 0, 9, 1.6, BRASS()).scale = (1, 0.66, 1); rod((0, 0, -0.5), (0, 0, 2), 9, DARK()).scale = (1, 0.66, 1); lens = ball(0, 0, 0, 5.2, mat(f'iris{on}', '#ffcf7a' if on else '#39444b', 0.15, glow=0.9 if on else 0, bump=0, coat=1), (1, 0.5, 1)); ball(0, 0, -2, 2.3, mat('pupil', '#0b0d10', 0.1, bump=0, coat=1), (1, 0.5, 1)); shot(f'board-eye-{k}', -11, -8, 11, 8, px=4.5, tilt=0)
if want('beam'):
    fresh(); plate([(-200, -3), (-20, -9), (20, -9), (200, -3), (200, 3), (20, 8), (-20, 8), (-200, 3)], -4, 4, BRASS(), 0.12); plate([(-180, -1), (-26, -4.5), (-26, 4), (-180, 1)], -4.6, -3.5, mat('brassdark', '#7a5a26', 0.45, 0.9), 0.05); plate([(180, -1), (180, 1), (26, 4), (26, -4.5)], -4.6, -3.5, mat('brassdark', '#7a5a26'), 0.05)
    [ball(x, 0, 0, 6.4, BRASS()) for x in (-200, 200)]; rod((0, 0, -7), (0, 0, -3), 6, STEEL(), bevel=0.1); screw(0, 0, -7, 3); shot('board-beam', -208, -12, 208, 12, px=2.6, tilt=4)
    fresh(); plate([(-3, 0), (3, 0), (13, 34), (-13, 34)], -2, 6, SLATE(), 0.12); box(-17, 33, 17, 38, -8, 10, BRASS(), 0.12); rod((0, 3, -4), (0, 3, 8), 4, BRASS(), bevel=0.08); shot('board-foot', -18, -3, 18, 39, px=4, tilt=6)
    fresh(); ball(0, 0, 0, 5.6, BRASS()); ring(0, 0, 0, 5.5, 0.5, mat('brassdark', '#7a5a26', 0.45, 0.9)); shot('board-weight', -6.5, -6.5, 6.5, 6.5, px=5, tilt=0)
if want('wall'):
    fresh(); mood(0.5, 1.4); box(-40, -40, 460, 120, 4, 8, mat('cellar', '#33424a', 0.92, 0, 0.5, 0.5, 0.8), 0)
    r = random.Random(4)
    for k in range(8):
        y = -8 + k * 14
        for i in range(-1, 12): x = i * 38 - (k % 2) * 19; box(x + 0.5, y + 0.5, x + 37.5, y + 13.5, 1 + r.uniform(0, 0.8), 6, mat(f'cel{r.randrange(3)}', ('#2f3d45', '#35454d', '#2b3840')[r.randrange(3)], 0.92, 0, 0.45, 0.6), 0.1)
    shot('board-wall', 0, 0, 380, 60, px=1.9, tilt=0); level('board-wall', '#1c2c35', 1.0)
print('DONE')
