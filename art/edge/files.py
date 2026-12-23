"""File server: the records hall. Brick bays under a sawtooth north-light roof, boiler house and chimney."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mathutils import Vector
from lib_edge import B, Fr, H, around, offset, pal, rect, row, spread

b = B(pal('Brick', 'Trim', 'Slate', 'Dark', 'Timber', 'Steel', 'Ochre', Paving='#7d756a'))
K, T, L, D, W, M, O, Q = ('Wall_' + n for n in ('Brick', 'Trim', 'Slate', 'Dark', 'Timber', 'Steel', 'Ochre', 'Paving'))
kw = dict(smat=T, fmat=M)
g = 0.2
b.share = True  # one light per window opening
b.prism(rect(-7.95, 7.95, -7.6, 7.7), 0, g, Q, ch=0.05)

X, Y0, Y1, eave, N = 7.4, -5.3, 4.5, 5.1, 5
P = 2 * X / N
low, high, lean = 5.35, 7.45, 0.45

# --- long walls; the front and back rise into the sawtooth
b.sweep(rect(-X, X, Y0, Y1), [(0.2, g), (0.2, g + 0.5), (0.1, g + 0.62)], T)
tall = lambda xs: row(xs, 1.15, 0.86, 3.3, 'r', ny=2, sur=0.1, seg=6, key=False)
centers = [-X + P * (i + 0.5) for i in range(N)]
zig = [(-X, g), (X, g)]
for i in reversed(range(N)):
    xr = -X + P * (i + 1)
    zig += [(xr, low), (xr - lean, high)]
zig += [(-X, low)]
zigb = [(-x, y) for x, y in reversed(zig)]
gable = lambda s: [H(s * (c + 0.55), 5.62, 0.62, 0.95, 'r', sur=0.09, seg=6, head=False, sill=True) for c in centers]
bay = lambda c: tall((c - 0.58, c + 0.58))
front = [h for i in (0, 1, 3) for h in bay(centers[i])]
front += [H(centers[4], 1.0, 1.7, 2.5, 's', sur=0.14, sill=False, kind='door', nx=4, dmat=O, depth=0.25), *row((centers[4] - 0.62, centers[4], centers[4] + 0.62), 4.05, 0.5, 0.6, sur=0)]
b.facade(Fr((0, Y0, 0), (0, -1, 0)), 0, 0, front + gable(1), K, outline=zig, **kw)
b.facade(Fr((0, Y1, 0), (0, 1, 0)), 0, 0, [h for i in (0, 1, 2) for h in bay(-centers[i])] + row((-2.45, -3.45), 3.95, 0.66, 0.8, sur=0.09) + gable(-1), K, outline=zigb, **kw)
D2, yc = Y1 - Y0, (Y0 + Y1) / 2
sb = spread(4, D2 / 4)
for s in (-1, 1):
    fr = Fr((s * X, yc, 0), (s, 0, 0))
    b.facade(fr, D2, low - g, [h for c in sb for h in bay(c)], K, b0=g, **kw)
    for y in [-D2 / 2 + 0.24] + [c + D2 / 8 for c in sb[:3]] + [D2 / 2 - 0.24]:
        b.fbox(fr, y - 0.24, y + 0.24, g, eave - 0.1, 0, 0.17, K, skip='kbt'); b.fbox(fr, y - 0.29, y + 0.29, eave - 0.24, eave - 0.04, 0, 0.23, T); b.fbox(fr, y - 0.29, y + 0.29, g, g + 0.72, 0, 0.26, T, skip='kb')
    b.fbox(fr, -D2 / 2 - 0.2, D2 / 2 + 0.2, eave - 0.04, eave + 0.1, 0, 0.27, T); b.fbox(fr, -D2 / 2 - 0.1, D2 / 2 + 0.1, eave + 0.1, low + 0.12, 0, 0.12, K); b.fbox(fr, -D2 / 2 - 0.14, D2 / 2 + 0.14, low + 0.12, low + 0.24, -0.2, 0.18, T, skip='')
for fr, xs in ((Fr((0, Y0, 0), (0, -1, 0)), range(N + 1)), (Fr((0, Y1, 0), (0, 1, 0)), range(N + 1))):
    for i in xs:
        x = -X + P * i + (0.24 if i == 0 else -0.24 if i == N else 0)
        b.fbox(fr, x - 0.24, x + 0.24, g, eave - 0.1, 0, 0.17, K, skip='kbt'); b.fbox(fr, x - 0.29, x + 0.29, eave - 0.24, eave - 0.04, 0, 0.23, T); b.fbox(fr, x - 0.29, x + 0.29, g, g + 0.72, 0, 0.26, T, skip='kb')
    b.fbox(fr, -X - 0.2, X + 0.2, eave - 0.04, eave + 0.1, 0, 0.27, T)
    n = 0
    for i in range(N):  # brick corbel table between the piers
        for k in range(6):
            x = -X + P * i + 0.42 + (P - 0.84) * (k + 0.5) / 6
            b.fbox(fr, x - 0.09, x + 0.09, eave - 0.22, eave - 0.04, 0, 0.12, K, skip='kt')
    s = 1 if fr.n.y < 0 else -1  # coping along the zigzag
    for i in range(N):
        xl, xr = -X + P * i, -X + P * (i + 1)
        a, c, e = (fr.p(s * x, z, -0.08) for x, z in ((xl, low + 0.05), (xr - lean, high + 0.05), (xr, low + 0.05)))
        b.beam(a, c, 0.42, T, 0.14, caps=True, up=(0, 0, 1)); b.beam(c, e, 0.42, T, 0.14, caps=True, up=(1, 0, 0))

# --- sawtooth roof: slate slopes, glazed faces to the right
ya, yb = Y0 + 0.12, Y1 - 0.12
for i in range(N):
    xl, xr = -X + P * i, -X + P * (i + 1)
    b.shingle((xl, yb, low - 0.05), (xl, ya, low - 0.05), (xr - lean, ya, high - 0.05), (xr - lean, yb, high - 0.05), 6, L, 0.045)
    v = Vector((-lean, 0, high - low))
    fr = Fr((xr, yc, low - 0.02), (v.z, 0, lean), v)
    h, w = v.length - 0.06, yb - ya
    b.face([fr.p(-w / 2, 0), fr.p(w / 2, 0), fr.p(w / 2, h), fr.p(-w / 2, h)], M)
    n, bays = 12, [b.light() for _ in range(4)]  # the roof glass lights in bays of three columns
    for k in range(n):
        u0, u1 = -w / 2 + 0.12 + (w - 0.24) * k / n, -w / 2 + 0.12 + (w - 0.24) * (k + 1) / n
        for v0, v1 in ((0.3, 1.12), (1.2, 2.0)):
            b.pane([fr.p(u0 + 0.045, v0, 0.035), fr.p(u1 - 0.045, v0, 0.035), fr.p(u1 - 0.045, v1, 0.035), fr.p(u0 + 0.045, v1, 0.035)], bays[k // 3])
    b.beam((xr - lean, ya, high + 0.02), (xr - lean, yb, high + 0.02), 0.2, D, 0.1)
    b.beam(fr.p(-w / 2, 0.14, 0.05), fr.p(w / 2, 0.14, 0.05), 0.14, D, 0.12)
    for y in (-2.6, 1.8):  # ridge ventilators
        x = xr - lean - 0.55; z = high - 0.45
        b.lathe(x, y, [(0.16, z - 0.2), (0.16, z + 0.45), (0.3, z + 0.5), (0.1, z + 0.72), (0, z + 0.74)], 8, M)

# --- entrance portal
px = centers[2]
pf = Fr((px, Y0 - 0.75, 0), (0, -1, 0))
gh = [(-1.42, g), (1.42, g), (1.42, 5.3), (0.95, 5.3), (0.95, 5.75), (0.55, 5.75), (0, 6.2), (-0.55, 5.75), (-0.95, 5.75), (-0.95, 5.3), (-1.42, 5.3)]
b.facade(pf, 0, 0, [H(0, 0.55, 1.45, 2.7, 'r', sur=0.16, sill=False, key=True, kind='door', dmat=W, seg=8, depth=0.35)] + row((-0.8, 0, 0.8), 3.72, 0.6, 0.95, sur=0.0), T, outline=gh, **kw)
for i in range(1, len(gh)):
    p, q = gh[i], gh[(i + 1) % len(gh)]
    b.face([pf.p(*p, -0.9), pf.p(*q, -0.9), pf.p(*q, 0), pf.p(*p, 0)], T)
for z in (3.42, 4.95): b.fbox(pf, -1.5, 1.5, z, z + 0.13, 0, 0.1, T, skip='k')
for s in (-1, 1): b.fbox(pf, *sorted((s * 1.12, s * 1.46)), g, 3.42, 0, 0.13, T, skip='kbt'); b.lantern(px + s * 1.28, Y0 - 1.05, 2.5, s=0.26, h=0.34); b.beam((px + s * 1.28, Y0 - 0.8, 2.48), (px + s * 1.28, Y0 - 1.15, 2.48), 0.06, D, caps=True)
b.clock(pf, 0, 5.52, 0.36, D, D, 0.0, 16)
b.steps(Fr((px, Y0 - 0.75, g), (0, -1, 0)), 2.3, 2, 0.17, 0.32, T)

# --- loading dock in the right-hand bay
dx, dk = centers[4], 0.95
b.prism(rect(dx - 1.42, X + 0.3, -7.1, Y0), g, dk, Q); b.sweep(rect(dx - 1.42, X + 0.3, -7.1, Y0), [(0, dk - 0.14), (0.07, dk - 0.12), (0.07, dk - 0.02), (0.02, dk + 0.02)], T); b.fill([offset(rect(dx - 1.42, X + 0.3, -7.1, Y0), 0.02)], dk + 0.02, Q)
for x in (dx - 1.0, dx, dx + 1.0): b.box(x - 0.08, x + 0.08, -7.24, -7.1, g + 0.04, dk - 0.16, W, skip='bk')
b.shingle((dx - 1.4, Y0 - 1.25, 3.62), (dx + 1.4, Y0 - 1.25, 3.62), (dx + 1.4, Y0, 3.95), (dx - 1.4, Y0, 3.95), 3, M, 0.03); b.face([(dx - 1.4, Y0 - 1.25, 3.6), (dx - 1.4, Y0, 3.93), (dx + 1.4, Y0, 3.93), (dx + 1.4, Y0 - 1.25, 3.6)], D)
b.box(dx - 1.45, dx + 1.45, Y0 - 1.33, Y0 - 1.22, 3.5, 3.7, D, skip='')
for x in (dx - 1.3, dx + 1.3): b.beam((x, Y0 - 1.2, 3.58), (x, Y0 - 0.02, 4.55), 0.05, D); b.beam((x, Y0 - 1.2, 3.58), (x, Y0, 3.58), 0.06, D)
b.cbox(dx, Y0 - 1.0, 3.38, 0.34, 0.24, 0.16, 'Light', bottom=True)
for x, y, z, s, r, a, c in ((dx + 1.2, -6.5, 0, 0.72, 4, W, T), (dx + 1.22, -6.48, 0.72, 0.52, -10, W, O), (dx + 0.42, -6.62, 0, 0.56, 9, W, O), (dx - 1.0, -6.6, 0, 0.6, -6, O, W), (dx + 1.3, -5.84, 0, 0.58, 0, W, T)):
    b.crate(x, y, dk + 0.02 + z, s, a, c, r)
b.crate(dx - 2.1, -6.6, g, 0.7, W, T, 12); b.crate(dx - 2.15, -6.6, g + 0.7, 0.5, W, O, 30); b.crate(dx - 2.75, -6.2, g, 0.5, O, W, -8)

# --- boiler house and chimney behind the right end
bx0, bx1, by1, bh = 2.4, 7.4, 7.2, 3.7
b.block(bx0, bx1, Y1, by1, g, bh, dict(r=row((-0.55, 0.62), 1.1, 0.78, 1.7, 's', ny=2, sur=0.1), k=row(spread(3, 1.4), 1.1, 0.78, 1.7, 's', ny=2, sur=0.1), l=row((0,), 1.1, 0.78, 1.7, 's', ny=2, sur=0.1)), K, skip='f', **kw)
b.sweep(rect(bx0, bx1, Y1, by1), [(0.12, g), (0.12, g + 0.5), (0, g + 0.6)], T); b.sweep(rect(bx0, bx1, Y1, by1), [(0, bh - 0.2), (0.14, bh - 0.12), (0.14, bh + 0.04), (-0.12, bh + 0.08), (-0.12, bh - 0.1)], T); b.fill([offset(rect(bx0, bx1, Y1, by1), -0.12)], bh - 0.1, L)
cx, cy = 6.0, 6.1
b.prism(rect(cx - 1.05, cx + 1.05, cy - 1.05, cy + 1.05), bh - 0.1, 6.2, K, cap=False); b.sweep(rect(cx - 1.05, cx + 1.05, cy - 1.05, cy + 1.05), [(0, 5.95), (0.14, 6.02), (0.14, 6.2), (-0.15, 6.42)], T); b.fill([rect(cx - 0.9, cx + 0.9, cy - 0.9, cy + 0.9)], 6.42, T)
cr = lambda z: 0.86 - 0.26 * (z - 6.42) / 8.6
b.lathe(cx, cy, [(cr(6.42) + 0.08, 6.42), (cr(6.42) + 0.08, 6.7), (cr(6.8), 6.8), (cr(10), 10), (cr(14.6), 14.6)], 24, K)
for z in (8.8, 11.0, 13.2): b.lathe(cx, cy, [(cr(z), z), (cr(z) + 0.05, z + 0.03), (cr(z) + 0.05, z + 0.13), (cr(z), z + 0.16)], 24, D)
b.lathe(cx, cy, [(0.6, 14.55), (0.72, 14.7), (0.72, 14.82), (0.63, 14.88), (0.63, 15.2), (0.78, 15.42), (0.86, 15.45), (0.86, 15.72), (0.76, 15.84), (0.5, 15.84), (0.46, 15.3)], 24, [T, T, T, K, K, T, T, T, T, D])
for i in range(12): b.fbox(around(cx, cy, 0.62, i * 30), -0.06, 0.06, 14.9, 15.36, 0, 0.13, K, skip='kbt')
b.fill([[(cx + 0.47 * math.cos(math.tau * i / 12), cy + 0.47 * math.sin(math.tau * i / 12)) for i in range(12)]], 15.3, D)
for k in range(24):  # ladder rungs up the chimney
    f = around(cx, cy, cr(6.9 + k * 0.32), 35); b.beam(f.p(-0.11, 6.9 + k * 0.32, 0.1), f.p(0.11, 6.9 + k * 0.32, 0.1), 0.03, D)
for s in (-0.12, 0.12): b.beam(around(cx, cy, cr(6.8), 35).p(s, 6.8, 0.1), around(cx, cy, cr(14.5), 35).p(s, 14.5, 0.1), 0.035, D)

for x in (-6.6, -2.3, 2.3): b.lamp_post(x, -7.0, g, 1.7)
b.export('files')
