"""Print server: a newspaper printing house with paper rolls at the dock and a front page on the roof."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('print')
S, T, BR, SL, D, CR, C, O = 'Wall_Stone', 'Wall_Trim', 'Wall_Brick', 'Wall_Slate', 'Wall_Dark', 'Wall_Cream', 'Wall_Concrete', 'Wall_Rust'
m.loft(rect(-7.9, 7.9, -7.9, 7.7), [(0, 0), (0, .12), (-.06, .16)], C, C)
X, Y0, Y1 = 7.2, -3.4, 7.1
body = [(-X, Y0), (X - 1.8, Y0), (X, Y0 + 1.8), (X, Y1), (-X, Y1)]
L = [(V(body[(i + 1) % 5]) - V(body[i])).length for i in range(5)]
m.loft(body, [(.12, .16), (.12, .7), (0, .8)], C)
# Press hall: tall shop-size windows so the machines can be seen from the street
kw = dict(depth=.3, band=.18, pier_mat=S, band_mat=S, edge=.12)
hall = [round(l / 1.24) for l in L]
for k in range(5):
    n = max(2, hall[k])
    om = (lambda i, j, p: True) if k == 1 else (lambda i, j, p: p.x < -.4) if k == 0 else None
    m.facade(body[k], body[(k + 1) % 5], .8, 3.6, n, 2, (.96, 1.16), omit=om, fill=D, mullion=SL, **kw)
m.loft(body, [(0, 3.6), (.08, 3.64), (.08, 3.8), (.24, 3.92), (.24, 4.06), (0, 4.12)], T)
H = 8.5
up = [max(2, round(l / 1.1)) for l in L]
for k in range(5):
    m.facade(body[k], body[(k + 1) % 5], 4.12, H, up[k], 3, (.66, 1.0), depth=.18, band=.1, pier_mat=BR, band_mat=BR, sill=T, mullion=T, edge=.1)
m.loft(body, [(0, H), (.06, H), (.06, H + .2), (.28, H + .36), (.28, H + .52), (.06, H + .58), (.06, H + 1.0), (-.14, H + 1.0), (-.14, H + .6)], T, SL)
# Corner door under a clock
a, b = V((*body[1], 0)), V((*body[2], 0)); f = Frame(a, b - a); w = L[1]
m.fbox(f, .35, w - .35, .16, 3.5, 0, .3, S, 'b')
m.doors(f, w / 2, 1.1, .3, 1.7, D, 2, .3)
m.fbox(f, w / 2 - .75, w / 2 + .75, 2.2, 2.34, .3, .8, T); m.fbox(f, w / 2 - .5, w / 2 + .5, 2.5, 3.0, .3, .34, 'Light', 'lrb')
m.fbox(f, w / 2 - .7, w / 2 + .7, H + .95, H + 2.3, -.5, .2, T, 'b'); m.fbox(f, w / 2 - .85, w / 2 + .85, H + 2.3, H + 2.5, -.6, .32, T)
m.face([f.p(w / 2 + .7, H + .95, -.5), f.p(w / 2 - .7, H + .95, -.5), f.p(w / 2 - .7, H + 2.3, -.5), f.p(w / 2 + .7, H + 2.3, -.5)], T)
m.lathe(f.p(w / 2, H + 1.62, .2), [(.55, 0), (.55, .08), (.47, .1), (.45, .04)], 18, D, f.n); m.disc(f.p(w / 2, H + 1.62, .24), .45, 18, 'Light', f.n)
m.fbox(f, w / 2 - .02, w / 2 + .02, H + 1.6, H + 1.95, .24, .27, D); m.fbox(f, w / 2, w / 2 + .24, H + 1.6, H + 1.65, .24, .27, D)

# Loading dock along the left of the front: open shutters, canopy, paper rolls
f = Frame((-X, Y0, 0), (1, 0, 0))
m.box(-X, -.7, Y0 - 1.7, Y0 - .001, .16, .85, C, 'bk'); m.box(-X, -.7, Y0 - 1.74, Y0 - 1.69, .7, .865, O, 'bk')
for i, op in enumerate((.75, .15, .6)): m.shutter(f, 1.25 + i * 1.95, 1.45, .86, 2.0, SL, D, False, op)
m.box(-X - .1, -.6, Y0 - 1.9, Y0 - .3, 3.62, 3.78, SL, '')
for i in range(4): m.tube([(-X + .3 + i * 1.95, Y0 - 1.75, 3.78), (-X + .3 + i * 1.95, Y0 - .3, 4.7)], .04, D, 4, False)
for i in range(6): m.box(-X + .55 + i * 1.05, -X + .85 + i * 1.05, Y0 - 1.0, Y0 - .8, 3.54, 3.615, 'Light', 't')


def roll(x, y, z, r=.46, l=1.0, end=False):
    """Reel of newsprint lying on its side."""
    m.lathe((x - l / 2, y, z + r), [(0, 0), (.12, 0), (.12, .02), (r, .02), (r, l - .02), (.12, l - .02), (.12, l), (0, l)], 16, CR, (1, 0, 0))
    for h in (.22, l - .3): m.lathe((x - l / 2 + h, y, z + r), [(r + .012, 0), (r + .012, .07)], 16, O, (1, 0, 0))
    for s in (0, 1): m.disc((x + (l / 2 + .015) * (1 if s else -1), y, z + r), .12, 10, D, (1 if s else -1, 0, 0))


for x in (-6.4, -5.2):
    for y, z in ((-6.75, .16), (-5.83, .16), (-6.29, .95)): roll(x, y, z)
roll(-3.9, -6.75, .16); roll(-3.9, -5.83, .16)
roll(-4.2, Y0 - 1.0, .85); roll(-6.5, Y0 - 1.0, .85)
m.box(-2.4, -1.2, Y0 - 1.4, Y0 - .5, .85, .97, D)  # bundles ready to go
for i in range(2):
    for j in range(2):
        for k in range(3 - i): m.box(-2.3 + i * .56, -1.82 + i * .56, Y0 - 1.34 + j * .4, Y0 - 1.0 + j * .4, .97 + k * .2, 1.14 + k * .2, CR)
m.truck(1.2, -6.0, .16, O, CR)

# Roof sign: the front page on a braced steel frame
fx0, fx1, y, z0, z1 = -5.9, 3.3, -1.4, H + .6, 12.9
q = Frame((fx0, y, 0), (1, 0, 0)); W = fx1 - fx0
m.slab(q, [(0, z0 + .55), (W, z0 + .55), (W, z1), (0, z1)], -.16, 0, D)
m.fbox(q, .14, W - .14, z0 + .69, z1 - .14, 0, .05, CR)
m.text(q, .72, z1 - .96, .68, 'DAILY PACKET', .1, 'Light', 1.24)  # masthead
m.fbox(q, .5, W - .5, z1 - 1.14, z1 - 1.08, .05, .08, D)
m.fbox(q, .5, 3.2, z0 + .85, z1 - 1.25, .05, .08, SL)  # picture
m.slab(q, [(.75, z0 + 1.0), (1.75, z0 + 1.0), (1.3, z0 + 1.75)], .08, .1, CR, False); m.slab(q, [(1.4, z0 + 1.0), (2.95, z0 + 1.0), (2.2, z0 + 2.0)], .08, .11, S, False)
for c in range(3):  # columns of text
    for k in range(6):
        v = z1 - 1.42 - k * .22
        if v < z0 + .8: break
        m.fbox(q, 3.5 + c * 1.85, 3.5 + c * 1.85 + (1.6 if k % 4 != 3 else 1.0), v - .09, v, .05, .075, D if k else O, 'lr')
for i in range(5):  # braces behind
    x = fx0 + .4 + i * (W - .8) / 4
    m.tube([(x, y - .08, z0 - .1), (x, y - .08, z0 + .56)], .09, SL, 4, False)
    m.tube([(x, y + 1.9, z0 - .1), (x, y + .15, z1 - .5)], .07, SL, 4, False)
    m.tube([(x, y + 1.0, z0 + (z1 - .5 - z0) * .5), (x, y + .14, z0 + .7)], .05, SL, 4, False)
    m.box(x - .12, x + .12, y - .85, y - .55, z0 + .3, z0 + .46, D, ''); m.tube([(x, y - .7, z0 + .3), (x, y - .1, z0 + .1)], .035, D, 3, False)
    m.box(x - .1, x + .1, y - .66, y - .56, z0 + .46, z0 + .52, 'Light')
# Roof plant and a skylight over the presses
m.unit(5.2, 4.8, H + .6, 1.7, 1.5, .9, C); m.unit(5.2, 2.4, H + .6, 1.3, 1.3, .7, C)
m.loft(rect(-5.6, 2.8, 2.6, 5.8), [(0, H + .6), (0, H + .95)], T)
g = Frame((2.8, 2.6, 0), (0, 1, 0))
m.gable(g, 3.2, H + .95, .95, -8.4, 0, SL, T, .1, .08)
for s in (-1, 1):
    yc = 4.2
    for i in range(8):
        x0, x1 = -5.4 + i * 1.03, -5.4 + i * 1.03 + .86
        g_ = lambda t, x: (x, yc + s * (1.6 - 1.6 * t), H + 1.07 + .95 * t)
        p = [g_(.12, x0), g_(.12, x1), g_(.86, x1), g_(.86, x0)]
        m.pane(p if s < 0 else p[::-1])
for x, yy in ((-7.3, -7.4), (3.6, -7.3), (7.2, -7.2)): m.lamp(x, yy, .16, 2.0)
m.export()
