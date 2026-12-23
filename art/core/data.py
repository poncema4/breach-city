"""Data warehouse: terraces stacked like a grand library, with glass domes over the reading rooms."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('data')
CR, P, ST, SL, D, B, C = 'Wall_Cream', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Copper'


def dome(x, y, z, r, rise, seg, rings, rib, frame=B, drum=.2, big=True):
    """Glass dome: every facet is a lit pane between brass ribs."""
    m.lathe((x, y, z), [(r + .14, 0), (r + .14, drum), (r + .02, drum + .06)], seg, CR, smooth=False)
    z += drum + .02
    P_ = lambda i, k: V((x + r * math.cos(k * math.pi / 2 / rings) * math.cos(2 * math.pi * i / seg), y + r * math.cos(k * math.pi / 2 / rings) * math.sin(2 * math.pi * i / seg), z + rise * math.sin(k * math.pi / 2 / rings)))
    c = V((x, y, z + rise * .3))
    top = rings - 1
    for i in range(seg):
        for k in range(top):
            q = [P_(i, k), P_(i + 1, k), P_(i + 1, k + 1), P_(i, k + 1)]
            mid = sum(q, V((0, 0, 0))) / 4
            m.face(q, D)
            n = (q[1] - q[0]).cross(q[3] - q[0]).normalized()
            m.pane([mid + (p - mid) * .86 + n * .025 for p in q])
        if big: m.tube([P_(i, k) for k in range(top + 1)], rib, frame, 4, False)
    a = P_(0, top)
    rr = math.hypot(a.x - x, a.y - y)
    for k in range(1, top) if big else (): m.tube([P_(i, k) for i in range(seg)], rib * .7, frame, 3, False, closed=True)
    m.lathe((x, y, a.z - .03), [(rr + .08, 0), (rr + .08, .12), (rr * .55, .2), (rr * .45, .2)], seg, frame, smooth=False)
    if not big:
        m.lathe((x, y, a.z + .17), [(rr * .45, 0), (.03, .12), (0, .3)], 6, frame, smooth=False)
        return
    m.lathe((x, y, a.z + .17), [(rr * .45, 0), (rr * .45, .3)], 8, 'Light', smooth=False)
    m.lathe((x, y, a.z + .47), [(rr * .55, 0), (rr * .5, .08), (.05, .3), (.03, .75), (0, .75)], 8, frame, smooth=False)


m.loft(rect(-4.9, 4.9, -4.9, 4.9), [(0, 0), (0, .1), (-.05, .14)], ST, ST)
tiers = [(4.55, .5, 4.1, 9, 2, .3), (3.5, 4.55, 7.55, 7, 2, .2), (2.5, 8.0, 9.75, 5, 1, .1)]
yc = .3
m.loft(rect(-4.6, 4.6, yc - 4.35, yc + 4.3), [(.05, .14), (.05, .4), (0, .5)], SL, CR)
for w, z0, z1, n, rows, _ in tiers:
    r = rect(-w, w, yc - w + (.35 if w > 4 else 0), yc + w - (.3 if w > 4 else .05))
    front = (lambda i, j, p: w > 4 and abs(p.x) < 1.6 and p.y < 0)
    m.block(r, z0, z1, (n, n, n, n), rows, (.62, (z1 - z0) / rows - .42), edge=.1, depth=.28, band=.12, pier_mat=CR, band_mat=P, mullion=B, omit=front, fill=D)
    h = .45 if w > 3 else .42
    m.loft(r, [(0, z1), (.06, z1), (.06, z1 + .12), (.24, z1 + .26), (.24, z1 + .4), (.1, z1 + h), (-.3, z1 + h)], CR, P)
    if w > 3:
        m.railing([(*p, z1 + h) for p in offset(r, .06)], .42, B, .95, .028, closed=True, mid=False)
        for x in (-w + .28, w - .28):  # corner shrubs in urns
            for y in (r[0][1] + .28, r[2][1] - .28):
                m.lathe((x, y, z1 + h), [(.12, 0), (.24, .3)], 7, B, smooth=False)
                m.shrub(x, y, z1 + h + .28, .26)
# Domed skylights on the terraces
za = 4.55
for x in (-4.0, 4.0):
    for y in (-1.6, .35, 2.3): dome(x, y, za, .36, .4, 8, 3, .025, drum=.12, big=False)
for y in (-2.68, 3.3):
    for x in (-1.5, 1.5): dome(x * 1.05, y, 8.0, .36, .4, 8, 3, .025, drum=.12, big=False)
dome(0, yc, 10.17, 2.0, 1.9, 16, 4, .05, drum=.35)
# Entrance: grand steps, paired columns and a brass-framed door
fy = yc - 4.55 + .35
for k in range(4):
    m.box(-1.9 + k * .05, 1.9 - k * .05, -4.86 + k * .17, fy + .05, .14 + k * .087, .227 + k * .087, CR)
m.box(-1.75, 1.75, fy - .02, fy + .3, .5, 3.7, CR, 'bk')
f = Frame((0, fy - .02, 0), (1, 0, 0))
m.doors(f, 0, 1.3, .5, 1.7, B, 2)
m.fbox(f, -.85, .85, 2.36, 2.52, 0, .2, B)
for i in range(3): m.pane([f.p(-.66 + i * .46, 2.6, .03), f.p(-.26 + i * .46, 2.6, .03), f.p(-.26 + i * .46, 3.4, .03), f.p(-.66 + i * .46, 3.4, .03)])
for x in (-1.5, -1.12, 1.12, 1.5):
    m.lathe((x, fy - .24, .5), [(.17, 0), (.17, .08), (.125, .14), (.11, 2.95), (.17, 3.05), (.17, 3.14)], 10, P)
m.loft(rect(-1.85, 1.85, fy - .46, fy + .25), [(-.06, 3.64), (0, 3.64), (0, 3.95), (.1, 4.02), (.1, 4.16)], CR, CR)
g = Frame((-1.95, 0, 0), (1, 0, 0))
m.slab(Frame((-1.9, fy - .3, 0), (1, 0, 0)), [(0, 4.16), (3.8, 4.16), (1.9, 4.95)], -.5, .16, CR)
m.disc((0, fy - .48, 4.42), .17, 12, 'Light', (0, -1, 0))
# Book-spine pylons beside the steps
for s in (-1, 1):
    for k, (h, mt) in enumerate(((1.5, C), (1.75, B), (1.35, SL))):
        x = s * (2.45 + k * .36)
        m.box(x - .15, x + .15, -4.72, -4.3, .14, .14 + h, mt)
        m.box(x - .16, x + .16, -4.74, -4.28, .14 + h * .72, .14 + h * .8, CR, 'kb')
    m.lamp(s * 4.3, -4.6, .14, 1.3)
m.export()
