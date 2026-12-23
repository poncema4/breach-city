"""Key vault: a compact round strongroom with a keyhole door and a brass key standing on the roof."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('vault')
CR, P, ST, SL, D, B = 'Wall_Cream', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass'
SEG, PH = 32, -math.pi / 2 - math.pi / 32
m.loft(ngon(16, 4.9), [(0, 0), (0, .12), (-.06, .16)], ST, ST)
R = 3.95
# Drum: rusticated base, ringed wall, deep crown
m.lathe((0, .2, 0), [(R + .35, .16), (R + .35, .7), (R + .2, .85), (R + .12, .85), (R + .12, 1.35), (R + .05, 1.4), (R + .12, 1.45), (R + .12, 1.95), (R, 2.05)], SEG, SL, phase=PH)
m.lathe((0, .2, 0), [(R, 2.05), (R - .1, 5.7)], SEG, CR, phase=PH)
m.lathe((0, .2, 0), [(R - .1, 5.7), (R + .1, 5.76), (R + .1, 5.98), (R + .42, 6.3), (R + .42, 6.62), (R + .3, 6.7), (R - .3, 6.7), (R - .3, 6.45)], SEG, P, phase=PH)
m.lathe((0, .2, 0), [(R - .3, 6.45), (3.0, 6.5)], SEG, SL, phase=PH)
for z in (2.05, 5.5):  # brass bands with rivets
    m.lathe((0, .2, 0), [(R - .06, z), (R + .1, z + .02), (R + .1, z + .2), (R - .06, z + .22)], SEG, B, phase=PH)
wall = lambda z: R - .1 * (z - 2.05) / 3.65
for i in range(16):
    a = -math.pi / 2 + (i + .5) * math.pi / 8
    n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
    if abs(a + math.pi / 2) < .3: continue  # the door stands here
    f = Frame(n * (R - .1) + V((0, .2, 0)), u)
    m.fbox(f, -.27, .27, 2.27, 5.5, -.05, .3, P, 'tb')  # pilaster with a key-bit shaped capital
    m.fbox(f, -.36, .36, 5.02, 5.5, .0, .4, CR, 't'); m.fbox(f, -.34, .34, 2.27, 2.6, 0, .38, CR, 'b')
    m.lathe(f.p(0, 5.26, .4), [(.12, 0), (.12, .06), (0, .06)], 8, B, n, smooth=False)
for i in range(16):
    a = -math.pi / 2 + i * math.pi / 8
    n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
    if i in (0, 1, 15): continue
    f = Frame(n * (R - .1) * math.cos(math.pi / 32) + V((0, .2, 0)), u)
    for z in (2.75, 4.0):  # armoured slit pairs
        m.fbox(f, -.36, .36, z - .1, z + 1.0, -.05, .14, SL, 'b')
        for x in (-.16, .16):
            m.pane([f.p(x - .11, z, .16), f.p(x + .11, z, .16), f.p(x + .11, z + .88, .16), f.p(x - .11, z + .88, .16)])
# Clerestory and dome
for i in range(16):
    a = -math.pi / 2 + i * math.pi / 8
    n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
    f = Frame(n * 3.0 * math.cos(math.pi / 16) + V((0, .2, 0)), u)
    m.pane([f.p(-.36, 6.62, .02), f.p(.36, 6.62, .02), f.p(.36, 7.28, .02), f.p(-.36, 7.28, .02)])
m.lathe((0, .2, 0), [(3.0, 6.4), (3.0, 7.4)], 16, D, phase=-math.pi / 2 - math.pi / 16, smooth=False)
for i in range(16):
    a = -math.pi / 2 + (i + .5) * math.pi / 8
    n = V((math.cos(a), math.sin(a), 0)); f = Frame(n * 2.94 + V((0, .2, 0)), Z.cross(n))
    m.fbox(f, -.1, .1, 6.45, 7.4, 0, .16, P, 'tb')
m.lathe((0, .2, 0), [(2.95, 7.38), (3.25, 7.44), (3.25, 7.66), (3.05, 7.74)], SEG, P, phase=PH)
m.lathe((0, .2, 0), [(3.05, 7.74), (2.75, 8.2), (2.1, 8.6), (1.2, 8.85), (.8, 8.9)], SEG, SL, phase=PH, curved=True)
for i in range(16):
    a = -math.pi / 2 + (i + .5) * math.pi / 8
    d = V((math.cos(a), math.sin(a), 0))
    m.tube([d * r + V((0, .2, z)) for r, z in ((3.03, 7.76), (2.75, 8.22), (2.1, 8.62), (1.2, 8.87), (.8, 8.92))], .05, B, 3, False)
m.lathe((0, .2, 0), [(.95, 8.8), (.95, 9.06), (.7, 9.12), (.62, 9.4), (.72, 9.46), (.72, 9.6), (0, 9.62)], 16, CR)


def bar(f, x0, x1, z0, z1, d):
    m.fbox(f, x0, x1, z0, z1, -d, d, B)
    m.face([f.p(x1, z0, -d), f.p(x0, z0, -d), f.p(x0, z1, -d), f.p(x1, z1, -d)], B)


# The key, standing on its bit with the bow in the air
f = Frame((0, .2, 0), (1, 0, 0))
m.lathe((0, .2, 9.6), [(.26, 0), (.26, .12), (.15, .2), (.15, 2.3), (.26, 2.36), (.26, 2.5), (.17, 2.58), (.17, 2.8)], 10, B)
for x0, x1, z0, z1 in ((.12, .85, 9.95, 10.15), (.12, .62, 10.28, 10.44), (.12, .85, 10.57, 10.8), (.66, .85, 10.15, 10.33)):
    bar(f, x0, x1, z0, z1, .09)
for k in range(3):  # trefoil bow
    t = math.pi / 2 + k * 2.0944
    c = V((math.cos(t) * .5, .2, 13.12 + math.sin(t) * .5))
    m.tube([c + V((math.cos(q) * .42, 0, math.sin(q) * .42)) for q in (2 * math.pi * i / 14 for i in range(14))], .11, B, 5, closed=True)
m.lathe((0, .06, 13.12), [(0, 0), (.24, .02), (.24, .26), (0, .28)], 10, 'Light', (0, 1, 0), smooth=False)

# Portal with the keyhole door
Y = -4.35
CX, CZ, RH = 0, 3.55, .82


def keyhole(k):
    """Keyhole outline grown by k, counter-clockwise from the lower left."""
    r = RH + k
    a0 = math.asin(.36 / RH)
    pts = [(-.68 - k, 1.02 - k * .6), (.68 + k, 1.02 - k * .6)]
    for i in range(17):
        t = -math.pi / 2 + a0 + (2 * math.pi - 2 * a0) * i / 16
        pts.append((r * math.cos(t), CZ + r * math.sin(t)))
    return pts


g = Frame((0, Y, 0), (1, 0, 0))
m.loft(rect(-1.95, 1.95, Y, -3.0), [(.12, .16), (.12, .6), (0, .72)], SL, None, (2,))
outer = [(-1.95, .72), (1.95, .72), (1.95, 4.3)] + [(1.95 * math.cos(math.pi * i / 12), 4.3 + 1.0 * math.sin(math.pi * i / 12)) for i in range(1, 12)] + [(-1.95, 4.3)]
m.slab(g, outer, -1.35, 0, CR, False)
for i in range(3, len(outer) - 1): pass
top = outer[2:]
for (x0, z0), (x1, z1) in zip(top, top[1:]):  # brass moulding over the arch
    s = 1.07
    a, b, c, d = g.p(x0, z0, .14), g.p(x1, z1, .14), g.p(x1 * s, 4.3 + (z1 - 4.3) * 1.14, .14), g.p(x0 * s, 4.3 + (z0 - 4.3) * 1.14, .14)
    m.face([a, d, c, b], B)
    a2, b2, c2, d2 = g.p(x0, z0, 0), g.p(x1, z1, 0), g.p(x1 * s, 4.3 + (z1 - 4.3) * 1.14, -.3), g.p(x0 * s, 4.3 + (z0 - 4.3) * 1.14, -.3)
    m.face([d, d2, c2, c], B); m.face([a, b, b2, a2], B)
K = [keyhole(k) for k in (.5, .3, .16)]


def band(p, q, d0, d1, mat):
    for i in range(len(p)):
        j = (i + 1) % len(p)
        m.face([g.p(*p[i], d0), g.p(*p[j], d0), g.p(*q[j], d1), g.p(*q[i], d1)], mat)


band(K[0], K[0], 0, .2, B); band(K[0], K[1], .2, .3, B); band(K[1], K[2], .3, .06, B)
m.face([g.p(x, z, .05) for x, z in keyhole(.17)], D)
# lit edge around the closed door leaf
m.face([g.p(x, z, .07) for x, z in keyhole(.1)], 'Light')
leaf = keyhole(-.04)
band(leaf, leaf, .07, .2, SL); inner = keyhole(-.16)
band(leaf, inner, .2, .24, SL)
m.face([g.p(x, z, .24) for x, z in inner], SL)
m.lathe(g.p(0, CZ, .24), [(.46, 0), (.46, .06), (.34, .1), (.3, .06), (0, .06)], 16, B, g.n)
m.wheel(g.p(0, CZ, .42), g.n, .42, B, 3, .045, 14, 5)
for z in (1.45, 1.95, 2.45):
    m.fbox(g, -.42, .42, z, z + .16, .24, .32, B)
for i in range(3, 18, 2):  # studs around the frame
    x, z = keyhole(.4)[i]
    m.lathe(g.p(x, z, .25), [(.06, 0), (.06, .06), (0, .06)], 6, D, g.n, smooth=False)
for k in range(3):
    m.box(-1.3 + k * .0, 1.3, Y - .44 + k * .14, Y - .1, .16 + k * .13, .29 + k * .13, P)
for x in (-1.55, 1.55):
    m.fbox(g, x - .12, x + .12, 3.0, 3.1, 0, .2, B); m.fbox(g, x - .09, x + .09, 3.1, 3.55, .04, .2, 'Light', 'b'); m.fbox(g, x - .12, x + .12, 3.55, 3.65, 0, .22, B)
for x in (-2.6, 2.6): m.lamp(x, -3.85, .16, 1.3)
m.export()
