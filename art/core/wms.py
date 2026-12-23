"""Warehouse system: a two-span depot with loading docks, container stacks and a yard gantry."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('wms')
C, ST, SL, D, BR, CR, O, RU, T = 'Wall_Concrete', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brick', 'Wall_Trim', 'Wall_Ochre', 'Wall_Rust', None
m.loft(rect(-7.9, 7.9, -7.9, 7.8), [(0, 0), (0, .1), (-.05, .14)], C, C)
X, Y0, Y1, H = 7.3, 1.4, 7.4, 5.6
m.loft(rect(-X, X, Y0, Y1), [(.05, .14), (.05, 1.0), (0, 1.05)], C)
# Hall: brick piers, a clerestory band of windows, ribbed steel between
fr = Frame((-X, Y0, 0), (1, 0, 0))
m.face([fr.p(0, 1.05), fr.p(2 * X, 1.05), fr.p(2 * X, 3.7), fr.p(0, 3.7)], SL)
W = dict(depth=.2, band=.1, pier_mat=BR, band_mat=BR, mullion=SL, edge=.1)
m.facade((-X, Y0), (X, Y0), 3.7, H, 16, 1, (.7, 1.0), **W)
m.facade((X, Y0), (X, Y1), 1.05, H, 6, 3, (.72, .98), sill=CR, **W)
m.facade((X, Y1), (-X, Y1), 1.05, H, 14, 3, (.72, .98), sill=CR, **W)
m.facade((-X, Y1), (-X, Y0), 1.05, H, 6, 3, (.72, .98), sill=CR, **W)
m.loft(rect(-X, X, Y0, Y1), [(0, H), (.12, H + .05), (.12, H + .22), (0, H + .26)], CR, SL)
# Twin gables, each with a lit fan of windows and a ridge vent
for k in range(2):
    u0 = k * X
    g = Frame((-X + u0, Y0, 0), (1, 0, 0))
    m.gable(g, X, H + .26, 2.2, -(Y1 - Y0), 0, SL, BR, .22, .18)
    for i, h in ((-2, .55), (-1, .95), (0, 1.35), (1, .95), (2, .55)):
        c = X / 2 + i * .82
        m.pane([g.p(c - .34, H + .5, .03), g.p(c + .34, H + .5, .03), g.p(c + .34, H + .5 + h - .06, .03), g.p(c - .34, H + .5 + h - .06, .03)])
        m.fbox(g, c - .42, c + .42, H + .36, H + .47, 0, .12, CR)
    rx = -X + u0 + X / 2
    m.box(rx - .5, rx + .5, Y0 + .9, Y1 - .7, H + 2.25, H + 2.95, SL, 'bt')
    for s in (-1, 1):
        f = Frame((rx + s * .5, (Y0 + Y1) / 2, 0), (0, s, 0))
        for i in range(5):
            v = -2.0 + i * 1.0
            m.pane([f.p(v - .38, H + 2.52, .02), f.p(v + .38, H + 2.52, .02), f.p(v + .38, H + 2.86, .02), f.p(v - .38, H + 2.86, .02)])
    m.gable(Frame((rx - .5, Y0 + .9, 0), (1, 0, 0)), 1.0, H + 2.95, .3, -(Y1 - Y0) + 1.6, 0, ST, ST, .14, .08)
    for i in range(6):  # roof ribs
        y = Y0 + .7 + i * .95
        for s in (-1, 1):
            m.tube([(rx + s * .55, y, H + .44 + 2.2 * (1 - .55 / (X / 2))), (rx + s * (X / 2 + .1), y, H + .44 - .06)], .045, ST, 3, False)
# Raised dock with roller doors, bumpers and a canopy
m.box(-X, 4.2, .4, Y0 - .05, .14, .95, C, 'bk')
m.box(-X, 4.2, .36, .41, .8, .95, O, 'bk')
for i in range(5):
    u = 1.35 + i * 2.2
    m.shutter(fr, u, 1.5, .95, 1.75, ST, D, True, {1: .72, 3: 1.0 - .3}.get(i, 0))
    for s in (-.5, .5): m.box(-X + u + s - .1, -X + u + s + .1, .2, .37, .4, .78, D, 'k')
m.box(-X - .05, 4.3, .1, Y0, 3.44, 3.58, SL, 'k')
for i in range(6): m.tube([(-X + .25 + i * 2.2, .2, 3.58), (-X + .25 + i * 2.2, Y0, 4.5)], .035, D, 3, False)
# Despatch office on the corner
o = rect(4.4, 7.5, -1.7, 1.45)
m.loft(o, [(.06, .14), (.06, .45), (0, .5)], C)
m.block(o, .5, 5.0, (3, 3, 0, 3), 3, (.68, 1.0), skip=(2,), depth=.18, band=.1, pier_mat=BR, band_mat=BR, sill=CR, mullion=D, edge=.08, omit=lambda i, j, p: j == 0 and i == 0 and p.y < -1.4)
m.loft(o, [(0, 5.0), (.14, 5.06), (.24, 5.18), (.24, 5.36), (.05, 5.42), (.05, 5.66), (-.12, 5.66), (-.12, 5.44)], CR, SL)
f = Frame((4.4, -1.7, 0), (1, 0, 0))
m.doors(f, .56, .7, .5, 1.15, D, 1, -.1); m.fbox(f, .05, 1.1, 1.78, 1.86, 0, .55, SL); m.box(4.5, 5.45, -2.1, -1.76, .14, .34, C, 'bk')
m.unit(6.2, .1, 5.44, 1.2, 1.1, .7)
m.disc((5.95, -1.96, 5.2), .0001, 3, CR) if 0 else None

# Container yard, two rows, one to three high
cols = [RU, 'Wall_Copper', O, SL, CR]
hts = [[3, 2, 3, 1], [2, 3, 1, 2]]
for r, y in enumerate((-6.0, -2.7)):
    for i in range(4):
        for k in range(hts[r][i]):
            m.container(-6.35 + i * 1.42, y, .14 + k * 1.28, cols[(i * 2 + k * 3 + r) % 5], 'y', 2.95, 1.22, 1.25)
# Rail gantry astride the stacks
gz, y = 6.0, -4.35
for x in (-7.45, -.2):
    for dy in (-1.5, 1.5):
        m.tube([(x, y + dy, .5), (x, y + dy * .45, gz)], .15, O, 4, False)
        m.box(x - .2, x + .2, y + dy - .35, y + dy + .35, .2, .55, D, '')
    m.tube([(x, y - 1.2, 1.9), (x, y + 1.2, 1.9)], .1, O, 4, False)
    m.box(x - .07, x + .07, -7.6, -1.1, .14, .22, D)
m.truss((-7.8, y, gz), (2.3, y, gz), 1.3, .95, 12, O, .1, .055)
tx = -2.1
m.box(tx - .7, tx + .7, y - .5, y + .5, gz - .32, gz - .04, D, '')
m.box(1.0, 1.9, y - .55, y + .55, gz - 1.25, gz - .12, CR, '')  # driver's cab
for n, w in ((V((0, -1, 0)), .9), (V((-1, 0, 0)), 1.1), (V((1, 0, 0)), 1.1)):
    f = Frame(V((1.45, y, 0)) + V((n.x * .45, n.y * .55, 0)), Z.cross(n))
    m.pane([f.p(-w / 2 + .1, gz - .95, .02), f.p(w / 2 - .1, gz - .95, .02), f.p(w / 2 - .1, gz - .3, .02), f.p(-w / 2 + .1, gz - .3, .02)])
for a in (-.45, .45):
    for b in (-.4, .4): m.tube([(tx + a, y + b, gz - .32), (tx + a, y + b * 2.6, 5.05)], .03, D, 3, False)
m.box(tx - .55, tx + .55, y - 1.4, y + 1.4, 4.92, 5.06, O, '')
m.container(tx, y, 3.66, RU, 'y', 2.95, 1.22, 1.25)
for x in (-7.45, -.2): m.lathe((x, y, gz + 1.05), [(.12, 0), (.12, .2), (0, .3)], 6, 'Light', smooth=False)
# Lorries at the docks and yard furniture
m.truck(2.55, -2.1, .14, RU, CR); m.truck(5.6, -5.3, .14, O, ST)
for x, y in ((7.3, -7.3), (1.0, -7.3), (-7.4, .0)): m.lamp(x, y, .14, 2.6)
for i in range(3):  # pallets by the office
    m.box(3.2 + i * .0, 3.9, .55 + i * 0 - .1, 1.1, .95 + i * .3, 1.2 + i * .3, (CR, O, CR)[i])
for i in range(4): m.box(3.4 + i * .95, 3.46 + i * .95, -7.2, -3.6, .14, .15, CR, 'blrfk')
m.export()
