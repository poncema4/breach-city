"""Security watch: an operations building with a slender control tower."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('soc')
P, ST, SL, D, C, B = 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Concrete', 'Wall_Brass'
SEG = 16
PH = -math.pi / 2 - math.pi / SEG


def ribbon(poly, cols, z0, rows, pitch=1.5, glass=1.04, wall=P):
    """Storeys with continuous glazing between projecting spandrels."""
    inner = offset(poly, -.24)
    for j in range(rows):
        z = z0 + j * pitch
        s = pitch - glass
        m.loft(poly, [(-.24, z), (0, z + .05), (0, z + s - .03), (-.06, z + s), (-.24, z + s)], wall)
        m.block(inner, z + s, z + pitch, cols, 1, (.8, glass - .04), depth=.09, band=.03, pier_mat=D, band_mat=D)
    z = z0 + rows * pitch
    m.loft(poly, [(-.24, z), (.12, z + .05), (.12, z + .3), (.02, z + .36), (.02, z + .62), (-.14, z + .62), (-.14, z + .4)], wall, C)
    return z + .4


# Site and operations building
m.loft(chamfered(-7.85, 7.85, -7.8, 7.6, (1.2,) * 4), [(0, 0), (0, .12), (-.05, .16)], C, C)
main = chamfered(-7.1, 7.1, -5.3, 7.0, (1.9,) * 4)
m.loft(main, [(-.05, .16), (-.05, .42), (-.24, .42)], D)
zt = ribbon(main, [10, 3, 8, 3, 10, 3, 8, 3], .42, 3)
upper = chamfered(-3.9, 3.9, -3.3, 5.2, (1.5,) * 4)
zu = ribbon(upper, [5, 2, 5, 2, 5, 2, 5, 2], zt, 2, wall=SL)
m.railing([(*p, zt + .2) for p in offset(main, -.06)], .5, B, 1.6, .03, closed=True, mid=False)
# Stair and lift core, breaking the long ribbons on the front left
m.loft(rect(-5.5, -3.7, -5.62, -3.6), [(0, .16), (0, zt + 1.5), (.08, zt + 1.55), (.08, zt + 1.75), (-.1, zt + 1.75)], SL, D)
f = Frame((-5.5, -5.62, 0), (1, 0, 0))
m.fbox(f, .42, 1.38, .6, zt + 1.15, 0, .07, D, 'b')
for j in range(5):
    v = .72 + j * 1.06
    m.pane([f.p(.52, v, .09), f.p(1.28, v, .09), f.p(1.28, v + .92, .09), f.p(.52, v + .92, .09)])
m.box(-5.0, -4.2, -5.0, -4.2, zt + 1.75, zt + 2.05, ST)
# Entrance pavilion
m.loft(rect(-1.9, 1.9, -6.6, -5.3), [(0, .16), (0, .36)], C, C, skip=(2,))
f = Frame((-1.5, -5.86, 0), (1, 0, 0))
m.box(-1.75, 1.75, -5.8, -5.1, .36, 2.3, SL, 'bk')
for k in range(3):
    m.fbox(f, k + .08, k + .92, .4, 1.85, -.06, .02, D, 'b')
    m.fbox(f, k + .17, k + .83, .5, 1.72, .02, .05, 'Light', 'lrtb')
m.loft(chamfered(-2.7, 2.7, -7.5, -5.2, (.7, .7, 0, 0)), [(-.3, 2.12), (0, 2.22), (0, 2.4), (-.12, 2.48)], P, SL)
for x in (-2.2, 2.2):
    m.lathe((x, -6.85, .16), [(.1, 0), (.1, 2.02)], 8, ST)
m.box(-1.6, 1.6, -7.53, -7.4, 2.27, 2.35, 'Light', 'k')

# Tower shaft: waisted concrete column with eight fins and strips of stair windows
prof = [(2.2, zu - .3), (1.95, 9.6), (1.6, 12.4), (1.4, 15.6), (1.36, 18.8), (1.52, 21.2), (1.95, 22.6)]


def rad(z):
    for (r0, a), (r1, b) in zip(prof, prof[1:]):
        if z <= b: return r0 + (r1 - r0) * (z - a) / (b - a)
    return prof[-1][0]


m.lathe((0, 0, 0), prof, SEG, P, phase=PH, curved=True)
m.lathe((0, 0, 0), [(2.75, zu - .05), (2.75, zu + .25), (2.4, zu + .4)], SEG, SL, phase=PH, smooth=False)
k16 = math.cos(math.pi / SEG)
for i in range(SEG):
    a = PH + (i + .5) * 2 * math.pi / SEG
    n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
    if i % 2:
        w, o = .13, .34
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            p = [n * (r0 * k16 - .05) + Z * z0, n * (r0 * k16 + o) + Z * z0, n * (r1 * k16 + o) + Z * z1, n * (r1 * k16 - .05) + Z * z1]
            m.face([p[1] - u * w, p[1] + u * w, p[2] + u * w, p[2] - u * w], ST)
            m.face([p[1] + u * w, p[0] + u * w, p[3] + u * w, p[2] + u * w], ST)
            m.face([p[0] - u * w, p[1] - u * w, p[2] - u * w, p[3] - u * w], ST)
    else:
        for j in range(9):
            z = 8.75 + j * 1.42
            q = lambda s, zz, d: n * (rad(zz) * k16 + d) + u * s + Z * zz
            w = .245
            b = [(-w - .06, z - .08), (w + .06, z - .08), (w + .06, z + 1.06), (-w - .06, z + 1.06)]
            m.face([q(x, v, .06) for x, v in b], D)
            for (x0, v0), (x1, v1) in zip(b, b[1:] + b[:1]):
                m.face([q(x0, v0, -.02), q(x1, v1, -.02), q(x1, v1, .06), q(x0, v0, .06)], D)
            m.pane([q(-w, z, .08), q(w, z, .08), q(w, z + .98, .08), q(-w, z + .98, .08)])


def ring_glass(r0, z0, r1, z1, cols, rows, pw, ph, mull=.05):
    """Raked glazing on a sixteen-sided drum: dark carrier, panes and vertical mullions."""
    m.lathe((0, 0, 0), [(r0, z0), (r1, z1)], SEG, D, phase=PH, smooth=False)
    for i in range(SEG):
        a = PH + (i + .5) * 2 * math.pi / SEG
        n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
        lean = V((n.x * (r1 - r0) * k16, n.y * (r1 - r0) * k16, z1 - z0))
        f, H = Frame(n * r0 * k16 + Z * z0, u, lean), lean.length
        cw, ch = 2 * r0 * math.sin(math.pi / SEG) / cols, H / rows
        for c in range(cols):
            for j in range(rows):
                x, v = (c - (cols - 1) / 2) * (cw + .015), (j + .5) * ch
                m.pane([f.p(x - pw / 2, v - ph / 2, .03), f.p(x + pw / 2, v - ph / 2, .03), f.p(x + pw / 2, v + ph / 2, .03), f.p(x - pw / 2, v + ph / 2, .03)])
        e = V((math.cos(a - math.pi / SEG), math.sin(a - math.pi / SEG), 0))
        m.tube([e * r0 + Z * z0, e * r1 + Z * z1], mull, P, 4, False)


# Lower watch room
m.lathe((0, 0, 0), [(1.95, 22.6), (2.5, 23.0), (2.62, 23.1), (2.62, 23.4)], SEG, P, phase=PH)
ring_glass(2.5, 23.4, 2.5, 24.5, 1, 1, .8, .98)
# Flare, gallery and the main cab
m.lathe((0, 0, 0), [(2.5, 24.5), (2.66, 24.5), (2.66, 24.72), (3.05, 25.35), (3.75, 25.95), (4.05, 26.02), (4.05, 26.26), (2.9, 26.26)], SEG, P, phase=PH)
m.lathe((0, 0, 0), [(3.12, 26.26), (3.12, 26.62)], SEG, SL, phase=PH)
ring_glass(3.05, 26.62, 3.62, 28.6, 2, 2, .54, .92, .06)
G = [(3.95 * math.cos(PH + i * 2 * math.pi / SEG), 3.95 * math.sin(PH + i * 2 * math.pi / SEG), 26.26) for i in range(SEG)]
m.railing(G, .62, B, 1.6, .032, closed=True)
for i in range(0, SEG, 2):  # lamps on the gallery soffit edge
    a = PH + i * 2 * math.pi / SEG
    m.lathe((4.08 * math.cos(a), 4.08 * math.sin(a), 26.14), [(.07, 0), (.07, .06), (0, .06)], 6, 'Light', (math.cos(a), math.sin(a), 0), smooth=False)
# Roof: thin overhanging disc, plant drum, searchlight pedestal
m.lathe((0, 0, 0), [(3.55, 28.5), (4.12, 28.62), (4.24, 28.72), (4.24, 28.9), (4.05, 29.0)], SEG, P, phase=PH)
m.lathe((0, 0, 0), [(4.05, 29.0), (1.5, 29.38)], SEG, SL, phase=PH)
m.lathe((0, 0, 0), [(1.5, 29.3), (1.5, 30.1), (1.62, 30.1), (1.62, 30.26), (1.1, 30.36)], SEG, ST, phase=PH)
for i in range(SEG):  # louvres in the plant drum
    a = PH + (i + .5) * 2 * math.pi / SEG
    n = V((math.cos(a), math.sin(a), 0))
    f = Frame(n * 1.5 * k16, Z.cross(n))
    m.fbox(f, -.2, .2, 29.5, 30.0, 0, .03, D, 'lrtb')
m.lathe((0, 0, 0), [(1.1, 30.36), (.95, 30.6), (.9, 31.55), (1.2, 31.7), (1.2, 32.0)], SEG, P, phase=PH)
m.disc((0, 0, 32.0), 1.2, SEG, D, phase=PH)
m.railing([(3.3 * math.cos(PH + i * math.pi / 4), 3.3 * math.sin(PH + i * math.pi / 4), 29.1) for i in range(8)], .5, B, 1.4, .028, closed=True, mid=False)
# Antenna array, all kept below the searchlight
for a, r, h in ((20, 2.7, 2.6), (65, 2.5, 2.1), (110, 2.8, 2.7), (155, 2.5, 1.7), (200, 2.7, 2.5), (250, 2.6, 1.9), (335, 2.6, 2.2)):
    t = math.radians(a); x, y = r * math.cos(t), r * math.sin(t)
    z = 29.2
    m.lathe((x, y, z - .05), [(.13, 0), (.13, .16), (.045, .22), (.035, h * .6), (.022, h * .62), (.018, h)], 5, P)
    if h > 2.4:
        for q in (.9, 1.25, 1.6):
            m.tube([(x - .3 * math.sin(t), y + .3 * math.cos(t), z + q), (x + .3 * math.sin(t), y - .3 * math.cos(t), z + q)], .022, D, 3, False)
m.lathe((1.9, -2.0, 29.2), [(.2, 0), (.2, .3), (.09, .36), (.09, .9)], 8, ST)  # surface radar bar
g = Frame((1.9, -2.0, 30.1), (.8, .6, 0))
m.fbox(g, -.85, .85, 0, .26, -.1, .12, P)
m.face([g.p(.85, 0, -.1), g.p(-.85, 0, -.1), g.p(-.85, .26, -.1), g.p(.85, .26, -.1)], P)


def dish(c, aim, R, base):
    """Parabolic dish with back ribs, feed horn on a tripod and a yoke mount."""
    c, aim = V(c), V(aim).normalized()
    pr = [(R * t, R * .42 * t * t) for t in (0, .35, .7, 1)]
    m.lathe(c, [(p[0], p[1] - .06) for p in pr], 20, ST, aim, curved=True)
    m.lathe(c, [(p[0], p[1]) for p in pr[::-1]], 20, P, aim, curved=True)
    m.lathe(c, [(R, R * .42 - .06), (R + .05, R * .42 - .05), (R + .05, R * .42 + .03), (R, R * .42)], 20, SL, aim)
    e1 = Z.cross(aim).normalized(); e2 = aim.cross(e1)
    tip = c + aim * R * .95
    for k in range(3):
        t = k * 2.094 + math.pi / 2
        m.tube([c + (e1 * math.cos(t) + e2 * math.sin(t)) * R * .8 + aim * R * .27, tip], .03, D, 3, False)
    m.lathe(tip - aim * .14, [(0, 0), (.13, 0), (.09, .22), (0, .26)], 8, D, aim)
    m.lathe(c - aim * .5, [(0, 0), (.3, .02), (.34, .3), (.24, .5)], 10, SL, aim)
    foot = V((c.x, c.y, base)) - V((aim.x, aim.y, 0)) * .45
    m.lathe(foot, [(.62, 0), (.62, .16), (.4, .24), (.3, max(.5, c.z - base - .45))], 12, SL)
    m.tube([foot + Z * (c.z - base - .5), c - aim * .3], .2, SL, 6, caps=True)


dish((5.35, -2.5, zt + 1.55), (.5, -.62, .6), 1.35, zt)
dish((-5.5, 3.9, zt + 1.15), (-.7, -.35, .62), .85, zt)
for x, y, w, d, h in ((-5.4, -2.6, 1.7, 1.2, .75), (-5.5, .4, 1.2, 1.9, .6), (5.5, 2.6, 1.3, 2.0, .7)):  # roof plant
    m.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, zt, zt + h, ST)
    m.lathe((x, y, zt + h), [(.36, 0), (.36, .1), (.27, .1), (0, .03)], 10, D)
for x, y in ((-6.6, -6.2), (6.6, -6.2), (-3.6, -7.1), (3.6, -7.1)):
    m.lathe((x, y, .16), [(.14, 0), (.14, .1), (.05, .18), (.045, 1.9)], 6, D)
    m.lathe((x, y, 2.06), [(.05, 0), (.18, .06), (.18, .26), (0, .36)], 8, 'Light', smooth=False)
m.export()
