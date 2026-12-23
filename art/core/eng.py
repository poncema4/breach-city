"""Engineering station: a three-bay brick workshop where the port's machines are programmed, with a robot arm on test."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('eng')
C, BR, P, ST, SL, D, O, T = 'Wall_Concrete', 'Wall_Brick', 'Wall_Trim', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal'
m.yard()
X, Y0, Y1, H, W = 6.75, -1.4, 6.5, 4.7, 4.5
b = rect(-X, X, Y0, Y1)
m.loft(b, [(.08, .14), (.08, .8), (0, .9)], C)
kw = dict(depth=.2, band=.12, pier_mat=BR, band_mat=BR, sill=P, mullion=SL, edge=.15)
f = Frame((-X, Y0, 0), (1, 0, 0))
m.face([f.p(0, .9), f.p(2 * X, .9), f.p(2 * X, H), f.p(0, H)], BR)
m.facade((X, Y0), (X, Y1), .9, H, 7, 2, (.76, 1.3), **kw); m.facade((X, Y1), (-X, Y1), .9, H, 12, 2, (.76, 1.3), **kw); m.facade((-X, Y1), (-X, Y0), .9, H, 7, 2, (.76, 1.3), **kw)
m.loft(b, [(0, H), (.12, H + .05), (.12, H + .24), (0, H + .3)], P, SL)
# Three barrel vaults, each closed by a fan-lit glass end
RISE = 2.0; z = H + .3
for k in range(3):
    x0 = -X + k * W; xc = x0 + W / 2; r = W / 2 - .02
    pt = m.vault(x0 + .02, x0 + W - .02, Y0 - .3, Y1 + .1, z + .1, RISE, SL, 12)
    w = W / 2 - .02; R = (w * w + RISE * RISE) / (2 * RISE); h = lambda x: z + .1 + RISE - R + math.sqrt(max(0, R * R - x * x))
    g = Frame((xc, Y0, 0), (1, 0, 0))
    inner = [(p[0] - xc, p[1]) for p in pt]
    for (a, za), (c, zc) in zip(inner, inner[1:]):  # brick arch ring with a pale edge
        k0 = .82
        A, B_ = (a * k0, z + (za - z) * k0), (c * k0, z + (zc - z) * k0)
        m.face([g.p(*A, 0), g.p(*B_, 0), g.p(c, zc, 0), g.p(a, za, 0)], BR)
        m.face([g.p(a, za - .06, .3), g.p(c, zc - .06, .3), g.p(c, zc + .16, .3), g.p(a, za + .16, .3)], P)
        m.face([g.p(a, za - .06, .3), g.p(a, za - .06, 0), g.p(c, zc - .06, 0), g.p(c, zc - .06, .3)], P)
        m.face([g.p(a, za + .16, .3), g.p(c, zc + .16, .3), g.p(c, zc + .16, .0), g.p(a, za + .16, .0)], P)
        m.face([g.p(*A, 0), g.p(*A, -.2), g.p(*B_, -.2), g.p(*B_, 0)], P)
    m.face([(x, Y1 + .08, v) for x, v in ((p[0], p[1]) for p in pt)], BR)
    m.face([g.p(-w * .82, z, -.2), g.p(w * .82, z, -.2)] + [g.p(p * .82, z + (v - z) * .82, -.2) for p, v in inner[1:-1][::-1]], D)
    for i in range(5):
        u = (i - 2) * .7; e = max(abs(u - .3), abs(u + .3)) / .82
        if e >= w: continue
        top = z + (h(e) - z) * .82 - .08
        m.pane([g.p(u - .3, z + .08, -.17), g.p(u + .3, z + .08, -.17), g.p(u + .3, top, -.17), g.p(u - .3, top, -.17)])
    # rooflight along the crown
    m.box(xc - .5, xc + .5, .3, 5.4, h(.5) - .08, h(0) + .3, ST, 'bt')
    for s in (-1, 1):
        q = [(xc + s * .58, .22, h(0) + .28), (xc + s * .58, 5.48, h(0) + .28), (xc, 5.48, h(0) + .66), (xc, .22, h(0) + .66)]; m.face(q if s > 0 else q[::-1], D)
        for i in range(6):
            a0, a1 = .34 + i * .87, 1.1 + i * .87; e = lambda t, y: (xc + s * .58 * (1 - t), y, h(0) + .31 + .38 * t)
            q = [e(.12, a0), e(.12, a1), e(.9, a1), e(.9, a0)]; m.pane(q if s > 0 else q[::-1])
    m.face([(xc - .58, .22, h(0) + .28), (xc + .58, .22, h(0) + .28), (xc, .22, h(0) + .66)], ST); m.face([(xc + .58, 5.48, h(0) + .28), (xc - .58, 5.48, h(0) + .28), (xc, 5.48, h(0) + .66)], ST)
for i in range(4):  # brick piers between the bays
    u = min(max(i * W, .3), 2 * X - .3); m.fbox(f, u - .3, u + .3, .14, H + .3, 0, .26, BR, 'tb'); m.fbox(f, u - .38, u + .38, H - .1, H + .5, 0, .36, P); m.fbox(f, u - .42, u + .42, .14, .7, 0, .34, C, 'b')
# Bay 1: tall double doors standing open on a lit hall
m.fbox(f, .75, 3.75, .14, 4.1, 0, .12, P, 'b'); m.face([f.p(.95, .16, .14), f.p(3.55, .16, .14), f.p(3.55, 3.9, .14), f.p(.95, 3.9, .14)], 'Light')
for i in range(1, 4): m.fbox(f, .95 + i * .65 - .03, .95 + i * .65 + .03, 2.9, 3.9, .14, .2, D, 'tb')
m.fbox(f, .95, 3.55, 2.86, 2.94, .14, .22, D); m.fbox(f, 1.2, 1.5, .2, 1.7, .14, .3, D); m.fbox(f, 2.6, 3.3, .2, 1.2, .14, .32, D); m.fbox(f, 2.75, 3.15, 1.2, 1.9, .14, .26, D)
for s, u in ((-1, .95), (1, 3.55)):
    h_ = f.p(u, 0, .16); d = V((s * .42, -.9, 0)).normalized(); g = Frame(h_, d if s < 0 else d); q = Frame(h_, d)
    for a, w0, w1, v0, v1, mt in ((0, 0, 1.25, .2, 3.86, T),):
        m.slab(q, [(w0, v0), (w1, v0), (w1, v1), (w0, v1)], -.05, .05, mt)
    for v in (.35, 1.9, 3.45): m.fbox(q, .1, 1.15, v, v + .16, .05, .08, ST, 'lr'); m.fbox(Frame(q.p(1.25, 0, 0), -d), .1, 1.15, v, v + .16, .05, .08, ST, 'lr')
# Bay 2: rolled shutter and a brass-bright gear sign; bay 3: office windows and door
m.shutter(f, W * 1.5, 2.6, .14, 3.3, ST, SL, True, .35)
c = f.p(W * 1.5, H + 1.12, .02)
for i in range(4):
    u = W * 2 + .9 + i * .9
    for v in (2.5,): m.fbox(f, u - .42, u + .42, v - .12, v + 1.42, 0, .1, P); m.pane([f.p(u - .33, v, .12), f.p(u + .33, v, .12), f.p(u + .33, v + 1.3, .12), f.p(u - .33, v + 1.3, .12)])
    if i != 1: m.fbox(f, u - .42, u + .42, .88, 2.12, 0, .1, P); m.pane([f.p(u - .33, 1.0, .12), f.p(u + .33, 1.0, .12), f.p(u + .33, 2.0, .12), f.p(u - .33, 2.0, .12)])
m.doors(f, W * 2 + 1.8, .7, .3, 1.5, D, 1); m.fbox(f, W * 2 + 1.2, W * 2 + 2.4, 1.98, 2.1, 0, .7, SL)


def gear(c, ax, r, n, t, mat):
    """Spoked gear wheel with square teeth."""
    c, ax = V(c), V(ax).normalized(); e1 = Z; e2 = ax.cross(e1)
    m.lathe(c, [(r * .72, 0), (r, 0), (r, t), (r * .72, t), (r * .72, 0)], 24, mat, ax); m.lathe(c, [(r * .26, 0), (r * .26, t), (.0, t)], 10, mat, ax)
    p = lambda k, a, d: c + (e1 * math.cos(a) + e2 * math.sin(a)) * k + ax * d
    for i in range(n):
        a, w = i * 2 * math.pi / n, math.pi / n * .5
        A = [p(r * .98, a - w, 0), p(r * 1.17, a - w * .7, 0), p(r * 1.17, a + w * .7, 0), p(r * .98, a + w, 0)]; B_ = [v + ax * (t + .012) for v in A]; A = [v - ax * .012 for v in A]
        for k in range(3): m.face([A[k], B_[k], B_[k + 1], A[k + 1]][::-1], mat)
        m.face(B_, mat); m.face(A[::-1], mat)
    for i in range(5):
        a = i * 2 * math.pi / 5; d = e1 * math.cos(a) + e2 * math.sin(a); s = ax.cross(d) * r * .07
        q = [c + d * r * .24 - s, c + d * r * .24 + s, c + d * r * .74 + s, c + d * r * .74 - s]
        m.face([v + ax * (t - .02) for v in q], mat); m.face([v + ax * .02 for v in q][::-1], mat)


m.box(-.75, .75, Y0 + .06, Y0 + .5, z + RISE - .1, z + RISE + .42, P); gear((0, Y0 + .42, z + RISE + 1.62), (0, -1, 0), 1.05, 12, .26, O)
# The robot arm being taught in the yard
bx, by = 1.0, -4.5
m.loft(ngon(8, 1.5, bx, by), [(0, .14), (0, .4), (-.1, .46)], C, C)
for i in range(8):
    a = i * math.pi / 4; q = Frame(V((bx, by, 0)) + V((math.sin(a), -math.cos(a), 0)) * 1.5, (math.cos(a), math.sin(a), 0)); m.hazard(q, -.6, .6, .18, .36, .008, 4)
m.lathe((bx, by, .46), [(.75, 0), (.75, .3), (.6, .4), (.55, .95), (.66, 1.0), (.66, 1.25), (0, 1.3)], 16, SL)
sh, el, wr = V((bx, by, 2.25)), V((bx - 1.35, by + .1, 4.75)), V((bx - 3.55, by - .2, 3.9))
m.box(bx - .45, bx + .45, by - .42, by + .42, 1.7, 2.5, O, 'b')


def limb(a, b, r0, r1):
    d = (b - a).normalized(); s = V((0, 1, 0)); s = (s - d * s.dot(d)).normalized(); u = s.cross(d)
    A = [a + s * i * r0 + u * j * r0 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; B_ = [b + s * i * r1 + u * j * r1 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    vol = (A[1] - A[0]).cross(A[2] - A[0]).dot(b - a)
    for i in range(4):
        q = [A[i], A[(i + 1) % 4], B_[(i + 1) % 4], B_[i]]; m.face(q if vol > 0 else q[::-1], O)


limb(sh, el, .36, .27); limb(el, wr, .27, .17)
for p, r, w in ((sh, .5, .55), (el, .42, .42), (wr, .26, .28)): m.lathe((p.x, p.y - w, p.z), [(0, 0), (r * .8, 0), (r, .08), (r, 2 * w - .08), (r * .8, 2 * w), (0, 2 * w)], 14, SL, (0, 1, 0))
m.tube([wr, wr - Z * .55], .14, ST, 7); m.box(wr.x - .3, wr.x + .3, wr.y - .16, wr.y + .16, wr.z - .72, wr.z - .55, D, '')
for s in (-1, 1): m.box(wr.x + s * .27 - .05, wr.x + s * .27 + .05, wr.y - .1, wr.y + .1, wr.z - 1.2, wr.z - .72, ST, '')
m.box(wr.x - .21, wr.x + .21, wr.y - .21, wr.y + .21, wr.z - 1.32, wr.z - .92, T, '')
m.tube(fillet([(bx + .4, by + .3, 1.9), (bx + .8, by + .4, 3.6), tuple(el + V((.35, .3, .35))), tuple(wr + V((.2, .2, .35)))], .5, 3), .07, D, 5)
m.box(-3.3, -1.9, -5.3, -4.1, .14, .95, SL); m.box(-3.4, -1.8, -5.4, -4.0, .95, 1.05, P, '')  # work table
m.box(3.4, 4.3, -5.0, -4.3, .14, 1.15, SL); q = Frame((3.4, -5.0, 0), (1, 0, 0)); m.fbox(q, .1, .8, .62, 1.05, 0, .04, 'Light', 'lrtb'); m.lathe((4.1, -4.65, 1.15), [(.07, 0), (.07, .2), (.1, .22), (.1, .42), (0, .48)], 7, 'Light', smooth=False)
gear((5.6, -5.6, .82), (0, -1, 0), .58, 10, .18, ST)
for x in (-6.7, 3.0, 6.7): m.lamp(x, -6.5, .14, 2.2)
m.export()
