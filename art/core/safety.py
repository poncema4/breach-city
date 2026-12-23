"""Safety system: a fire house whose siren tower is crowned by one great emergency stop button."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('safety')
C, BR, P, SL, D, O, RU, ST = 'Wall_Concrete', 'Wall_Brick', 'Wall_Trim', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Rust', 'Wall_Steel'
m.yard()
X0, X1, Y0, Y1, H = -6.7, 3.4, -1.6, 6.2, 6.6
b = rect(X0, X1, Y0, Y1)
m.loft(b, [(.08, .14), (.08, .6), (0, .7)], C)
kw = dict(depth=.18, band=.1, pier_mat=BR, band_mat=BR, sill=P, mullion=P, edge=.2)
f = Frame((X0, Y0, 0), (1, 0, 0)); W = X1 - X0
m.face([f.p(0, .7), f.p(W, .7), f.p(W, 4.3), f.p(0, 4.3)], BR)
m.facade((X0, Y0), (X1, Y0), 4.55, H, 9, 1, (.7, 1.15), **kw)
for p, q, n in (((X1, Y0), (X1, Y1), 7), ((X1, Y1), (X0, Y1), 9), ((X0, Y1), (X0, Y0), 7)): m.facade(p, q, .7, H, n, 3, (.7, 1.15), **kw)
m.loft(b, [(0, 4.3), (.13, 4.34), (.13, 4.5), (0, 4.55)], P, None, (1, 2, 3))
m.loft(b, [(0, H), (.08, H), (.08, H + .16), (.28, H + .32), (.28, H + .5), (0, H + .54)], P, SL)
m.hip(X0, X1, Y0, Y1, H + .54, 2.1, SL, .2)
for x in (-4.6, -1.65, 1.3):  # dormers with lamps of the watch
    g = Frame((x - .5, Y0 + .55, 0), (1, 0, 0)); z = H + .8
    m.fbox(g, 0, 1.0, z - .1, z + .85, -1.1, .15, P, 'b'); m.pane([g.p(.16, z + .1, .17), g.p(.84, z + .1, .17), g.p(.84, z + .76, .17), g.p(.16, z + .76, .17)]); m.gable(g, 1.0, z + .85, .42, -1.6, .15, RU, P, .12, .07)
# Three arched engine bays; the middle one is open and lit
for k in range(3):
    u = 1.75 + k * 3.3; w, h, r = 2.4, 2.45, 1.2
    arc = [(u + r * math.cos(a), h + r * math.sin(a)) for a in (i * math.pi / 12 for i in range(13))]
    R = 1.42
    for (i, p), q in zip(enumerate(arc), arc[1:]):  # stone arch of wedge blocks
        k0, k1 = R / r, (R + (.12 if i in (5, 6) else 0)) / r
        A = lambda v, s: (u + (v[0] - u) * s, h + (v[1] - h) * s)
        m.face([f.p(*p, .16), f.p(*A(p, k1), .16), f.p(*A(q, k1), .16), f.p(*q, .16)], P); m.face([f.p(*A(p, k1), .16), f.p(*A(p, k1), 0), f.p(*A(q, k1), 0), f.p(*A(q, k1), .16)], P); m.face([f.p(*p, 0), f.p(*p, .16), f.p(*q, .16), f.p(*q, 0)], P)
    for s in (-1, 1): m.fbox(f, *sorted((u + s * r, u + s * R)), .14, h, 0, .16, P, 'tb')
    if k == 1:
        m.face([f.p(u - r, .16, .02), f.p(u + r, .16, .02)] + [f.p(*p, .02) for p in arc], 'Light')
        for i in range(5): m.fbox(f, u - 1.0 + i * .5 - .025, u - 1.0 + i * .5 + .025, 2.5, 3.2, .02, .08, D, 'tb')
        m.fbox(f, u - r, u + r, 2.42, 2.52, .02, .1, D, 'lr'); m.fbox(f, u - .95, u - .7, .2, 1.6, .02, .14, D); m.fbox(f, u + .5, u + .95, .2, 1.1, .02, .14, D)
    else:
        m.face([f.p(u - r, .16, .02), f.p(u + r, .16, .02)] + [f.p(*p, .02) for p in arc], RU)
        for i in range(4):
            a = u - r + .06 + i * .57
            m.fbox(f, a, a + .53, .2, 1.45, .02, .09, RU, 'b'); m.fbox(f, a + .1, a + .43, .34, 1.3, .09, .12, SL)
            m.pane([f.p(a + .06, 1.6, .05), f.p(a + .47, 1.6, .05), f.p(a + .47, 2.42, .05), f.p(a + .06, 2.42, .05)])
        for i in (0, 1): m.pane([f.p(u + (.06 if i else -.62), 2.6, .05), f.p(u + (.62 if i else -.06), 2.6, .05), f.p(u + (.62 if i else -.06), 3.32, .05), f.p(u + (.06 if i else -.62), 3.32, .05)])
    m.fbox(f, u - .22, u + .22, 3.98, 4.14, 0, .3, 'Light')
# Tower: plain brick shaft, stone bands, a slot of stair windows
TX, TY, TW = 5.0, .0, 1.7
sq = lambda w: rect(TX - w, TX + w, TY - w, TY + w)
m.loft(sq(TW), [(.12, .14), (.12, 1.0), (0, 1.1)], C)
m.block(sq(TW), 1.1, 13.2, (3, 3, 3, 3), 10, (.6, .82), depth=.16, band=.09, pier_mat=BR, band_mat=BR, edge=.52, mullion=P, omit=lambda i, j, p: i != 1 or j == 0 and p.y < -1, fill=BR)
for z in (4.4, 8.0, 11.6): m.loft(sq(TW), [(0, z), (.1, z + .03), (.1, z + .24), (0, z + .28)], P)
for sx in (-1, 1):
    for sy in (-1, 1): m.box(TX + sx * 1.5 - .26, TX + sx * 1.5 + .26, TY + sy * 1.5 - .26, TY + sy * 1.5 + .26, 1.1, 13.2, BR, 'tb')
g = Frame((TX - TW, TY - TW, 0), (1, 0, 0)); m.doors(g, TW, .85, .3, 1.5, D, 1, .06); m.fbox(g, TW - .75, TW + .75, 1.98, 2.12, .02, .7, SL)
m.loft(sq(TW), [(0, 13.2), (.12, 13.24), (.12, 13.4), (.4, 13.66), (.4, 13.9), (.0, 13.96)], P, SL)
m.railing([(*p, 13.92) for p in sq(TW + .3)], .6, D, .9, .035, closed=True)
# Siren stage: lantern in the middle, four great horns
m.lathe((TX, TY, 13.92), [(1.0, 0), (1.0, .3), (.85, .36)], 12, SL, smooth=False); m.lathe((TX, TY, 14.28), [(.78, 0), (.78, 1.35)], 12, 'Light', smooth=False)
for i in range(8):
    a = i * math.pi / 4 + math.pi / 8; m.tube([(TX + .86 * math.cos(a), TY + .86 * math.sin(a), 14.24), (TX + .86 * math.cos(a), TY + .86 * math.sin(a), 15.66)], .06, D, 4, False)
for i in range(4):
    a = i * math.pi / 2 + math.pi / 4; ax = V((math.cos(a), math.sin(a), .12)); c = V((TX, TY, 14.75)) + V((math.cos(a), math.sin(a), 0)) * .75
    m.lathe(c, [(.16, 0), (.17, .35), (.26, .75), (.48, 1.12), (.72, 1.32), (.74, 1.36)], 14, O, ax, curved=True); m.lathe(c, [(.72, 1.35), (.44, 1.1), (.2, .7), (0, .6)], 14, D, ax, curved=True)
    m.tube([c + ax * .5, (TX + 1.3 * math.cos(a), TY + 1.3 * math.sin(a), 13.95)], .06, D, 4, False)
# The stop button: yellow collar, red mushroom cap with a pale turning ring
m.lathe((TX, TY, 15.62), [(.9, 0), (1.75, .1), (1.75, .55), (1.6, .68), (1.12, .72)], 24, O)
m.lathe((TX, TY, 16.3), [(1.0, 0), (1.0, .5)], 20, D)
m.lathe((TX, TY, 16.75), [(1.0, 0), (1.62, .05), (1.72, .22), (1.7, .5), (1.5, .78), (1.05, .98), (.5, 1.07), (0, 1.09)], 24, RU, curved=True)
for i in range(3):  # turn-to-release arrows
    a0 = i * 2.094
    q = [(r * math.cos(a0 + t), r * math.sin(a0 + t)) for r, t in ((.82, 0), (.82, .5), (.82, 1.0), (.58, 1.0), (.58, .5), (.58, 0))]
    hz = lambda x, y: 16.75 + 1.12 - .16 * (math.hypot(x, y) / 1.0) ** 2
    for k in (0, 1): m.face([(TX + x, TY + y, hz(x, y)) for x, y in (q[k], q[k + 1], q[4 - k], q[5 - k])], P)
    tip = [(r * math.cos(a0 + t), r * math.sin(a0 + t)) for r, t in ((.96, 1.0), (.7, 1.42), (.44, 1.0))]; m.face([(TX + x, TY + y, hz(x, y) + .02) for x, y in tip], P)
# Guardian shield over the middle bay
s = Frame((X0 + W / 2, Y0 - .02, 0), (1, 0, 0)); z = H + .1
def shield(k): return [(0, -1.25 * k), (.62 * k, -.72 * k), (.92 * k, .0), (.92 * k, .85 * k), (.45 * k, .78 * k), (0, 1.02 * k), (-.45 * k, .78 * k), (-.92 * k, .85 * k), (-.92 * k, 0), (-.62 * k, -.72 * k)]
m.fbox(s, -1.25, 1.25, H + .1, H + 2.55, -1.54, .36, BR, 'bt'); m.face([s.p(1.25, H + .1, -1.54), s.p(-1.25, H + .1, -1.54), s.p(-1.25, H + 2.55, -1.54), s.p(1.25, H + 2.55, -1.54)], BR); m.gable(Frame(s.p(-1.25, 0, .36), s.u), 2.5, H + 2.55, .75, -1.9, 0, RU, BR, .16, .12)
for k, d0, d1, mt in ((1.0, .36, .5, O), (.84, .5, .56, SL)): m.slab(s, [(u, H + 1.38 + v) for u, v in shield(k)], d0, d1, mt, False)
m.slab(s, [(-.5, H + 1.42), (-.14, H + .98), (.52, H + 1.78), (.36, H + 1.92), (-.14, H + 1.3), (-.34, H + 1.56)], .56, .62, 'Light', False)
# Fire engine ready on the apron
x, y = X0 + 5.05, -4.1
m.box(x - .68, x + .68, y - .6, y + 1.95, .5, 1.6, RU, ''); m.box(x - .66, x + .66, y - 1.85, y - .62, .45, 1.72, RU, ''); m.box(x - .55, x + .55, y - 1.7, y + 1.85, .3, .46, D, '')
q = Frame((x, y - 1.85, 0), (1, 0, 0)); m.fbox(q, -.58, .58, 1.02, 1.52, 0, .03, D, 'lrtb'); m.fbox(q, -.66, .66, .5, .7, 0, .1, P)
for u in (-.5, .5): m.fbox(q, u - .1, u + .1, .76, .92, 0, .05, 'Light')
m.box(x - .5, x + .5, y - 1.4, y - 1.15, 1.72, 1.88, 'Light', '')
for sd in (-1, 1):
    q = Frame((x + sd * .68, y + (-.6 if sd > 0 else 1.95), 0), (0, sd, 0))
    m.fbox(q, .06, 2.49, .98, 1.1, 0, .02, P, 'lr')
    for i in range(3): m.fbox(q, .14 + i * .8, .84 + i * .8, 1.14, 1.54, 0, .03, ST)
    for v in (-1.2, .9, 1.45): m.lathe((x + sd * .5, y + v, .4), [(.27, 0), (.27, .22), (.13, .22), (0, .18)], 10, D, (sd, 0, 0))
for u in (-.24, .24): m.box(x + u - .04, x + u + .04, y - 1.0, y + 2.0, 1.78, 1.88, ST, '')
for i in range(8): m.box(x - .22, x + .22, y - .85 + i * .38, y - .79 + i * .38, 1.8, 1.85, ST, 'lr')
for i in range(3):  # keep-clear hatching
    a = X0 + 1.75 + i * 3.3; m.hazard(Frame((a - 1.2, -2.35, .128), (1, 0, 0), (0, 1, 0)), 0, 2.4, 0, .4, .02, 7)
for px in (-6.7, .3, 6.7): m.lamp(px, -6.4, .14, 2.2)
m.lathe((3.0, -5.6, .14), [(.2, 0), (.2, .08), (.13, .12), (.13, .5), (.18, .52), (.16, .62), (0, .72)], 9, RU); m.tube([(2.76, -5.6, .5), (3.24, -5.6, .5)], .08, RU, 6, caps=True)
m.export()
