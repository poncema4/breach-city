"""Offices 1 to 5. Run with the number: blender -b --factory-startup -P art/edge/office_a.py -- 1"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *


def floors(z0, n, h, sill=0.42, head=0.2):
    return [(z0 + i * h + sill, z0 + (i + 1) * h - head) for i in range(n)]


def loft():
    """1: brick loft with a water tank and a fire escape."""
    b = K('#7c3f34')
    X, Y, g, h, n = 4.1, 4.0, 1.95, 1.42, 5
    p, top = rect(-X, X, -Y, Y), g + n * h + 0.36
    rows = floors(g, n, h, 0.4, 0.2)
    def side(i, fr, L):
        if i == 0: b.shops(fr, L, g, 5, doors=(2,), awnings=(0, 1, 3, 4), end=0.45)
        elif i == 1: b.shops(fr, L, g, 5, doors=(1,), awnings=(3, 4), end=0.45)
        elif i == 2: b.shops(fr, L, g, 5, doors=(1, 3), blank=((0, 0), (0, 2), (0, 4)), end=0.45, nx=1)
        else: b.shops(fr, L, g, 5, doors=(4,), awnings=(1, 2), end=0.45)
        b.grid(fr, L, g + 0.06, top, 5, rows, pier=0.34, end=0.5, d=0.24, sp=0.1, sm=MAIN, nx=3 if i in (0, 2) else 2, ny=2, sill=TRIM)
        for k in range(6):  # stone pads on the piers
            x = -L / 2 + 0.25 if k == 0 else L / 2 - 0.25 if k == 5 else -L / 2 + 0.33 + (L - 0.66) * k / 5
            b.fbox(fr, x - 0.2, x + 0.2, top - 0.62, top - 0.46, 0, 0.06, TRIM)
    b.walls(p, side)
    b.roof(p, top, 'deep', 0.5, blocks=0.72)
    b.escape(Fr((X, 0, 0), (1, 0, 0)), 0.0, [g + 0.12 + i * h for i in range(n)], w=2.6, d=0.46, base=0.9)
    b.tank(-2.2, 1.9, top, 1.05, 1.6, 1.3); b.stair(1.9, 2.2, top, 1.7, 1.5, 1.2, 0)
    b.skylight(0.4, -1.6, top, 1.2, 2.2); b.skylight(2.3, -1.6, top, 1.2, 2.2)
    b.unit(-2.6, -2.2, top, 1.3, 0.9, 0.7); b.unit(-1.2, -2.5, top, 0.7, 0.7, 0.5); b.vent(0, 2.8, top); b.vent(0.3, 0.6, top, 0.7); b.vent(-3.3, -0.4, top)
    return b


def corner():
    """2: corner building, rounded corner under a turret, mansard roof."""
    b = K('#2f5d58', {METAL: 'Wall_Slate'}, Copper='#4b8b7a', Slate='#56636f')
    C, S = 'Wall_Copper', 'Wall_Slate'
    X, r, g, h, n = 4.0, 1.95, 1.95, 1.4, 4
    cx, cy, seg = X - r, -X + r, 6
    arc = [(cx + r * math.cos(math.radians(-90 + 90 * i / seg)), cy + r * math.sin(math.radians(-90 + 90 * i / seg))) for i in range(seg + 1)]
    p, top = [(-X, -X)] + arc + [(X, X), (-X, X)], g + n * h + 0.3
    rows = floors(g, n, h, 0.38, 0.24)
    def side(i, fr, L):
        if L < 1:
            if i == 3 or i == 4: b.grid(fr, L, 0, g, 1, [(0.05, g - 0.42)], pier=0.05, d=0.3, sp=0.06, pm=TRIM, doors=(0,))
            else: b.grid(fr, L, 0, g, 1, [(0.34, g - 0.42)], pier=0.05, d=0.26, sp=0.06, pm=TRIM)
            b.fbox(fr, -L / 2, L / 2, g - 0.12, g + 0.06, -0.1, 0.12, TRIM)
            return b.grid(fr, L, g + 0.06, top, 1, rows, pier=0.07, d=0.18, sill=None, ny=2)
        k = {0: 4, 7: 4, 8: 6, 9: 6}[i]
        b.shops(fr, L, g, k, doors=(1,) if i != 8 else (1, 4), awnings=(0, 2, 3) if i in (0, 7) else (2, 3) if i == 9 else (), end=0.4)
        b.grid(fr, L, g + 0.06, top, k, rows, pier=0.62, end=0.55, d=0.18, sill=TRIM, ny=2)
        for z in rows:  # lintels
            for q in range(k):
                pitch = (L - 1.1 + 0.62) / k; x = -L / 2 + 0.55 - 0.31 + pitch * (q + 0.5); w = pitch - 0.62
                b.fbox(fr, x - w / 2 - 0.08, x + w / 2 + 0.08, z[1], z[1] + 0.13, 0, 0.05, TRIM, skip='kb')
    b.walls(p, side)
    zs = g + 2 * h + 0.05
    b.sweep(p, [(0, zs), (0.08, zs + 0.04), (0.08, zs + 0.12), (0, zs + 0.16)], TRIM)
    # cornice, then a mansard
    b.sweep(p, [(0, top - 0.36), (0.07, top - 0.32), (0.07, top - 0.14), (0.3, top), (0.3, top + 0.12), (0.02, top + 0.18)], TRIM)
    b.sweep(p, [(0.02, top + 0.18), (-0.18, top + 0.62), (-0.36, top + 1.06), (-0.52, top + 1.5)], S)
    b.sweep(p, [(-0.52, top + 1.5), (-0.44, top + 1.52), (-0.44, top + 1.62), (-0.7, top + 1.64)], C); b.fill([offset(p, -0.7)], top + 1.64, ROOF)
    for fr, xs in ((Fr((0, -X + 0.16, 0), (0, -1, 0)), (-3.0, -1.55, -0.1)), (Fr((X - 0.16, 0, 0), (1, 0, 0)), (0.1, 1.55, 3.0)), (Fr((0, X - 0.16, 0), (0, 1, 0)), (-2.6, -0.85, 0.85, 2.6)), (Fr((-X + 0.16, 0, 0), (-1, 0, 0)), (-2.6, -0.85, 0.85, 2.6))):
        for x in xs: b.dormer(fr, x, top + 0.2, 0.86, 0.95, 0.5, 0.32, TRIM, C, TRIM, DARK)
    # turret
    R, z = 1.72, top + 0.18
    b.lathe(cx, cy, [(R + 0.12, z), (R + 0.12, z + 0.2), (R, z + 0.24), (R, z + 1.75)], 16, [TRIM, TRIM, MAIN])
    for i in range(10): b.proud_window(around(cx, cy, R - 0.03, 45 + (i - 4.5) * 36), H(0, z + 0.5, 0.56, 1.0, sur=0.09, ny=1), TRIM, DARK, wall_gap=0.05, out=0.08)
    z += 1.75
    b.lathe(cx, cy, [(R, z), (R + 0.26, z + 0.1), (R + 0.26, z + 0.22), (R - 0.02, z + 0.26)], 16, TRIM, sharp=20)
    b.lathe(cx, cy, [(R - 0.02, z + 0.26), (R - 0.02, z + 0.5), (1.5, z + 1.05), (1.0, z + 1.55), (0.46, z + 1.85), (0.3, z + 2.1)], 16, C)
    b.lathe(cx, cy, [(0.3, z + 2.1), (0.42, z + 2.14), (0.42, z + 2.22), (0.26, z + 2.24), (0.26, z + 2.62)], 8, [TRIM, TRIM, TRIM, 'Light'], sharp=20)
    b.lathe(cx, cy, [(0.4, z + 2.62), (0.12, z + 2.9), (0.04, z + 3.1), (0.02, z + 3.9), (0, z + 3.92)], 8, C)
    t = top + 1.64
    b.stair(-1.6, 1.9, t, 1.5, 1.3, 1.0, 0); b.skylight(0.9, 1.7, t, 1.1, 1.9); b.unit(-2.2, -1.3, t); b.vent(-0.4, 0.2, t); b.vent(-0.9, -1.9, t)
    for x, y in ((-3.1, 0.4), (1.9, 3.05)):
        b.box(x - 0.24, x + 0.24, y - 0.34, y + 0.34, t, t + 1.25, MAIN); b.sweep(rect(x - 0.24, x + 0.24, y - 0.34, y + 0.34), [(0, t + 1.1), (0.07, t + 1.14), (0.07, t + 1.3)], TRIM); b.fill([offset(rect(x - 0.24, x + 0.24, y - 0.34, y + 0.34), 0.07)], t + 1.3, DARK)
    return b


def wedge():
    """3: flatiron block, nose to the front."""
    b = K('#8f6a35')
    Y0, Y1, W, g, h, n = -3.45, 4.1, 3.95, 2.0, 1.36, 7
    nose = [(0.86 * math.sin(math.radians(a)), Y0 - 0.86 * math.cos(math.radians(a)) + 0.12) for a in (-72, -36, 0, 36, 72)]
    p, top = nose + [(W, Y1), (-W, Y1)], g + n * h + 0.3
    rows, mid = floors(g, n, h, 0.36, 0.22), g + (n - 2) * h
    def side(i, fr, L):
        if L < 1:
            b.grid(fr, L, 0, g, 1, [(0.05 if i in (1, 2) else 0.34, g - 0.42)], pier=0.06, d=0.26, sp=0.06, pm=TRIM, doors=(0,) if i in (1, 2) else ())
            b.fbox(fr, -L / 2, L / 2, g - 0.12, g + 0.06, -0.1, 0.12, TRIM)
            b.grid(fr, L, g + 0.06, g + h, 1, rows[:1], pier=0.07, d=0.18, pm=TRIM, ny=2); b.grid(fr, L, g + h, mid, 1, rows[1:-2], pier=0.07, d=0.18, ny=2)
            return b.grid(fr, L, mid, top, 1, rows[-2:], pier=0.07, d=0.18, pm=TRIM, ny=2)
        k = 8 if i in (4, 6) else 7
        b.shops(fr, L, g, k // 2 if i != 5 else 4, doors=(1,) if i != 5 else (0, 2), awnings=(0, 2, 3) if i != 5 else (), end=0.4)
        b.grid(fr, L, g + 0.06, g + h, k, rows[:1], pier=0.42, end=0.4, d=0.2, pm=TRIM, ny=2)
        b.grid(fr, L, g + h, mid, k, rows[1:-2], pier=0.42, end=0.4, d=0.2, sp=0.07, ny=2, sill=TRIM)
        b.grid(fr, L, mid, top, k, rows[-2:], pier=0.42, end=0.4, d=0.24, sp=0.1, pm=TRIM, sm=MAIN, ny=2)
    b.walls(p, side)
    for z in (g + h, mid): b.sweep(p, [(0, z - 0.06), (0.1, z - 0.02), (0.13, z + 0.08), (0, z + 0.16)], TRIM)
    b.roof(p, top, 'deep', 0.5, blocks=0.6)
    b.lathe(0, Y0 + 0.35, [(0.62, top), (0.62, top + 0.7), (0.72, top + 0.74), (0.72, top + 0.84), (0.3, top + 1.25), (0.05, top + 1.4)], 10, [TRIM, TRIM, TRIM, METAL, METAL], sharp=20)  # belvedere on the nose
    for a in (-60, 0, 60): b.proud_window(around(0, Y0 + 0.35, 0.6, a), H(0, top + 0.2, 0.34, 0.4, sur=0.05), TRIM, DARK, wall_gap=0.03, out=0.05)
    b.beam((0, Y0 + 0.35, top + 1.35), (0, Y0 + 0.35, top + 3.1), 0.05, METAL); b.cbox(0, Y0 + 0.35, top + 3.1, 0.12, 0.12, 0.12, 'Light')
    b.tank(1.9, 2.7, top, 0.85, 1.35, 1.1); b.stair(-1.6, 2.7, top, 1.7, 1.4, 1.2, 0); b.skylight(0, 0.4, top, 1.1, 1.9)
    b.unit(0.3, 2.9, top, 0.9, 0.8); b.vent(-0.9, 1.2, top); b.vent(1.3, 0.9, top); b.unit(0, -1.5, top, 0.7, 0.7, 0.5)
    return b


def deco():
    """4: stepped art-deco tower, 24 high."""
    b = K('#7c3f34', {METAL: DARK, WOOD: DARK}, Copper='#4b8b7a')
    C = 'Wall_Copper'
    def tier(x, y, z0, z1, n, k, rows, fin=0.45, pier=0.32, end=0.6, cy=0.0):
        p = rect(-x, x, cy - y, cy + y)
        def side(i, fr, L):
            b.grid(fr, L, z0, z1, n if i % 2 == 0 else k, rows, pier=pier, end=end, d=0.24, sp=0.13, sm=DARK, fm=METAL, top=fin)
        b.walls(p, side)
        b.fill([offset(p, -0.24)], z1, ROOF); b.sweep(p, [(-0.02, z1 - 0.1), (0.05, z1 - 0.06), (0.05, z1 + 0.1), (-0.24, z1 + 0.1), (-0.24, z1)], TRIM)
        for sx in (-1, 1):  # stepped corner blocks
            for sy in (-1, 1): b.cbox(sx * (x - 0.27), cy + sy * (y - 0.27), z1, 0.6, 0.6, fin + 0.35, MAIN, ch=0.06, top=TRIM)
        return p
    g, h = 2.3, 1.38
    p = rect(-4.1, 4.1, -4.1, 4.1)
    b.walls(p, lambda i, fr, L: b.shops(fr, L, g, 5, doors=(2,) if i != 2 else (0, 4), awnings=(0, 1, 3, 4) if i in (0, 1, 3) else (), end=0.6, blank=((0, 2),) if i == 2 else ()))
    tier(4.1, 4.1, g + 0.06, g + 3 * h, 5, 5, floors(g + 0.06, 3, h, 0.42, 0.2))
    z1 = g + 3 * h
    tier(3.3, 3.3, z1, z1 + 4 * h, 5, 5, floors(z1, 4, h, 0.5, 0.18), end=0.55)
    z2 = z1 + 4 * h
    tier(2.4, 2.4, z2, z2 + 4 * h, 3, 3, floors(z2, 4, h, 0.5, 0.18), end=0.6)
    z3 = z2 + 4 * h
    tier(1.6, 1.6, z3, z3 + 1.7, 2, 2, [(z3 + 0.45, z3 + 1.45)], end=0.5, pier=0.26)
    z4 = z3 + 1.7
    fr = Fr((0, -4.1, 0), (0, -1, 0))  # portal: stepped surround through two storeys
    for k, (w, t) in enumerate(((1.55, 4.0), (1.3, 4.35), (1.0, 4.7))):
        for s in (-1, 1): b.fbox(fr, *sorted((s * w, s * (w - 0.3))), 0, t, 0, 0.12 + 0.08 * k, TRIM, skip='kb')
    b.fbox(fr, -1.0, 1.0, 3.5, 4.55, 0, 0.12, TRIM); b.fbox(fr, -0.7, 0.7, 3.65, 4.4, 0.12, 0.16, C)
    b.fbox(fr, -1.05, 1.05, 2.0, 2.14, 0, 0.36, DARK, skip='k'); b.fbox(fr, -0.95, 0.95, 1.94, 2.0, 0.05, 0.32, 'Light', skip='k')
    # crown: stepped copper drum with lit slots, then the needle
    for i, (r, z0, z) in enumerate(((1.15, z4, z4 + 0.75), (0.85, z4 + 0.75, z4 + 1.45), (0.56, z4 + 1.45, z4 + 2.05))):
        b.lathe(0, 0, [(r, z0), (r, z), (r - 0.06, z + 0.08), (0.2, z + 0.08)], 8, [TRIM if i == 0 else C, C, C], smooth=False, a0=math.pi / 8)
        for a in range(0, 360, 45): b.fbox(around(0, 0, r * math.cos(math.pi / 8), a), -0.11, 0.11, z0 + 0.14, z - 0.1, 0, 0.03, 'Light')
    b.lathe(0, 0, [(0.3, z4 + 2.1), (0.2, z4 + 2.6), (0.05, z4 + 3.0)], 8, C); b.beam((0, 0, z4 + 2.9), (0, 0, 24.0), 0.05, METAL); b.cbox(0, 0, 23.98, 0.13, 0.13, 0.13, 'Light')
    b.unit(-3.6, 3.75, z1, 0.6, 0.5, 0.45); b.unit(2.85, 2.85, z2, 0.55, 0.5, 0.4); b.vent(3.75, 0.5, z1, 0.4); b.vent(3.75, -0.7, z1, 0.4); b.vent(-3.75, 1.2, z1, 0.4)
    for s in (-1, 1): b.planter(s * 2.3, -3.72, z1, 1.9, 0.42, 3, bush=0.22); b.planter(s * 3.72, 2.0, z1, 0.42, 1.6, 9, bush=0.22)
    return b


def bank():
    """5: limestone bank with a giant colonnade."""
    b = K('#6e4a3a', Copper='#4b8b7a')
    C = 'Wall_Copper'
    X, Yf, Yb, z0, z1 = 4.05, -3.0, 4.1, 0.75, 6.3
    pod = rect(-X - 0.1, X + 0.1, -4.12, Yb + 0.1)
    b.sweep(pod, [(0.12, 0), (0.12, 0.2), (0.04, 0.26), (0.04, 0.62), (0.1, 0.66), (0.1, z0), (0, z0)], TRIM); b.fill([pod], z0, TRIM)
    b.steps(Fr((0, -4.22, 0), (0, -1, 0)), 5.8, 2, 0.25, 0.18, TRIM); b.box(-0.75, 0.75, Yb + 0.2, Yb + 0.48, 0, z0 - 0.02, TRIM)
    # ante walls beside the porch and the wall behind it
    f = Fr((0, Yf, 0), (0, -1, 0))
    b.grid(f, 2 * X - 1.4, z0, z1, 5, [(z0 + 0.04, z0 + 2.7), (z0 + 3.2, z1 - 0.5)], pier=0.42, end=0.32, d=0.2, sp=0.03, nx=2, ny=2, doors=(1, 2, 3), dm='Wall_Copper')
    for s in (-1, 1):
        a, c = sorted((s * (X - 0.75), s * X)); q = rect(a, c, -4.0, Yf + 0.05)
        b.sweep(q, [(0, z0), (0, z1)], MAIN); b.sweep(q, [(0.0, z0), (0.07, z0), (0.07, z0 + 0.3), (0, z0 + 0.34)], TRIM); b.sweep(q, [(0, z1 - 0.3), (0.07, z1 - 0.24), (0.07, z1)], TRIM)
        x = (a + c) / 2; b.lathe(x, -4.0, [(0.0, 2.3), (0.13, 2.45), (0.16, 2.8), (0, 2.8)], 6, 'Light'); b.cbox(x, -4.05, 2.8, 0.34, 0.24, 0.07, DARK, bottom=True)
    for i in range(6): b.column(-2.7 + 1.08 * i, -3.72, z0, z1, 0.25, TRIM, 10)
    b.face([(-X, Yf, z1), (X, Yf, z1), (X, -4.0, z1), (-X, -4.0, z1)], TRIM)
    # sides and back: pilasters with tall windows
    rows = [(z0 + 0.45, z0 + 2.35), (z0 + 3.0, z1 - 0.55)]
    for o, n, w, k in (((X, (Yf + Yb) / 2, 0), (1, 0, 0), Yb - Yf, 5), ((0, Yb, 0), (0, 1, 0), 2 * X, 6), ((-X, (Yf + Yb) / 2, 0), (-1, 0, 0), Yb - Yf, 5)):
        fr = Fr(o, n)
        xs, bw = b.grid(fr, w, z0, z1, k, rows, pier=0.5, end=0.45, d=0.2, sp=0.05, nx=2, ny=2, sill=TRIM, doors=(2,) if k == 6 else ())
        for i in range(k + 1):
            x = max(-w / 2 + 0.2, min(w / 2 - 0.2, xs[0] - (xs[1] - xs[0]) / 2 + (xs[1] - xs[0]) * i))
            b.fbox(fr, x - 0.17, x + 0.17, z0 + 0.3, z1 - 0.25, 0, 0.09, TRIM, skip='kbt'); b.fbox(fr, x - 0.23, x + 0.23, z0, z0 + 0.3, 0, 0.13, TRIM, skip='kb'); b.fbox(fr, x - 0.23, x + 0.23, z1 - 0.25, z1, 0, 0.13, TRIM, skip='kt')
    # entablature and attic
    P = rect(-X, X, -4.05, Yb)
    b.sweep(P, [(0, z1), (0.08, z1), (0.08, z1 + 0.2), (0.12, z1 + 0.22), (0.12, z1 + 0.62), (0.3, z1 + 0.76), (0.42, z1 + 0.84), (0.42, z1 + 0.96), (-0.1, z1 + 1.02)], [TRIM, TRIM, TRIM, MAIN, TRIM, TRIM, TRIM, TRIM])
    b.dentils(P, z1 + 0.58, z1 + 0.74, 0.26, TRIM, 0.55, 0.22)
    A, za, zb = offset(P, -0.3), z1 + 0.98, z1 + 2.5
    b.fill([offset(P, -0.1)], z1 + 1.02, TRIM)
    b.walls(A, lambda i, fr, L: b.grid(fr, L, za, zb, 7, [(za + 0.42, zb - 0.3)], pier=0.5, end=0.5, d=0.16, sp=0.02, sill=TRIM))
    b.roof(A, zb, 'thin', 0.36)
    for x in (-1.9, 1.9): b.box(x - 0.55, x + 0.55, -4.0, -3.62, zb + 0.1, zb + 0.75, TRIM)
    # banking hall skylight: copper hip with glass, and roof kit
    e = rect(-1.7, 1.7, -0.9, 2.3)
    b.sweep(e, [(0, zb), (0, zb + 0.45), (0.1, zb + 0.48), (0.1, zb + 0.58)], TRIM)
    E = [(x, y, zb + 0.58) for x, y in offset(e, 0.1)]; T = [(x, y, zb + 1.5) for x, y in offset(e, -1.05)]
    for i in range(4):
        a, c, d, u = map(Vector, (E[i], E[(i + 1) % 4], T[(i + 1) % 4], T[i])); b.face([a, c, d, u], C)
        nr = (c - a).cross(u - a).normalized() * 0.035; num = b.light()
        for k in range(4):
            s, t = k / 4 + 0.025, (k + 1) / 4 - 0.025; f2 = lambda v, w: a.lerp(c, v).lerp(u.lerp(d, v), w) + nr
            b.pane([f2(s, 0.08), f2(t, 0.08), f2(t, 0.92), f2(s, 0.92)], num)
    b.fill([[(x, y) for x, y, _ in T]], zb + 1.5, C); b.lathe(0, 0.7, [(0.16, zb + 1.5), (0.16, zb + 1.75), (0.3, zb + 1.78), (0, zb + 2.0)], 8, C, sharp=20)
    b.stair(-2.7, -2.3, zb, 1.2, 1.2, 1.0, 2); b.unit(2.6, 3.0, zb); b.unit(2.6, -2.2, zb, 1.1, 0.9); b.vent(-2.8, 1.0, zb); b.vent(-2.7, 2.9, zb)
    b.lathe(0, -3.72, [(0.06, zb + 0.46), (0.03, zb + 2.6), (0, zb + 2.62)], 6, METAL)
    for q in (1, -1):
        fl = [(0.02, -3.72, zb + 1.9), (1.0, -3.8, zb + 1.85), (1.0, -3.8, zb + 2.4), (0.02, -3.72, zb + 2.5)]; b.face(fl[::q], AWN)
    return b


MAKE = {1: loft, 2: corner, 3: wedge, 4: deco, 5: bank}
if __name__ == '__main__':
    for k in sys.argv[sys.argv.index('--') + 1:]:
        MAKE[int(k)]().export(f'office-{k}')
