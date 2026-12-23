"""Bascule bridges, one half each: towers, keeper's house, rocking beams with a counterweight, and the leaf they lift.

The hinge is at the origin, the leaf reaches toward +x over the water and the shore is at -x. The road runs along x.
Clips: 'Raise' (gate arms down, then leaf, rods, beams and gears together; the game plays it by how far the bridge is up) and 'Wave' (the flag, always).
blender -b --factory-startup -P art/props/bridge.py -- [name ...] [--look]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_props import *

UP = math.degrees(1.08)  # how far a leaf opens; the game was built around this angle
# Two sizes serve all four crossings: a wider one gets the 'approach' part, a fixed piece on a pier between shore and hinge.
#         leaf, tower, arm, rear, style, paint
KINDS = {'bridge-steel': (12.5, 8.4, 6.6, 4.3, 'steel', 'Teal'), 'bridge-stone': (6, 5.7, 3.7, 3.0, 'stone', 'Navy')}
PX, YB, YL = -1.1, 3.04, 2.44  # trunnion of the beams, their plane, plane of the leaf girders


def leaf(m, L, a, paint, big):
    lite = m.lite; n = 3 if lite else max(3, round(L / 1.25)); tip = L - .06; deep = lambda x: (.98 if big else .74) - (.52 if big else .32) * min(1, x / tip) ** .8
    with m.part('leaf', (0, 0, 0)):
        # road: slab, worn wheel tracks, dashes, kerbs and plank walks
        m.box(.05, tip - .3, -1.86, 1.86, -.13, -.01, 'Asphalt', ''); x = .7
        for s in (-1, 1):
            for y in () if lite else (.72, 1.58):
                with m.toned(.82): m.box(.06, tip - .32, s * y - .11, s * y + .11, -.02, -.004, 'Asphalt', 'blrfk')
        while x + 1.1 < tip - .4: m.box(x, x + 1.1, -.065, .065, -.012, .003, 'Line', 'blrfk'); x += 2.2
        for s in (-1, 1):
            m.box(.05, tip - .06, *sorted((s * 1.86, s * 1.95)), -.13, .075, 'Trim', 'b'); k = 1 if lite else max(4, round(tip / .56)); w = (tip - .1) / k
            for i in range(k):
                with m.toned(.78 + .22 * m.rnd.random()): m.box(.05 + i * w, .05 + (i + .93) * w, *sorted((s * 1.96, s * 2.36)), .0, .05, 'Wood', 'lrb')
        # finger joint where the leaves meet, and the strip that lights up when the road is cut
        for i in range(0 if lite else 12): y = -1.8 + i * .3; m.box(tip - .32, tip - .1, y, y + .18, -.11, -.002, 'Steel', 'bkfr' if False else 'br')
        m.box(tip - .1, tip, -2.36, 2.36, -.24, .012, 'Edge', ''); m.box(tip - .28, tip - .1, -2.36, 2.36, -.3, -.12, paint, '')
        # main girders: riveted plates with a curved belly, flanges and stiffeners
        N = n * 2
        for s in (-1, 1):
            y = s * YL; P = [(i / N * tip, deep(i / N * tip)) for i in range(N + 1)]; f = Frame((0, y, 0), (1, 0, 0)); d = .035
            for (x0, h0), (x1, h1) in zip(P, P[1:]):
                q = [(x0, -h0), (x1, -h1), (x1, .1), (x0, .1)]; m.face([f.p(u, v, d) for u, v in q], paint); m.face([f.p(u, v, -d) for u, v in q][::-1], paint)
                m.bar((x0, y, -h0), (x1, y, -h1), .24, .05, paint, caps=x0 == 0)
            m.bar((0, y, .11), (tip, y, .11), .24, .05, paint); m.face([f.p(0, -P[0][1], -d), f.p(0, -P[0][1], d), f.p(0, .1, d), f.p(0, .1, -d)], paint)
            m.face([f.p(tip, -P[-1][1], d), f.p(tip, -P[-1][1], -d), f.p(tip, .1, -d), f.p(tip, .1, d)], paint)
            for i in () if lite else range(1, N, 1 if big else 2):
                x, h = P[i]
                for e in (-1, 1): m.box(x - .025, x + .025, *sorted((y + e * d, y + e * .11)), -h + .02, .09, paint, 'bt' + ('k' if e < 0 else 'f'))
            # trunnion casting at the heel
            m.lathe((.0, y - .2, -.02), [(0, 0), (.3, 0), (.34, .05), (.34, .35), (.3, .4), (0, .4)] if not lite else [(0, 0), (.32, 0), (.32, .4), (0, .4)], 6 if lite else 10, 'Iron', (0, 1, 0), smooth=False)
        # what you see from below when it stands open: floor beams, stringers and wind bracing
        for i in range(n + 1):
            x = .12 + i / n * (tip - .5); h = min(.44, deep(x) - .08)
            m.bar((x, -YL, -.13 - h / 2), (x, YL, -.13 - h / 2), .06, h, paint, caps=False)
            if lite: continue
            m.bar((x, -YL, -.13 - h), (x, YL, -.13 - h), .2, .045, paint, caps=False)
            if i < n:
                x1 = .12 + (i + 1) / n * (tip - .5)
                for e in (-1, 1): m.bar((x, -YL * e, -.16 - h), (x1, YL * e, -.16 - min(.44, deep(x1) - .08)), .09, .035, 'Steel', caps=False)
        for y in (0,) if lite else (-1.5, -.5, .5, 1.5): m.bar((.1, y, -.23), (tip - .3, y, -.23), .08, .2, paint, caps=False)
        # railings: posts, two rails and crossed bars, lamps on the last posts
        for s in (-1, 1):
            y = s * YL; k = max(2, round(tip / (2.5 if lite else 1.0))); X = [.12 + i / k * (tip - .24) for i in range(k + 1)]
            m.bar((.06, y, .8), (tip - .04, y, .8), .11, .06, 'Trim' if big else paint); m.bar((.06, y, .24), (tip - .04, y, .24), .05, .05, paint)
            for i, x in enumerate(X):
                m.bar((x, y, .12), (x, y, .86), .075, .075, paint); 0 if lite else m.cube((x, y, .88), (.12, .12, .06), paint, skip='b')
                if i < k and not lite:
                    b = X[i + 1]; c = (x + b) / 2
                    for p, q in (((x, .24), (b, .78)), ((x, .78), (b, .24))): m.bar((p[0], y, p[1]), (q[0], y, q[1]), .03, .035, paint, V((0, 0, 1)), False)
                    m.cube((c, y, .51), (.13, .06, .13), 'Brass', (0, math.pi / 4, 0))
            m.lantern((tip - .14, y, .9), .42, 'Iron', 'Signal', 4, False)
        # outriggers that carry the rods
        for s in (-1, 1):
            m.bar((a, s * (YL - .5), -.02), (a, s * (YB + .16), -.02), 1 * .26, .26, paint)
            if lite: continue
            m.bar((a - .5, s * YL, -.12), (a, s * YB, -.05), .1, .14, paint); m.bar((a + .5, s * YL, -.12), (a, s * YB, -.05), .1, .14, paint)
            m.lathe((a, s * YB - .15, 0), [(0, 0), (.1, 0), (.1, .3), (0, .3)], 8, 'Brass', (0, 1, 0), smooth=False)


def beams(m, H, a, r, paint, big):
    lite = m.lite; w = .24 if big else .18; P = V((PX, 0, H))
    with m.part('beam', P):
        for s in (-1, 1):
            y = s * YB; f = Frame((PX, y, H), (1, 0, 0)); h = .42 if big else .32
            top = [(-r - .3, .16), (-r + .4, .3), (0, h), (a * .55, h * .62), (a + .16, .11)]; low = [(-r - .3, -.16), (-r + .4, -.24), (0, -h * .75), (a * .55, -h * .45), (a + .16, -.11)]
            # built-up beam: thin web, wide flanges, stiffeners
            for i in range(4):
                q = [low[i], low[i + 1], top[i + 1], top[i]]; m.face([f.p(u, v, .04) for u, v in q], paint); m.face([f.p(u, v, -.04) for u, v in q][::-1], paint)
                for e, l in ((1, top), (-1, low)): m.bar(f.p(*l[i]), f.p(*l[i + 1]), w, .05, paint)
                for t in () if lite else (.33, .66, 1):
                    if i == 3 and t == 1: continue
                    u = lambda l: l[i][0] + (l[i + 1][0] - l[i][0]) * t, l[i][1] + (l[i + 1][1] - l[i][1]) * t
                    (x, b), (_, c) = [(l[i][0] + (l[i + 1][0] - l[i][0]) * t, l[i][1] + (l[i + 1][1] - l[i][1]) * t) for l in (low, top)]
                    m.bar(f.p(x, b), f.p(x, c), w * .9, .05, paint, V((1, 0, 0)), False)
            m.face([f.p(*low[-1], .04), f.p(*low[-1], -.04), f.p(*top[-1], -.04), f.p(*top[-1], .04)], paint)
            m.lathe((PX, y - .26, H), ([(0, 0), (.22, 0), (.22, .52), (0, .52)] if lite else [(0, 0), (.2, 0), (.24, .04), (.24, .48), (.2, .52), (0, .52)]), 6 if lite else 10, 'Brass', (0, 1, 0), smooth=False)
        # counterweight: cast concrete in steel straps, slung between the beams
        k = 1.0 if big else .72; y1 = YB - .16; x0, x1 = -r - .62 * k, -r + .72 * k; f = Frame((PX, -y1, H), (0, 1, 0))
        for i in range(5):
            u0, u1 = (i * 2 * y1 / 5 + .02, (i + 1) * 2 * y1 / 5 - .02)
            with m.toned((1, .9, .96, .88, 1)[i]): m.cube((PX - r + .05 * k, -y1 + (u0 + u1) / 2, H - .1), (1.3 * k, u1 - u0, 1.24 * k), 'Concrete', ch=.07)
        for y in () if lite else [-y1 + i * 2 * y1 / 5 for i in range(6)]:
            c = V((PX - r + .05 * k, y, H - .1)); X, Zz = .68 * k, .65 * k
            for p, q in (((-X, -Zz), (X, -Zz)), ((X, -Zz), (X, Zz)), ((X, Zz), (-X, Zz)), ((-X, Zz), (-X, -Zz))): m.bar(c + V((p[0], 0, p[1])), c + V((q[0], 0, q[1])), .12, .05, 'Iron', V((-(q[1] - p[1]), 0, q[0] - p[0])))
        for s in (-1, 1): m.box(PX - r - .3, PX - r + .4, *sorted((s * y1, s * (YB + .1))), H - .16, H + .16, paint, '')
        m.bar((PX - r + 1.3 * k, -YB, H), (PX - r + 1.3 * k, YB, H), .12, .22, paint, caps=False)
        # stay between the beams, forward of the tower
        if big: m.bar((PX + a * .4, -YB, H + .06), (PX + a * .4, YB, H + .06), .1, .2, paint, caps=False)
    with m.part('rod', (PX + a, 0, H), 'beam'):
        for s in (-1, 1):
            y = s * YB; A, B = V((PX + a, y, H)), V((a, y, 0)); d = (B - A).normalized()
            for e in (0,) if lite else (-.09, .09): m.tube([A + V((0, e, 0)) + d * .1, B + V((0, e, 0)) - d * .1], .032, 'Steel', 5)
            for t in () if lite else (.02, .34, .66, .98): c = A.lerp(B, t); m.cube(c, (.13, .3, .14), 'Iron')
            m.lathe(A - V((0, .16, 0)), [(0, 0), (.11, 0), (.11, .32), (0, .32)], 8, 'Brass', (0, 1, 0), smooth=False)


def tower_steel(m, H, s, paint):
    """Four riveted legs on a masonry foot, braced on every side, with a platform for the bearing on top."""
    c = V((PX, s * 3.42, 0)); T = H - .5
    m.loft(rect(PX - .86, PX + .86, s * 3.42 - .7, s * 3.42 + .74), [(.06, 0), (.06, .22), (0, .3), (0, .95), (.05, 1.0), (.05, 1.14), (-.05, 1.2)], 'Stone', 'Trim')
    for z in (.5, .72):
        with m.toned(.6): m.loft(rect(PX - .865, PX + .865, s * 3.42 - .705, s * 3.42 + .745), [(0, z), (0, z + .02)], 'Plinth')
    at = lambda i, z: c + V(((-1, 1, 1, -1)[i] * (.66 - .2 * (z - 1.2) / (T - 1.2)), (-1, -1, 1, 1)[i] * (.52 - .1 * (z - 1.2) / (T - 1.2)), z))
    n = 2 if m.lite else 4 if H > 7 else 3; lv = [1.2 + (T - 1.2) * (1 - (1 - i / n) ** 1.0) for i in range(n + 1)]
    for i in range(4):
        m.cube(at(i, 1.24), (.3, .3, .1), 'Iron', skip='b'); a, b = at(i, 1.2), at(i, T); sx, sy = (1, -1, -1, 1)[i], (1, 1, -1, -1)[i]
        m.bar(a, b, .15, .05, paint, V((0, 1, 0)), False); m.bar(a + V((sx * .05, sy * .05, 0)), b + V((sx * .05, sy * .05, 0)), .05, .15, paint, V((0, 1, 0)), False)
        j = (i + 1) % 4; nrm = [V((0, -1, 0)), V((1, 0, 0)), V((0, 1, 0)), V((-1, 0, 0))][i]
        for k in range(n):
            z0, z1 = lv[k], lv[k + 1]
            m.bar(at(i, z0 + .06), at(j, z1 - .02), .07, .03, paint, nrm, False); 0 if m.lite else m.bar(at(j, z0 + .06), at(i, z1 - .02), .07, .03, paint, nrm, False); m.bar(at(i, z1), at(j, z1), .1, .06, paint, nrm, False)
            for e in () if m.lite else (i, j): p = at(e, z1) + nrm * .035; q = (at(j if e == i else i, z1) - at(e, z1)).normalized(); w = q * .24; g = [p, p + w, p + w * .35 - Z * .26, p - Z * .26]; m.face(g if (g[1] - g[0]).cross(g[2] - g[0]).dot(nrm) > 0 else g[::-1], paint)
    m.box(PX - .74, PX + .74, *sorted((s * 2.76, s * 4.16)), T, T + .09, 'Steel', ''); m.box(PX - .8, PX + .8, *sorted((s * 2.72, s * 4.2)), T + .09, T + .15, paint, '')
    return T + .15


def tower_stone(m, H, s, paint):
    """Coursed masonry pier with corner stones, a blind arch toward the road and a moulded top."""
    T = H - .5; x0, x1, y0, y1 = PX - .74, PX + .74, *sorted((s * 2.74, s * 4.14)); q = rect(x0, x1, y0, y1)
    m.loft(q, [(.1, 0), (.1, .3), (.02, .42), (0, .42), (0, T - .55), (.06, T - .5), (.06, T - .36), (.16, T - .22), (.16, T - .06), (.08, T)], 'Stone', 'Trim')
    n = round((T - 1.0) / .3)
    for i in range(0, n, 2 if m.lite else 1):  # quoins, long and short
        z = .46 + i * (T - 1.05) / n; h = (T - 1.05) / n - .03
        for x, a in ((x0, 1), (x1, -1)):
            for y, b in ((y0, 1), (y1, -1)):
                u, v = (.42, .26) if i % 2 else (.26, .42)
                with m.toned(.84 + .16 * m.rnd.random()): m.box(*sorted((x - a * .035, x + a * u)), *sorted((y - b * .035, y + b * v)), z, z + h, 'Trim', '')
    for f, w in ((Frame((x0, y0, 0), (1, 0, 0)), 1.48), (Frame((x1, y0, 0), (0, 1, 0)), 1.4), (Frame((x1, y1, 0), (-1, 0, 0)), 1.48), (Frame((x0, y1, 0), (0, -1, 0)), 1.4)):
        for k in () if m.lite else range(1, n, 2):  # odd raised stones
            u = .46 + m.rnd.random() * .25; z = .46 + k * (T - 1.05) / n
            with m.toned(.8 + .2 * m.rnd.random()): m.fbox(f, u, u + .3, z, z + .24, 0, .02, 'Stone')
        c = w / 2; z = T * .46; g = [(c - .16, z), (c + .16, z), (c + .16, z + .62)] + [(c + .16 * math.cos(t), z + .62 + .16 * math.sin(t)) for t in (math.pi / 4, math.pi / 2, math.pi * .75)] + [(c - .16, z + .62)]
        m.face([f.p(u, v, .012) for u, v in g], 'Window'); m.fbox(f, c - .26, c + .26, z - .1, z, 0, .09, 'Trim')
        if m.lite: continue
        o = [(c + (u - c) * 1.5, v if v == z else v + .08) for u, v in g]
        for i in range(1, len(g)): j = (i + 1) % len(g); m.face([f.p(*g[i], .05), f.p(*o[i], .05), f.p(*o[j], .05), f.p(*g[j], .05)], 'Trim'); m.face([f.p(*o[i], 0), f.p(*o[j], 0), f.p(*o[j], .05), f.p(*o[i], .05)], 'Trim')
    return T


def keeper(m, x, y, style, paint):
    """The bridge keeper's house: masonry foot with a door, glazed lookout, copper roof, flag."""
    p = [(x + u, y + v) for u, v in ngon(8, .82)]; big = style == 'steel'; hz = 2.1 if big else 1.5
    m.loft(p, [(.08, 0), (.08, .2), (0, .28), (0, hz - .2), (.12, hz - .08), (.2, hz), (.2, hz + .08), (0, hz + .08)], 'Brick' if big else 'Stone', None)
    with m.toned(.9):
        for z in (.62, 1.02): m.loft(p, [(.0, z), (.03, z), (.03, z + .07), (0, z + .07)], 'Trim')
    Q = [V((*q, 0)) for q in p]
    for i in range(8):
        a, b = Q[i], Q[(i + 1) % 8]; f = Frame(a, b - a); w = (b - a).length; z0, z1 = hz + .08, hz + 1.2
        m.fbox(f, 0, w, z0, z0 + .36, -.02, .0, 'White', 'b'); m.face([f.p(.05, z0 + .36, -.05), f.p(w - .05, z0 + .36, -.05), f.p(w - .05, z1, -.05), f.p(.05, z1, -.05)], 'Window')
        for u in (0, w): m.fbox(f, u - .05, u + .05, z0, z1, -.06, .045, paint, 'tb')
        if m.lite: continue
        m.fbox(f, w / 2 - .018, w / 2 + .018, z0 + .36, z1, -.05, .0, paint, 'tb'); m.fbox(f, 0, w, z0 + .33, z0 + .4, -.05, .06, 'Trim'); m.fbox(f, .05, w - .05, z0 + .82, z0 + .85, -.05, .0, paint)
    z1 = hz + 1.2
    m.loft(p, [(-.1, z1 - .02), (.26, z1), (.26, z1 + .07), (.2, z1 + .1), (-.16, z1 + .34), (-.52, z1 + .72), (-.7, z1 + 1.0)], 'Copper', 'Copper')
    for i in range(0 if m.lite else 8): a = V(Q[i]) - V((x, y, 0)); a.z = 0; c = V((x, y, 0)); m.tube([c + a * 1.24 + Z * (z1 + .1), c + a * .8 + Z * (z1 + .35), c + a * .4 + Z * (z1 + .73), c + a * .16 + Z * (z1 + 1.01)], .025, 'Copper', 4, False)
    m.ball((x, y, z1 + 1.06), .09, 'Brass', 8, 5)
    f = Frame((x - .82, y + .3, 0), (0, -1, 0)); m.fbox(f, 0, .6, .02, 1.3, 0, .05, paint); m.fbox(f, .08, .52, .75, 1.18, .05, .06, 'Window'); m.fbox(f, -.08, .68, 1.3, 1.38, 0, .2, 'Trim'); m.box(x - 1.15, x - .8, y - .35, y + .35, 0, .1, 'Trim'); m.lantern(V((x - .98, y + .5, .96)), .34, 'Iron', 'Light', 5, False); m.bar((x - .8, y + .5, .97), (x - 1.0, y + .5, .97), .04, .04, 'Iron')
    # flag staff; the cloth is six strips that follow each other
    top = z1 + 3.0; m.tube([(x, y, z1 + 1.1), (x, y, top)], .026, 'White', 5); m.ball((x, y, top + .04), .05, 'Brass', 6, 4); prev = None; step, h0 = .4 if m.lite else .2, .62
    for i in range(3 if m.lite else 6):
        o = V((x + .03 + i * step, y, top - .08)); name = f'flag{i}'
        with m.part(name, o, prev):
            for j, c in enumerate(('White', paint if paint != 'Green' else 'Teal', 'White')):
                b, t = o.z - h0 * (j + 1) / 3, o.z - h0 * j / 3; q = [V((o.x, y, b)), V((o.x + step, y, b)), V((o.x + step, y, t)), V((o.x, y, t))]
                m.face([p - V((0, .006, 0)) for p in q], c); m.face([p + V((0, .006, 0)) for p in q[::-1]], c)
        for k in range(9):
            t = k / 8; m.key(name, 'Wave', k * 6, rot=(0, 1.5 * math.sin(TAU * t + 1), (7 + i * 4.5) * math.sin(TAU * t - i * .95)))
        prev = name


