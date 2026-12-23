"""Web proxy: the customs house. Two pavilions, a colonnade between them, a drum and a copper dome."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mathutils import Vector
from lib_edge import B, Fr, H, around, offset, pal, rect, row, spread

b = B(pal('Trim', 'Copper', 'Slate', 'Dark', 'Timber', 'Brass', Stone='#b3a281'))
S, T, C, L, D, W, G = ('Wall_' + n for n in ('Stone', 'Trim', 'Copper', 'Slate', 'Dark', 'Timber', 'Brass'))
kw = dict(smat=T, fmat=D)

# --- paving, podium and the front stair
b.prism(rect(-5.95, 5.95, -5.95, 5.4), 0, 0.15, S, ch=0.04)
X, Y0, Y1, PX, PY, CY = 5.5, -3.0, 4.6, 3.55, -4.7, -4.28
plan = [(-X, PY), (-PX, PY), (-PX, PY + 0.12), (PX, PY + 0.12), (PX, PY), (X, PY), (X, Y1), (-X, Y1)]
b.sweep(plan, [(0.16, 0.15), (0.16, 0.36), (0.1, 0.4), (0.1, 0.72), (0.18, 0.76), (0.18, 0.88), (0.12, 0.92)], [S, S, S, T, T, T])
b.fill([offset(plan, 0.12)], 0.92, S)
b.steps(Fr((0, PY + 0.02, 0.15), (0, -1, 0)), 6.6, 4, 0.19, 0.28, T)
for s in (-1, 1):
    x = s * 3.62
    b.prism(rect(x - 0.3, x + 0.3, -5.86, PY), 0.15, 0.8, S); b.prism(offset(rect(x - 0.3, x + 0.3, -5.86, PY), 0.05), 0.8, 0.95, T, bottom=True)
    b.lathe(x, -5.5, [(0.13, 0.95), (0.13, 1.1), (0.05, 1.22), (0.05, 2.1)], 8, D); b.lantern(x, -5.5, 2.1, s=0.34, h=0.42)

# --- body: rusticated ground floor, tall piano nobile
z0, zf, z1 = 0.92, 3.05, 5.2
low = lambda xs: row(xs, z0 + 0.42, 0.7, 1.3, ny=2, sur=0.11)
high = lambda xs: row(xs, zf + 0.42, 0.7, 1.45, ny=2, sur=0.11)
def hoods(fr, xs, rich=True):
    for i, x in enumerate(xs):
        z = zf + 0.42 + 1.45 + 0.11
        b.fbox(fr, x - 0.56, x + 0.56, z, z + 0.08, 0, 0.2, T)
        if rich and i % 2 == 0: b.extrude(fr, [(x - 0.56, z + 0.08), (x + 0.56, z + 0.08), (x, z + 0.32)], 0, 0.17, T)
def walls(fr, w, xl, xh, doors=()):
    b.facade(fr, w, zf - z0, low(xl) + list(doors), S, b0=z0, **kw)
    b.facade(fr, w, z1 - zf, high(xh), S, b0=zf, **kw)
    hoods(fr, xh)
yc, D2 = (PY + Y1) / 2, Y1 - PY
sx, bx = spread(6, 1.46), spread(7, 1.46)
walls(Fr((X, yc, 0), (1, 0, 0)), D2, sx, sx); walls(Fr((-X, yc, 0), (-1, 0, 0)), D2, sx, sx); walls(Fr((0, Y1, 0), (0, 1, 0)), 2 * X, bx, bx)
pw = X - PX
for s in (-1, 1):
    fr = Fr((s * (X + PX) / 2, PY, 0), (0, -1, 0))
    walls(fr, pw, [0], [0])
    n = Fr((s * PX, (PY + Y0) / 2, 0), (-s, 0, 0))
    b.facade(n, Y0 - PY, z1 - z0, row([0], z0 + 0.5, 0.6, 1.3, sur=0.09) + row([0], zf + 0.42, 0.6, 1.3, sur=0.09), S, b0=z0, **kw)
    b.quoins(*sorted((s * PX, s * X)), PY, PY + 2, z0, z1, T, h=0.43, a=0.44, b=0.28, out=0.06, corners='01')
b.quoins(-X, X, PY, Y1, z0, z1, T, h=0.43, a=0.44, b=0.28, out=0.06, corners='23')
fr = Fr((0, Y0, 0), (0, -1, 0))  # wall behind the columns: doors below, arched windows above
bays = spread(5, 1.2)
b.facade(fr, 2 * PX, z1 - z0, [H(x, z0 + 0.02, 0.86, 1.85, 'r', sur=0.12, sill=False, kind='door', nx=2, seg=6) for x in bays[1:4]]
         + row([-2.9, bays[0], bays[4], 2.9][1:3], z0 + 0.5, 0.74, 1.37, 'r', sur=0.12, seg=6) + row(bays, zf + 0.35, 0.76, 1.5, 'r', sur=0.1, seg=6), S, b0=z0, **kw)
for i in range(6):
    b.column(-3.0 + 1.2 * i, CY, z0, z1, 0.21, T, 10)
for z in (zf - 0.08,):  # belt course around the outside
    b.sweep([(-X, PY), (-PX, PY), (-PX, Y0), (PX, Y0), (PX, PY), (X, PY), (X, Y1), (-X, Y1)], [(0, z), (0.09, z + 0.04), (0.09, z + 0.15), (0, z + 0.2)], T)
for x in (-1.8, -0.6, 0.6, 1.8): b.cbox(x, (CY + Y0) / 2 - 0.2, z1 - 0.36, 0.2, 0.2, 0.26, 'Light', bottom=True)
b.face([(-PX, Y0, z1), (PX, Y0, z1), (PX, PY + 0.12, z1), (-PX, PY + 0.12, z1)], T)  # colonnade ceiling

# --- entablature, balustrade, pediment
b.sweep(plan, [(0, z1), (0.05, z1), (0.05, z1 + 0.22), (0.09, z1 + 0.24), (0.09, z1 + 0.5)], [T, T, T, S])
b.dentils(plan, z1 + 0.5, z1 + 0.62, 0.24, T, 0.42, 0.18)
b.sweep(plan, [(0.09, z1 + 0.5), (0.12, z1 + 0.62), (0.3, z1 + 0.64), (0.4, z1 + 0.76), (0.4, z1 + 0.86), (0.1, z1 + 0.92)], T)
zr = z1 + 0.92
b.fill([offset(plan, 0.1)], zr, L)
corners = [(-X + 0.05, PY + 0.05), (-PX, PY + 0.05), (PX, PY + 0.05), (X - 0.05, PY + 0.05), (X - 0.05, yc), (X - 0.05, Y1 - 0.05), (0, Y1 - 0.05), (-X + 0.05, Y1 - 0.05), (-X + 0.05, yc)]
for i, (p, q) in enumerate(zip(corners, corners[1:] + corners[:1])):
    if i != 1: b.balustrade(p, q, zr, T, h=0.6, step=0.4)
for i, (x, y) in enumerate(corners):
    b.cbox(x, y, zr, 0.4, 0.4, 0.68, T, ch=0.04)
    if i in (0, 1, 2, 3, 5, 7): b.lathe(x, y, [(0.08, zr + 0.68), (0.06, zr + 0.78), (0.17, zr + 0.98), (0.18, zr + 1.06), (0.05, zr + 1.16), (0, zr + 1.3)], 8, T)
fr = Fr((0, PY + 0.02, 0), (0, -1, 0))
hw, pr = PX - 0.25, 1.25
b.extrude(fr, [(-hw, zr), (hw, zr), (0, zr + pr)], -1.2, 0.02, S)
for s in (-1, 1):  # raking cornice
    p, q = fr.p(s * (hw + 0.02), zr + 0.08, -0.4), fr.p(0, zr + pr + 0.13, -0.4)
    b.beam(p + Vector((0, -0.52, 0)), q + Vector((0, -0.52, 0)), 0.24, T, 0.16, caps=True)
    b.beam(p + Vector((0, 0.2, -0.03)), q + Vector((0, 0.2, -0.03)), 1.2, L, 0.1, caps=True)
    b.beam(p + Vector((0, -0.05, -0.12)), q + Vector((0, -0.05, -0.12)), 0.98, T, 0.1)
b.clock(fr, 0, zr + 0.5, 0.34, G, D, 0.03, 16)

for sx_ in (-1, 1):  # roof lanterns and chimneys
    for y in (0.55,):
        x0, x1, ya, yb = sorted((sx_ * 3.55, sx_ * 4.75)) + [y - 1.6, y + 1.6]
        b.prism(rect(x0, x1, ya, yb), zr, zr + 0.3, T, cap=False)
        xm, zt = (x0 + x1) / 2, zr + 0.85
        for q in (((x1, ya), (x1, yb)), ((x0, yb), (x0, ya))):
            (ax, ay), (cx_, cy_) = q
            b.face([(ax, ay, zr + 0.3), (cx_, cy_, zr + 0.3), (xm, cy_, zt), (xm, ay, zt)], D)
            nx = (1 if ax > xm else -1) * 0.03
            for i in range(4):
                f = lambda t, h: (ax + (xm - ax) * h + nx, ay + (cy_ - ay) * t, zr + 0.3 + 0.55 * h + 0.03)
                t0, t1 = i / 4 + 0.02, (i + 1) / 4 - 0.02
                b.pane([f(t0, 0.08), f(t1, 0.08), f(t1, 0.92), f(t0, 0.92)])
        b.face([(x0, ya, zr + 0.3), (x1, ya, zr + 0.3), (xm, ya, zt)], T); b.face([(x1, yb, zr + 0.3), (x0, yb, zr + 0.3), (xm, yb, zt)], T)
    cxx = sx_ * 4.2
    b.box(cxx - 0.3, cxx + 0.3, 3.3, 3.8, zr, zr + 1.5, S); b.sweep(rect(cxx - 0.3, cxx + 0.3, 3.3, 3.8), [(0, zr + 1.35), (0.1, zr + 1.42), (0.1, zr + 1.6), (0, zr + 1.66)], T); b.fill([rect(cxx - 0.3, cxx + 0.3, 3.3, 3.8)], zr + 1.66, T)

# --- drum, dome and lantern
cy = 0.55
b.prism(rect(-3.0, 3.0, cy - 3.0, cy + 3.0), zr, zr + 0.75, S); b.sweep(rect(-3.0, 3.0, cy - 3.0, cy + 3.0), [(0, zr + 0.6), (0.1, zr + 0.64), (0.1, zr + 0.76), (0, zr + 0.8)], T); b.fill([rect(-3.0, 3.0, cy - 3.0, cy + 3.0)], zr + 0.8, L)
zd = zr + 0.8
b.lathe(0, cy, [(2.85, zd), (2.85, zd + 0.22), (2.72, zd + 0.3), (2.5, zd + 0.3), (2.5, zd + 2.35)], 32, [T, T, T, S])
for i in range(12):
    a = i * 30
    b.proud_window(around(0, cy, 2.47, a), H(0, zd + 0.62, 0.66, 1.42, 'r', sur=0.1, seg=6, head=False), T, D, wall_gap=0.12, out=0.09)
    f = around(0, cy, 2.44, a + 15)
    b.fbox(f, -0.17, 0.17, zd + 0.3, zd + 2.35, 0, 0.24, T, skip='kbt'); b.fbox(f, -0.23, 0.23, zd + 0.3, zd + 0.46, 0, 0.3, T, skip='kb'); b.fbox(f, -0.23, 0.23, zd + 2.14, zd + 2.36, 0, 0.3, T, skip='kt')
ze = zd + 2.35
b.lathe(0, cy, [(2.45, ze), (2.78, ze), (2.78, ze + 0.2), (2.98, ze + 0.28), (3.02, ze + 0.42), (2.75, ze + 0.48), (2.62, ze + 0.48), (2.62, ze + 0.72), (2.5, ze + 0.76)], 32, T)
R, zb = 2.5, ze + 0.76
arc = [(R * math.cos(math.radians(t)), zb + R * 1.02 * math.sin(math.radians(t))) for t in (0, 13, 26, 39, 52, 64, 75)]
b.lathe(0, cy, arc, 32, C)
for i in range(16):
    a = 2 * math.pi * i / 16
    for (r0, h0), (r1, h1) in zip(arc, arc[1:]):
        b.beam((r0 * math.cos(a), cy + r0 * math.sin(a), h0), (r1 * math.cos(a), cy + r1 * math.sin(a), h1), 0.1, C, 0.09)
zt = arc[-1][1]
b.lathe(0, cy, [(0.72, zt - 0.1), (0.86, zt), (0.86, zt + 0.14), (0.4, zt + 0.16)], 16, T)
b.lathe(0, cy, [(0.4, zt + 0.16), (0.4, zt + 1.16)], 12, 'Light')
for i in range(8):
    a = 2 * math.pi * (i + 0.5) / 8
    b.cbox(0.62 * math.cos(a), cy + 0.62 * math.sin(a), zt + 0.14, 0.13, 0.13, 1.02, T, math.degrees(a))
b.lathe(0, cy, [(0.4, zt + 1.14), (0.8, zt + 1.16), (0.84, zt + 1.3), (0.66, zt + 1.36), (0.6, zt + 1.6), (0.38, zt + 1.84), (0.1, zt + 1.96)], 16, [T, T, T, C, C, C])
b.lathe(0, cy, [(0.1, zt + 1.96), (0.05, zt + 2.2), (0.15, zt + 2.34), (0.03, zt + 2.48), (0, zt + 3.0)], 8, G)
b.export('proxy')
