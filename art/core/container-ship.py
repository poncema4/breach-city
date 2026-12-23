"""Moored container feeder, bow to the front, waterline at zero."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('container-ship')
P, SL, D, O, T, RU, ST, C = 'Wall_Pale', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal', 'Wall_Rust', 'Wall_Steel', 'Wall_Concrete'
sheer = lambda s: 1.5 * max(0, 1 - s / .22) ** 2 + .25 * max(0, (s - .85) / .15) ** 2
DK = 2.3
R = m.hull([(-1.2, 4.1, -26.8, 28.0, 2.0, .55), (.15, 4.75, -27.6, 29.0, 2.0, .7), (.45, 4.8, -27.8, 29.2, 2.0, .74), (.62, 4.82, -27.9, 29.25, 2.05, .75), (2.95, 5.0, -29.9, 29.8, 2.5, .9)],
           sheer, [RU, RU, P, SL], DK, C, P, 22)
# Bulbous nose, just awash
m.lathe((0, -26.4, -.35), [(.62, 0), (.6, .9), (.45, 1.6), (.2, 2.0), (0, 2.1)], 12, RU, (0, -1, 0), curved=True)
# Containers: only faces that can be seen are made
CW, CL, CH = 1.24, 3.05, 1.22
NX, NY = 7, 11
Y0 = -20.6
prof = [2, 3, 3, 2, 3, 3, 3, 2, 3, 3, 2]
H = {}
for j in range(NY):
    for i in range(NX):
        h = prof[j] - ((i * 5 + j * 3) % 7 == 0) - (j == 0 and i in (0, 6)) * 1
        H[i, j] = 0 if j == 0 and i in (0, 6) else max(1, h)
cols = [RU, T, O, SL, P, T, RU, O]
for j in range(NY):
    y = Y0 + j * (CL + .12) + (j // 4) * .5
    cw = 3.3 if j == 0 else 4.42
    m.box(-cw, cw, y - .02, y + CL + .02, DK, DK + .5, D)  # hatch coaming
    for i in range(NX):
        x = (i - 3) * (CW + .03)
        for k in range(H[i, j]):
            z = DK + .5 + k * (CH + .02); mt = cols[(i * 3 + j * 5 + k * 2 + (i * j) % 3) % 8]
            x0, x1, y0, y1 = x - CW / 2, x + CW / 2, y, y + CL
            if k == H[i, j] - 1: m.face([(x0, y0, z + CH), (x1, y0, z + CH), (x1, y1, z + CH), (x0, y1, z + CH)], mt)
            for s in (-1, 1):
                if H.get((i + s, j), 0) <= k:
                    f = Frame((x1, y0, z), (0, 1, 0)) if s > 0 else Frame((x0, y1, z), (0, -1, 0))
                    m.face([f.p(0, 0), f.p(CL, 0), f.p(CL, CH), f.p(0, CH)], mt)
                    if i in (0, 6):
                        for q in range(5): m.fbox(f, .3 + q * .56, .5 + q * .56, .1, CH - .1, 0, .035, mt, 'tb')
            for s in (-1, 1):
                if H.get((i, j + s), 0) <= k or (s > 0 and j % 4 == 3) or (s < 0 and j % 4 == 0):
                    f = Frame((x0, y0, z), (1, 0, 0)) if s < 0 else Frame((x1, y1, z), (-1, 0, 0))
                    m.face([f.p(0, 0), f.p(CW, 0), f.p(CW, CH), f.p(0, CH)], mt)
                    if j in (0, NY - 1):
                        for u in (.3, .5, .74, .94): m.fbox(f, u - .02, u + .02, .06, CH - .06, 0, .04, ST, 'tb')
for y in (Y0 + 4 * (CL + .12) + .2, Y0 + 8 * (CL + .12) + .7):  # lashing bridges
    for x in (-4.5, -1.5, 1.5, 4.5): m.tube([(x, y, DK), (x, y, DK + 3.2)], .07, ST, 4, False)
    m.box(-4.7, 4.7, y - .16, y + .16, DK + 1.7, DK + 1.78, ST, '')
# Accommodation block with a full-width bridge
ay, ay1 = 17.2, 22.0
b = rect(-3.6, 3.6, ay, ay1)
m.block(b, DK, DK + 4.2, (7, 4, 7, 4), 3, (.62, .7), depth=.1, band=.07, pier_mat=P, band_mat=P, edge=.2)
for k in (1, 2):
    z = DK + 1.4 * k; m.box(-4.4, 4.4, ay1 - .1, ay1 + 1.1, z - .05, z + .03, ST, ''); m.railing([(-4.35, ay1 + .1, z + .03), (-4.35, ay1 + 1.05, z + .03), (4.35, ay1 + 1.05, z + .03), (4.35, ay1 + .1, z + .03)], .55, P, 1.45, .03, mid=False)
z = DK + 4.2
m.loft(rect(-3.7, 3.7, ay - .1, ay1 + .1), [(0, z), (.12, z + .02), (.12, z + .14), (0, z + .18)], RU, SL)
w0, w1 = chamfered(-4.5, 4.5, ay - .3, ay + 2.6, (.6, .6, 0, 0)), chamfered(-4.65, 4.65, ay - .55, ay + 2.7, (.65, .65, 0, 0))
m.loft(w0, [(-.3, z + .18), (0, z + .3), (0, z + .62)], P); m.raked(w0, z + .62, w1, z + 1.55, (10, 1, 3, 10, 3, 1), 1, D, P, (), .1, .05)
m.loft(w1, [(0, z + 1.55), (.12, z + 1.58), (.12, z + 1.74), (-.1, z + 1.8)], P, SL)
zt = z + 1.8
m.tube([(0, ay + 1.5, zt), (0, ay + 1.5, zt + 2.3)], .1, P, 6); m.box(-1.0, 1.0, ay + 1.45, ay + 1.55, zt + 1.3, zt + 1.4, P, ''); m.box(-.75, .75, ay + 1.36, ay + 1.52, zt + 1.75, zt + 1.93, RU, '')
for x in (-.95, .95): m.lathe((x, ay + 1.5, zt + 1.4), [(.08, 0), (.08, .14), (0, .2)], 6, 'Light', smooth=False)
m.lathe((0, ay + 1.5, zt + 2.3), [(.09, 0), (.09, .16), (0, .24)], 6, 'Light', smooth=False)
for x in (-2.6, 2.6): m.lathe((x, ay + 1.3, zt), [(.3, 0), (.38, .22), (.3, .5), (0, .62)], 10, P, curved=True)
# Funnel, lifeboats, stern gear
m.rings([(chamfered(-1.2, 1.2, 23.4, 25.6, (.5,) * 4), DK), (chamfered(-1.0, 1.0, 23.7, 25.6, (.45,) * 4), DK + 4.6)], T, D)
m.loft(chamfered(-1.06, 1.06, 23.62, 25.6, (.46,) * 4), [(0, DK + 3.3), (.05, DK + 3.32), (.05, DK + 3.95), (0, DK + 3.97)], O)
for x in (-.4, .4): m.lathe((x, 24.7, DK + 4.6), [(.22, 0), (.2, .55), (.14, .55), (.12, .2)], 8, D)
for s in (-1, 1):
    m.lathe((s * 4.2, 18.2, DK + 1.85), [(0, 0), (.3, .15), (.42, .6), (.42, 1.6), (.3, 2.1), (0, 2.3)], 10, O, (0, 1, 0), curved=True)
    for y in (18.7, 20.0): m.tube(fillet([(s * 3.65, y, DK + .9), (s * 4.75, y, DK + 1.35), (s * 4.75, y, DK + 2.6), (s * 4.1, y, DK + 2.75)], .3, 2), .06, P, 5)
    for y in (26.6, 28.0): m.lathe((s * 2.6, y, DK + .1), [(.2, 0), (.14, .1), (.14, .4), (.22, .44), (.22, .54), (0, .56)], 8, D)
    m.lathe((s * 1.3 - .45, 27.3, DK + .55), [(0, 0), (.38, 0), (.38, .1), (.24, .1), (.24, .8), (.38, .8), (.38, .9), (0, .9)], 10, T, (1, 0, 0))
    # anchors in their pockets
    a, c = V(R[3][3]), V(R[4][3]); p = a.lerp(c, .62); q = a.lerp(c, .3); o = V((s, -.8, -.25)).normalized()
    p, q = (V((s * v.x, v.y, v.z)) for v in (p, q))
    m.lathe(p - o * .1, [(.34, 0), (.34, .2), (.2, .2), (0, .12)], 10, D, o); m.tube([p + o * .06, q + o * .12], .08, D, 5); m.tube([q + o * .12 + V((s * .1, .3, .1)), q + o * .14 - Z * .1, q + o * .12 + V((-s * .1, -.3, .1))], .07, D, 5, caps=True)
    m.railing([(s * 4.75, a, DK + .66) for a in (14.6, 17.0)], .5, P, 1.2, .03, mid=False)
# Forecastle: breakwater, windlass, foremast
fz = DK + .45
m.face([(-3.7, -21.4, DK), (3.7, -21.4, DK), (3.4, -21.9, fz + 1.1), (-3.4, -21.9, fz + 1.1)], P); m.face([(3.7, -21.38, DK), (-3.7, -21.38, DK), (-3.4, -21.88, fz + 1.1), (3.4, -21.88, fz + 1.1)], P)
for s in (-1, 1): m.lathe((s * .95 - .5, -23.6, fz + .3), [(0, 0), (.4, 0), (.4, .12), (.24, .12), (.24, .88), (.4, .88), (.4, 1.0), (0, 1.0)], 10, T, (1, 0, 0))
m.tube([(0, -25.4, fz + .2), (0, -25.4, fz + 4.0)], .11, P, 6); m.tube([(0, -23.9, fz), (0, -25.35, fz + 2.6)], .07, P, 5); m.lathe((0, -25.4, fz + 4.0), [(.1, 0), (.1, .16), (0, .26)], 6, 'Light', smooth=False); m.box(-.5, .5, -25.46, -25.34, fz + 3.1, fz + 3.18, P, '')
# Draught marks and a lit gangway
for s in (-1, 1):
    for k in range(4): m.box(*sorted((s * 4.93, s * 5.0)), 15.2, 15.45, .8 + k * .4, 1.0 + k * .4, P, 'kf')
m.export()
