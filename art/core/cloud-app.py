"""Customer portal: a glazed public pavilion under a curved roof, with a round brass gateway."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('cloud-app')
CR, P, ST, SL, D, B = 'Wall_Cream', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass'
m.loft(chamfered(-4.9, 4.9, -4.9, 4.8, (.9,) * 4), [(0, 0), (0, .12), (-.06, .16)], ST, ST)
m.loft(rect(-4.5, 4.5, -3.0, 4.4), [(0, .16), (0, .36), (-.05, .4)], CR, CR)
for k in range(2):
    m.box(-1.9 - .2 * (1 - k), 1.9 + .2 * (1 - k), -3.9 + k * .4, -2.98, .16 + k * .12, .28 + k * .12, CR)

# Glass walls between slender fins
WX, Y0, Y1, H = 4.2, -2.5, 4.1, 4.0
kw = dict(depth=.2, band=.07, pier_mat=P, band_mat=SL)
gate = lambda i, j, p: abs(p.x) < 1.2 and j < 2
m.facade((-WX, Y0), (WX, Y0), .4, H, 9, 3, (.76, 1.02), omit=gate, **kw)
m.facade((WX, Y0), (WX, Y1), .4, H, 7, 3, (.76, 1.02), **kw)
m.facade((WX, Y1), (-WX, Y1), .4, H, 9, 3, (.76, 1.02), **kw)
m.facade((-WX, Y1), (-WX, Y0), .4, H, 7, 3, (.76, 1.02), **kw)

# Roof: a shallow shell that sails out over the entrance
rise, z = 2.0, H + .12
m.loft(rect(-WX, WX, Y0, Y1), [(0, H), (.12, H + .02), (.12, z), (0, z)], CR)
over = m.vault(-4.75, 4.75, -4.35, 4.6, z + .02, rise + .1, CR, 14)
R = lambda o: [(x * (1 - o / 4.75), h - o) for x, h in over]
under = R(.2)
for (a, b), (c, d) in zip(zip(over, over[1:]), zip(under, under[1:])):
    m.face([(c[0], -4.35, c[1]), (d[0], -4.35, d[1]), (d[0], 4.6, d[1]), (c[0], 4.6, c[1])][::-1], P)
    m.face([(a[0], -4.35, a[1]), (c[0], -4.35, c[1]), (d[0], -4.35, d[1]), (b[0], -4.35, b[1])][::-1], B)
    m.face([(a[0], 4.6, a[1]), (b[0], 4.6, b[1]), (d[0], 4.6, d[1]), (c[0], 4.6, c[1])][::-1], B)
for s in (0, -1):
    a, c = over[s], under[s]
    q = [(a[0], -4.35, a[1]), (a[0], 4.6, a[1]), (c[0], 4.6, c[1]), (c[0], -4.35, c[1])]
    m.face(q if s else q[::-1], B)
for x, h in over[1:-1:2]:  # standing seams
    m.tube([(x, -4.33, h + .02), (x, 4.58, h + .02)], .05, P, 3, False)


def shell(x):
    r = (4.75 ** 2 + (rise + .1) ** 2) / (2 * (rise + .1))
    return z + .02 + rise + .1 - r + math.sqrt(r * r - x * x) - .2


# Lunettes: glass follows the curve at both ends
for y, u in ((Y0, V((1, 0, 0))), (Y1, V((-1, 0, 0)))):
    f = Frame((0, y, 0), u)
    pts = [(-WX + .02, z)] + [(-WX + .02 + i * (2 * WX - .04) / 12, 0) for i in range(13)] + [(WX - .02, z)]
    top = [(x, shell(x)) for x, _ in pts[1:-1]]
    for (x0, h0), (x1, h1) in zip(top, top[1:]):
        m.face([f.p(x0, z, -.12), f.p(x1, z, -.12), f.p(x1, h1, -.12), f.p(x0, h0, -.12)], D)
    for i in range(9):
        c = (i - 4) * .9
        for lo, hi in ((z + .08, z + .92), (z + 1.0, 99)):
            hi = min(hi, shell(max(abs(c - .38), abs(c + .38))) - .12)
            if hi - lo > .3:
                m.pane([f.p(c - .38, lo, -.09), f.p(c + .38, lo, -.09), f.p(c + .38, hi, -.09), f.p(c - .38, hi, -.09)])
        if i < 8:
            e = c + .45
            m.fbox(f, e - .06, e + .06, z, shell(abs(e)) + .02, -.12, 0, P, 'tb')
# Skylight ridge
m.box(-.62, .62, -1.4, 3.4, z + rise - .1, z + rise + .32, P, 'bt')
for s in (-1, 1):
    q = [(s * .7, -1.5, z + rise + .3), (s * .7, 3.5, z + rise + .3), (0, 3.5, z + rise + .75), (0, -1.5, z + rise + .75)]
    m.face(q if s > 0 else q[::-1], SL)
    for k in range(6):
        a, b = -1.38 + k * .82, -.66 + k * .82
        g = lambda t, y: (s * .7 * (1 - t), y, z + rise + .33 + .45 * t)
        q = [g(.12, a), g(.12, b), g(.9, b), g(.9, a)]
        m.pane(q if s > 0 else q[::-1])
m.face([(-.7, -1.5, z + rise + .3), (.7, -1.5, z + rise + .3), (0, -1.5, z + rise + .75)], P)
m.face([(.7, 3.5, z + rise + .3), (-.7, 3.5, z + rise + .3), (0, 3.5, z + rise + .75)], P)

# Round gateway
f = Frame((0, Y0, 0), (1, 0, 0))
m.box(-1.5, 1.5, -3.0, Y0 - .02, .4, 3.0, CR, 'bk')
c = V((0, -3.0, 1.72))
m.lathe(c, [(1.36, 0), (1.36, .2), (1.24, .32), (1.08, .32), (1.02, .2), (1.02, .02)], 32, B, (0, -1, 0))
m.disc(c + V((0, -.02, 0)), 1.03, 32, D, (0, -1, 0))
g = Frame((0, -3.0, 0), (1, 0, 0))
arc = [(math.cos(math.radians(a)) * .94, 1.72 + math.sin(math.radians(a)) * .94) for a in range(-40, 81, 20)]
for s in (-1, 1):
    q = [(s * .05, .98)] + [(s * x, h) for x, h in [(.72, 1.12)] + arc[1:]] + [(s * .05, 2.65)]
    m.face([g.p(u, v, .05) for u, v in (q if s > 0 else q[::-1])], 'Light')
for i in range(8):
    t = math.pi * 2 * (i + .5) / 8
    m.lathe(c + V((math.cos(t) * 1.16, -.32, math.sin(t) * 1.16)), [(.05, 0), (.05, .05), (0, .05)], 6, 'Light', (0, -1, 0), smooth=False)
# Branching columns under the sail
for x in (-3.5, 3.5):
    m.lathe((x, -3.75, .16), [(.16, 0), (.16, .12), (.09, .2), (.09, 2.3)], 8, B)
    for dx in (-.75, .75):
        m.tube([(x, -3.75, 2.4), (x + dx, -3.9, shell(abs(x + dx)) + .02)], .06, B, 5, False)
        m.tube([(x, -3.75, 2.4), (x + dx, -2.9, shell(abs(x + dx)) + .02)], .06, B, 5, False)
m.planter(-4.4, -2.5, -4.5, -3.95, .16, CR); m.planter(2.5, 4.4, -4.5, -3.95, .16, CR)
for x in (-2.15, 2.15): m.lamp(x, -4.5, .16, 1.3)
m.export()