def make(name, lite=False):
    L, H, a, r, style, paint = KINDS[name]; big = L > 10; m = Prop(name + ('-lite' if lite else '')); m.lite = lite; m.floor = -3.2
    leaf(m, L, a, paint, big); beams(m, H, a, r, paint, big)
    for s in (-1, 1):
        t = (tower_steel if style == 'steel' else tower_stone)(m, H, s, paint)
        # bearing of the rocking beam, and the lantern beside it
        for e in (-.17, .17):
            f = Frame((PX, s * YB + e, 0), (1, 0, 0)); m.slab(f, [(-.42, t), (.42, t), (.17, H + .06), (0, H + .24), (-.17, H + .06)], -.05, .05, 'Iron')
        m.box(PX - .5, PX + .5, *sorted((s * (YB - .26), s * (YB + .26))), t, t + .07, 'Iron')
        y = s * 3.84; m.lathe((PX, y, t), [(.3, 0), (.3, .12), (.18, .22), (.13, .55), (.2, .66), (.2, .74), (0, .74)], 8, 'Trim' if style == 'stone' else paint, smooth=False); m.lantern((PX, y, t + .74), 1.3, 'Iron', 'Signal', 6)
        # gear train on the outer face of one tower
        g = (PX, s * 4.24, 1.75); rr = .56 if big else .42
        if s < 0:
         with m.part('gear', g):
            f = Frame(g, (-s, 0, 0)); n = 9 if lite else 18
            ring = [(q * math.cos(TAU * (i + e) / n), q * math.sin(TAU * (i + e) / n)) for i in range(n) for q, e in ((rr * .88, 0), (rr, .16), (rr, .42), (rr * .88, .58))]
            inner = [(rr * .7 * math.cos(math.atan2(v, u)), rr * .7 * math.sin(math.atan2(v, u))) for u, v in ring]; k = len(ring)
            for i in range(k):
                j = (i + 1) % k; A, B, C, D = ring[i], ring[j], inner[j], inner[i]; m.face([f.p(*q, .1) for q in (D, A, B, C)], 'Iron'); m.face([f.p(*A, 0), f.p(*B, 0), f.p(*B, .1), f.p(*A, .1)], 'Iron')
                if i % 2 == 0: j = (i + 2) % k; A, D = inner[i], inner[j]; m.face([f.p(*A, .1), f.p(*D, .1), f.p(*D, 0), f.p(*A, 0)], 'Iron')
            for i in range(0 if lite else 5): t5 = TAU * i / 5; m.bar(f.p(0, 0, .05), f.p(rr * .72 * math.cos(t5), rr * .72 * math.sin(t5), .05), .09, .05, 'Iron', f.n, False)
            m.lathe(f.p(0, 0, 0), [(.12, 0), (.12, .15), (.05, .19), (0, .19)], 8, 'Brass', f.n, smooth=False)
         m.lathe((g[0] + rr + .1, g[1], g[2] - .16), [(.16, 0), (.16, .12), (.05, .12), (.05, .2), (0, .2)], 9, 'Brass', (0, s, 0), smooth=False)
         m.cube((g[0] + rr + .1, s * 4.12, g[2] - .16), (.4, .3, .44), paint)
         for f, d in ((0, 0), (6, 0), (48, -400)): m.key('gear', 'Raise', f, rot=(0, d, 0))
        # gate: post, and an arm that comes down across half the road
        n = 'arm' + ('A' if s < 0 else 'B'); o = V((-.12, s * 2.62, .74)); m.lathe((-.12, s * 2.62, 0), [(.14, 0), (.14, .08), (.08, .14), (.08, .9), (.1, .94), (0, 1.0)], 8, 'White', smooth=False)
        with m.part(n, o):
            for i in range(6): m.cube(o + V((-.13, 0, .1 + i * .4)), (.05, .1 - i * .008, .4), 'Red' if i % 2 == 0 else 'White', skip='' if i == 5 else 'tb')
            m.cube(o + V((-.13, 0, -.2)), (.12, .22, .26), 'Iron'); m.lathe(o + V((-.17, 0, 2.2)), [(.07, 0), (.07, .08), (0, .1)], 6, 'Lamp', (-1, 0, 0), smooth=False)
        for f, d in ((0, 0), (12, s * 92), (16, s * 88), (48, s * 88)): m.key(n, 'Raise', f, rot=(d, 0, 0))
    # pier with cutwaters; on the short crossings it disappears into the quay
    q = [(-2.7, -5.4), (-1.7, -6.5), (-.4, -6.5), (1.35, -4.4), (1.35, 4.4), (.2, 6.4), (-.7, 7.0), (-2.0, 7.0), (-2.7, 6.2)]
    m.loft(q, [(.12, -4), (.12, -2.75), (0, -2.65), (0, -1.55), (.1, -1.48), (.1, -1.3), (-.04, -1.24)], 'Stone', 'Plinth')
    for z in (-2.3, -1.95):
        with m.toned(.55): m.loft(q, [(.004, z), (.004, z + .025)], 'Plinth')
    m.loft([(-2.7, -5.2), (-1.7, -6.3), (-.9, -6.3), (-.06, -5.2), (-.06, 5.4), (-.7, 6.75), (-2.0, 6.75), (-2.7, 6.0)], [(0, -1.24), (0, -.2), (.08, -.14), (.08, -.03)], 'Stone', 'Plinth')
    for y in (-3.9, 0, 3.9) if lite else (-3.9, -1.9, 0, 1.9, 3.9): m.tube([(1.56, y, -4), (1.56, y, -1.6)], .13, 'Wood', 6, caps=True)
    m.bar((1.68, -4.1, -2.25), (1.68, 4.1, -2.25), .14, .2, 'Wood')
    with m.part('approach'):  # the road on that pier, its kerbs and parapets
        m.box(-2.72, -.02, -1.86, 1.86, -.12, -.01, 'Asphalt', ''); m.box(-1.9, -.8, -.065, .065, -.012, .003, 'Line', 'blrfk')
        for s in (-1, 1):
            m.box(-2.72, -.02, *sorted((s * 1.86, s * 2.5)), -.12, .06, 'Trim', 'b')
            for x0, x1, y in ((-2.72, -2.1, 2.5), (-2.72, -2.1, 4.35)): m.box(x0, x1, *sorted((s * y, s * (y + .3))), -.03, .62, 'Stone', 'b'); m.box(x0 - .04, x1 + .04, *sorted((s * (y - .05), s * (y + .35))), .62, .72, 'Trim', 'b')
    # portal between the towers: lattice, arched knees, coat of arms and two road lamps
    z = H - (2.0 if big else 1.55); h = .62 if big else .46
    for x in (PX - .3, PX + .3):
        m.lattice((x, -2.74, z), (x, 2.74, z), h, 2 if lite else 6, paint, chord=.12, web=.07, depth=.08, gussets=False)
        for s in (-1, 1):
            q = [V((x, s * (2.74 - 1.1 * (1 - math.cos(t))), z - 1.1 + 1.1 * math.sin(t))) for t in (i * math.pi / 8 for i in ((0, 2, 4) if lite else range(5)))]
            for u, v in zip(q, q[1:]): m.bar(u, v, .08, .1, paint, caps=False)
    for i in range(0 if lite else 7): y = -2.74 + i * 5.48 / 6; m.bar((PX - .3, y, z + h), (PX + .3, y, z + h), .06, .05, paint, caps=False)
    for x, s in ((PX - .36, -1), (PX + .36, 1)):
        m.lathe((x, 0, z + h * .5), [(.46, 0), (.46, .07), (.38, .1), (.36, .05), (0, .05)], 7 if lite else 16, 'Brass', (s, 0, 0), smooth=False); f = Frame((x + s * .06, 0, z + h * .5), (0, s, 0))
        m.slab(f, [(-.2, .2), (-.2, -.02), (0, -.25), (.2, -.02), (.2, .2)][::-1] if False else [(0, -.25), (.2, -.02), (.2, .2), (-.2, .2), (-.2, -.02)], 0, .04, 'Red', False)
    for y in (-1.15, 1.15): m.tube([(PX, y, z), (PX, y, z - .3)], .02, 'Iron', 4); m.lathe((PX, y, z - .52), [(0, 0), (.13, .02), (.13, .08)], 8, 'Light', smooth=False); 0 if lite else m.lathe((PX, y, z - .46), [(.2, 0), (.2, .02), (.06, .16), (0, .18)], 8, 'Iron', smooth=False)
    keeper(m, -1.75, 5.35, style, paint)
    m.box(-1.6, -1.3, 4.14, 4.7, .0, .5, 'Iron', '')
    # keys: the leaf drives everything; it swings a touch too far and settles back
    for f, k in ((0, 0), (7, 0), (40, 1.03), (48, 1)):
        for n, s in (('leaf', -1), ('beam', -1), ('rod', 1)): m.key(n, 'Raise', f, rot=(0, s * UP * k, 0))
    m.views = [(28, 16, ((L * .3, 0, 2.2), L + 13), 0, 'dusk'), (40, 12, ((L * .15, 0, 4.4), L + 15), 48, 'dusk', 'Raise'), (150, 8, ((L * .3, 0, 3.6), L + 12), 48, 'day', 'Raise'), (-32, 20, ((-1, 1, 2.4), 14), 0, 'day')]
    m.export(reach=.9, power=.6, ground=None)


args = [a for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []) if not a.startswith('--')]
for k in KINDS:
    for lite in (False, True):
        if not args or k + ('-lite' if lite else '') in args: make(k, lite)
