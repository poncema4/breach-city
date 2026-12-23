"""HR system: a warm brick civic office around a garden courtyard."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('hr-app')
S, T, BR, SL, D, B, C, LF = 'Wall_Stone', 'Wall_Trim', 'Wall_Brick', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Copper', 'Wall_Leaf'
m.loft(rect(-7.9, 7.9, -7.8, 7.7), [(0, 0), (0, .12), (-.06, .16)], S, S)
H0, H1, ROWS = .8, 7.4, 4
W = dict(depth=.18, band=.1, pier_mat=BR, band_mat=BR, sill=T, mullion=T)


def mass(x0, x1, y0, y1, cols, skip=(), omit=None):
    r = rect(x0, x1, y0, y1)
    m.loft(r, [(.1, .16), (.1, .6), (0, .8)], S)
    m.block(r, H0, H1, cols, ROWS, (.64, 1.04), skip=skip, edge=.16, omit=omit, fill=BR, **W)
    m.loft(r, [(0, H1), (.05, H1), (.05, H1 + .16), (.2, H1 + .3), (.2, H1 + .38), (.38, H1 + .46), (.38, H1 + .62)], T, T)


# Two wings and the range between them
for s in (-1, 1):
    x0, x1 = sorted((s * 3.7, s * 7.3))
    inner, outer = (3, 1) if s > 0 else (1, 3)
    hid = lambda i, j, p, s=s: p.y > 2.0 and abs(p.x) < 3.8 or (p.y < -5 and i == 1)
    mass(x0, x1, -5.6, 7.1, tuple({0: 3, inner: 11, outer: 11, 2: 3}[k] for k in range(4)), omit=hid)
    m.hip(x0, x1, -5.6, 7.1, H1 + .62, 2.0, SL, .32)
    # canted bay window, three storeys, on the street end
    cx = s * 5.5
    bay = [(cx - 1.15, -5.6), (cx - .6, -6.35), (cx + .6, -6.35), (cx + 1.15, -5.6)]
    m.loft(bay, [(.08, .16), (.08, .6), (0, .8)], S, skip=(3,))
    m.block(bay, H0, H1 - 1.65, (1, 2, 1, 0), 3, (.5, 1.1), skip=(3,), depth=.1, band=.07, pier_mat=T, band_mat=T, edge=.04)
    m.loft(bay, [(0, H1 - 1.65), (.14, H1 - 1.6), (.14, H1 - 1.42)], T, None, (3,))
    m.rings([(offset(bay, .14), H1 - 1.42), ([(cx - .85, -5.6), (cx - .5, -5.85), (cx + .5, -5.85), (cx + .85, -5.6)], H1 - .95)], C, C)
    for k in range(3):  # dormers on the outer slope and the courtyard slope
        for q in (-1, 1):
            y = -3.2 + k * 3.4
            if q == -s and y > 1: continue
            n = V((q, 0, 0)); f = Frame((cx + q * 1.05, y - q * .45, 0), Z.cross(n))
            m.fbox(f, 0, .9, H1 + .9, H1 + 1.9, -.4, .5, T, 'b')
            m.pane([f.p(.16, H1 + 1.08, .52), f.p(.74, H1 + 1.08, .52), f.p(.74, H1 + 1.8, .52), f.p(.16, H1 + 1.8, .52)])
            m.gable(f, .9, H1 + 1.9, .4, -.6, .5, C, T, .1, .06)
    for y in (-4.0, 5.5):  # chimneys
        m.loft(rect(cx - .32, cx + .32, y - .45, y + .45), [(0, H1 + 1.6), (0, H1 + 3.3), (.09, H1 + 3.36), (.09, H1 + 3.52), (0, H1 + 3.58)], BR, D)
        for q in (-.22, .22): m.lathe((cx, y + q, H1 + 3.58), [(.11, 0), (.09, .3), (0, .3)], 7, S)
front = lambda i, j, p: abs(p.x) < 1.3
r = rect(-3.7, 3.7, 2.2, 7.05)
m.loft(r, [(.1, .16), (.1, .6), (0, .8)], S, None, (1, 3))
m.facade((-3.7, 2.2), (3.7, 2.2), H0, H1, 7, ROWS, (.64, 1.04), edge=.16, omit=front, fill=BR, **W)
m.facade((3.7, 7.1), (-3.7, 7.1), H0, H1, 7, ROWS, (.64, 1.04), edge=.16, **W)
m.loft(r, [(0, H1 - .02), (.04, H1 - .02), (.04, H1 + .14), (.19, H1 + .28), (.19, H1 + .36), (.37, H1 + .44), (.37, H1 + .6)], T, None, (1, 3))
g = Frame((3.9, 2.2, 0), (0, 1, 0))
m.gable(g, 4.9, H1 + .62, 2.0, -7.8, 0, SL, None, .32, .06)
# Frontispiece with a great arched window, gable and cupola
f = Frame((-1.6, 1.55, 0), (1, 0, 0))
m.box(-1.6, 1.6, 1.55, 2.3, .16, H1 + 1.0, S, 'bkt')
for x in (.0, 2.8):
    m.fbox(f, x, x + .4, .8, H1 + .7, 0, .12, T, 'b')
m.arched(f, 1.6, 3.55, 1.7, 2.6, T, D, 3, 3, 10, .14)
m.gable(f, 3.2, H1 + 1.0, 1.3, -3.6, 0, C, S, .22, .12)
m.lathe(f.p(1.6, H1 + 1.42, 0), [(.42, 0), (.42, .08), (.34, .12), (.3, .06)], 16, T, f.n); m.disc(f.p(1.6, H1 + 1.42, .06), .31, 16, 'Light', f.n)
m.doors(f, 1.6, 1.3, .5, 1.75, D, 2)
m.fbox(f, .7, 2.5, 2.42, 2.62, 0, .6, T); m.fbox(f, .75, 2.45, 2.62, 2.9, 0, .5, T)
for u in (.78, 2.42): m.lathe(f.p(u, .5, .42), [(.15, 0), (.15, .1), (.1, .16), (.09, 1.75), (.15, 1.82), (.15, 1.92)], 8, T)
for k in range(3): m.box(-1.5 + k * .15, 1.5 - k * .15, .65 + k * .28, 1.55, .16 + k * .12, .28 + k * .12, S, 'bk')
cy, z = 4.65, H1 + 2.3
m.loft(rect(-.95, .95, cy - .95, cy + .95), [(0, z), (0, z + .75), (.12, z + .8), (.12, z + .95)], T, T)
o = ngon(8, .78, 0, cy)
m.loft(o, [(-.06, z + .95), (-.06, z + 2.3)], D)
for i in range(8):
    a, b = V((*o[i], 0)), V((*o[(i + 1) % 8], 0)); q = Frame(a, b - a); w = (b - a).length
    m.fbox(q, -.06, .09, z + .95, z + 2.3, -.1, .06, T, 'tb')
    m.pane([q.p(.12, z + 1.08, -.03), q.p(w - .1, z + 1.08, -.03), q.p(w - .1, z + 2.15, -.03), q.p(.12, z + 2.15, -.03)])
m.loft(o, [(-.06, z + 2.3), (.2, z + 2.36), (.2, z + 2.52), (.02, z + 2.6), (-.12, z + 3.0), (-.4, z + 3.4), (-.66, z + 3.6)], C, C)
m.lathe((0, cy, z + 3.58), [(.07, 0), (.17, .14), (.05, .3), (.03, 1.25), (0, 1.3)], 7, B)
# Courtyard: screen wall with an arched gate, lawn, trees, fountain
Y = -5.3
for s in (-1, 1):
    x0, x1 = sorted((s * 1.25, s * 3.7))
    m.loft(rect(x0, x1, Y - .14, Y + .14), [(.05, .16), (.05, .4), (0, .44), (0, .9), (.07, .94), (.07, 1.04)], BR, T)
    m.railing([(x0 + .1, Y, 1.04), (x1 - .1, Y, 1.04)], .75, D, .3, .025, mid=False)
    m.loft(rect(s * 1.25 - .24, s * 1.25 + .24, Y - .24, Y + .24), [(.06, .16), (.06, .4), (0, .46), (0, 2.3), (.08, 2.34), (.08, 2.5), (-.1, 2.62)], S, T)
    m.lathe((s * 1.25, Y, 2.62), [(.05, 0), (.17, .08), (.2, .34), (0, .52)], 8, 'Light', smooth=False)
    m.loft(rect(*sorted((s * 1.0, s * 3.3)), -4.4, .6), [(0, .16), (0, .24)], T, LF)
    for y, q in ((-3.6, .62), (-.3, .68)):
        m.tube([(s * 2.4, y, .24), (s * 2.4, y, 1.3)], .08, D, 5, False)
        m.lathe((s * 2.4, y, 1.0), [(q * .5, 0), (q, .5), (q * .95, 1.0), (q * .5, 1.6), (0, 1.8)], 8, LF, smooth=False)
arc = [(1.02 * math.cos(math.radians(t)), 2.45 + .5 * math.sin(math.radians(t))) for t in range(0, 181, 18)]
m.tube([(x, Y, z) for x, z in arc], .05, D, 4, False)
m.lathe((0, -2.0, .16), [(.95, 0), (.95, .32), (.8, .32), (.8, .22)], 16, T); m.disc((0, -2.0, .38), .8, 16, C)
m.lathe((0, -2.0, .3), [(.14, 0), (.1, .5), (.42, .68), (.42, .74), (.06, .72), (.05, 1.05), (0, 1.1)], 12, T)
for x in (-7.3, 7.3, -2.2, 2.2): m.lamp(x, -7.2, .16, 1.7)
m.planter(-7.0, -4.0, -7.35, -6.85, .16, S, 5, .28); m.planter(4.0, 7.0, -7.35, -6.85, .16, S, 5, .28)
m.export()
