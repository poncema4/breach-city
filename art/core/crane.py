"""Crane controller: a ship-to-shore gantry at rest with its boom up, and the small house that drives it."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('crane')
C, P, ST, SL, D, O, T, RU = 'Wall_Concrete', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Ochre', 'Wall_Teal', 'Wall_Brick'
m.yard()
XL, YF, YB, ZP, ZG = 5.3, -4.2, 4.4, 5.6, 14.2


def beam(a, b, w, h, mat=T, side=V((1, 0, 0))):
    """Plated box girder between two points."""
    a, b = V(a), V(b); d = (b - a).normalized(); s = (side - d * side.dot(d)).normalized(); u = d.cross(s).normalized()
    c = lambda p: [p - s * w / 2 - u * h / 2, p + s * w / 2 - u * h / 2, p + s * w / 2 + u * h / 2, p - s * w / 2 + u * h / 2]
    A, B_ = c(a), c(b)
    for i in range(4):
        j = (i + 1) % 4; q = [A[i], A[j], B_[j], B_[i]]
        m.face(q, mat)
    m.face(A[::-1], mat); m.face(B_, mat)


# Rails and bogies
for x in (-XL, XL):
    m.box(x - .55, x + .55, -6.9, 6.9, .14, .2, SL); m.box(x - .07, x + .07, -6.9, 6.9, .2, .3, ST)
    for y in (YF, YB):
        m.box(x - .34, x + .34, y - 1.55, y + 1.55, .72, 1.12, O, '')
        for k in (-1.15, -.4, .4, 1.15):
            m.lathe((x - .16, y + k, .55), [(0, 0), (.27, 0), (.27, .32), (0, .32)], 10, D, (1, 0, 0))
            m.box(x - .24, x + .24, y + k - .1, y + k + .1, .5, .74, SL, 'tb')
        q = Frame((x - .34, y - 1.55, 0), (1, 0, 0)); m.hazard(q, .02, .66, .76, 1.08, .02, 2)
        # legs lean in slightly above the portal beam
        beam((x, y, 1.1), (x, y, ZP), .74, .8); beam((x, y, ZP), (x * .93, y * .96, ZG), .66, .72)
        m.box(x - .5, x + .5, y - .52, y + .52, 1.12, 1.4, P, ''); m.box(x - .5, x + .5, y - .5, y + .5, ZP - .45, ZP + .45, P, '')
    beam((x, YF, ZP), (x, YB, ZP), .6, .74); beam((x * .93, YF * .96, ZG - .2), (x * .93, YB * .96, ZG - .2), .6, .7)
    m.tube([(x, YF + .3, ZP + .3), (x * .965, .0, ZG - .6)], .19, T, 8); m.tube([(x, YB - .3, ZP + .3), (x * .965, .0, ZG - .6)], .19, T, 8)
for y in (YF, YB):
    beam((-XL, y, ZP), (XL, y, ZP), .6, .7, side=V((0, 1, 0))); beam((-XL * .93, y * .96, ZG - .1), (XL * .93, y * .96, ZG - .1), .62, .8, side=V((0, 1, 0)))
# Portal walkway and stairs up one leg
m.railing([(-XL + .6, YF - .3, ZP + .35), (XL - .6, YF - .3, ZP + .35)], .7, O, 1.0, .035)
for i in range(5):
    y0, y1 = (YB - 1.2, YB - 3.0) if i % 2 else (YB - 3.0, YB - 1.2)
    z0 = 1.2 + i * 2.6; x = XL + .75 if z0 < 14 else XL
    m.tube([(x, y0, z0), (x, y1, z0 + 2.6)], .07, O, 4, False); m.tube([(x + .5, y0, z0), (x + .5, y1, z0 + 2.6)], .07, O, 4, False)
    for k in range(1, 7):
        p = V((x, y0, z0)).lerp(V((x, y1, z0 + 2.6)), k / 7); m.box(p.x, p.x + .5, p.y - .1, p.y + .1, p.z - .03, p.z + .03, SL, 'lr')
    m.railing([(x + .5, y0, z0), (x + .5, y1, z0 + 2.6)], .55, O, 1.6, .028, mid=False)
    m.box(x - .62, x + .62, y1 - .35, y1 + .35, z0 + 2.56, z0 + 2.64, SL, '')
# Warning bands, floodlights and the power-cable reel
for x in (-XL, XL):
    for y in (YF, YB):
        m.hazard(Frame((x - .37, y - .4, 0), (1, 0, 0)), 0, .74, 1.5, 2.3, .015, 2)
        q = Frame((x + .37, y - .4, 0), (0, 1, 0)); m.hazard(q, 0, .8, 1.5, 2.3, .015, 2)
q = Frame((-XL, YF - .35, 0), (1, 0, 0))
for u in (1.6, 3.7, 6.9, 9.0): m.fbox(q, u - .3, u + .3, ZP - .3, ZP + .05, 0, .16, D); m.fbox(q, u - .24, u + .24, ZP - .25, ZP, .16, .18, 'Light', 'lrtb')
c = V((-XL + .5, 0, 3.0)); X_ = V((1, 0, 0))
for x in (-XL + .38, -XL + 1.16): m.tube([(x, -1.25, .14), (x, 0, 3.0), (x, 1.25, .14)], .12, ST, 5); [m.box(x - .24, x + .24, y - .22, y + .22, .14, .24, D) for y in (-1.25, 1.25)]
m.tube([(-XL + .3, 0, 3.0), (-XL + 1.24, 0, 3.0)], .13, D, 6)  # the drum turns on an axle between two frames that stand on the ground
m.lathe(c, [(1.25, 0), (1.3, .06), (1.25, .12), (.95, .12), (.95, .42), (1.25, .42), (1.3, .48), (1.25, .54), (0, .54)], 22, O, X_); m.disc(c, 1.25, 22, O, -X_)
m.lathe(c + X_ * .54, [(.3, 0), (.3, .14), (0, .18)], 10, D, X_)
for k in range(6):
    t = k * math.pi / 3; m.lathe(c + X_ * .54 + V((0, math.cos(t), math.sin(t))) * .72, [(.17, 0), (.17, .012), (0, .012)], 8, D, X_)
# Main girders
GX, GZ = 1.35, ZG + .75
for s in (-1, 1):
    beam((s * GX, YF - 1.3, GZ), (s * GX, 6.95, GZ), .52, 1.0, P)
    m.railing([(s * (GX + .75), YF - 1.0, GZ + .1), (s * (GX + .75), 6.9, GZ + .1)], .7, O, 1.3, .032)
    m.box(*sorted((s * (GX + .26), s * (GX + .8))), YF - 1.1, 6.95, GZ + .02, GZ + .1, SL, '')
    for y in (-2.4, .2, 2.8, 5.4): m.box(*sorted((s * GX - .1, s * GX + .1)), y - .3, y + .3, GZ - .57, GZ - .5, 'Light', 't')
for y in (YF - 1.2, 6.8): beam((-GX, y, GZ), (GX, y, GZ), .4, .7, P, V((0, 1, 0)))
# Machinery house on the back of the girders
h = rect(-2.0, 2.0, 2.3, 6.3); z = GZ + .5
m.loft(h, [(.1, z), (.1, z + .16), (0, z + .2)], SL)
m.block(h, z + .2, z + 2.5, (3, 4, 3, 4), 1, (.66, .8), depth=.12, band=.08, pier_mat=P, band_mat=P, edge=.2)
m.loft(h, [(0, z + 2.5), (.16, z + 2.54), (.16, z + 2.72), (-.1, z + 2.8)], T, SL)
for y in (3.3, 5.3): m.fan((0, y, z + 2.8), Z, .62, ST, SL, 14, 5)
# A-frame: masts, crosshead, backstays
AP = 23.6; yF = YF * .96
for s in (-1, 1):
    beam((s * XL * .9, yF, ZG + .3), (s * 1.5, yF - .2, AP), .5, .56, T)
    beam((s * 1.5, yF - .1, AP - .2), (s * GX, 2.0, GZ + .5), .34, .38, T)
    m.tube([(s * 1.35, yF - .1, AP), (s * GX, 6.6, GZ + .5)], .085, D, 6)
for zz, w in ((AP, 1.75), (ZG + 5.2, 3.25)): beam((-w, yF - .2 * (zz - ZG) / 9, zz), (w, yF - .2 * (zz - ZG) / 9, zz), .42, .46, T, V((0, 1, 0)))
m.box(-1.6, 1.6, yF - .75, yF + .4, AP + .24, AP + .34, SL, ''); m.railing([(-1.55, yF - .7, AP + .34), (1.55, yF - .7, AP + .34), (1.55, yF + .35, AP + .34), (-1.55, yF + .35, AP + .34)], .55, O, 1.0, .03, closed=True, mid=False)
for x in (-.8, 0, .8): m.lathe((x - .08, yF - .1, AP + .62), [(0, 0), (.34, 0), (.36, .04), (.3, .08), (.36, .12), (.34, .16), (0, .16)], 12, O, (1, 0, 0))
m.lathe((0, yF - .1, AP + .9), [(.05, 0), (.04, .7), (.14, .76), (.14, .98), (0, 1.08)], 7, 'Light', smooth=False)
# Boom, luffed up: twin lattice-braced chords
hy, hz = YF - 1.35, GZ + .2
ang = math.radians(86.5); L = 14.2
d = V((0, -math.cos(ang), math.sin(ang))); o = V((0, hy, hz)); nrm = V((0, -d.z, d.y))
at = lambda x, t, k=0: V((x, 0, 0)) + o + d * t + nrm * k
for s in (-1, 1):
    m.lathe(at(s * GX - .34, 0), [(0, 0), (.42, 0), (.42, .68), (0, .68)], 12, O, (1, 0, 0))
    beam(at(s * GX, .1), at(s * GX * .8, L), .4, .62, P)
n = 9
for i in range(n):
    t0, t1 = .7 + i * (L - 1) / n, .7 + (i + 1) * (L - 1) / n
    w0, w1 = GX * (1 - .2 * t0 / L), GX * (1 - .2 * t1 / L)
    m.tube([at(-w0, t0), at(w0, t0)], .09, P, 5, False); a, b = (-w0, w1) if i % 2 else (w0, -w1); m.tube([at(a, t0), at(b, t1)], .07, P, 4, False)
    if i % 2 == 0:
        for s in (-1, 1): m.lathe(at(s * w0, t0 + .4, .31), [(.12, 0), (.12, .1), (0, .14)], 7, 'Light', nrm, smooth=False)
for s in (-1, 1):  # forestays fold down from the crosshead
    for t in (5.2, 9.6): m.tube([V((s * 1.2, yF - .3, AP + .1)), at(s * GX * .85, t, -.3)], .07, D, 5)
m.box(-1.3, 1.3, at(0, L).y - .3, at(0, L).y + .3, at(0, L).z - .2, at(0, L).z + .2, RU, ''); m.lathe(at(0, L) + Z * .2, [(.16, 0), (.16, .24), (0, .36)], 8, 'Light', smooth=False)
# Trolley, driver's cab, spreader and box in the air
ty = -.6
m.box(-1.9, 1.9, ty - .9, ty + .9, GZ - .98, GZ - .6, O, '')
cab = rect(.55, 1.75, ty - 2.3, ty - 1.0)
m.raked(offset(cab, -.16), GZ - 2.35, cab, GZ - 1.2, (2, 2, 1, 2), 1, D, P, (), .1, .05)
m.rings([(offset(cab, -.16), GZ - 2.5), (offset(cab, -.16), GZ - 2.35)], P, None, D); m.loft(cab, [(-.02, GZ - 1.2), (.08, GZ - 1.16), (.08, GZ - .98)], P, P)
m.box(.7, 1.6, ty - 1.4, ty - .8, GZ - .95, GZ - .75, O, '')
sz = 8.6
for x in (-1.1, 1.1):
    for y in (-.45, .45): m.tube([(x * .8, ty + y, GZ - .98), (x, ty + y, sz + .25)], .045, D, 4, False)
m.box(-1.45, 1.45, ty - .55, ty + .55, sz, sz + .26, O, ''); m.box(-.5, .5, ty - .35, ty + .35, sz + .26, sz + .6, SL)
m.container(0, ty, sz - 1.3, RU, 'x', 3.0, 1.22, 1.27)
# The controller: a small lit house between the legs
b = rect(-3.3, .5, .6, 3.8)
m.loft(b, [(.08, .14), (.08, .5), (0, .56)], C)
m.block(b, .56, 3.6, (4, 3, 4, 3), 2, (.68, .96), depth=.16, band=.1, pier_mat='Wall_Brick', band_mat='Wall_Brick', sill=P, edge=.1, omit=lambda i, j, p: j == 0 and i == 1 and p.y < 1, fill='Wall_Brick')
m.loft(b, [(0, 3.6), (.2, 3.66), (.2, 3.9), (.04, 3.96), (.04, 4.16), (-.14, 4.16), (-.14, 3.98)], P, SL)
f = Frame((-3.3, .6, 0), (1, 0, 0)); m.doors(f, 1.45, .8, .3, 1.4, D, 1); m.fbox(f, .8, 2.1, 1.82, 1.94, 0, .6, SL); m.unit(-1.4, 2.4, 3.98, 1.4, 1.2, .65)
m.tube(fillet([(.5, 1.6, 2.6), (3.2, 1.6, 2.6), (3.2, 4.4, 2.6), (4.9, 4.4, 2.6)], .4, 3), .11, D, 6); m.tube([(3.2, 1.6, .14), (3.2, 1.6, 2.6)], .09, ST, 5)
m.container(-2.6, -2.2, .14, SL, 'x', 3.0, 1.22, 1.27); m.container(-2.6, -2.2, 1.43, O, 'x', 3.0, 1.22, 1.27); m.container(1.9, -2.2, .14, T, 'x', 3.0, 1.22, 1.27)
for x in (-6.7, 0, 6.7): m.lamp(x, -6.3, .14, 2.2)
m.export()
