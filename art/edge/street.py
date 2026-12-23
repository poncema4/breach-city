"""Street things: four vehicles, three trees and the harbor lamp. -- car-1 tree-2 lamp ... (default: all)"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

PAINT, GLASS, DARKC, HEAD, TAIL = 'Paint', 'Glass', 'Dark', 'Head', 'Tail'


def car():
    b = K()
    b.names = [PAINT, GLASS, DARKC, HEAD, TAIL]
    b.palette = {PAINT: '#8f4438', GLASS: '#26313b', DARKC: '#23272c', HEAD: '#ffe9b8', TAIL: '#c2362a'}
    return b


def body(b, stations):
    """Smooth lower body. stations front to back: (y, half width, sill z, shoulder z, top z)."""
    st = [[(w * 0.95, y, z0), (w, y, z0 + (zs - z0) * 0.35), (w * 0.985, y, zs), (w * 0.86, y, zt), (0, y, zt + 0.012)] for y, w, z0, zs, zt in stations]
    b.hull(st, [PAINT] * 4, sharp=(3,))
    for s, f in ((st[0], 1), (st[-1], -1)):
        r = [(x, y, z) for x, y, z in s]; q = [(-x, y, z) for x, y, z in reversed(r[:-1])]
        ring = r + q; b.face(ring if f > 0 else ring[::-1], PAINT)


def wheels(b, ys, w, r=0.155, t=0.12, n=10):
    for y in ys:
        for s in (-1, 1):
            c = [(y + r * math.sin(TAU * i / n), r - r * math.cos(TAU * i / n)) for i in range(n)]
            x0, x1 = s * (w - t), s * w
            for i in range(n):
                (a, za), (c2, zc) = c[i], c[(i + 1) % n]
                f = [(x0, a, za), (x0, c2, zc), (x1, c2, zc), (x1, a, za)]; b.face(f if s < 0 else f[::-1], DARKC)
            f = [(x1, a, z) for a, z in c]; b.face(f if s > 0 else f[::-1], DARKC)
            h = [(x1 + s * 0.008, y + r * 0.52 * math.cos(TAU * i / 6), r + r * 0.52 * math.sin(TAU * i / 6)) for i in range(6)]; b.face(h if s > 0 else h[::-1], PAINT)


def glasshouse(b, low, high, z0, z1, sides, front=0.05, back=0.05, roof=0.03):
    """Tapered cabin with glass set into painted pillars. low/high: (half width, y front, y back)."""
    (w0, f0, k0), (w1, f1, k1) = low, high
    L = [(-w0, f0, z0), (w0, f0, z0), (w0, k0, z0), (-w0, k0, z0)]; T = [(-w1, f1, z1), (w1, f1, z1), (w1, k1, z1), (-w1, k1, z1)]
    for i in range(4):
        a, c, d, u = (Vector(q) for q in (L[i], L[(i + 1) % 4], T[(i + 1) % 4], T[i]))
        b.face([a, c, d, u], PAINT)
        nr = (c - a).cross(u - a).normalized() * 0.008
        g = lambda s, t: a.lerp(c, s).lerp(u.lerp(d, s), t) + nr
        for s0, s1 in ({0: ((front, 1 - front),), 2: ((back, 1 - back),)}.get(i) or (sides if i == 1 else tuple((1 - q, 1 - p) for p, q in reversed(sides)))):
            b.face([g(s0, 0.1), g(s1, 0.1), g(s1, 0.86), g(s0, 0.86)], GLASS)
    e = [(x * 0.86, f1 + (0.05 if y == f1 else (k1 - f1) - 0.05), z1 + roof) for x, y, _ in T]
    for i in range(4): b.face([T[i], T[(i + 1) % 4], e[(i + 1) % 4], e[i]], PAINT)
    b.face(e, PAINT)


def lights(b, y0, y1, w, zh, zt, hw=0.15, hh=0.075, tw=0.12, th=0.07):
    f, k = Fr((0, y0, 0), (0, -1, 0)), Fr((0, y1, 0), (0, 1, 0))
    for s in (-1, 1):
        b.fbox(f, *sorted((s * w, s * (w - hw))), zh, zh + hh, 0, 0.014, HEAD); b.fbox(k, *sorted((s * w, s * (w - tw))), zt, zt + th, 0, 0.014, TAIL)


def sedan():
    b = car(); w = 0.43
    body(b, [(-0.93, w * 0.86, 0.17, 0.33, 0.37), (-0.86, w * 0.96, 0.13, 0.37, 0.42), (-0.4, w, 0.12, 0.4, 0.46), (0.45, w, 0.12, 0.41, 0.47), (0.86, w * 0.96, 0.14, 0.4, 0.45), (0.93, w * 0.88, 0.18, 0.36, 0.4)])
    glasshouse(b, (0.375, -0.42, 0.66), (0.3, -0.14, 0.42), 0.455, 0.68, ((0.07, 0.46), (0.51, 0.9)))
    wheels(b, (-0.58, 0.57), 0.445, 0.15)
    lights(b, -0.93, 0.93, 0.34, 0.265, 0.29)
    for y0, y1 in ((-0.95, -0.88), (0.88, 0.95)): b.box(-0.39, 0.39, y0, y1, 0.15, 0.22, DARKC, skip='')
    b.fbox(Fr((0, -0.93, 0), (0, -1, 0)), -0.16, 0.16, 0.25, 0.33, 0, 0.008, DARKC)
    return b


def van():
    b = car(); w = 0.43
    body(b, [(-1.03, w * 0.88, 0.17, 0.36, 0.42), (-0.96, w * 0.97, 0.13, 0.42, 0.48), (-0.62, w, 0.12, 0.47, 0.55), (0.98, w, 0.12, 0.47, 0.55), (1.03, w * 0.97, 0.15, 0.47, 0.55)])
    glasshouse(b, (0.41, -0.72, 1.0), (0.355, -0.44, 0.96), 0.54, 0.94, ((0.03, 0.24), (0.28, 0.45)), back=0.14)
    for s in (-1, 1):  # rub rail
        fr = Fr((s * 0.392, 0.45, 0), (s, 0, 0)); b.fbox(fr, -0.44, 0.44, 0.565, 0.585, 0, 0.03, DARKC)
    wheels(b, (-0.64, 0.62), 0.445, 0.155)
    lights(b, -1.03, 1.03, 0.35, 0.28, 0.4, th=0.12, tw=0.07)
    for y0, y1 in ((-1.05, -0.98), (0.99, 1.05)): b.box(-0.4, 0.4, y0, y1, 0.15, 0.22, DARKC, skip='')
    b.fbox(Fr((0, -1.03, 0), (0, -1, 0)), -0.17, 0.17, 0.27, 0.36, 0, 0.008, DARKC)
    b.box(-0.26, 0.26, 0.1, 0.8, 0.97, 1.0, DARKC)
    return b


def truck():
    b = car(); w = 0.42
    b.box(-0.3, 0.3, -1.1, 1.3, 0.2, 0.3, DARKC, skip='')
    body(b, [(-1.33, w * 0.9, 0.2, 0.42, 0.48), (-1.27, w * 0.98, 0.16, 0.48, 0.55), (-0.62, w, 0.16, 0.5, 0.56)])
    glasshouse(b, (0.4, -1.24, -0.62), (0.34, -1.05, -0.66), 0.55, 0.93, ((0.1, 0.86),), back=0.2)
    p = [(-0.44, -0.55), (0.44, -0.55), (0.44, 1.33), (-0.44, 1.33)]
    b.prism(p, 0.32, 1.32, PAINT, ch=0.03, bottom=True)
    for s in (-1, 1):
        fr = Fr((s * 0.44, 0.39, 0), (s, 0, 0))
        for z in (0.32, 1.22): b.fbox(fr, -0.94, 0.94, z, z + 0.05, 0, 0.012, DARKC)
        for x in (-0.47, 0.0, 0.47): b.fbox(fr, x - 0.012, x + 0.012, 0.37, 1.22, 0, 0.01, DARKC, skip='kbt')
        b.box(*sorted((s * 0.42, s * 0.5)), -1.08, -1.03, 0.62, 0.78, DARKC, skip='')
    k = Fr((0, 1.33, 0), (0, 1, 0)); b.fbox(k, -0.38, 0.38, 0.4, 1.22, 0, 0.012, DARKC)
    for z in (0.44, 0.7, 0.96): b.fbox(k, -0.35, 0.35, z, z + 0.22, 0.012, 0.022, PAINT)
    wheels(b, (-0.93, 0.85), 0.45, 0.175)
    lights(b, -1.33, 1.33, 0.35, 0.3, 0.33, th=0.05)
    b.box(-0.39, 0.39, -1.35, -1.28, 0.18, 0.26, DARKC, skip=''); b.fbox(Fr((0, -1.33, 0), (0, -1, 0)), -0.18, 0.18, 0.29, 0.42, 0, 0.008, DARKC)
    return b


def bus():
    b = car(); w = 0.45
    st = [(-1.58, 0.36, 0.2, 1.0), (-1.52, w - 0.02, 0.14, 1.06), (1.52, w - 0.02, 0.14, 1.06), (1.58, 0.38, 0.2, 1.0)]
    b.hull([[(x * 0.97, y, z0), (x, y, z0 + 0.1), (x, y, z1 - 0.1), (x * 0.86, y, z1), (0, y, z1 + 0.025)] for y, x, z0, z1 in st], [PAINT] * 4, sharp=(2, 3))
    for y, x, z0, z1, f in ((-1.58, 0.36, 0.2, 1.0, 1), (1.58, 0.38, 0.2, 1.0, -1)):
        r = [(x * 0.97, y, z0), (x, y, z0 + 0.1), (x, y, z1 - 0.1), (x * 0.86, y, z1), (0, y, z1 + 0.025)]; ring = r + [(-a, c, d) for a, c, d in reversed(r[:-1])]; b.face(ring if f > 0 else ring[::-1], PAINT)
    for s in (-1, 1):
        fr = Fr((s * (w - 0.02), 0, 0), (s, 0, 0))
        for i in range(7):
            a = -1.42 + i * 0.41; b.face([fr.p(a, 0.56, 0.01), fr.p(a + 0.36, 0.56, 0.01), fr.p(a + 0.36, 0.89, 0.01), fr.p(a, 0.89, 0.01)], GLASS)
        b.fbox(fr, -1.5, 1.5, 0.46, 0.5, 0, 0.014, DARKC)
    fr = Fr((0.43, 0, 0), (1, 0, 0))
    for y in (-1.21, 0.2): b.fbox(fr, y - 0.13, y + 0.13, 0.19, 0.54, 0, 0.018, GLASS)  # doors
    f, k = Fr((0, -1.58, 0), (0, -1, 0)), Fr((0, 1.58, 0), (0, 1, 0))
    b.fbox(f, -0.32, 0.32, 0.5, 0.82, 0, 0.012, GLASS); b.fbox(f, -0.26, 0.26, 0.86, 0.96, 0, 0.014, HEAD); b.fbox(k, -0.3, 0.3, 0.6, 0.86, 0, 0.012, GLASS)
    lights(b, -1.58, 1.58, 0.33, 0.31, 0.32, th=0.1, tw=0.08)
    for y0, y1 in ((-1.61, -1.54), (1.54, 1.61)): b.box(-0.38, 0.38, y0, y1, 0.17, 0.25, DARKC, skip='')
    wheels(b, (-0.86, 0.98), 0.455, 0.17)
    b.box(-0.25, 0.25, 0.3, 1.1, 1.06, 1.14, DARKC); b.box(-0.2, 0.2, -0.9, -0.5, 1.06, 1.11, DARKC)
    return b


def tree(kind):
    b = K()
    b.names = ['Leaf', 'Trunk']; b.palette = {'Leaf': ('#5d7a4a', '#6f7f45', '#4f7054')[kind - 1], 'Trunk': '#5f4b3a'}
    L, T = 'Leaf', 'Trunk'
    if kind == 1:  # broad lime tree
        b.lathe(0, 0, [(0.13, 0), (0.075, 0.25), (0.06, 1.15), (0.04, 1.7)], 6, T)
        b.beam((0, 0, 1.0), (0.42, 0.1, 1.6), 0.05, T); b.beam((0, 0, 1.1), (-0.36, -0.18, 1.65), 0.05, T)
        b.blob(0, 0, 2.15, 0.78, 4, 0.92, L, 1); b.blob(0.5, 0.12, 1.75, 0.44, 7, 0.85, L); b.blob(-0.46, -0.24, 1.8, 0.46, 9, 0.85, L); b.blob(-0.1, 0.5, 1.72, 0.42, 12, 0.85, L); b.blob(0.15, -0.5, 1.72, 0.38, 13, 0.85, L)
    elif kind == 2:  # upright, several clear masses
        b.lathe(0.0, 0, [(0.12, 0), (0.07, 0.22), (0.055, 1.0), (0.035, 2.1)], 6, T)
        b.beam((0, 0, 0.95), (-0.3, 0.15, 1.45), 0.045, T); b.beam((0, 0, 1.2), (0.3, -0.12, 1.75), 0.045, T)
        for x, y, z, r, s in ((0, 0, 2.55, 0.46, 1), (-0.36, 0.18, 1.6, 0.42, 2), (0.36, -0.14, 1.9, 0.46, 3), (0.05, 0.36, 2.1, 0.44, 4), (-0.2, -0.3, 2.15, 0.44, 5), (0.12, -0.05, 1.55, 0.44, 6)): b.blob(x, y, z, r, s * 7, 1.0, L)
        b.blob(-0.05, 0.05, 2.0, 0.55, 50, 1.1, L)
    else:  # tall poplar-like cone
        b.lathe(0, 0, [(0.11, 0), (0.065, 0.2), (0.05, 0.9)], 6, T)
        rnd, seg = random.Random(5), 9
        prof = [(0.05, 0.62), (0.42, 0.78), (0.58, 1.12), (0.55, 1.6), (0.46, 2.1), (0.32, 2.6), (0.15, 2.98), (0.0, 3.16)]
        rings = []
        for j, (r, z) in enumerate(prof):
            base = len(b.v); a0 = j * 0.35
            if r == 0: b.v.append(Vector((0.02, 0, z))); rings.append([base] * seg); continue
            for k in range(seg):
                q = r * rnd.uniform(0.82, 1.16); a = a0 + TAU * k / seg; b.v.append(Vector((q * math.cos(a), q * math.sin(a), z + rnd.uniform(-0.07, 0.07))))
            rings.append(list(range(base, base + seg)))
        for l, h in zip(rings, rings[1:]):
            for k in range(seg):
                n = (k + 1) % seg; idx = [l[k], l[n], h[n], h[k]]; idx = [v for i, v in enumerate(idx) if v not in idx[:i]]
                for tri in ([idx[:3], [idx[0], idx[2], idx[3]]] if len(idx) == 4 else [idx]): b._f(tri, L, True)
        b._f(rings[0][::-1], L, False)
        for x, y, z, r, s in ((0.3, 0.2, 1.2, 0.34, 2), (-0.32, 0.1, 1.35, 0.34, 3), (0.02, -0.34, 1.05, 0.34, 4)): b.blob(x, y, z, r, s, 1.1, L)
    return b


def lamp():
    b = K()
    b.names = ['Metal', 'Light']; b.palette = {'Metal': '#3a4149', 'Light': '#ffd79a'}
    M = 'Metal'
    b.lathe(0, 0, [(0.17, 0), (0.17, 0.12), (0.1, 0.2), (0.09, 0.62), (0.055, 0.7), (0.035, 2.95)], 6, M)
    b.beam((-0.26, 0, 2.62), (0.26, 0, 2.62), 0.035, M, caps=True)
    b.lathe(0, 0, [(0.035, 2.95), (0.13, 3.02), (0.13, 3.06)], 6, M, sharp=20)
    b.lathe(0, 0, [(0.115, 3.06), (0.18, 3.36)], 6, 'Light')
    b.lathe(0, 0, [(0.17, 3.36), (0.25, 3.355), (0.1, 3.5), (0.035, 3.54), (0, 3.6)], 6, M, sharp=20)
    return b


MAKE = {'car-1': sedan, 'car-2': van, 'car-3': truck, 'car-4': bus, 'tree-1': lambda: tree(1), 'tree-2': lambda: tree(2), 'tree-3': lambda: tree(3), 'lamp': lamp}
if __name__ == '__main__':
    for k in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else MAKE):
        MAKE[k]().export(k)
