"""Patch kit: glass and copper pipes on a steel wall, brass plates, rivets, the crack and the torch. blender ... -P art/tools/blue_patch.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

PLATE = lambda: mat('hull', '#5d7480', 0.48, 0.4, 0.3, 0.16, 1.3)
if want('tile'):
    clear(); light(); box(0.4, 0.4, 79.6, 79.6, -3, 3, PLATE(), 0.14); [screw(x, y, -3, 2.6, STEEL(), x * 3 + y) for x in (8, 72) for y in (8, 72)]; shot('patch-tile', 0, 0, 80, 80, px=2.6, tilt=0)
if want('pipes'):  # they are turned by the player, so the light comes from the front
    for state, c, g in (('dry', '#1b2a31', 0), ('wet', '#2fa8e0', 0.5)):
        body = mat(f'inside-{state}', c, 0.1, 0, 0.12, 0.02, 1.5, glow=g, coat=1); cop = COPPER()
        clear(); light('front', 3.4); rod((40, 0, 0), (40, 80, 0), 13, body, 48); [rod((40, y, 0), (40, y + z, 0), q, cop, 48, 0.1) for y, z, q in ((-1, 5, 18.5), (4, 7, 15), (36, 8, 15), (69, 7, 15), (76, 5, 18.5))]; [rod((x, 6, -8), (x, 74, -8), 1.5, cop, 16) for x in (28.5, 51.5)]
        if state == 'wet': [ball(40 + q, y, -12.5, z, mat('bubble', '#d9f4ff', 0.1, glow=0.7), (1, 0.4, 1)) for q, y, z in ((-3, 18, 1.8), (4, 25, 1.3), (0, 31, 1.0), (3, 52, 1.7), (-4, 59, 1.2), (1, 64, 1.0))]
        shot(f'patch-pipe-{state}', 0, 0, 80, 80, px=2.6, tilt=0)
        clear(); light('front', 3.4); a = lambda t, R=40: (80 + R * math.cos(math.radians(t)), R * math.sin(math.radians(t))); tube([(*a(180 - t), 0) for t in range(0, 91, 3)], 13, body)
        for t0, t1, q in ((-2, 7, 18.5), (7, 17, 15), (40, 50, 15), (73, 83, 15), (83, 92, 18.5)): tube([(*a(180 - t), 0) for t in (t0, (t0 + t1) / 2, t1)], q, cop)
        [tube([(*a(180 - t, R), -8) for t in range(8, 84, 4)], 1.5, cop) for R in (28.5, 51.5)]
        if state == 'wet': [ball(*a(180 - t, R), -12.5, z, mat('bubble', '#d9f4ff', 0.1, glow=0.7), (1, 0.4, 1)) for t, R, z in ((22, 37, 1.8), (28, 43, 1.3), (34, 40, 1.0), (56, 43, 1.7), (62, 37, 1.2), (68, 41, 1.0))]
        shot(f'patch-bend-{state}', 0, 0, 80, 80, px=2.6, tilt=0)
if want('arrow'):
    clear(); light(); pts = [(4, 23), (34, 23), (34, 8), (60, 32), (34, 56), (34, 41), (4, 41)]; plate(pts, -6, 2, STEEL(), 0.18); plate([(8, 27), (38, 27), (38, 18), (53, 32), (38, 46), (38, 37), (8, 37)], -8, -5, mat('arrowblue', '#38b2ea', 0.3, 0, 0.1, 0.03, glow=0.6, coat=0.5), 0.1); shot('patch-arrow', 0, 0, 64, 64, px=2, tilt=0)
if want('wall'):
    clear(); light(); r = random.Random(5)
    for y0, y1, cut in ((-100, -74, -30), (-74, 74, None), (74, 100, 36)):
        for a, b in (((-100, cut), (cut, 100)) if cut is not None else ((-100, 100),)): box(a + 0.5, y0 + 0.5, b - 0.5, y1 - 0.5, -2 + r.uniform(0, 0.8), 4, PLATE(), 0.16)
    [ball(x, y, -1.4, 2.3, STEEL(), (1, 0.6, 1)) for y in (-81, -67, 67, 81) for x in range(-90, 91, 15)]; shot('patch-wall', -100, -100, 100, 100, px=3, tilt=0)
    clear(); light(key=1.6, sky=0.4); box(-70, -70, 70, 70, 40, 44, mat('back', '#0f2028', 0.7, 0, 0.4, 0.3), 0); [rod((x, -70, 26), (x, 70, 26), 6, m, bevel=0) for x, m in ((-38, COPPER()), (-22, DARK()), (30, DARK()))]; [rod((-70, y, 16), (70, y, 16), 5, DARK()) for y in (-30, 24)]; shot('patch-dark', -60, -60, 60, 60, px=2, tilt=0)
if want('cell'):
    clear(); light('front', 3.4); g = mat('sheetbrass', '#c07c1e', 0.42, 0.5, 0.2, 0.1, 1.5); box(0.3, 0.3, 39.7, 39.7, -3, 1, g, 0.2); slab(6, 6, 34, 34, -4.2, -2.6, g, 4, 0.14); shot('patch-cell', 0, 0, 40, 40, px=4, tilt=0)
if want('rivet'):
    clear(); light(); lathe(20, 20, 0, [(8, 0), (8, 8), (13, 9), (13.4, 12), (11, 16), (6, 18.6), (0, 19.4)], mat('newrivet', '#e9dcc0', 0.3, 0.55, 0.1, 0.04), up=False); ring(20, 20, 0, 14.4, 1.6, DARK()); shot('patch-rivet', 2, 2, 38, 38, px=3.4, tilt=0)
    clear(); light(); lathe(20, 20, 0, [(12.6, 0), (12, 3), (8.6, 5.4), (4, 6.6), (0, 6.8)], GOLD(), up=False); ring(20, 20, 0.6, 13.2, 1.1, DARK()); shot('patch-driven', 2, 2, 38, 38, px=3.4, tilt=0)
if want('spray'):
    clear(); light(key=3, sky=1.2); w = mat('jet', '#5fbde4', 0.06, 0, 0.25, 0.02, 3, glow=0.22, coat=1); r = random.Random(3)
    for k in range(20):
        x0, vx, vy = r.uniform(-24, 24), r.uniform(-62, 62), r.uniform(56, 84); pts = [(x0 + vx * t, -30 - vy * t + 62 * t * t * (0.35 + abs(vx) / 60), -8 - 12 * t) for t in [i / 16 for i in range(17)]]; o = tube(pts, 1.7, w)
        for i, q in enumerate(o.data.splines[0].points): q.radius = max(0.1, 1.25 - i / 14)
        for i in range(9): t = r.uniform(0.45, 1.25); ball(x0 + vx * t + r.uniform(-4, 4), -30 - vy * t + 62 * t * t * (0.35 + abs(vx) / 60) + r.uniform(-4, 4), -10, r.uniform(0.8, 2.5), w)
    shot('patch-spray', -60, -96, 60, -14, px=2.6, tilt=0)
if want('hull'):
    clear(); light()
    for x in (-10, 130, 270): box(x + 0.6, -10, x + 139.4, 290, -2, 4, PLATE(), 0.16); [ball(x + q, y, -1.6, 2.4, STEEL(), (1, 0.6, 1)) for q in (8, 132) for y in range(12, 280, 22)]
    shot('patch-hull', 0, 0, 400, 270, px=2, tilt=0)
if want('torch'):
    clear(); light(); tip = GOLD(); tube([(30, 30, -14), (40, 41, -16), (52, 52, -20), (70, 66, -26), (96, 84, -30)], 3.4, STEEL()); rod((23, 23, -10), (33, 33, -14), 2.6, tip, r2=4.6); rod((60, 58, -23), (92, 81, -29), 6.6, RUBBER(), bevel=0.2); rod((84, 74, -31), (84, 66, -40), 1.6, GOLD()); ball(84, 65, -41, 3.4, RED())
    shot('patch-torch', 16, 16, 100, 90, px=2.6, tilt=0)
print('DONE')
