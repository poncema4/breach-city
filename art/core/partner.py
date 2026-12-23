"""Partner gateway: a small container terminal with a portal crane and a customs booth."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('partner')
C, P, SL, D, RU, O, T, ST = 'Wall_Concrete', 'Wall_Trim', 'Wall_Slate', 'Wall_Dark', 'Wall_Rust', 'Wall_Ochre', 'Wall_Teal', 'Wall_Steel'
m.loft(rect(-5.9, 5.9, -5.9, 5.8), [(0, 0), (0, .3), (-.08, .36)], C, C)
G = .36
# Portal crane: four legs on rails, lattice boom over the yard, tied back to an A-frame
xs, ys, gz = (-5.1, 1.7), (-1.4, 3.4), 7.6
for x in xs:
    m.box(x - .08, x + .08, -5.6, 5.5, G, G + .1, D)
    for y in ys:
        m.tube([(x, y, G + .5), (x * .97 + (-.05), y, gz)], .2, RU, 4, False)
        m.box(x - .24, x + .24, y - .55, y + .55, G + .12, G + .56, D, '')
        for s in (-.3, .3): m.lathe((x - .3, y + s, G + .24), [(0, 0), (.18, 0), (.18, .6), (0, .6)], 8, SL, (1, 0, 0))
    m.tube([(x, ys[0], 2.6), (x, ys[1], 2.6)], .14, RU, 4, False)
    m.tube([(x, ys[0], 2.7), (x, ys[1], gz - .2)], .09, RU, 4, False)
for y in ys: m.tube([(xs[0], y, gz), (xs[1], y, gz)], .23, RU, 4, False)
bx = -1.7
for s in (-.62, .62):  # twin boom girders
    m.truss((bx + s, -5.75, gz + .2), (bx + s, 5.6, gz + .2), .34, .75, 11, RU, .075, .04)
for y in (-5.6, -3.2, 5.45): m.tube([(bx - .8, y, gz + .3), (bx + .8, y, gz + .3)], .09, RU, 4, False)
apex = 12.7
for s in (-1, 1):
    m.tube([(bx + s * 1.5, ys[0], gz), (bx + s * .4, ys[0] + .3, apex)], .13, RU, 4, False)
    m.tube([(bx + s * 1.5, ys[1], gz), (bx + s * .4, ys[0] + .5, apex)], .1, RU, 4, False)
    m.tube([(bx + s * .4, ys[0] + .3, apex - .1), (bx + s * .62, -5.4, gz + 1.0)], .05, D, 4, False)
    m.tube([(bx + s * .4, ys[0] + .3, apex - .1), (bx + s * .62, -3.0, gz + 1.0)], .05, D, 4, False)
    m.tube([(bx + s * .4, ys[0] + .4, apex - .1), (bx + s * .62, 5.2, gz + 1.0)], .05, D, 4, False)
for h in (.35, .68): m.tube([(bx - 1.5 + 1.1 * h, ys[0] + .3 * h, gz + (apex - gz) * h), (bx + 1.5 - 1.1 * h, ys[0] + .3 * h, gz + (apex - gz) * h)], .08, RU, 4, False)
m.box(bx - .6, bx + .6, ys[0] + .1, ys[0] + .7, apex - .12, apex + .1, RU, ''); m.lathe((bx, ys[0] + .4, apex + .1), [(.1, 0), (.1, .12), (0, .22)], 8, 'Light', smooth=False)
m.box(bx - .95, bx + .95, 3.7, 5.3, gz + 1.0, gz + 2.1, P); q = Frame((bx + .95, 4.5, 0), (0, 1, 0))  # winch house
for i in range(2): m.pane([q.p(-.66 + i * .72, gz + 1.3, .02), q.p(-.06 + i * .72, gz + 1.3, .02), q.p(-.06 + i * .72, gz + 1.9, .02), q.p(-.66 + i * .72, gz + 1.9, .02)])
m.loft(rect(bx - .95, bx + .95, 3.7, 5.3), [(.08, gz + 2.1), (.08, gz + 2.2)], SL, SL)
ty = -4.0  # trolley, driver's cab and a box in the air
m.box(bx - .85, bx + .85, ty - .5, ty + .5, gz + .0, gz + .16, D, '')
m.box(bx + .35, bx + 1.05, ty + .55, ty + 1.45, gz - 1.1, gz - .05, P, '')
for nr, c, w in ((V((0, -1, 0)), (bx + .7, ty + .55), .56), (V((1, 0, 0)), (bx + 1.05, ty + 1.0), .7)):
    q = Frame((*c, 0), Z.cross(nr)); m.pane([q.p(-w / 2, gz - .85, .02), q.p(w / 2, gz - .85, .02), q.p(w / 2, gz - .2, .02), q.p(-w / 2, gz - .2, .02)])
for a in (-.4, .4):
    for b in (-.3, .3): m.tube([(bx + a, ty + b, gz), (bx + a * 2.6, ty + b, 5.75)], .028, D, 3, False)
m.box(bx - 1.3, bx + 1.3, ty - .5, ty + .5, 5.6, 5.76, O, '')
m.container(bx, ty, 4.36, T, 'x', 2.8, 1.2, 1.24)
m.ladder((xs[1] + .34, ys[1], G + .1), (1, 0, 0), gz, D, cage=1.6, w=.34)
# Stacks under the crane
cols = [O, SL, RU, P, T]
for r, y in enumerate((-1.95, -.6, .75, 2.1, 3.45, 4.8)):
    for i, x in enumerate((-3.42, -.48)):
        for k in range([2, 3, 1, 3, 2, 2][(r + i * 2) % 6]):
            if y < -1.5 and k > 1: continue
            m.container(x, y, G + k * 1.27, cols[(r * 2 + i + k * 3) % 5], 'x', 2.8, 1.2, 1.24)
# Customs house and gate
X0, X1, Y0, Y1 = 2.75, 5.45, -.2, 4.9
b = rect(X0, X1, Y0, Y1)
m.loft(b, [(.06, G), (.06, .7), (0, .76)], C)
m.block(b, .76, 5.1, (3, 5, 3, 5), 3, (.66, 1.0), depth=.18, band=.1, pier_mat=P, band_mat=T, edge=.1, omit=lambda i, j, p: j == 0 and i == 1 and p.y < .2, fill=D)
m.loft(b, [(0, 5.1), (.2, 5.16), (.2, 5.36), (.04, 5.42), (.04, 5.7), (-.12, 5.7), (-.12, 5.46)], P, SL)
f = Frame((X0, Y0, 0), (1, 0, 0))
m.doors(f, 1.35, .8, .5, 1.3, D, 1); m.fbox(f, .6, 2.1, 1.98, 2.12, 0, .6, SL)
m.fbox(f, .5, 2.2, 5.9, 6.7, -.3, -.1, D, 'b'); m.fbox(f, .62, 2.08, 6.0, 6.6, -.1, -.06, 'Light')
for u in (.7, 2.0): m.fbox(f, u - .05, u + .05, 5.46, 5.9, -.26, -.16, SL)
m.unit(4.2, 3.4, 5.46, 1.3, 1.3, .7); m.lathe((5.0, 1.6, 5.46), [(.1, 0), (.1, .1), (.035, .15), (.03, 2.2)], 6, ST); m.lathe((5.0, 1.6, 7.62), [(0, 0), (.1, .06), (0, .2)], 6, 'Light', smooth=False)
# Checkpoint: glazed booth between two striped barriers under a lit canopy
bx2, by = 3.4, -3.7
m.box(bx2 - .55, bx2 + .55, by - .7, by + .7, G, G + .75, T); m.box(bx2 - .5, bx2 + .5, by - .65, by + .65, G + .75, 2.3, D, 'b')
for nr, c, w, k in ((V((0, -1, 0)), (bx2, by - .65), 1.0, 1), (V((1, 0, 0)), (bx2 + .5, by), 1.3, 2), (V((-1, 0, 0)), (bx2 - .5, by), 1.3, 2), (V((0, 1, 0)), (bx2, by + .65), 1.0, 1)):
    q = Frame((*c, 0), Z.cross(nr))
    for i in range(k):
        u = -w / 2 + (i + .5) * w / k; h = w / k / 2 - .07
        m.pane([q.p(u - h, G + .85, .02), q.p(u + h, G + .85, .02), q.p(u + h, 2.2, .02), q.p(u - h, 2.2, .02)])
m.loft(rect(1.2, 5.7, by - 1.1, by + 1.1), [(-.12, 2.5), (0, 2.56), (0, 2.84), (-.1, 2.9)], P, SL); m.face([(1.32, by + .98, 2.5), (5.58, by + .98, 2.5), (5.58, by - .98, 2.5), (1.32, by - .98, 2.5)], P)
m.loft(rect(1.2, 5.7, by - 1.1, by + 1.1), [(0, 2.63), (.05, 2.63), (.05, 2.77), (0, 2.77)], 'Light', None, (1, 2, 3))
m.box(bx2 - .5, bx2 + .5, by - .65, by + .65, 2.3, 2.5, P, 'bt')
for x in (1.4, 5.5): m.tube([(x, by, G), (x, by, 2.52)], .08, SL, 6)
for s, x0 in ((1, bx2 + .7), (-1, bx2 - .7)):
    m.box(x0 - .13, x0 + .13, by - .95, by - .69, G, 1.25, O)
    for i in range(5):
        a = x0 + s * (.13 + i * .32); u0, u1 = sorted((a, a + s * .32))
        m.box(u0, u1, by - .88, by - .76, 1.02, 1.16, (RU, P)[i % 2], '')
    m.lathe((x0, by - .82, 1.25), [(.07, 0), (.07, .1), (0, .16)], 6, 'Light', smooth=False)
for x, y in ((-5.4, -5.4), (1.0, -5.4), (5.4, -5.4)): m.lamp(x, y, G, 2.0)
for i in range(4): m.lathe((-4.3 + i * 1.1, -5.6, G), [(.16, 0), (.12, .12), (.12, .26), (.18, .3), (.18, .38), (0, .4)], 8, D)
m.export()
