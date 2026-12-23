"""Build server: a saw-tooth workshop with a gantry, a conveyor and a brick stack."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('build')
CR, ST, SL, D, B, BR, O, T = 'Wall_Cream', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Brick', 'Wall_Ochre', 'Wall_Teal'
m.loft(rect(-4.9, 4.9, -4.9, 4.8), [(0, 0), (0, .12), (-.06, .16)], ST, ST)
X0, X1, Y0, Y1, H = -4.4, 4.4, -.6, 4.4, 4.3
m.loft(rect(X0, X1, Y0, Y1), [(.08, .16), (.08, .55), (0, .62)], SL)
big = lambda i, j, p: p.y < 0 and (i in (2, 3) and j < 2 or (i == 5 and j == 2))
kw = dict(depth=.2, band=.12, pier_mat=BR, band_mat=BR, sill=CR, mullion=SL)
f = m.facade((X0, Y0), (X1, Y0), .62, H, 8, 3, (.72, .92), omit=big, edge=.1, fill=D, **kw)
m.facade((X1, Y0), (X1, Y1), .62, H, 5, 3, (.68, .92), edge=.1, **kw)
m.facade((X1, Y1), (X0, Y1), .62, H, 8, 3, (.72, .92), edge=.1, **kw)
m.facade((X0, Y1), (X0, Y0), .62, H, 5, 3, (.68, .92), edge=.1, **kw)
m.loft(rect(X0, X1, Y0, Y1), [(0, H), (.14, H + .06), (.14, H + .26), (0, H + .32)], CR, SL)
# Saw-tooth roof: glass to the front, slate behind
n, dy, z = 3, (Y1 - Y0) / 3, H + .32
for k in range(n):
    a, b, t = Y0 + k * dy, Y0 + (k + 1) * dy, z + 1.25
    m.face([(X0, a, z), (X1, a, z), (X1, a, t), (X0, a, t)], D)
    m.face([(X0, a, t), (X1, a, t), (X1, b, z), (X0, b, z)], SL)
    m.face([(X1, a, z), (X1, b, z), (X1, a, t)], BR); m.face([(X0, b, z), (X0, a, z), (X0, a, t)], BR)
    m.box(X0 - .08, X1 + .08, a - .1, a + .12, t - .04, t + .1, CR, '')
    g = Frame((X0, a, 0), (1, 0, 0))
    for i in range(11):
        u = .2 + (i + .5) * (8.4 / 11)
        m.pane([g.p(u - .33, z + .14, .03), g.p(u + .33, z + .14, .03), g.p(u + .33, t - .14, .03), g.p(u - .33, t - .14, .03)])
    for i in range(5):  # seams down the slate
        x = X0 + .9 + i * 1.75
        m.tube([(x, a + .1, t - .03), (x, b - .05, z + .08)], .05, ST, 3, False)
# Big sliding door, half open on a lit hall
m.fbox(f, 2.15, 4.55, .2, 2.95, .2, .32, CR, 'b')
m.fbox(f, 2.3, 4.4, .2, 2.8, .32, .34, D, 'lrtb')
m.face([f.p(3.4, .24, .36), f.p(4.36, .24, .36), f.p(4.36, 2.74, .36), f.p(3.4, 2.74, .36)], 'Light')
m.fbox(f, 2.3, 3.4, .22, 2.76, .34, .46, T)
for k in range(4): m.fbox(f, 2.42, 3.28, .4 + k * .6, .46 + k * .6, .46, .5, ST)
m.fbox(f, 1.6, 5.0, 2.86, 3.0, .32, .52, B)
for u in (3.72, 4.04): m.fbox(f, u - .02, u + .02, .24, 2.74, .36, .4, D, 'tb')
# Chimney stack with brass bands and a ladder
cx, cy = -3.35, 3.2
m.lathe((cx, cy, 0), [(.86, H), (.86, 5.7), (.72, 5.9), (.56, 13.2)], 14, BR)
for h in (7.4, 9.4, 11.4):
    r = .72 - .16 * (h - 5.9) / 7.3
    m.lathe((cx, cy, h), [(r, -.1), (r + .07, -.08), (r + .07, .08), (r, .1)], 14, B)
m.lathe((cx, cy, 13.2), [(.56, 0), (.72, .12), (.72, .5), (.6, .56), (.44, .56), (.44, .1), (0, .1)], 14, CR)
for i in range(6):
    t = i * math.pi / 3
    m.lathe((cx + .73 * math.cos(t), cy + .73 * math.sin(t), 13.5), [(.07, 0), (.07, .06), (0, .06)], 6, 'Light', (math.cos(t), math.sin(t), 0), smooth=False)
m.ladder((cx + .82, cy, 5.75), (1, 0, 0), 13.2, D, cage=.6, w=.34)
# Gantry over the yard carrying a finished module
gz = 5.2
for x in (-3.9, 3.9):
    for y in (-4.35, -1.75):
        m.tube([(x, y, .16), (x, -3.05 + (y + 3.05) * .45, gz)], .12, O, 4, False)
        m.box(x - .25, x + .25, y - .25, y + .25, .16, .4, D)
    m.tube([(x, -3.72, 2.3), (x, -2.38, 2.3)], .08, O, 4, False)
    m.box(x - .22, x + .22, -4.7, -1.4, .16, .2, D)
m.truss((-4.7, -3.05, gz), (4.7, -3.05, gz), 1.15, .75, 12, O, .08, .045)
tx = 1.3
m.box(tx - .6, tx + .6, -3.55, -2.55, gz - .25, gz - .02, D, '')
m.box(tx - .4, tx + .4, -3.4, -2.7, gz + .8, gz + 1.25, CR)
for dx in (-.3, .3): m.tube([(tx + dx, -3.05, gz - .25), (tx + dx * 1.6, -3.05, 3.15)], .03, D, 3, False)
m.box(tx - .8, tx + .8, -3.6, -2.5, 3.0, 3.14, B, '')
m.box(tx - .62, tx + .62, -3.55, -2.55, 1.85, 3.0, T, '')
g = Frame((tx, -3.55, 0), (1, 0, 0))
for dx in (-.42, 0, .42): m.fbox(g, dx - .13, dx + .13, 2.05, 2.8, 0, .04, CR, 'b')
g = Frame((tx + .62, -3.05, 0), (0, 1, 0))
m.pane([g.p(-.3, 2.1, .03), g.p(.3, 2.1, .03), g.p(.3, 2.8, .03), g.p(-.3, 2.8, .03)])
# Conveyor climbing from the yard into the hall
a, b = V((3.0, -4.3, .75)), V((1.6 + .0, Y0 - .02, 3.45))
a.x = b.x = X0 + .1 + 5.5 * 1.075
d = b - a; L = d.length; c = Frame(a, (1, 0, 0), d)
m.fbox(c, -.42, .42, 0, L, -.12, 0, D, ''); m.face([c.p(.42, 0, -.12), c.p(-.42, 0, -.12), c.p(-.42, L, -.12), c.p(.42, L, -.12)], D)
for s in (-1, 1): m.fbox(c, s * .47 - .05, s * .47 + .05, 0, L, -.2, .1, ST, 'b')
for k in range(4):
    v = .5 + k * 1.15
    m.fbox(c, -.27, .27, v, v + .5, 0, .42, (CR, O, CR, T)[k])
for t in (.12, .5):
    p = a.lerp(b, t)
    for s in (-.4, .4): m.tube([(p.x + s, p.y, .16), (p.x + s, p.y, p.z - .12)], .06, SL, 4, False)
m.fbox(f, 5.0, 6.2, 3.0, 4.25, .2, .3, CR, 'b')
# Yard: crates and lamps
for x, y, z, s, mt in ((-3.0, -3.9, .16, .95, CR), (-3.0, -2.75, .16, .95, O), (-2.95, -3.8, 1.11, .75, T), (-1.85, -3.95, .16, .8, B)):
    m.box(x - s / 2, x + s / 2, y - s / 2, y + s / 2, z, z + s, mt)
    g = Frame((x, y - s / 2, z), (1, 0, 0))
    for u in (-.36, .36): m.fbox(g, u * s - .05, u * s + .05, .04, s - .04, 0, .04, SL, 'tb')
m.box(-.9, -.1, -4.6, -4.2, .16, .9, SL); m.box(-.8, -.2, -4.63, -4.59, .5, .8, 'Light', 'kb')
for x in (-4.45, 4.45): m.lamp(x, -4.62, .16, 1.4)
m.unit(3.3, .8 + .2, H + .32 + .9, .8, .8, .75)
m.export()
