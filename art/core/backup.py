"""Backup vault: an octagonal fortress with battered walls and a round bank-vault door."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('backup')
C, S, T, P, D, ST, B, SL = 'Wall_Concrete', 'Wall_Stone', 'Wall_Trim', 'Wall_Plinth', 'Wall_Dark', 'Wall_Steel', 'Wall_Brass', 'Wall_Slate'
O8 = ngon(8, 1)
ap = lambda z: 6.55 - (z - 1.0) * .155  # wall face distance at a height


def octa(prof, mat, cap=None, skip=()):
    m.loft(O8, [(p[0] - 1, *p[1:]) for p in prof], mat, cap, skip)


# Forecourt and plinth
m.loft(chamfered(-7.85, 7.85, -7.9, 7.6, (1.8,) * 4), [(0, 0), (0, .22), (-.06, .28)], P, P)
octa([(7.1, .28), (7.1, .8), (6.95, .95), (6.6, 1.0)], P)
# Battered wall in deep courses
prof, z = [(ap(1.0), 1.0)], 1.0
for k in range(6):
    z1 = z + 1.1
    prof += [(ap(z1 - .1), z1 - .1), (ap(z1) - .09, z1 - .05), (ap(z1), z1)]
    z = z1
octa(prof, C)
W = z
octa([(ap(W), W), (ap(W) + .12, W + .05), (ap(W) + .12, W + .22), (ap(W) + .42, W + .62), (ap(W) + .42, W + 1.05), (ap(W) + .36, W + 1.1), (ap(W) - .1, W + 1.1), (ap(W) - .1, W + .75)], S, P)
a = ap(W) + .42
fw = 2 * a * math.tan(math.pi / 8)
faces = []
for k in range(8):  # one frame per side, origin at the middle of the wall foot
    t = -math.pi / 2 + k * math.pi / 4
    n = V((math.cos(t), math.sin(t), 0))
    faces.append((n, Z.cross(n)))
for k, (n, u) in enumerate(faces):
    f = Frame(n * a, u)
    for i in range(6):  # corbels under the parapet
        x = (i - 2.5) * .74
        m.fbox(f, x - .13, x + .13, W + .2, W + .62, -.42, -.02, S, 't')
    for i in range(3):  # merlons with sloped caps
        x = (i - 1) * 1.55
        q = [f.p(x - .48, 0, 0).to_2d(), f.p(x + .48, 0, 0).to_2d(), f.p(x + .48, 0, -.52).to_2d(), f.p(x - .48, 0, -.52).to_2d()]
        m.loft([tuple(p) for p in q], [(-.03, W + 1.1), (-.03, W + 1.62), (.05, W + 1.66), (.05, W + 1.76), (-.12, W + 1.9)], S, T)


def slit(f, x, v, h, w=.3):
    """Deep arrow slit in a splayed stone surround."""
    m.fbox(f, x - w / 2 - .2, x - w / 2, v - .1, v + h + .1, 0, .2, T, 'b')
    m.fbox(f, x + w / 2, x + w / 2 + .2, v - .1, v + h + .1, 0, .2, T, 'b')
    m.fbox(f, x - w / 2 - .28, x + w / 2 + .28, v + h + .1, v + h + .3, 0, .27, T)
    m.fbox(f, x - w / 2 - .28, x + w / 2 + .28, v - .28, v - .1, 0, .27, T)
    m.fbox(f, x - w / 2, x + w / 2, v - .1, v, 0, .1, T, 'lrb')
    m.fbox(f, x - w / 2, x + w / 2, v + h, v + h + .1, 0, .1, T, 'lrt')
    m.pane([f.p(x - w / 2, v, .03), f.p(x + w / 2, v, .03), f.p(x + w / 2, v + h, .03), f.p(x - w / 2, v + h, .03)])


for k, (n, u) in enumerate(faces):
    if k == 0: continue
    v = V((-n.x * .155, -n.y * .155, 1))
    f = Frame(n * ap(0), u, v)
    for x in (-1.3, 0, 1.3):
        slit(f, x, 4.95, 1.1)
    # Armoured ventilation louvre low on the wall
    m.fbox(f, -1.35, -1.1, 1.75, 4.0, 0, .3, ST, 'b'); m.fbox(f, 1.1, 1.35, 1.75, 4.0, 0, .3, ST, 'b')
    m.fbox(f, -1.35, 1.35, 4.0, 4.25, 0, .34, ST); m.fbox(f, -1.35, 1.35, 1.5, 1.75, 0, .34, ST)
    m.face([f.p(-1.1, 1.75, .04), f.p(1.1, 1.75, .04), f.p(1.1, 4, .04), f.p(-1.1, 4, .04)], D)
    for i in range(6):
        z = 1.82 + i * .37
        m.face([f.p(-1.1, z, .24), f.p(1.1, z, .24), f.p(1.1, z + .3, .06), f.p(-1.1, z + .3, .06)], SL)
        m.face([f.p(-1.1, z, .06), f.p(1.1, z, .06), f.p(1.1, z, .24), f.p(-1.1, z, .24)], SL)

# Stepped buttresses on the six free corners
for k in range(8):
    if k in (0, 7): continue
    t = -math.pi / 2 + math.pi / 8 + k * math.pi / 4
    n = V((math.cos(t), math.sin(t), 0)); f = Frame((0, 0, 0), Z.cross(n))
    for w, pts in ((.72, [(8.12, .28), (8.12, .85), (7.98, 1.0)]), (.62, [(7.98, 1.0), (7.72, 3.3), (7.2, 3.95)]), (.5, [(7.2, 3.95), (6.9, 6.2), (6.0, 7.0)])):
        lo, hi, r0 = pts[0][1], pts[-1][1], 5.6
        mats = [S, T] if w < .7 else [P, P]
        for (d0, z0), (d1, z1), mt in zip(pts, pts[1:], mats):
            m.face([f.p(-w, z0, d0), f.p(w, z0, d0), f.p(w, z1, d1), f.p(-w, z1, d1)], mt)
        for s in (-1, 1):
            q = [f.p(s * w, z, d) for d, z in pts] + [f.p(s * w, hi, r0), f.p(s * w, lo, r0)]
            m.face(q if s < 0 else q[::-1], S if w < .7 else P)
        # ledge where a wider stage stops behind the narrower one above
        w2 = {.72: .62, .62: .5}.get(w)
        if w2:
            for s in (-1, 1):
                q = [f.p(s * w2, hi, pts[-1][0]), f.p(s * w, hi, pts[-1][0]), f.p(s * w, hi, r0), f.p(s * w2, hi, r0)]
                m.face(q if s > 0 else q[::-1], T)

# Portal block with a true round opening
X, Y, ZT, CZ, R = 3.05, -6.85, 6.62, 3.5, 2.45
m.loft(rect(-X, X, Y, -4.6), [(.14, .28), (.14, .82), (0, .95)], P, skip=(2,))
N = 40
circ = [(R * math.cos(2 * math.pi * i / N), R * math.sin(2 * math.pi * i / N)) for i in range(N)]
zlo, zhi = .95 - CZ, ZT - CZ


def hit(c):
    k = min(X / abs(c[0]) if abs(c[0]) > 1e-6 else 9e9, (zhi if c[1] > 0 else -zlo) / abs(c[1]) if abs(c[1]) > 1e-6 else 9e9)
    return (c[0] * k, c[1] * k)


for i in range(N):
    p, q = circ[i], circ[(i + 1) % N]
    e, g = hit(p), hit(q)
    poly = [p, e]
    if abs(e[0] - g[0]) > 1e-4 and abs(e[1] - g[1]) > 1e-4:
        poly.append((X if p[0] > 0 else -X, zhi if p[1] > 0 else zlo))
    m.face([(x, Y, CZ + z) for x, z in poly + [g, q]], S)
for s in (-1, 1):
    q = [(s * X, Y, .95), (s * X, -4.6, .95), (s * X, -4.6, ZT), (s * X, Y, ZT)]
    m.face(q if s > 0 else q[::-1], S)
m.loft(rect(-X, X, Y, -4.4), [(0, ZT), (.1, ZT + .06), (.1, ZT + .2), (.3, ZT + .4), (.3, ZT + .66), (.2, ZT + .74), (-.3, ZT + 1.0)], T, S, skip=(2,))
for s in (-1, 1):  # corner piers of the portal
    for j in range(6):
        x0, x1 = sorted((s * (X + .06), s * (X - (.62 if j % 2 else .42))))
        m.box(x0, x1, Y - .07, Y + .5, 1.0 + j * .94, 1.0 + j * .94 + .8, T, 'k')
ax, c = V((0, -1, 0)), V((0, Y, CZ))
m.lathe(c, [(R, -.75), (R, 0)][::-1], N, D, ax)  # reveal, seen from inside the opening
m.lathe(c, [(R + .42, 0), (R + .42, .16), (R + .3, .26), (R + .06, .26), (R, .16), (R, 0)], N, ST, ax)
for i in range(24):  # bolt heads on the frame
    t = 2 * math.pi * (i + .5) / 24
    lamp = i % 3 == 1  # every third one is a status lamp
    m.lathe(c + V((math.cos(t), 0, math.sin(t))) * (R + .18) + ax * .26, [(.1, 0), (.1, .08), (0, .08)] if lamp else [(.085, 0), (.085, .07), (0, .07)], 6, 'Light' if lamp else D, ax, smooth=False)
m.lathe(c, [(R, -.6), (0, -.6)], 20, D, ax, smooth=False)
# Door plug: stepped steel disc
m.lathe(c, [(R - .12, -.6), (R - .12, .1), (R - .26, .24), (R - .62, .24), (R - .66, .18), (1.62, .18), (1.56, .3), (1.16, .3), (1.1, .4), (.62, .4), (.55, .48), (0, .48)], N, ST, ax)
for i in range(16):  # locking bolts shot into the frame
    t = 2 * math.pi * (i + .5) / 16
    d = V((math.cos(t), 0, math.sin(t))); side = ax.cross(d)
    if d.x < -.6 and abs(abs(d.z * 2) - 1.1) < .6: continue  # the hinge straps pass here
    m.tube([c + d * 1.6 + ax * .33, c + d * (R + .02) + ax * .33], .085, B, 6)
    g = Frame(c + d * 1.84 + ax * .18, side, d)
    if g.n.dot(ax) < 0: g = Frame(c + d * 1.84 + ax * .18, -side, d)
    m.fbox(g, -.15, .15, 0, .26, 0, .29, D)
m.lathe(c + ax * .48, [(.2, 0), (.2, .2)], 12, D, ax)
m.wheel(c + ax * .7, ax, 1.0, B, 5, .075, 24, 6)
for i in range(5):  # grips on the wheel
    t = 2 * math.pi * (i + .25) / 5
    d = V((1, 0, 0)) * math.cos(t) + ax.cross(V((1, 0, 0))) * math.sin(t)
    m.tube([c + ax * .7 + d * .95, c + ax * .7 + d * 1.24], .07, B, 6, caps=True)
for z in (CZ + 1.1, CZ - 1.1):  # hinges on the left
    m.lathe((-2.88, Y - .36, z - .55), [(0, 0), (.2, 0), (.27, .08), (.27, .4), (.23, .42), (.23, .68), (.27, .7), (.27, 1.02), (.2, 1.1), (0, 1.1)], 12, SL)
    m.box(-3.1, -2.66, Y - .3, Y, z - .42, z + .42, SL, 'k')
    L = Frame((-2.85, Y - .34, z), (1, 0, 0))
    q = [(0, -.3), (1.55, -.16), (1.55, .16), (0, .3)]
    m.face([L.p(x, v, .1) for x, v in q], SL)
    for (x0, v0), (x1, v1) in zip(q, q[1:] + q[:1]):
        m.face([L.p(x0, v0, -.14), L.p(x1, v1, -.14), L.p(x1, v1, .1), L.p(x0, v0, .1)], SL)
    for x in (.5, .95, 1.35):
        m.lathe(L.p(x, 0, .1), [(.07, 0), (.07, .05), (0, .05)], 6, B, ax, smooth=False)
# Threshold, lamps, bollards
m.box(-1.9, 1.9, -7.7, Y - .14, .28, .52, ST)
m.box(-1.6, 1.6, -7.4, Y - .14, .52, .76, ST)
m.box(-1.1, 1.1, Y - .32, Y - .02, ZT - .28, ZT - .06, D, 'k')
m.face([(-1.0, Y - .33, ZT - .25), (1.0, Y - .33, ZT - .25), (1.0, Y - .33, ZT - .1), (-1.0, Y - .33, ZT - .1)], 'Light')
for x in (-4.3, 4.3):
    m.lathe((x, -7.15, .28), [(.2, 0), (.2, .15), (.09, .28), (.07, 2.4), (.2, 2.5)], 8, D)
    m.lathe((x, -7.15, 2.78), [(.17, 0), (.23, .45)], 8, 'Light', smooth=False)
    m.lathe((x, -7.15, 3.23), [(.23, 0), (.33, 0), (.1, .2), (0, .36)], 8, D, smooth=False)
for x in (-3.4, -2.6, 2.6, 3.4):
    m.lathe((x, -7.55, .28), [(.13, 0), (.13, .55), (.09, .64), (0, .66)], 8, B)

# Upper keep: octagonal drum with slits, lead dome, beacon
z0 = W + .7
octa([(3.95, z0), (3.95, z0 + .5), (3.8, z0 + .6), (3.74, z0 + 1.62)], C)
for k, (n, u) in enumerate(faces):
    f = Frame(n * 3.78, u)
    for x in (-.7, .7):
        slit(f, x, z0 + .72, .56, .3)
octa([(3.72, z0 + 1.62), (3.95, z0 + 1.74), (3.95, z0 + 1.92), (4.1, z0 + 1.98), (4.1, z0 + 2.17), (3.6, z0 + 2.24)], T)
octa([(3.6, z0 + 2.24), (3.3, z0 + 2.56), (2.7, z0 + 2.86), (1.8, z0 + 3.09), (.8, z0 + 3.19)], SL)
for x, y in O8:
    q = V((x, y, 0)).normalized() / math.cos(math.pi / 8)
    m.tube([q * r + Z * z for r, z in ((3.6, z0 + 2.24), (3.3, z0 + 2.56), (2.7, z0 + 2.86), (1.8, z0 + 3.09), (.8, z0 + 3.19))], .07, SL, 4, False)
octa([(.85, z0 + 3.12), (.85, z0 + 3.39), (.98, z0 + 3.43), (.98, z0 + 3.52), (.4, z0 + 3.65)], T, T)
m.lathe((0, 0, z0 + 3.65), [(.2, 0), (.2, .3), (0, .44)], 8, 'Light', smooth=False)
m.export()
