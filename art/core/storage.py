"""Cloud storage: an automated high-bay archive, drawers behind glass with a lift between them."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('storage')
CR, P, ST, SL, D, B, T, O = 'Wall_Cream', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Teal', 'Wall_Ochre'
m.loft(rect(-4.9, 4.9, -4.9, 4.7), [(0, 0), (0, .12), (-.06, .16)], ST, ST)
X, Y0, Y1, Z0, Z1 = 4.3, -3.1, 4.1, .9, 10.5
body = rect(-X, X, Y0, Y1)
m.loft(body, [(.1, .16), (.1, .75), (0, .9)], SL)


def rack(p0, p1, cols, rows, pattern, w=.76, h=.9):
    """Rack wall: deep bays holding lit glass or a drawer with a brass pull."""
    f = m.facade(p0, p1, Z0, Z1, cols, rows, (w, h), depth=.34, band=.26, edge=.26, pier_mat=P, band_mat=ST, omit=lambda i, j, p: pattern(i, j) is not None, fill=None)
    L = (V(p1) - V(p0)).length
    cw, ch = (L - .52) / cols, (Z1 - Z0) / rows
    for i in range(cols):
        for j in range(rows):
            k = pattern(i, j)
            if not k: continue
            u, v = .26 + (i + .5) * cw, Z0 + (j + .5) * ch
            m.face([f.p(u - w / 2, v - h / 2, 0), f.p(u + w / 2, v - h / 2, 0), f.p(u + w / 2, v + h / 2, 0), f.p(u - w / 2, v + h / 2, 0)], D)
            m.fbox(f, u - w / 2 + .06, u + w / 2 - .06, v - h / 2 + .05, v + h / 2 - .14, 0, .2, k, 'b')
            m.fbox(f, u - .16, u + .16, v - .02, v + .06, .2, .26, B)
    return f


pal = [CR, None, T, None, CR, None, None, O, None, CR, None]
pat = lambda s: (lambda i, j: pal[(i * 3 + j * 4 + s + (i * j) % 3) % 11])
# Front: two racks either side of the lift shaft
rack((-X, Y0), (-1.05, Y0), 3, 8, pat(0))
rack((1.05, Y0), (X, Y0), 3, 8, pat(5))
rack((X, Y0), (X, Y1), 6, 8, pat(2))
rack((X, Y1), (-X, Y1), 8, 8, pat(7))
rack((-X, Y1), (-X, Y0), 6, 8, pat(4))
# Lift shaft: recessed, with guide rails, a carriage holding a crate, and a headframe
m.face([(-1.05, Y0 + .7, Z0), (1.05, Y0 + .7, Z0), (1.05, Y0 + .7, Z1 + .5), (-1.05, Y0 + .7, Z1 + .5)], D)
m.face([(-1.05, Y0, Z0), (-1.05, Y0 + .7, Z0), (-1.05, Y0 + .7, Z1), (-1.05, Y0, Z1)], SL)
m.face([(1.05, Y0 + .7, Z0), (1.05, Y0, Z0), (1.05, Y0, Z1), (1.05, Y0 + .7, Z1)], SL)
for x in (-.85, .85):
    m.box(x - .09, x + .09, Y0 + .12, Y0 + .3, Z0, Z1 + 1.2, B)
for k in range(8):  # landing lights up the shaft
    v = Z0 + .45 + k * 1.2
    for x in (-.98, .98):
        m.box(x - .05, x + .05, Y0 + .5, Y0 + .66, v, v + .5, 'Light', 'kb')
zc = 5.6
m.box(-1.0, 1.0, Y0 - .5, Y0 + .4, zc, zc + .16, B, '')
m.box(-.72, .72, Y0 - .42, Y0 + .3, zc + .16, zc + 1.08, O)
f = Frame((0, Y0 - .42, 0), (1, 0, 0))
for x in (-.5, 0, .5): m.fbox(f, x - .05, x + .05, zc + .2, zc + 1.04, 0, .04, CR, 'tb')
for x in (-.95, .95):
    m.box(x - .07, x + .07, Y0 - .1, Y0 + .4, zc + .16, zc + 1.5, B)
m.box(-1.02, 1.02, Y0 - .1, Y0 + .36, zc + 1.5, zc + 1.66, B, '')
m.box(-.25, .25, Y0 - .16, Y0 - .02, zc + 1.52, zc + 1.63, 'Light')
for x in (-.3, .3): m.tube([(x, Y0 + .1, zc + 1.66), (x, Y0 + .1, Z1 + 1.1)], .035, SL, 3, False)
# Roof edge, headframe with sheaves, plant
m.loft(body, [(0, Z1), (.16, Z1 + .06), (.16, Z1 + .34), (.06, Z1 + .4), (.06, Z1 + .62), (-.14, Z1 + .62), (-.14, Z1 + .4)], CR, SL)
m.loft(rect(-1.5, 1.5, Y0 + .32, Y0 + 2.6), [(0, Z1 + .4), (0, Z1 + 2.1), (.12, Z1 + 2.14), (.12, Z1 + 2.34), (-.1, Z1 + 2.4)], P, SL)
h = Frame((-1.5, Y0 + .32, 0), (1, 0, 0))
for i in range(3):
    m.pane([h.p(.2 + i * .92, Z1 + 1.15, .03), h.p(.92 + i * .92, Z1 + 1.15, .03), h.p(.92 + i * .92, Z1 + 1.9, .03), h.p(.2 + i * .92, Z1 + 1.9, .03)])
for x in (-.55, .55):
    m.lathe((x - .09, Y0 + .12, Z1 + 1.15), [(0, 0), (.4, 0), (.42, .05), (.36, .09), (.42, .13), (.4, .18), (0, .18)], 14, B, (1, 0, 0))
    m.box(x - .2, x + .2, Y0 + .1, Y0 + .4, Z1 + 1.1, Z1 + 1.22, SL, '')
m.unit(-2.9, 1.6, Z1 + .4, 1.5, 1.9, .8); m.unit(2.9, 1.6, Z1 + .4, 1.5, 1.9, .8); m.unit(0, 2.6, Z1 + .4, 1.6, 1.2, .6)
# Intake: conveyor and a lit counter under a canopy
m.box(-1.3, 1.3, Y0 - .18, Y0 + .1, .16, .96, SL)
g = Frame((0, Y0 - .1, 0), (1, 0, 0))
m.doors(g, -2.6, 1.3, .16, 1.0 - .24, D, 2, 0)
m.doors(g, 2.6, 1.3, .16, 1.0 - .24, D, 2, 0)
m.box(-3.6, 3.6, Y0 - 1.0, Y0 - .3, 1.12, 1.24, CR, 'k')
for x in (-3.4, -1.6, 1.6, 3.4): m.tube([(x, Y0 - .85, .16), (x, Y0 - .85, 1.12)], .05, B, 5, False)
m.box(-.6, .6, -4.7, Y0 - .18, .5, .62, D)
for k in range(7): m.tube([(-.55, -4.6 + k * .22, .65), (.55, -4.6 + k * .22, .65)], .06, ST, 5, False)
for x in (-.55, .55):
    for y in (-4.6, -3.7): m.box(x - .05, x + .05, y - .05, y + .05, .16, .5, SL)
m.box(-.42, .42, -4.45, -3.75, .72, 1.3, T); m.box(-.44, .44, -4.14, -4.06, .72, 1.32, CR)
for x in (-4.3, 4.3): m.lamp(x, -4.4, .16, 1.5)
m.export()
