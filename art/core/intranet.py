"""Intranet: a streamlined broadcast house with a public hall and a radio mast."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('intranet')
CR, S, ST, SL, D, B, T, BR = 'Wall_Cream', 'Wall_Stone', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Teal', 'Wall_Brick'
m.loft(rounded(-7.9, 7.9, -7.9, 7.7, (2, 2, .0, .0)), [(0, 0), (0, .12), (-.06, .16)], S, S)
# Low streamlined body: banded brick with rounded street corners
body = rounded(-7.4, 7.4, -4.4, 1.8, (2.6, 2.6, 0, 0), 5)
n = len(body)
lens = [(V(body[(i + 1) % n]) - V(body[i])).length for i in range(n)]
cols = [1 if l < 1.2 else round(l / 1.02) for l in lens]
m.loft(body, [(.08, .16), (.08, .5), (0, .56)], SL)
hid = lambda i, j, p: abs(p.x) < 2.5 and p.y < 0
for j in range(3):
    z = .56 + j * 1.6
    m.loft(body, [(-.1, z), (.1, z + .03), (.1, z + .14), (0, z + .17), (0, z + .46), (.06, z + .5), (-.16, z + .54)], BR)
    for i in range(n):
        if body[i][1] > 1.7 and body[(i + 1) % n][1] > 1.7: continue
        inner = offset(body, -.14)
        m.facade(inner[i], inner[(i + 1) % n], z + .54, z + 1.6, cols[i], 1, (.8, .98), depth=.08, band=.03, pier_mat=CR, band_mat=CR, omit=hid)
Z1 = .56 + 4.8
m.loft(body, [(-.14, Z1), (.22, Z1 + .05), (.22, Z1 + .26), (.08, Z1 + .32), (.08, Z1 + .75), (-.1, Z1 + .75), (-.1, Z1 + .4)], CR, SL)
m.railing([(*p, Z1 + .75) for p in body[2:-2] if p[1] < 1], .35, ST, 1.4, .03, mid=False)
# Public hall behind: big drum with buttresses, clerestory and a stepped dome
c = V((0, 2.6, 0)); R = 4.9
m.lathe(c, [(R + .1, .16), (R + .1, .6), (R, .66), (R, 5.4)], 32, BR)
m.lathe(c, [(R, 5.4), (R + .14, 5.45), (R + .14, 5.65), (R - .12, 5.7)], 32, CR)
m.lathe(c, [(R - .12, 5.7), (R - .12, 6.9)], 32, D, smooth=False)
for i in range(32):
    a = (i + .5) * 2 * math.pi / 32; d = V((math.cos(a), math.sin(a), 0)); u = Z.cross(d)
    f = Frame(c + d * (R - .12) * math.cos(math.pi / 32), u)
    m.pane([f.p(-.37, 5.82, .03), f.p(.37, 5.82, .03), f.p(.37, 6.78, .03), f.p(-.37, 6.78, .03)])
    a = i * 2 * math.pi / 32; d = V((math.cos(a), math.sin(a), 0)); f = Frame(c + d * (R - .14), Z.cross(d))
    m.fbox(f, -.06, .06, 5.7, 6.9, 0, .12, CR, 'tb')
    if i % 4 == 2 and d.y > -.2:
        f = Frame(c + d * (R - .05), Z.cross(d))
        m.fbox(f, -.28, .28, .16, 5.2, 0, .45, CR, 'b')
        for z in (1.2, 2.6, 4.0): m.pane([f.p(-.17, z, .47), f.p(.17, z, .47), f.p(.17, z + .9, .47), f.p(-.17, z + .9, .47)])
m.lathe(c, [(R - .12, 6.9), (R + .1, 6.95), (R + .1, 7.2), (R - .1, 7.26), (R - .9, 7.75), (R - .9, 7.9), (R - 1.2, 7.94), (2.4, 8.4), (2.4, 8.56), (2.1, 8.6), (0, 8.8)], 32, 'Wall_Copper')
for i in range(16):
    a = i * math.pi / 8; d = V((math.cos(a), math.sin(a), 0))
    m.tube([c + d * r + Z * z for r, z in ((R - .1, 7.28), (R - .9, 7.77))], .05, ST, 3, False)
    m.tube([c + d * r + Z * z for r, z in ((R - 1.2, 7.96), (2.4, 8.42))], .05, ST, 3, False)

# Entrance tower: three setbacks with tall lit slots between fins
tw = [(2.3, 7.0, -5.3), (1.75, 8.6, -5.05), (1.2, 9.6, -4.8)]
z0 = .16
for w, z1, y in tw:
    m.loft(rect(-w, w, y, y + 2 * w + .6), [(0, z0), (0, z1 - .1), (.08, z1 - .06), (.08, z1 + .06), (-.05, z1 + .12)], CR, CR)
    z0 = z1 + .1
f = Frame((0, -5.3, 0), (1, 0, 0))
for i in range(5):  # stair windows
    x = (i - 2) * .74
    for k in range(4):
        z = 2.85 + k * 1.0
        m.pane([f.p(x - .24, z, .04), f.p(x + .24, z, .04), f.p(x + .24, z + .9, .04), f.p(x - .24, z + .9, .04)])
    m.fbox(f, x - .29, x + .29, 2.78, 6.72, 0, .02, D, 'lrtb')
for i in range(6):
    x = (i - 2.5) * .74
    m.fbox(f, x - .08, x + .08, 2.6, 7.55 - abs(i - 2.5) * .22, 0, .3, B if i in (2, 3) else CR)
for s in (-1, 1):  # side slots
    g = Frame((s * 2.3, -3.2 - s * 0, 0), (0, s, 0))
    for k in range(1): m.pane([g.p(-1.2, 6.0, .03), g.p(-.6, 6.0, .03), g.p(-.6, 6.8, .03), g.p(-1.2, 6.8, .03)]) if 0 else None
# Loudspeaker roundel: concentric broadcast rings
q = Frame((0, -5.05, 0), (1, 0, 0))
m.lathe(q.p(0, 7.85, .02), [(.62, 0), (.62, .12), (.5, .16), (.46, .1), (.34, .1), (.32, .18), (.22, .18), (.2, .1)], 20, B, q.n); m.disc(q.p(0, 7.85, .12), .2, 12, 'Light', q.n)
# Marquee and doors
m.loft(rounded(-3.0, 3.0, -7.2, -5.2, (.9, .9, 0, 0), 4), [(-.2, 2.05), (0, 2.12), (0, 2.5), (-.12, 2.58)], T, SL)
m.loft(rounded(-3.0, 3.0, -7.2, -5.2, (.9, .9, 0, 0), 4), [(0, 2.22), (.05, 2.22), (.05, 2.4), (0, 2.4)], 'Light', None, (9,))
m.doors(f, 0, 2.6, .4, 1.5, B, 4)
for k in range(2): m.box(-2.2 + k * .2, 2.2 - k * .2, -6.1 + k * .35, -5.3, .16 + k * .12, .28 + k * .12, S, 'bk')
for x in (-2.5, 2.5): m.lathe((x, -6.6, .16), [(.13, 0), (.13, .12), (.08, .18), (.08, 1.92)], 8, B)
# Radio mast: a guyed lattice on the tower
b0, b1, zb, zt = .62, .12, 9.7, 13.6
y = -3.4
cn = lambda k, z: V(((1, 1, -1, -1)[k] * (b0 + (b1 - b0) * (z - zb) / (zt - zb)), y + (1, -1, -1, 1)[k] * (b0 + (b1 - b0) * (z - zb) / (zt - zb)), z))
for k in range(4): m.tube([cn(k, zb), cn(k, zt)], .06, BR if 0 else ST, 4, False)
lv = [zb + (zt - zb) * (1 - (1 - i / 6) ** 1.25) for i in range(7)]
for i in range(6):
    for k in range(4):
        a, b = (k, (k + 1) % 4) if i % 2 else ((k + 1) % 4, k)
        m.tube([cn(a, lv[i]), cn(b, lv[i + 1])], .035, ST, 3, False)
        if i: m.tube([cn(k, lv[i]), cn((k + 1) % 4, lv[i])], .035, ST, 3, False)
for z, r in ((11.2, .75), (12.5, .55)):  # aerial hoops
    m.tube([(r * math.cos(t), y + r * math.sin(t), z) for t in (i * math.pi / 6 for i in range(12))], .04, B, 4, closed=True)
m.lathe((0, y, zt - .05), [(.16, 0), (.16, .08), (.04, .12), (.03, .5)], 6, ST); m.lathe((0, y, zt + .4), [(0, 0), (.13, .06), (.13, .2), (0, .28)], 8, 'Light', smooth=False)
m.unit(-5.4, -1.2, Z1 + .4, 1.4, 1.2, .7); m.unit(5.4, -1.2, Z1 + .4, 1.4, 1.2, .7)
for x in (-4.6, 4.6, -6.8, 6.8): m.lamp(x, -6.6 if abs(x) < 5 else -5.6, .16, 1.8)
m.planter(-6.0, -3.4, -5.7, -5.2, .16, S, 4, .3); m.planter(3.4, 6.0, -5.7, -5.2, .16, S, 4, .3)
m.export()
