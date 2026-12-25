"""Rewind: the front of a house, jars on a shelf, sheets with seals. blender ... -P art/tools/blue_rewind.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

if want('front'):
    clear(); light(key=2.2, sky=0.5); r = random.Random(9); box(-20, -20, 320, 280, 2, 6, mat('mortar', '#5c534c', 0.95, 0, 0.3, 0.4), 0)
    for j in range(27):
        x = -20 - (j % 2) * 11
        while x < 310: box(x + 0.7, j * 10 + 0.7, x + 21.3, j * 10 + 9.3, -0.6 + r.uniform(0, 0.8), 4, mat(f'brick{r.randrange(5)}', ('#70443a', '#7b4c3f', '#653c35', '#845546', '#5b3833')[r.randrange(5)], 0.9, 0, 0.4, 0.5, 2), 0.05); x += 22
    shot('rewind-front', 0, 0, 300, 260, px=1.7, tilt=0)
if want('window'):
    for n, c, g in (('window', '#ffbe63', 1.5), ('window-red', '#d8331c', 0.55)):
        clear(); light(key=2.6, sky=0.6); fr = mat('sash', '#e6dac0', 0.5, 0, 0.18, 0.08, coat=0.2) if n == 'window' else mat('sashred', '#a52c1b', 0.5, 0, 0.18, 0.08, coat=0.2); slab(5, 3, 51, 47, -3, 2, fr, 1.5, 0.12, holes=[loop(10, 8, 46, 42, 1)]); box(8, 6, 48, 44, 4, 5, mat(f'pane-{n}', c, 0.25, 0, 0.35, 0, 0.7, glow=g), 0)
        box(26.6, 7, 29.4, 43, -1.6, 2, fr, 0.05); box(9, 23.8, 47, 26.2, -1.6, 2, fr, 0.05); box(2, 46.5, 54, 51, -8, 3, COPE(), 0.12); box(3, 0.5, 53, 4, -5, 3, COPE(), 0.1)
        box(25.4, 22.4, 30.6, 27.6, -2.2, 2, fr, 0.08)
        if n == 'window': [box(x, 8, x + 5, 42, 2.6, 3.4, mat('curtain', '#c98a4a', 0.9, 0, 0.3, 0.3, 3), 0.1) for x in (10, 41)]
        shot(f'rewind-{n}', 0, 0, 56, 52, px=3.4, tilt=5)
JARS = [[(0, 0), (14, 0), (15, 1.5), (15, 27), (13, 30), (11.5, 31)], [(0, 0), (10.5, 0), (12, 1)] + [(17 * math.sin(math.radians(a)) + 0.0, 15.5 - 17.4 * math.cos(math.radians(a))) for a in range(46, 134, 6)] + [(11.6, 28.6), (10.6, 31)], [(0, 0), (18, 0), (19, 1.5), (19, 21), (17, 24.5), (15.5, 25.5)], [(0, 0), (14.5, 0), (15.4, 1.5), (9.5, 33), (8, 37), (7.4, 38)]]
if want('jars'):
    for t, c in (('0', '#3f8f8a'), ('1', '#7f9a52'), ('2', '#c08a3e'), ('red', '#c5321c')):
        for i, prof in enumerate(JARS):
            clear(); light(); lathe(28, 48, 0, prof, mat(f'jar-{t}', c, 0.1, 0, 0.3, 0.02, 1.6, glow=0.05, coat=1)); top, R = prof[-1][1], prof[-1][0]; lid = RED() if t == 'red' else mat('lid', '#cfd6d4', 0.35, 0.6, 0.15, 0.06); rod((28, 48 - top, 0), (28, 48 - top - 6, 0), R + 1.6, lid, 48, 0.08); rod((28, 48 - top - 6, 0), (28, 48 - top - 8, 0), R * 0.5, lid, 32, 0.06); ring(28, 48 - top - 0.6, 0, R + 1.2, 0.7, lid, False)
            shot(f'rewind-jar-{i}-{t}', 6, 0, 50, 52, px=3.2, tilt=7)
    clear(); light(); box(-20, 0, 320, 6, -20, 16, WALNUT(), 0.1); box(-20, 6, 320, 9, -16, 16, mat('underside', '#3a2414', 0.8, 0, 0.3), 0.05); shot('rewind-shelf', 0, -4, 240, 9, px=2, tilt=12)
if want('sheet'):
    for n, c in (('sheet', '#2f8f74'), ('sheet-red', '#cf3a22')):
        clear(); light(key=2.6); box(9, 3, 47, 50, 0, 1, mat('sheetpaper', '#f3ead3', 0.95, 0, 0.08, 0.3, 4), 0.02); [box(14, y, x, y + 1.5, -0.2, 0.4, mat('ink', '#8d8069', 0.95), 0) for y, x in ((9, 42), (14, 36), (19, 39))]
        lathe(28, 34.5, 0, [(12, 0), (12.4, 1.4), (11, 3), (9.6, 3), (9, 2), (0, 2)], mat(f'wax-{n}', c, 0.28, 0, 0.15, 0.12, 1.5, coat=0.5), up=False); [ball(28 + 11.5 * math.cos(a), 34.5 + 11.5 * math.sin(a), -0.6, q, mat(f'wax-{n}', c), (1, 0.6, 1)) for a, q in ((0.3, 2.4), (1.4, 1.7), (2.5, 2.6), (3.9, 2), (5.1, 2.3))]; shot(f'rewind-{n}', 6, 0, 50, 52, px=3.4, tilt=0)
print('DONE')
