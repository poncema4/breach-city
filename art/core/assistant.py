"""AI assistant: a slim round tower whose lantern room looks out over the district with two lit eyes."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('assistant')
CR, P, ST, SL, D, B = 'Wall_Cream', 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass'
SEG = 24
PH = -math.pi / 2 - math.pi / SEG


def dirs(n, off=0.0):
    for i in range(n):
        a = -math.pi / 2 + (i + off) * 2 * math.pi / n
        d = V((math.cos(a), math.sin(a), 0))
        yield i, a, d, Z.cross(d)


m.loft(ngon(16, 4.88), [(0, 0), (0, .12), (-.06, .16)], ST, ST)
# Rotunda: two glazed storeys around the foot of the tower
R = 3.7
m.lathe((0, 0, 0), [(R + .3, .16), (R + .3, .34), (R + .16, .34), (R + .16, .5)], SEG, SL, phase=PH)
for j in range(2):
    z = .5 + j * 1.4
    m.lathe((0, 0, 0), [(R - .1, z), (R + .1, z + .03), (R + .1, z + .27), (R - .14, z + .3)], SEG, CR, phase=PH)
    m.lathe((0, 0, 0), [(R - .14, z + .3), (R - .14, z + 1.4)], SEG, D, phase=PH, smooth=False)
    for i, a, d, u in dirs(SEG):
        if j == 0 and i in (0, 1, SEG - 1): continue
        f = Frame(d * (R - .14) * math.cos(math.pi / SEG), u)
        m.pane([f.p(-.37, z + .38, .03), f.p(.37, z + .38, .03), f.p(.37, z + 1.32, .03), f.p(-.37, z + 1.32, .03)])
for i, a, d, u in dirs(SEG, .5):
    f = Frame(d * (R - .16), u)
    m.fbox(f, -.065, .065, .5, 3.3, 0, .2, P, 'tb')
m.lathe((0, 0, 0), [(R - .14, 3.3), (R + .22, 3.34), (R + .22, 3.6), (R + .08, 3.66), (R + .08, 3.86), (R - .1, 3.86), (R - .1, 3.68)], SEG, CR, phase=PH)
m.lathe((0, 0, 0), [(R - .1, 3.68), (1.6, 3.8)], SEG, P, phase=PH)
m.railing([(d.x * (R - .02), d.y * (R - .02), 3.86) for _, _, d, _ in dirs(16)], .4, B, 1.5, .03, closed=True, mid=False)
for i, a, d, u in dirs(8, .5): m.shrub(d.x * 3.05, d.y * 3.05, 3.7, .3)

# Shaft: drawn in at the waist, fluted, with a spiral of windows
prof = [(2.25, 3.7), (1.98, 4.6), (1.72, 6.0), (1.62, 7.4), (1.7, 8.6), (1.95, 9.4)]


def rad(z):
    for (r0, a), (r1, b) in zip(prof, prof[1:]):
        if z <= b: return r0 + (r1 - r0) * (z - a) / (b - a)
    return prof[-1][0]


m.lathe((0, 0, 0), prof, SEG, CR, phase=PH, curved=True)
kk = math.cos(math.pi / SEG)
for i, a, d, u in dirs(12, .5):
    w = .06
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        p = [d * (r0 - .03) + Z * z0, d * (r0 + .11) + Z * z0, d * (r1 + .11) + Z * z1, d * (r1 - .03) + Z * z1]
        m.face([p[1] - u * w, p[1] + u * w, p[2] + u * w, p[2] - u * w], B)
        m.face([p[1] + u * w, p[0] + u * w, p[3] + u * w, p[2] + u * w], B)
        m.face([p[0] - u * w, p[1] - u * w, p[2] - u * w, p[3] - u * w], B)
for i, a, d, u in dirs(12):
    for j in range(4):
        z = 4.25 + j * 1.15 + (i % 3) * .22
        q = lambda s, zz, e: d * (rad(zz) * kk + e) + u * s + Z * zz
        w = .19
        b = [(-w - .05, z - .06), (w + .05, z - .06), (w + .05, z + .8), (-w - .05, z + .8)]
        m.face([q(x, v, .05) for x, v in b], SL)
        for (x0, v0), (x1, v1) in zip(b, b[1:] + b[:1]):
            m.face([q(x0, v0, -.03), q(x1, v1, -.03), q(x1, v1, .05), q(x0, v0, .05)], SL)
        m.pane([q(-w, z, .07), q(w, z, .07), q(w, z + .74, .07), q(-w, z + .74, .07)])
# Collar
m.lathe((0, 0, 0), [(1.95, 9.4), (2.1, 9.42), (2.1, 9.6), (1.75, 9.68), (1.75, 9.86), (2.25, 9.95), (2.25, 10.1)], SEG, B, phase=PH)

# Lantern room: a soft-cornered drum
H0 = 10.1
m.lathe((0, 0, H0), [(2.0, 0), (2.5, .1), (2.78, .34), (2.88, .7)], SEG, CR, phase=PH, curved=True)
VB, VT = H0 + .7, H0 + 2.35
m.lathe((0, 0, 0), [(2.88, VB), (2.72, VB + .04), (2.72, VT - .04), (2.88, VT)], SEG, D, phase=PH, smooth=False)
m.lathe((0, 0, H0), [(2.88, 2.35), (2.8, 2.75), (2.5, 3.12), (1.95, 3.4), (1.2, 3.55), (.7, 3.58)], SEG, CR, phase=PH, curved=True)
for z in (VB, VT):
    m.lathe((0, 0, z), [(2.84, -.07), (2.96, -.05), (2.96, .05), (2.84, .07)], SEG, B, phase=PH)
face = {SEG - 3, SEG - 2, SEG - 1, 0, 1, 2, 3}
for i, a, d, u in dirs(SEG):
    if i in face: continue
    f = Frame(d * 2.72 * kk, u)
    for z in (VB + .1, VB + .86):
        m.pane([f.p(-.29, z, .03), f.p(.29, z, .03), f.p(.29, z + .68, .03), f.p(-.29, z + .68, .03)])
for i, a, d, u in dirs(SEG, .5):
    if i in face - {3}: continue
    f = Frame(d * 2.7, u)
    m.fbox(f, -.05, .05, VB, VT, 0, .16, P, 'tb')
# Face: one dark curved visor with two round eyes set in brass rims
m.lathe((0, 0, 0), [(2.8, VB + .04), (2.86, VB + .12), (2.86, VT - .12), (2.8, VT - .04)], SEG, SL, phase=PH, arc=sorted(face))
for s in (-1, 1):
    a = -math.pi / 2 + s * .4
    d = V((math.cos(a), math.sin(a), 0))
    c = d * 2.8 + Z * ((VB + VT) / 2 + .02)
    m.lathe(c, [(.6, -.1), (.6, .14), (.5, .2), (.44, .2), (.42, .12)], 20, B, d)
    m.disc(c + d * .13, .43, 20, 'Light', d)
    # lids: a slim shade above each eye gives a calm look
    f = Frame(c, Z.cross(d))
    q = [(.66 * math.cos(math.radians(t)), .66 * math.sin(math.radians(t))) for t in range(35, 146, 22)]
    for (x0, z0), (x1, z1) in zip(q, q[1:]):
        m.face([f.p(x0, z0, .3), f.p(x1, z1, .3), f.p(x1, z1, -.1), f.p(x0, z0, -.1)][::-1], CR)
        m.face([f.p(x0, z0, .3), f.p(x1, z1, .3), f.p(x1 * .92, z1 * .92, .3), f.p(x0 * .92, z0 * .92, .3)][::-1], CR)
        m.face([f.p(x0 * .92, z0 * .92, .3), f.p(x1 * .92, z1 * .92, .3), f.p(x1 * .92, z1 * .92, -.1), f.p(x0 * .92, z0 * .92, -.1)], CR)
# Listening dishes on either side
for s in (-1, 1):
    ax = V((s, 0, 0)); c = V((s * 2.8, 0, (VB + VT) / 2))
    m.lathe(c, [(.72, -.12), (.72, .16), (.6, .3), (.5, .3), (.3, .18), (0, .18)], 18, B, ax)
    m.lathe(c + ax * .18, [(.12, 0), (.07, .3), (0, .34)], 8, CR, ax)
# Crown and antenna
m.lathe((0, 0, H0 + 3.5), [(.8, 0), (.8, .22), (.5, .3), (.34, .5), (.1, .62), (.075, 1.0)], 14, B)
m.lathe((0, 0, H0 + 4.5), [(0, 0), (.17, .07), (.22, .2), (.17, .34), (0, .4)], 10, 'Light')
for i, a, d, u in dirs(4, .5):
    m.tube([d * .62 + Z * (H0 + 3.7), d * .08 + Z * (H0 + 4.4)], .025, SL, 3, False)
# Entrance
Y = -R - .5
m.box(-1.05, 1.05, Y, -R + .15, .16, 1.95, CR, 'bk')
f = Frame((0, Y, 0), (1, 0, 0))
m.doors(f, 0, 1.3, .3, 1.3, B, 2)
m.box(-1.0, 1.0, Y - .3, Y - .001, .16, .28, P)
pts = [(-1.3, 1.9), (1.3, 1.9)] + [(1.3 * math.cos(math.radians(t)), 1.95 + .5 * math.sin(math.radians(t))) for t in range(0, 181, 20)]
m.slab(f, pts, -.5, .42, CR, False)
m.lathe((0, Y - .42, 2.14), [(.13, 0), (.13, .05), (0, .05)], 10, 'Light', (0, -1, 0), smooth=False)
for x in (-1.75, 1.75): m.lamp(x, -4.3, .16, 1.3)
m.export()
