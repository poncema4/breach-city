"""Double-ended harbor ferry. Symmetrical about y = 0, waterline at z = 0."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import B, Fr, H, offset, pal, rect, row, spread

b = B(pal('White', 'Red', 'Dark', 'Timber', 'Ochre', 'Trim', Hull='#2f5a57', Deck='#94805f'))
W, R, D, T, O, C, U, K = ('Wall_' + n for n in ('White', 'Red', 'Dark', 'Timber', 'Ochre', 'Trim', 'Hull', 'Deck'))

# --- hull
N, DK = 18, 0.95
st, edge = [], []
for i in range(N + 1):
    s = math.sin((i / N - 0.5) * math.pi)  # stations crowd toward the ends
    e = abs(s)
    h = 2.4 * (1 - e ** 3.4) ** 0.62
    wl = h * (0.94 - 0.22 * e ** 3); zk = -0.55 + 0.3 * e ** 5
    y = lambda z: s * (6.75 + 0.6 * (z + 0.55) / 1.5)
    st.append([(0, y(zk), zk), (wl * 0.7, y(-0.45), max(-0.48, zk + 0.02)), (wl, y(-0.1), -0.1), (wl * 1.01, y(0.1), 0.1), (h, y(0.62), 0.62),
               (h + 0.09, y(0.63) + s * 0.05, 0.64), (h + 0.09, y(0.78) + s * 0.05, 0.78), (h, y(0.8), 0.8), (h, y(DK), DK)])
    edge.append((h, y(DK)))
b.hull(st, [R, R, R, U, O, O, O, W], sharp=(3, 4, 5, 6, 7))
b.deck(edge, DK, K)

def oct_(x, y, c): return [(-x + c, -y), (x - c, -y), (x, -y + c), (x, y - c), (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c)]

# --- main saloon
sx, sy, z1 = 1.9, 4.9, 2.38
sal = oct_(sx, sy, 0.6)
def lower(i, L):
    if i in (2, 6): return row([v for v in spread(12, 0.72)], DK + 0.52, 0.56, 0.62, sur=0)
    if i in (0, 4): return row((-0.86, 0.86), DK + 0.52, 0.56, 0.62, sur=0) + [H(0, DK + 0.06, 0.8, 1.12, sur=0, kind='door', nx=2, dmat=T)]
    return row((0,), DK + 0.52, 0.56, 0.62, sur=0)
b.cabin(sal, DK, z1, lower, W, depth=0.06, fmat=D)
b.sweep(sal, [(0.0, DK + 0.3), (0.03, DK + 0.31), (0.03, DK + 0.4), (0, DK + 0.41)], U)
# --- upper deck slab
up = oct_(2.3, 6.1, 1.0)
b.face([(x, y, z1) for x, y in reversed(up)], W)
b.sweep(up, [(0, z1), (0.03, z1 + 0.02), (0.03, z1 + 0.12), (0, z1 + 0.14)], O); b.fill([up], z1 + 0.14, K)
for x in (-1.5, 1.5):
    for y in (-5.75, 5.75): b.beam((x * 0.96, y, DK), (x * 0.96, y, z1), 0.1, W)
for x in (-2.18, 2.18):
    for y in spread(5, 2.16): b.beam((x, y, DK), (x, y, z1), 0.07, W)
z2 = z1 + 0.14
# --- upper saloon
ux, uy, z3 = 1.4, 3.2, z2 + 1.25
sal2 = oct_(ux, uy, 0.4)
def upper(i, L):
    if i in (2, 6): return row(spread(7, 0.78), z2 + 0.45, 0.58, 0.6, sur=0)
    if i in (0, 4): return row((-0.68, 0.68), z2 + 0.45, 0.5, 0.6, sur=0) + [H(0, z2 + 0.04, 0.66, 1.05, sur=0, kind='door', nx=2, dmat=T)]
    return []
b.cabin(sal2, z2, z3, upper, W, depth=0.06, fmat=D)
rf = offset(sal2, 0.28)
b.face([(x, y, z3) for x, y in reversed(rf)], W); b.sweep(rf, [(0, z3), (0.03, z3 + 0.02), (0.03, z3 + 0.1), (-0.08, z3 + 0.14)], [O, O, C]); b.fill([offset(rf, -0.08)], z3 + 0.14, C)
z4 = z3 + 0.14
# --- two wheelhouses, funnel, masts
for s in (-1, 1):
    a, c = sorted((s * 1.65, s * 3.0))
    pl = [(-0.85, a), (0.85, a), (0.85, c), (-0.85, c)]
    out = 0 if s < 0 else 2
    b.cabin(pl, z4, z4 + 1.02, lambda i, L: row(spread(3, 0.54), z4 + 0.4, 0.48, 0.5, sur=0) if i == out else row((0,), z4 + 0.4, 0.5, 0.5, sur=0) if i in (0, 2) else row(spread(2, 0.62), z4 + 0.4, 0.52, 0.5, sur=0), W, depth=0.05, fmat=D)
    q = offset(pl, 0.14); b.face([(x, y, z4 + 1.02) for x, y in reversed(q)], W); b.sweep(q, [(0, z4 + 1.02), (0.02, z4 + 1.1), (-0.12, z4 + 1.17)], [U, C]); b.fill([offset(q, -0.12)], z4 + 1.17, C)
    my = s * 2.1
    b.lathe(0, my, [(0.055, z4 + 1.1), (0.03, z4 + 2.5)], 6, T); b.beam((-0.4, my, z4 + 1.95), (0.4, my, z4 + 1.95), 0.04, T, caps=True)
    b.lathe(0, my, [(0.07, z4 + 2.5), (0.1, z4 + 2.52), (0.1, z4 + 2.68), (0, z4 + 2.76)], 8, ['Light', 'Light', D])
    for x in (-0.6, 0.6): b.cbox(x, s * 2.9, z4 + 1.17, 0.14, 0.12, 0.12, 'Light')
    for x, m in ((-0.93, R), (0.93, U)): b.cbox(x * 0.98, s * 2.4, z4 + 1.13, 0.08, 0.24, 0.13, m)
F = lambda z, r: (r, z4 + z)
b.lathe(0, 0, [F(0, 0.6), F(0.1, 0.56), F(0.95, 0.52), F(1.18, 0.515), F(1.42, 0.51), F(1.75, 0.5), F(1.75, 0.56), F(1.84, 0.56), F(1.84, 0.44), F(1.6, 0.42), F(1.6, 0)], 14, [D, O, O, W, O, D, D, D, D, D])
b.lathe(0.0, 0.72, [(0.05, z4), (0.05, z4 + 1.5), (0.07, z4 + 1.52), (0, z4 + 1.6)], 6, D)
for g in (-1, 1):  # lifeboats on the roof
    x = g * 1.12
    ls = []
    for i in range(7):
        s = -1 + i / 3; h = 0.24 * (1 - abs(s) ** 2.6) ** 0.7
        ls.append([(0, s * 0.82, z4 + 0.14 + 0.1 * abs(s) ** 3), (h * 0.75, s * 0.86, z4 + 0.2 + 0.08 * abs(s) ** 3), (h, s * 0.9, z4 + 0.4 + 0.06 * s * s), (h * 0.6, s * 0.86, z4 + 0.47 + 0.05 * s * s), (0, s * 0.84, z4 + 0.5 + 0.05 * s * s)])
    k = len(b.v); b.hull(ls, [W, W, O, O], sharp=(2,))
    for v in b.v[k:]: v.x += x
    for y in (-0.5, 0.5): b.box(x - 0.2, x + 0.2, y - 0.04, y + 0.04, z4, z4 + 0.2, D)
# --- railings, benches, life rings
q = offset(up, -0.06); b.railing([(x, y, z2) for x, y in q], 0.5, W, step=1.05, rails=3, t=0.034, closed=True, caps=False)
for s in (-1, 1):
    pts = [(x * 0.96, y * 0.985) for x, y in edge if y * s > 0 and abs(y) > 4.4]
    pts = sorted(pts, key=lambda p: -abs(p[1]))
    path = [(-x, y, DK) for x, y in reversed(pts)] + [(x, y, DK) for x, y in pts[1:]]
    b.railing(path, 0.5, W, step=0.9, rails=3, t=0.034, caps=False)
    for y in (3.75, 4.5, 5.25):
        w = 1.35 if y < 5 else 1.05
        b.box(-w, w, *sorted((s * y, s * (y + 0.26))), z2 + 0.18, z2 + 0.24, T, skip=''); b.box(-w, w, s * (y - 0.02) - 0.025, s * (y - 0.02) + 0.025, z2 + 0.26, z2 + 0.48, T, skip='')
        for x in (-w + 0.15, w - 0.15): b.box(x - 0.03, x + 0.03, s * (y + 0.1) - 0.1, s * (y + 0.1) + 0.1, z2, z2 + 0.18, D)
    for x in (-1.25, 1.25): b.lathe(x, s * 6.0, [(0.09, DK), (0.07, DK + 0.05), (0.07, DK + 0.22), (0.11, DK + 0.24), (0.11, DK + 0.3), (0, DK + 0.31)], 8, D)
    for y in (-1, 1): b.collar(Fr((s * (ux - 0.2), y * (uy - 0.2), 0), (s, y, 0)), 0, z2 + 0.72, 0.09, 0.17, 0, 0.06, R, 10)
for y in (-5.4, 5.4): b.cbox(0, y, z1 - 0.12, 0.3, 0.2, 0.12, 'Light', bottom=True)
b.export('ferry')
