"""Modelling helpers for the core landmark buildings (headless Blender).

Every shape is written face by face into one mesh, so hidden faces are never made and the
triangle count stays predictable. Blender axes: x right, z up, the front of a building faces -y.
"""
import bpy, math, os
from mathutils import Vector as V

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Raw exports; set ART_OUT to try a model out somewhere else first.
OUT = os.environ.get('ART_OUT') or os.path.join(ROOT, 'art', 'export')
Z = V((0, 0, 1))
PALETTE = {
    'Window': '#2c3b49', 'Light': '#ffe3ae',
    'Wall_Stone': '#c6b594', 'Wall_Trim': '#e2d6bb', 'Wall_Plinth': '#8f8571', 'Wall_Brick': '#97604a',
    'Wall_Slate': '#5f7080', 'Wall_Steel': '#a9b5bd', 'Wall_Dark': '#3a4149', 'Wall_Copper': '#4b8b7a',
    'Wall_Brass': '#b8a06a', 'Wall_Ochre': '#d9913d', 'Wall_Concrete': '#8b9190', 'Wall_Pale': '#ced5d8',
    'Wall_Cream': '#ddd2b8', 'Wall_Teal': '#4d7f86', 'Wall_Rust': '#b4553a', 'Wall_Leaf': '#5c7d52', 'Wall_Frost': '#e3ebec', 'Wall_Black': '#20262c', 'Wall_Oxide': '#6b3c2d', 'Light_Cabin': '#e2a552', 'Light_Red': '#a3261a',
}


def linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


class Frame:
    """A wall plane: u runs right and v up as seen from outside, n points at the viewer."""
    def __init__(self, o, u, v=Z):
        self.o, self.u, self.v = V(o), V(u).normalized(), V(v).normalized()
        self.n = self.u.cross(self.v)

    def p(self, u, v, d=0.0):
        return self.o + self.u * u + self.v * v + self.n * d


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def chamfered(x0, x1, y0, y1, c):
    """Rectangle with cut corners; c = cut at (front-left, front-right, back-right, back-left)."""
    a, b, e, d = c
    pts = [(x0, y0 + a), (x0 + a, y0), (x1 - b, y0), (x1, y0 + b), (x1, y1 - e), (x1 - e, y1), (x0 + d, y1), (x0, y1 - d)]
    pts = pts[1:] + pts[:1]  # side 0 is the front, then front-right cut, right, ... front-left cut
    return [p for i, p in enumerate(pts) if p != pts[i - 1]]


def rounded(x0, x1, y0, y1, r, seg=4):
    """Rectangle with round corners; r = radius at (front-left, front-right, back-right, back-left), 0 for square."""
    out = []
    for (cx, cy, a0), k in zip(((x0, y0, 180), (x1, y0, 270), (x1, y1, 0), (x0, y1, 90)), r):
        if not k: out.append((cx, cy)); continue
        ox, oy = cx + (k if cx == x0 else -k), cy + (k if cy == y0 else -k)
        out += [(ox + k * math.cos(math.radians(a0 + 90 * i / seg)), oy + k * math.sin(math.radians(a0 + 90 * i / seg))) for i in range(seg + 1)]
    return out


def ngon(n, apothem, cx=0, cy=0):
    """Regular polygon with one flat side facing the front."""
    r = apothem / math.cos(math.pi / n)
    return [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in (-math.pi / 2 - math.pi / n + i * 2 * math.pi / n for i in range(n))]


def mitres(poly):
    n, out = len(poly), []
    nor = []
    for i in range(n):
        e = (V(poly[(i + 1) % n]) - V(poly[i])).normalized()
        nor.append(V((e.y, -e.x)))
    for i in range(n):
        a, b = nor[i - 1], nor[i]
        out.append((a + b) / (1 + a.dot(b)))
    return out


def offset(poly, d):
    return [tuple(V(p) + m * d) for p, m in zip(poly, mitres(poly))]


def fillet(pts, r, n=3):
    """Round the inner corners of a path."""
    pts = [V(p) for p in pts]
    out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        k = min(r, (a - b).length * .48, (c - b).length * .48)
        p, q = b + (a - b).normalized() * k, b + (c - b).normalized() * k
        for i in range(n + 1):
            t = i / n
            out.append(p * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t * t)
    return out + [pts[-1]]


