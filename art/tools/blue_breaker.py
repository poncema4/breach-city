"""Breaker: levers in their slots, cable ends, pipe fittings, plug and sockets. blender ... -P art/tools/blue_breaker.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

CABLE = {'c0': '#d0b684', 'c1': '#6fb3a8', 'c2': '#cf7d58'}
if want('slot'):  # 34 above and below, 20 at the sides
    clear(); light(); slab(0, 0, 74, 180, -5, 4, mat('case', '#26333b', 0.42, 0.5, 0.25, 0.12, 1.6), 8, 0.16, holes=[loop(29, 18, 45, 162, 7)]); box(26, 14, 48, 166, 16, 18, RUBBER(), 0)
    for y0, m in ((6, COPPER()), (163, mat('dullsteel', '#5b6870', 0.5, 0.7, 0.3))):
        for x in (7, 49): slab(x, y0, x + 18, y0 + 11, -8, -4, m, 2, 0.1); screw(x + 9, y0 + 5.5, -8, 2.2, STEEL(), x * 3)
    for y in range(40, 150, 14): box(20, y, 25, y + 1.6, -5.6, -4.5, CREAM(), 0.02); box(49, y, 54, y + 1.6, -5.6, -4.5, CREAM(), 0.02)
    shot('breaker-slot', 0, 0, 74, 180, px=2.6, tilt=0)
if want('handle'):  # a grip across two steel arms
    clear(); light(); red = mat('grip', '#cf3f28', 0.3, 0, 0.16, 0.06, coat=0.6)
    for x in (15, 53): slab(x, 18, x + 8, 53, -15, -7, STEEL(), 3, 0.18); screw(x + 4, 47, -15, 2.6, GOLD(), x)
    slab(23, 38, 53, 52, -9, -3, DARK(), 3, 0.16); rod((4, 22, -20), (72, 22, -20), 11.4, red, 64, 0.3)
    for x in (0, 72): rod((x, 22, -20), (x + 4, 22, -20), 10.4, STEEL(), 64, 0.14); ball(x + (0 if x == 0 else 4), 22, -20, 5, STEEL(), (0.5, 1, 1))
    [ring(x, 22, -20, 11.1, 0.9, mat('gripdark', '#8c2413', 0.4, 0, 0.15, coat=0.3)).rotation_euler.__setitem__(slice(0, 3), (0, math.radians(90), 0)) for x in (26, 30, 34, 38, 42, 46, 50)]
    shot('breaker-handle', -4, 4, 80, 58, px=2.8, tilt=10)
if want('contact'):
    clear(); light(); [(slab(x, 2, x + 17, 13, -6, 0, GOLD(), 2, 0.12), screw(x + 8.5, 7.5, -6, 2.3, STEEL(), x * 7)) for x in (1, 56)]; shot('breaker-contact', 0, 0, 74, 15, px=2.6, tilt=0)
if want('ends'):
    clear(); light(); rod((14, 0, 0), (14, 12, 0), 8.6, STEEL(), 6, 0.08); rod((14, 11, 0), (14, 19, 0), 7, DARK(), bevel=0.06); [ring(14, y, 0, 7, 0.9, STEEL(), False) for y in (13, 16)]; shot('breaker-gland', 2, 0, 26, 20, px=4, tilt=4)
    clear(); light(); rod((16, 1, 0), (16, 7, 0), 13, STEEL(), bevel=0.1); rod((16, 7, 0), (16, 15, 0), 10, STEEL(), bevel=0.06); [rod((16 + 11 * math.cos(a) * 0.95, 0.4, -11 * math.sin(a)), (16 + 11 * math.cos(a) * 0.95, 8.2, -11 * math.sin(a)), 1.5, GOLD(), 6) for a in (0.35, 1.1, 2.04, 2.8)]; shot('breaker-flange', 1, 0, 31, 16, px=4, tilt=6)
if want('socket'):
    clear(); light(); slab(2, 2, 78, 78, -5, 3, mat('case2', '#c3ccd0', 0.4, 0.55, 0.2, 0.08, 2), 12, 0.2); [screw(x, y, -5, 3.4, STEEL(), x + y) for x in (12, 68) for y in (12, 68)]
    lathe(40, 40, 0, [(20.5, -6), (20.5, 5), (22, 10), (26, 10), (28, 7), (28.5, 4)], DARK(), up=False); rod((40, 40, -5.4), (40, 40, 7), 21.4, mat('pit', '#0a0f13', 0.6)); [(rod((40 + 11 * math.cos(math.radians(a)), 40 + 11 * math.sin(math.radians(a)), -7), (40 + 11 * math.cos(math.radians(a)), 40 + 11 * math.sin(math.radians(a)), 5), 4.4, GOLD(), bevel=0.05), rod((40 + 11 * math.cos(math.radians(a)), 40 + 11 * math.sin(math.radians(a)), -7.4), (40 + 11 * math.cos(math.radians(a)), 40 + 11 * math.sin(math.radians(a)), 5), 2.7, mat('pit', '#0a0f13'))) for a in (90, 210, 330)]
    shot('breaker-socket', 0, 0, 80, 80, px=2.6, tilt=0)
if want('plug'):
    clear(); light(); red = mat('grip', '#cf3f28', 0.3, 0, 0.16, 0.06, coat=0.6); lathe(40, 36, 0, [(24, 0), (28, 2), (28, 10), (25, 13), (22, 26), (19, 30), (11, 32), (9, 40), (0, 40)], red, up=False)
    for i in range(20): a = i / 20 * math.tau; rod((40 + 26 * math.cos(a), 36 + 26 * math.sin(a), -11), (40 + 22.6 * math.cos(a), 36 + 22.6 * math.sin(a), -25), 1.5, red, 12, 0.03)
    tube([(40, 36, -36), (40, 37, -44), (40, 42, -50), (40.6, 52, -52), (42, 66, -50), (41, 80, -46), (39, 96, -42)], 5, RUBBER()); [ring(40, 36, -40 - i * 2.4, 6.6 - i * 0.3, 1.2, DARK()) for i in range(3)]; shot('breaker-plug', 8, 4, 72, 90, px=2.8, tilt=0)
    clear(); light(); slab(4, 4, 76, 76, 0, 5, DARK(), 10, 0.2); ring(40, 40, -1, 25, 2.6, STEEL()); [screw(x, y, 0, 3, STEEL(), x + y) for x in (12, 68) for y in (12, 68)]; shot('breaker-rest', 0, 0, 80, 80, px=2.2, tilt=0)
print('DONE')
