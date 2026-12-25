"""Key ring: the locks, their pins, and brass keys in pieces that the game puts together. blender -b --factory-startup -P art/tools/red_keyring.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *

U, X0, TOP = 13, 28, 14; width = lambda c: 7 + c * 5  # the same numbers as in keyring.ts
KEY = lambda: mat('keybrass', '#c99b48', 0.3, 1.0, 0.3, 0.12, 1.3); MILL = lambda: mat('milled', '#6f5120', 0.5, 0.9, 0.3); DEEP = lambda: mat('deep', '#0a1116', 0.8, 0, 0.3); PLATE = lambda: mat('plate', '#4d6472', 0.4, 0.75, 0.35, 0.2, 0.8); IVORY = lambda: mat('ivory', '#eff3d3', 0.4, 0, 0.12, 0.08, coat=0.35)


def housing(holes):
    plate(rounded(3, 1, 89, 101, 8), -4, 4, PLATE(), 0.12, holes); plate(rounded(3.2, 1.2, 88.8, 100.8, 7.8), -5, -3, BRASS(), 0.08, [rounded(6, 4, 86, 98, 6)]); box(5, 3, 87, 99, 7, 9, DEEP(), 0); [screw(x, y, -4, 2, turn=t) for x, y, t in ((10.5, 8.5, 20), (81.5, 8.5, 80), (81.5, 93.5, 45), (10.5, 93.5, 110))]


def lockplate(name, holes, more=lambda: None): fresh(); housing(holes); more(); shot('keyring-' + name, 0, -1, 92, 103, px=4, tilt=0)


if want('locks'):
    def bores():
        box(50, 5, 82, 85, 1.5, 4, PLATE(), 0)
        for i in range(5): y = TOP + i * U + 5; box(49, y - 5.4, 80, y + 5.4, 0.8, 3, DEEP(), 0.1)
        for i in range(6): y = TOP + i * U - 1.5; box(50, y - 0.5, 80, y + 0.5, -3.9, 3, mat('rib', '#8b979e', 0.35, 0.85), 0.03)
    lockplate('lock-teeth', [rounded(16, 5, 50, 98.5, 5), rounded(50.6, TOP - 2, 80, TOP + 64, 1.5)], bores)
    lockplate('lock-round', [disc(46, 48, 35)], lambda: ring(46, 48, -4, 35.6, 1.1, BRASS())); lockplate('lock-card', [rounded(13, 4.6, 79, 98, 6)], lambda: None)
if want('pins'):
    m = mat('pinsteel', '#c3ced2', 0.25, 0.9, 0.15, 0.05)
    fresh(); rod((4.5, 0, 0), (60, 0, 0), 4.4, m, 40); ball(4.5, 0, 0, 4.4, m); [ring(x, 0, 0, 4.4, 0.45, STEEL()).__setattr__('rotation_euler', (0, math.radians(90), 0)) for x in (12, 14.5)]; shot('keyring-pin', -0.2, -4.9, 47, 4.9, px=4, tilt=6)
    fresh(); catcher(2); ball(0, 0, 0, 5.8, m, (1, 0.8, 1)); ring(0, 0, 0.8, 5.6, 0.7, STEEL()); shot('keyring-stud', -8, -8, 8, 8, px=6, tilt=4)
    fresh(); rod((0, 0, 0), (60, 0, 0), 5, m, 40); shot('keyring-bar', 4, -4.9, 48, 4.9, px=3.5, tilt=4)
    fresh(); rod((0, 0, -0.2), (0, 0, 1), 5.6, DEEP()); ring(0, 0, 0, 5.8, 0.55, mat('burr', '#e2c27c', 0.25, 0.9, 0.2)); shot('keyring-hole', -7, -7, 7, 7, px=6, tilt=0)
    fresh(); rod((0, 0, -0.2), (0, 0, 1), 5.6, DEEP()); ring(0, 0, 0, 5.8, 0.5, mat('burr2', '#cbc49c', 0.5, 0, 0.1)); shot('keyring-punch', -7, -7, 7, 7, px=6, tilt=0)
if want('teeth'):
    def blade(c, rows, y0, tip=False, end=False):
        L, N, p = X0 - 8, X0 - 0.5, []
        p += [(L, y0 - 6), (N, y0 - 12), (N, y0)] if tip else [(L, y0), (N, y0)]
        for i in range(rows): y = y0 + i * U; w = X0 + width(c) - 8; p += [(N, y + 0.9), (w - 1.3, y + 1.0), (w - 0.7, y + 1.7), (w - 0.7, y + 8.6), (w - 1.3, y + 9.3), (N, y + 10.2)]
        y = y0 + rows * U; p += [(N, y), (N, y + 6), (L, y + 6)] if end else [(N, y), (L, y)]
        plate(p, -2, 2, KEY(), 0.07); box(L + 2.4, y0 - (2 if tip else 0), L + 3.8, y + (4 if end else 0), -2.15, -1.5, MILL(), 0.02)
    for c in (1, 2, 3, 4): fresh(); blade(c, 5, -26); shot(f'keyring-tooth-{c}', 16, 0, 52, 13, px=5, tilt=0)
    fresh(); blade(1, 2, 14, tip=True); shot('keyring-tip', 16, 0, 52, 14, px=5, tilt=0)
    fresh(); blade(1, 2, 53, end=True); plate(disc(26, 97, 14), -2.4, 2.4, KEY(), 0.12, [disc(26, 101, 4.6, 24)]); ring(26, 97, -2.3, 11.4, 0.6, KEY()); box(18.5, 81, 33.5, 87, -3, 3, KEY(), 0.12); shot('keyring-bow', 8, 79, 52, 112, px=5, tilt=0)
if want('round'):
    fresh(); plate(disc(46, 48, 34, 72), -2.5, 2.5, KEY(), 0.14); ring(46, 48, -2.4, 33, 0.9, KEY()); ring(46, 48, -2.4, 18.5, 0.6, MILL()); rod((46, 48, -4), (46, 48, 0), 6, KEY(), bevel=0.1); rod((46, 48, -4.4), (46, 48, -3), 2.6, DEEP()); rod((46, 80, 0), (46, 103, 0), 4.4, KEY(), bevel=0.1); [rod((46, y, 0), (46, y + 2, 0), 5.6, KEY(), bevel=0.05) for y in (82, 86)]; box(36, 91, 56, 100, -2, 2, KEY(), 0.1); box(40, 95, 43, 101, -2.4, -1, MILL(), 0.03); shot('keyring-round', 10, 12, 82, 106, px=4.4, tilt=0)
if want('cards'):
    fresh(); plate(rounded(16, 6, 76, 98, 6), -1.2, 1.2, IVORY(), 0.06); box(16.5, 83.5, 75.5, 88.5, -1.3, -1, mat('stripe', '#a3301a', 0.4, coat=0.3), 0.02); shot('keyring-card', 14, 4, 78, 100, px=4.4, tilt=0)
    fresh(); plate(rounded(18, 2, 74, 100, 7), -1.2, 1.2, IVORY(), 0.06, [rounded(38, 5, 54, 9, 1.9)]); plate(rounded(36.6, 3.6, 55.4, 10.4, 3.2), -1.6, -0.8, STEEL(), 0.04, [rounded(38, 5, 54, 9, 1.9)]); shot('keyring-badge', 16, 0, 76, 102, px=4.4, tilt=0)
if want('door'):
    fresh(); m = mat('door', '#2b4a5a', 0.5, 0.3, 0.4, 0.25, 0.6, coat=0.1); box(0, 0, 120, 160, 0, 6, m, 0.15); plate(rounded(1, 1, 119, 159, 5), -2, 1, mat('doorrim', '#36596a', 0.45, 0.4, 0.35), 0.1, [rounded(11, 11, 109, 149, 3)])
    for x, y in [(6, 6 + i * 21.1) for i in range(8)] + [(114, 6 + i * 21.1) for i in range(8)] + [(27 + i * 22, q) for i in range(4) for q in (6, 154)]: ball(x, y, -2, 1.9, mat('rivet', '#7f97a3', 0.35, 0.7), (1, 0.6, 1))
    shot('keyring-door', 0, 0, 120, 160, px=2.4, tilt=0)
print('DONE')
