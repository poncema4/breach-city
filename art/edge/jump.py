"""Admin jump server: the gatehouse, the only door into the server island."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import B, Fr, H, around, circle, offset, pal, rect, row, spread

b = B(pal('Dark', 'Timber', 'Brass', Stone='#a1957e', Trim='#c2b69c', Slate='#56636f', Cobble='#6f685d'))
S, T, L, D, W, G, Q = ('Wall_' + n for n in ('Stone', 'Trim', 'Slate', 'Dark', 'Timber', 'Brass', 'Cobble'))
kw = dict(smat=T, fmat=D)
g = 0.3
b.share = True  # one light per window opening

# --- rock shelf and the road that runs through the arch
shelf = [(-7.2, -5.6), (-2.1, -5.6), (-2.1, -7.8), (2.1, -7.8), (2.1, -5.6), (7.2, -5.6), (7.8, -4.8), (7.8, 5.9), (7.2, 6.6), (2.1, 6.6), (2.1, 7.8), (-2.1, 7.8), (-2.1, 6.6), (-7.2, 6.6), (-7.8, 5.9), (-7.8, -4.8)]
b.sweep(shelf, [(0.0, 0), (0, g - 0.05), (-0.05, g)], Q); b.fill([offset(shelf, -0.05)], g, Q)
for i in range(17):  # paving bands, through the arch
    y = -7.5 + i * 0.9
    b.box(-1.1, 1.1, y, y + 0.62, g, g + 0.03, S, skip='blr')
for s in (-1, 1):  # low walls beside the approach
    x = s * 1.85
    b.box(x - 0.2, x + 0.2, -7.7, -4.3, g, g + 0.75, S); b.box(x - 0.27, x + 0.27, -7.7, -4.3, g + 0.75, g + 0.88, T, skip='')
    b.cbox(x, -7.35, g, 0.62, 0.62, 1.25, S); b.cbox(x, -7.35, g + 1.25, 0.76, 0.76, 0.14, T, ch=0.05, bottom=True); b.lantern(x, -7.35, g + 1.39, s=0.4, h=0.5)

# --- helpers for battlements
def crenel(p, q, z, h, n, th=0.34, base=0.0, mat=S):
    """A run of merlons from ground point p to q standing on a parapet at height z."""
    L = math.hypot(q[0] - p[0], q[1] - p[1]); a = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
    for i in range(n):
        t = (i + 0.5) / n; x, y = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
        b.cbox(x, y, z, L / n * 0.56, th, h, mat, a); b.cbox(x, y, z + h, L / n * 0.56 + 0.1, th + 0.1, 0.09, T, a, ch=0.03, bottom=True)

# --- the two towers
TX, TY = 4.3, -1.9
shaft = [(3.0, g), (2.86, g + 0.8), (2.68, g + 1.7), (2.62, g + 1.75)]
rad = lambda z: 2.62 - 0.12 * (z - 2) / 9
for s in (-1, 1):
    cx = s * TX
    b.lathe(cx, TY, shaft + [(rad(4.3), 4.3)], 24, S)
    b.lathe(cx, TY, [(rad(4.3), 4.3), (rad(7.5), 7.5), (rad(10.9), 10.9)], 24, S)
    for z in (2.02, 4.3, 7.5): b.lathe(cx, TY, [(rad(z) + 0.12, z), (rad(z) + 0.12, z + 0.14), (2.5, z + 0.24)], 24, T)
    outer = (-28, 18, 64, 110, 156)
    for a in outer:
        for z in (5.0, 8.2): 
            b.proud_window(around(cx, TY, rad(z + 0.6) - 0.02, s * a), H(0, z, 0.66, 1.4, 'r', sur=0.1, seg=6, head=False), T, D, wall_gap=0.08, out=0.14)
            b.fbox(around(cx, TY, rad(z), s * a), -0.45, 0.45, z - 0.14, z - 0.02, -0.1, 0.2, T)
        b.proud_window(around(cx, TY, rad(2.6), s * (a + 0)), H(0, 2.55, 0.2, 1.15, sur=0.12), T, D, wall_gap=0.08, out=0.12)
    rnd, used = random.Random(4 + s), []
    while len(used) < 20:  # raised stones
        a, k = rnd.uniform(-70, 190), rnd.choice([x for x in range(27) if x not in (6, 7, 8, 16, 17, 18)])
        z = 2.4 + k * 0.31
        if any(abs(a - o) < 17 and (2.3 < z < 3.9 or 4.7 < z < 6.6 or 7.9 < z < 9.8) for o in outer) or any(k == k2 and abs(a - a2) < 16 for a2, k2 in used) or z > 10.3 or 4.1 < z < 4.6 or 7.3 < z < 7.8: 
            if rnd.random() < 0.002: break
            continue
        used.append((a, k)); w = rnd.uniform(0.18, 0.3)
        b.fbox(around(cx, TY, rad(z) - 0.02, s * a), -w, w, z, z + 0.27, 0, 0.05, S)
    # parapet carried on corbels
    for i in range(16):
        b.bracket(around(cx, TY, rad(10.6) - 0.02, i * 22.5), 0, 0.28, 10.35, 11.2, 0.5, T)
    b.lathe(cx, TY, [(2.5, 11.18), (3.04, 11.2), (3.04, 11.36), (2.98, 11.4), (2.98, 12.0), (2.66, 12.0), (2.66, 11.45), (2.0, 11.45)], 24, [T, T, T, S, T, S, Q])
    for i in range(12):
        f = around(cx, TY, 2.82, i * 30 + 15)
        b.fbox(f, -0.42, 0.42, 12.0, 12.62, -0.16, 0.17, S, skip='bt'); b.fbox(f, -0.47, 0.47, 12.62, 12.72, -0.21, 0.22, T, skip='')
    b.lathe(cx, TY, [(2.05, 11.45), (2.05, 12.75)], 20, S)
    for i in range(6):
        b.proud_window(around(cx, TY, 2.02, i * 60), H(0, 11.75, 0.5, 0.8, sur=0.08), T, D, wall_gap=0.1, out=0.08)
    b.lathe(cx, TY, [(2.0, 12.7), (2.42, 12.66)], 22, W)
    # cone roof, bell-cast at the eave, in stepped slate courses
    prof, n = [], 8
    cone = lambda t: (2.46 * (1 - t) ** 1.0 * (1 - 0.22 * math.sin(math.pi * min(1, t * 1.25)) * (1 - t)) + 0.06, 12.62 + 3.7 * t)
    for i in range(n):
        (r0, za), (r1, zb) = cone(i / n), cone((i + 1) / n)
        prof += [(r0 + 0.055, za - 0.02), (r1, zb)] if i == 0 else [(r0 + 0.055, za - 0.03), (r1, zb)]
    b.lathe(cx, TY, prof, 20, L)
    b.lathe(cx, TY, [(0.17, 16.1), (0.13, 16.4), (0.05, 16.5), (0.05, 16.62), (0.14, 16.76), (0.04, 16.9), (0.025, 17.7), (0, 17.72)], 6, G)
    b.beam((cx - 0.4, TY, 17.35), (cx + 0.45, TY, 17.35), 0.05, G, caps=True); b.box(cx + 0.2, cx + 0.5, TY - 0.02, TY + 0.02, 17.25, 17.5, G, skip='')
    for a in (0, 180):  # lucarnes in the cone
        b.dormer(around(cx, TY, 1.72, a), 0, 13.5, 0.72, 0.74, 0.9, 0.4, S, L, T, D)

# --- the gate between them
GX, GY = 2.3, -3.2
f = Fr((0, GY, 0), (0, -1, 0))
gate = H(0, g, 2.5, 4.1, 'r', sur=0.27, sill=False, key=True, kind='void', depth=8.88, seg=12)
hallw = row((-1.05, 0, 1.05), 5.05, 0.66, 1.45, 'r', sur=0.11, seg=6, head=False)
b.facade(f, 2 * GX, 7.4 - g, [gate] + hallw, S, b0=g, **kw)
b.fbox(f, -1.9, 1.9, 4.74, 4.86, 0, 0.13, T)
b.ashlar(f, -1.95, 1.95, 0.9, 4.6, [H(0, 0, 3.1, 4.6)], S, 6, 3, w=(0.2, 0.3))
for i in range(7): b.bracket(f, -1.8 + i * 0.6, 0.24, 6.65, 7.4, 0.55, T)
b.box(-GX, GX, GY - 0.55, GY + 1.6, 7.38, 7.55, T, skip='')  # walkway deck
b.box(-2.0, 2.0, GY - 0.55, GY - 0.25, 7.55, 8.15, S, skip='b'); crenel((-1.95, GY - 0.4), (1.95, GY - 0.4), 8.15, 0.55, 4, 0.3)
# raised portcullis
py = GY + 0.7
for i in range(7):
    x = -1.05 + i * 0.35; zt = g + 2.85 + math.sqrt(max(0, 1.25 ** 2 - x * x))
    b.beam((x, py, 2.75), (x, py, zt), 0.09, D); b.lathe(x, py, [(0, 2.5), (0.06, 2.75)], 4, D, smooth=False)
for z in (2.95, 3.4, 3.85): 
    w = 1.25 if z < 3.15 else math.sqrt(max(0.05, 1.25 ** 2 - (z - g - 2.85) ** 2))
    b.beam((-w, py, z), (w, py, z), 0.09, D, h=0.09)
for s in (-1, 1):  # open gate leaves against the passage walls
    fr = Fr((s * 1.25, GY + 2.1, 0), (-s, 0, 0))
    b.fbox(fr, -1.1, 1.1, g + 0.05, g + 2.85, 0.02, 0.12, W)
    for z in (0.7, 1.9, 2.7): b.fbox(fr, -1.1, 1.1, g + z, g + z + 0.12, 0.12, 0.16, D)
    x = s * 1.78  # gate lanterns on iron arms
    b.beam((x, GY, 3.95), (x, GY - 0.5, 3.95), 0.06, D, caps=True); b.beam((x, GY, 3.6), (x, GY - 0.4, 3.93), 0.05, D)
    b.beam((x, GY - 0.42, 3.95), (x, GY - 0.42, 3.8), 0.04, D); b.lantern(x, GY - 0.42, 3.12, s=0.36, h=0.42)
b.cbox(0, GY + 3.6, 3.55, 0.36, 0.36, 0.42, 'Light', bottom=True)

# --- upper chamber behind the walkway, steep roof
c0, c1 = GY + 1.6, 2.4
up = rect(-2.15, 2.15, c0, c1)
b.block(-2.15, 2.15, c0, c1, 7.4, 9.9, dict(f=row((-1.3, 0, 1.3), 7.95, 0.68, 1.4, 'r', sur=0.11, seg=6, head=False), r=row((0.9,), 7.95, 0.68, 1.4, 'r', sur=0.11, seg=6, head=False), l=row((-0.9,), 7.95, 0.68, 1.4, 'r', sur=0.11, seg=6, head=False), k=row((-1.2, 0, 1.2), 8.4, 0.66, 1.05, sur=0.1)), S, **kw)
b.sweep(up, [(0, 9.72), (0.12, 9.78), (0.16, 9.92)], T)
b.hip(-2.15, 2.15, c0, c1, 9.92, 2.9, 1.5, L, D, over=0.26, n=7, soffit=W)
for x in (-0.65, 0.65): b.lathe(x, (c0 + c1) / 2, [(0.09, 12.8), (0.04, 12.95), (0.09, 13.1), (0, 13.45)], 6, G)

# --- guard hall across the back
hx, h0, h1, he = 6.7, 0.9, 5.7, 6.1
for s in (-1, 1):  # plinth, open where the road passes
    b.sweep(rect(*sorted((s * 1.68, s * hx)), h0, h1), [(0.12, g), (0.12, g + 0.45), (0, g + 0.6)], S)
lo = lambda xs: row(xs, 1.5, 0.68, 1.35, 's', sur=0.1)
hi = lambda xs: row(xs, 3.95, 0.68, 1.35, sur=0.09, ny=2)
bk = [q * s for s in (-1, 1) for q in (2.55, 3.75, 4.95, 6.0)]
sd = spread(3, 1.35)
b.facade(Fr((0, h1, 0), (0, 1, 0)), 2 * hx, he - g, [H(0, g, 2.5, 4.1, 'r', sur=0.27, sill=False, key=True, kind='void', depth=0.02, seg=12)] + lo(bk) + hi(bk), S, b0=g, **kw)
b.block(-hx, hx, h0, h1, g, he, dict(r=lo(sd) + hi(sd), l=lo(sd) + hi(sd), f=[H(0, g, 2.52, 4.1, 'r', sur=0, kind='void', depth=0.001, seg=12)]), S, skip='k', **kw)
for s in (-1, 1): b.fbox(Fr((s * hx, (h0 + h1) / 2, 0), (s, 0, 0)), -(h1 - h0) / 2, (h1 - h0) / 2, 3.3, 3.45, 0, 0.09, T)
b.quoins(-hx, hx, h0, h1, g + 0.65, he - 0.2, T, h=0.42, a=0.45, b=0.28, corners='23')
b.sweep(rect(-hx, hx, h0, h1), [(0, he - 0.18), (0.1, he - 0.12), (0.18, he)], T)
b.hip(-hx, hx, h0, h1, he, 3.0, 1.9, L, D, over=0.3, n=7, soffit=W)
for x in (-4.6, 4.6):
    b.dormer(Fr((x, h1 - 0.35, 0), (0, 1, 0)), 0, he + 0.35, 1.0, 1.1, 1.6, 0.55, S, L, T, D)
    b.box(x - 0.35, x + 0.35, 3.1, 3.7, 8.0, 10.2, S); b.sweep(rect(x - 0.35, x + 0.35, 3.1, 3.7), [(0, 9.9), (0.1, 9.96), (0.1, 10.16), (0, 10.24)], T); b.fill([rect(x - 0.35, x + 0.35, 3.1, 3.7)], 10.24, T)

# --- stubs of the island wall
for s in (-1, 1):
    a, c = sorted((s * 6.7, s * 7.7))
    b.box(a, c, TY - 0.6, TY + 0.6, g, 4.7, S); b.box(a, c, TY - 0.7, TY + 0.7, 4.7, 4.86, T, skip='')
    for y in (TY - 0.52, TY + 0.52): b.box(a + 0.2, c - 0.1, y - 0.16, y + 0.16, 4.86, 5.45, S); b.box(a + 0.15, c - 0.05, y - 0.21, y + 0.21, 5.45, 5.54, T, skip='')
b.export('jump')
