"""The outsider: an unmarked, blacked-out trawler full of aerials. Bow to the front, waterline at zero."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('outsider')
K, D, SL, RU, ST = 'Wall_Black', 'Wall_Dark', 'Wall_Slate', 'Wall_Oxide', 'Wall_Slate'
sheer = lambda s: 1.75 * max(0, 1 - s / .6) ** 2 + .5 * max(0, (s - .72) / .28) ** 2
DK = 1.2
LV = [(-1.1, 2.0, -10.9, 10.6, 1.8, .35), (.0, 2.75, -11.6, 12.0, 1.9, .55), (.28, 2.8, -11.75, 12.2, 1.95, .6), (1.3, 2.95, -12.4, 12.6, 2.1, .72), (2.0, 3.05, -13.0, 12.9, 2.2, .78)]
R = m.hull(LV, sheer, [RU, RU, K, K], DK, D, D, 18, .12)
# rubbing strake and rust weeping from the scuppers
for s in (-1, 1):
    m.tube([(s * (p[0] + .03), p[1], p[2]) for p in R[3][1:]], .07, D, 4, False)
    for i, w, l in ((3, .1, .7), (5, .16, .95), (6, .07, .5), (9, .14, 1.0), (10, .07, .6), (13, .12, .85)):
        a, b, c, d = (V(R[3][i]), V(R[3][i + 1]), V(R[2][i + 1]), V(R[2][i]))
        t = lambda u, v: a.lerp(b, u).lerp(d.lerp(c, u), v) + V((.02, 0, 0))
        q = [t(.3, .08), t(.3 + w, .08), t(.3 + w * .75, l * .55), t(.3 + w * .45, l)]
        q = [V((s * p.x, p.y, p.z)) for p in q]; m.face(q if s < 0 else q[::-1], RU)
dz = lambda s: DK + sheer(s) * .92
# Deckhouse and wheelhouse, every window plated over but one
z0 = DK - .02
m.loft(chamfered(-1.95, 1.95, 2.4, 9.4, (.4, .4, .2, .2)), [(0, z0), (0, 3.25), (.12, 3.3), (.12, 3.42), (0, 3.46)], K, D)
wh0, wh1 = chamfered(-1.7, 1.7, 2.7, 5.6, (.55, .55, 0, 0)), chamfered(-1.8, 1.8, 2.5, 5.7, (.58, .58, 0, 0))
m.loft(wh0, [(0, 3.46), (0, 4.3)], K); m.rings([(wh0, 4.3), (wh1, 5.35)], D); m.loft(wh1, [(0, 5.35), (.22, 5.4), (.22, 5.54), (-.2, 5.66)], K, K)
def plate(a, b, c, d, n, lit=None):
    """Row of window openings on a leaning wall; plated unless lit."""
    a, b, c, d = map(V, (a, b, c, d)); at = lambda s, t: a.lerp(b, s).lerp(d.lerp(c, s), t); nn = (b - a).cross(d - a).normalized()
    for i in range(n):
        q = [at((i + u) / n, v) for u, v in ((.14, .16), (.86, .16), (.86, .84), (.14, .84))]
        if i == lit: m.pane([p + nn * .035 for p in q])
        else: m.face([p + nn * .03 for p in q], K); e = [q[0].lerp(q[3], .5), q[1].lerp(q[2], .5)]; m.tube([e[0] + nn * .04, e[1] + nn * .04], .025, D, 3, False)
for i, n, lit in ((0, 3, None), (1, 1, None), (2, 3, None), (4, 3, None), (5, 1, None)):
    j = (i + 1) % 6; plate((*wh0[i], 4.3), (*wh0[j], 4.3), (*wh1[j], 5.35), (*wh1[i], 5.35), n, lit)
f = Frame((1.95, 6.2, 0), (0, 1, 0))  # the one lit cabin window, starboard side of the lower house
for k, u in enumerate((-2.3, -.6, 1.1)):
    m.fbox(f, u - .4, u + .4, 1.95, 2.75, 0, .05, D)
    if k == 1: m.face([f.p(u - .28, 2.06, .07), f.p(u + .28, 2.06, .07), f.p(u + .28, 2.64, .07), f.p(u - .28, 2.64, .07)], 'Light_Cabin')
    else: m.fbox(f, u - .3, u + .3, 2.05, 2.65, .05, .08, K)
f = Frame((-1.95, 6.2, 0), (0, -1, 0))
for u in (-1.8, 0, 1.8): m.fbox(f, u - .4, u + .4, 1.95, 2.75, 0, .05, D); m.fbox(f, u - .3, u + .3, 2.05, 2.65, .05, .08, K)
g = Frame((0, 2.4, 0), (1, 0, 0)); m.fbox(g, -.4, .4, z0 + .15, 2.9, 0, .07, D); m.fbox(g, .2, .28, 2.0, 2.12, .07, .12, ST)
m.railing([(-1.85, 5.8, 3.46), (-1.85, 9.3, 3.46), (1.85, 9.3, 3.46), (1.85, 5.8, 3.46)], .7, D, 1.2, .032)
m.rings([(chamfered(-.62, .62, 7.0, 8.3, (.3,) * 4), 3.44), (chamfered(-.52, .52, 7.25, 8.45, (.26,) * 4), 5.9)], K, D); m.loft(chamfered(-.56, .56, 7.18, 8.42, (.28,) * 4), [(.0, 5.1), (.05, 5.12), (.05, 5.5), (-.01, 5.52)], RU)
m.lathe((0, 7.9, 5.9), [(.24, 0), (.22, .5), (.15, .5), (.12, .1)], 8, D)

# The mast: guyed square lattice standing in the old fish hold
MY, ZB, ZT = -3.4, 1.6, 20.0
m.loft(rect(-1.5, 1.5, MY - 1.7, MY + 1.7), [(0, DK), (0, 1.75), (.08, 1.78), (.08, 1.9)], D, SL)
w = lambda z: .62 - .5 * (z - 1.9) / (19.2 - 1.9)
cn = lambda k, z: V(((1, 1, -1, -1)[k] * w(z), MY + (1, -1, -1, 1)[k] * w(z), z))
lv = [1.9]
while lv[-1] < 19.0: lv.append(min(19.2, lv[-1] + max(.62, w(lv[-1]) * 2.1)))
for k in range(4): m.tube([cn(k, 1.9), cn(k, 19.2)], .055, ST, 4, False)
for i, (a, b) in enumerate(zip(lv, lv[1:])):
    for k in range(4):
        p, q = (k, (k + 1) % 4) if i % 2 else ((k + 1) % 4, k); m.tube([cn(p, a), cn(q, b)], .03, ST, 3, False)
        if i % 2 == 0: m.tube([cn(k, b), cn((k + 1) % 4, b)], .03, ST, 3, False)
m.lathe((0, MY, 19.15), [(.14, 0), (.14, .1), (.045, .16), (.03, .85)], 6, ST)
for z, pts in ((18.6, [(-2.7, -9.0, dz(.15) + .7), (2.7, -9.0, dz(.15) + .7), (0, 11.9, DK + 2.6)]), (11.5, [(-2.95, -1.0, 2.1), (2.95, -1.0, 2.1), (-2.7, -8.0, 2.6), (2.7, -8.0, 2.6)])):
    for p in pts: m.tube([(0, MY, z), p], .022, K, 3, False)
# Yards, stacked dipoles and long-wire aerials
for z, l, a in ((17.6, 1.5, .5), (16.4, 1.9, -.35), (14.4, 1.3, 1.2)):
    d = V((math.cos(a), math.sin(a), 0)); s = Z.cross(d); o = V((0, MY, z)); m.tube([o - d * .2, o + d * l * 1.5], .035, ST, 4, False)
    for k in range(6): h = .52 - k * .05; p = o + d * (.4 + k * l * .2); m.tube([p - s * h, p + s * h], .02, ST, 3, False)
for x in (-1, 1): m.tube([(x * .2, MY, 13.0), (x * 1.5, MY, 13.0)], .035, ST, 4, False); m.tube([(x * 1.5, MY, 12.1), (x * 1.5, MY, 14.5)], .03, K, 5, False)


def dish(c, aim, r, foot=None, mat=SL):
    c, aim = V(c), V(aim).normalized(); pr = [(r * t, r * .4 * t * t) for t in (0, .4, .75, 1)]
    m.lathe(c, [(p, h - .05) for p, h in pr], 14, D, aim, curved=True); m.lathe(c, pr[::-1], 14, mat, aim, curved=True); m.lathe(c, [(r, r * .4 - .05), (r + .03, r * .4 - .02), (r, r * .4)], 14, K, aim)
    e1 = Z.cross(aim).normalized(); e2 = aim.cross(e1); tip = c + aim * r * .9
    for k in range(3): t = k * 2.094 + 1.57; m.tube([c + (e1 * math.cos(t) + e2 * math.sin(t)) * r * .85 + aim * r * .29, tip], .022, K, 3, False)
    m.lathe(tip - aim * .1, [(0, 0), (.09, 0), (.07, .16), (0, .2)], 6, K, aim); m.lathe(c - aim * .32, [(0, 0), (.18, .02), (.2, .28)], 8, K, aim)
    if foot: m.tube([V(foot), c - aim * .2], .09, K, 6)


dish((.75, MY - .1, 8.6), (.75, -.6, .15), .72, (.35, MY, 8.4)); dish((-.7, MY - .2, 10.3), (-.8, -.5, .2), .55, (-.3, MY, 10.1))
dish((-.75, 4.6, 6.75), (-.5, -.75, .5), .95, (-.75, 4.7, 5.6)); dish((.9, 3.6, 6.3), (.7, -.6, .55), .6, (.9, 3.7, 5.6)); dish((0, 10.6, 4.55), (.55, .35, .75), 1.15, (0, 10.6, 2.9))
for x, y, h in ((1.4, 5.2, 3.2), (-1.5, 5.3, 2.6), (.2, 5.4, 4.2)): m.lathe((x, y, 5.6), [(.07, 0), (.05, .25), (.03, .3), (.015, h)], 5, K)
# Stern gallows, net drum, covered gear, bow
for s in (-1, 1): m.tube(fillet([(s * 2.1, 11.4, DK), (s * 1.7, 11.3, 4.0), (0, 11.3, 4.0)], .3, 2), .12, D, 6)
m.box(-.9, .9, 10.1, 11.1, DK, 2.0, D); m.lathe((0, 10.6, 2.0), [(.55, 0), (.4, .15), (.25, .9)], 10, K)
m.lathe((-1.0, .9, DK + .62), [(0, 0), (.55, 0), (.55, .1), (.32, .1), (.36, .5), (.32, .9), (.32, 1.9), (.55, 1.9), (.55, 2.0), (0, 2.0)], 12, D, (1, 0, 0))
for x, y, wx, wy, h in ((0, -8.0, 2.4, 1.8, 1.05), (1.5, -.3, .9, 1.3, .8), (-1.6, -5.9, .8, 1.4, .7)):  # tarpaulins over crates
    zz = dz(min(1, (y + 13) / 26)) - .05
    m.rings([(rect(x - wx / 2 - .08, x + wx / 2 + .08, y - wy / 2 - .08, y + wy / 2 + .08), zz), (rect(x - wx / 2, x + wx / 2, y - wy / 2, y + wy / 2), zz + h * .85), (rect(x - wx * .4, x + wx * .4, y - wy * .3, y + wy * .3), zz + h)], D, D)
    m.tube([(x - wx / 2 - .1, y, zz + .1), (x - wx / 2 - .02, y, zz + h * .86), (x, y, zz + h + .03), (x + wx / 2 + .02, y, zz + h * .86), (x + wx / 2 + .1, y, zz + .1)], .03, K, 4, False)
m.lathe((-.5, -10.2, 2.65), [(0, 0), (.3, 0), (.3, .1), (.18, .1), (.18, .9), (.3, .9), (.3, 1.0), (0, 1.0)], 9, D, (1, 0, 0))
m.tube([(-.75, -11.75, 2.5), (-1.1, -12.7, .9), (-1.35, -13.0, -.6)], .055, ST, 4, False)  # anchor chain to the water
for s in (-1, 1):
    for y in (-6.5, -1.5, 6.0): m.lathe((s * 3.12, y, 1.0), [(.16, 0), (.36, .02), (.36, .18), (.16, .2)], 9, K, (s, 0, 0))  # tyre fenders
# Cables from the mast into the house
m.tube([(.2, MY + .5, 6.0), (.5, -.6, 4.6), (.9, 2.6, 5.5)], .05, K, 4, False); m.tube([(-.2, MY + .5, 5.2), (-.5, -.8, 3.6), (-.9, 2.5, 4.2)], .05, K, 4, False)
# A few dim red lamps
for c, r in (((0, MY, 7.55), .13), ((0, MY, 13.6), .12), ((0, MY, 19.82), .11), ((0, 11.3, 4.12), .11), ((0, -12.35, dz(.02) + .85), .1)):
    m.lathe((c[0], c[1], c[2] - .02), [(r * .7, 0), (r, r * .5), (r, r * 1.2), (0, .2)], 7, 'Light_Red', smooth=False)
m.tube([(0, -12.35, dz(.02)), (0, -12.35, dz(.02) + .85)], .04, K, 4, False)
m.export()
