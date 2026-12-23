"""Helpers for the harbor-edge models: a small polygon builder on top of bpy.

Everything is plain polygons with one material each. Flat faces own their vertices;
smooth surfaces (lathes, hulls) share them, and split where the profile turns sharply.
"""
import math
import os
import random

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.environ.get('ART_OUT') or os.path.join(ROOT, 'art', 'export')  # raw exports; ART_OUT redirects drafts
Z = Vector((0, 0, 1))
TAU = math.pi * 2


def lin(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


class Fr:
    """A wall plane: origin, outward normal n, up v, and u to the right seen from outside."""

    def __init__(self, o, n, v=Z):
        self.o, self.n, self.v = Vector(o), Vector(n).normalized(), Vector(v).normalized()
        self.u = self.v.cross(self.n)

    def p(self, a, b, c=0.0):
        return self.o + self.u * a + self.v * b + self.n * c


def around(cx, cy, r, ang, z=0.0):
    """A wall frame on a cylinder. Angle in degrees, 0 = front (-Y), 90 = right (+X)."""
    a = math.radians(ang)
    n = (math.sin(a), -math.cos(a), 0)
    return Fr((cx + n[0] * r, cy + n[1] * r, z), n)


class H:
    """A hole in a wall: x = center, y = bottom, h = full height with the arch."""

    def __init__(self, x, y, w, h, arch='', nx=1, ny=1, sur=0.1, sill=True, key=False, kind='win',
                 head=True, smat=None, fmat=None, dmat=None, seg=8, depth=None):
        self.__dict__.update(locals())

    def outline(self):
        x0, x1, y0, y1 = self.x - self.w / 2, self.x + self.w / 2, self.y, self.y + self.h
        if not self.arch:
            return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        r, pts = self.w / 2, [(x0, y0), (x1, y0)]
        if self.arch == 'r':
            sp = y1 - r
            pts += [(self.x + r * math.cos(math.pi * i / self.seg), sp + r * math.sin(math.pi * i / self.seg)) for i in range(self.seg + 1)]
        elif self.arch == 's':  # shallow segmental arch
            rise = self.w * 0.2
            R = (r * r + rise * rise) / (2 * rise)
            a = math.asin(r / R)
            n = max(3, self.seg // 2)
            pts += [(self.x + R * math.sin(a - 2 * a * i / n), y1 - R + R * math.cos(a - 2 * a * i / n)) for i in range(n + 1)]
        elif self.arch == 'p':  # pointed arch
            n, sp = self.seg // 2, y1 - self.w * 0.8
            R = (r * r + (self.w * 0.8) ** 2) / (2 * r)
            t = math.asin(self.w * 0.8 / R)
            right = [(x1 - R + R * math.cos(t * i / n), sp + R * math.sin(t * i / n)) for i in range(n + 1)]
            pts += right + [(2 * self.x - x, y) for x, y in reversed(right[:-1])]
        return pts

    def spring(self):
        rise = {'': 0, 'r': self.w / 2, 's': self.w * 0.2, 'p': self.w * 0.8}[self.arch]
        return self.y + self.h - rise


def offset(pts, d):
    """Offset a CCW polygon outwards; d is one number or one per edge (edge i = i -> i+1)."""
    n = len(pts)
    ds = d if isinstance(d, (list, tuple)) else [d] * n
    out = []
    for i in range(n):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e0, e1 = (b - a).normalized(), (c - b).normalized()
        n0, n1 = Vector((e0.y, -e0.x)), Vector((e1.y, -e1.x))
        d0, d1 = ds[i - 1], ds[i]
        det = n0.x * n1.y - n0.y * n1.x
        if abs(det) < 1e-4:
            q = b + n1 * d1
        else:
            q = b + Vector((d0 * n1.y - d1 * n0.y, n0.x * d1 - n1.x * d0)) / det
        out.append((q.x, q.y))
    return out


def clip(pts, x0, x1, y0, y1):
    def cut(poly, f):
        out = []
        for i in range(len(poly)):
            a, b = poly[i - 1], poly[i]
            fa, fb = f(a), f(b)
            if (fa >= 0) != (fb >= 0):
                t = fa / (fa - fb)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            if fb >= 0:
                out.append(b)
        return out
    for f in (lambda p: p[0] - x0, lambda p: x1 - p[0], lambda p: p[1] - y0, lambda p: y1 - p[1]):
        pts = cut(pts, f)
        if not pts:
            return pts
    return pts


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def circle(cx, cy, r, n, a0=0.0):
    return [(cx + r * math.cos(a0 + TAU * i / n), cy + r * math.sin(a0 + TAU * i / n)) for i in range(n)]


class B:
    def __init__(self, palette):
        self.palette = palette
        self.names = list(palette)
        self.v, self.f, self.m, self.s, self.uv = [], [], [], [], []
        self.panes = 0
        self.share = False  # True: all panes of one opening light together

    # ---- polygons -------------------------------------------------------
    def face(self, pts, mat, uv=None):
        q = []
        for p in pts:
            p = Vector(p)
            if not q or (p - q[-1]).length > 1e-5:
                q.append(p)
        if len(q) > 1 and (q[0] - q[-1]).length < 1e-5:
            q.pop()
        if len(q) < 3:
            return
        i = len(self.v)
        self.v += q
        self._f(list(range(i, i + len(q))), mat, False, uv)

    def _f(self, idx, mat, smooth, uv=None):
        self.f.append(idx)
        self.m.append(self.names.index(mat))
        self.s.append(smooth)
        self.uv.append(uv)

    def pane(self, pts, n=None):
        """One glass face. n repeats an earlier light number; without it the pane gets its own."""
        if n is None:
            n = self.light()
        self.face(pts, 'Window', ((n % 64) + 0.35, (n // 64) + 0.5))

    def light(self):
        self.panes += 1
        return self.panes - 1

    # ---- solids ---------------------------------------------------------
    def box(self, x0, x1, y0, y1, z0, z1, mat, skip='b', top=None):
        """skip letters: l r f k b t (left, right, front, back, bottom, top)."""
        p = lambda i, j, k: ((x0, x1)[i], (y0, y1)[j], (z0, z1)[k])
        faces = {'b': [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)], 't': [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)],
                 'f': [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)], 'k': [(1, 1, 0), (0, 1, 0), (0, 1, 1), (1, 1, 1)],
                 'l': [(0, 1, 0), (0, 0, 0), (0, 0, 1), (0, 1, 1)], 'r': [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)]}
        for k, c in faces.items():
            if k not in skip:
                self.face([p(*q) for q in c], (top or mat) if k == 't' else mat)

    def fbox(self, fr, a0, a1, b0, b1, c0, c1, mat, skip='k'):
        """A box in wall coordinates. skip letters: l r t b f k (k = against the wall)."""
        P = fr.p
        if 'f' not in skip: self.face([P(a0, b0, c1), P(a1, b0, c1), P(a1, b1, c1), P(a0, b1, c1)], mat)
        if 'k' not in skip: self.face([P(a1, b0, c0), P(a0, b0, c0), P(a0, b1, c0), P(a1, b1, c0)], mat)
        if 'l' not in skip: self.face([P(a0, b0, c0), P(a0, b0, c1), P(a0, b1, c1), P(a0, b1, c0)], mat)
        if 'r' not in skip: self.face([P(a1, b0, c1), P(a1, b0, c0), P(a1, b1, c0), P(a1, b1, c1)], mat)
        if 't' not in skip: self.face([P(a0, b1, c1), P(a1, b1, c1), P(a1, b1, c0), P(a0, b1, c0)], mat)
        if 'b' not in skip: self.face([P(a0, b0, c0), P(a1, b0, c0), P(a1, b0, c1), P(a0, b0, c1)], mat)

    def cbox(self, cx, cy, z0, w, d, h, mat, rot=0.0, ch=0.0, top=None, bottom=False):
        """A box on the ground plane, turned by rot degrees, with an optional chamfered top edge."""
        a = math.radians(rot)
        q = [(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)) for x, y in rect(-w / 2, w / 2, -d / 2, d / 2)]
        self.prism(q, z0, z0 + h, mat, ch=ch, top=top, bottom=bottom)

    def prism(self, poly, z0, z1, mat, ch=0.0, top=None, bottom=False, cap=True):
        """Extrude a CCW ground polygon."""
        prof = [(0, z0), (0, z1 - ch), (-ch, z1)] if ch else [(0, z0), (0, z1)]
        self.sweep(poly, prof, mat)
        if cap:
            self.fill([offset(poly, -ch) if ch else poly], z1, top or mat)
        if bottom:
            self.face([(x, y, z0) for x, y in reversed(poly)], mat)

    def fill(self, loops, z, mat):
        """A flat floor with optional holes."""
        self._tess(Fr((0, 0, z), (0, 0, 1), (0, 1, 0)), loops, 0, mat)

    def sweep(self, poly, prof, mat):
        """Run a molding profile [(out, z), ...] (bottom to top) around a CCW ground polygon."""
        rings = [[(x, y, z) for x, y in (offset(poly, o) if abs(o) > 1e-6 else poly)] for o, z in prof]
        n = len(poly)
        for j in range(len(prof) - 1):
            mt = mat[j] if isinstance(mat, list) else mat
            for i in range(n):
                k = (i + 1) % n
                self.face([rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]], mt)

    def extrude(self, fr, poly, c0, c1, mat, back=False, sides=True, front=True, side_mat=None):
        """Extrude a CCW wall-plane polygon out from the wall."""
        if front: self._tess(fr, [poly], c1, mat)
        if back: self._tess(fr, [poly], c0, mat, flip=True)
        if sides:
            for i in range(len(poly)):
                a, b = poly[i], poly[(i + 1) % len(poly)]
                self.face([fr.p(*a, c0), fr.p(*b, c0), fr.p(*b, c1), fr.p(*a, c1)], side_mat or mat)

    def _tess(self, fr, loops, c, mat, flip=False):
        if len(loops) == 1 and len(loops[0]) <= 4:
            pts = [fr.p(*q, c) for q in loops[0]]
            return self.face(pts[::-1] if flip else pts, mat)
        flat = [q for l in loops for q in l]
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in loops]):
            a, b, d = (flat[i] for i in t)
            cr = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            if abs(cr) < 1e-9: continue
            tri = [a, b, d] if (cr > 0) != flip else [a, d, b]
            self.face([fr.p(*q, c) for q in tri], mat)

    def beam(self, p0, p1, w, mat, h=None, caps=False, up=Z):
        """A square bar between two points."""
        p0, p1 = Vector(p0), Vector(p1)
        d = (p1 - p0).normalized()
        up = Vector(up) if abs(d.dot(Vector(up))) < 0.98 else Vector((0, 1, 0))
        s = d.cross(up).normalized() * w / 2
        t = s.cross(d).normalized() * (h or w) / 2
        c = [-s - t, s - t, s + t, -s + t]
        for i in range(4):
            a, b = c[i], c[(i + 1) % 4]
            self.face([p0 + a, p0 + b, p1 + b, p1 + a][::-1], mat)
        if caps:
            self.face([p0 + q for q in c], mat)
            self.face([p1 + q for q in reversed(c)], mat)

    def lathe(self, cx, cy, prof, seg, mat, smooth=True, a0=0.0, sharp=32):
        """Turn a profile [(r, z), ...] (bottom to top, outside facing out) around a vertical axis."""
        def ring(r, z):
            if r < 1e-6:
                self.v.append(Vector((cx, cy, z)))
                return [len(self.v) - 1] * seg
            i = len(self.v)
            self.v.extend(Vector((cx + r * math.cos(a0 + TAU * k / seg), cy + r * math.sin(a0 + TAU * k / seg), z)) for k in range(seg))
            return list(range(i, i + seg))
        low = ring(*prof[0])
        for j in range(len(prof) - 1):
            (r0, z0), (r1, z1) = prof[j], prof[j + 1]
            mt = mat[j] if isinstance(mat, list) else mat
            if j:
                pr, pz = prof[j - 1]
                a = Vector((r0 - pr, z0 - pz)).angle(Vector((r1 - r0, z1 - z0)), 0)
                if math.degrees(a) > sharp:
                    low = ring(r0, z0)
            if not smooth:
                for k in range(seg):
                    n = (k + 1) % seg
                    q = lambda r, z, i: (cx + r * math.cos(a0 + TAU * i / seg), cy + r * math.sin(a0 + TAU * i / seg), z)
                    self.face([q(r0, z0, k), q(r0, z0, n), q(r1, z1, n), q(r1, z1, k)], mt)
                continue
            high = ring(r1, z1)
            for k in range(seg):
                n = (k + 1) % seg
                idx = [low[k], low[n], high[n], high[k]]
                self._f([i for q, i in enumerate(idx) if i not in idx[:q]], mt, True)
            low = high

    def hoop(self, cx, cy, r, z, t, seg, mat, h=None):
        """A thin square rail bent into a circle."""
        h = h or t
        self.lathe(cx, cy, [(r - t / 2, z), (r + t / 2, z), (r + t / 2, z + h), (r - t / 2, z + h), (r - t / 2, z)], seg, mat, sharp=30)

    # ---- walls and openings --------------------------------------------
    def facade(self, fr, w, h, holes, mat, depth=0.16, outline=None, smat=None, fmat=None, a0=None, b0=0.0):
        """A wall with real holes. Local x runs from -w/2 to w/2 unless a0 is given."""
        a0 = -w / 2 if a0 is None else a0
        outer = outline or rect(a0, a0 + w, b0, b0 + h)
        self._tess(fr, [outer] + [x.outline()[::-1] for x in holes], 0, mat)
        for x in holes:
            self.opening(fr, x, mat, x.depth or depth, x.smat or smat, x.fmat or fmat)

    def opening(self, fr, x, wall, depth, smat, fmat, base=0.0, proud=0.07):
        """Surround, reveals, frame and panes of one hole."""
        out = x.outline()
        n = len(out)
        P = fr.p
        front = base
        if x.sur and smat:
            front = base + proud
            big = offset(out, [0] + [x.sur] * (n - 1))
            for i in range(1, n):
                k = (i + 1) % n
                self.face([P(*out[i], front), P(*big[i], front), P(*big[k], front), P(*out[k], front)], smat)
                self.face([P(*big[i], base), P(*big[k], base), P(*big[k], front), P(*big[i], front)], smat)
            if x.sill:
                self.fbox(fr, x.x - x.w / 2 - x.sur - 0.05, x.x + x.w / 2 + x.sur + 0.05, x.y - 0.12, x.y, base, base + proud + 0.07, smat)
            if x.key:
                t = x.y + x.h
                kw = x.sur * 0.8
                self.extrude(fr, [(x.x - kw * 0.7, t - 0.03), (x.x + kw * 0.7, t - 0.03), (x.x + kw, t + x.sur * 1.5), (x.x - kw, t + x.sur * 1.5)], base, front + 0.05, smat)
        for i in range(1 if x.kind == 'void' else 0, n if depth > 0.005 else 0):  # a passage keeps the road as its floor
            a, b = out[i], out[(i + 1) % n]
            mt = smat if (x.sur and smat) else wall
            self.face([P(*a, front), P(*b, front), P(*b, base - depth), P(*a, base - depth)], mt)
        if x.kind == 'void':
            return
        if x.kind == 'door':
            self._door(fr, x, out, base - depth)
            return
        self._tess(fr, [out], base - depth, fmat or wall)
        t = min(0.06, x.w * 0.09)
        inner, half = offset(out, -t), t * 0.45
        sp = x.spring()
        if x.arch and x.ny > 1 or (x.arch and x.head and x.ny == 1 and x.h > x.w * 1.9):
            rows = [x.y + (sp - x.y) * i / x.ny for i in range(x.ny + 1)] + [x.y + x.h]
        else:
            rows = [x.y + x.h * i / x.ny for i in range(x.ny + 1)]
        n = self.light() if self.share else None
        for r in range(len(rows) - 1):
            for k in range(x.nx):
                l = x.x - x.w / 2 + x.w * k / x.nx
                q = clip(inner, l + half, l + x.w / x.nx - half, rows[r] + (half if r else 0), rows[r + 1] - half)
                if len(q) > 2:
                    self.pane([P(*c, base - depth + 0.035) for c in q], n)

    def _door(self, fr, x, out, c):
        """Boarded double door with strap lines and, if arched, a glazed fanlight."""
        mat = x.dmat or 'Wall_Timber'
        self._tess(fr, [out], c, x.fmat or 'Wall_Dark')
        inner = offset(out, -0.05)
        sp = x.spring() if x.arch in ('r', 's') else x.y + x.h
        n = max(2, x.nx)
        for k in range(n):
            l = x.x - x.w / 2 + x.w * k / n
            q = clip(inner, l + 0.02, l + x.w / n - 0.02, x.y, sp - 0.03)
            self._tess(fr, [q], c + 0.05, mat)
        if x.arch == 'r':
            m = self.light() if self.share else None
            for k in range(2):
                l = x.x - x.w / 2 + x.w * k / 2
                q = clip(inner, l + 0.03, l + x.w / 2 - 0.03, sp + 0.04, 99)
                if len(q) > 2: self.pane([fr.p(*z, c + 0.05) for z in q], m)

    def proud_window(self, fr, x, smat, fmat, wall_gap=0.25, out=0.1):
        """A framed window standing slightly out of a curved wall."""
        o = x.outline()
        big = offset(o, x.sur)
        P, n = fr.p, len(o)
        for i in range(n):
            k = (i + 1) % n
            self.face([P(*o[i], out), P(*big[i], out), P(*big[k], out), P(*o[k], out)], smat)
            self.face([P(*big[i], -wall_gap), P(*big[k], -wall_gap), P(*big[k], out), P(*big[i], out)], smat)
        y = H(x.x, x.y, x.w, x.h, x.arch, x.nx, x.ny, sur=0, sill=False, seg=x.seg, head=x.head, kind=x.kind, dmat=x.dmat)
        self.opening(fr, y, smat, 0.09, None, fmat, base=out)

    # ---- roofs and trims -------------------------------------------------
    def shingle(self, p0, p1, p2, p3, n, mat, lip=0.05):
        """Roof slope in stepped courses. p0-p1 is the eave (left to right seen from outside), p3-p2 the ridge."""
        p0, p1, p2, p3 = map(Vector, (p0, p1, p2, p3))
        nr = (p1 - p0).cross(((p3 + p2) - (p0 + p1))).normalized() * lip
        for i in range(n):
            a, b = i / n, (i + 1) / n
            l0, r0, l1, r1 = p0.lerp(p3, a), p1.lerp(p2, a), p0.lerp(p3, b), p1.lerp(p2, b)
            self.face([l0 + nr, r0 + nr, r1, l1], mat)
            self.face([l0, r0, r0 + nr, l0 + nr], mat)

    def seamed(self, p0, p1, p2, p3, step, mat, seam=None, w=0.05, h=0.05):
        """Metal roof slope with standing seams running up the fall line."""
        p0, p1, p2, p3 = map(Vector, (p0, p1, p2, p3))
        self.face([p0, p1, p2, p3], mat)
        e = (p1 - p0).normalized()
        nr = e.cross((p3 + p2) - (p0 + p1)).normalized()
        up = nr.cross(e)
        L = (p1 - p0).length
        x3, y3, x2 = (p3 - p0).dot(e), (p3 - p0).dot(up), (p2 - p0).dot(e)
        n = max(2, round(L / step))
        for i in range(1, n):
            s = L * i / n
            t = y3
            if s < x3: t = min(t, y3 * s / x3)
            if s > x2: t = min(t, y3 * (L - s) / (L - x2))
            if t > 0.15:
                a, b = p0 + e * s, p0 + e * s + up * t
                c = [-e * w / 2, e * w / 2]
                self.face([a + c[0] + nr * h, a + c[1] + nr * h, b + c[1] + nr * h, b + c[0] + nr * h], seam or mat)
                self.face([a + c[1], b + c[1], b + c[1] + nr * h, a + c[1] + nr * h], seam or mat)
                self.face([b + c[0], a + c[0], a + c[0] + nr * h, b + c[0] + nr * h], seam or mat)

    def quoins(self, x0, x1, y0, y1, z0, z1, mat, h=0.36, out=0.06, a=0.5, b=0.3, corners='0123'):
        n = max(2, round((z1 - z0) / h))
        h = (z1 - z0) / n
        for c, (x, y, sx, sy) in enumerate([(x0, y0, 1, 1), (x1, y0, -1, 1), (x1, y1, -1, -1), (x0, y1, 1, -1)]):
            if str(c) not in corners: continue
            for i in range(n):
                lx, ly = (a, b) if i % 2 else (b, a)
                xs, ys = sorted((x - sx * out, x + sx * lx)), sorted((y - sy * out, y + sy * ly))
                self.box(*xs, *ys, z0 + i * h + 0.02, z0 + (i + 1) * h - 0.02, mat)

    def railing(self, pts, h, mat, step=0.7, rails=2, t=0.05, closed=False, post=None, caps=True):
        pts = [Vector(p) for p in pts]
        segs = list(zip(pts, pts[1:] + pts[:1])) if closed else list(zip(pts, pts[1:]))
        for a, b in segs:
            n = max(1, round((b - a).length / step))
            for i in range(n + (0 if closed else (b is pts[-1]))):
                q = a.lerp(b, i / n)
                self.beam(q, q + Z * h, post or t, mat)
            for r in range(rails):
                zz = Z * (h * (r + 1) / rails)
                self.beam(a + zz, b + zz, t, mat, caps=caps)

    def balustrade(self, p0, p1, z, mat, h=0.62, step=0.26, post=True):
        """Stone balustrade between two ground points."""
        a, b = Vector((*p0, z)), Vector((*p1, z))
        L = (b - a).length
        ang = math.atan2(b.y - a.y, b.x - a.x)
        mid = (a + b) / 2
        self.cbox(mid.x, mid.y, z, L, 0.26, 0.1, mat, math.degrees(ang))
        self.cbox(mid.x, mid.y, z + h - 0.1, L, 0.28, 0.1, mat, math.degrees(ang), bottom=True)
        n = max(1, int(L / step))
        for i in range(n):
            q = a.lerp(b, (i + 0.5) / n)
            self.lathe(q.x, q.y, [(0.05, z + 0.1), (0.095, z + 0.25), (0.04, z + h - 0.1)], 4, mat, smooth=False, a0=ang + math.pi / 4)

    def column(self, cx, cy, z0, z1, r, mat, seg=12):
        h = z1 - z0
        self.cbox(cx, cy, z0, r * 2.9, r * 2.9, 0.14, mat)
        self.lathe(cx, cy, [(r * 1.35, z0 + 0.14), (r * 1.35, z0 + 0.24), (r * 1.05, z0 + 0.32), (r, z0 + 0.32 + h * 0.25), (r * 0.84, z1 - 0.36), (r * 0.98, z1 - 0.32), (r * 1.3, z1 - 0.16)], seg, mat)
        self.cbox(cx, cy, z1 - 0.16, r * 2.8, r * 2.8, 0.16, mat, bottom=True)

    def ashlar(self, fr, a0, a1, b0, b1, holes, mat, n, seed, w=(0.4, 0.8), h=0.3, proud=0.03, radius=None):
        """Scatter a few slightly raised stones over a wall. radius bends them around a tower."""
        r, used = random.Random(seed), []
        for _ in range(n * 6):
            if len(used) >= n: break
            ww = r.uniform(*w)
            a, row = r.uniform(a0, a1 - ww), r.randrange(max(1, int((b1 - b0) / h)))
            b = b0 + row * h
            if b + h > b1: continue
            box = (a - 0.05, a + ww + 0.05, b, b + h)
            hit = lambda q: not (box[1] < q[0] or box[0] > q[1] or box[3] <= q[2] + 1e-6 or box[2] >= q[3] - 1e-6)
            if any(hit(q) for q in used) or any(hit((x.x - x.w / 2 - 0.2, x.x + x.w / 2 + 0.2, x.y - 0.2, x.y + x.h + 0.3)) for x in holes): continue
            used.append(box)
            self.fbox(fr, a, a + ww, b + 0.02, b + h - 0.02, 0, proud, mat)

    def bracket(self, fr, x, w, z0, z1, d, mat, toe=0.05, mid=0.45):
        """A corbel: thin at the foot, curving out to depth d under what it carries."""
        P, a, c = fr.p, x - w / 2, x + w / 2
        pr = [(0, z0), (toe, z0), (d * mid, z0 + (z1 - z0) * 0.5), (d, z1 - (z1 - z0) * 0.2), (d, z1), (0, z1)]
        for i in range(4):
            (d0, y0), (d1, y1) = pr[i], pr[i + 1]
            self.face([P(a, y0, d0), P(c, y0, d0), P(c, y1, d1), P(a, y1, d1)], mat)
        self.face([P(a, y, q) for q, y in pr], mat)
        self.face([P(c, y, q) for q, y in reversed(pr)], mat)

    def lantern(self, x, y, z, mat='Wall_Dark', s=0.3, h=0.42):
        """A small lamp: dark base and cap, glowing body. z is the bottom."""
        self.cbox(x, y, z, s * 0.8, s * 0.8, 0.06, mat, bottom=True)
        self.lathe(x, y, [(s * 0.42, z + 0.06), (s * 0.58, z + h)], 4, 'Light', smooth=False, a0=math.pi / 4)
        self.lathe(x, y, [(0, z + h), (s * 0.8, z + h), (0, z + h + s * 0.75)][1:], 4, mat, smooth=False, a0=math.pi / 4)
        self.cbox(x, y, z + h - 0.03, s * 1.1, s * 1.1, 0.03, mat, bottom=True)

    def lamp_post(self, x, y, z, h=1.7, mat='Wall_Dark'):
        self.lathe(x, y, [(0.13, z), (0.13, z + 0.2), (0.05, z + 0.32), (0.04, z + h)], 6, mat)
        self.lantern(x, y, z + h, mat, 0.26, 0.36)

    def steps(self, fr, w, n, rise, run, mat, side=None):
        """A flight of steps down from the wall plane. fr origin is the top landing edge at ground level."""
        for i in range(n):
            self.fbox(fr, -w / 2, w / 2, 0, rise * (n - i), run * i, run * (i + 1), mat, skip='kb')

    def crate(self, cx, cy, z, s, mat, trim, rot=0.0, h=None):
        h = h or s
        self.cbox(cx, cy, z, s, s, h, mat, rot)
        a = math.radians(rot)
        for k in range(4):
            t = a + k * math.pi / 2
            fr = Fr((cx + math.sin(t) * s / 2, cy - math.cos(t) * s / 2, z), (math.sin(t), -math.cos(t), 0))
            self.fbox(fr, -s / 2, s / 2, 0, h * 0.16, 0, 0.03, trim, skip='kb')
            self.fbox(fr, -s / 2, s / 2, h * 0.84, h, 0, 0.03, trim)

    def block(self, x0, x1, y0, y1, z0, z1, holes, mat, skip='', **kw):
        """Four walls of a building. holes: dict of side letter (f r k l) -> openings, local x from the wall center."""
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for k, o, n, w in (('f', (cx, y0, 0), (0, -1, 0), x1 - x0), ('r', (x1, cy, 0), (1, 0, 0), y1 - y0),
                           ('k', (cx, y1, 0), (0, 1, 0), x1 - x0), ('l', (x0, cy, 0), (-1, 0, 0), y1 - y0)):
            if k not in skip:
                self.facade(Fr(o, n), w, z1 - z0, holes.get(k, []), mat, b0=z0, **kw)

    def hip(self, x0, x1, y0, y1, z, rise, inset, mat, cap, over=0.3, n=9, seam=0.0, soffit=None):
        """Hipped roof with the ridge along x (or a pyramid when inset reaches the middle). Returns the ridge height."""
        e = [(x, y, z) for x, y in offset(rect(x0, x1, y0, y1), over)]
        cy = (y0 + y1) / 2
        inset = min(inset, (x1 - x0) / 2)
        a, c = (x0 + inset, cy, z + rise), (x1 - inset, cy, z + rise)
        for q in ((e[0], e[1], c, a), (e[1], e[2], c, c), (e[2], e[3], a, c), (e[3], e[0], a, a)):
            self.seamed(*q, seam, mat) if seam else self.shingle(*q, n, mat)
        self.face([(x, y, z) for x, y, _ in reversed(e)], soffit or cap)
        for p, q in ((e[0], a), (e[1], c), (e[2], c), (e[3], a)):
            self.beam(Vector(p) + Z * 0.03, Vector(q) + Z * 0.05, 0.13, cap)
        if a != c:
            self.beam(Vector(a) + Z * 0.05, Vector(c) + Z * 0.05, 0.17, cap, caps=True)
        return z + rise

    def dormer(self, fr, x, z0, w, h, depth, rise, wall, roof, smat, fmat, arch=''):
        """A gabled dormer whose front lies in the wall plane fr and runs back into the roof."""
        P, l, r, t = fr.p, x - w / 2, x + w / 2, z0 + h
        hole = H(x, z0 + 0.28, w - 0.34, h - 0.34, arch, sur=0.08, sill=True, seg=6)
        self.facade(fr, 0, 0, [hole], wall, outline=[(l, z0), (r, z0), (r, t), (x, t + rise), (l, t)], depth=0.1, smat=smat, fmat=fmat)
        self.face([P(l, z0, -depth), P(l, z0, 0), P(l, t, 0), P(l, t, -depth)], wall)
        self.face([P(r, z0, 0), P(r, z0, -depth), P(r, t, -depth), P(r, t, 0)], wall)
        o, k, th = 0.12, rise / (w / 2), 0.07
        le, re, ey = l - o, r + o, t - o * k
        for a, b in (((le, ey), (x, t + rise)), ((x, t + rise), (re, ey))):
            up = [(a[0], a[1] + th), (b[0], b[1] + th)]
            self.face([P(*up[0], 0.12), P(*up[1], 0.12), P(*up[1], -depth), P(*up[0], -depth)], roof)
            self.face([P(*a, 0.12), P(*b, 0.12), P(*up[1], 0.12), P(*up[0], 0.12)], smat)
            self.face([P(*b, 0.12), P(*a, 0.12), P(*a, 0), P(*b, 0)], smat)
        self.face([P(le, ey, -depth), P(le, ey, 0.12), P(le, ey + th, 0.12), P(le, ey + th, -depth)], roof)
        self.face([P(re, ey, 0.12), P(re, ey, -depth), P(re, ey + th, -depth), P(re, ey + th, 0.12)], roof)

    def dentils(self, poly, z0, z1, d, mat, step=0.3, w=0.13):
        for i in range(len(poly)):
            a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
            L = (b - a).length
            e = (b - a) / L
            fr = Fr((*((a + b) / 2), 0), (e.y, -e.x, 0))
            n = int(L / step)
            for k in range(n):
                x = -L / 2 + (k + 0.5) * L / n
                self.fbox(fr, x - w / 2, x + w / 2, z0, z1, 0, d, mat, skip='kt')

    def disc(self, fr, x, y, r, c, mat, n=20):
        self.face([fr.p(x + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n), c) for i in range(n)], mat)

    def collar(self, fr, x, y, r0, r1, c0, c1, mat, n=20):
        """A round molding standing on a wall, r0 inside, r1 outside."""
        q = lambda r, i, c: fr.p(x + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n), c)
        for i in range(n):
            k = i + 1
            self.face([q(r0, i, c1), q(r1, i, c1), q(r1, k, c1), q(r0, k, c1)], mat)
            self.face([q(r1, i, c0), q(r1, k, c0), q(r1, k, c1), q(r1, i, c1)], mat)
            self.face([q(r0, k, c0), q(r0, i, c0), q(r0, i, c1), q(r0, k, c1)], mat)

    def clock(self, fr, x, y, r, trim, dark, c=0.0, n=20, hour=10.15):
        self.disc(fr, x, y, r, c + 0.05, 'Light', n)
        self.collar(fr, x, y, r * 0.97, r * 1.18, c, c + 0.14, trim, n)
        for i in range(12):
            a = TAU * i / 12
            d, s = Vector((math.sin(a), math.cos(a))), Vector((math.cos(a), -math.sin(a))) * r * (0.05 if i % 3 == 0 else 0.028)
            p, q = d * r * 0.76, d * r * 0.93
            self.face([fr.p(x + z.x, y + z.y, c + 0.075) for z in (p - s, p + s, q + s, q - s)], dark)
        for a, l, w in ((TAU * hour / 12, 0.5, 0.075), (TAU * (hour % 1), 0.76, 0.05)):
            d, s = Vector((math.sin(a), math.cos(a))) * r, Vector((math.cos(a), -math.sin(a))) * r * w
            self.face([fr.p(x + z.x, y + z.y, c + 0.1) for z in (-d * 0.15 - s, -d * 0.15 + s, d * l + s * 0.5, d * l - s * 0.5)], dark)
        self.disc(fr, x, y, r * 0.09, c + 0.11, dark, 8)

    def truss(self, p0, p1, w, bays, mat, t=0.06, taper=0.5, up=Z):
        """A square lattice boom from p0 to p1."""
        p0, p1 = Vector(p0), Vector(p1)
        d = (p1 - p0).normalized()
        s = d.cross(Vector(up)).normalized()
        v = s.cross(d)
        k = lambda i, f: p0.lerp(p1, f) + (s * (-1, 1, 1, -1)[i] + v * (-1, -1, 1, 1)[i]) * w / 2 * (1 - (1 - taper) * f)
        for i in range(4):
            self.beam(k(i, 0), k(i, 1), t, mat, caps=True)
            for j in range(bays):
                a, b = (i, (i + 1) % 4) if j % 2 else ((i + 1) % 4, i)
                self.beam(k(a, j / bays), k(b, (j + 1) / bays), t * 0.7, mat)

    # ---- boats ---------------------------------------------------------
    def hull(self, stations, mats, sharp=()):
        """Loft both sides of a hull. stations: bow (-Y) to stern, each a list of (x, y, z) from keel to rail.
        mats: one per strip; strips listed in sharp start a new smoothing group."""
        m, n = len(stations[0]), len(stations)
        for side in (1, -1):
            low = None
            for k in range(m - 1):
                if low is None or k in sharp or mats[k] != mats[k - 1]:
                    low = len(self.v); self.v += [Vector((s[k][0] * side, s[k][1], s[k][2])) for s in stations]
                high = len(self.v); self.v += [Vector((s[k + 1][0] * side, s[k + 1][1], s[k + 1][2])) for s in stations]
                for i in range(n - 1):
                    q = [low + i, low + i + 1, high + i + 1, high + i]
                    self._f(q if side > 0 else q[::-1], mats[k], True)
                low = high

    def deck(self, edge, z, mat):
        """Deck strip between (x, y) half-breadths, bow to stern. z is a number or one per point."""
        zs = z if isinstance(z, list) else [z] * len(edge)
        for ((x0, y0), z0), ((x1, y1), z1) in zip(zip(edge, zs), list(zip(edge, zs))[1:]):
            self.face([(-x0, y0, z0), (x0, y0, z0), (x1, y1, z1), (-x1, y1, z1)], mat)

    def cabin(self, poly, z0, z1, wins, mat, **kw):
        """Walls over a CCW ground polygon; wins(i, length) gives the openings of edge i."""
        for i in range(len(poly)):
            a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
            L = (b - a).length; e = (b - a) / L
            self.facade(Fr((*((a + b) / 2), 0), (e.y, -e.x, 0)), L, z1 - z0, wins(i, L), mat, b0=z0, **kw)

    # ---- output -----------------------------------------------------------
    def mesh(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.v], [], self.f)
        for k in self.names:
            m = bpy.data.materials.new(k)
            m.use_nodes = True
            m.use_backface_culling = True
            p = m.node_tree.nodes['Principled BSDF']
            p.inputs['Base Color'].default_value = (*lin(self.palette[k]), 1)
            p.inputs['Roughness'].default_value = 0.75
            me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m)
        me.polygons.foreach_set('use_smooth', self.s)
        uv = me.uv_layers.new(name='UVMap').data
        for poly, c in zip(me.polygons, self.uv):
            for li in poly.loop_indices:
                uv[li].uv = c or (0.0, 0.0)
        me.validate(clean_customdata=False)
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def export(self, name):
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        for m in list(bpy.data.materials):  # a second model in one run must not get names like Window.001
            bpy.data.materials.remove(m)
        used = sorted(set(self.m))
        remap = {o: i for i, o in enumerate(used)}
        self.names, self.m = [self.names[i] for i in used], [remap[i] for i in self.m]
        ob = self.mesh(name)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        os.makedirs(MODELS, exist_ok=True)
        path = os.path.join(MODELS, name + '.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                                  export_animations=False, export_cameras=False, export_lights=False, export_skins=False, export_morph=False,
                                  export_draco_mesh_compression_enable=False, export_image_format='NONE')
        ob.data.calc_loop_triangles()
        d = [(min(v[i] for v in self.v), max(v[i] for v in self.v)) for i in range(3)]
        print(f'BUILT {name}: tris={len(ob.data.loop_triangles)} panes={self.panes} mats={len(self.names)} kb={os.path.getsize(path) // 1024} '
              + ' '.join(f'{a}[{lo:.2f},{hi:.2f}]' for a, (lo, hi) in zip('xyz', d)))


P = {  # shared palette, sRGB
    'Window': '#2b3846', 'Light': '#ffd79a',
    'Stone': '#c6b594', 'Trim': '#e2d6bb', 'Brick': '#97604a', 'Red': '#b5523c', 'White': '#e4dccb', 'Slate': '#5f7080',
    'Steel': '#a9b5bd', 'Dark': '#3a4149', 'Copper': '#4b8b7a', 'Brass': '#b8a06a', 'Ochre': '#d29a3e', 'Timber': '#6b5440',
}


def row(xs, y, w, h, *a, **k):
    return [H(x, y, w, h, *a, **k) for x in xs]


def spread(n, step, mid=0.0):
    return [mid + (i - (n - 1) / 2) * step for i in range(n)]


def pal(*names, **extra):
    d = {('Wall_' + n if n not in ('Window', 'Light') else n): P[n] for n in ('Window', 'Light') + names}
    d.update({'Wall_' + k: v for k, v in extra.items()})
    return d
