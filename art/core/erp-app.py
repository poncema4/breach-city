"""Main company app: two slim office towers on a glazed podium, joined by a sky bridge."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('erp-app')
P, ST, SL, D, C, O, B = 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Concrete', 'Wall_Ochre', 'Wall_Brass'
FL = 1.36
glass = dict(depth=.3, band=.07, pier_mat=P, band_mat=SL)


def fins(poly, cols, z0, z1, cw=.17, d=.3, mat=P):
    """Free-standing continuation of the facade fins above a roof line, tied by a rail."""
    n = len(poly)
    for i in range(n):
        a, b = V((*poly[i], 0)), V((*poly[(i + 1) % n], 0))
        f = Frame(a, b - a)
        L = (b - a).length
        for k in range(cols[i] + 1):
            u = min(max(L * k / cols[i], cw / 2 + .13), L - cw / 2 - .13)
            m.fbox(f, u - cw / 2, u + cw / 2, z0, z1, -d, 0, mat, 'b')
            m.face([f.p(u + cw / 2, z0, -d), f.p(u - cw / 2, z0, -d), f.p(u - cw / 2, z1, -d), f.p(u + cw / 2, z1, -d)], mat)


def tower(x0, x1, y0, y1, low, high, top, core):
    c = .95
    poly = chamfered(x0, x1, y0, y1, (c,) * 4)
    cols = [4, 1, 5, 1, 4, 1, 5, 1]
    z = 4.3
    m.loft(poly, [(.12, 3.9), (.12, z)], D)
    z1 = z + low * FL
    m.block(poly, z, z1, cols, low, (.74, 1.06), **glass)
    m.loft(poly, [(0, z1), (.1, z1), (.1, z1 + .22), (-.12, z1 + .22)], P, D)
    # Double-height sky garden: recessed glass behind slim columns
    zs = z1 + .22
    inner = offset(poly, -.85)
    m.block(inner, zs, zs + 1.9, [3, 1, 4, 1, 3, 1, 4, 1], 1, (.66, 1.5), depth=.1, band=.06, pier_mat=ST, band_mat=ST)
    for i, p in enumerate(offset(poly, -.24)):
        m.lathe((*p, zs), [(.13, 0), (.13, 1.9)], 8, P)
    m.railing([(*p, zs) for p in offset(poly, -.06)], .5, B, 1.2, .03, closed=True, mid=False)
    z2 = zs + 1.9
    m.loft(poly, [(-.86, z2), (.1, z2), (.1, z2 + .24), (0, z2 + .24)], P)
    z3 = z2 + .24
    z4 = z3 + high * FL
    m.block(poly, z3, z4, cols, high, (.74, 1.06), **glass)
    m.loft(poly, [(0, z4), (0, z4 + .1), (-.3, z4 + .1), (-.3, z4 - .1)], P, C)
    fins(poly, cols, z4 + .1, z4 + .85)
    # Setback storeys
    s = offset(poly, -.95)
    z5 = z4 + top * FL
    m.block(s, z4 - .1, z5, [3, 1, 4, 1, 3, 1, 4, 1], top, (.7, 1.04), depth=.22, band=.07, pier_mat=ST, band_mat=SL)
    # Crown: louvred plant screen under a thin floating roof ring
    m.loft(s, [(0, z5), (.1, z5), (.1, z5 + .16), (-.25, z5 + .16)], P, C)
    q = offset(s, -.28)
    for k in range(6):
        w = z5 + .16 + k * .26
        m.loft(q, [(-.1, w), (0, w + .05), (0, w + .15), (-.1, w + .26)], D)
    zc = z5 + .16 + 1.56
    m.loft(q, [(-.1, zc), (.34, zc), (.34, zc + .14), (.1, zc + .2)], P, SL)
    # Service core: a solid slab with one lit window per landing
    sx = 1 if core > 0 else -1
    x = x1 if core > 0 else x0
    yc = (y0 + y1) / 2 + .5
    f = Frame((x, yc - sx * .95, 0), (0, sx, 0))
    f.o -= f.n * .32
    m.fbox(f, 0, 1.9, 3.9, z5 + .7, 0, .75, SL, 'b')
    m.fbox(f, .56, 1.34, 4.2, z5 + .3, .75, .82, D, 'b')
    n = int((z5 - 4.6) / FL)
    for k in range(n):
        v = 4.45 + k * FL
        m.pane([f.p(.65, v, .84), f.p(1.25, v, .84), f.p(1.25, v + 1.02, .84), f.p(.65, v + 1.02, .84)])
    return zs, zc + .2


# Plaza, steps and podium
m.loft(chamfered(-7.85, 7.85, -7.8, 7.4, (.6,) * 4), [(0, 0), (0, .1), (-.05, .14)], C, C)
pod = chamfered(-7.3, 7.3, -5.4, 6.8, (1.3, 1.3, 1.3, 1.3))
m.loft(pod, [(.1, .14), (.1, .34), (0, .4)], D)
door = lambda i, j, p: j == 0 and p.y < -5 and abs(p.x) < 1.7
f = m.block(pod, .4, 3.9, [12, 2, 10, 2, 12, 2, 10, 2], 3, (.78, .94), depth=.22, band=.08, pier_mat=ST, band_mat=D, omit=door)
m.loft(pod, [(0, 3.9), (.2, 3.9), (.2, 4.2), (.08, 4.26), (-.1, 4.26), (-.1, 4.0)], P, C)
m.railing([(*p, 4.26) for p in offset(pod, -.02)], .42, B, 1.5, .03, closed=True, mid=False)
# Entrance: revolving doors under a cantilevered canopy with a lit soffit
f = Frame((-1.5, -5.2, 0), (1, 0, 0))
for k in range(3):
    m.fbox(f, k + .06, k + .94, .4, 1.55, 0, .05, D, 'b')
    m.fbox(f, k + .14, k + .86, .48, 1.46, .05, .07, 'Light', 'lrtb')
    m.fbox(f, k + .48, k + .52, .48, 1.46, .07, .1, D, 'tb')
m.box(-1.75, 1.75, -5.9, -5.3, .14, .4, C)
m.box(-2.0, 2.0, -6.2, -5.9, .14, .27, C)
can = chamfered(-3.1, 3.1, -7.6, -5.35, (.5, .5, 0, 0))
m.loft(can, [(-.25, 1.92), (0, 2.0), (0, 2.14), (-.1, 2.2)], P, SL)
m.face([(x, y, 1.92) for x, y in offset(can, -.25)][::-1], 'Light')
m.loft(offset(can, -.02), [(0, 2.03), (.045, 2.03), (.045, 2.1), (0, 2.1)], 'Light')
for x in (-2.55, 2.55):
    m.lathe((x, -7.0, .14), [(.08, 0), (.08, 1.79)], 8, P)
    m.tube([(x, -7.0, 2.15), (x * .9, -5.4, 3.5)], .035, D, 4, False)
for x in (-6.4, -4.9, 4.9, 6.4):  # planters and bollard lamps
    m.loft(rect(x - .5, x + .5, -7.2, -6.5), [(0, .14), (0, .42), (-.08, .42)], C, 'Wall_Copper')
    m.lathe((x, -6.85, .42), [(.3, 0), (.44, .3), (.3, .75), (0, .95)], 7, 'Wall_Copper', smooth=False)
for x in (-3.9, 3.9, -7.2, 7.2):
    m.lathe((x, -6.9, .14), [(.08, 0), (.08, .5)], 6, D)
    m.lathe((x, -6.9, .64), [(.09, 0), (.09, .2), (0, .25)], 6, 'Light', smooth=False)
# Podium roof garden boxes and skylight
m.loft(rect(-.9, .9, -4.4, -2.2), [(0, 4.0), (0, 4.3)], P)
for s in (-1, 1):
    q = [(s * .9, -4.4, 4.3), (s * .9, -2.2, 4.3), (0, -2.2, 4.8), (0, -4.4, 4.8)]
    m.face(q if s > 0 else q[::-1], D)
    for k in range(3):
        a, b = -4.3 + k * .7, -3.7 + k * .7
        g = lambda t, y: (s * (.9 - .9 * t), y, 4.32 + .5 * t)
        q = [g(.12, a), g(.12, b), g(.88, b), g(.88, a)]
        m.pane(q if s > 0 else q[::-1])
m.face([(-.9, -4.4, 4.3), (.9, -4.4, 4.3), (0, -4.4, 4.8)], P)
m.face([(.9, -2.2, 4.3), (-.9, -2.2, 4.3), (0, -2.2, 4.8)], P)

zs, ta = tower(-6.75, -1.25, -4.1, 2.6, 9, 8, 3, -1)
_, tb = tower(1.25, 6.75, -1.7, 5.0, 9, 4, 2, 1)

# Sky bridge with a diagonal truss
y0, y1, z0, z1 = -.3, 1.95, zs + .02, zs + 1.86
m.loft(rect(-2.1, 2.1, y0, y1), [(-.15, z0 - .3), (.06, z0 - .24), (.06, z0), (0, z0)], P, None, (1, 3))
m.face([(-2.1, y1 - .15, z0 - .3), (2.1, y1 - .15, z0 - .3), (2.1, y0 + .15, z0 - .3), (-2.1, y0 + .15, z0 - .3)], P)
for a, b in (((-2.1, y0), (2.1, y0)), ((2.1, y1), (-2.1, y1))):
    f = m.facade(a, b, z0, z1, 6, 2, (.6, .78), depth=.12, band=.06, pier_mat=ST, band_mat=D)
    for k in range(4):
        u, w = .15 + k * .975, .975
        p, q = (z0 + .05, z1 - .05) if k % 2 else (z1 - .05, z0 + .05)
        m.tube([f.p(u, p, .2 + k % 2 * .02), f.p(u + w, q, .2 + k % 2 * .02)], .055, P, 4, False)
m.loft(rect(-2.1, 2.1, y0, y1), [(0, z1), (.12, z1), (.12, z1 + .16), (-.2, z1 + .24)], P, SL, (1, 3))

# Rooftop plant, cleaning crane and mast
for cx, cy, z in ((-4.0, -.75, ta), (4.0, 1.65, tb)):
    for dx, dy, w, d, h in ((-.7, .9, .9, .7, .5), (.75, .7, .7, 1.0, .36), (.6, -1.0, .8, .6, .45)):
        m.box(cx + dx - w / 2, cx + dx + w / 2, cy + dy - d / 2, cy + dy + d / 2, z, z + h, ST)
        m.lathe((cx + dx, cy + dy, z + h), [(.24, 0), (.24, .08), (.17, .08), (0, .03)], 10, D)
mx, my = -4.2, -1.0
m.lathe((mx, my, ta), [(.42, 0), (.42, .3), (.2, .4), (.17, 2.2), (.1, 2.25), (.085, 4.2), (.045, 4.25), (.04, 5.3)], 8, P)
m.lathe((mx, my, ta + 5.3), [(.05, 0), (.13, .06), (.13, .24), (0, .32)], 8, 'Light', smooth=False)
for h in (1.5, 2.9):
    for a in range(3):
        t = a * 2.094 + .5
        e = V((math.cos(t), math.sin(t), 0))
        c = V((mx, my, ta + h)) + e * .42
        m.tube([V((mx, my, ta + h)), c], .03, D, 3, False)
        g = Frame(c - Z.cross(e) * .09, Z.cross(e))
        m.fbox(g, 0, .18, -.35, .35, -.04, .05, P)
m.lathe((4.4, 1.5, tb), [(.16, 0), (.14, .5), (.05, .55), (.04, 1.9)], 6, P)
m.lathe((4.4, 1.5, tb + 1.9), [(.05, 0), (.11, .05), (.11, .2), (0, .27)], 6, 'Light', smooth=False)
m.export()
