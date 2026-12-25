"""Traffic: a saloon, a delivery van, a box truck and a city bus. The front faces -y, wheels stand on z = 0.
The body is one skin: rings around the car from sill to belt line, with the wheel arches cut into the lowest ones.
Clip 'Roll': one turn of the wheels; the game plays it by how far a car has driven. Names ending in -lite are for slow phones.
blender -b --factory-startup -P art/props/cars.py -- [name ...] [--look]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_props import *


class Car(Prop):
    """w half width, y0 front and y1 back end, axles and wheel radius, sill height."""
    def __init__(self, name, w, y0, y1, axles, r, sill, nose=.2, tail=.16, lite=False):
        super().__init__(name); self.w, self.y0, self.y1, self.axles, self.r, self.sill, self.lite = w, y0, y1, axles, r, sill, lite
        n = 2 if lite else 4; R = r * 1.2; self.arch = R; side = set()
        for a in axles:
            for i in range((4 if lite else 8) + 1): t = math.pi * i / (4 if lite else 8); side.add(round(a - R * math.cos(t), 4))
        ys = sorted(side); full = [y0 + nose] + [y for y in ys if y0 + nose + .02 < y < y1 - tail - .02] + [y1 - tail]
        # outline of the right half, front middle to back middle: corner, side, corner. Each point keeps its place on every ring.
        f = [(0.0, y0)] + ([] if lite else [(.5, y0 + .012)]) + [(1 - .3 * (1 - math.sin(t)), y0 + nose * (1 - math.cos(t)) + .02) for t in (math.pi / 2 * i / n for i in range(n))]
        b = [(1 - .24 * (1 - math.sin(t)), y1 - tail * (1 - math.cos(t)) - .015) for t in (math.pi / 2 * i / n for i in reversed(range(n)))] + ([] if lite else [(.5, y1 - .01)]) + [(0.0, y1)]
        self.plan = f + [(1.0, y) for y in full] + b

    def low(self, y):
        """Lower edge of the skin: the sill, or the wheel arch over an axle."""
        for a in self.axles:
            if abs(y - a) <= self.arch + 1e-4: return max(self.sill, self.r + math.sqrt(max(0, self.arch ** 2 - (y - a) ** 2)) * .98)
        return self.sill

    def ring(self, k, z, inset=0.0, squeeze=1.0, shift=(0, 0)):
        """One ring of the body: k = width factor, z = height (number or function of y), inset pulls the ends in."""
        c = (self.y0 + self.y1) / 2; h = (self.y1 - self.y0) / 2; out = []
        for x, y in self.plan:
            t = (y - c) / h; yy = c + t * (h - inset) + (shift[0] if t < 0 else shift[1]) * abs(t) ** 6; out.append((x * self.w * k, yy, z(y) if callable(z) else z))
        return out

    def skin(self, rings, mat, limit=42):
        with self.soft(limit):
            for a, b in zip(rings, rings[1:]):
                for i in range(len(a) - 1):
                    q = [a[i], a[i + 1], b[i + 1], b[i]]
                    if min(p[2] for p in q[2:]) - max(p[2] for p in q[:2]) < -.2: continue
                    self.face(q, mat); self.face([(-x, y, z) for x, y, z in reversed(q)], mat)

    def lid(self, ring, mat, limit=42, crown=.0, cols=1):
        """Closes a ring across the car, with a slight rise in the middle."""
        with self.soft(limit):
            for (x0, y0, z0), (x1, y1, z1) in zip(ring, ring[1:]):
                if abs(x0) < 1e-6 and abs(x1) < 1e-6: continue
                P = lambda x, y, z, s: (x * s, y, z + crown * (1 - s * s) * min(1, x / self.w * 1.4))
                S = [1, 0, -1] if not self.lite else [1, -1]
                for u, v in zip(S, S[1:]): self.face([P(x0, y0, z0, v), P(x0, y0, z0, u), P(x1, y1, z1, u), P(x1, y1, z1, v)], mat)

    def wells(self):
        for a in self.axles:
            for s in (-1, 1):  # dark lining behind the wheel and a rolled lip around the opening
                n = 4 if self.lite else 8; T = [math.pi * i / n for i in range(n + 1)]; P = [(a - self.arch * math.cos(t), max(self.sill, self.r + self.arch * .98 * math.sin(t))) for t in T]; x0, x1 = s * (self.w - .2), s * (self.w - .004)
                self.face([(x0, y, z) for y, z in P] if s < 0 else [(x0, y, z) for y, z in P][::-1], 'Black')
                for (p, q), (u, v) in zip(P, P[1:]):
                    g = [(x0, p, q), (x1, p, q), (x1, u, v), (x0, u, v)]; self.face(g if s < 0 else g[::-1], 'Black')
                    if not self.lite: f = lambda y, z, k: (s * (self.w + .012 * (k == 1)), a + (y - a) * (1 + .1 * k), self.r + (z - self.r) * (1 + .1 * k) if z > self.sill + .001 else z); g = [f(p, q, 0), f(p, q, 1), f(u, v, 1), f(u, v, 0)]; self.face(g if s > 0 else g[::-1], 'Paint')

    def wheels(self, width=.13, hub='Chrome'):
        r = self.r; n = 10 if self.lite else 14
        for i, a in enumerate(self.axles):
            c = (0, a, r)
            with self.part(f'axle{i}', c):
                for s in (-1, 1):
                    x = s * (self.w - .012 - width); o = V((x, a, r)); ax = V((s, 0, 0))
                    with self.soft(35): self.lathe(o, [(r * .62, 0), (r * .94, 0), (r, .02), (r, width - .02), (r * .94, width), (r * .7, width - .004)], n, 'Rubber', ax, smooth=False)
                    if self.lite: self.lathe(o, [(r * .7, width - .004), (r * .6, width - .03), (0, width - .015)], 8, hub, ax, smooth=False); continue
                    self.lathe(o, [(r * .7, width - .004), (r * .66, width + .004), (r * .6, width - .006), (r * .56, width - .05), (0, width - .05)], n, hub, ax, smooth=False)
                    e1, e2 = V((0, 1, 0)), V((0, 0, 1))
                    for k in range(5):
                        t = TAU * k / 5; d, q = e1 * math.cos(t) + e2 * math.sin(t), e2 * math.cos(t) - e1 * math.sin(t); f = lambda u, v, h: o + d * r * u + q * r * v + ax * h
                        g = [f(.12, -.1, width - .008), f(.6, -.075, width - .014), f(.6, .075, width - .014), f(.12, .1, width - .008)]; self.face(g if s > 0 else g[::-1], hub)
                        for e in (-1, 1): h = [f(.12, e * .1, width - .008), f(.6, e * .075, width - .014), f(.6, e * .085, width - .05), f(.12, e * .12, width - .05)]; self.face(h if e * s < 0 else h[::-1], hub)
                    self.lathe(o, [(r * .2, width - .03), (r * .17, width + .006), (0, width + .01)], 8, hub, ax, smooth=False)
            self.key(f'axle{i}', 'Roll', 0, rot=(0, 0, 0), ease='LINEAR'); self.key(f'axle{i}', 'Roll', 32, rot=(360, 0, 0), ease='LINEAR')

    def seam(self, pts, x, w=.006, mat='Black'):
        """Thin dark joint drawn on the side at (y, z) points; x(y, z) is the width of the body there."""
        for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
            d = V((0, y1 - y0, z1 - z0)).normalized() * w; n = V((0, -d.z, d.y))
            for s in (-1, 1):
                q = [V((s * (x(y, z) + .006), y, z)) + k * n * .5 for y, z, k in ((y0, z0, -1), (y1, z1, -1), (y1, z1, 1), (y0, z0, 1))]; self.face(q if s * ((q[1] - q[0]).cross(q[2] - q[0])).x > 0 else q[::-1], mat)

    def cabin(self, A, B, sides, mat='Paint', front=True, back=True, pillar=.05, gap=.02, crown=.02, roof=True, top=None):
        """Glasshouse between two rectangles (half width, front y, back y, z): glass set in painted posts. sides: (from, to) shares of the length."""
        (wa, fa, ba, za), (wb, fb, bb, zb) = A, B; Q = lambda t: (V((wa, fa, za)).lerp(V((wb, fb, zb)), t), V((wa, ba, za)).lerp(V((wb, bb, zb)), t))
        fl, fh = Q(0)[0], Q(1)[0]; bl, bh = Q(0)[1], Q(1)[1]; m = lambda p, s: V((p.x * s, p.y, p.z))
        def panel(a, b, c, d, wins, lo=.07, hi=.9, glass='Glass'):
            """a b low, c d high; wins as shares along the panel"""
            n = (b - a).cross(d - a).normalized(); g = lambda u, v, o=0: a.lerp(b, u).lerp(d.lerp(c, u), v) + n * o; cuts = [0] + [t for w in wins for t in w] + [1]
            for i in range(0, len(cuts), 2): self.face([g(cuts[i], 0), g(cuts[i + 1], 0), g(cuts[i + 1], 1), g(cuts[i], 1)], mat)
            for u0, u1 in wins:
                self.face([g(u0, 0), g(u1, 0), g(u1, lo), g(u0, lo)], mat); self.face([g(u0, hi), g(u1, hi), g(u1, 1), g(u0, 1)], mat); q = [(u0, lo), (u1, lo), (u1, hi), (u0, hi)]
                self.face([g(u, v, -.016) for u, v in q], glass)
                if self.lite: continue
                for (p, r_), (s_, t) in zip(q, q[1:] + q[:1]): self.face([g(p, r_), g(p, r_, -.016), g(s_, t, -.016), g(s_, t)][::-1], 'Black')
            return g
        for s in (-1, 1):
            a, b, c, d = (m(fl, s), m(bl, s), m(bh, s), m(fh, s)); w = sides
            panel(*((a, b, c, d) if s > 0 else (b, a, d, c)), w if s > 0 else [(1 - v, 1 - u) for u, v in reversed(w)])
        if front: panel(m(fl, -1), fl, fh, m(fh, -1), [(pillar, 1 - pillar)], .05, .93)
        if back: panel(bl, m(bl, -1), m(bh, -1), bh, [(pillar * 1.6, 1 - pillar * 1.6)], .16, .88)
        if roof:
            with self.soft(60):
                e = .035; R0 = [V((wb, fb, zb)), V((wb, bb, zb)), V((-wb, bb, zb)), V((-wb, fb, zb))]; R1 = [V((wb - e, fb + e, zb + e * .7)), V((wb - e, bb - e, zb + e * .7)), V((-wb + e, bb - e, zb + e * .7)), V((-wb + e, fb + e, zb + e * .7))]
                for i in range(4): j = (i + 1) % 4; self.face([R0[i], R0[j], R1[j], R1[i]], mat)
                c = V((0, (fb + bb) / 2, zb + e * .7 + crown))
                if self.lite: self.face(R1, mat)
                else:
                    I = [p.lerp(c, .45) + Z * crown * .5 for p in R1]
                    for i in range(4): j = (i + 1) % 4; self.face([R1[i], R1[j], I[j], I[i]], mat)
                    self.face(I, mat)

    def lamps(self, x, z, r, ty, tz, tw, th, fy=None, round_=True):
        fy = self.y0 if fy is None else fy
        for s in (-1, 1):
            c = V((s * x, fy, z)); d = V((0, -1, 0))
            if round_:
                self.lathe(c + d * -.03, [(r * 1.22, 0), (r * 1.22, .04), (r * 1.0, .05), (r, .035)], 8 if self.lite else 12, 'Chrome', d, smooth=False)
                with self.soft(60): self.lathe(c, [(r, .008), (r * .7, .022), (0, .03)], 8 if self.lite else 12, 'Head', d, smooth=False)
            else: self.cube(c, (r * 2.4, .05, r * 1.5), 'Chrome', skip='k'); self.cube(c + d * .01, (r * 2.05, .05, r * 1.1), 'Head', skip='k')
            self.cube((s * tw, ty, tz), (.075, .04, th), 'Tail', skip='f'); self.cube((s * tw, ty - .006, tz), (.1, .04, th + .03), 'Chrome', skip='f')
            if not self.lite: self.cube((s * (x + .02), fy + .01, z - r * 1.9), (.06, .04, .03), 'Hivis', skip='k')

    def bumper(self, y, z, w, mat='Chrome', out=.035, h=.05):
        s = -1 if y < 0 else 1; P = [(-w, y - s * .12, z), (-w * .96, y - s * .01, z), (-w * .7, y + s * out, z), (w * .7, y + s * out, z), (w * .96, y - s * .01, z), (w, y - s * .12, z)]
        for a, b in zip(P, P[1:]): self.bar(a, b, .03, h, mat, caps=not self.lite)

    def plate(self, y, z, w=.17):
        self.cube((0, y, z), (w, .016, .055), 'Plate')
        if not self.lite: s = -1 if y < 0 else 1; [self.cube((-.05 + i * .033, y + s * .009, z), (.018, .004, .03), 'Black') for i in range(4)]


def skin_x(m, table):
    """Half width of the body at a height, from the ring table [(factor, z)]."""
    def x(y, z):
        for (k0, z0), (k1, z1) in zip(table, table[1:]):
            if z <= z1: return m.w * (k0 + (k1 - k0) * max(0, (z - z0) / (z1 - z0)))
        return m.w * table[-1][0]
    return x


def saloon(lite):
    m = Car('car-1' + ('-lite' if lite else ''), .43, -.93, .93, (-.58, .57), .152, .13, .2, .17, lite)
    # belt line runs level, dips over the bonnet and the boot
    top = lambda y: .47 + .0 * y - .075 * max(0, (-.5 - y) / .43) ** 2 - .05 * max(0, (y - .55) / .38) ** 2
    mix = lambda t: (lambda y: m.low(y) + (top(y) - .035 - m.low(y)) * t); T = [(.955, .13), (.995, .24), (1.0, .337), (.972, .44), (.91, .47)]
    R = [m.ring(.955, m.low, .03), m.ring(.995, mix(.36), .0), m.ring(1.0, mix(.68), -.004), m.ring(.972, lambda y: top(y) - .03, .012), m.ring(.91, top, .05)]
    m.skin(R, 'Paint'); m.lid(R[-1], 'Paint', crown=.022); m.wells(); m.wheels()
    m.face([(-.4, .9, .135), (.4, .9, .135), (.4, -.9, .135), (-.4, -.9, .135)], 'Black')
    m.cabin((.375, -.44, .68, .465), (.292, -.13, .42, .685), [(.12, .43), (.47, .80)] if not lite else [(.12, .8)], pillar=.05)
    m.lamps(.3, .315, .055, .915, .33, .3, .07); m.bumper(-.945, .2, .41); m.bumper(.945, .2, .41); m.plate(-.99, .2); m.plate(.94, .315)
    # grille: chrome frame with bars
    m.cube((0, -.925, .315), (.36, .04, .1), 'Chrome', skip='k'); m.cube((0, -.93, .315), (.33, .04, .076), 'Black', skip='k')
    if not lite:
        for i in range(9): m.cube((-.144 + i * .036, -.945, .315), (.01, .02, .076), 'Chrome', skip='ktb')
        x = skin_x(m, T); m.seam([(-.31, .24), (-.31, .337), (-.30, .43)], x); m.seam([(.1, .15), (.1, .24), (.1, .337), (.1, .43)], x); m.seam([(.4, .42), (.37, .33), (.33, .25)], x); m.seam([(-.31, .165), (.32, .165)], x, .008)
        for s in (-1, 1):
            for y in (.0, .33): m.cube((s * (x(y, .39) + .008), y, .388), (.02, .07, .014), 'Chrome')
            m.bar((s * .36, -.36, .5), (s * .455, -.37, .53), .02, .015, 'Chrome'); m.cube((s * .475, -.375, .54), (.055, .03, .045), 'Paint', ch=.008); m.cube((s * .475, -.358, .54), (.045, .008, .034), 'Glass')
            m.bar((s * .42, -.3, .245), (s * .435, .32, .245), .012, .018, 'Chrome', caps=False)
            m.tube([(s * .1, -.435, .485), (s * .02, -.37, .515), (s * -.06, -.3, .56)], .006, 'Black', 3)
        for x0 in (-.17, .17): m.bar((x0, -.86, .434), (x0 * 1.15, -.5, .49), .009, .008, 'Black', caps=False)
        m.bar((-.27, .72, .473), (.27, .72, .473), .009, .01, 'Black', caps=False); m.tube([(-.25, .93, .16), (-.25, .985, .155)], .02, 'Chrome', 6); m.tube([(-.2, .35, .7), (-.22, .5, .9)], .005, 'Black', 3)
        m.cube((0, -.86, .44), (.03, .05, .02), 'Chrome', ch=.006)
    m.tint = {'Paint': '#a8543f'}; m.views = [(38, 18, None, 0, 'dusk'), (215, 26, None, 0, 'day'), (90, 4, None, 0, 'day')]; m.export(reach=.35, power=.7, rays=20)


def van(lite):
    m = Car('car-2' + ('-lite' if lite else ''), .43, -1.03, 1.03, (-.66, .62), .16, .14, .2, .07, lite)
    top = lambda y: .56 - .13 * max(0, (-.62 - y) / .4) ** 1.6; mix = lambda t: (lambda y: m.low(y) + (top(y) - .035 - m.low(y)) * t)
    R = [m.ring(.955, m.low, .03), m.ring(.995, mix(.36), 0), m.ring(1.0, mix(.7), -.004), m.ring(.985, lambda y: top(y) - .03, .008), m.ring(.94, top, .03)]; m.skin(R, 'Paint'); m.lid(R[-1], 'Paint', crown=.02)
    m.wells(); m.wheels(hub='White' if not lite else 'Chrome'); m.face([(-.4, 1.0, .145), (.4, 1.0, .145), (.4, -1.0, .145), (-.4, -1.0, .145)], 'Black')
    m.cabin((.405, -.74, .99, .55), (.352, -.46, .95, .965), [(.09, .3)], pillar=.05, crown=.03)
    x = skin_x(m, [(.955, .14), (.995, .28), (1, .42), (.985, .52), (.94, .555)]); m.lamps(.31, .335, .058, 1.03, .42, .36, .15); m.bumper(-1.05, .2, .42, 'Dark', .03, .07); m.bumper(1.04, .2, .42, 'Dark', .02, .07); m.plate(-1.085, .2); m.plate(1.045, .33)
    m.cube((0, -1.015, .345), (.4, .05, .09), 'Black', skip='k')
    # painted band with a parcel sign along the side
    for s in (-1, 1):
        f = Frame((s * .478, .36, 0), (0, s, 0)); f.v = V((-s * .13, 0, 1)).normalized(); f.n = f.u.cross(f.v)
        m.fbox(f, -.5, .5, .64, .9, .0, .008, 'White'); m.fbox(f, -.46, .46, .67, .685, .008, .012, 'Red')
        if not lite:
            m.fbox(f, -.16, .1, .72, .86, .008, .02, 'Ochre'); m.fbox(f, -.05, -.02, .72, .86, .02, .024, 'Red'); m.fbox(f, .16, .38, .81, .835, .008, .014, 'Navy'); m.fbox(f, .16, .3, .755, .775, .008, .014, 'Navy')
            m.bar((s * .395, -.7, .57), (s * .475, -.72, .6), .02, .015, 'Black'); m.cube((s * .49, -.72, .63), (.05, .035, .1), 'Black', ch=.01); m.cube((s * .49, -.7, .63), (.04, .008, .08), 'Glass'); m.cube((s * (x(0, .5) + .006), -.24, .5), (.02, .08, .018), 'Black')
            m.bar((s * .44, -.15, .3), (s * .44, .95 - .7, .3), .012, .03, 'Black', caps=False)
            m.tube([(s * .3, -.4, 1.03), (s * .3, .85, 1.03)], .013, 'Zinc', 4); [m.tube([(s * .3, y, .98), (s * .3, y, 1.03)], .012, 'Zinc', 3, False) for y in (-.35, .2, .8)]
    if not lite:
        m.seam([(-.43, .28), (-.44, .42), (-.43, .54)], x); m.seam([(-.12, .16), (-.12, .28), (-.12, .42), (-.12, .54)], x)
        for i in range(8): m.cube((-.175 + i * .05, -1.03, .345), (.012, .03, .085), 'Chrome', skip='ktb')
        for y in (-.2, .15, .5): m.bar((-.3, y, 1.03), (.3, y, 1.03), .02, .012, 'Zinc', caps=False)
        for q in (-.02, .1, .22): m.bar((q, -.5, 1.05), (q, .95, 1.05), .07, .02, 'Zinc')  # ladder and pipes on the rack
        for y in [-.4 + i * .16 for i in range(9)]: m.bar((-.02, y, 1.05), (.1, y, 1.05), .02, .014, 'Zinc', caps=False)
        f = Frame((0, 1.03, 0), (-1, 0, 0)); m.fbox(f, -.006, .006, .2, .55, 0, .006, 'Black'); m.fbox(f, .03, .05, .36, .46, 0, .025, 'Chrome'); [m.fbox(f, s * .4 - .015, s * .4 + .015, z, z + .05, -.01, .015, 'Black') for s in (-1, 1) for z in (.27, .48)]
        for s in (-1, 1): m.tube([(s * .12, -.735, .57), (s * .03, -.66, .67), (s * -.05, -.6, .74)], .006, 'Black', 3)
    m.tint = {'Paint': '#3f5a6b'}; m.views = [(38, 18, None, 0, 'dusk'), (215, 26, None, 0, 'day')]; m.export(reach=.35, power=.7, rays=20)


def truck(lite):
    m = Car('car-3' + ('-lite' if lite else ''), .42, -1.33, -.56, (-.95,), .178, .2, .14, .03, lite)
    top = lambda y: .58 - .09 * max(0, (-1.1 - y) / .25) ** 1.5; mix = lambda t: (lambda y: m.low(y) + (top(y) - .035 - m.low(y)) * t)
    R = [m.ring(.96, m.low, .02), m.ring(1.0, mix(.4), 0), m.ring(1.0, mix(.75), 0), m.ring(.985, lambda y: top(y) - .03, .008), m.ring(.94, top, .03)]; m.skin(R, 'Paint'); m.lid(R[-1], 'Paint'); m.wells()
    m.cabin((.396, -1.22, -.585, .57), (.345, -1.07, -.62, .955), [(.1, .74)], pillar=.045, crown=.02)
    # chassis, tanks, mudguards
    for s in (-1, 1): m.bar((s * .2, -1.2, .27), (s * .2, 1.32, .27), .06, .09, 'Dark'); m.lathe((s * .28, -.32, .25), [(0, 0), (.085, .0), (.085, .34), (0, .34)], 8, 'Chrome', (0, 1, 0), smooth=False)
    m.axles = (-.95, .82); m.wheels(.14, 'White' if not lite else 'Chrome')
    # box body: ribbed panels, rounded top rail, corner posts, roller door
    x0, y0, y1, z0, z1 = .44, -.52, 1.34, .36, 1.34; m.box(-x0, x0, y0, y1, z0, z1, 'White', '')
    for s in (-1, 1):
        f = Frame((s * x0, (y0 + y1) / 2, 0), (0, s, 0)); L = (y1 - y0) / 2; m.fbox(f, -L, L, z1 - .06, z1 + .012, 0, .018, 'Chrome'); m.fbox(f, -L, L, z0 - .02, z0 + .06, 0, .018, 'Paint'); [m.fbox(f, u, u + .05, z0 + .06, z1 - .06, 0, .018, 'Chrome', 'tb') for u in (-L, L - .05)]
        m.fbox(f, -L + .12, L - .12, .52, .7, .0, .012, 'Paint')
        if not lite:
            for i in range(9): u = -L + .16 + i * .19; m.fbox(f, u, u + .02, .72, z1 - .08, 0, .01, 'Chrome', 'tb')
            m.fbox(f, -.36, .36, .86, 1.14, .01, .02, 'Paint'); m.fbox(f, -.3, -.06, .9, 1.1, .02, .03, 'White'); m.fbox(f, .0, .3, 1.03, 1.07, .02, .028, 'White'); m.fbox(f, .0, .22, .93, .97, .02, .028, 'White')
            m.fbox(f, -.55, .2, .2, .3, -.03, -.01, 'Zinc', ''); [m.fbox(f, u, u + .05, z0 + .0, z0 + .03, .018, .026, 'Hivis') for u in (-.8, -.3, .2, .7)]
            m.tube([(s * .35, -1.12, .7), (s * .5, -1.215, .7)], .012, 'Black', 4); m.tube([(s * .35, -1.12, .76), (s * .5, -1.215, .76)], .012, 'Black', 4); m.cube((s * .505, -1.22, .72), (.04, .04, .17), 'Black', ch=.01); m.cube((s * .505, -1.198, .72), (.032, .008, .14), 'Glass'); m.cube((s * .425, -.68, .5), (.02, .07, .018), 'Chrome'); m.cube((s * .37, -.72, .2), (.12, .2, .03), 'Zinc')
            a = .82; q = [V((s * .33, a - .2 * math.cos(t) * 1.12, .178 + .2 * 1.06 * math.sin(t))) for t in (math.pi * i / 6 for i in range(7))]; [m.bar(u, v, .2, .012, 'Dark', caps=False) for u, v in zip(q, q[1:])]; m.cube((s * .33, 1.07, .19), (.18, .012, .16), 'Black')
    f = Frame((0, y1, 0), (-1, 0, 0)); m.fbox(f, -.38, .38, z0 + .06, z1 - .1, .0, .01, 'Zinc')
    if not lite:
        for i in range(7): m.fbox(f, -.38, .38, z0 + .08 + i * .112, z0 + .175 + i * .112, .01, .022, 'White', 'lr')
        m.fbox(f, -.06, .06, z0 + .1, z0 + .13, .022, .045, 'Chrome'); m.fbox(f, -.4, .4, z0 - .03, z0 + .02, .0, .09, 'Dark', '')
        # wind deflector and marker lamps over the cab
        with m.soft(40): m.slab(Frame((-.3, 0, 0), (0, -1, 0)), [(.62, .98), (1.02, .98), (.9, 1.1), (.66, 1.24)], 0, .6, 'Paint') if False else m.slab(Frame((.3, 0, 0), (0, 1, 0)), [(-1.02, .99), (-.62, .99), (-.6, 1.22), (-.72, 1.18)], -.6, 0, 'Paint')
        for u in (-.24, 0, .24): m.cube((u, -1.03, 1.0), (.05, .03, .025), 'Hivis')
        for s in (-1, 1): m.tube([(s * .13, -1.225, .59), (s * .04, -1.18, .69), (s * -.05, -1.155, .76)], .006, 'Black', 3)
    m.lamps(.31, .345, .055, y1 + .01, .27, .36, .05); m.bumper(-1.35, .235, .42, 'White' if lite else 'Chrome', .02, .09); m.plate(-1.385, .235); m.plate(y1 + .04, .27) if not lite else None
    m.cube((0, -1.325, .4), (.4, .04, .12), 'Black', skip='k'); [m.cube((0, -1.34, .355 + i * .03), (.4, .03, .01), 'Chrome', skip='klr') for i in range(1 if lite else 4)]
    m.tint = {'Paint': '#2f6b66'}; m.views = [(38, 18, None, 0, 'dusk'), (215, 22, None, 0, 'day')]; m.export(reach=.35, power=.7, rays=20)


def bus(lite):
    m = Car('car-4' + ('-lite' if lite else ''), .45, -1.59, 1.59, (-1.02, .92), .17, .15, .12, .1, lite)
    mix = lambda z: (lambda y: max(m.low(y), z)); R = [m.ring(.97, m.low, .02), m.ring(1, mix(.36), 0), m.ring(1, .53, 0), m.ring(.975, .56, .01)]
    m.skin(R, 'Paint'); m.wells(); m.wheels(.14, 'Chrome'); m.face([(-.42, 1.55, .155), (.42, 1.55, .155), (.42, -1.55, .155), (-.42, -1.55, .155)], 'Black')
    R2 = [m.ring(.96, .56, .02), m.ring(.945, .93, .035)]; m.skin(R2, 'Window', 30); R3 = [m.ring(.985, .93, .0), m.ring(.985, 1.0, .0), m.ring(.93, 1.07, .035), m.ring(.75, 1.105, .16)]; m.skin(R3, 'White'); m.lid(R3[-1], 'White', crown=.02)
    for k, z in ((.985, .56), (.985, .93)):  # rims above and below the glass
        a = m.ring(k, z, 0); b = m.ring(.94, z, .03); q = (a, b) if z < .9 else (b, a); m.skin([[(x, y, zz) for x, y, zz in q[0]], [(x, y, zz + .0001) for x, y, zz in q[1]]], 'White' if z > .9 else 'Paint', 20)
    f_ = lambda s: Frame((s * .45, 0, 0), (0, s, 0))
    for s in (-1, 1):
        f = f_(s); n = 8
        for i in range(n + 1): u = -1.42 + i * 2.84 / n; m.fbox(f, u - .022, u + .022, .555, .935, -.03, .004, 'Paint', 'tb')
        m.fbox(f, -1.46, 1.46, .5, .53, 0, .014, 'White'); m.fbox(f, -1.2, 1.2, .955, .99, -.005, .006, 'Paint')
        if not lite:
            for i in range(n): u = -1.42 + (i + .5) * 2.84 / n; m.fbox(f, u - .155, u + .155, .8, .812, -.03, -.004, 'Chrome', 'lr')
            m.fbox(f, -.55, .35, .27, .46, .0, .008, 'White'); m.fbox(f, -.5, -.2, .31, .42, .008, .014, 'Ochre'); m.fbox(f, -.14, .28, .375, .4, .008, .014, 'Navy'); m.fbox(f, -.14, .16, .32, .345, .008, .014, 'Navy')
            for u, h in ((-1.24, .27), (-.76, .22), (-.6, .26), (.1, .24), (.64, .27), (1.26, .2)):  # passengers against the light
                m.face([f.p(u + a, .575 + b, -.017) for a, b in ((-.06, 0), (.06, 0), (.06, h - .13), (.035, h - .1), (-.035, h - .1), (-.06, h - .13))], 'Seat'); m.face([f.p(u + .036 * math.cos(t), .575 + h - .065 + .042 * math.sin(t), -.017) for t in (TAU * i / 7 for i in range(7))], 'Seat')
            m.bar((s * .42, -1.5, .9), (s * .52, -1.63, .86), .02, .02, 'Black'); m.cube((s * .52, -1.63, .78), (.04, .05, .15), 'Black', ch=.01)
    for y in (-1.33, .22):  # folding doors on the kerb side
        f = Frame((.45, y, 0), (0, 1, 0)); m.fbox(f, -.19, .19, .19, .92, -.01, .012, 'Chrome'); [m.fbox(f, u - .08, u + .08, .23, .89, .012, .018, 'Glass') for u in (-.09, .09)]; m.fbox(f, -.19, .19, .17, .19, -.02, .03, 'Hivis', '')
    f, k = Frame((0, -1.59, 0), (1, 0, 0)), Frame((0, 1.59, 0), (-1, 0, 0)); m.fbox(f, -.3, .3, .945, 1.02, -.04, .02, 'Black'); m.fbox(f, -.26, .26, .96, 1.005, .02, .024, 'Head'); m.fbox(f, -.008, .008, .57, .93, -.03, .006, 'Paint', 'tb')
    m.lamps(.3, .33, .055, 1.585, .4, .34, .16); m.bumper(-1.6, .215, .44, 'Chrome', .02, .08); m.bumper(1.6, .215, .44, 'Chrome', .02, .08); m.plate(-1.64, .215); m.plate(1.605, .33)
    m.fbox(f, -.16, .16, .42, .47, 0, .012, 'Chrome'); m.fbox(k, -.22, .22, .38, .5, 0, .012, 'Black')
    if not lite:
        for i in range(5): m.fbox(k, -.2, .2, .39 + i * .022, .4 + i * .022, .012, .02, 'Chrome', 'lr')
        for s in (-1, 1): m.tube([(s * .3, -1.6, .57), (s * .14, -1.6, .66), (s * .1, -1.59, .82)], .007, 'Black', 3)
    m.loft(rounded(-.26, .26, .35, 1.15, (.06,) * 4, 2), [(0, 1.1), (0, 1.17), (-.05, 1.2)], 'White', 'White'); m.loft(rounded(-.2, .2, -.95, -.55, (.05,) * 4, 2), [(0, 1.1), (0, 1.15), (-.04, 1.17)], 'Zinc', 'Zinc'); m.disc((0, .6, 1.202), .12, 8, 'Dark'); m.disc((0, .9, 1.202), .12, 8, 'Dark')
    m.tint = {'Paint': '#a8543f'}; m.views = [(38, 18, None, 0, 'dusk'), (215, 22, None, 0, 'day')]; m.export(reach=.35, power=.7, rays=20)


ALL = {'car-1': saloon, 'car-2': van, 'car-3': truck, 'car-4': bus}
want = [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')] if '--' in sys.argv else []
for k, f in ALL.items():
    for lite in (False, True):
        if not want or k + ('-lite' if lite else '') in want: f(lite)
