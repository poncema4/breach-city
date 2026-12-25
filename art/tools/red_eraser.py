"""Eraser: floor boards, shoe prints, finger prints, key caps, the logbook, the rubber and the cloth. blender -b --factory-startup -P art/tools/red_eraser.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *
import numpy as np

if want('floor'):
    fresh(); mood(0.8, 2.4); r = random.Random(12); x = -6
    for i in range(14):
        w = 23.4; cut = r.uniform(20, 150); col = ('#7d5c38', '#86643f', '#735331', '#8c6a43', '#7a5a3a')[r.randrange(5)]
        for a, b in ((-30, cut), (cut, 200)):
            box(x + 0.25, a + 0.25, x + w - 0.25, b - 0.25, r.uniform(0, 0.35), 5, mat(f'board{i}{a}', col, 0.42, 0, 0.6, 0.35, 1.2 + r.random() * 0.4, coat=0.35, stretch=(3, 3, 0.13)), 0.07)
            for q in (5, w - 5): [rod((x + q, y, -0.05), (x + q, y, 1), 0.55, DARK(), 12) for y in (a + 4, b - 4)]
        x += w
    box(-20, -20, 320, 200, 5, 8, RUBBER(), 0); shot('eraser-floor', 0, 0, 300, 170, px=2.4, tilt=0); level('eraser-floor', '#6f5434', 0.85)
if want('prints'):
    P = 4; yy, xx = np.mgrid[-21:21:42 * P * 1j, -17:17:34 * P * 1j].astype(np.float32); rng = np.random.default_rng(3)
    def cloud(s, seed):  # soft noise, a few sizes on top of each other
        g = np.random.default_rng(seed); out = 0
        for k, w in ((s, 0.55), (s / 2.2, 0.3), (s / 5, 0.15)):
            n = g.random((int(42 / k) + 3, int(34 / k) + 3)); u, v = (yy + 21) / k, (xx + 17) / k; i, j = u.astype(int), v.astype(int); fu, fv = u - i, v - j; fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
            out = out + w * ((n[i, j] * (1 - fv) + n[i, j + 1] * fv) * (1 - fu) + (n[i + 1, j] * (1 - fv) + n[i + 1, j + 1] * fv) * fu)
        return out
    soft = lambda d, w=0.35: np.clip(0.5 - d / w, 0, 1)
    def seg(p, a, b): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t)
    bend = 0.9 * np.sin((yy + 4) / 14)
    fore = np.hypot((xx - bend) / (8.6 + 0.10 * (-yy - 6)), (yy + 6.6) / 12.4) - 1; heel = np.hypot(xx / 6.9, (yy - 13.2) / 6.6) - 1; sole = np.minimum(fore * 8.5, heel * 6.6)
    q = np.abs(xx)
    marks = [np.abs((yy + 1.2) % 4.4 - 2.2) - 1.25, None, np.abs((yy + q * 0.75 + 1) % 5.6 - 2.8) - 1.45, None]
    cx, cy = (xx + 2.6) % 5.2 - 2.6, (yy + 2.6) % 5.2 - 2.6; marks[1] = np.hypot(cx, cy) - 1.75; cx, cy = (xx + 4) % 8 - 4, (yy + 4.2) % 8.4 - 4.2; marks[3] = np.minimum(np.abs(cx - cy), np.abs(cx + cy)) / 1.414 - 1.0; marks[3] = np.maximum(marks[3], np.maximum(np.abs(cx), np.abs(cy)) - 3.5)
    for i, m in enumerate(marks):
        n = cloud(5, 10 + i); fine = cloud(1.1, 20 + i); inside = soft(sole + (fine - 0.5) * 1.1, 0.8); lug = soft(np.maximum(m, sole + 0.7) + (fine - 0.5) * 0.7, 0.6); rim_ = soft(np.abs(sole + 0.5) - 0.35 + (n - 0.45) * 1.2, 0.6)
        a = np.clip(inside * 0.20 + lug * (0.62 + 0.6 * (n - 0.3)) + rim_ * 0.25, 0, 0.95); shade = np.roll(np.roll(lug, 4, 0), 3, 1) * (1 - lug) * inside * 0.45; tot = a + shade * (1 - a); c = np.array([0.93, 0.87, 0.74]) * (0.88 + 0.2 * fine[..., None]); rgb = (c * a[..., None] + np.array([0.12, 0.07, 0.03]) * (shade * (1 - a))[..., None]) / np.maximum(tot, 1e-4)[..., None]
        save(f'eraser-sole-{i + 1}', np.dstack([rgb, tot]))
    waves = [np.hypot(xx * 0.92, yy - 15), np.hypot(xx * 1.12, yy * 0.95), yy + 3.4 * np.sin(xx * 0.46) + 40, np.hypot(xx * 0.92, yy + 15)]
    for i, f in enumerate(waves):
        n = cloud(6, 30 + i); fine = cloud(1.0, 40 + i); edge = np.hypot(xx / 13, yy / 16.4) - 1; body = soft(edge * 13 + (n - 0.5) * 3.5, 2.0); ridge = soft(np.abs((f + (n - 0.5) * 1.2) % 3.9 - 1.95) - 1.0 + (fine - 0.5) * 0.7, 0.8)
        a = body * np.clip(0.10 + ridge * (0.70 + 0.5 * (n - 0.3)), 0, 0.95); save(f'eraser-tip-{i + 1}', np.dstack([np.broadcast_to(np.array([0.30, 0.13, 0.08], np.float32), (*a.shape, 3)), a]))
if want('cap'):
    fresh(); box(1.5, 2, 78.5, 58, -5, 3, mat('capside', '#c3bd98', 0.45, 0, 0.2, 0.08, coat=0.3), 0.45); box(5, 4.5, 75, 52, -6.4, 0, mat('captop', '#f1f2d8', 0.42, 0, 0.12, 0.06, coat=0.35), 0.3); shot('eraser-cap', 0, 0, 80, 60, px=3, tilt=0)
if want('book'):
    fresh(); leather = mat('leather', '#7a2f22', 0.55, 0, 0.35, 0.5, 3, coat=0.15); page = mat('pages', '#e2d4b4', 0.85, 0, 0.12, 0.2)
    plate(rounded(0.3, 0.3, 119.7, 119.7, 3), 0, 3, leather, 0.12, [[(14, 5), (115, 5), (115, 114), (14, 114)]]); rod((5, 0, 0), (5, 120, 0), 5.2, leather); [ring(5, y, 0, 5.2, 0.7, BRASS(), False) for y in (12, 108)]
    for k in range(4): plate([(10, 2.5 + k * 0.4), (117.4 - k * 0.7, 2.5 + k * 0.4), (117.4 - k * 0.7, 117.2 - k * 0.8), (10, 117.2 - k * 0.8)], -1.2 - k * 0.5, -0.6 - k * 0.5, page, 0.02, [[(14, 5.5), (113.8, 5.5), (113.8, 113), (14, 113)]])
    [tube([(13.4, 14 + i * 15.4, -3), (11, 14 + i * 15.4, -5), (8, 14 + i * 15.4, -4.6)], 0.5, CREAM()) for i in range(7)]; shot('eraser-book', 0, 0, 120, 120, px=3, tilt=0)
if want('rubber'):
    fresh(); catcher(5); box(-19, -10, 8, 10, -6, 4, mat('rubberpink', '#d98a7a', 0.85, 0, 0.2, 0.25, 2), 0.4); box(2, -10.6, 19.5, 10.6, -6.6, 4, mat('sleeve', '#35586b', 0.6, 0, 0.2, 0.15), 0.1); box(7, -10.7, 10, 10.7, -6.8, 4, CREAM(), 0.05); shot('eraser-rubber', -22, -13, 23, 15, px=4, tilt=0)
    fresh(); catcher(5); cloth, blue = mat('cloth', '#e2dcc4', 0.95, 0, 0.12, 0.5, 5), mat('clothblue', '#4a7f96', 0.95, 0, 0.15, 0.5, 5)
    for k, (dx, dy, t) in enumerate(((1.5, 1, 4), (-0.8, -0.4, -3), (0, 0, 1))):
        z = 3 - k * 2.6; T = Matrix.Translation((X(dx), 0, Zz(dy))) @ Matrix.Rotation(math.radians(t), 4, 'Y')
        for q in [box(-20, -12, 20, 12, z - 2.4, z, cloth, 0.11)] + [box(x, -12.08, x + 3, 12.08, z - 2.5, z + 0.05, blue, 0.05) for x in (-15, -10, 12)]: q.matrix_world = T
    shot('eraser-rag', -26, -17, 26, 18, px=4, tilt=0)
print('DONE')
