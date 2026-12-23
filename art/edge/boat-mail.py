"""The harbor mail boat. Bow to -Y, waterline at z = 0."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import B, Fr, H, offset, pal, rect, row, spread

b = B(pal('White', 'Red', 'Dark', 'Timber', 'Ochre', Hull='#3d5a6c', Deck='#9a8262'))
W, R, D, T, O, U, K = ('Wall_' + n for n in ('White', 'Red', 'Dark', 'Timber', 'Ochre', 'Hull', 'Deck'))

# --- hull
N = 14
def half(t): return 1.02 * (1 - (1 - min(t, 0.5) / 0.5) ** 2.1) if t < 0.5 else 1.02 - 0.16 * ((t - 0.5) / 0.5) ** 2
def sheer(t): return 0.62 + 0.34 * (1 - t) ** 2.4 + 0.05 * t * t
st, rail, inner, zr = [], [], [], []
for i in range(N + 1):
    t = (i / N) ** 1.15; y = -2.62 + 5.5 * t
    h, s, bow = half(t), sheer(t), max(0, 1 - t / 0.35) ** 1.4
    wl = h * (0.9 - 0.32 * bow); zk = -0.5 + 0.22 * bow ** 2 + 0.12 * max(0, t - 0.7) / 0.3
    dy = lambda z: -0.36 * bow * (z + 0.5) / 1.4
    k = 0.05 * min(1, t * 9)
    st.append([(0.0, y + dy(zk), zk), (wl * 0.62, y + dy(-0.4), max(zk + 0.03, -0.42)), (wl * 0.96, y + dy(-0.14), -0.14), (wl * 1.0, y + dy(0.07), 0.07),
               (h * (0.96 - 0.1 * bow), y + dy(s - 0.24), s - 0.24), (h * (0.96 - 0.1 * bow) + k, y + dy(s - 0.23), s - 0.23), (h * (0.97 - 0.09 * bow) + k, y + dy(s - 0.15), s - 0.15), (h * (0.97 - 0.08 * bow), y + dy(s - 0.14), s - 0.14), (h, y + dy(s), s)])
    rail.append((h, y + dy(s))); inner.append((max(0.0, h - 0.07), y + dy(s) + 0.07 * bow)); zr.append(s)
b.hull(st, [R, R, R, U, O, O, O, W], sharp=(3, 4, 5, 6, 7))
s = st[-1]  # transom
for k, m in enumerate([R, R, R, U, O, O, O, W]):
    b.face([(-s[k][0], s[k][1], s[k][2]), (-s[k + 1][0], s[k + 1][1], s[k + 1][2]), (s[k + 1][0], s[k + 1][1], s[k + 1][2]), (s[k][0], s[k][1], s[k][2])], m)
DK = 0.22
for i in range(N):  # rail cap and inside of the bulwark
    for g in (1, -1):
        P = lambda q, z: (q[0] * g, q[1], z)
        cap = [P(inner[i], zr[i]), P(rail[i], zr[i]), P(rail[i + 1], zr[i + 1]), P(inner[i + 1], zr[i + 1])]
        ins = [P(inner[i], zr[i] - DK), P(inner[i], zr[i]), P(inner[i + 1], zr[i + 1]), P(inner[i + 1], zr[i + 1] - DK)]
        b.face(cap if g > 0 else cap[::-1], T); b.face(ins if g > 0 else ins[::-1], W)
b.deck(inner, [z - DK for z in zr], K)
yb = inner[-1][1]; b.box(-0.86, 0.86, yb - 0.07, yb, zr[-1] - DK, zr[-1], W, skip='bk', top=T)
dk = 0.43

# --- wheelhouse
wx, y0, y1, zt = 0.6, 0.35, 1.75, 1.72
plan = [(-wx, y0 + 0.16), (-wx + 0.2, y0), (wx - 0.2, y0), (wx, y0 + 0.16), (wx, y1), (-wx, y1)]
def wins(i, L):
    if i == 1: return row((-0.2, 0.2), 1.08, 0.34, 0.44, sur=0)
    if i in (0, 2): return row((0,), 1.08, 0.17, 0.44, sur=0)
    if i in (3, 5): return row((-0.38, 0.05), 1.08, 0.36, 0.44, sur=0) if i == 3 else row((-0.05, 0.38), 1.08, 0.36, 0.44, sur=0)
    return [H(-0.2, 0.5, 0.42, 1.02, sur=0, kind='door', nx=2, dmat=T), H(0.28, 1.08, 0.34, 0.44, sur=0)]
b.cabin(plan, dk - 0.05, zt, wins, W, depth=0.05, fmat=D)
b.sweep(plan, [(0.0, 0.86), (0.03, 0.88), (0.03, 0.96), (0, 0.98)], O)
ro = offset(plan, 0.12)
b.sweep(ro, [(0, zt - 0.02), (0.02, zt + 0.02), (0.0, zt + 0.08), (-0.12, zt + 0.12)], [T, T, W]); b.fill([offset(ro, -0.12)], zt + 0.12, W); b.face([(x, y, zt - 0.02) for x, y in reversed(ro)], W)
b.lathe(0.22, 1.42, [(0.15, zt + 0.1), (0.14, 2.3), (0.17, 2.31), (0.17, 2.37), (0.12, 2.37), (0.11, 2.25), (0, 2.25)], 12, [R, D, D, D, D, D])  # funnel
b.lathe(0.22, 1.42, [(0.155, 2.06), (0.155, 2.14)], 12, W)
MY = 0.75
b.lathe(0, MY, [(0.05, zt + 0.1), (0.045, 2.6), (0.03, 3.22)], 8, T)  # mast
b.beam((-0.42, MY, 2.72), (0.42, MY, 2.72), 0.045, T, caps=True)
for g in (-1, 1): b.beam((g * 0.4, MY, 2.73), (0, MY, 3.18), 0.016, D); b.beam((g * 0.55, MY + 0.55, zt + 0.1), (0, MY, 2.95), 0.016, D)
b.beam((0, MY, 3.1), (0, -2.55, 0.98), 0.016, D)
b.cbox(0, MY, 3.2, 0.2, 0.2, 0.04, D, bottom=True); b.lathe(0, MY, [(0.09, 3.24), (0.11, 3.34), (0.09, 3.44)], 8, 'Light'); b.lathe(0, MY, [(0.14, 3.44), (0.05, 3.53), (0, 3.55)], 8, D)
for x, m in ((-0.6, R), (0.6, O)): b.cbox(x, y0 + 0.45, zt + 0.1, 0.07, 0.16, 0.1, m)
b.cbox(0, y0 + 0.02, zt + 0.12, 0.16, 0.12, 0.13, 'Light')  # searchlight
b.collar(Fr((wx, 1.42, 0), (1, 0, 0)), 0.1, 0.72, 0.08, 0.16, 0, 0.06, R, 12); b.collar(Fr((-wx, 1.42, 0), (-1, 0, 0)), -0.1, 0.72, 0.08, 0.16, 0, 0.06, R, 12)

# --- cargo: hatch, parcels, mail sacks
b.box(-0.5, 0.5, -1.35, -0.1, dk, dk + 0.16, T); b.box(-0.54, 0.54, -1.39, -0.06, dk + 0.16, dk + 0.2, W, skip='')
z = dk + 0.2
for x, y, zz, s, a, m, t, h in ((-0.22, -0.42, 0, 0.42, 5, K, T, 0.34), (0.24, -0.4, 0, 0.38, -8, O, T, 0.3), (0.2, -0.95, 0, 0.44, 12, K, T, 0.4), (-0.24, -0.98, 0, 0.36, -5, R, W, 0.3),
                             (-0.02, -0.42, 0.34, 0.3, 22, W, R, 0.24), (0.18, -0.96, 0.4, 0.28, -12, O, W, 0.2)):
    b.crate(x, y, z + zz, s, m, t, a, h)
for x, y in ((-0.45, 2.25), (-0.1, 2.35), (-0.3, 2.05)): b.lathe(x, y, [(0.14, dk), (0.19, dk + 0.12), (0.15, dk + 0.27), (0.05, dk + 0.33), (0.08, dk + 0.4), (0, dk + 0.4)], 8, W)
b.lathe(0.45, 2.3, [(0.2, dk), (0.2, dk + 0.05), (0.13, dk + 0.12), (0.05, dk + 0.12)], 10, O)  # coiled rope
b.lathe(0, -2.05, [(0.11, dk + 0.08), (0.08, dk + 0.12), (0.08, dk + 0.32), (0.13, dk + 0.34), (0.13, dk + 0.4), (0, dk + 0.42)], 8, D)  # bitts
# --- fenders and railings
for i in (5, 7, 9, 11):
    for g in (-1, 1):
        x, y = rail[i][0] * g + g * 0.1, rail[i][1]
        b.lathe(x, y, [(0, -0.02), (0.07, 0.02), (0.085, 0.1), (0.085, 0.34), (0.06, 0.42), (0, 0.44)], 8, D); b.beam((x, y, 0.43), (x - g * 0.12, y, zr[i] + 0.02), 0.025, T)
hoop = [(-inner[i][0] - 0.03, inner[i][1], zr[i]) for i in (4, 3, 2, 1)] + [(0, inner[0][1] + 0.02, zr[0])] + [(inner[i][0] + 0.03, inner[i][1], zr[i]) for i in (1, 2, 3, 4)]
b.railing(hoop, 0.34, W, step=0.5, t=0.028)
n = N
stern = [(inner[i][0] + 0.03, inner[i][1], zr[i]) for i in (n - 3, n - 1, n)] + [(-inner[i][0] - 0.03, inner[i][1], zr[i]) for i in (n, n - 1, n - 3)]
b.railing(stern, 0.34, W, step=0.5, t=0.028)
b.beam((0, yb - 0.03, zr[-1]), (0, yb + 0.12, zr[-1] + 0.75), 0.03, T, caps=True)
fl = [(0, yb + 0.06, zr[-1] + 0.42), (0.03, yb + 0.34, zr[-1] + 0.4), (0.03, yb + 0.36, zr[-1] + 0.66), (0, yb + 0.12, zr[-1] + 0.72)]
b.face(fl, R); b.face(fl[::-1], R)
b.export('boat-mail')
print('LAMP', 0, MY, 3.34)
