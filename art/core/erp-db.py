"""Orders database: four riveted steel silos on a shared plinth, joined by walkways and pipes."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('erp-db')
ST, SL, D, O, BR, B, C = 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Brick', 'Wall_Brass', 'Wall_Concrete'
SEG = 20
PH = -math.pi / 2 - math.pi / SEG  # facet 0 looks at the front
G = .8


def polar(cx, cy, r, a, z=0):
    return V((cx + r * math.cos(a), cy + r * math.sin(a), z))


def rivets(cx, cy, r, z, s=.095):
    ap = r * math.cos(math.pi / SEG)
    for i in range(SEG):
        a = PH + (i + .5) * 2 * math.pi / SEG
        n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
        c = V((cx, cy, z)) + n * ap
        q = [c - u * s - Z * s, c + u * s - Z * s, c + u * s + Z * s, c - u * s + Z * s]
        for j in range(4):
            m.face([q[j], q[(j + 1) % 4], c + n * s * .9], ST)


def walkway(cx, cy, r, z, gaps=(), rails=(.38, .74), w=.66):
    """Ring deck on brackets with a railing; gaps are facet numbers left open."""
    m.lathe((cx, cy, z), [(r - .02, -.3), (r + w, -.1), (r + w, .02), (r - .02, .02)], SEG, D, phase=PH, smooth=False)
    keep = [i for i in range(SEG) if i not in gaps]
    P = [polar(cx, cy, r + w - .05, PH + i * 2 * math.pi / SEG, z + .02) for i in range(SEG)]
    for h in rails:
        for i in keep:
            m.tube([P[i] + Z * h, P[(i + 1) % SEG] + Z * h], .032, B, 3, False)
    for i in range(SEG):
        if i % 2 or i not in keep or (i - 1) % SEG not in keep:
            m.tube([P[i], P[i] + Z * .76], .034, B, 3, False)


def silo(cx, cy, r, top, bands, gauge=1, walk=0, rows=1):
    m.lathe((cx, cy, 0), [(r + .34, G), (r + .34, G + .35), (r + .1, G + .5)], SEG, C, phase=PH, smooth=False)
    edges, z = [], G + .5
    for b in bands: edges.append((z, b)); z = b + rows * 1.12 + .14
    edges.append((z, top))
    for z0, z1 in edges:  # shell plates with riveted straps
        k = max(1, round((z1 - z0) / 1.5))
        prof = [(r, z0)]
        for i in range(1, k):
            h = z0 + (z1 - z0) * i / k
            rr = r + (.05 if i % 2 else 0)  # plates lap over each other at every joint
            prof += [(prof[-1][0], h), (rr, h)]
            rivets(cx, cy, r + .05, h + (.17 if i % 2 else -.17))
        m.lathe((cx, cy, 0), prof + [(prof[-1][0], z1)], SEG, ST, phase=PH)
        # Level gauge: a riveted steel case with a column of lit sight glasses
        a = PH + (gauge + .5) * 2 * math.pi / SEG
        f = Frame(polar(cx, cy, r * math.cos(math.pi / SEG), a), Z.cross(polar(0, 0, 1, a)))
        if z0 < walk < z1: z0 = walk + .1
        k = int((z1 - z0 - .5) / .92)
        if k:
            g = (z0 + z1) / 2 - k * .46
            m.fbox(f, -.36, .36, g - .08, g + k * .92 + .04, 0, .2, D)
            for i in range(k):
                v = g + i * .92 + .02
                m.pane([f.p(-.26, v, .22), f.p(.26, v, .22), f.p(.26, v + .8, .22), f.p(-.26, v + .8, .22)])
    for b in bands:  # glazed inspection level between two stiffening rings
        h = rows * 1.12 + .14
        for z in (b, b + h):
            m.lathe((cx, cy, z), ([(r, -.14)] if z > b else []) + [(r + .2, -.14), (r + .2, .1), (r, .16)], SEG, SL, phase=PH)
        rb = r - .06
        m.lathe((cx, cy, 0), [(rb, b), (rb, b + h)], SEG, D, phase=PH, smooth=False)
        ap, w = rb * math.cos(math.pi / SEG), 2 * rb * math.sin(math.pi / SEG)
        for i in range(SEG):
            a = PH + (i + .5) * 2 * math.pi / SEG
            n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
            f = Frame(V((cx, cy, 0)) + n * ap, u)
            for j in range(rows):
                v, pw = b + .24 + j * 1.05, min(.66, w - .16)
                m.pane([f.p(-pw / 2, v, .02), f.p(pw / 2, v, .02), f.p(pw / 2, v + .86, .02), f.p(-pw / 2, v + .86, .02)])
            t = a - math.pi / SEG
            n2 = V((math.cos(t), math.sin(t), 0))
            g = Frame(V((cx, cy, 0)) + n2 * (rb - .04), Z.cross(n2))
            m.fbox(g, -.055, .055, b + .1, b + h - .1, 0, .16, ST, 'tb')
    # Roof: eaves, standing seams, vent house, beacon
    m.lathe((cx, cy, top), [(r, -.12), (r + .16, -.06), (r + .16, .06), (r - .02, .16)], SEG, SL, phase=PH)
    m.lathe((cx, cy, top), [(r - .02, .16), (r * .6, .74), (.62, 1.06)], SEG, SL, phase=PH, curved=True)
    for i in range(0, SEG, 2):
        a = PH + i * 2 * math.pi / SEG
        P, w = [polar(cx, cy, r - .02, a, top + .16), polar(cx, cy, r * .6, a, top + .74), polar(cx, cy, .62, a, top + 1.06)], Z.cross(polar(0, 0, 1, a)) * .06
        for p, q in zip(P, P[1:]):  # ridge of two faces, its underside is never seen
            m.face([p - w, p + Z * .08, q + Z * .08, q - w], ST)
            m.face([p + Z * .08, p + w, q + w, q + Z * .08], ST)
    m.lathe((cx, cy, top + 1.0), [(.62, 0), (.62, .42), (.76, .42), (.76, .52), (.2, .74)], 12, ST, smooth=False)
    m.lathe((cx, cy, top + 1.72), [(.17, 0), (.17, .3), (0, .4)], 8, 'Light', smooth=False)


# Plinth with a kerb and a drainage lip
m.loft(chamfered(-7.7, 7.7, -7.7, 7.7, (1, 1, 1, 1)), [(.1, 0), (.1, .16), (0, .22), (0, .66), (-.1, G)], C, C)

SA, SB, SC, SD = (-3.6, 4.2, 2.75), (3.6, 4.2, 2.75), (-3.9, -1.7, 2.3), (3.2, -1.5, 2.3)
silo(*SA, 15.3, (5.0, 11.9), gauge=2, walk=10.9)
silo(*SB, 13.4, (4.0, 7.9), gauge=2, walk=10.9)
silo(*SC, 11.4, (3.4, 7.0), gauge=2, walk=6.1)
silo(*SD, 10.2, (3.4, 6.5), gauge=1, walk=5.6)
walkway(*SA, 10.9, (5, 16), (.74,))
walkway(*SB, 10.9, (15, 4), (.74,))
walkway(*SC, 6.1, (5, 17))
walkway(*SD, 5.6, (15, 3))


def bridge(a, b, w):
    a, b = V(a), V(b)
    s = Z.cross((b - a).normalized()) * w / 2
    f = Frame(a - s, b - a)
    L = (b - a).length
    P = [a - s, b - s, b + s, a + s]
    m.face([p + Z * .03 for p in P], D)
    m.face([p - Z * .12 for p in P][::-1], D)
    for p, q in ((a - s, b - s), (b + s, a + s)):
        m.face([p - Z * .12, q - Z * .12, q + Z * .03, p + Z * .03], D)
        m.railing([p + Z * .03, q + Z * .03], .74, B, .5, .032)


bridge((-.3, 4.2 - .15, 10.9), (.3, 4.05, 10.9), .8)
bridge((-1.05, -1.6, 6.1), (.35, -1.6, 5.61), .7)

# Caged ladders
for (cx, cy, r), a, z0, z1 in ((SA, math.radians(200), G, 15.9), (SB, math.radians(-12), G, 14.0), (SC, math.radians(215), G, 12.0), (SD, math.radians(-30), G, 10.8)):
    o = V((math.cos(a), math.sin(a), 0))
    m.ladder(V((cx, cy, z0)) + o * (r + .24), o, z1, D)


# Pipework
def pipe(pts, r=.2, mat=O, bend=.45, seg=7, flanges=()):
    m.tube(fillet(pts, bend, 2), r, mat, seg)
    for p, ax in flanges:
        m.lathe(V(p) - V(ax).normalized() * .07, [(r, 0), (r + .1, 0), (r + .1, .14), (r, .14)], 8, SL, ax)


def valve(p, ax, up, r=.2):
    p, ax, up = V(p), V(ax).normalized(), V(up).normalized()
    m.lathe(p - ax * .3, [(r, 0), (r + .13, 0), (r + .04, .1), (r + .04, .5), (r + .13, .5), (r + .13, .6), (r, .6)], 8, SL, ax)
    m.tube([p + up * r, p + up * (r + .42)], .06, ST, 5, False)
    m.wheel(p + up * (r + .42), up, .27, B, 4, .045, 8, 3)


Yh = -5.3
pipe([(-6.6, -3.1, 1.6), (-6.6, Yh, 1.6), (1.2, Yh, 1.6)], .26, bend=.6, flanges=[((-2.2, Yh, 1.6), (1, 0, 0)), ((1.12, Yh, 1.6), (1, 0, 0))])
pipe([(-6.6, -3.1, 1.6), (-6.6, -1.2, 1.6), (-6.0, -1.2, 1.6)], .26, bend=.4)
pipe([(-4.6, Yh, 1.6), (-4.6, Yh, 3.0), (-4.6, -3.75, 3.0)], flanges=[((-4.6, Yh, 1.95), Z)])
pipe([(-3.2, Yh, 1.6), (-3.2, Yh, 5.0), (-3.2, -4.75, 5.0), (-3.2, -4.75, 12.5), (-3.55, -2.6, 12.5), (-3.62, -2.4, 11.9)], .2, bend=.35, flanges=[((-3.2, Yh, 2.0), Z), ((-3.2, -4.75, 8.0), Z)])
m.tube([(-3.2, -4.75, 9.8), (-3.5, -3.95, 9.8)], .07, SL, 4, False)
pipe([(-.35, Yh, 1.6), (-.35, 1.7, 1.6), (-.35, 1.7, 14.2), (-1.0, 2.7, 14.2)], .24, bend=.5, flanges=[((-.35, -3.4, 1.6), (0, 1, 0)), ((-.35, 1.7, 9.0), Z)])
pipe([(.35, 1.75, G), (.35, 1.75, 12.4), (1.15, 2.7, 12.4)], .2, SL, bend=.5, flanges=[((.35, 1.75, 8.0), Z)])
valve((-4.6, Yh, 2.45), Z, (0, -1, 0)); valve((-3.2, Yh, 2.75), Z, (0, -1, 0)); valve((-1.2, Yh, 1.6), (1, 0, 0), Z, .26); valve((-5.6, Yh, 1.6), (1, 0, 0), Z, .26)
for x in (-6.05, -3.9, -.75):  # saddles under the header
    m.box(x - .12, x + .12, Yh - .32, Yh + .32, G, 1.42, SL)
m.box(-5.0, -1.8, -6.95, -6.1, G, G + .14, C)  # pumps
for x in (-4.3, -2.6):
    m.box(x - .55, x + .5, -6.8, -6.25, G + .14, G + .3, D)
    m.lathe((x - .5, -6.52, 1.42), [(0, 0), (.3, 0), (.3, .66), (.2, .7), (.2, .8), (.36, .8), (.36, 1.05), (0, 1.05)], 8, SL, (1, 0, 0))
    m.tube(fillet([(x + .42, -6.52, 1.6), (x + .42, -6.52, 2.1), (x + .42, Yh, 2.1), (x + .42, Yh, 1.7)], .2, 2), .12, O, 6)

# Control house
r = rect(1.2, 6.9, -7.35, -4.75)
door = lambda i, j, p: j == 0 and i == 4 and p.y < -7
m.loft(r, [(.08, G), (.08, G + .22), (0, G + .28)], C)
m.block(r, G + .28, 4.0, (6, 3, 3, 3), 2, (.64, .98), edge=.12, pier_mat=BR, sill='Wall_Trim', mullion=D, omit=door, fill=BR)
m.loft(r, [(0, 4.0), (.14, 4.06), (.24, 4.16), (.24, 4.34), (.05, 4.4), (.05, 4.66), (-.12, 4.66), (-.12, 4.42)], 'Wall_Trim', SL)
m.box(5.02, 5.8, -7.4, -7.18, G + .1, 2.55, D)
m.box(5.12, 5.7, -7.5, -7.3, 2.58, 2.76, 'Light', 'k')
m.box(4.86, 5.96, -7.85, -7.3, 2.86, 2.94, SL, 'k')
m.box(2.0, 3.6, -6.6, -5.5, 4.42, 5.1, ST)
m.lathe((2.8, -6.05, 5.1), [(.42, 0), (.42, .12), (.34, .12), (.3, .04), (0, .04)], 12, D)
m.box(4.6, 5.5, -6.4, -5.6, 4.42, 4.95, SL)
for x, y in ((-7.0, -6.9), (.3, -7.1), (7.25, -2.2)):  # yard lamps
    m.lathe((x, y, G), [(.14, 0), (.14, .1), (.055, .2), (.045, 2.3)], 6, D)
    m.lathe((x, y, G + 2.3), [(.045, 0), (.17, .1), (.17, .34)], 6, 'Light', smooth=False)
    m.lathe((x, y, G + 2.64), [(.17, 0), (.26, 0), (0, .2)], 6, D, smooth=False)
m.export()
