"""Tracing sheet and scanner: the riveted walls, a rivet, the open hole, the scope and what shows on it. blender -b --factory-startup -P art/tools/red_wall.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *

TONES = ['#4a6474', '#425a69', '#527080', '#3e5563']


def sheet(x0, y0, x1, y1, i, r): return box(x0 + 0.35, y0 + 0.35, x1 - 0.35, y1 - 0.35, r.uniform(-0.5, 0.4), 6, mat(f'hull{i % 4}{r.randrange(3)}', TONES[(i + r.randrange(2)) % 4], 0.36, 0.7, 0.32, 0.05, 0.35 + 0.2 * r.random()), 0.09)


if want('walls'):
    fresh(); r = random.Random(2); box(-9, -9, 309, 209, 5, 8, RUBBER(), 0)
    # The same joints as in the drawing that these pictures replace.
    for i, (a, b, c, d) in enumerate([(-6, -6, 100, 66), (100, -6, 210, 66), (210, -6, 306, 66), (-6, 66, 60, 133), (60, 66, 170, 133), (170, 66, 250, 133), (250, 66, 306, 133), (-6, 133, 120, 206), (120, 133, 220, 206), (220, 133, 306, 206)]):
        sheet(a, b, c, d, i, r)
    shot('tracing-sheet', 0, 0, 300, 200, px=2.3, tilt=0)
    fresh(); r = random.Random(6)
    for i, (a, b, c, d) in enumerate([(0, 48, 60, 98), (60, 48, 150, 98), (150, 48, 240, 98), (240, 48, 300, 98), (0, 98, 60, 148), (60, 98, 150, 148), (150, 98, 240, 148), (240, 98, 300, 148)]):
        sheet(a, b, c, d, i, r)
    box(0, 47, 300, 50, -2, 4, DARK(), 0.1); box(0, 146, 300, 149, -2, 4, DARK(), 0.1); shot('tracing-strip', 0, 44, 300, 152, px=2.3, tilt=0)
    fresh(); m = mat('hatch', '#56707f', 0.36, 0.7, 0.32, 0.05, 0.4); plate(disc(0, 0, 97, 96), -1, 5, m, 0.2); ring(0, 0, -1, 95, 1.4, STEEL()); ring(0, 0, -1, 58, 1.0, DARK()); ring(0, 0, -1.2, 60, 0.5, STEEL()); plate(disc(0, 0, 57), -1.6, 0, mat('hatch2', '#4b6472', 0.36, 0.7, 0.32, 0.05, 0.4), 0.08); ring(0, 0, -2, 13, 2, BRASS()); rod((0, 0, -3), (0, 0, 0), 12, DARK(), 48, 0.1)
    for k in range(6): a = k / 6 * 6.283 + 0.2; tube([(math.cos(a) * 13, math.sin(a) * 13, -2), (0, 0, -4)], 1.5, BRASS())
    shot('tracing-disc', -100, -100, 100, 100, px=2.3, tilt=0)
if want('rivet'):
    fresh(); catcher(0); rod((0, 0, -0.8), (0, 0, 0.6), 7, mat('washer', '#6a7f8b', 0.4, 0.75), 48, 0.05); ball(0, 0, -0.8, 5.7, mat('rivet', '#a9bac2', 0.3, 0.8, 0.2, 0.05), (1, 0.62, 1)); shot('tracing-rivet', -10, -10, 10, 10, px=5, tilt=0)
if want('hole'):
    fresh(); r = random.Random(7); jag = [(math.cos(a / 26 * 6.283) * (10.4 + r.uniform(-1.6, 1.2)), math.sin(a / 26 * 6.283) * (10.4 + r.uniform(-1.6, 1.2))) for a in range(26)]; plate(disc(0, 0, 14.6), -1.2, 1.5, mat('torn', '#7c919c', 0.45, 0.7, 0.4), 0.05, [jag]); rod((0, 0, 12), (0, 0, 14), 13.5, mat('void', '#05090c', 0.9), 48)
    for k in range(9): a = k / 9 * 6.283 + r.uniform(-0.2, 0.2); c, s = math.cos(a), math.sin(a); tube([(c * 10.8, s * 10.8, -1), (c * 9.4, s * 9.4, -3.4), (c * 10.6, s * 10.6, -5)], 0.8, mat('torn', '#7c919c'), True)
    for k in range(5): a = k * 1.3; tube([(math.cos(a) * 3, math.sin(a) * 3 + 6, 6), (math.cos(a) * 5, 0, 5), (math.cos(a) * 8, math.sin(a) * 9, 7)], 0.7, (RED(), BRASS(), GREEN())[k % 3])
    shot('tracing-hole', -15, -15, 15, 15, px=5, tilt=0)
if want('scope'):
    fresh(); brass = BRASS(); ring(0, 0, 0, 102.6, 2.8, brass); ring(0, 0, -1.4, 100.6, 0.9, mat('brassdark', '#7a5a26', 0.45, 0.9))
    for k in range(24): a = k / 24 * 6.283; ball(math.cos(a) * 102.8, math.sin(a) * 102.8, -2.4, 0.9, STEEL())
    g = mat('tube', '#0a2129', 0.16, 0, 0.12, 0, 0.4, coat=0.6); ball(0, 0, 14, 101, g, (1, 0.13, 1)); shot('scanner-scope', -106, -106, 106, 106, px=2.3, tilt=0)

    def glass(a):
        """A round tube face: lighter in the middle, dark at the rim, and one soft window shining in it."""
        import numpy as np
        h, w = a.shape[:2]; y, x = np.mgrid[-106:106:h * 1j, -106:106:w * 1j]; r = np.hypot(x, y) / 100; k = np.clip(1 - r, 0, 1)[..., None] ** 0.7; c = np.array([0.018, 0.055, 0.072]) * (1 - k) + np.array([0.055, 0.16, 0.185]) * k
        u, v = x * 0.94 + y * 0.34, y * 0.94 - x * 0.34; win = np.clip((1 - np.abs(np.hypot((u + 6) / 86, (v - 8) / 86) - 0.93) / 0.055), 0, 1) * np.clip((-v - 34) / 26, 0, 1) * np.clip((-u + 12) / 20, 0, 1); c = c + win[..., None] * np.array([0.16, 0.24, 0.25]); m = np.clip((0.975 - r) / 0.012, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - m) + c * m; return a
    pixels('scanner-scope', glass)
if want('echo'):
    for k, n in enumerate(('office-3', 'dc', 'office-6')):
        fresh(); mood(1.2, 3); o = model(n, 0, 0, 0, 1, 28); bpy.context.view_layer.update(); P = [q.matrix_world @ Vector(c) for q in o for c in q.bound_box]; x0, x1, z1 = min(p.x for p in P), max(p.x for p in P), max(p.z for p in P); s = 3.0 / max(x1 - x0, z1)
        for q in o: q.matrix_world = Matrix.Translation((-(x0 + x1) / 2 * s, 0, 0)) @ Matrix.Scale(s, 4) @ q.matrix_world
        shot(f'scanner-echo-{k + 1}', -16, -31, 16, 1, px=3.4, tilt=14)
        def glow(a): l = a[..., :3] @ [0.3, 0.55, 0.15]; l = (0.22 + 0.95 * l / max(l.max(), 0.01))[..., None]; a[..., :3] = l * [0.76, 0.93, 0.85]; return a
        pixels(f'scanner-echo-{k + 1}', glow)
    fresh(); ring(0, 0, 0, 10, 2, DARK()); rod((0, 0, 0), (0, 0, 2), 10, DARK()); ball(0, 0, 0, 8, mat('redlens', '#ff4a2c', 0.15, glow=0.9, bump=0, coat=1), (1, 0.6, 1)); shot('scanner-watch', -13, -13, 13, 13, px=4, tilt=0)
print('DONE')
