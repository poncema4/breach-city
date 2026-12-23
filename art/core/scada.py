"""Control room: a ship's bridge on a concrete tower that watches and commands every machine in the port."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('scada')
C, P, ST, SL, D, O, T, RU = 'Wall_Concrete', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal', 'Wall_Rust'
m.yard()
# Machine-hall base: two bands of windows, heavy cornice
b = chamfered(-6.3, 6.3, -3.2, 6.3, (1.2, 1.2, 0, 0))
m.loft(b, [(.1, .14), (.1, .6), (0, .7)], SL)
n = len(b); L = [(V(b[(i + 1) % n]) - V(b[i])).length for i in range(n)]
front = lambda i, j, p: p.y < -2.9 and abs(p.x) < 4.0
m.block(b, .7, 4.3, [max(1, round(l / 1.08)) for l in L], 3, (.76, .82), depth=.2, band=.13, pier_mat=C, band_mat=P, edge=.08, omit=front, fill=SL)
m.loft(b, [(0, 4.3), (.2, 4.36), (.2, 4.62), (.06, 4.7), (.06, 4.95), (-.14, 4.95), (-.14, 4.72)], P, SL)
# Mimic panel: the plant drawn in pipes and lamps
f = Frame((-3.7, -3.2, 0), (1, 0, 0))
m.fbox(f, 0, 7.4, 1.95, 4.2, 0, .22, D); m.fbox(f, -.1, 7.5, 4.2, 4.34, 0, .34, ST); m.fbox(f, -.1, 7.5, 1.82, 1.95, 0, .3, ST)
def run(pts, mt):
    m.tube([f.p(u, v, .3) for u, v in pts], .05, mt, 5, False)
run([(.4, 2.4), (1.5, 2.4), (1.5, 3.7), (3.0, 3.7), (3.0, 2.9), (4.4, 2.9), (4.4, 3.7), (6.9, 3.7)], T)
run([(.4, 3.5), (.95, 3.5), (.95, 2.85), (2.25, 2.85), (2.25, 2.35), (5.6, 2.35), (5.6, 3.15), (6.9, 3.15)], O)
for u, v, r in ((1.5, 3.1, .22), (3.0, 3.3, .2), (4.4, 3.3, .22), (5.6, 2.75, .2)):
    m.lathe(f.p(u, v, .22), [(r, 0), (r, .16), (r - .06, .2)], 12, P, f.n); m.disc(f.p(u, v, .41), r - .05, 12, 'Light', f.n)
for u, v in ((.4, 2.4), (.4, 3.5), (2.25, 2.6), (6.9, 3.7), (6.9, 3.15), (3.7, 2.35)): m.fbox(f, u - .13, u + .13, v - .13, v + .13, .22, .4, 'Light' if u < 6 else RU, '')
m.doors(f, 3.7, 1.5, .5, 1.05, D, 2, .06); m.fbox(f, 2.6, 4.8, 1.66, 1.8, 0, .9, P); m.box(-1.2, 1.2, -3.9, -3.32, .14, .32, C, 'bk')
# Twin concrete blades with a glass stair between them
for s in (-1, 1):
    x0, x1 = sorted((s * 1.25, s * 2.35))
    m.rings([(rect(x0 - .3 * (s < 0), x1 + .3 * (s > 0), -1.75, 2.35), 4.7), (rect(x0, x1, -1.45, 2.05), 7.5), (rect(x0, x1, -1.45, 2.05), 14.4)], C)
    q = Frame((s * 2.35, .3 - s * 1.75, 0), (0, s, 0))
    for z in (8.4, 10.4, 12.4): m.fbox(q, .1, 3.4, z - .07, z + .07, 0, .06, SL)
    for u in (.9, 2.6): m.fbox(q, u - .1, u + .1, 7.6, 14.3, 0, .1, C, 'tb')
r = rect(-1.25, 1.25, -1.1, 1.7)
m.facade((-1.25, -1.1), (1.25, -1.1), 4.72, 14.2, 3, 8, (.68, .98), depth=.1, band=.06, pier_mat=P, band_mat=T)
m.facade((1.25, 1.7), (-1.25, 1.7), 4.72, 14.2, 3, 8, (.68, .98), depth=.1, band=.06, pier_mat=P, band_mat=T)
# Bridge: bellied underside, raked glass all round, wing decks either side
def hull(x, y0, y1, c): return chamfered(-x, x, y0, y1, (c, c, c * .6, c * .6))
under = [(hull(2.5, -1.7, 2.2, .3), 13.6), (hull(3.9, -2.6, 2.7, .8), 14.5), (hull(4.5, -3.0, 3.0, 1.2), 14.9), (hull(4.5, -3.0, 3.0, 1.2), 15.35)]
m.rings(under, P, None, P)
m.loft(hull(4.5, -3.0, 3.0, 1.2), [(0, 15.0), (.05, 15.0), (.05, 15.14), (0, 15.14)], T)
g0, g1 = hull(4.45, -2.95, 2.95, 1.2), hull(4.95, -3.75, 3.25, 1.45)
L = [(V(g0[(i + 1) % 8]) - V(g0[i])).length for i in range(8)]
m.raked(g0, 15.35, g1, 17.3, [max(1, round(l / .92)) for l in L], 1, D, P, (), .12, .085, .035)
m.loft(g1, [(-.1, 17.26), (.5, 17.34), (.56, 17.5), (.5, 17.72), (.1, 17.86), (-.1, 17.86)], P, SL)
m.loft(g1, [(.52, 17.56), (.57, 17.56), (.57, 17.64), (.52, 17.64)], 'Light', None, (3, 4, 5))
for s in (-1, 1):  # wing decks with lamps and struts
    x0, x1 = sorted((s * 4.3, s * 6.7))
    m.box(x0, x1, -2.3, .9, 14.95, 15.2, SL, ''); q = [(s * 4.5, -2.25, 15.2), (s * 6.65, -2.25, 15.2), (s * 6.65, .85, 15.2), (s * 4.5, .85, 15.2)]
    m.railing(q, .85, O, .75, .04)
    for y in (-1.9, .5): m.tube([(s * 6.2, y, 14.95), (s * 2.7, y * .7, 12.8)], .11, ST, 5, False)
    m.lathe((s * 6.3, -2.0, 15.2), [(.12, 0), (.12, .8), (.2, .86)], 8, D); m.lathe((s * 6.3, -2.05, 16.2), [(.05, -.2), (.28, -.16), (.3, .14)], 10, SL, (0, -1, -.15)); m.disc((s * 6.3, -2.2, 16.18), .27, 10, 'Light', (0, -1, -.15))
# Signal mast with radar bars
m.railing([(x, y, 17.86) for x, y in hull(3.9, -2.4, 2.4, 1.0)], .5, O, 1.6, .03, closed=True, mid=False)
m.loft(rect(-1.1, 1.1, -.7, 1.3), [(0, 17.86), (0, 18.7), (.1, 18.74), (.1, 18.9)], P, SL)
for s in (-1, 1): m.tube([(s * .8, .3, 18.9), (s * .12, .3, 22.6)], .09, ST, 5)
m.tube([(0, 1.1, 18.9), (0, .4, 21.6)], .07, ST, 5)
for z, w in ((19.9, 1.9), (21.1, 1.4), (22.2, .9)): m.box(-w, w, .22, .38, z, z + .1, ST, '')
for z, w, a in ((20.05, 1.35, .35), (21.25, .95, -.5)):
    m.lathe((0, -.0, z), [(.16, 0), (.16, .24)], 8, D); q = Frame((0, 0, z + .24), (math.cos(a), math.sin(a), 0)); m.fbox(q, -w, w, 0, .22, -.11, .11, P); m.face([q.p(w, 0, -.11), q.p(-w, 0, -.11), q.p(-w, .22, -.11), q.p(w, .22, -.11)], P)
for x, z in ((-1.75, 20.0), (1.75, 20.0), (-1.3, 21.2), (1.3, 21.2)): m.lathe((x, .3, z), [(.1, 0), (.1, .22), (0, .3)], 6, 'Light', smooth=False)
m.lathe((0, .3, 22.5), [(.12, 0), (.05, .1), (.04, 1.0)], 6, ST); m.lathe((0, .3, 23.45), [(.04, 0), (.16, .08), (.16, .28), (0, .38)], 8, 'Light', smooth=False)
# Cable trays leaving for the yard, transformers, lamps
for s in (-1, 1):
    x = s * 5.4
    m.tube(fillet([(x, -3.1, 3.0), (x, -4.7, 3.0), (x, -4.7, .1)], .4, 3), .14, T if s < 0 else O, 8)
    m.tube(fillet([(x + s * .45, -3.0, 2.6), (x + s * .45, -5.1, 2.6), (x + s * .45, -5.1, .1)], .4, 3), .14, O if s < 0 else T, 8)
    m.box(s * 3.3 - .7, s * 3.3 + .7, -5.7, -4.7, .14, 1.35, ST); q = Frame((s * 3.3 - .7, -5.7, 0), (1, 0, 0))
    for i in range(5): m.fbox(q, .12 + i * .25, .24 + i * .25, .3, 1.2, 0, .1, SL)
    for i in range(3): m.lathe((s * 3.3 - .4 + i * .4, -5.2, 1.35), [(.1, 0), (.06, .06), (.1, .12), (.06, .18), (.1, .24), (.04, .34)], 7, C)
for x in (-6.6, 0, 6.6): m.lamp(x, -6.4, .14, 2.3)
m.unit(-4.6, 3.6, 4.72, 1.6, 1.4, .8); m.unit(4.6, 3.6, 4.72, 1.6, 1.4, .8); m.unit(4.6, 1.2, 4.72, 1.2, 1.2, .6)
m.export()
