"""Letterbox: what lies on the reader's desk, a letter for the piles, and the three wax seals. blender -b --factory-startup -P art/tools/red_desk.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *

PAPER = lambda: mat('letter', '#f3efd6', 0.85, 0, 0.1, 0.15); INKY = lambda: mat('inky', '#5d5140', 0.8); STICKY = lambda: mat('sticky', '#eec75c', 0.8, 0, 0.1, 0.1)


def on_desk(name, box_, px=3.4, tilt=34): catcher(y=0); shot(name, *box_, px=px, tilt=tilt)


def flat(x, y, w, h, z, a, m, lines=0, thick=0.5):
    """A sheet lying on the desk: x to the right, y to the back, turned by a degrees."""
    M_ = Matrix.Translation((x / 10, y / 10, z / 10)) @ Matrix.Rotation(math.radians(a), 4, 'Z'); out = []
    def slab(x0, y0, x1, y1, z0, z1, mm, bev):
        o = box(x0, -z1, x1, -z0, y0, y1, mm, bev); o.matrix_world = M_ @ o.matrix_world; out.append(o)
    slab(-w / 2, -h / 2, w / 2, h / 2, 0, thick, m, 0.02)
    for i in range(lines): slab(-w * 0.38, h * 0.30 - i * h * 0.15, w * (0.36 if i % 3 else 0.18), h * 0.30 - i * h * 0.15 + h * 0.035, thick, thick + 0.05, INKY(), 0)
    return out


def pin(x, y, z, m, r=2.4):
    rod((x, -z, y), (x, -z - 1.2, y), r * 0.95, m, 28, 0.03); rod((x, -z - 1.2, y), (x, -z - 4, y), r * 0.5, m, 24); ball(x, -z - 5, y, r * 0.86, m)


if want('tray'):
    fresh(); w = mat('traywood', '#7d5230', 0.45, 0, 0.5, 0.35, 1.5, coat=0.35, stretch=(0.2, 3, 3))
    for z in (0, 17):
        box(-27, -z - 2, 27, -z, -20, 20, w, 0.08); box(-28, -z - 9, -25.5, -z, -20, 20, w, 0.08); box(25.5, -z - 9, 28, -z, -20, 20, w, 0.08); box(-27, -z - 9, 27, -z, 18, 20.5, w, 0.08)
    for x in (-26, 26): rod((x, -30, 18), (x, 0, 18), 1.2, BRASS()); rod((x, -20, -17), (x, 0, -17), 1.2, BRASS())
    r = random.Random(4)
    for i in range(5): flat(r.uniform(-2, 2), -2 + r.uniform(-1, 1), 44, 31, 2 + i * 0.9, r.uniform(-4, 4), PAPER(), 0, 0.7)
    for i in range(6): flat(r.uniform(-2, 2), -3 + r.uniform(-1, 1), 43, 31, 19 + i * 0.9, r.uniform(-5, 5), PAPER(), 5 if i == 5 else 0, 0.7)
    flat(3, -5, 34, 21, 24.8, -9, mat('envelope', '#d9b98a', 0.8, 0, 0.15, 0.2), 0, 0.8); flat(14, -1, 5.5, 6.5, 25.7, -9, RED(), 0, 0.1); on_desk('letterbox-tray', (-34, -46, 34, 16))
if want('notes'):
    fresh(); leather = mat('noteleather', '#8d3c2d', 0.5, 0, 0.35, 0.4, 3, coat=0.2); flat(1, 0, 40, 52, 0, 12, leather, 0, 1.2); flat(1.4, 0, 37.5, 49.5, 1.2, 12, PAPER(), 0, 3.6); flat(1, 0, 40, 52, 4.8, 12, leather, 0, 1.1)
    M_ = Matrix.Rotation(math.radians(12), 4, 'Z')
    for o in flat(1, 4, 22, 13, 5.9, 12, CREAM(), 2, 0.15): pass
    for o in flat(17, -3, 2.4, 52.6, 5.9, 12, mat('elastic', '#1f2d35', 0.8), 0, 0.4): pass
    for i in range(9): y = -22 + i * 5.5; c, s = math.cos(math.radians(12)), math.sin(math.radians(12)); x0 = -19.4; tube([((x0 + 2) * c - y * s + 1, -6.2, (x0 + 2) * s + y * c), ((x0 - 1.4) * c - y * s + 1, -5, (x0 - 1.4) * s + y * c), ((x0 - 1.4) * c - y * s + 1, -1, (x0 - 1.4) * s + y * c)], 0.55, BRASS())
    rod((24, -1.6, -20), (31, -1.6, 14), 1.6, SLATE(), 28); rod((24, -1.6, -20), (23, -1.2, -25), 1.4, BRASS(), 28, r2=0.2); rod((31, -1.6, 14), (31.6, -1.6, 17), 1.7, BRASS(), 28); on_desk('letterbox-notes', (-34, -39, 38, 27), tilt=50)
if want('asks'):
    fresh(); box(-30, -46, 30, 0, 0, 3, mat('corky', '#a97c4b', 0.95, 0, 0.5, 0.8, 4), 0.05)
    [box(*q, -1.8, 4, WOOD(), 0.08) for q in ((-33, -49, 33, -46), (-33, 0, 33, 3), (-33, -46, -30, 0), (30, -46, 33, 0))]
    for x, y, w, h, a, m, k in ((-15, -32, 21, 19, 5, STICKY(), RED()), (13, -33, 22, 17, -5, PAPER(), GREEN()), (-11, -12, 23, 16, -4, PAPER(), BRASS()), (16, -12, 18, 18, 7, STICKY(), RED())):
        o = box(-w / 2, -h / 2, w / 2, h / 2, -1.1, -0.7, m, 0.02); T = Matrix.Translation((X(x), 0, Zz(y))) @ Matrix.Rotation(math.radians(a), 4, 'Y'); o.matrix_world = T
        for i in range(3): q = box(-w * 0.36, -h * 0.12 + i * h * 0.17, w * (0.34 if i < 2 else 0.05), -h * 0.12 + i * h * 0.17 + 0.9, -1.2, -1.1, INKY(), 0); q.matrix_world = T
        rod((x, y - h * 0.36, -1), (x, y - h * 0.36, -4), 0.9, k); ball(x, y - h * 0.36, -4.4, 2.1, k)
    catcher(4.2); shot('letterbox-asks', -35, -51, 35, 6, px=3.4, tilt=6)
if want('day'):
    fresh(); box(-27, -40, 27, 0, 0, 3, mat('plannerback', '#2f6d6a', 0.5, 0, 0.3, 0.2, coat=0.2), 0.12); box(-25, -38, 25, -2, -1.6, 0, PAPER(), 0.04); box(-25, -38, 25, -30, -1.9, -1, RED(), 0.03); [ring(x, -40, -0.6, 2.6, 0.55, STEEL()).__setattr__('rotation_euler', (0, math.radians(90), 0)) for x in range(-20, 21, 8)]
    for i in range(5):
        for j in range(4): x, y = -24 + i * 9.7, -28.6 + j * 6.5; box(x, y, x + 8.6, y + 5.6, -1.8, -1.5, mat('cell', '#e2d3b2', 0.85, 0, 0.08), 0.02); (i * 3 + j) % 4 == 1 and box(x + 1, y + 1.2, x + 7.4, y + 4.4, -2, -1.7, (GREEN(), RED(), BRASS())[(i + j) % 3], 0.02)
    plate(disc(9.8, -19, 5.6, 32), -2.3, -1.8, RED(), 0.02, [disc(9.8, -19, 4.7, 32)]); plate([(-27, 0), (27, 0), (27, 2), (-27, 2)], -9, 3, WOOD(), 0.1); catcher(y=2); shot('letterbox-day', -33, -46, 33, 8, px=3.4, tilt=14)
if want('letter'):
    fresh(); env = mat('airmail', '#fbf3da', 0.8, 0, 0.06, 0.1); box(-15, -3.4, 15, -0.5, -10, 10, env, 0.09); box(-14.6, -0.8, 14.6, 0, -9.6, 10, mat('under', '#5b4526', 0.9), 0)
    for i in range(10): x = -13.6 + i * 3; plate([(x, -2.9), (x + 1.5, -2.9), (x + 0.7, -1.0), (x - 0.8, -1.0)], -10.4, -9.8, RED() if i % 2 else mat('mailblue', '#2f5f86', 0.5), 0.01)
    shot('letterbox-letter', -16, -5.4, 16, 0.6, px=4, tilt=14)
if want('seals'):
    wax = mat('wax', '#a02a17', 0.32, 0, 0.18, 0.10, 1.2, coat=0.45)
    paths = dict(wave=[[(-11 + i, -3.6 + 2.6 * math.sin(i / 11 * 2 * math.pi)) for i in range(23)], [(-11 + i, 4 + 2.6 * math.sin(i / 11 * 2 * math.pi)) for i in range(23)]], ring=[[(p[0], p[1]) for p in arc(0, 0, 9.4, 0, 360, 0, 48)], [(0, -4.2), (0, 4.2)], [(-4.2, 0), (4.2, 0)]], star=[[(math.cos(math.radians(-90 + k * 36)) * (10.4 if k % 2 == 0 else 4.7), math.sin(math.radians(-90 + k * 36)) * (10.4 if k % 2 == 0 else 4.7)) for k in range(11)]])
    for name, lines in paths.items():
        fresh(); catcher(2); r = random.Random(len(name) * 7); w = [r.uniform(-1, 1) for _ in range(4)]; edge = [((19 + 0.9 * math.sin(3 * a + w[0] * 3) + 0.7 * math.sin(5 * a + w[1] * 3) + 0.4 * math.sin(9 * a + w[2] * 3)) * math.cos(a), (19 + 0.9 * math.sin(3 * a + w[0] * 3) + 0.7 * math.sin(5 * a + w[1] * 3) + 0.4 * math.sin(9 * a + w[2] * 3)) * math.sin(a)) for a in [k / 90 * 6.283 for k in range(90)]]
        plate(edge, -2.6, 2, wax, 0.18, [disc(0, 0, 14.6, 64)]); rod((0, 0, -1), (0, 0, 2), 15.2, mat('waxdeep', '#8d2212', 0.36, 0, 0.18, 0.1, coat=0.4), 64); ring(0, 0, -2.4, 15, 0.9, wax)
        for l in lines: tube([(x, y, -1.2) for x, y in l], 1.35, mat('waxhigh', '#c04428', 0.3, 0, 0.12, 0.06, coat=0.5), name != 'star')
        shot('seal-' + name, -22, -22, 22, 22, px=3.8, tilt=0)
if want('pin'):
    for k, m in (('red', RED()), ('teal', GREEN())): fresh(); catcher(3); rod((0, 0, 3), (0, 0, -4), 0.9, STEEL()); rod((0, 0, 1.4), (0, 0, 0), 2.6, m, 40, 0.05, r2=2.0); ball(0, 0, -5, 5.4, m); shot('lockbench-pin-' + k, -7, -7, 10, 10, px=4.5, tilt=16)
if want('drum'):
    fresh(); mood(0.9, 2.8); drum = mat('drum', '#e6c079', 0.75, 0.0, 0.16, 0.08, 1.1, stretch=(0.3, 2, 2)); R = 62
    rod((-46, 48, R - 8), (46, 48, R - 8), R, drum, 128)
    for s in (-1, 1):
        rod((s * 46, 48, R - 8), (s * 60, 48, R - 8), R + 3, BRASS(), 128, 0.1)
        for k in range(72): a = k / 72 * 6.283; y, d = 48 + math.sin(a) * (R + 3), R - 8 + math.cos(a) * (R + 3); d < R and rod((s * 47.5, y, d), (s * 55, y, d), 1.05, mat('brassdark', '#7a5a26', 0.45, 0.9), 10)
    shot('lockbench-drum', -50, 0, 50, 96, px=3, tilt=0)
    def turn_away(a):  # the drum turns away above and below, so it gets darker there
        import numpy as np
        t = np.linspace(-1, 1, a.shape[0])[:, None, None]; a[..., :3] *= 1.06 - 0.62 * np.abs(t) ** 2.4; return a
    pixels('lockbench-drum', turn_away)
print('DONE')
