"""Mail gateway: the harbor post office, its clock tower, loading dock and slewing crane."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import B, Fr, H, offset, pal, rect, row, spread

b = B(pal('Stone', 'Trim', 'Brick', 'Copper', 'Dark', 'Timber', 'Ochre', 'Red'))
S, T, K, C, D, W, O, R = ('Wall_' + n for n in ('Stone', 'Trim', 'Brick', 'Copper', 'Dark', 'Timber', 'Ochre', 'Red'))
kw = dict(smat=T, fmat=D)

# --- paving
b.prism(rect(-5.95, 5.95, -5.95, 5.6), 0, 0.2, S, ch=0.05)
b.sweep(rect(-5.95, 5.95, -5.95, 5.6), [(0.0, 0.0), (0.03, 0.02), (0.03, 0.12), (0, 0.14)], T)

# --- the hall: stone ground floor, brick upper floor, steep copper roof
x0, x1, y0, y1 = -5.4, 5.4, -2.3, 4.9
hall = rect(x0, x1, y0, y1)
b.sweep(hall, [(0.14, 0.2), (0.14, 0.55), (0.06, 0.65), (0, 0.65)], S)
right = [2.4, 3.4, 4.4]
arch = lambda xs, key=False: row(xs, 1.0, 0.74, 1.95, 'r', sur=0.12, key=key, seg=6)
upper = lambda xs: row(xs, 3.62, 0.66, 1.16, 's', ny=2, sur=0.1, key=False)
docks = [H(-x, 1.0, 0.76, 1.85, 'r', sur=0.13, sill=False, kind='door', seg=6) for x in right]
side = spread(5, 1.27)
back = spread(6, 1.62)
b.block(x0, x1, y0, y1, 0.65, 3.15, dict(f=arch(right, True) + docks, r=arch(side), l=arch(side), k=arch(back)), S, **kw)
b.block(x0, x1, y0, y1, 3.15, 5.15, dict(f=upper(right + [-x for x in right]), r=upper(side), l=upper(side), k=upper(back)), K, **kw)
b.sweep(hall, [(0, 3.05), (0.1, 3.1), (0.1, 3.22), (0.05, 3.3), (0, 3.3)], T)
b.sweep(hall, [(0, 5.05), (0.07, 5.08), (0.07, 5.2)], T)
b.dentils(hall, 5.2, 5.34, 0.16, T, 0.5, 0.18)
b.sweep(hall, [(0.0, 5.2), (0.02, 5.34), (0.22, 5.36), (0.3, 5.46), (0.3, 5.56), (0.24, 5.56)], T)
b.quoins(x0, x1, y0, y1, 0.66, 3.05, T, h=0.48, a=0.42, b=0.26, out=0.05)
b.quoins(x0, x1, y0, y1, 3.3, 5.05, T, h=0.4, a=0.36, b=0.22, out=0.05)
top = b.hip(x0, x1, y0, y1, 5.56, 4.1, 2.3, C, C, over=0.24, seam=0.72, soffit=T)
for fr, xs in ((Fr((0, y0 + 0.28, 0), (0, -1, 0)), (-3.7, -2.4, 2.4, 3.7)), (Fr((0, y1 - 0.28, 0), (0, 1, 0)), (-3, 0, 3))):
    for x in xs:
        b.dormer(fr, x, 6.0, 0.95, 1.1, 1.75, 0.5, T, C, T, D)
for s, x in ((1, x1 - 0.2), (-1, x0 + 0.2)):
    for y in (-0.9, 0.9):
        b.dormer(Fr((x, 1.3, 0), (s, 0, 0)), y, 6.0, 0.95, 1.1, 1.2, 0.5, T, C, T, D)
for x in (-2.6, 2.6):  # ridge chimneys
    b.box(x - 0.42, x + 0.42, 1.7, 2.3, 8.0, 10.1, K); b.sweep(rect(x - 0.42, x + 0.42, 1.7, 2.3), [(0, 9.75), (0.1, 9.82), (0.1, 10.05), (0, 10.12)], T); b.fill([rect(x - 0.42, x + 0.42, 1.7, 2.3)], 10.12, T)
    for q in (-0.2, 0.2): b.lathe(x + q, 2.0, [(0.12, 10.12), (0.09, 10.42), (0, 10.36)], 8, R)

# --- clock tower
t = 1.7
ty0, ty1 = -4.05, -0.65
tw = rect(-t, t, ty0, ty1)
b.sweep(tw, [(0.16, 0.2), (0.16, 0.55), (0.06, 0.68), (0, 0.68)], S)
portal = H(0, 0.68, 1.3, 2.15, 'r', sur=0.0, sill=False, kind='door', dmat=R, seg=10, depth=0.35)
pair = lambda z, h=1.2: row((-0.55, 0.55), z, 0.62, h, 'r', sur=0.1, seg=6, head=False)
tri = lambda z: row((-0.92, 0, 0.92), z, 0.56, 1.35, 'r', sur=0.09, seg=6, head=False)
b.block(-t, t, ty0, ty1, 0.65, 3.15, dict(f=[portal]), S, skip='k', **kw)
b.block(-t, t, ty0, ty1, 3.15, 9.0, dict(f=pair(3.72) + pair(5.55) + tri(7.25), r=pair(6.0) + tri(7.55), l=pair(6.0) + tri(7.55), k=tri(7.55)), K, **kw)
for z in (3.05, 5.05, 8.95):
    b.sweep(tw, [(0, z), (0.11, z + 0.05), (0.11, z + 0.17), (0.05, z + 0.26), (0, z + 0.26)], T)
b.quoins(-t, t, ty0, ty1, 3.32, 5.04, T, h=0.4, a=0.36, b=0.22, out=0.05, corners='01')
b.quoins(-t, t, ty0, ty1, 5.34, 8.94, T, h=0.4, a=0.36, b=0.22, out=0.05)
f = Fr((0, ty0, 0), (0, -1, 0))  # portal: columns, entablature, balcony
for s in (-1, 1):
    b.column(s * 0.98, ty0 - 0.38, 0.55, 2.95, 0.14, T, 8)
    b.cbox(s * 0.98, ty0 - 0.38, 0.2, 0.5, 0.5, 0.35, S)
b.fbox(f, -1.35, 1.35, 2.95, 3.22, 0, 0.66, T); b.fbox(f, -1.45, 1.45, 3.22, 3.34, 0, 0.76, T)
b.balustrade((-1.35, ty0 - 0.62), (1.35, ty0 - 0.62), 3.34, T, h=0.42, step=0.24)
b.extrude(f, [(-0.65 - 0.14, 0.68), (-0.65, 0.68), (-0.65, 2.18), (-0.79, 2.18)], 0, 0.06, T); b.extrude(f, [(0.65, 0.68), (0.79, 0.68), (0.79, 2.18), (0.65, 2.18)], 0, 0.06, T)
b.steps(Fr((0, ty0 - 0.66, 0.2), (0, -1, 0)), 2.6, 2, 0.17, 0.3, T); b.box(-1.3, 1.3, ty0 - 0.66, ty0, 0.2, 0.55, T)
b.lantern(0, ty0 - 0.4, 2.42, s=0.26, h=0.3); b.beam((0, ty0 - 0.4, 2.85), (0, ty0 - 0.4, 2.96), 0.03, D)
u = 1.78  # clock stage
cl = rect(-u, u, ty0 - 0.08, ty1 + 0.08)
b.block(-u, u, ty0 - 0.08, ty1 + 0.08, 9.2, 11.6, {}, S)
yc = (ty0 + ty1) / 2
for n, o in (((0, -1, 0), (0, ty0 - 0.08, 0)), ((1, 0, 0), (u, yc, 0)), ((0, 1, 0), (0, ty1 + 0.08, 0)), ((-1, 0, 0), (-u, yc, 0))):
    g = Fr(o, n)
    b.clock(g, 0, 10.4, 0.92, T, D, 0.02, 18)
    for s in (-1, 1): b.fbox(g, s * 1.56 - 0.22, s * 1.56 + 0.22, 9.2, 11.6, 0, 0.09, T, skip='kbt')
b.dentils(cl, 11.6, 11.74, 0.2, T, 0.38, 0.16)
b.sweep(cl, [(0, 11.5), (0.1, 11.54), (0.1, 11.6), (0.02, 11.74), (0.26, 11.76), (0.36, 11.88), (0.36, 12.0), (0.2, 12.06)], T)
b.fill([offset(cl, 0.2)], 12.06, T)
sq = lambda r, z: (r * math.sqrt(2), z)
b.lathe(0, yc, [sq(1.84, 12.06), sq(1.56, 12.32), sq(1.3, 12.72), sq(0.86, 13.7), sq(0.62, 14.05)], 4, C, smooth=False, a0=math.pi / 4)
for i in range(4):  # hips of the spire
    a = math.pi / 4 + i * math.pi / 2; d = (math.cos(a), math.sin(a)); pr = [sq(1.84, 12.08), sq(1.56, 12.34), sq(1.3, 12.74), sq(0.86, 13.72), sq(0.62, 14.07)]
    for (r0, z0), (r1, z1) in zip(pr, pr[1:]): b.beam((d[0] * r0, yc + d[1] * r0, z0), (d[0] * r1, yc + d[1] * r1, z1), 0.1, C)
    x, y = (-1, 1, 1, -1)[i] * 1.82, yc + (-1, -1, 1, 1)[i] * 1.82
    b.cbox(x, y, 12.0, 0.34, 0.34, 0.42, T, ch=0.05); b.lathe(x, y, [(0.2, 12.42), (0.06, 12.95), (0, 13.05)], 4, C, smooth=False, a0=math.pi / 4)
for nx, ny in ((0, -1), (1, 0), (0, 1), (-1, 0)):  # louvred lucarnes on the spire
    b.dormer(Fr((nx * 1.38, yc + ny * 1.38, 0), (nx, ny, 0)), 0, 12.45, 0.72, 0.62, 0.9, 0.38, T, C, T, D)
b.cbox(0, yc, 14.05, 1.36, 1.36, 0.1, T, bottom=True)
for x in (-0.5, 0.5):
    for y in (-0.5, 0.5): b.cbox(x, yc + y, 14.15, 0.12, 0.12, 0.62, T)
b.cbox(0, yc, 14.15, 0.5, 0.5, 0.6, 'Light'); b.cbox(0, yc, 14.77, 1.3, 1.3, 0.09, T, bottom=True)
b.lathe(0, yc, [sq(0.62, 14.86), sq(0.3, 15.2), sq(0.05, 16.0)], 4, C, smooth=False, a0=math.pi / 4)
b.beam((0, yc, 15.9), (0, yc, 16.5), 0.05, D, caps=True); b.beam((-0.3, yc, 16.25), (0.34, yc, 16.25), 0.05, D, caps=True)

# --- loading dock with a glazed canopy, left of the tower
dx0, dx1, dy0 = -5.75, -2.05, -5.6
b.prism(rect(dx0, dx1, dy0, y0), 0.2, 0.95, S); b.sweep(rect(dx0, dx1, dy0, y0), [(0, 0.82), (0.07, 0.84), (0.07, 0.94), (0.03, 0.98)], T); b.fill([offset(rect(dx0, dx1, dy0, y0), 0.03)], 0.98, S)
for x in (-5.0, -4.2, -3.4, -2.6): b.box(x - 0.07, x + 0.07, dy0 - 0.12, dy0, 0.25, 0.85, W, skip='bk')
f = Fr((0, y0, 0), (0, -1, 0))
b.shingle((-5.55, y0 - 1.55, 2.95), (-1.8, y0 - 1.55, 2.95), (-1.8, y0 - 0.02, 3.4), (-5.55, y0 - 0.02, 3.4), 4, C, 0.05)
b.face([(-5.55, y0 - 1.55, 2.93), (-5.55, y0, 3.38), (-1.8, y0, 3.38), (-1.8, y0 - 1.55, 2.93)], W)
b.box(-5.6, -1.75, y0 - 1.62, y0 - 1.5, 2.8, 3.02, T, skip='')
for x in (-5.35, -4.13, -2.95):
    b.beam((x, y0 - 1.45, 0.98), (x, y0 - 1.45, 2.85), 0.1, D); b.beam((x, y0 - 1.45, 2.3), (x, y0 - 0.9, 2.95), 0.07, D)
for x in (-4.75, -3.55): b.cbox(x, y0 - 1.3, 2.62, 0.18, 0.18, 0.2, 'Light', bottom=True)
b.crate(-2.6, -4.6, 0.98, 0.62, W, T); b.crate(-2.55, -4.65, 1.6, 0.4, W, T, 12); b.crate(-3.35, -4.7, 0.98, 0.5, W, O, 8); b.crate(-3.1, -5.2, 0.98, 0.42, R, T, -14)
# --- crane
cx, cy = -4.85, -4.85
b.lathe(cx, cy, [(0.55, 0.98), (0.5, 1.1), (0.42, 1.12), (0.36, 1.75), (0.5, 1.8), (0.5, 1.92), (0, 1.92)], 12, D)
b.cbox(cx, cy, 1.92, 1.25, 0.8, 0.14, D, bottom=True)
b.cbox(cx - 0.42, cy, 2.06, 0.42, 0.74, 0.5, D, ch=0.05)
b.block(cx - 0.18, cx + 0.42, cy + 0.02, cy + 0.42, 2.06, 3.0, dict(f=[H(0, 2.4, 0.42, 0.45, sur=0)], r=[H(0, 2.4, 0.3, 0.45, sur=0)], k=[H(0, 2.4, 0.42, 0.45, sur=0)]), O, depth=0.03, fmat=D)
b.cbox(cx + 0.12, cy + 0.22, 3.0, 0.7, 0.5, 0.07, D, bottom=True)
tip = (cx + 2.55, cy - 0.2, 5.3)
b.truss((cx + 0.35, cy - 0.2, 2.15), tip, 0.36, 7, O, 0.065, 0.45)
apex = (cx - 0.35, cy - 0.2, 3.75)
for y in (-0.16, 0.16): b.beam((cx + 0.05, cy - 0.2 + y, 2.06), apex, 0.07, O); b.beam((cx - 0.55, cy - 0.2 + y, 2.5), apex, 0.07, O)
b.beam(apex, tip, 0.03, D); b.beam((cx - 0.55, cy - 0.2, 2.5), apex, 0.03, D)
b.lathe(tip[0], tip[1], [(0, 5.2), (0.13, 5.24), (0.13, 5.36), (0, 5.4)], 8, D)
b.beam(tip, (tip[0], tip[1], 3.5), 0.03, D); b.box(tip[0] - 0.05, tip[0] + 0.05, tip[1] - 0.05, tip[1] + 0.05, 3.35, 3.52, D, skip='')
for s in (-1, 1): b.beam((tip[0], tip[1], 3.38), (tip[0] + s * 0.24, tip[1], 3.0), 0.025, D)
b.crate(tip[0], tip[1], 2.45, 0.55, W, O); b.face([(tip[0] - 0.27, tip[1] - 0.27, 2.45), (tip[0] - 0.27, tip[1] + 0.27, 2.45), (tip[0] + 0.27, tip[1] + 0.27, 2.45), (tip[0] + 0.27, tip[1] - 0.27, 2.45)], W)

# --- forecourt
for x in (2.35, 5.3): b.lamp_post(x, -5.2, 0.2, 1.6)
for x in (3.2, 3.62): b.lathe(x, -3.0, [(0.17, 0.2), (0.17, 0.3), (0.14, 0.32), (0.14, 0.95), (0.18, 0.98), (0.18, 1.04), (0.0, 1.16)], 10, R)
b.box(3.9, 5.0, -4.6, -4.25, 0.45, 0.53, W, skip=''); b.box(4.0, 4.12, -4.55, -4.3, 0.2, 0.45, D); b.box(4.78, 4.9, -4.55, -4.3, 0.2, 0.45, D)
b.export('mail')
