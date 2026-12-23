"""Gate system: four truck lanes under a cable-stayed canopy, with plate-reading cameras on a portal."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('gate')
C, P, ST, SL, D, O, T, RU = 'Wall_Concrete', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal', 'Wall_Rust'
m.yard()
lanes, isles = (-5.65, -3.1, -.55, 2.0), (-4.375, -1.825, .725)
XA, XB, Y0, Y1 = -6.95, 3.3, -3.0, 3.4
# Lane paint
for x in lanes:
    m.slab(Frame((x, -6.2, .13), (1, 0, 0), (0, 1, 0)), [(-.1, 0), (.1, 0), (.1, .7), (.32, .7), (0, 1.25), (-.32, .7), (-.1, .7)], 0, .025, P, False)
    m.box(x - .8, x + .8, -2.72, -2.6, .14, .152, P, 'blrfk')
# Canopy: a gull wing swept up at both edges, lit from below
yc = (Y0 + Y1) / 2; hw = (Y1 - Y0) / 2
cz = lambda y: 4.55 + 1.05 * abs((y - yc) / hw) ** 1.7
ys = [Y0 + (Y1 - Y0) * i / 12 for i in range(13)]
for a, b in zip(ys, ys[1:]):
    za, zb = cz(a), cz(b); t = .2
    m.face([(XA, a, za + t), (XB, a, za + t), (XB, b, zb + t), (XA, b, zb + t)], P)
    m.face([(XA, b, zb), (XB, b, zb), (XB, a, za), (XA, a, za)], ST)
    m.face([(XB, a, za), (XB, b, zb), (XB, b, zb + t), (XB, a, za + t)], T); m.face([(XA, b, zb), (XA, a, za), (XA, a, za + t), (XA, b, zb + t)], T)
for y, s in ((Y0, 1), (Y1, -1)):
    q = [(XA, y, cz(y)), (XB, y, cz(y)), (XB, y, cz(y) + .2), (XA, y, cz(y) + .2)]; m.face(q if s > 0 else q[::-1], T)
f = Frame((XA, Y0, 0), (1, 0, 0)); W = XB - XA
m.fbox(f, 0, W, cz(Y0) + .2, cz(Y0) + .62, -.12, .06, T); m.face([f.p(W, cz(Y0) + .2, -.12), f.p(0, cz(Y0) + .2, -.12), f.p(0, cz(Y0) + .62, -.12), f.p(W, cz(Y0) + .62, -.12)], T)
m.fbox(f, .15, W - .15, cz(Y0) + .32, cz(Y0) + .42, .06, .08, 'Light', 'lrtb')
for x in lanes:  # ceiling battens and lane signals
    for a, b in ((-1.8, -.7), (1.0, 2.1)):
        m.face([(x - .14, b, cz(b) - .07), (x + .14, b, cz(b) - .07), (x + .14, a, cz(a) - .07), (x - .14, a, cz(a) - .07)], 'Light')
    m.fbox(f, x - XA - .34, x - XA + .34, cz(Y0) - .62, cz(Y0) - .02, -.1, .08, D, 'k'); m.fbox(f, x - XA - .22, x - XA + .22, cz(Y0) - .5, cz(Y0) - .16, .08, .1, 'Light' if x != lanes[2] else RU, 'lrtb')
for i in range(6): m.tube([(XA + .85 + i * 1.71, Y0 + .1, cz(Y0 + .1) + .23), (XA + .85 + i * 1.71, yc, 4.78), (XA + .85 + i * 1.71, Y1 - .1, cz(Y1 - .1) + .23)], .07, ST, 4, False)
# Masts and stays carry it
for x in (isles[0], isles[2]):
    for s in (-1, 1): m.tube([(x + s * .42, yc + 1.0, .3), (x + s * .1, yc + .3, 11.6)], .17, RU, 8)
    for z in (5.6, 7.6, 9.4): w = .42 - .32 * (z - .3) / 11.3; m.tube([(x - w, yc + 1.0 - .7 * (z - .3) / 11.3, z), (x + w, yc + 1.0 - .7 * (z - .3) / 11.3, z)], .08, RU, 5)
    m.lathe((x, yc + .3, 11.5), [(.26, 0), (.26, .22), (.08, .3), (.07, .7)], 8, RU); m.lathe((x, yc + .3, 12.2), [(.07, 0), (.15, .06), (.15, .24), (0, .34)], 7, 'Light', smooth=False)
    for y in (Y0 + .15, Y0 + 1.5, Y1 - 1.5, Y1 - .15):
        for dx in (-1.9, 1.9): m.tube([(x, yc + .3, 11.35 if abs(y - yc) > 2 else 9.6), (x + dx, y, cz(y) + .24)], .045, D, 4, False)
# Islands: kerb, booth, barrier, ticket post
for k, x in enumerate(isles):
    pts = [(x - .42, -3.1), (x, -3.6), (x + .42, -3.1), (x + .42, 3.4), (x - .42, 3.4)]
    m.loft(pts, [(0, .14), (0, .36)], C, C); q = Frame((x - .42, -3.1, 0), (1, 0, 0))
    m.box(x - .4, x + .4, -1.6, .35, .36, 1.15, T); r = rect(x - .38, x + .38, -1.58, .33)
    m.raked(r, 1.15, r, 2.35, (1, 2, 1, 2), 1, D, P, (), .1, .045); m.loft(r, [(0, 2.35), (.1, 2.38), (.1, 2.56), (-.05, 2.62)], P, SL)
    m.box(x - .15, x + .15, -2.95, -2.65, .36, 1.45, O); m.box(x - .1, x + .1, -2.97, -2.94, 1.05, 1.3, 'Light', 'kb')
    m.box(x - .18, x + .18, -2.35, -1.95, .36, 1.35, O)
    up = k == 1
    for i in range(6):  # barrier arm across the lane on its right
        a, b = .1 + i * .32, .1 + (i + 1) * .32
        if up: m.box(x + .2, x + .28, -2.22, -2.08, 1.2 + a, 1.2 + b, (RU, P)[i % 2], '')
        else: m.box(x + .18 + a, x + .18 + b, -2.2, -2.1, 1.12, 1.26, (RU, P)[i % 2], '')
    m.lathe((x, -2.15, 1.35), [(.08, 0), (.08, .12), (0, .18)], 6, 'Light', smooth=False)
m.box(-6.95, -6.75, -2.35, -1.95, .14, 1.3, O)
for i in range(5): m.box(-6.75 + i * .32, -6.43 + i * .32, -2.2, -2.1, 1.08, 1.22, (RU, P)[i % 2], '')
# Camera portal
gy, gz = -5.0, 4.1
for x in (-6.85, 3.3):
    m.box(x - .3, x + .3, gy - .3, gy + .3, .14, .45, C); m.box(x - .15, x + .15, gy - .15, gy + .15, .45, gz + .1, SL); m.hazard(Frame((x - .15, gy - .15, 0), (1, 0, 0)), 0, .3, .5, 1.4, .012, 1)
m.truss((-6.85, gy, gz), (3.3, gy, gz), .55, .55, 12, ST, .07, .038)
for x in lanes:
    for dx in (-.42, .42):  # a pair of cameras with ring lamps
        m.tube([(x + dx, gy - .3, gz + .05), (x + dx, gy - .42, gz - .28)], .04, D, 4, False)
        ax = V((0, -.8, -.6)); c = V((x + dx, gy - .1, gz - .3))
        m.lathe(c, [(0, 0), (.15, 0), (.15, .5), (.2, .5), (.2, .6), (.12, .6), (.1, .54), (0, .54)], 8, P, ax)
    m.box(x - .2, x + .2, gy - .5, gy - .3, gz - .42, gz - .18, 'Light', '')
# Lorries passing through
m.truck(lanes[1], -4.55, .14, RU, P); m.truck(lanes[2], 1.2, .14, O, T); m.truck(lanes[3], 4.9, .14, T, ST)
# Gatehouse
b = rect(4.05, 6.95, -2.2, 5.4)
m.loft(b, [(.06, .14), (.06, .5), (0, .56)], C)
m.block(b, .56, 6.3, (3, 7, 3, 7), 4, (.7, 1.0), depth=.18, band=.1, pier_mat=C, band_mat=T, edge=.12, omit=lambda i, j, p: j == 0 and i == 1 and p.y < -2, fill=SL)
m.loft(b, [(0, 6.3), (.12, 6.36), (.12, 6.64), (0, 6.7), (0, 6.95), (-.14, 6.95), (-.14, 6.72)], P, SL)
g = Frame((4.05, -2.2, 0), (1, 0, 0)); m.doors(g, 1.45, .85, .3, 1.35, D, 1); m.fbox(g, .6, 2.3, 1.78, 1.9, 0, .8, P)
m.unit(5.5, 3.4, 6.72, 1.5, 1.5, .75); r = rect(4.5, 6.5, -1.7, .7); m.raked(r, 6.72, offset(r, .12), 8.0, (3, 3, 3, 3), 1, D, P, (), .1, .05); m.loft(offset(r, .12), [(0, 8.0), (.18, 8.04), (.18, 8.22), (-.1, 8.3)], T, SL)
for x, y in ((6.6, -6.3), (4.3, -6.3), (-6.7, 6.3)): m.lamp(x, y, .14, 2.3)
for x in (4.4, 5.2, 6.0): m.lathe((x, -5.2, .14), [(.13, 0), (.13, .5), (0, .58)], 8, O)
m.export()
