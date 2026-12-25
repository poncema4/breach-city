"""Torch: the things that stand in the dark, the locker door, the wall and the stamps. blender ... -P art/tools/blue_torch.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

TEAL = lambda: mat('teal2', '#3f8d8a', 0.38, 0.1, 0.25, 0.1, coat=0.35)
OCHRE = lambda: mat('ochre', '#cf9a3f', 0.42, 0.1, 0.25, 0.1, coat=0.3)
INK = lambda: mat('inkline', '#3b3226', 0.9)
SCREEN = lambda: mat('screen', '#3c93a8', 0.12, 0, 0.3, 0, 0.6, glow=0.7, coat=1)


def swing(deg):
    """Turns everything a little to the side, so that it shows its depth."""
    bpy.context.view_layer.update(); c = Matrix.Translation((2.8, 0, 0)); R = c @ Matrix.Rotation(math.radians(deg), 4, 'Z') @ c.inverted()
    for o in bpy.data.objects:
        if o.type not in ('CAMERA', 'LIGHT'): o.matrix_world = R @ o.matrix_world


def pump():
    box(8, 42, 46, 47, -9, 9, DARK(), 0.12); lathe(19, 42, 0, [(9, 0), (9, 3), (8, 4), (8, 17), (9.4, 18), (9.4, 21), (6, 24), (0, 25)], TEAL()); lathe(19, 30, -7.6, [(0, 3), (5, 3), (6, 2), (6, 0)], GOLD(), up=False); rod((19, 30, -10.8), (21.6, 27, -10.8), 0.5, RED(), 8)
    tube([(27, 34, 0), (36, 34, 0), (40, 33, 0), (42, 30, 0), (42, 16, 0)], 3, COPPER()); [rod((42, y, 0), (42, y + 3, 0), 4.8, GOLD(), bevel=0.06) for y in (14, 25)]; rod((30, 34, 0), (33, 34, 0), 4.8, GOLD(), bevel=0.06); rod((19, 17, 0), (19, 13, 0), 1.6, STEEL()); ring(19, 12.6, 0, 5, 1.1, RED(), False)


def clock():
    lathe(28, 26, 0, [(0, 3), (15, 3), (16, 6), (18.6, 6), (19.6, 3), (19.6, -5), (17, -7), (0, -7)], TEAL(), up=False); rod((28, 26, -4), (28, 26, -3), 15.4, CREAM()); [rod((28 + 13 * math.cos(a), 26 + 13 * math.sin(a), -4.6), (28 + 13 * math.cos(a), 26 + 13 * math.sin(a), -3.6), 0.9, INK(), 12) for a in [i / 12 * math.tau for i in range(12)]]
    rod((28, 26, -5.2), (28, 16, -5.2), 0.9, INK(), 8); rod((28, 26, -5.2), (35, 30, -5.2), 0.9, RED(), 8); ball(28, 26, -5.2, 1.6, GOLD()); [rod((28 + s * 9, 42, 0), (28 + s * 14, 47.4, 0), 1.6, GOLD()) for s in (-1, 1)]; [ball(28 + s * 11, 6.4, 0, 5, GOLD(), (1, 1, 0.8)) for s in (-1, 1)]; rod((28, 7, 0), (28, 2.4, 0), 0.9, STEEL()); ball(28, 2.6, 0, 1.8, STEEL())


def lamp():
    lathe(28, 47, 0, [(0, 0), (10.6, 0), (10.6, 1.6), (6, 3.4), (2, 4.4), (1.6, 7), (2.8, 9), (1.6, 11), (1.6, 20)], GOLD()); lathe(28, 28, 0, [(15, 0), (8.4, 20)], mat('shade', '#ffc27a', 0.8, 0, 0.15, 0.1, 2, glow=1.3)); ring(28, 28, 0, 15, 0.7, GOLD(), False); ring(28, 8, 0, 8.4, 0.7, GOLD(), False); ball(28, 6, 0, 1.6, GOLD()); tube([(38, 46, 0), (44, 46.4, 2), (50, 46.6, 7)], 0.6, RUBBER())


def crate():
    box(9, 14, 47, 46, -13, 13, WALNUT(), 0.05); w = mat('slat', '#b0834f', 0.7, 0, 0.45, 0.35, 1.4, stretch=(0.25, 2.5, 2.5))
    for y in (13, 21.4, 29.8, 38.2): box(7, y, 49, y + 7.4, -14.4, -12.6, w, 0.07); box(47, y, 49, y + 7.4, -14, 14, w, 0.07)
    for x in (7, 43): box(x, 12.4, x + 6, 47, -16, -14.2, w, 0.07); [rod((x + 3, y, -16.6), (x + 3, y, -15.8), 0.8, STEEL(), 12) for y in (17, 25, 33.5, 42)]
    [box(8, 11.4, 48, 13, d, d + 8.4, w, 0.07) for d in (-14, -4.6, 4.8)]


def gear():
    m = OCHRE(); n = 9; pts = []
    for i in range(n):
        for q, r in ((-0.30, 16), (-0.2, 21), (0.2, 21), (0.30, 16)): a = (i + q) / n * math.tau; pts.append((28 + r * math.cos(a), 26 + r * math.sin(a)))
    plate(pts, -5, 5, m, 0.12, holes=[circle(28, 26, 6)]); ring(28, 26, -5, 7.6, 1.5, STEEL()); [rod((28 + 11.6 * math.cos(a), 26 + 11.6 * math.sin(a), -5.8), (28 + 11.6 * math.cos(a), 26 + 11.6 * math.sin(a), -4), 1.7, DARK(), 16) for a in [i / 5 * math.tau for i in range(5)]]; rod((28, 26, 1), (28, 26, 9), 6, DARK())


def barrel():
    lathe(28, 47, 0, [(0, 0), (12.6, 0), (15, 8), (16.4, 20), (15, 32), (12.6, 40), (11.4, 40), (11.2, 38.6), (0, 38.6)], mat('stave', '#8b5a31', 0.6, 0, 0.55, 0.3, 1.4, stretch=(3, 3, 0.25)))
    for y, r in ((43, 13.8), (35, 16), (19, 16), (11, 13.8)): lathe(28, y, 0, [(r + 0.3, -1.6), (r + 0.7, 0), (r + 0.3, 1.6)], STEEL())
    rod((28, 27, -17.4), (28, 27, -15), 2.2, GOLD())


def horn():
    o = [(3, 0), (3.6, 10), (5, 20), (9, 28), (16, 34), (17, 34.6), (16, 35)]; lathe(14, 24, 0, o, GOLD()).rotation_euler = (0, math.radians(84), 0); ball(13, 24, 0, 3.6, DARK()); slab(8, 30, 18, 46, -3, 3, RED(), 3, 0.2); box(9, 22, 17, 32, -3, 3, RED(), 0.12); lathe(47, 20.6, 0, [(0, -3), (13, 0.4)], mat('throat', '#2a1c0c', 0.7)).rotation_euler = (0, math.radians(84), 0)


def valve():
    m = COPPER(); rod((3, 35, 0), (53, 35, 0), 6.4, m); [rod((x, 35, 0), (x + 4, 35, 0), 9.6, STEEL(), bevel=0.08) for x in (6, 12, 40, 46)]; ball(28, 35, 0, 10, m); rod((28, 27, 0), (28, 17, 0), 3.4, STEEL()); rod((28, 24, 0), (28, 21, 0), 6, STEEL(), 6, 0.06)
    ring(28, 14, 0, 11.4, 1.9, RED(), False).rotation_euler = (math.radians(24), 0, 0); [rod((28 - 11 * math.cos(a), 14 - 4.4 * math.sin(a), 10 * math.sin(a)), (28 + 11 * math.cos(a), 14 + 4.4 * math.sin(a), -10 * math.sin(a)), 1.2, RED(), 12) for a in (0.4, 1.45, 2.5)]; ball(28, 14, 0, 2.6, GOLD())


def handset():
    slab(17, 4, 39, 47, -3.4, 3.4, DARK(), 4, 0.22); slab(18.8, 8.4, 37.2, 40, -3.9, -3, SCREEN(), 1.2, 0.02); [slab(20.6 + (i % 3) * 5.2, 12 + (i // 3) * 6, 24.4 + (i % 3) * 5.2, 15.8 + (i // 3) * 6, -4.3, -3.6, m, 1, 0.03) for i, m in enumerate((RED(), OCHRE(), GREEN(), CREAM(), TEAL(), RED()))]; rod((28, 43.4, -4), (28, 43.4, -3), 1.8, STEEL()); box(25, 6, 31, 6.8, -3.9, -3, STEEL(), 0.02)


def shield():
    pts = [(28, 3), (35, 6.6), (45, 8), (44.6, 20), (41, 32), (35, 40), (28, 45), (21, 40), (15, 32), (11.4, 20), (11, 8), (21, 6.6)]; s = lambda k: [(28 + (x - 28) * k, 23 + (y - 23) * k) for x, y in pts]
    plate(pts, -3, 3, STEEL(), 0.18); plate(s(0.84), -4, -2, TEAL(), 0.14); tube([(19.6, 23, -5), (26, 30, -5), (37, 16, -5)], 1.7, GOLD(), False)


def printer():
    slab(6, 19, 50, 39, -13, 13, mat('beige', '#cdc7b6', 0.5, 0, 0.18, 0.08, coat=0.15), 3, 0.3); box(13, 4, 43, 22, 3, 4, PAPER(), 0.02); box(11, 17, 45, 19.6, -8, 6, DARK(), 0.05); box(12, 32, 44, 36, -14, -12, DARK(), 0.05); o = box(14, 34, 42, 35, -25, -12, PAPER(), 0.02); [box(17, y, x, y + 1.2, 2.6, 3.4, INK(), 0) for y, x in ((8, 38), (11, 34), (14, 39))]
    [rod((44.6, y, -14), (44.6, y, -12.6), 1.2, m) for y, m in ((23.6, mat('go', '#58e08a', 0.3, glow=1.4)), (27.6, RED()))]; [box(x, 39, x + 5, 42, -10, 10, RUBBER(), 0.06) for x in (9, 42)]


def paper():
    for i, (a, d) in enumerate(((-6, 3), (4, 1), (0, -1))): o = box(13, 4, 43, 46, d, d + 0.5, PAPER(), 0.02); o.matrix_world = Matrix.Translation((2.8, 0, -2.5)) @ Matrix.Rotation(math.radians(a), 4, 'Y') @ Matrix.Translation((-2.8, 0, 2.5))
    box(17, 9, 30, 11.6, -1.3, -0.9, RED(), 0); [box(17, y, x, y + 1.3, -1.3, -0.9, INK(), 0) for y, x in ((16, 39), (20, 37), (24, 39), (28, 34), (34, 39), (38, 31))]; rod((35, 3, -2.4), (35, 9, -2.4), 0.8, STEEL()); rod((37.6, 3, -2.4), (37.6, 9, -2.4), 0.8, STEEL())


def key():
    ring(15, 25, 0, 8.4, 2.7, GOLD()); rod((23, 25, 0), (50, 25, 0), 2.3, GOLD(), bevel=0.05); [rod((x, 25, 0), (x + 2, 25, 0), 3.4, GOLD(), bevel=0.04) for x in (24, 28)]; box(41, 25, 44, 35, -1.4, 1.4, GOLD(), 0.06); box(46, 25, 49, 32.4, -1.4, 1.4, GOLD(), 0.06); tube([(p[0], p[1], 1) for p in arc(9, 33, 5, -60, 250, n=16)], 0.7, STEEL()); slab(3, 37, 14, 46, 0, 1.4, RED(), 1.6, 0.06)


def letter():
    m = mat('envelope', '#e8d5a8', 0.9, 0, 0.12, 0.3, 3); slab(5, 11, 51, 42, -1.6, 1.6, m, 1.4, 0.05); plate([(6, 11.6), (50, 11.6), (28, 29)], -3, -1.5, m, 0.05); [rod((x, 41.4, -1.8), (28 + (x - 28) * 0.24, 26.6, -1.8), 0.35, mat('fold', '#b49a66', 0.9), 8) for x in (6, 50)]; lathe(28, 27, -2.6, [(0, 2), (3.4, 2), (4.6, 1.2), (5.2, 0)], RED(), up=False); ball(28, 27, -4.6, 1.4, RED(), (1, 0.4, 1))


def laptop():
    slab(9, 6, 47, 34, 6, 8, DARK(), 2, 0.1); slab(11, 8, 45, 32, 5.4, 6.4, SCREEN(), 1, 0.02); [box(14, y, x, y + 1.5, 5, 5.6, CREAM(), 0) for y, x in ((12, 30), (16, 38), (20, 27), (24, 35))]; box(7, 34.4, 49, 37, -20, 8, STEEL(), 0.1); [box(10 + c * 3.7, 34, 13 + c * 3.7, 34.6, -11 + r * 4, -8 + r * 4, DARK(), 0.03) for c in range(10) for r in range(4)]; box(22, 34, 34, 34.5, -18.6, -12.4, DARK(), 0.03)


def door():
    box(12, 1, 44, 47, -3, 4, WALNUT(), 0.14); box(15, 4, 41, 47, -4, 0, TEAL(), 0.08); [slab(x, y, x + 10.4, y + z, -5, -3.6, TEAL(), 1, 0.12) for x in (17, 28.6) for y, z in ((21, 21),)]; slab(18, 7, 38, 18, -4.8, -3.8, mat('doorlight', '#ffbe63', 0.3, 0, 0.2, 0, glow=1.0), 1, 0.05); box(27.2, 7, 28.8, 18, -5.4, -4, WALNUT(), 0.03); ball(38, 27.4, -6.4, 1.9, GOLD()); box(9, 46, 47, 49, -8, 4, COPE(), 0.08)


def copies():
    m, k = mat('photo', '#5d9fb0', 0.4, 0, 0.35, 0, 0.8, coat=0.3), mat('photo2', '#d58a48', 0.4, 0, 0.35, 0, 0.8, coat=0.3)
    for x, y, d, q in ((18, 4, 4, k), (9, 14, -3, m)): box(x, y, x + 28, y + 31, d, d + 1, CREAM(), 0.03); box(x + 2.6, y + 2.6, x + 25.4, y + 22, d - 0.4, d + 0.2, q, 0)
    plate([(11.8, 36), (18, 26), (23, 32), (28, 23), (34.4, 36)], -3.9, -3.2, GREEN(), 0.01); rod((29, 21, -4), (29, 21, -3.3), 2.4, CREAM())


THINGS = [pump, clock, lamp, crate, gear, barrel, horn, valve, handset, shield, printer, paper, key, letter, laptop, door, copies]
TURN = {'crate': 28, 'printer': 24, 'laptop': 18, 'door': 14, 'shield': 14, 'handset': 20, 'clock': 16, 'gear': 22, 'letter': 14, 'paper': 12, 'copies': 14, 'pump': 10, 'valve': 12, 'horn': 0, 'key': 10}
for i, f in enumerate(THINGS):
    if want('things') or f.__name__ in args: clear(); light(key=3.2, sky=0.7); f(); swing(TURN.get(f.__name__, 0)); shot(f'torch-{i}', -1, -1, 57, 51, px=4, tilt=12)
if want('wall'):  # what they stand in: a niche of old boards on a shelf
    clear(); light(key=2.4, sky=0.5); r = random.Random(12)
    for i in range(5): box(i * 24 + 0.4, -10, i * 24 + 23.6, 108, 10 + r.uniform(0, 1), 14, mat(f'shed{i % 3}', ('#5a4330', '#66503a', '#4f3b2a')[i % 3], 0.8, 0, 0.5, 0.4, 1.2, stretch=(3, 3, 0.2)), 0.1)
    box(-10, 100, 130, 107, -8, 14, WALNUT(), 0.1); box(-10, 107, 130, 116, -4, 14, DARK(), 0); shot('torch-wall', 0, 0, 120, 110, px=2, tilt=4)
if want('locker'):  # 18 at each edge
    clear(); light(); m = mat('locker', '#5b7a88', 0.42, 0.4, 0.25, 0.1, 1.5, coat=0.2); slab(0.5, 0.5, 119.5, 149.5, -3, 4, m, 5, 0.18); [slab(34, y, 86, y + 4, -3.6, -2, DARK(), 1.8, 0.04) for y in (16, 24, 32)]; [box(34, y + 3, 86, y + 5.4, -6, -2, m, 0.08) for y in (13, 21, 29)]; slab(98, 66, 108, 96, -6, -2.6, STEEL(), 3, 0.14); rod((103, 74, -9), (103, 88, -9), 2.2, GOLD(), bevel=0.1); [rod((3, y, -3.6), (3, y + 14, -3.6), 2, STEEL()) for y in (18, 118)]
    shot('torch-locker', 0, 0, 120, 150, px=2.2, tilt=0)
if want('stamps'):
    for n in ('anchor', 'star'):
        clear(); light('front', 4.4); lathe(20, 20, 0, [(0, 1), (15.4, 1), (16, 2.6), (18.2, 2.6), (19, 1), (19, -1)], mat('token', '#f0dba4', 0.5, 0.25, 0.1, 0.06, coat=0.2), up=False); k = mat('tokenink', '#3a2708', 0.6, 0.1, 0.15)
        if n == 'anchor': rod((20, 13, -2.4), (20, 31, -2.4), 1.5, k); ring(20, 10.6, -2.4, 2.6, 1.1, k); rod((14.4, 16.8, -2.4), (25.6, 16.8, -2.4), 1.3, k); tube([(p[0], p[1], -2.4) for p in arc(20, 20.4, 10.4, 12, 168, n=20)], 1.5, k); [plate([(20 + s * 12.6, 19), (20 + s * 6.6, 22.6), (20 + s * 11.6, 25.6)], -3.4, -1.4, k, 0.03) for s in (-1, 1)]
        else: plate([(20 + (12.6 if i % 2 == 0 else 5.2) * math.sin(i / 10 * math.tau), 20.6 - (12.6 if i % 2 == 0 else 5.2) * math.cos(i / 10 * math.tau)) for i in range(10)], -3.2, -1, k, 0.08)
        shot(f'torch-{n}', 0, 0, 40, 40, px=3, tilt=0)
print('DONE')