class Model:
    def __init__(self, name):
        self.name, self.index, self.verts, self.faces, self.mats, self.panes = name, {}, [], [], [], 0

    # ---- faces
    def face(self, pts, mat, normals=None, uv=(0.5, 0.5)):
        ids, ns = [], []
        for i, p in enumerate(pts):
            k = tuple(round(c, 4) + 0.0 for c in p)
            if k not in self.index:
                self.index[k] = len(self.verts)
                self.verts.append(k)
            j = self.index[k]
            if j in ids:
                continue
            ids.append(j)
            ns.append(normals[i] if normals else None)
        if len(ids) < 3:
            return
        if mat not in self.mats:
            self.mats.append(mat)
        self.faces.append((ids, self.mats.index(mat), ns if normals else None, uv))

    def pane(self, pts):
        n = self.panes
        self.panes += 1
        self.face(pts, 'Window', uv=((n % 64) + 0.35, (n // 64) + 0.5))

    # ---- solids
    def fbox(self, f, u0, u1, v0, v1, d0, d1, mat, skip=''):
        """Box standing on a wall plane. Sides: f front, l, r, t top, b bottom, k back (off by default)."""
        P = f.p
        sides = {
            'f': [P(u0, v0, d1), P(u1, v0, d1), P(u1, v1, d1), P(u0, v1, d1)],
            'l': [P(u0, v0, d0), P(u0, v0, d1), P(u0, v1, d1), P(u0, v1, d0)],
            'r': [P(u1, v0, d1), P(u1, v0, d0), P(u1, v1, d0), P(u1, v1, d1)],
            't': [P(u0, v1, d1), P(u1, v1, d1), P(u1, v1, d0), P(u0, v1, d0)],
            'b': [P(u0, v0, d0), P(u1, v0, d0), P(u1, v0, d1), P(u0, v0, d1)],
        }
        for k, q in sides.items():
            if k not in skip:
                self.face(q, mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, skip='b'):
        f = Frame((0, 0, 0), (1, 0, 0))
        self.fbox(f, x0, x1, z0, z1, -y1, -y0, mat, skip)
        if 'k' not in skip:
            self.face([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], mat)

    def loft(self, poly, prof, mat, cap=None, skip=()):
        """Sweep a moulding profile [(offset, z, material?)] around a plan outline, mitred at the corners."""
        m = mitres(poly)
        ring = [[(p[0] + q.x * s[0], p[1] + q.y * s[0], s[1]) for p, q in zip(poly, m)] for s in prof]
        n = len(poly)
        for k in range(len(prof) - 1):
            mt = prof[k + 1][2] if len(prof[k + 1]) > 2 else mat
            for i in range(n):
                if i not in skip:
                    j = (i + 1) % n
                    self.face([ring[k][i], ring[k][j], ring[k + 1][j], ring[k + 1][i]], mt)
        if cap:
            self.face(ring[-1], cap)

    def lathe(self, c, prof, seg, mat, axis=Z, smooth=True, curved=False, phase=0.0, arc=None):
        """Turn a profile [(radius, height)] around an axis."""
        c, ax = V(c), V(axis).normalized()
        e1 = V((1, 0, 0)) if abs(ax.x) < 0.9 else V((0, 1, 0))
        e1 = (e1 - ax * e1.dot(ax)).normalized()
        e2 = ax.cross(e1)
        ang = [phase + 2 * math.pi * i / seg for i in range(seg + 1)]
        rad = [e1 * math.cos(a) + e2 * math.sin(a) for a in ang]
        rad[-1] = rad[0]
        sl = []
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
            l = math.hypot(r1 - r0, h1 - h0) or 1
            sl.append(((h1 - h0) / l, -(r1 - r0) / l))
        at = lambda i, k: c + rad[i] * prof[k][0] + ax * prof[k][1]
        for k in range(len(prof) - 1):
            lo = hi = sl[k]
            if curved:
                if k: lo = tuple(a + b for a, b in zip(sl[k - 1], sl[k]))
                if k + 2 < len(prof): hi = tuple(a + b for a, b in zip(sl[k], sl[k + 1]))
            for i in range(seg) if arc is None else arc:
                nn = lambda j, s: (rad[j] * s[0] + ax * s[1]).normalized()
                self.face([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], mat,
                          [nn(i, lo), nn(i + 1, lo), nn(i + 1, hi), nn(i, hi)] if smooth else None)

    def disc(self, c, r, seg, mat, axis=Z, phase=0.0):
        c, ax = V(c), V(axis).normalized()
        e1 = V((1, 0, 0)) if abs(ax.x) < 0.9 else V((0, 1, 0))
        e1 = (e1 - ax * e1.dot(ax)).normalized()
        e2 = ax.cross(e1)
        self.face([c + (e1 * math.cos(phase + 2 * math.pi * i / seg) + e2 * math.sin(phase + 2 * math.pi * i / seg)) * r for i in range(seg)], mat)

    def tube(self, pts, r, mat, seg=6, smooth=True, caps=False, closed=False):
        """Pipe along a path with true mitred bends."""
        pts = [V(p) for p in pts]
        n = len(pts)
        d = [(pts[(i + 1) % n] - pts[i]).normalized() for i in range(n if closed else n - 1)]
        a = d[0]
        e1 = a.cross(Z) if abs(a.z) < 0.9 else V((1, 0, 0))
        e1 = (e1 - a * e1.dot(a)).normalized()
        e2 = a.cross(e1)
        off = [(e1 * math.cos(t) + e2 * math.sin(t)) * r for t in (2 * math.pi * (i + 0.5) / seg for i in range(seg))]
        rings, nors = [], []
        if closed:
            m = d[-1] + d[0]
            off = [o - (o + d[0] * (-o.dot(m) / d[0].dot(m))).dot(d[0]) * d[0] for o in off]
        start = [o.copy() for o in off]
        for i in range(n):
            if closed or 0 < i < n - 1:
                m = d[i - 1] + d[i]
                src = d[i - 1] if i else d[i]
                cut = [o - src * (o.dot(m) / src.dot(m)) for o in off]
                rings.append([pts[i] + c for c in cut])
                off = [c - d[i] * c.dot(d[i]) for c in cut]
            else:
                rings.append([pts[i] + o for o in off])
            nors.append([o.normalized() for o in off])
        for k in range(n if closed else n - 1):
            k2 = (k + 1) % n
            for i in range(seg):
                j = (i + 1) % seg
                self.face([rings[k][i], rings[k][j], rings[k2][j], rings[k2][i]], mat,
                          [nors[k][i], nors[k][j], nors[k2][j], nors[k2][i]] if smooth else None)
        if caps:
            self.face(rings[0][::-1], mat)
            self.face(rings[-1], mat)

    def rings(self, polys, mat, cap=None, base=None):
        """Skin a stack of outlines [(points, z)] that all have the same number of corners."""
        R = [[(x, y, z) for x, y in p] for p, z in polys]
        n = len(R[0])
        for a, b in zip(R, R[1:]):
            for i in range(n):
                j = (i + 1) % n
                self.face([a[i], a[j], b[j], b[i]], mat)
        if cap: self.face(R[-1], cap)
        if base: self.face(R[0][::-1], base)

    def slab(self, f, pts, d0, d1, mat, back=True):
        """Flat plate of any outline [(u, v)] (counter-clockwise) standing on a wall plane."""
        self.face([f.p(u, v, d1) for u, v in pts], mat)
        if back: self.face([f.p(u, v, d0) for u, v in pts][::-1], mat)
        for a, b in zip(pts, pts[1:] + pts[:1]):
            self.face([f.p(*a, d0), f.p(*b, d0), f.p(*b, d1), f.p(*a, d1)], mat)

    def vault(self, x0, x1, y0, y1, z, rise, mat, seg=8, ends=None, thick=0.0):
        """Barrel roof along y, springing at height z."""
        w, c = (x1 - x0) / 2, (x0 + x1) / 2
        r = (w * w + rise * rise) / (2 * rise)
        a = math.asin(min(1, w / r)) if rise <= w else math.pi - math.asin(w / r)
        pt = [(c - r * math.sin(a - 2 * a * i / seg), z + rise - r + r * math.cos(a - 2 * a * i / seg)) for i in range(seg + 1)]
        nn = [V((p[0] - c, 0, p[1] - (z + rise - r))).normalized() for p in pt]
        for i in range(seg):
            p, q = pt[i], pt[i + 1]
            self.face([(p[0], y0, p[1]), (q[0], y0, q[1]), (q[0], y1, q[1]), (p[0], y1, p[1])], mat, [nn[i], nn[i + 1], nn[i + 1], nn[i]])
        if ends:
            self.face([(x, y0, h) for x, h in pt[::-1]], ends)
            self.face([(x, y1, h) for x, h in pt], ends)
        return pt

    # ---- architecture
    def facade(self, p0, p1, z0, z1, cols, rows, pane, depth=0.16, band=0.1, pier_mat='Wall_Stone', band_mat=None,
               edge=0.0, ends=(1, 1), omit=None, fill=None, sill=None, mullion=None, v=Z, band_ext=False):
        """Windowed wall between two plan points (outer face). Panes sit at the back of the openings
        between piers and spandrel bands, so the relief is real and every pane is its own quad."""
        a, b = V((*p0, 0)), V((*p1, 0))
        f = Frame(a, b - a, v)
        W = (b - a).length
        f.o = f.o - f.n * depth
        band_mat = band_mat or pier_mat
        pw, ph = pane
        cw, ch = (W - 2 * edge) / cols, (z1 - z0) / rows
        pw = min(pw, cw - 0.16)
        for i in range(cols + 1):
            c = edge + i * cw
            u0 = 0 - 0.0 if i == 0 else c - (cw - pw) / 2
            u1 = W if i == cols else c + (cw - pw) / 2
            sk = 'tb' + ('l' if i == 0 and ends[0] else '') + ('r' if i == cols and ends[1] else '')
            self.fbox(f, u0, u1, z0, z1, 0, depth, pier_mat, sk)
        e = band - depth if band_ext else -depth
        for j in range(rows + 1):
            c = z0 + j * ch
            v0 = z0 if j == 0 else c - (ch - ph) / 2
            v1 = z1 if j == rows else c + (ch - ph) / 2
            self.fbox(f, -e, W + e, v0, v1, 0, band, band_mat, 'lr' + ('b' if j == 0 and not band_ext else '') + ('t' if j == rows and not band_ext else ''))
        for j in range(rows):
            for i in range(cols):
                u, w = edge + (i + 0.5) * cw, z0 + (j + 0.5) * ch
                q = [f.p(u - pw / 2, w - ph / 2), f.p(u + pw / 2, w - ph / 2), f.p(u + pw / 2, w + ph / 2), f.p(u - pw / 2, w + ph / 2)]
                if omit and omit(i, j, f.p(u, w)):
                    if fill: self.face(q, fill)
                    continue
                self.pane(q)
                if mullion:
                    self.fbox(f, u - 0.03, u + 0.03, w - ph / 2, w + ph / 2, 0, 0.035, mullion, 'lrtb')
                    self.fbox(f, u - pw / 2, u + pw / 2, w + ph * 0.18 - 0.03, w + ph * 0.18 + 0.03, 0, 0.045, mullion, 'lrtb')
                if sill:
                    self.fbox(f, u - pw / 2 - 0.07, u + pw / 2 + 0.07, w - ph / 2 - 0.12, w - ph / 2, band, depth + 0.09, sill, 'b')
        return f

    def block(self, poly, z0, z1, cols, rows, pane, skip=(), **kw):
        """Facades on every side of a plan outline; cols is one number per side."""
        n = len(poly)
        for i in range(n):
            if i not in skip:
                self.facade(poly[i], poly[(i + 1) % n], z0, z1, cols[i], rows, pane, **kw)

    def arch(self, f, W, z0, z1, ow, spring, depth, mat, seg=8, back=True):
        """Wall panel with one arched opening right through it. Frame origin is the lower left corner."""
        c, r = W / 2, ow / 2
        arc = [(c - r * math.cos(math.pi * i / seg), spring + r * math.sin(math.pi * i / seg)) for i in range(seg + 1)]
        for d in ([0, -depth] if back else [0]):
            def q(*p):
                p = [f.p(u, v, d) for u, v in p]
                self.face(p if d == 0 else p[::-1], mat)
            q((0, z0), (c - r, z0), (c - r, spring), (0, spring))
            q((c + r, z0), (W, z0), (W, spring), (c + r, spring))
            q((0, spring), arc[0], arc[0][:1] + (z1,), (0, z1))
            q(arc[-1], (W, spring), (W, z1), arc[-1][:1] + (z1,))
            for a, b in zip(arc, arc[1:]):
                q(a, b, (b[0], z1), (a[0], z1))
        path = [(c - r, z0)] + arc + [(c + r, z0)]
        for a, b in zip(path, path[1:]):
            self.face([f.p(*a, 0), f.p(*b, 0), f.p(*b, -depth), f.p(*a, -depth)][::-1], mat)

    def railing(self, pts, h, mat, gap=0.8, r=0.035, closed=False, mid=True):
        """Posts with a hand rail and a knee rail along a path at deck level."""
        pts = [V(p) for p in pts]
        for z in ([h, h * 0.5] if mid else [h]):
            self.tube([p + Z * z for p in pts], r, mat, 4, False, closed=closed)
        run = pts + [pts[0]] if closed else pts
        for a, b in zip(run, run[1:]):
            n = max(1, round((b - a).length / gap))
            for i in range(n + (0 if closed or b != run[-1] else 1)):
                p = a.lerp(b, i / n)
                self.tube([p, p + Z * h], r, mat, 3, False)

    def ladder(self, base, out, z1, mat, cage=2.2, w=0.42, hold=0.3):
        """Caged ladder standing off a wall; out points away from the wall. `hold` is how far its brackets reach back into the wall."""
        b, out = V(base), V(out).normalized()
        s = Z.cross(out)
        for k in (-1, 1):
            self.tube([b + s * k * w / 2, V((b + s * k * w / 2).to_2d().to_3d()) + Z * z1], 0.035, mat, 3, False)
        z = b.z + 0.3
        while z < z1:
            p = V((b.x, b.y, z))
            self.tube([p - s * w / 2, p + s * w / 2], 0.024, mat, 3, False)
            z += 0.42
        # Something has to carry it: a pair of brackets every two and a half meters, and one at each end.
        n = max(1, round((z1 - b.z) / 2.5))
        for i in range(n + 1):
            q = b.z + 0.18 + (z1 - b.z - 0.36) * i / n
            for k in (-1, 1): p = V((b.x, b.y, q)) + s * k * w / 2; self.tube([p, p - out * hold], 0.03, mat, 3, False)
        R, seg = 0.42, 4
        hoop = [out * (R * math.sin(math.pi * i / seg)) * 1.5 + s * (R * math.cos(math.pi * i / seg)) for i in range(seg + 1)]
        rim = [s * w / 2, *hoop, -s * w / 2]  # every hoop starts and ends on the rails
        z = b.z + cage
        while z < z1 + 0.4:
            self.strip([V((b.x, b.y, z)) + h for h in rim], 0.07, mat)
            z += 1.15
        for i in (1, 2, 3):
            p = V((b.x, b.y, 0)) + hoop[i]
            self.tube([p + Z * (b.z + cage), p + Z * z1], 0.022, mat, 3, False)

    def strip(self, pts, h, mat):
        """Thin flat bar bent along a path, visible from both sides."""
        for a, b in zip(pts, pts[1:]):
            q = [a, b, b + Z * h, a + Z * h]
            self.face(q, mat)
            n = (b - a).cross(Z).normalized() * 0.02
            self.face([p - n for p in q][::-1], mat)

    def wheel(self, c, axis, r, mat, spokes=5, t=0.05, seg=12, tseg=5):
        """Hand wheel: rim, spokes and hub."""
        c, ax = V(c), V(axis).normalized()
        e1 = (V((1, 0, 0)) if abs(ax.x) < 0.9 else V((0, 1, 0)))
        e1 = (e1 - ax * e1.dot(ax)).normalized()
        e2 = ax.cross(e1)
        d = lambda t: e1 * math.cos(t) + e2 * math.sin(t)
        self.tube([c + d(2 * math.pi * i / seg) * r for i in range(seg)], t, mat, tseg, closed=True)
        for i in range(spokes):
            self.tube([c + d(2 * math.pi * (i + 0.25) / spokes) * t * 2, c + d(2 * math.pi * (i + 0.25) / spokes) * r], t * 0.75, mat, 4, False)
        self.lathe(c - ax * t * 2, [(t * 3, 0), (t * 3, t * 4), (t * 1.6, t * 6), (0, t * 6)], 8, mat, ax)

    # ---- shared street and roof furniture
    def lamp(self, x, y, z, h=1.9, mat='Wall_Dark'):
        self.lathe((x, y, z), [(.14, 0), (.14, .1), (.05, .18), (.045, h)], 6, mat)
        self.lathe((x, y, z + h), [(.05, 0), (.18, .06), (.18, .26), (0, .36)], 8, 'Light', smooth=False)

    def unit(self, x, y, z, w, d, h, mat='Wall_Steel'):
        """Rooftop air handler with a fan."""
        self.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, mat)
        r = min(w, d) * .34
        self.lathe((x, y, z + h), [(r, 0), (r, .09), (r * .75, .09), (0, .02)], 10, 'Wall_Dark')

    def shrub(self, x, y, z, r=.4, mat='Wall_Leaf', seg=7):
        self.lathe((x, y, z), [(r * .65, 0), (r, r * .75), (r * .7, r * 1.6), (0, r * 2.1)], seg, mat, phase=x * 3 + y, smooth=False)

    def planter(self, x0, x1, y0, y1, z, mat, n=3, r=.34):
        self.loft(rect(x0, x1, y0, y1), [(0, z), (0, z + .34), (-.07, z + .34), (-.07, z + .28)], mat, 'Wall_Leaf')
        for i in range(n):
            t = (i + .5) / n
            lx = x1 - x0 > y1 - y0
            self.shrub(x0 + (x1 - x0) * t if lx else (x0 + x1) / 2, (y0 + y1) / 2 if lx else y0 + (y1 - y0) * t, z + .26, r * (1 if i % 2 else 1.25))

    def container(self, x, y, z, mat, along='y', l=3.0, w=1.2, h=1.25):
        """Shipping container with pressed ribs and door bars."""
        a, b = (l, w) if along == 'x' else (w, l)
        self.box(x - a / 2, x + a / 2, y - b / 2, y + b / 2, z, z + h, mat, 'b')
        for n in ((V((0, -1, 0)), b, a), (V((1, 0, 0)), a, b), (V((0, 1, 0)), b, a), (V((-1, 0, 0)), a, b)):
            f = Frame(V((x, y, z)) + n[0] * n[1] / 2, Z.cross(n[0]))
            L = n[2] / 2
            if n[2] == l:
                k = 6
                for i in range(k):
                    u = -L + (i + .5) * l / k
                    self.fbox(f, u - .13, u + .13, .12, h - .12, 0, .045, mat, 'tb')
            else:
                for u in (-.38, -.12, .12, .38):
                    self.fbox(f, u * w - .025, u * w + .025, .08, h - .08, 0, .05, 'Wall_Steel', 'tb')

    def truss(self, a, b, w, h, n, mat, r=.09, r2=.05, up=Z):
        """Square lattice girder between two points (a and b run along its bottom centre line)."""
        a, b = V(a), V(b)
        d = (b - a).normalized(); s = d.cross(up).normalized() * w / 2; t = s.cross(d).normalized() * h
        c = [(-s, V((0, 0, 0))), (s, V((0, 0, 0))), (s, t), (-s, t)]
        for p, q in c:
            self.tube([a + p + q, b + p + q], r, mat, 4, False, caps=True)
        for i in range(n):
            p, q = a.lerp(b, i / n), a.lerp(b, (i + 1) / n)
            if i % 2: p, q = q, p
            for k in range(4):
                e, g = c[k], c[(k + 1) % 4]
                self.tube([p + e[0] + e[1], q + g[0] + g[1]], r2, mat, 3, False)

    def gable(self, f, w, z, rise, d0, d1, mat, wall=None, over=.3, t=.16):
        """Pitched roof: f looks at the gable end, u runs across the span from its left wall."""
        k = rise / (w / 2)
        for s in (0, 1):
            pts = [(-over, z - over * k), (w / 2, z + rise), (w / 2, z + rise + t), (-over, z - over * k + t)]
            if s: pts = [(w - u, v) for u, v in pts][::-1]
            self.slab(f, pts, d0 - over, d1 + over, mat)
        if wall:
            self.face([f.p(0, z, d1), f.p(w, z, d1), f.p(w / 2, z + rise, d1)], wall)
            self.face([f.p(0, z, d0), f.p(w / 2, z + rise, d0), f.p(w, z, d0)], wall)

    def hip(self, x0, x1, y0, y1, z, rise, mat, over=.25):
        """Hipped roof with a short ridge along the longer side."""
        x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
        w, d = x1 - x0, y1 - y0
        i = min(w, d) / 2
        if w >= d: a, b = (x0 + i, (y0 + y1) / 2, z + rise), (x1 - i, (y0 + y1) / 2, z + rise)
        else: a, b = ((x0 + x1) / 2, y0 + i, z + rise), ((x0 + x1) / 2, y1 - i, z + rise)
        A, B, C, D = (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)
        for q in ([A, B, b, a], [B, C, b], [C, D, a, b], [D, A, a]) if w >= d else ([A, B, a], [B, C, b, a], [C, D, b], [D, A, a, b]):
            self.face(q, mat)
        self.face([D, C, B, A], mat)
        if a != b: self.tube([a, b], .06, mat, 4, False)

    def arched(self, f, u, v, w, h, frame, bar, cols=2, rows=3, seg=8, d=.12):
        """Tall round-headed window: raised surround, panes, glazing bars. h is the height to the springing."""
        r, R = w / 2, w / 2 + .16
        for s in (-1, 1):
            x0, x1 = sorted((u + s * r, u + s * R))
            self.fbox(f, x0, x1, v, v + h, 0, d, frame, 'tb')
        self.fbox(f, u - R - .06, u + R + .06, v - .14, v, 0, d + .065, frame)
        P = [(math.cos(math.pi * i / seg), math.sin(math.pi * i / seg)) for i in range(seg + 1)]
        for (c0, s0), (c1, s1) in zip(P, P[1:]):
            q = lambda k, c, s, e: f.p(u + k * c, v + h + k * s, e)
            self.face([q(r, c0, s0, d), q(R, c0, s0, d), q(R, c1, s1, d), q(r, c1, s1, d)], frame)
            self.face([q(R, c0, s0, 0), q(R, c1, s1, 0), q(R, c1, s1, d), q(R, c0, s0, d)][::-1], frame)
            self.face([q(r, c0, s0, 0), q(r, c1, s1, 0), q(r, c1, s1, d), q(r, c0, s0, d)], frame)
        self.fbox(f, u - .1, u + .1, v + h + r - .02, v + h + R + .1, d, d + .07, frame)
        cw, ch, g = w / cols, h / rows, .035
        for i in range(cols):
            for j in range(rows):
                x, y = u - r + i * cw, v + j * ch
                self.pane([f.p(x + g, y + g, .03), f.p(x + cw - g, y + g, .03), f.p(x + cw - g, y + ch - g, .03), f.p(x + g, y + ch - g, .03)])
        self.pane([f.p(u + (r - .05) * c, v + h + .04 + (r - .06) * s, .03) for c, s in P])
        self.face([f.p(u - r, v, .01), f.p(u + r, v, .01)] + [f.p(u + r * c, v + h + r * s, .01) for c, s in P], bar)

    def doors(self, f, u, w, z, h, frame='Wall_Dark', n=2, d=0.0):
        """Lit glazed doors in a frame."""
        self.fbox(f, u - w / 2 - .1, u + w / 2 + .1, z, z + h + .12, d, d + .1, frame, 'b')
        for i in range(n):
            a, b = u - w / 2 + i * w / n, u - w / 2 + (i + 1) * w / n
            self.face([f.p(a + .06, z + .1, d + .115), f.p(b - .06, z + .1, d + .115), f.p(b - .06, z + h, d + .115), f.p(a + .06, z + h, d + .115)], 'Light')

    def truck(self, x, y, z, cab, body, facing=-1):
        """Lorry parked along y; facing is the side its cab looks to."""
        k = facing
        ys = lambda a, b: sorted((y + k * a, y + k * b))
        a, b = ys(-1.9, .75); self.box(x - .6, x + .6, a, b, z + .42, z + 1.75, body, '')
        a, b = ys(-1.9, 1.75); self.box(x - .5, x + .5, a, b, z + .26, z + .4, 'Wall_Dark', '')
        a, b = ys(.85, 1.8); self.box(x - .55, x + .55, a, b, z + .34, z + 1.35, cab, '')
        f = Frame((x, y + k * 1.8, z), (-k, 0, 0))
        self.fbox(f, -.46, .46, .8, 1.22, 0, .03, 'Wall_Dark', 'lrtb')
        for u in (-.42, .42): self.fbox(f, u - .08, u + .08, .45, .58, 0, .05, 'Light', 'b')
        for v in (-1.35, -.75, 1.25):
            for s in (-1, 1):
                self.lathe((x + s * .42, y + k * v, z + .26), [(.26, 0), (.26, .2), (.12, .2), (0, .16)], 10, 'Wall_Dark', (s, 0, 0))

    def shutter(self, f, u, w, z, h, mat='Wall_Steel', frame='Wall_Dark', lit=True, open_=0.0):
        """Roller door with slats, a frame and a lamp over it."""
        for s in (-1, 1): self.fbox(f, u + s * (w / 2 + .07) - .07, u + s * (w / 2 + .07) + .07, z, z + h, 0, .16, frame, 'b')
        self.fbox(f, u - w / 2 - .14, u + w / 2 + .14, z + h, z + h + .28, 0, .24, frame)
        if open_: self.face([f.p(u - w / 2, z, .02), f.p(u + w / 2, z, .02), f.p(u + w / 2, z + h * open_, .02), f.p(u - w / 2, z + h * open_, .02)], 'Light')
        z0 = z + h * open_
        n = max(2, round((z + h - z0) / .34)); s = (z + h - z0) / n
        for i in range(n):
            a, b = z0 + i * s, z0 + (i + 1) * s
            self.face([f.p(u - w / 2, a, .1), f.p(u + w / 2, a, .1), f.p(u + w / 2, b, .04), f.p(u - w / 2, b, .04)], mat)
            self.face([f.p(u - w / 2, a, .04), f.p(u + w / 2, a, .04), f.p(u + w / 2, a, .1), f.p(u - w / 2, a, .1)], mat)
        if lit: self.fbox(f, u - .22, u + .22, z + h + .34, z + h + .48, 0, .2, 'Light')

    def text(self, f, u, v, h, s, d, mat, aspect=1.15):
        """Block letters, three cells wide and five high, drawn as flat strips on a wall plane."""
        G = {'A': ('010', '101', '111', '101', '101'), 'C': ('111', '100', '100', '100', '111'), 'D': ('110', '101', '101', '101', '110'),
             'E': ('111', '100', '110', '100', '111'), 'I': ('111', '010', '010', '010', '111'), 'K': ('101', '101', '110', '101', '101'),
             'L': ('100', '100', '100', '100', '111'), 'P': ('111', '101', '111', '100', '100'), 'T': ('111', '010', '010', '010', '010'),
             'Y': ('101', '101', '010', '010', '010')}
        c = h / 5; w = c * aspect
        for ch in s:
            if ch == ' ': u += w * 2; continue
            for r, row in enumerate(G[ch]):
                x = 0
                while x < 3:
                    if row[x] == '1':
                        e = x
                        while e < 3 and row[e] == '1': e += 1
                        y = v + h - (r + 1) * c
                        self.face([f.p(u + x * w, y, d), f.p(u + e * w, y, d), f.p(u + e * w, y + c, d), f.p(u + x * w, y + c, d)], mat)
                        x = e
                    else: x += 1
            u += w * 4

    # ---- port and plant
    def raked(self, p0, z0, p1, z1, cols, rows=1, skin='Wall_Dark', mull='Wall_Pale', skip=(), gap=.12, t=.06, thin=None):
        """Leaning glazing between two outlines with matching corners: dark carrier, flat panes, mullions."""
        n = len(p0)
        for i in range(n):
            if i in skip: continue
            a, b, c, d = V((*p0[i], z0)), V((*p0[(i + 1) % n], z0)), V((*p1[(i + 1) % n], z1)), V((*p1[i], z1))
            self.face([a, b, c, d], skin)
            u = (b - a).normalized(); nn = u.cross((d - a) - u * (d - a).dot(u)).normalized() * .03
            at = lambda s, t_: a.lerp(b, s).lerp(d.lerp(c, s), t_)
            L, H = (b - a).length, ((d + c) / 2 - (a + b) / 2).length
            for k in range(cols[i]):
                for j in range(rows):
                    s0, s1, t0, t1 = k / cols[i] + gap / 2 / L, (k + 1) / cols[i] - gap / 2 / L, j / rows + gap / 2 / H, (j + 1) / rows - gap / 2 / H
                    self.pane([at(s0, t0) + nn, at(s1, t0) + nn, at(s1, t1) + nn, at(s0, t1) + nn])
                if k and thin: self.tube([at(k / cols[i], 0) + nn, at(k / cols[i], 1) + nn], thin, mull, 4, False)
            self.tube([a, d], t, mull, 4, False)

    def hazard(self, f, u0, u1, v0, v1, d, n=None):
        """Slanted warning stripes on a wall plane."""
        h = v1 - v0; n = n or max(2, round((u1 - u0) / h / .9)); w = (u1 - u0) / n
        self.face([f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)], 'Wall_Ochre')
        for i in range(n):
            a = u0 + i * w; k = w * .45
            self.face([f.p(a, v0, d + .012), f.p(a + k, v0, d + .012), f.p(a + w * .5 + k, v1, d + .012), f.p(a + w * .5, v1, d + .012)], 'Wall_Dark')

    def fan(self, c, ax, r, ring='Wall_Steel', blade='Wall_Slate', seg=18, n=6, depth=.22):
        """Axial fan in a ring, seen from ax."""
        c, ax = V(c), V(ax).normalized()
        self.lathe(c, [(r + .1, 0), (r + .1, depth), (r, depth), (r - .04, .03)], seg, ring, ax)
        self.disc(c + ax * .03, r, seg, 'Wall_Dark', ax)
        e1 = V((1, 0, 0)) if abs(ax.x) < .9 else V((0, 1, 0)); e1 = (e1 - ax * e1.dot(ax)).normalized(); e2 = ax.cross(e1)
        for i in range(n):
            t = i * 2 * math.pi / n + .3; d = e1 * math.cos(t) + e2 * math.sin(t); s = e2 * math.cos(t) - e1 * math.sin(t)
            q = [c + d * r * .2 - s * r * .06 + ax * .08, c + d * r * .92 - s * r * .2 + ax * .07, c + d * r * .92 + s * r * .2 + ax * .15, c + d * r * .2 + s * r * .1 + ax * .14]
            self.face(q, blade)
        self.lathe(c, [(r * .22, .05), (r * .22, .18), (0, .22)], 8, ring, ax)

    def hull(self, levels, sheer, mats, deck, deck_mat, rim, n=16, inset=.14):
        """Ship's hull with its bow to -y. A level is (z, half beam, bow y, stern y, bow fullness, stern width);
        sheer(s) lifts it along the length (s = 0 bow, 1 stern). Bulwarks stand over a deck at height deck."""
        S = [(i / n) ** 1.35 for i in range(n + 1)]
        def line(z, B, yb, ys, p, sw, lift):
            out = []
            for s in S:
                k = min(1, s / .34); w = (1 - (1 - k) ** p) ** .8 if k < 1 else 1
                if s > .8: w *= 1 - (1 - sw) * ((s - .8) / .2) ** 2
                out.append((max(B * w, .0), yb + (ys - yb) * s, z + sheer(s) * lift))
            return out
        z0, z1 = levels[0][0], levels[-1][0]
        R = [line(*l, max(0, (l[0] - z0) / (z1 - z0)) ** 1.5) for l in levels]
        N = [[None] * (n + 1) for _ in R]
        for j, r in enumerate(R):
            for i in range(n + 1):
                t = V(r[min(n, i + 1)]) - V(r[max(0, i - 1)]); a, b = V(R[max(0, j - 1)][i]), V(R[min(len(R) - 1, j + 1)][i])
                N[j][i] = t.cross(b - a).normalized()
        f = lambda v, s: (v[0] * s, v[1], v[2])
        for j in range(len(R) - 1):
            for i in range(n):
                q, m_ = [R[j][i], R[j][i + 1], R[j + 1][i + 1], R[j + 1][i]], [N[j][i], N[j][i + 1], N[j][i + 1], N[j][i]]
                self.face(q, mats[j], [V(v) for v in m_])
                self.face([f(v, -1) for v in q][::-1], mats[j], [V(f(v, -1)) for v in m_][::-1])
            a, b = R[j][n], R[j + 1][n]; self.face([a, f(a, -1), f(b, -1), b], mats[j])
        T = R[-1]; I = [(max(0, x - inset), y + inset * (2.2 if i == 0 else 0) - (inset if i == n else 0), z) for i, (x, y, z) in enumerate(T)]
        dz = lambda i: deck + sheer(S[i]) * .92
        for i in range(n):
            for s in (1, -1):
                g = (lambda q: q) if s > 0 else (lambda q: q[::-1])
                self.face(g([f(T[i], s), f(T[i + 1], s), f(I[i + 1], s), f(I[i], s)]), rim)
                a, b = f(I[i], s), f(I[i + 1], s)
                self.face(g([b, (b[0], b[1], dz(i + 1)), (a[0], a[1], dz(i)), a]), mats[-1])
            a, b = I[i], I[i + 1]
            self.face([(-a[0], a[1], dz(i)), (a[0], a[1], dz(i)), (b[0], b[1], dz(i + 1)), (-b[0], b[1], dz(i + 1))], deck_mat)
        a, t = I[n], T[n]
        self.face([f(t, 1), f(t, -1), f(a, -1), f(a, 1)], rim); self.face([(-a[0], a[1], dz(n)), (a[0], a[1], dz(n)), a, f(a, -1)], mats[-1])
        return R

    def yard(self, h=7.1, mat='Wall_Concrete', line='Wall_Ochre'):
        """Concrete apron with a painted edge."""
        self.loft(rect(-h, h, -h, h), [(0, 0), (0, .1), (-.05, .14)], mat, mat)
        for x0, x1, y0, y1 in ((-h + .25, h - .25, -h + .25, -h + .37),):
            self.box(x0, x1, y0, y1, .14, .152, line, 'blrfk')

    # ---- output
    def tris(self):
        return sum(len(f[0]) - 2 for f in self.faces)

    def export(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.verts, [], [f[0] for f in self.faces])
        for n in self.mats:
            m = bpy.data.materials.new(n)
            m.use_nodes = True
            b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Base Color'].default_value = linear(PALETTE[n])
            b.inputs['Roughness'].default_value = 0.8
            m.use_backface_culling = True
            me.materials.append(m)
        uv = me.uv_layers.new(name='UVMap')
        nor = []
        for p, (ids, mi, ns, t) in zip(me.polygons, self.faces):
            p.material_index, p.use_smooth = mi, True
            for k, li in enumerate(p.loop_indices):
                # glTF stores v flipped; write 1 - v so the file carries exactly the contract value.
                uv.data[li].uv = (t[0], 1 - t[1])
                nor.append(tuple(ns[k]) if ns else tuple(p.normal))
        me.normals_split_custom_set(nor)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        path = os.path.join(OUT, self.name + '.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_animations=False,
                                  export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=False, export_extras=False)
        zs = [v[2] for v in self.verts]
        print(f'BUILT {self.name}: {self.tris()} tris, {self.panes} panes, {len(self.mats)} materials, height {max(zs):.2f}, {os.path.getsize(path) / 1e6:.2f} MB')
