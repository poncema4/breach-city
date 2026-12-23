"""Domain controller: a neoclassical city hall with a clock tower."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('dc')
S, T, C, D, B, P = 'Wall_Stone', 'Wall_Trim', 'Wall_Copper', 'Wall_Dark', 'Wall_Brass', 'Wall_Plinth'
square = rect(-1, 1, -1, 1)


def sq(cx, cy, prof, mat, cap=None):
    """Loft a square plan, profile given as half widths."""
    m.loft([(cx + x, cy + y) for x, y in square], [(p[0] - 1, *p[1:]) for p in prof], mat, cap)


def cornice(s, z, h=0.45, o=0.35):
    """Classical cornice: frieze, bed mould, drip and sloped top."""
    return [(s, z), (s + .06, z), (s + .06, z + h * .3), (s + o * .55, z + h * .5), (s + o * .55, z + h * .58), (s + o, z + h * .66), (s + o, z + h * .9), (s + o * .8, z + h)]


def lantern(x, y, z, h=1.5):
    m.lathe((x, y, z), [(.17, 0), (.17, .12), (.06, .22), (.05, h)], 6, D)
    m.lathe((x, y, z + h), [(.05, 0), (.15, .08), (.19, .42)], 6, 'Light', smooth=False)
    m.lathe((x, y, z + h + .42), [(.19, 0), (.25, 0), (.09, .16), (0, .3)], 6, D, smooth=False)


# Podium and front steps
m.loft(rect(-7.7, 7.7, -6.35, 7.5), [(.1, 0), (.1, .18), (0, .24), (0, .72), (.12, .8), (.12, .95), (0, 1)], P, P)
for k in range(6):
    y, z = -7.79 + k * .24, (k + 1) / 6
    m.face([(-3.6, y, z - 1 / 6), (3.6, y, z - 1 / 6), (3.6, y, z), (-3.6, y, z)], T)
    m.face([(-3.6, y, z), (3.6, y, z), (3.6, y + .24, z), (-3.6, y + .24, z)], T)
for s in (-1, 1):
    a, b = sorted((s * 3.6, s * 4.5))
    m.loft(rect(a, b, -7.8, -6.35), [(0, 0), (0, 1.12), (.06, 1.16), (.06, 1.28), (0, 1.33)], P, T)
    lantern(s * 4.05, -7.3, 1.33)

# Main hall between the corner pavilions
wall = dict(pier_mat=S, band_mat=S, sill=T, mullion=T)
H = 7.6
f = m.facade((-3.9, -3.4), (3.9, -3.4), 1, H, 5, 4, (.74, 1.04), edge=.6, ends=(1, 1), omit=lambda i, j, p: j == 3 or (j == 0 and 1 <= i <= 3), **wall)
m.facade((3.9, 6.6), (-3.9, 6.6), 1, H, 7, 4, (.64, 1.04), edge=.2, **wall)
m.facade((5.9, -1), (5.9, 3.5), 1, H, 4, 4, (.64, 1.04), edge=.1, **wall)
m.facade((-5.9, 3.5), (-5.9, -1), 1, H, 4, 4, (.64, 1.04), edge=.1, **wall)
for i in (1, 2, 3):  # bronze doors under a lit fanlight
    u = .6 + (i + .5) * 1.32
    m.fbox(f, u - .5, u + .5, 1, 2.32, .1, .2, T)
    m.fbox(f, u - .37, u + .37, 1, 1.95, .2, .24, D, 'b')
    m.fbox(f, u - .015, u + .015, 1.05, 1.9, .24, .27, B, 'b')
    m.fbox(f, u - .37, u + .37, 2.0, 2.24, .2, .23, 'Light')
hall = rect(-5.9, 5.9, -3.4, 6.6)
m.loft(hall, [(a - 1, b) for a, b in cornice(1, H)] + [(.1, H + .45), (.1, H + 1.0), (.16, H + 1.0), (.16, H + 1.12), (-.12, H + 1.12), (-.12, H + .5)], T)
m.loft(rect(-5.78, 5.78, -3.28, 6.48), [(0, H + .5), (-2.6, H + 1.9)], C, C)
for s in (-1, 1):  # standing seams on the side slopes
    for k in range(6):
        y = -.9 + k * .9
        m.tube([(s * 5.7, y, H + .56), (s * 3.2, y, H + 1.91)], .04, C, 3, False)

# Portico: six columns, entablature, pediment
for i in range(6):
    x = -3.3 + 1.32 * i
    m.box(x - .36, x + .36, -6.26, -5.54, 1, 1.14, T)
    m.lathe((x, -5.9, 1.14), [(.35, 0), (.36, .06), (.28, .15), (.285, 1.6), (.265, 3.2), (.235, 4.55), (.27, 4.6), (.25, 4.66), (.35, 4.86)], 12, T)
    m.box(x - .38, x + .38, -6.28, -5.52, 6, 6.14, T, '')
ent = rect(-3.68, 3.68, -6.23, -3.4)
m.loft(ent, [(-.12, 6.14), (0, 6.14), (0, 6.38), (.04, 6.38), (.04, 6.62), (0, 6.64), (0, 7.02), (.1, 7.06), (.26, 7.16), (.26, 7.3), (.2, 7.36)], T, T, skip=(2,))
m.face([(-3.6, -6.13, 6.17), (-3.6, -3.4, 6.17), (3.6, -3.4, 6.17), (3.6, -6.13, 6.17)], S)
for i in range(17):  # dentils
    x = -3.52 + .44 * i
    m.box(x - .09, x + .09, -6.43, -6.25, 6.9, 7.05, T, 'kt')
yb, ax, az, ez = -2.9, 3.94, 9.15, 7.36
m.face([(-3.7, -6.17, ez), (3.7, -6.17, ez), (0, -6.17, az - .02)], S)
for s in (-1, 1):  # raking cornice, a thick mitred slab over the pediment
    q = [(s * ax, ez), (0, az), (0, az + .28), (s * (ax + .04), ez + .26)]
    y0, y1 = -6.55, yb
    a, b, c, d = [(x, y0, z) for x, z in q]
    e, g, h, i_ = [(x, y1, z) for x, z in q]
    fl = (lambda p: p) if s > 0 else (lambda p: p[::-1])
    m.face(fl([a, d, c, b]), T)
    m.face(fl([d, i_, h, c]), C)
    m.face(fl([a, b, (0, -6.15, az), (s * ax, -6.15, ez)]), T)
    m.face(fl([a, e, i_, d]), T)
m.disc((0, -6.21, 8.0), .46, 14, B, (0, -1, 0))
m.disc((0, -6.25, 8.0), .33, 14, T, (0, -1, 0))
for x in (-1.98, 0, 1.98):  # hanging lanterns between the columns
    m.tube([(x, -4.7, 6.14), (x, -4.7, 5.3)], .025, D, 3, False)
    m.lathe((x, -4.7, 4.85), [(0, 0), (.17, .08), (.2, .4), (0, .5)], 6, 'Light', smooth=False)

# Corner pavilions with copper mansards
inside = lambda x, y: abs(x) < 5.9 and -3.4 < y < 6.6
for cx in (-5.65, 5.65):
    for cy in (-2.9, 5.45):
        r = rect(cx - 1.9, cx + 1.9, cy - 1.9, cy + 1.9)
        hid = lambda i, j, p: inside(p.x, p.y)
        m.block(r, 1, H, (3,) * 4, 4, (.62, 1.04), edge=.42, omit=hid, fill=S, **wall)
        m.loft(r, [(0, H), (.08, H + .04), (.16, H + .14), (.16, H + .24), (0, H + .3)], T)
        m.block(r, H + .3, H + 1.75, (3,) * 4, 1, (.62, .8), edge=.42, pier_mat=S, mullion=T)
        for k in range(4):  # quoins
            sx, sy = (-1, 1, 1, -1)[k], (-1, -1, 1, 1)[k]
            for z in range(9):
                x, y, w = cx + sx * 1.9, cy + sy * 1.9, .34 if z % 2 else .22
                if inside(x, y): continue
                m.box(min(x + sx * .04, x - sx * w), max(x + sx * .04, x - sx * w), min(y + sy * .04, y - sy * w), max(y + sy * .04, y - sy * w), 1.14 + z * .72, 1.14 + z * .72 + .5, T, '')
        z = H + 1.75
        sq(cx, cy, cornice(1.9, z, .5, .4), T, T)
        sq(cx, cy, [(2.02, z + .5), (1.72, z + .85), (1.42, z + 1.5), (1.24, z + 2.3), (1.34, z + 2.36), (1.34, z + 2.5), (.9, z + 2.62)], C, C)
        m.lathe((cx, cy, z + 2.6), [(.16, 0), (.08, .2), (.2, .42), (.08, .62), (.03, 1.5), (0, 1.55)], 8, B)
        for k in range(4):  # round-headed dormers
            a = k * math.pi / 2
            u = V((math.cos(a), math.sin(a), 0))
            fr = Frame(V((cx, cy, 0)) - u * .42, u)
            fr.o += fr.n * 1.0
            m.fbox(fr, .0, .84, z + .7, z + 1.62, 0, .86, T, 'b')
            m.pane([fr.p(.14, z + .78, .88), fr.p(.7, z + .78, .88), fr.p(.7, z + 1.5, .88), fr.p(.14, z + 1.5, .88)])
            m.face([fr.p(-.1, z + 1.62, .95), fr.p(.94, z + 1.62, .95), fr.p(.42, z + 2.0, .95)], C)
            m.face([fr.p(.94, z + 1.62, .95), fr.p(.94, z + 1.62, .2), fr.p(.42, z + 2.0, .2), fr.p(.42, z + 2.0, .95)], C)
            m.face([fr.p(-.1, z + 1.62, .2), fr.p(-.1, z + 1.62, .95), fr.p(.42, z + 2.0, .95), fr.p(.42, z + 2.0, .2)], C)

# Clock tower
ty = 1.3
sq(0, ty, [(2.8, 8.3), (2.8, 9.9), (2.88, 9.96), (2.88, 10.1), (2.45, 10.35)], S)
r = rect(-2.4, 2.4, ty - 2.4, ty + 2.4)
m.block(r, 10.35, 21.4, (3,) * 4, 7, (.62, 1.05), edge=.72, depth=.2, band=.08, pier_mat=S, band_mat=S, sill=T, mullion=T)
for k in range(4):  # clasping corner pilasters
    sx, sy = (-1, 1, 1, -1)[k], (-1, -1, 1, 1)[k]
    x, y = sx * 2.17, ty + sy * 2.17
    m.loft(rect(x - .33, x + .33, y - .33, y + .33), [(.08, 10.3), (.08, 10.75), (0, 10.85), (0, 20.75), (.08, 20.85), (.08, 21.4)], T)
sq(0, ty, cornice(2.5, 21.4, .55, .42), T, T)
sq(0, ty, [(2.55, 21.95), (2.55, 22.5), (2.45, 22.6), (2.45, 26.5)], S)
for k in range(4):
    sx, sy = (-1, 1, 1, -1)[k], (-1, -1, 1, 1)[k]
    x, y = sx * 2.3, ty + sy * 2.3
    m.loft(rect(x - .32, x + .32, y - .32, y + .32), [(0, 21.95), (0, 26.5)], T)
    # corner urns above the clock stage
    m.lathe((sx * 2.5, ty + sy * 2.5, 27.25), [(.24, 0), (.24, .18), (.1, .3), (.26, .62), (.2, .8), (.05, 1.25), (0, 1.3)], 8, T)
for k in range(4):  # clock faces
    a = k * math.pi / 2
    u = V((math.cos(a), math.sin(a), 0))
    fr = Frame(V((0, ty, 0)), u)
    c, R = fr.n * 2.45 + V((0, ty, 24.5)), 1.62
    m.lathe(c, [(R + .28, 0), (R + .28, .14), (R + .18, .22), (R + .04, .22), (R, .06)], 28, T, fr.n)
    m.disc(c + fr.n * .06, R, 28, 'Light', fr.n)
    for h in range(12):
        t = h * math.pi / 6
        g = Frame(c, fr.u * math.cos(t) - Z * math.sin(t), Z * math.cos(t) + fr.u * math.sin(t))
        w = .075 if h % 3 == 0 else .04
        m.fbox(g, -w, w, R - (.42 if h % 3 == 0 else .3), R - .1, .06, .1, D, 'lrtb')
    for t, l, w, d in ((math.radians(305), .95, .1, .12), (math.radians(60), 1.35, .065, .15)):
        g = Frame(c, fr.u * math.cos(t) - Z * math.sin(t), Z * math.cos(t) + fr.u * math.sin(t))
        m.fbox(g, -w, w, -.28, l, d - .03, d, D)
    m.lathe(c + fr.n * .1, [(.14, 0), (.14, .09), (0, .09)], 8, B, fr.n)
sq(0, ty, cornice(2.5, 26.5, .75, .62), T, T)
s = 1.95  # belfry, open on four sides
for k in range(4):
    a = k * math.pi / 2
    u = V((math.cos(a), math.sin(a), 0))
    fr = Frame(V((0, ty, 0)) - u * s + u.cross(Z) * s, u)
    m.arch(fr, 2 * s, 27.25, 31, 2.1, 29.3, .34, S, 10)
    m.fbox(fr, .02, .46, 27.25, 30.72, 0, .09, T, 'b')
    m.fbox(fr, 2 * s - .46, 2 * s - .02, 27.25, 30.72, 0, .09, T, 'b')
    m.fbox(fr, s - .13, s + .13, 30.28, 30.72, 0, .16, T)
    m.railing([fr.p(.9, 27.25, -.15), fr.p(3.0, 27.25, -.15)], .55, D, .35, .03, mid=False)
m.face([(-s, ty - s, 30.99), (-s, ty + s, 30.99), (s, ty + s, 30.99), (s, ty - s, 30.99)], S)
m.lathe((0, ty, 28.5), [(.78, 0), (.72, .12), (.5, .55), (.44, 1.0), (.25, 1.22), (0, 1.26)], 14, B, curved=True)
m.disc((0, ty, 28.52), .74, 12, 'Light', (0, 0, -1))
m.tube([(0, ty, 29.7), (0, ty, 31)], .08, D, 4, False)
sq(0, ty, cornice(1.95, 31, .5, .4), T, T)
sq(0, ty, [(2.05, 31.5), (1.62, 31.9), (1.28, 32.5), (1.02, 33.3), (.86, 34.0), (.98, 34.06), (.98, 34.2), (.7, 34.26)], C, C)
o8 = ngon(8, 1, 0, ty)
m.loft(o8, [(-.5, 34.26), (-.5, 34.95)], 'Light')
for x, y in ngon(8, .52, 0, ty):
    m.tube([(x, y, 34.26), (x, y, 34.95)], .05, C, 3, False)
m.loft(o8, [(-.5, 34.95), (-.32, 34.95), (-.32, 35.05), (-.62, 35.35), (-.88, 36.6), (-.97, 37.3)], C, C)
m.lathe((0, ty, 37.2), [(.03, 0), (.13, .12), (.03, .25), (.02, .7), (0, .7)], 6, B)
m.export()
