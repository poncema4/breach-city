"""Locksmith: keys, doors with their lock plates, beads, roll-down covers, the grinding wheel and the punch. blender ... -P art/tools/blue_lock.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

if want('door'):  # 20 at each edge
    clear(); light(); r = random.Random(6)
    for i in range(6): box(4 + i * 32, 2, 35.4 + i * 32, 158, -1 + r.uniform(0, 0.5), 5, mat(f'oak{i % 3}', ('#6f4a2b', '#7a5333', '#654326')[i % 3], 0.55, 0, 0.5, 0.3, 1.2, coat=0.15, stretch=(3, 3, 0.2)), 0.12)
    slab(0, 0, 200, 160, -5, 0, mat('ironband', '#3b464c', 0.45, 0.6, 0.3, 0.15), 8, 0.14, holes=[loop(12, 12, 188, 148, 4)]); [screw(x, y, -5, 2.1, STEEL(), x + y) for x in (6, 194) for y in (6, 80, 154)]; [screw(x, y, -5, 2.1, STEEL(), x + y) for x in (68, 132) for y in (6, 154)]
    shot('lock-door', 0, 0, 200, 160, px=2, tilt=0)
if want('plate'):  # lies behind the hole of the lock, 72 by 42
    clear(); light(); slab(0.5, 0.5, 71.5, 41.5, -4, 1, GOLD(), 5, 0.16); [screw(x, y, -4, 1.5, STEEL(), x * 5 + y) for x in (3.4, 68.6) for y in (3.4, 38.6)]; shot('lock-plate', 0, 0, 72, 42, px=5, tilt=0)
if want('key'):
    clear(); light(); lathe(26, 24, 0, [(8, -4), (8, 4), (10, 5), (17, 5), (19.4, 3.4), (20, 0), (19.4, -3)], GOLD(), up=False); ring(26, 24, -4.6, 13.6, 1.0, GOLD()); box(42, 14.4, 55, 33.6, -4, 3, GOLD(), 0.12); [box(x, 13, x + 2.4, 35, -5, 3.6, GOLD(), 0.08) for x in (45, 50)]; shot('lock-bow', 4, 2, 54, 46, px=5, tilt=0)
    clear(); light(); box(-10, 0, 280, 34, -3, 3, GOLD(), 0.04); box(-10, 25.6, 280, 28.2, -3.05, 0, mat('mill', '#a87c36', 0.4, 0.6, 0.15), 0.02); box(-10, 28.2, 280, 28.8, -3.5, 0, GOLD(), 0.02); shot('lock-blade', 0, 0, 264, 34, px=3, tilt=0)
if want('beads'):
    for n, c in (('0', '#dc4a30'), ('1', '#4fb8a4'), ('2', '#f0bf45'), ('3', '#7d9fe6')):
        clear(); light(); m = mat(f'bead{n}', c, 0.2, 0, 0.12, 0.03, 2, coat=0.9)
        if n == '0': ball(7, 7, 0, 5.4, m); ring(12.2, 7, 0, 1.4, 0.4, GOLD()); ring(1.8, 7, 0, 1.4, 0.4, GOLD())
        elif n == '1': box(1.8, 1.8, 12.2, 12.2, -5, 5, m, 0.1)
        elif n == '2': rod((7, 12.4, 0), (7, 1.2, 0), 6.2, m, bevel=0.03, r2=0.5)
        else: [rod((7, y, 0), (7, y + 3.6, 0), 5.9, m, bevel=0.1) for y in (2, 8.4)]; rod((7, 5, 0), (7, 9, 0), 2.6, GOLD())
        shot(f'lock-bead-{n}', 0, 0, 14, 14, px=7, tilt=10 if n in '13' else 6)
if want('cover'):  # 16 at each edge
    clear(); light(); m = mat('zinc', '#7d919b', 0.42, 0.55, 0.3, 0.12, 1.5); slab(0, 0, 200, 160, -4, 3, mat('zincframe', '#4d5f69', 0.45, 0.5, 0.3), 7, 0.14, holes=[loop(9, 9, 191, 151, 3)])
    for i in range(19): rod((4, 14 + i * 7.4, 3), (196, 14 + i * 7.4, 3), 4.2, m, 24)
    [screw(x, y, -4, 1.9, STEEL(), x + y) for x in (4.6, 195.4) for y in (4.6, 155.4)]; shot('lock-cover', 0, 0, 200, 160, px=2, tilt=0)
if want('grinder'):
    clear(); light('front', 4.2); stone_ = speckle('grit', '#a9a49a', ('#8c887f', '#b9b3a6', '#c9c3b4', '#77736b'), 9, 0.95, 0.7); lathe(50, 50, 0, [(0, 8), (46, 8), (48.4, 6), (48.4, -6)], stone_, 96, up=False); lathe(50, 50, 0, [(0, 13), (13, 13), (15, 11), (15, 7)], STEEL(), up=False); [rod((50 + 9.6 * math.cos(math.radians(a)), 50 + 9.6 * math.sin(math.radians(a)), -15), (50 + 9.6 * math.cos(math.radians(a)), 50 + 9.6 * math.sin(math.radians(a)), -12), 2, GOLD(), 6) for a in range(0, 360, 60)]; box(47, 47, 53, 53, -17, -12, GOLD(), 0.06)
    for a in range(0, 360, 45): c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); rod((50 + 22 * c, 50 + 22 * q, -8.3), (50 + 42 * c, 50 + 42 * q, -8.3), 0.5, mat('scratch', '#6d685f', 0.9), 8)
    shot('lock-grinder', 0, 0, 100, 100, px=2.4, tilt=0)
    clear(); light(); box(-10, 6, 310, 24, -10, 8, SLATE(), 0.12); box(-10, 0, 310, 6, -14, -2, STEEL(), 0.1); [screw(x, 15, -10, 2.6, GOLD(), x) for x in range(12, 300, 46)]; shot('lock-rail', 0, 0, 276, 24, px=1.8, tilt=0)
if want('punch'):
    clear(); light(); rod((16, 0, 0), (16, 16, 0), 11, STEEL(), bevel=0.12); rod((16, 15, 0), (16, 22, 0), 13, DARK(), bevel=0.1); plate([(6, 22), (26, 22), (26, 30), (16, 41), (6, 30)], -5, 5, STEEL(), 0.12); ring(16, 6, 0, 11, 1.1, GOLD(), False); shot('lock-punch', 2, -2, 30, 42, px=4, tilt=4)
print('DONE')
