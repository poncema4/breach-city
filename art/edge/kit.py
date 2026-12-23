"""Office-block kit: cheap relief facades, shopfronts, roofs and rooftop furniture on top of lib_edge."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mathutils import Vector
from lib_edge import B, Fr, H, TAU, Z, around, circle, offset, rect, row, spread

MAIN, TRIM, DARK, ROOF, WOOD, AWN, LEAF, METAL = 'Wall_main', 'Wall_trim', 'Wall_Dark', 'Wall_Roof', 'Wall_Timber', 'Wall_Awning', 'Wall_Leaf', 'Wall_Metal'
BASE = {'Window': '#2b3846', 'Light': '#ffd79a', MAIN: '#97604a', TRIM: '#d8c8aa', DARK: '#343b43', ROOF: '#565a5e', WOOD: '#6b5440',
        AWN: '#8f4438', LEAF: '#55704a', METAL: '#8d989f'}

_p = (1 + 5 ** 0.5) / 2
ICO_V = [Vector(v).normalized() for v in ((-1, _p, 0), (1, _p, 0), (-1, -_p, 0), (1, -_p, 0), (0, -1, _p), (0, 1, _p), (0, -1, -_p), (0, 1, -_p), (_p, 0, -1), (_p, 0, 1), (-_p, 0, -1), (-_p, 0, 1))]
ICO_F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]


class K(B):
    def __init__(self, awning=None, alias=None, **extra):
        pal = dict(BASE)
        if awning: pal[AWN] = awning
        pal.update({'Wall_' + k: v for k, v in extra.items()})
        super().__init__(pal)
        self.share, self.alias = True, alias or {}

    def _f(self, idx, mat, smooth, uv=None):
        super()._f(idx, self.alias.get(mat, mat), smooth, uv)

    # ---- walls ----------------------------------------------------------
    def walls(self, poly, fn):
        """Call fn(i, frame, length) for each side of a CCW ground polygon."""
        for i in range(len(poly)):
            a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
            e = b - a
            fn(i, Fr((*((a + b) / 2), 0), (e.y, -e.x, 0)), e.length)

    def grid(self, fr, w, z0, z1, n, rows, pier=0.3, end=None, d=0.2, sp=0.02, pm=MAIN, sm=None, nx=1, ny=1, fm=DARK, sill=None, doors=(), blank=(), dm=WOOD, top=0.0):
        """A facade of piers and spandrels with window bays between them.
        rows: (sill, head) of each storey. sp: how far spandrels sit behind the pier fronts. doors: bays with a door in the first row."""
        end = pier if end is None else end
        x0, pitch = -w / 2 + end - pier / 2, (w - 2 * end + pier) / n
        P, sm = fr.p, sm or pm
        for i in range(n + 1):  # piers; the outer faces of the end piers are the neighbouring walls
            a, c = x0 + pitch * i - pier / 2, x0 + pitch * i + pier / 2
            if i == 0: a = -w / 2
            if i == n: c = w / 2
            self.fbox(fr, a, c, z0, z1 + top, -d, 0, pm, skip='kb' + ('l' if i == 0 else '') + ('r' if i == n else '') + ('' if top else 't'))
        cuts = [z0] + [z for r in rows for z in r] + [z1]
        L, R = -w / 2 + 0.01, w / 2 - 0.01
        for i in range(0, len(cuts), 2):
            lo, hi = cuts[i], cuts[i + 1]
            if hi - lo < 0.02: continue
            self.fbox(fr, L, R, lo, hi, -d, -sp, sm, skip='klr' + ('b' if i == 0 else '') + ('t' if i == len(cuts) - 2 else ''))
        for r, (lo, hi) in enumerate(rows):
            self.face([P(L, lo, -d), P(R, lo, -d), P(R, hi, -d), P(L, hi, -d)], fm)
            for i in range(n):
                a, c = x0 + pitch * i + pier / 2, x0 + pitch * (i + 1) - pier / 2
                if sill and not (r == 0 and i in doors): self.fbox(fr, a - 0.06, c + 0.06, lo - 0.07, lo + 0.014, -sp - 0.01, 0.06, sill, skip='kb')
                if (r, i) in blank:
                    self.face([P(a, lo, -d + 0.03), P(c, lo, -d + 0.03), P(c, hi, -d + 0.03), P(a, hi, -d + 0.03)], sm); continue
                y = lo
                if r == 0 and i in doors:
                    y = lo + (hi - lo) * 0.76
                    m = (a + c) / 2; hw = min(0.5, (c - a) / 2 - 0.05)
                    for s0, s1 in ((m - hw, m - 0.015), (m + 0.015, m + hw)):
                        self.face([P(s0, z0 + 0.03, -d + 0.05), P(s1, z0 + 0.03, -d + 0.05), P(s1, y - 0.04, -d + 0.05), P(s0, y - 0.04, -d + 0.05)], dm)
                num, t = self.light(), 0.045
                for k in range(nx):
                    for q in range(ny if y == lo else 1):
                        ky = ny if y == lo else 1
                        a0, a1 = a + (c - a) * k / nx + (t if k == 0 else t / 2), a + (c - a) * (k + 1) / nx - (t if k == nx - 1 else t / 2)
                        b0, b1 = y + (hi - y) * q / ky + (t if q == 0 else t / 2), y + (hi - y) * (q + 1) / ky - (t if q == ky - 1 else t / 2)
                        self.pane([P(a0, b0, -d + 0.035), P(a1, b0, -d + 0.035), P(a1, b1, -d + 0.035), P(a0, b1, -d + 0.035)], num)
        return [x0 + pitch * (i + 0.5) for i in range(n)], pitch - pier

    def shops(self, fr, w, z1, n, doors=(), awnings=(), pier=0.34, end=None, lamps=True, pm=TRIM, z0=0.0, nx=2, depth=0.5, blank=()):
        """Street level: stall risers, big panes with a transom light, fascia, awnings and gooseneck lamps."""
        xs, bw = self.grid(fr, w, z0, z1, n, [(z0 + 0.34, z1 - 0.42)], pier=pier, end=end, d=0.26, sp=0.06, pm=pm, nx=nx, doors=doors, blank=blank)
        self.fbox(fr, -w / 2 - 0.02, w / 2 + 0.02, z1 - 0.12, z1 + 0.06, -0.1, 0.12, TRIM)
        for i, x in enumerate(xs):
            if i in awnings: self.awning(fr, x, bw + 0.2, z1 - 0.42, depth)
            elif lamps and (i in doors or i % 2 == 0) and (0, i) not in blank:
                self.fbox(fr, x - 0.05, x + 0.05, z1 - 0.38, z1 - 0.26, -0.02, 0.2, DARK); self.fbox(fr, x - 0.1, x + 0.1, z1 - 0.46, z1 - 0.36, 0.1, 0.28, 'Light', skip='')
            if i in doors: self.fbox(fr, x - 0.6, x + 0.6, z0, z0 + 0.08, -0.05, 0.32, TRIM, skip='kb')
        return xs, bw

    def awning(self, fr, x, w, z, d=0.5, mat=AWN):
        P, a, c = fr.p, x - w / 2, x + w / 2
        self.face([P(a, z - 0.42, d), P(c, z - 0.42, d), P(c, z, 0), P(a, z, 0)], mat)
        self.face([P(a, z - 0.56, d), P(c, z - 0.56, d), P(c, z - 0.42, d), P(a, z - 0.42, d)], TRIM)
        self.face([P(c, z - 0.42, d), P(a, z - 0.42, d), P(a, z - 0.03, 0), P(c, z - 0.03, 0)][::1], DARK)
        self.face([P(a, z - 0.42, d), P(a, z, 0), P(a, z - 0.42, 0)], mat); self.face([P(c, z - 0.42, d), P(c, z - 0.42, 0), P(c, z, 0)], mat)

    # ---- roofs ----------------------------------------------------------
    def roof(self, poly, z, style='deep', ph=0.45, mat=TRIM, wall=MAIN, floor=ROOF, blocks=0.0):
        """Cornice, parapet with coping and a flat roof at height z."""
        c = {'deep': [(0, z - 0.38), (0.07, z - 0.34), (0.07, z - 0.16), (0.22, z - 0.08), (0.36, z + 0.04), (0.36, z + 0.14), (0, z + 0.2)],
             'thin': [(0, z - 0.14), (0.1, z - 0.1), (0.14, z + 0.04), (0, z + 0.08)], 'none': []}[style]
        if c: self.sweep(poly, c, mat)
        if blocks: self.dentils(poly, z - 0.34, z - 0.06, 0.24, mat, blocks, 0.16)
        s = c[-1][1] if c else z
        self.sweep(poly, [(0, s), (0, z + ph)], wall)
        self.sweep(poly, [(0, z + ph), (0.05, z + ph), (0.05, z + ph + 0.1), (-0.2, z + ph + 0.1), (-0.2, z)], [mat, mat, mat, wall])
        self.fill([offset(poly, -0.2)], z, floor)

    def tank(self, x, y, z, r=0.85, h=1.35, leg=1.0):
        for sx in (-1, 1):
            for sy in (-1, 1): self.beam((x + sx * r * 0.62, y + sy * r * 0.62, z), (x + sx * r * 0.62, y + sy * r * 0.62, z + leg), 0.1, DARK)
            self.beam((x + sx * r * 0.62, y - r * 0.62, z + 0.1), (x + sx * r * 0.62, y + r * 0.62, z + leg - 0.1), 0.05, DARK)
            self.beam((x - r * 0.62, y + sx * r * 0.62, z + 0.1), (x + r * 0.62, y + sx * r * 0.62, z + leg - 0.1), 0.05, DARK)
        self.cbox(x, y, z + leg, r * 1.7, r * 1.7, 0.1, DARK, bottom=True)
        self.lathe(x, y, [(r, z + leg + 0.1), (r * 0.94, z + leg + h)], 12, WOOD)
        for k in (0.3, 0.62): self.lathe(x, y, [(r * (1.015 - 0.06 * k), z + leg + h * k), (r * (1.01 - 0.06 * k), z + leg + h * k + 0.06)], 12, DARK)
        self.lathe(x, y, [(r * 0.9, z + leg + h - 0.02), (r * 1.1, z + leg + h), (0, z + leg + h + r * 0.62)], 12, METAL, sharp=20)

    def stair(self, x, y, z, w=1.5, d=1.3, h=1.15, face=0, mat=MAIN):
        q = rect(x - w / 2, x + w / 2, y - d / 2, y + d / 2)
        self.sweep(q, [(0, z), (0, z + h), (0.08, z + h), (0.08, z + h + 0.1)], [mat, TRIM, TRIM]); self.fill([offset(q, 0.08)], z + h + 0.1, ROOF)
        n = [(0, -1), (1, 0), (0, 1), (-1, 0)][face]
        fr = Fr((x + n[0] * w / 2, y + n[1] * d / 2, 0), (*n, 0))
        self.fbox(fr, -0.3, 0.3, z, z + 0.92, 0, 0.03, DARK, skip='kb'); self.fbox(fr, -0.12, 0.12, z + 0.97, z + 1.07, 0, 0.12, 'Light')

    def unit(self, x, y, z, w=1.0, d=0.8, h=0.6):
        self.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + 0.1, z + h, METAL); self.box(x - w / 2 + 0.08, x + w / 2 - 0.08, y - d / 2 + 0.08, y + d / 2 - 0.08, z, z + 0.1, DARK, skip='bt')
        r = min(w, d) * 0.34
        self.lathe(x, y, [(r, z + h), (r, z + h + 0.07), (r * 0.8, z + h + 0.07), (r * 0.75, z + h + 0.01), (0, z + h + 0.02)], 8, DARK, sharp=20)

    def vent(self, x, y, z, h=0.55):
        self.lathe(x, y, [(0.09, z), (0.09, z + h), (0.18, z + h), (0, z + h + 0.18)], 6, METAL, sharp=20)

    def skylight(self, x, y, z, w=1.1, l=1.8, h=0.5, n=3):
        """Ridged glass lantern, ridge along y."""
        a, c, ya, yb, k = x - w / 2, x + w / 2, y - l / 2, y + l / 2, z + 0.2
        self.sweep(rect(a, c, ya, yb), [(0, z), (0, k)], TRIM)
        self.face([(a, ya, k), (c, ya, k), (x, ya, k + h)], TRIM); self.face([(c, yb, k), (a, yb, k), (x, yb, k + h)], TRIM)
        for (ex, ys) in ((c, (ya, yb)), (a, (yb, ya))):
            self.face([(ex, ys[0], k), (ex, ys[1], k), (x, ys[1], k + h), (x, ys[0], k + h)], DARK)
            nr = Vector((h * (1 if ex > x else -1), 0, w / 2)).normalized() * 0.035
            num = self.light()
            for i in range(n):
                f = lambda t, s: Vector((ex + (x - ex) * s, ys[0] + (ys[1] - ys[0]) * t, k + h * s)) + nr
                u, v = i / n + 0.02, (i + 1) / n - 0.02
                self.pane([f(u, 0.08), f(v, 0.08), f(v, 0.93), f(u, 0.93)], num)

    def antenna(self, x, y, z, h=2.4, light=True):
        self.beam((x, y, z), (x, y, z + h), 0.06, METAL)
        for k, w in ((0.62, 0.45), (0.76, 0.35), (0.9, 0.22)): self.beam((x - w, y, z + h * k), (x + w, y, z + h * k), 0.035, METAL)
        if light: self.cbox(x, y, z + h, 0.13, 0.13, 0.13, 'Light')

    def billboard(self, x, y, z, w=3.0, h=1.3, rot=0, leg=0.6):
        """Rooftop sign frame: a blank panel with lamps, on braced legs."""
        a = math.radians(rot)
        fr = Fr((x, y, z), (math.sin(a), -math.cos(a), 0))
        self.fbox(fr, -w / 2, w / 2, leg, leg + h, -0.05, 0.05, TRIM, skip=''); self.fbox(fr, -w / 2 + 0.1, w / 2 - 0.1, leg + 0.1, leg + h - 0.1, 0.05, 0.075, AWN)
        for i in range(4):
            t = -w / 2 + 0.25 + (w - 0.5) * i / 3
            self.beam(fr.p(t, 0, -0.1), fr.p(t, leg + h * 0.8, -0.1), 0.07, DARK); self.beam(fr.p(t, 0, -0.75), fr.p(t, leg + h * 0.7, -0.1), 0.05, DARK)
        for i in range(3):
            t = -w / 2 + w * (i + 0.5) / 3
            self.beam(fr.p(t, leg + h, 0), fr.p(t, leg + h + 0.12, 0.38), 0.035, DARK); self.fbox(fr, t - 0.14, t + 0.14, leg + h + 0.04, leg + h + 0.12, 0.3, 0.46, 'Light', skip='')

    def escape(self, fr, x, floors, w=2.0, d=0.62, base=None):
        """Iron fire escape: a landing per floor with rails, and flights between them."""
        P = fr.p
        for i, z in enumerate(floors):
            self.fbox(fr, x - w / 2, x + w / 2, z - 0.05, z, 0, d, DARK)
            for h in (0.24, 0.46):
                self.beam(P(x - w / 2, z + h, d), P(x + w / 2, z + h, d), 0.035, DARK)
                for s in (-1, 1): self.beam(P(x + s * w / 2, z + h, 0), P(x + s * w / 2, z + h, d), 0.035, DARK)
            for k in range(5): t = x - w / 2 + w * k / 4; self.beam(P(t, z, d), P(t, z + 0.46, d), 0.03, DARK)
            lo = floors[i - 1] if i else (base if base is not None else z - 1.0)
            s = 1 if i % 2 else -1
            for c in (d * 0.35, d * 0.8): self.beam(P(x - s * w * 0.36, lo, c), P(x + s * w * 0.3, z, c), 0.04, DARK, 0.09)
            for k in range(1, 5):
                u = k / 5; self.beam(P(x - s * w * 0.36 + s * w * 0.66 * u, lo + (z - lo) * u, d * 0.35), P(x - s * w * 0.36 + s * w * 0.66 * u, lo + (z - lo) * u, d * 0.8), 0.05, DARK, 0.02)

    # ---- plants -----------------------------------------------------------
    def blob(self, x, y, z, r, seed=0, squash=0.85, mat=LEAF, sub=0):
        """A lumpy leaf mass: an icosahedron, or one subdivision of it."""
        rnd = random.Random(seed)
        vs, fs = list(ICO_V), list(ICO_F)
        for _ in range(sub):
            mid, out = {}, []
            def m(a, b):
                k = (min(a, b), max(a, b))
                if k not in mid: vs.append(((vs[a] + vs[b]) / 2).normalized()); mid[k] = len(vs) - 1
                return mid[k]
            for a, b, c in fs:
                p, q, s = m(a, b), m(b, c), m(c, a); out += [(a, p, s), (b, q, p), (c, s, q), (p, q, s)]
            fs = out
        rot = rnd.random() * TAU
        i = len(self.v)
        for v in vs:
            k = r * rnd.uniform(0.84, 1.14)
            self.v.append(Vector((x + (v.x * math.cos(rot) - v.y * math.sin(rot)) * k, y + (v.x * math.sin(rot) + v.y * math.cos(rot)) * k, z + v.z * k * squash)))
        for f in fs: self._f([i + q for q in f], mat, True)

    def tree(self, x, y, z, h=1.6, r=0.55, seed=0):
        self.lathe(x, y, [(0.07, z), (0.045, z + h * 0.62)], 5, WOOD)
        self.blob(x, y, z + h * 0.72, r, seed); self.blob(x + r * 0.5, y - r * 0.3, z + h * 0.58, r * 0.66, seed + 1)

    def planter(self, x, y, z, w, d, seed=0, h=0.24, bush=0.26, n=None, mat=TRIM):
        self.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, mat)
        L = max(w, d); n = n or max(1, round(L / 0.62))
        for i in range(n):
            t = (i + 0.5) / n - 0.5
            self.blob(x + (w * t if w >= d else 0), y + (d * t if d > w else 0), z + h + bush * 0.35, bush, seed + i, 0.8)
