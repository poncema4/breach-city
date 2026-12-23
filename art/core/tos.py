"""Terminal system: a glazed planning hall on legs over the stacks, with the yard plan lit on its roof."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('tos')
C, P, ST, SL, D, O, T, RU = 'Wall_Concrete', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal', 'Wall_Rust'
m.yard()
# Stacks under the hall
cols = [RU, T, O, SL, P]
for r, (y, hs) in enumerate(((-1.75, (2, 3, 1)), (-.4, (3, 4, 2)), (.95, (4, 3, 4)))):
    for i, x in enumerate((-4.75, -1.7, 1.35)):
        for k in range(hs[i]): m.container(x, y, .14 + k * 1.27, cols[(i * 2 + r + k * 3) % 5], 'x', 2.9, 1.2, 1.24)
# Raking legs in pairs, tied by the deck beams
Z0 = 6.0
for x in (-5.6, -1.9, 1.8, 5.5):
    for y, yt in ((-3.6, -2.5), (3.5, 2.5)):
        m.loft(rect(x - .42, x + .42, y - .42, y + .42), [(0, .14), (0, .5), (-.12, .6)], C, C)
        for s in (-1, 1): m.tube([(x + s * .12, y, .55), (x + s * 1.15, yt, Z0)], .17, ST, 6)
    m.box(x - 1.3, x + 1.3, -2.9, 2.9, Z0 - .28, Z0, SL, 't')
# Hall: outward-leaning glass between two crisp slabs
X, Y0, Y1 = 6.62, -2.9, 2.9
base, top = rect(-X, X, Y0, Y1), rect(-X - .12, X + .12, Y0 - .85, Y1 + .12)
m.loft(base, [(-.5, Z0), (.12, Z0), (.12, Z0 + .5), (0, Z0 + .56)], P)
m.face([(-X + .5, Y1 - .5, Z0), (X - .5, Y1 - .5, Z0), (X - .5, Y0 + .5, Z0), (-X + .5, Y0 + .5, Z0)], P)
for x in (-3.75, -.05, 3.65):  # soffit lights over the stacks
    m.box(x - .12, x + .12, -2.4, 2.4, Z0 - .07, Z0 - .001, 'Light', 't')
m.raked(base, Z0 + .56, top, 9.9, (15, 6, 15, 6), 2, D, P, (), .13, .09, .035)
m.loft(top, [(-.1, 9.86), (.3, 9.92), (.3, 10.24), (.2, 10.3), (-.2, 10.3), (-.2, 10.16)], P, SL)
m.loft(top, [(.3, 10.02), (.34, 10.02), (.34, 10.12), (.3, 10.12)], 'Light', None, (1, 2, 3))
# The yard plan: a lit slot board with a ship waiting beside it
fx, y, z0, z1 = -6.0, -2.2, 10.9, 14.2
f = Frame((fx, y, 0), (1, 0, 0)); W = 9.4
m.slab(f, [(0, z0), (W, z0), (W, z1), (0, z1)], -.24, 0, D)
m.fbox(f, -.1, W + .1, z0 - .14, z0, -.3, .1, ST); m.fbox(f, -.1, W + .1, z1, z1 + .14, -.3, .1, ST)
plan = ['LR.OTL.', 'ROTL.RT', 'TLOROLT', 'OTRLTRO', 'RLTOLTR']
for j, row in enumerate(plan):
    for i, ch in enumerate(row):
        u, v = .28 + i * .78, z1 - .72 - j * .57
        m.fbox(f, u, u + .66, v, v + .44, 0, .07, {'L': 'Light', 'R': RU, 'O': O, 'T': T, '.': SL}[ch], 'b' if ch != '.' else 'lrtb')
u0 = 6.05
m.slab(f, [(u0, z0 + 1.0), (u0 + .45, z0 + .35), (u0 + 2.75, z0 + .35), (u0 + 3.1, z0 + 1.0)], 0, .07, 'Light', False)
for i in range(4):
    for j in range((2, 3, 2, 1)[i]): m.fbox(f, u0 + .5 + i * .5, u0 + .92 + i * .5, z0 + 1.12 + j * .4, z0 + 1.45 + j * .4, 0, .07, (RU, O, T)[(i + j) % 3])
m.fbox(f, u0 + 2.52, u0 + 2.85, z0 + 1.12, z0 + 2.3, 0, .07, P)
for k in range(3): m.fbox(f, u0 + .1 + k * .95, u0 + .85 + k * .95, z1 - .5, z1 - .36, 0, .05, 'Light' if k < 2 else SL)
for x in (.7, 3.4, 6.1, 8.7):
    m.tube([f.p(x, 10.16, -.12), f.p(x, z0 - .1, -.12)], .08, ST, 4, False); m.tube([f.p(x, 10.16, -2.0), f.p(x, z1 - .5, -.24)], .07, ST, 4, False)
# Stair and lift tower behind
r = rect(3.9, 6.6, 3.3, 6.2)
m.loft(r, [(.08, .14), (.08, .5), (0, .56)], C)
m.block(r, .56, 12.6, (2, 2, 2, 2), 9, (.62, .92), depth=.14, band=.07, pier_mat=SL, band_mat=SL, edge=.3)
m.loft(r, [(0, 12.6), (.14, 12.66), (.14, 12.9), (-.14, 12.9), (-.14, 12.74)], P, SL)
m.box(4.1, 6.4, 2.95, 3.35, Z0 + .02, 9.9, SL, 'kf')
m.lathe((5.9, 5.4, 12.74), [(.16, 0), (.14, .3), (.05, .36), (.04, 2.6)], 6, P); m.lathe((5.9, 5.4, 15.3), [(.04, 0), (.13, .06), (.13, .22), (0, .3)], 7, 'Light', smooth=False)
m.lathe((4.7, 4.4, 13.5), [(0, 0), (.35, .05), (.62, .24), (.66, .24), (.36, .0), (0, -.06)][:3], 12, P, (.4, -.7, .55)); m.lathe((4.7, 4.4, 13.5), [(.62, .22), (.36, -.03), (0, -.08)][::1][::-1], 12, ST, (.4, -.7, .55)); m.tube([(4.7, 4.4, 12.74), (4.7, 4.45, 13.45)], .09, ST, 5)
# Lobby under the hall
b = rect(3.55, 6.6, -2.1, 2.3)
m.loft(b, [(.06, .14), (.06, .42), (0, .48)], D)
m.block(b, .48, Z0 - .28, (3, 4, 3, 4), 4, (.76, 1.06), depth=.14, band=.07, pier_mat=P, band_mat=T, edge=.08, omit=lambda i, j, p: j == 0 and i == 1 and p.y < 0, fill=D)
g = Frame((3.55, -2.1, 0), (1, 0, 0))
m.doors(g, 1.52, .8, .2, 1.4, D, 2); m.fbox(g, .7, 2.35, 1.78, 1.9, 0, .8, P)
# Lorry, lane marks, lamps, a planner's bicycle of a kiosk
m.truck(-1.0, -5.15, .14, T, O)
for i in range(5): m.box(-6.4 + i * 1.5, -5.6 + i * 1.5, -4.05, -3.95, .14, .152, P, 'blrfk') if abs(-6 + i * 1.5 + 5.6) > .9 else None
for x in (-6.6, 2.4, 6.6): m.lamp(x, -6.4, .14, 2.3)
for x in (2.9, 3.9, 4.9, 5.8): m.lathe((x, -5.7, .14), [(.13, 0), (.13, .5), (.09, .56), (0, .58)], 8, O)
m.unit(-4.6, 1.4, 10.16, 1.5, 1.2, .7); m.unit(-1.8, 1.4, 10.16, 1.5, 1.2, .7); m.unit(1.2, 1.5, 10.16, 1.2, 1.0, .55)
m.export()
