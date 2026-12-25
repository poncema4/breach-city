"""Phone, card index, mail bench, tripwire net, log reader and the rules of the gatekeeper. blender ... -P art/tools/blue_small.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

# ------------------------------------------------ phone
if want('phone-jack'):
    clear(); light(); lathe(16, 16, 0, [(6, -4), (6, 5), (7.4, 7), (10.6, 7), (12, 5), (12.4, 2), (14.6, 2), (15, 0)], GOLD(), 6 * 8, up=False); rod((16, 16, 3), (16, 16, 5), 6.6, mat('pit', '#070c10', 0.7)); shot('phone-jack', 0, 0, 32, 32, px=3.4, tilt=0)
    clear(); light(); lathe(16, 16, 0, [(9.4, 2), (9.4, 12), (8.6, 14), (6, 20), (0, 21)], mat('grip', '#cf3f28', 0.3, 0, 0.16, 0.06, coat=0.6), up=False); lathe(16, 16, 0, [(11, 0), (11, 3), (9.4, 3.6)], STEEL(), up=False); shot('phone-in', 0, 0, 32, 32, px=3.4, tilt=0)
if want('phone-plug'):
    clear(); light(); red = mat('grip', '#cf3f28', 0.3, 0, 0.16, 0.06, coat=0.6); lathe(24, 40, 0, [(4.6, 0), (6.4, 2), (8, 8), (8, 20), (7, 23), (5, 24)], red); [ring(24, y, 0, 8, 0.7, red, False) for y in (32, 28, 24)]; lathe(24, 16, 0, [(4.4, 0), (4.4, 4), (3.4, 4.6), (3.4, 9), (2.6, 9.6), (3.2, 11.6), (2.4, 14), (0, 15)], GOLD()); ring(24, 9.6, 0, 3.4, 0.6, DARK(), False)
    tube([(24, 39, 0), (24, 46, 0), (23, 52, 0), (20, 58, 0), (17, 64, 0), (16, 72, 0), (18, 80, 0)], 2.7, mat('braid', '#8c3a27', 0.85, 0, 0.35, 0.6, 5)); shot('phone-plug', 8, 0, 40, 72, px=3.6, tilt=4)
if want('phone-key'):  # 14 at each edge
    clear(); light(); slab(1, 1, 79, 63, -2, 3, DARK(), 8, 0.1); slab(4, 3, 76, 58, -9, -1, mat('keycap', '#33566a', 0.34, 0.05, 0.12, 0.05, 1.5, coat=0.4), 8, 0.42); shot('phone-key', 0, 0, 80, 64, px=2.2, tilt=0)
if want('phone-wheel'):  # the frame that the cards turn in: 40 left and right
    clear(); light('front', 7, 1.1); box(-10, -10, 330, 210, 40, 44, mat('drumback', '#2a4250', 0.7, 0, 0.35, 0.2), 0); [rod((36, y, 26), (284, y, 26), 5, STEEL()) for y in (30, 170)]
    for x in (20, 300): rod((x - 7, 100, 0), (x + 7, 100, 0), 130, mat('drum', '#5d7480', 0.4, 0.5, 0.3, 0.12), 96, 0.12); [rod((x - 7.6, 100 - 118 * math.sin(a), -118 * math.cos(a)), (x + 7.6, 100 - 118 * math.sin(a), -118 * math.cos(a)), 3, GOLD(), 12) for a in [i / 9 * math.pi - math.pi / 2 for i in range(10)]]
    shot('phone-wheel', 0, 0, 320, 200, px=2, tilt=0)
# ------------------------------------------------ card index
if want('ledger-hook'):
    clear(); light(); slab(5, 1, 19, 15, -1, 1, GOLD(), 5, 0.1); [screw(x, 8, -1, 1.3, STEEL()) for x in (7.6, 16.4)]; tube([(12, 8, -1), (12, 11, -5), (12, 17, -6), *[(12 + 0, y, d) for y, d in ((22, -7), (25, -10), (25.6, -14), (23, -17), (19, -18))]], 1.7, GOLD()); ball(12, 18.4, -18, 2.3, GOLD()); shot('ledger-hook', 1, 0, 23, 33, px=4, tilt=26)
if want('ledger-door'):  # the door of a room. 16 at each edge
    clear(); light(); w = mat('doorpaint', '#3a6168', 0.42, 0, 0.22, 0.1, 1.5, coat=0.3); slab(0, 0, 200, 80, 0, 4, w, 2, 0.05); slab(0, 0, 200, 80, -5, 0, w, 2, 0.16, holes=[loop(9, 9, 191, 71, 1.5)]); slab(15, 15, 185, 65, -3, 1, w, 2, 0.2); shot('ledger-door', 0, 0, 200, 80, px=2, tilt=0)
    clear(); light(); lathe(10, 10, 0, [(8.6, 0), (8.6, 1), (4, 2.4), (3, 5), (6, 8), (6.4, 10.4), (4, 13), (0, 13.6)], GOLD(), up=False); shot('ledger-knob', 0, 0, 20, 20, px=4, tilt=0)
if want('ledger-dish'):  # 50 left and right, 40 above and below
    clear(); light(); m = mat('pewter', '#8fa3ab', 0.3, 0.75, 0.2, 0.08); slab(0, 0, 200, 100, -6, 4, m, 48, 0.5, holes=[loop(8, 8, 192, 92, 41)]); slab(6, 6, 194, 94, 2, 5, mat('dishin', '#2b4350', 0.45, 0.45, 0.2, 0.08), 42, 0.1); shot('ledger-dish', 0, 0, 200, 100, px=2, tilt=0)
if want('ledger-tag'):  # 16 at each edge
    clear(); light(key=4.2, sky=1); slab(1, 1, 199, 89, -1, 2, mat('tagpaper', '#f3e7cb', 0.9, 0, 0.08, 0.3, 4), 14, 0.06); shot('ledger-tag', 0, 0, 200, 90, px=2, tilt=0)
# ------------------------------------------------ mail bench
if want('mail-lens'):  # the glass is 134 wide with its middle at (67, 67)
    clear(); light(); ring(67, 67, 0, 63.4, 4.2, GOLD()); ring(67, 67, -3.6, 60.4, 0.9, mat('oldbrass', '#6d4c1e', 0.45, 0.8, 0.3)); rod((112, 104, 0), (124, 113.6, 0), 5.6, GOLD(), bevel=0.1); rod((122, 112, 0), (172, 151, 0), 6, WALNUT(), r2=8, bevel=0.2); ball(172, 151, 0, 7.6, WALNUT()); rod((121, 111.2, 0), (126, 115.2, 0), 7, GOLD(), bevel=0.1); shot('mail-lens', -2, -2, 182, 162, px=2, tilt=0)
# ------------------------------------------------ tripwire net
if want('net'):
    clear(); light(); st = mat('gatestone', '#8d9aa0', 0.85, 0, 0.35, 0.4, 2); [box(x, 10, x + 9, 40, -5, 5, st, 0.12) for x in (3, 32)]; [box(x - 1.4, 7, x + 10.4, 11, -6, 6, SLATE(), 0.1) for x in (3, 32)]; [rod((x + 4.5, 7, 0), (x + 4.5, -1, 0), 6.4, SLATE(), 4, r2=0.3) for x in (3, 32)]; plate([(11, 11), (33, 11), (33, 21), *[(p[0], p[1]) for p in arc(22, 23, 9, 0, -180, n=16)], (11, 21)], -4, 4, st, 0.08); [ball(x + 4.5, 18, -5.6, 2, LAMP()) for x in (3, 32)]; box(0, 40, 44, 43, -8, 8, COPE(), 0.1); shot('net-gate', -1, -3, 45, 45, px=3, tilt=16)
    clear(); light(); box(7, 20, 37, 41, -10, 10, mat('housewall', '#b9553c', 0.7, 0, 0.3, 0.3, 2), 0.08); o = plate([(3, 21), (22, 4), (41, 21), (37, 23), (22, 9.6), (7, 23)], -12.4, 12.4, mat('roof', '#5d3730', 0.7, 0, 0.35, 0.3, 2), 0.06); plate([(8, 21), (22, 9), (36, 21)], -10, 10, mat('housewall', '#b9553c'), 0.04); box(19, 29, 25, 41, -10.8, -9.6, WALNUT(), 0.05); [box(x, 25, x + 5.4, 32, -10.8, -9.6, mat('pane', '#ffc26a', 0.3, glow=1.7), 0.03) for x in (10.6, 28)]; box(29, 5, 33, 15, 2, 6, mat('housewall', '#b9553c'), 0.06); box(4, 41, 40, 43, -13, 12, COPE(), 0.08); shot('net-goal', 0, 0, 44, 45, px=3, tilt=16)
    clear(); light(); lathe(22, 42, 0, [(0, 0), (15, 0), (15, 2), (12, 4), (5, 7), (4, 10), (4, 20)], GOLD()); lathe(22, 24, 0, [(0, 0), (8, 1), (13, 5), (15.4, 11), (15, 12), (12.6, 7), (7, 3), (0, 2.4)], TEAL_ := mat('teal2', '#3f8d8a', 0.38, 0.1, 0.25, 0.1, coat=0.35)); rod((22, 22, 0), (22, 8, 0), 1.2, STEEL()); ball(22, 7, 0, 3.4, mat('listen', '#6ff0c0', 0.3, glow=1.6)); shot('net-post', 4, 1, 40, 45, px=3.4, tilt=16)
    clear(); light(); lathe(12, 12, 0, [(0, 4.6), (4.4, 4.2), (7.6, 3), (9, 1.4), (9.4, 0)], mat('peg', '#f6ecd6', 0.4, 0, 0.1, 0.05, coat=0.5), up=False); ring(12, 12, 0, 9.4, 1.4, mat('pegring', '#7a5c2c', 0.4, 0.6, 0.2)); shot('net-peg', 0, 0, 24, 24, px=3, tilt=0)
    for n, c in (('dark', '#2d3238'), ('heard', '#14a67c'), ('odd', '#d4452c'), ('fair', '#e0ae52')): clear(); light(); m = mat(f'pawn{n}', c, 0.35, 0, 0.12, 0.04, coat=0.6); lathe(10, 22, 0, [(0, 0), (6.6, 0), (6.6, 1.6), (5, 3), (3, 8), (2.4, 12)], m); ball(10, 6.6, 0, 4.2, m); shot(f'net-{n}', 2, 1, 18, 25, px=3.4, tilt=22)
# ------------------------------------------------ log reader
if want('reader-belt'):  # 80 wide, repeated. 22 above and below are steel
    clear(); light(key=2.8); box(-100, 16, 260, 144, 6, 9, mat('beltrubber', '#2a343a', 0.7, 0, 0.3, 0.25, 2), 0); [box(x, 16, x + 5, 144, 4.6, 7, mat('cleat', '#3b474e', 0.65, 0, 0.25, 0.2, 2), 0.1) for x in range(-62, 200, 40)]
    for y in (0, 140): box(-100, y, 260, y + 20, -4, 9, mat('hull', '#5d7480', 0.48, 0.4, 0.3, 0.16, 1.3), 0.14); [screw(x, y + 10, -4, 3.4, GOLD(), 30) for x in range(-60, 240, 40)]
    shot('reader-belt', 0, 0, 80, 160, px=2, tilt=0)
# ------------------------------------------------ the rules of the gatekeeper
if want('rule'):
    clear(); light(key=3.0); m = mat('wheelbrass', '#dcb25c', 0.36, 0.7, 0.14, 0.1, 2, stretch=(4, 0.2, 0.2)); rod((10, 30, 26), (140, 30, 26), 36, m, 128)
    for x in (0, 140): rod((x, 30, 26), (x + 10, 30, 26), 39, DARK(), 128, 0.08); [rod((x, 30 - 39 * math.sin(a), 26 - 39 * math.cos(a)), (x + 10, 30 - 39 * math.sin(a), 26 - 39 * math.cos(a)), 1.5, STEEL(), 12) for a in [i / 9 * math.pi - math.pi / 2 for i in range(10)]]
    shot('rule-wheel', 0, 0, 150, 60, px=2.4, tilt=0)  # 16 left and right
    for n, c in (('chip', '#35566a'), ('chip-on', '#e0b660')): clear(); light(); slab(1, 1, 119, 49, -4, 2, mat(f'enamel-{n}', c, 0.32, 0.05 if n == 'chip' else 0.5, 0.12, 0.06, 1.6, coat=0.5), 6, 0.2); [screw(x, 25, -4, 2, STEEL(), x) for x in (6.4, 113.6)]; shot(f'rule-{n}', 0, 0, 120, 50, px=2.2, tilt=0)
print('DONE')
