"""Cold store controller: a frost-white insulated box ringed by pipes, with a wall of fans keeping it frozen."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('reefer')
C, F, ST, SL, D, O, T, P = 'Wall_Concrete', 'Wall_Frost', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal', 'Wall_Pale'
m.yard()
X0, X1, Y0, Y1, H = -6.7, 4.6, -1.6, 6.4, 8.2
b = rect(X0, X1, Y0, Y1)
m.loft(b, [(.06, .14), (.06, .95), (0, 1.0)], C)
m.loft(b, [(0, 1.0), (0, 1.35), (.05, 1.38), (.05, 1.62), (0, 1.65)], T)
m.loft(b, [(0, 1.65), (0, 6.35)], F)
m.block(b, 6.35, 7.35, (13, 9, 13, 9), 1, (.66, .7), depth=.14, band=.06, pier_mat=F, band_mat=F, edge=.2)
m.loft(b, [(0, 7.35), (0, H - .3), (.14, H - .24), (.14, H), (-.14, H), (-.14, H - .2)], F, ST)
m.loft(b, [(.14, H - .17), (.17, H - .17), (.17, H - .09), (.14, H - .09)], T)
walls = [(Frame((X0, Y0, 0), (1, 0, 0)), X1 - X0), (Frame((X1, Y0, 0), (0, 1, 0)), Y1 - Y0), (Frame((X1, Y1, 0), (-1, 0, 0)), X1 - X0), (Frame((X0, Y1, 0), (0, -1, 0)), Y1 - Y0)]
for f, L in walls:  # insulated panel joints
    n = round(L / .72)
    for i in range(1, n): m.fbox(f, i * L / n - .035, i * L / n + .035, 1.65, 6.3, 0, .05, P, 'tb')
    m.fbox(f, 0, L, 3.92, 4.02, 0, .035, P, 'lr')
f = walls[0][0]
# Fan wall: four big evaporator fans
for i in range(4):
    c = f.p(1.75 + i * 2.05, 5.05, .04)
    m.fbox(f, .78 + i * 2.05, 2.72 + i * 2.05, 4.1, 6.0, 0, .22, ST); m.fan(f.p(1.75 + i * 2.05, 5.05, .22), f.n, .78, F, SL, 20, 6, .26)
    m.fbox(f, 1.6 + i * 2.05, 1.9 + i * 2.05, 6.04, 6.16, 0, .3, 'Light')
# Snowflake emblem
c = V(f.p(10.05, 5.05, 0)); q0 = Frame(c, (1, 0, 0))
m.lathe(c, [(1.0, 0), (1.0, .14), (.9, .18), (.86, .14), (.86, .1)], 6, T, f.n, smooth=False, phase=math.pi / 6); m.disc(c + f.n * .1, .9, 6, T, f.n, phase=math.pi / 6)
for k in range(6):
    a = k * math.pi / 3 + math.pi / 6; d = f.u * math.cos(a) + Z * math.sin(a); g = Frame(c + f.n * (.12 + .003 * k), f.n.cross(d) * -1, d)
    if g.n.dot(f.n) < 0: g = Frame(c + f.n * (.12 + .003 * k), f.n.cross(d), d)
    m.fbox(g, -.045, .045, .06, .74, 0, .04, 'Light', 'b')
    for s in (-1, 1): m.slab(g, [(s * .045, .4), (s * .27, .6), (s * .27, .7), (s * .045, .5)][::s], 0, .035, 'Light', False)
# Loading docks with padded seals
for i in range(3):
    u = 1.75 + i * 2.6
    m.fbox(f, u - 1.05, u + 1.05, .98, 3.5, 0, .3, D); g = Frame(f.p(0, 0, .3), f.u); m.shutter(g, u, 1.35, 1.0, 1.95, F, SL, True, (0, .8, .2)[i])
    m.box(X0 + u - .85, X0 + u + .85, Y0 - .75, Y0 - .32, .14, .92, C, 'k'); m.hazard(Frame((X0 + u - .85, Y0 - .75, 0), (1, 0, 0)), 0, 1.7, .72, .92, .01, 6)
m.truck(X0 + 4.35, -4.35, .14, T, F)
# Controller office on the corner
o = rect(1.9, 4.75, -3.5, Y0 - .02)
m.loft(o, [(.05, .14), (.05, .5), (0, .55)], C, None, (2,))
m.block(o, .55, 3.7, (3, 2, 0, 2), 2, (.72, 1.08), skip=(2,), depth=.15, band=.09, pier_mat=P, band_mat=T, edge=.1, omit=lambda i, j, p: j == 0 and i == 0 and p.y < -3, fill=SL)
m.loft(o, [(0, 3.7), (.14, 3.75), (.14, 3.98), (-.1, 4.04)], P, SL, (2,)); g = Frame((1.9, -3.5, 0), (1, 0, 0)); m.doors(g, .56, .7, .3, 1.35, D, 1); m.fbox(g, .1, 1.1, 1.8, 1.9, 0, .7, SL)
# Roof condensers: three V banks with fans
for i in range(3):
    x = -4.9 + i * 3.55
    for y0 in (-.6, ): m.rings([(rect(x - .55, x + .55, y0, 5.6), H + .35), (rect(x - 1.3, x + 1.3, y0, 5.6), H + 1.75)], SL, None, SL)
    m.loft(rect(x - 1.3, x + 1.3, -.6, 5.6), [(.0, H + 1.75), (.08, H + 1.78), (.08, H + 1.95), (-.05, H + 1.98)], F, ST)
    for s in (-1, 1):
        a, bb = V((x + s * .55, -.6, H + .35)), V((x + s * 1.3, -.6, H + 1.75)); g = Frame(a if s > 0 else V((a.x, 5.6, a.z)), (0, s, 0), bb - a)
        for k in range(9): m.fbox(g, .3 + k * .66, .38 + k * .66, .06, 1.5, 0, .06, ST, 'tb')
    for y in (.45, 2.5, 4.55): m.fan((x, y, H + 1.98), Z, .82, F, SL, 16, 5, .2)
    for y in (-.4, 5.4): m.box(x - .5, x + .5, y - .08, y + .08, H - .2, H + .4, ST)
    m.tube(fillet([(x, 5.5, H + .6), (x, 6.0, H + .6), (x, 6.0, H - .15)], .2, 2), .1, T, 6)
# Plant yard on the right: receivers, compressors, pipe bundle climbing the wall
for k, y in enumerate((1.6, 3.4, 5.2)):
    m.lathe((5.95, y - .8, 1.25), [(0, 0), (.4, .05), (.62, .22), (.62, 1.38), (.4, 1.55), (0, 1.6)], 14, F, (0, 1, 0), curved=False)
    for d in (-.45, .45): m.box(5.45, 6.45, y + d - .1, y + d + .1, .14, .85, SL)
    m.lathe((5.95, y - .15, 1.25), [(.625, 0), (.66, .02), (.66, .28), (.625, .3)], 14, T, (0, 1, 0))
for k in range(4):
    y = 1.0 + k * .42; z = 7.0 + .0 * k
    m.tube(fillet([(5.95 if k % 2 else 5.6, y, 1.7), (5.95 if k % 2 else 5.6, y, 2.5 + k * .35), (X1 + .25, y, 2.5 + k * .35), (X1 + .25, y, H + .45), (3.6, y, H + .45)], .28, 3), .13, (F, T, F, O)[k], 8)
for z in (3.9, 5.4, 6.9): m.box(X1, X1 + .34, .75, 2.55, z - .06, z + .06, SL, '')
for y in (-.9, .1):
    m.box(5.3, 6.7, y - .38, y + .38, .14, .4, SL); m.lathe((5.35, y, .85), [(0, 0), (.34, 0), (.34, .62), (.22, .66), (.22, .76), (.42, .76), (.42, 1.2), (0, 1.2)], 12, T, (1, 0, 0))
m.railing([(5.0, -1.6, .14), (6.95, -1.6, .14), (6.95, 6.6, .14)], .8, O, 1.35, .035)
# Refrigerated boxes waiting on plugs
for x, y, z in ((-5.9, -5.3, .14), (-5.9, -5.3, 1.43), (.6, -5.5, .14)):
    if x > 0: continue
    m.container(x, y, z, F, 'y', 2.8, 1.2, 1.25); m.fan((x, y - 1.46, z + .78), (0, -1, 0), .32, ST, SL, 12, 4, .08); m.box(x - .4, x + .4, y - 1.5, y - 1.46, z + .12, z + .32, T, 'kb')
for x in (-6.7, 1.2, 6.6): m.lamp(x, -6.4 if x > -6 else -3.2, .14, 2.3)
for x in (2.4, 3.4, 4.4): m.lathe((x, -5.0, .14), [(.13, 0), (.13, .5), (0, .58)], 8, O)
m.export()
