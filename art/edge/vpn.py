"""VPN gateway: the lighthouse, the keeper's cottage and their stone base."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import B, Fr, H, around, circle, offset, pal, rect

AX = 1.4
LAMP_Z = 20.6
b = B(pal('Stone', 'Trim', 'Red', 'White', 'Slate', 'Dark', 'Timber', 'Brass'))
S, T, R, W, D = 'Wall_Stone', 'Wall_Trim', 'Wall_Red', 'Wall_White', 'Wall_Dark'

# --- stone base: battered quay with a coping, a front stair and rail
top = 1.1
quay = [(-4.6, -4.4), (3.9, -4.4), (5.5, -2.8), (5.5, 2.9), (3.9, 4.5), (-4.6, 4.5), (-5.5, 3.6), (-5.5, -3.5)]
b.sweep(quay, [(0.32, 0), (0.24, 0.35), (0.16, 0.36), (0.08, 0.82)], S)
b.sweep(quay, [(0.08, 0.82), (0.2, 0.86), (0.2, top - 0.05), (0.15, top)], T)
b.fill([offset(quay, 0.15)], top, S)
for i, (p, q) in enumerate(zip(quay, quay[1:] + quay[:1])):
    e = ((q[0] - p[0]), (q[1] - p[1])); L = math.hypot(*e); n = (e[1] / L, -e[0] / L)
    f = Fr(((p[0] + q[0]) / 2 + n[0] * 0.17, (p[1] + q[1]) / 2 + n[1] * 0.17, 0), (n[0], n[1], 0.0))
    b.ashlar(f, -L / 2 + 0.1, L / 2 - 0.1, 0.38, 0.8, [], S, int(L * 0.6), i, h=0.2, proud=0.03)
fr = Fr((AX, -4.6, 0), (0, -1, 0))
b.steps(fr, 2.2, 5, 0.22, 0.26, T)
for s in (-1, 1):
    x = AX + s * 1.25
    b.cbox(x, -5.15, 0, 0.32, 1.35, 0.75, S); b.cbox(x, -5.15, 0.75, 0.42, 1.42, 0.1, T, bottom=True)
    b.cbox(x, -4.62, 0.85, 0.36, 0.36, 0.7, S); b.cbox(x, -4.62, 1.55, 0.46, 0.46, 0.1, T, bottom=True); b.lantern(x, -4.62, 1.65)
rim = offset(quay, -0.02)
rail = lambda pts: b.railing([(x, y, top) for x, y in pts], 0.55, D, step=1.1, t=0.045)
rail([(AX + 1.5, -4.4), rim[1], rim[2], rim[3], rim[4], rim[5], rim[6], rim[7], rim[0], (AX - 1.5, -4.4)])

# --- the tower
seg = 28
b.lathe(AX, 0, [(2.55, top), (2.55, top + 0.3), (2.42, top + 0.42), (2.34, top + 0.9), (2.22, top + 1.0)], seg, S)
z0, z1, n = top + 1.0, 17.0, 7
rad = lambda z: 1.22 + 0.9 * (1 - (z - z0) / (z1 - z0)) ** 1.35
prof, mats = [(rad(z0), z0)], []
for i in range(n):
    for k in (0.5, 1):
        z = z0 + (z1 - z0) * (i + k) / n
        prof.append((rad(z), z)); mats.append(W if i % 2 == 0 else R)
b.lathe(AX, 0, prof, seg, mats)
for i in range(18):  # stair windows climb around the shaft, three to a turn
    z, ang = 4.35 + (i // 3) * 2.05, (i % 3) * 120 + (i // 3) * 40 + 20
    f = around(AX, 0, rad(z + 0.45), ang)
    b.proud_window(f, H(0, z, 0.5, 0.95, 'r', sur=0.1, seg=6), T, D, wall_gap=0.16, out=0.14)
    b.fbox(f, -0.36, 0.36, z - 0.2, z - 0.1, -0.2, 0.16, T, skip='k')
f = around(AX, 0, 2.2, 0)  # door under a small pediment
b.fbox(f, -0.75, 0.75, top, top + 0.22, 0, 0.75, T, skip='kb')
b.fbox(f, -0.68, -0.48, top + 0.22, top + 2.0, -0.1, 0.34, T, skip='kb'); b.fbox(f, 0.48, 0.68, top + 0.22, top + 2.0, -0.1, 0.34, T, skip='kb')
b.opening(f, H(0, top + 0.22, 0.96, 1.78, 'r', sur=0, sill=False, kind='door', nx=2), T, 0.0001, None, D, base=0.14)
b.extrude(f, [(-0.82, top + 2.0), (0.82, top + 2.0), (0.82, top + 2.14), (0, top + 2.6), (-0.82, top + 2.14)], -0.3, 0.44, T)
b.fbox(f, -0.09, 0.09, top + 2.16, top + 2.4, 0.44, 0.5, 'Light')

# --- gallery, watch room, lantern
b.lathe(AX, 0, [(1.24, 16.7), (1.36, 16.75), (1.36, 17.0), (1.42, 17.1), (1.7, 17.45), (2.12, 17.65), (2.2, 17.66), (2.2, 17.86), (2.1, 17.9), (1.2, 17.9)], seg, [T, T, S, S, S, T, T, T, D])
for i in range(14):  # brackets under the gallery
    f = around(AX, 0, 1.3, i * 360 / 14 + 12.8)
    b.bracket(f, 0, 0.14, 16.8, 17.64, 0.72, T)
for i in range(20):
    x, y = circle(AX, 0, 2.08, 20)[i]
    b.beam((x, y, 17.88), (x, y, 18.68), 0.05, D)
for z in (18.12, 18.38, 18.66): b.hoop(AX, 0, 2.08, z, 0.05, 20, D)
b.lathe(AX, 0, [(1.4, 17.9), (1.4, 18.0), (1.3, 18.06), (1.3, 18.95), (1.42, 19.0), (1.5, 19.12), (1.5, 19.22), (0.5, 19.24)], seg, [R, R, W, T, T, T, D])
for a in range(0, 360, 45):
    b.proud_window(around(AX, 0, 1.29, a), H(0, 18.22, 0.42, 0.52, 'r', sur=0.07, seg=6), T, D, wall_gap=0.12, out=0.07)
b.lathe(AX, 0, [(0.55, 19.24), (0.55, 19.5), (0.4, 19.6), (0.4, 19.78)], 12, D)
lens = [(0.42, 19.78)]
for i in range(7):  # ridged Fresnel lens, widest at the lamp height
    z, dz = 19.78 + i * 0.235, 0.235
    r = lambda q: 0.42 + 0.3 * math.cos((q - LAMP_Z) / 0.95 * 1.25)
    lens += [(r(z + dz * 0.2) + 0.05, z + dz * 0.2), (r(z + dz * 0.8) + 0.05, z + dz * 0.8), (r(z + dz), z + dz)]
b.lathe(AX, 0, lens, 16, 'Light')
b.lathe(AX, 0, [(0.5, 21.42), (0.5, 21.52), (0.1, 21.7)], 12, 'Wall_Brass')
cage = circle(AX, 0, 1.2, 12)
for i, (x, y) in enumerate(cage):
    b.beam((x, y, 19.22), (x, y, 21.95), 0.07, D)
for z in (19.24, 20.12, 21.0, 21.86): b.hoop(AX, 0, 1.2, z, 0.07, 12, D)
b.lathe(AX, 0, [(1.0, 21.9), (1.42, 21.92), (1.46, 22.0), (1.42, 22.08), (1.3, 22.12), (1.16, 22.42), (0.86, 22.72), (0.5, 22.9), (0.24, 22.96)], seg, [D, R, R, R, R, R, R, R])
b.lathe(AX, 0, [(0.24, 22.96), (0.24, 23.12), (0.32, 23.16), (0.2, 23.34), (0, 23.4)], 10, D)
b.beam((AX, 0, 23.35), (AX, 0, 24.0), 0.05, D, caps=True)
b.beam((AX - 0.3, 0, 23.72), (AX + 0.36, 0, 23.72), 0.04, 'Wall_Brass', caps=True)

# --- keeper's cottage: two low floors, slate roof, brick chimney
x0, x1, y0, y1, eave = -5.0, -0.6, -1.75, 1.75, 4.1
b.sweep(rect(x0, x1, y0, y1), [(0.1, top), (0.1, top + 0.22), (0, top + 0.28)], S)
gw = lambda xs, y, h=0.85: [H(x, y, 0.62, h, sur=0.09) for x in xs]
front = gw((-1.55, 0.75), top + 0.55) + gw((-1.55, 0.75), top + 1.95, 0.72) + [H(-0.4, top + 0.12, 0.72, 1.42, sur=0.12, sill=False, kind='door', dmat=R)]
kw = dict(smat=T, fmat=W)
b.facade(Fr(((x0 + x1) / 2, y0, 0), (0, -1, 0)), x1 - x0, eave - top, front, W, b0=top, **kw)
b.facade(Fr(((x0 + x1) / 2, y1, 0), (0, 1, 0)), x1 - x0, eave - top, gw((-1.5, 0, 1.5), top + 0.55) + gw((-1.5, 0, 1.5), top + 1.95, 0.72), W, b0=top, **kw)
rise, hd = 1.85, (y1 - y0) / 2
gab = [(-hd, top), (hd, top), (hd, eave), (0, eave + rise), (-hd, eave)]
b.facade(Fr((x0, 0, 0), (-1, 0, 0)), 0, 0, gw((-0.95, 0.95), top + 0.55) + gw((-0.95, 0.95), top + 1.95, 0.72) + [H(0, top + 3.3, 0.5, 0.75, 'r', sur=0.08, seg=6)], W, outline=gab, **kw)
b.face([(x1, -hd, eave), (x1, hd, eave), (x1, 0, eave + rise)], W); b.box(x1 - 0.01, x1, y0, y1, top, eave, W, skip='lfktb')
ov, k = 0.28, rise / hd
ye, ze, rz = hd + ov, eave - ov * k + 0.06, eave + rise + 0.06
for s in (-1, 1):
    a, c = (x0 - 0.22, s * ye, ze), (x1 + 0.12, s * ye, ze)
    ra, rc = (x0 - 0.22, 0, rz), (x1 + 0.12, 0, rz)
    b.shingle(*((a, c, rc, ra) if s < 0 else (c, a, ra, rc)), 8, 'Wall_Slate', 0.06)
    b.face(((c, a, ra, rc) if s < 0 else (a, c, rc, ra)), T)
    b.beam((x0 - 0.2, s * ye, ze - 0.03), (x0 - 0.2, 0, rz - 0.03), 0.1, T, 0.2, caps=True, up=(0, 0, 1))
    b.beam((x0 - 0.2, s * (ye + 0.03), ze - 0.02), (x1, s * (ye + 0.03), ze - 0.02), 0.1, D, caps=True)
b.beam((x0 - 0.24, 0, rz + 0.04), (x1 + 0.2, 0, rz + 0.04), 0.14, D, caps=True)
b.box(-4.6, -4.0, -0.4, 0.4, eave + 0.9, 7.2, R, skip='b'); b.sweep(rect(-4.6, -4.0, -0.4, 0.4), [(0, 6.85), (0.09, 6.92), (0.09, 7.15), (0, 7.25)], T); b.fill([rect(-4.6, -4.0, -0.4, 0.4)], 7.25, T)
for y in (-0.18, 0.18): b.lathe(-4.3, y, [(0.13, 7.25), (0.1, 7.6), (0.07, 7.6), (0, 7.5)], 8, 'Wall_Brass')
b.extrude(Fr((-3.2, y0, 0), (0, -1, 0)), [(-0.6, 2.72), (0.6, 2.72), (0.6, 2.8), (0, 3.06), (-0.6, 2.8)], 0, 0.5, 'Wall_Slate')  # porch hood
b.fbox(Fr((-3.2, y0, 0), (0, -1, 0)), -0.55, 0.55, top, top + 0.12, 0, 0.45, T, skip='kb')
b.lantern(-2.5, y0 - 0.18, 2.35, s=0.2, h=0.28)

# --- yard: oil store, bench, flagpole
b.sweep(rect(3.5, 4.9, 1.2, 2.9), [(0, top), (0, top + 1.3)], S); b.sweep(rect(3.5, 4.9, 1.2, 2.9), [(0, top + 1.3), (0.12, top + 1.34), (0.12, top + 1.46)], T)
q = [(x, y, top + 1.46) for x, y in offset(rect(3.5, 4.9, 1.2, 2.9), 0.12)]; pk = [(4.2, 1.9, top + 2.1), (4.2, 2.2, top + 2.1)]
b.shingle(q[0], q[1], pk[0], pk[0], 4, 'Wall_Slate'); b.shingle(q[1], q[2], pk[1], pk[0], 4, 'Wall_Slate'); b.shingle(q[2], q[3], pk[1], pk[1], 4, 'Wall_Slate'); b.shingle(q[3], q[0], pk[0], pk[1], 4, 'Wall_Slate')
b.opening(Fr((4.2, 1.2, 0), (0, -1, 0)), H(0, top + 0.02, 0.6, 1.05, sur=0.09, sill=False, kind='door'), T, 0.0001, T, D, base=0.02)
b.proud_window(Fr((4.9, 2.05, 0), (1, 0, 0)), H(0, top + 0.5, 0.5, 0.5, sur=0.07), T, D, wall_gap=0.05, out=0.06)
b.lathe(-4.7, -3.4, [(0.14, top), (0.14, top + 0.25), (0.05, top + 0.35), (0.03, 6.2)], 6, W); b.lathe(-4.7, -3.4, [(0.03, 6.2), (0.09, 6.27), (0, 6.36)], 6, 'Wall_Brass')
b.face([(-4.66, -3.4, 5.5), (-3.6, -3.5, 5.45), (-3.6, -3.5, 6.05), (-4.66, -3.4, 6.1)], R); b.face([(-4.66, -3.4, 5.5), (-3.6, -3.5, 5.45), (-3.6, -3.5, 6.05), (-4.66, -3.4, 6.1)][::-1], R)
b.box(-3.0, -1.7, -2.55, -2.2, top + 0.24, top + 0.32, 'Wall_Timber', skip=''); b.box(-2.9, -2.75, -2.5, -2.25, top, top + 0.24, D); b.box(-1.95, -1.8, -2.5, -2.25, top, top + 0.24, D)
b.export('vpn')
print('LAMP', AX, 0, LAMP_Z)
