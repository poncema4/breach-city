"""Offices 6 to 10. Run with the number: blender -b --factory-startup -P art/edge/office_b.py -- 6"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from office_a import floors


def slab():
    """6: modernist slab on columns, low wing behind, roof terrace."""
    b = K('#c08a3c', Leafy='#6b7f4e')
    X, y0, y1, g, h, n = 4.3, -3.3, 0.9, 2.35, 1.3, 8
    p, top = rect(-X, X, y0, y1), g + n * h
    # glass lobby set back, round columns in front of it
    L = rect(-3.1, 3.1, -2.2, 0.9)
    b.walls(L, lambda i, fr, w: b.grid(fr, w, 0, g, 6 if i % 2 == 0 else 3, [(0.12, g - 0.25)], pier=0.08, d=0.06, sp=0.01, pm=DARK, doors=(2, 3) if i == 0 else (), nx=1, dm=TRIM) if i != 2 else None)
    for x in spread(5, 1.95):
        for y in (y0 + 0.4, y1 - 0.4): b.lathe(x, y, [(0.19, 0), (0.19, g)], 10, TRIM)
    b.face([(x, y, g) for x, y in reversed(p)], TRIM)
    b.box(-3.4, 3.4, -4.4, -2.25, 0, 0.1, TRIM)
    b.fbox(Fr((0, -2.2, 0), (0, -1, 0)), -1.5, 1.5, g - 0.32, g - 0.22, 0, 2.2, TRIM, skip='k')
    for x in (-1.2, 1.2): b.lathe(x, -4.2, [(0.05, 0.1), (0.05, g - 0.32)], 6, DARK)
    b.fbox(Fr((0, -4.4, 0), (0, -1, 0)), -1.4, 1.4, g - 0.3, g - 0.24, 0, 0.03, 'Light')
    rows = [(g + i * h + 0.42, g + (i + 1) * h - 0.06) for i in range(n)]
    f, k = Fr((0, y0, 0), (0, -1, 0)), Fr((0, y1, 0), (0, 1, 0))
    b.grid(f, 2 * X, g, top, 9, rows, pier=0.1, end=0.24, d=0.3, sp=0.12, pm=TRIM, sm=MAIN, fm=DARK)
    b.grid(k, 2 * X, g, top, 9, rows, pier=0.1, end=0.24, d=0.2, sp=0.06, pm=TRIM, sm=MAIN, fm=DARK)
    for i in range(1, n, 2):  # staggered balconies
        for x in ((-2.74, 0.0, 2.74) if i % 4 == 1 else (-1.83, 0.91, 3.66)):
            z = g + i * h
            b.fbox(f, x - 0.85, min(x + 0.85, 4.3), z - 0.06, z + 0.04, 0, 0.6, TRIM); b.fbox(f, x - 0.85, min(x + 0.85, 4.3), z + 0.04, z + 0.42, 0.55, 0.6, AWN)
    for s in (-1, 1):  # solid gable ends with a stair window strip
        fr = Fr((s * X, (y0 + y1) / 2, 0), (s, 0, 0)); w = y1 - y0
        b.grid(fr, w, g, top, 1, [(g + 0.4, top - 0.5)], pier=1.72, d=0.2, sp=0.0201, nx=1, ny=1, blank=((0, 0),))
        for i in range(n * 2 - 1):
            z = g + 0.5 + i * 0.62
            if z + 0.5 < top - 0.5: b.pane([fr.p(-0.32, z, -0.14), fr.p(0.32, z, -0.14), fr.p(0.32, z + 0.54, -0.14), fr.p(-0.32, z + 0.54, -0.14)])
        for y in (-1.3, 1.3): b.fbox(fr, y - 0.02, y + 0.02, g, top, 0, 0.04, TRIM, skip='kbt')
    b.sweep(p, [(0, top), (0.1, top), (0.1, top + 0.16), (-0.12, top + 0.16), (-0.12, top + 0.06)], TRIM); b.fill([offset(p, -0.12)], top + 0.06, ROOF)
    r = offset(p, -0.02); b.railing([(x, y, top + 0.16) for x, y in r], 0.4, DARK, step=1.4, t=0.035, closed=True, caps=False)
    t = top + 0.06  # terrace: core, pavilion, pergola, trees
    b.box(-1.0, 1.2, -1.2, 0.7, t, t + 1.7, MAIN); b.box(-1.1, 1.3, -1.3, 0.8, t + 1.7, t + 1.84, TRIM, skip='', top=ROOF); b.unit(0.1, -0.2, t + 1.84, 1.1, 0.8)
    q = rect(1.2, 3.6, -1.7, 0.5)
    b.walls(q, lambda i, fr, w: b.grid(fr, w, t, t + 1.25, 3 if i % 2 == 0 else 2, [(t + 0.08, t + 1.12)], pier=0.07, d=0.05, sp=0.01, pm=DARK) if i != 3 else None)
    b.box(1.1, 3.95, -2.15, 0.7, t + 1.25, t + 1.37, TRIM, skip='', top=ROOF)
    for x in (-3.9, -3.1, -2.3, -1.5): b.box(x - 0.04, x + 0.04, -2.8, -0.4, t + 1.1, t + 1.2, WOOD, skip='')
    for y in (-2.6, -0.6):
        b.box(-4.0, -1.4, y - 0.05, y + 0.05, t + 1.0, t + 1.1, WOOD, skip='')
        for x in (-3.8, -1.6): b.beam((x, y, t), (x, y, t + 1.0), 0.09, WOOD)
    b.box(-3.3, -2.1, -1.9, -1.3, t + 0.3, t + 0.38, WOOD, skip='')
    b.planter(0.6, -2.85, t, 3.6, 0.42, 4, bush=0.26); b.tree(-3.7, 0.2, t, 1.3, 0.48, 3); b.tree(3.7, -2.7, t, 1.2, 0.45, 8); b.planter(-2.2, 0.4, t, 1.8, 0.4, 14, bush=0.24)
    b.antenna(0.9, 0.4, t + 1.84, 2.0)
    # low wing behind with a garden roof
    q, zt = rect(-4.1, 2.2, 0.9, 4.3), 2.3
    b.walls(q, lambda i, fr, w: b.shops(fr, w, zt, 5 if i == 2 else 3, doors=(1,), pier=0.22, awnings=(2, 3) if i == 2 else ()) if i else None)
    b.sweep(q, [(0, zt), (0.1, zt + 0.02), (0.1, zt + 0.3), (-0.14, zt + 0.3), (-0.14, zt + 0.05)], TRIM); b.fill([offset(q, -0.14)], zt + 0.05, 'Wall_Leafy')
    b.box(-3.9, 2.0, 2.3, 2.9, zt + 0.05, zt + 0.09, TRIM); b.tree(-3.2, 3.5, zt, 1.5, 0.55, 21); b.tree(1.2, 3.6, zt, 1.3, 0.5, 25); b.planter(-1.0, 3.8, zt, 2.2, 0.4, 30); b.skylight(-1.0, 1.65, zt + 0.05, 1.6, 0.9, 0.4, 2)
    b.box(2.2, 4.3, 1.0, 4.2, 0, 0.08, ROOF); b.box(3.0, 4.2, 3.2, 4.1, 0.08, 1.0, METAL); b.planter(3.9, 2.0, 0.05, 0.42, 1.6, 40)
    return b


def warehouse():
    """7: brick warehouse turned into offices, sawtooth studio on the roof."""
    b = K('#2f4f5e')
    X, Y, g, h, n = 4.2, 4.1, 1.9, 1.5, 3
    p, top = rect(-X, X, -Y, Y), g + n * h + 0.42
    def side(i, fr, L):
        k = 5 if i % 2 == 0 else 4

        xs, bw = b.grid(fr, L, 0.0, g, k, [(0.5, g - 0.3)], pier=0.5, end=0.5, d=0.26, sp=0.08, nx=3, ny=2, sill=TRIM, doors=(2,) if i == 0 else (1,) if i in (1, 2) else ())
        b.fbox(fr, -L / 2 - 0.03, L / 2 + 0.03, 0, 0.3, 0, 0.09, TRIM, skip='kb') if i == 3 else None
        for r in range(n):
            z = g + r * h
            holes = [H(x, z + 0.38, bw - 0.1, h - 0.56, 's', nx=3, ny=2, sur=0, seg=6) for x in xs if not (i == 0 and x == xs[2])]
            b.facade(fr, L, h, holes, MAIN, depth=0.18, b0=z, fmat=DARK)
            for q in holes:
                b.fbox(fr, q.x - q.w / 2 - 0.08, q.x + q.w / 2 + 0.08, q.y - 0.09, q.y, 0, 0.09, TRIM, skip='kb')
        b.facade(fr, L, 0.42, [], MAIN, b0=g + n * h)
        for q in range(k + 1):  # buttress piers with stone shoulders
            pitch = xs[1] - xs[0]; x = max(-L / 2 + 0.24, min(L / 2 - 0.24, xs[0] - pitch / 2 + pitch * q))
            b.fbox(fr, x - 0.19, x + 0.19, 0.0, g + n * h - 0.15, 0, 0.13, MAIN, skip='kbt'); b.fbox(fr, x - 0.24, x + 0.24, g + n * h - 0.15, g + n * h + 0.02, 0, 0.19, TRIM)
            b.fbox(fr, x - 0.23, x + 0.23, 0, 0.45, 0, 0.18, TRIM, skip='kb')
        b.fbox(fr, -L / 2, L / 2, g - 0.1, g + 0.08, 0, 0.07, TRIM)
        if i == 0:  # hoist bay: loading doors one above the other, beam and tackle
            x = xs[2]
            for r in range(n):
                z = g + r * h
                b.fbox(fr, x - 0.55, x + 0.55, z + 0.12, z + h - 0.2, 0, 0.05, TRIM); b.fbox(fr, x - 0.46, x - 0.01, z + 0.16, z + h - 0.28, 0.05, 0.08, AWN); b.fbox(fr, x + 0.01, x + 0.46, z + 0.16, z + h - 0.28, 0.05, 0.08, AWN)
                b.fbox(fr, x - 0.6, x + 0.6, z + 0.04, z + 0.12, 0, 0.3, DARK)
            b.fbox(fr, x - 0.75, x + 0.75, top, top + 1.25, -0.3, 0.02, MAIN, skip='b'); b.extrude(fr, [(x - 0.85, top + 1.25), (x + 0.85, top + 1.25), (x, top + 1.75)], -0.3, 0.1, TRIM, back=True)
            b.beam(fr.p(x, top + 0.85, -0.2), fr.p(x, top + 0.85, 0.44), 0.14, DARK, caps=True); b.beam(fr.p(x, top + 0.8, 0.36), fr.p(x, g + 1.2, 0.36), 0.03, DARK); b.fbox(fr, x - 0.09, x + 0.09, g + 1.0, g + 1.22, 0.28, 0.44, DARK, skip='')
        for w in (0, k - 1) if i == 0 else (2,) if i == 1 else (): b.awning(fr, xs[w], bw + 0.3, g - 0.12, 0.38)
    b.walls(p, side)
    b.roof(p, top, 'thin', 0.4)
    # sawtooth studio
    q = rect(-2.9, 2.9, -1.4, 2.9); zs = top; ze = top + 1.05
    b.walls(q, lambda i, fr, L: b.grid(fr, L, zs, ze, 6 if i % 2 == 0 else 4, [(zs + 0.16, ze - 0.1)], pier=0.09, end=0.12, d=0.06, sp=0.01, pm=DARK, doors=(2,) if i == 0 else (), dm=TRIM))
    m, tw = 4, 5.8 / 4
    for i in range(m):
        xl, xr = -2.9 + tw * i, -2.9 + tw * (i + 1); hi = ze + 0.95
        b.shingle((xl, 3.05, ze), (xl, -1.55, ze), (xr - 0.2, -1.55, hi), (xr - 0.2, 3.05, hi), 4, METAL, 0.03)
        for fr, s in ((Fr((0, -1.55, 0), (0, -1, 0)), 1), (Fr((0, 3.05, 0), (0, 1, 0)), -1)):
            t = [(s * xl, ze), (s * xr, ze), (s * (xr - 0.2), hi)]; b.face([fr.p(*v) for v in (t if s > 0 else t[::-1])], METAL)
        v = Vector((-0.2, 0, 0.95)); fr = Fr((xr, 0.75, ze), (0.95, 0, 0.2), v); L = v.length
        b.face([fr.p(-2.3, 0), fr.p(2.3, 0), fr.p(2.3, L), fr.p(-2.3, L)], DARK); num = b.light()
        for k in range(6): a = -2.2 + 4.4 * k / 6; b.pane([fr.p(a + 0.03, 0.1, 0.03), fr.p(a + 0.7, 0.1, 0.03), fr.p(a + 0.7, L - 0.1, 0.03), fr.p(a + 0.03, L - 0.1, 0.03)], num)
    b.face([(-2.9, -1.55, ze), (-2.9, -1.4, ze), (2.9, -1.4, ze), (2.9, -1.55, ze)], DARK)
    # deck terrace in front of it
    b.box(-2.9, 2.9, -3.6, -1.4, top, top + 0.07, WOOD)
    b.planter(-2.6, -3.3, top, 1.9, 0.42, 5); b.planter(2.6, -3.3, top, 1.9, 0.42, 9); b.tree(-3.5, -2.0, top, 1.3, 0.45, 2); b.tree(3.5, -2.0, top, 1.3, 0.45, 6)
    for x in (-1.6, 1.6): b.lathe(x, -2.4, [(0.03, top), (0.03, top + 0.85)], 5, DARK); b.lathe(x, -2.4, [(0.6, top + 0.82), (0, top + 1.1)], 8, AWN, smooth=False); b.lathe(x, -2.4, [(0.3, top + 0.4), (0.3, top + 0.44), (0, top + 0.44)], 8, TRIM, sharp=20)
    b.tank(-3.2, 3.2, top, 0.62, 1.05, 0.9); b.unit(3.5, 3.4, top, 0.8, 0.8); b.stair(3.52, 1.7, top, 0.9, 1.3, 1.05, 0); b.vent(-3.5, 0.6, top); b.vent(-3.5, 1.6, top, 0.7)
    return b


def hotel():
    """8: slim hotel tower on a podium, crown and mast to 28."""
    b = K('#7c3040', {METAL: DARK, WOOD: DARK}, Copper='#4b8b7a')
    C = 'Wall_Copper'
    g, pz = 2.2, 3.9
    p = rect(-4.1, 4.1, -4.1, 4.1)
    def base(i, fr, L):
        b.shops(fr, L, g, 5, doors=(2,) if i != 2 else (0, 4), awnings=(0, 1, 3, 4) if i != 2 else (), end=0.5, depth=0.46)
        b.grid(fr, L, g + 0.06, pz, 5, [(g + 0.5, pz - 0.42)], pier=0.5, end=0.62, d=0.2, sp=0.03, nx=2, ny=2, pm=TRIM, sill=TRIM)
    b.walls(p, base)
    b.sweep(p, [(0, pz - 0.2), (0.1, pz - 0.14), (0.28, pz), (0.28, pz + 0.1), (0, pz + 0.14), (0, pz + 0.42), (-0.2, pz + 0.42), (-0.2, pz)], TRIM); b.fill([offset(p, -0.2)], pz, ROOF)
    # shaft with projecting corner bays
    s, h, n = 2.75, 1.36, 12
    z1 = pz + n * h
    q = rect(-s, s, -s, s)
    rows = floors(pz, n, h, 0.42, 0.24)
    belts = (pz + 2 * h, z1 - 2 * h)
    def shaft(i, fr, L):
        b.grid(fr, L, pz, belts[0], 6, rows[:2], pier=0.34, end=0.3, d=0.2, sp=0.02, pm=TRIM, ny=2)
        b.grid(fr, L, belts[0], belts[1], 6, rows[2:-2], pier=0.34, end=0.3, d=0.2, sp=0.06, ny=2, sill=TRIM)
        b.grid(fr, L, belts[1], z1, 6, rows[-2:], pier=0.34, end=0.3, d=0.22, sp=0.1, pm=TRIM, sm=MAIN, ny=2)
        for sx in (-1, 1): b.fbox(fr, sx * (L / 2 - 0.17) - 0.17, sx * (L / 2 - 0.17) + 0.17, pz, z1, 0, 0.08, TRIM, skip='kbt')
    b.walls(q, shaft)
    for z in belts: b.sweep(q, [(0, z - 0.08), (0.14, z - 0.02), (0.17, z + 0.08), (0, z + 0.16)], TRIM)
    b.sweep(q, [(0, z1), (0.1, z1 + 0.04), (0.1, z1 + 0.2), (0.36, z1 + 0.34), (0.36, z1 + 0.46), (0.05, z1 + 0.52), (0.05, z1 + 0.85), (-0.16, z1 + 0.85), (-0.16, z1 + 0.5)], TRIM); b.fill([offset(q, -0.16)], z1 + 0.5, ROOF)
    b.dentils(q, z1 + 0.08, z1 + 0.28, 0.26, TRIM, 0.6, 0.18)
    for x in (-1, 1):
        for y in (-1, 1): b.lathe(x * 2.55, y * 2.55, [(0.22, z1 + 0.85), (0.22, z1 + 1.15), (0.28, z1 + 1.2), (0, z1 + 1.85)], 6, [TRIM, TRIM, C], sharp=20)
    # crown: arcaded lantern storey, steep copper roof, mast
    z2 = z1 + 0.5; c = rect(-1.95, 1.95, -1.95, 1.95)
    b.walls(c, lambda i, fr, L: b.facade(fr, L, 2.0, [H(x, z2 + 0.5, 0.66, 1.2, 'r', sur=0, seg=6, ny=1, head=False) for x in (-1.2, -0.4 + 0.0, 0.4, 1.2)], MAIN, depth=0.16, b0=z2, fmat=DARK))
    z3 = z2 + 2.0
    b.sweep(c, [(0, z3 - 0.1), (0.2, z3), (0.2, z3 + 0.12), (0, z3 + 0.16)], TRIM)
    r2 = math.sqrt(2)
    b.lathe(0, 0, [(1.98 * r2, z3 + 0.14), (1.7 * r2, z3 + 0.6), (0.85 * r2, z3 + 2.15), (0.62 * r2, z3 + 2.35)], 4, C, smooth=False, a0=math.pi / 4)
    for n_ in ((0, -1), (1, 0), (0, 1), (-1, 0)): b.dormer(Fr((n_[0] * 1.66, n_[1] * 1.66, 0), (*n_, 0)), 0, z3 + 0.3, 1.0, 1.0, 0.8, 0.45, TRIM, C, TRIM, DARK)
    z4 = z3 + 2.35
    b.cbox(0, 0, z4, 1.35, 1.35, 0.1, TRIM, bottom=True); b.lathe(0, 0, [(0.42, z4 + 0.1), (0.42, z4 + 0.62)], 8, 'Light', smooth=False)
    for a in range(4): b.cbox(0.52 * math.cos(math.pi / 4 + a * math.pi / 2), 0.52 * math.sin(math.pi / 4 + a * math.pi / 2), z4 + 0.1, 0.13, 0.13, 0.52, TRIM)
    b.lathe(0, 0, [(0.8, z4 + 0.6), (0.8, z4 + 0.7), (0.3, z4 + 1.05), (0.06, z4 + 1.4)], 8, C, sharp=20)
    b.beam((0, 0, z4 + 1.3), (0, 0, 28.0), 0.06, DARK); b.cbox(0, 0, 28.0, 0.14, 0.14, 0.14, 'Light')
    # vertical sign blade on the front right corner, marquee, podium garden
    fr = Fr((s, -s + 0.6, 0), (1, 0, 0))
    b.fbox(fr, -0.09, 0.09, pz + 2.2, pz + 8.6, 0.12, 0.85, DARK, skip='')
    for z in (pz + 2.6, pz + 5.4, pz + 8.2): b.fbox(fr, -0.04, 0.04, z, z + 0.1, 0, 0.12, DARK, skip='kf')
    for x in (-0.095, 0.095):
        for k in range(7):
            z = pz + 2.4 + k * 0.88; a = [fr.p(x, z, 0.24), fr.p(x, z, 0.73), fr.p(x, z + 0.7, 0.73), fr.p(x, z + 0.7, 0.24)]; b.face(a if x < 0 else a[::-1], AWN)
    b.fbox(fr, -0.13, 0.13, pz + 8.6, pz + 8.7, 0.08, 0.9, 'Light', skip='')
    f = Fr((0, -4.1, 0), (0, -1, 0))
    b.fbox(f, -1.1, 1.1, g - 0.46, g - 0.2, 0, 0.48, AWN, skip='k'); b.fbox(f, -1.12, 1.12, g - 0.5, g - 0.44, 0, 0.5, 'Light', skip='k')
    for x, y, w, d in ((-2.4, -3.45, 2.6, 0.45), (2.4, -3.45, 2.6, 0.45), (3.45, 0.5, 0.45, 3.0), (-3.45, 0.5, 0.45, 3.0)): b.planter(x, y, pz, w, d, int(x * 7 + y * 3), bush=0.27)
    for x, y in ((3.4, -2.2), (-3.4, -2.2), (3.4, 3.4), (-3.4, 3.4)): b.tree(x, y, pz, 1.3, 0.46, int(x * 5 + y))
    b.unit(0, 3.35, pz, 1.4, 0.8); b.unit(1.6, 3.35, pz, 0.9, 0.8, 0.5)
    return b


def court():
    """9: L-shaped block around a courtyard with trees, slate gables."""
    b = K('#4d6b57', Slate='#56636f', Paving='#8a8276')
    S = 'Wall_Slate'
    g, h, n = 1.85, 1.38, 4
    b.prism(rect(-4.4, 4.5, -4.45, 4.4), 0, 0.08, 'Wall_Paving')
    p = [(-4.2, -4.2), (-0.5, -4.2), (-0.5, 0.5), (4.2, 0.5), (4.2, 4.2), (-4.2, 4.2)]
    top = g + n * h + 0.24
    rows = floors(g, n, h, 0.38, 0.24)
    k = {0: 3, 1: 4, 2: 4, 3: 3, 4: 7, 5: 7}
    def side(i, fr, L):
        b.shops(fr, L, g, k[i] if i < 4 else 6, doors={0: (1,), 1: (2,), 2: (1,), 3: (), 4: (1, 4), 5: (3,)}[i], awnings={0: (0, 2), 1: (), 2: (2, 3), 3: (), 4: (2,), 5: (0, 1, 5)}[i], end=0.4, depth=0.36)
        b.grid(fr, L, g + 0.06, top, k[i], rows, pier=0.54, end=0.45, d=0.18, sp=0.02, ny=2, nx=2, sill=TRIM)
    b.walls(p, side)
    z = g + 2 * h + 0.04
    b.sweep(p, [(0, z), (0.07, z + 0.04), (0.07, z + 0.1), (0, z + 0.14)], TRIM)
    b.sweep(p, [(0, top - 0.2), (0.1, top - 0.14), (0.24, top), (0.24, top + 0.08)], TRIM)
    # two gabled roofs meeting in the corner
    r, o = 1.9, 0.24
    def gable(ax0, ax1, m, half, along):
        P = (lambda t, s, zz: (t, m + s, zz)) if along == 'x' else (lambda t, s, zz: (m - s, t, zz))
        zt = top + 0.06; rz = zt + r
        b.shingle(P(ax0, -half - o, zt), P(ax1, -half - o, zt), P(ax1, 0, rz), P(ax0, 0, rz), 6, S, 0.045)
        b.shingle(P(ax1, half + o, zt), P(ax0, half + o, zt), P(ax0, 0, rz), P(ax1, 0, rz), 6, S, 0.045)
        b.beam(P(ax0, 0, rz + 0.04), P(ax1, 0, rz + 0.04), 0.15, DARK, caps=True)
        return P, zt, rz
    P, zt, rz = gable(-4.3, 4.3, 2.35, 1.85, 'x')
    for s in (-1, 1):  # gable walls with a lunette and coped verge
        fr = Fr((s * 4.2, 2.35, 0), (s, 0, 0))
        b.facade(fr, 0, 0, [H(0, top + 0.35, 0.9, 0.95, 'r', sur=0.1, seg=6, head=False)], MAIN, outline=[(-1.95, top), (1.95, top), (0, rz - 0.02)], depth=0.12, smat=TRIM, fmat=DARK)
        for t in (-1, 1): b.beam((s * 4.24, 2.35 + t * 2.1, zt + 0.04), (s * 4.24, 2.35, rz + 0.06), 0.16, TRIM, 0.16, caps=True)
    P, _, _ = gable(-4.3, 2.35, -2.35, 1.85, 'y')
    fr = Fr((-2.35, -4.2, 0), (0, -1, 0))
    b.facade(fr, 0, 0, [H(0, top + 0.35, 0.9, 0.95, 'r', sur=0.1, seg=6, head=False)], MAIN, outline=[(-1.95, top), (1.95, top), (0, rz - 0.02)], depth=0.12, smat=TRIM, fmat=DARK)
    for t in (-1, 1): b.beam((-2.35 + t * 2.1, -4.24, zt + 0.04), (-2.35, -4.24, rz + 0.06), 0.16, TRIM, 0.16, caps=True)
    for fr, xs in ((Fr((0, 0.62, 0), (0, -1, 0)), (0.9, 2.3, 3.5)), (Fr((-0.62, 0, 0), (1, 0, 0)), (-3.2, -1.8, -0.5)), (Fr((0, 4.08, 0), (0, 1, 0)), (-3.0, -1.2, 0.6, 2.4)), (Fr((-4.08, 0, 0), (-1, 0, 0)), (-2.6, -0.8, 1.0, 2.8))):
        for x in xs: b.dormer(fr, x, top + 0.12, 0.84, 0.95, 1.0, 0.36, TRIM, S, TRIM, DARK)
    for x, y in ((1.6, 2.75), (-1.95, -1.2), (-2.75, 2.75)):
        q = rect(x - 0.28, x + 0.28, y - 0.38, y + 0.38); b.sweep(q, [(0, rz - 0.9), (0, rz + 0.55), (0.07, rz + 0.58), (0.07, rz + 0.72)], [MAIN, TRIM, TRIM]); b.fill([offset(q, 0.07)], rz + 0.72, TRIM)
        for t in (-0.17, 0.17): b.lathe(x, y + t, [(0.1, rz + 0.72), (0.08, rz + 0.98), (0, rz + 0.94)], 6, AWN)
    # stair turret in the inner corner
    cx, cy = -0.1, 0.1
    b.lathe(cx, cy, [(0.95, 0.08), (0.95, g), (0.88, g + 0.05), (0.88, top + 1.0), (1.05, top + 1.12), (1.05, top + 1.22)], 12, [TRIM, TRIM, MAIN, TRIM, TRIM]); b.lathe(cx, cy, [(1.08, top + 1.2), (0.6, top + 2.1), (0.05, top + 3.1), (0, top + 3.3)], 12, S)
    for i in range(6): b.proud_window(around(cx, cy, 0.84, 5 + (i % 3) * 40), H(0, g + 0.45 + i * 0.95, 0.36, 0.75, sur=0.07), TRIM, DARK, wall_gap=0.03, out=0.07)
    b.proud_window(around(cx, cy, 0.9, 45), H(0, 0.1, 0.6, 1.3, sur=0.1, kind='door', dmat=WOOD), TRIM, DARK, wall_gap=0.05, out=0.1)
    # courtyard: wall with gate piers, lawn, trees, bench
    for a, c in ((0.0 - 0.4, 1.3), (2.5, 4.3)): b.box(a, c, -4.4, -4.2, 0.08, 0.75, MAIN); b.box(a - 0.02, c + 0.02, -4.44, -4.16, 0.75, 0.84, TRIM, skip='')
    b.box(4.2, 4.4, -4.2, 0.4, 0.08, 0.75, MAIN); b.box(4.16, 4.44, -4.2, 0.4, 0.75, 0.84, TRIM, skip='')
    for x in (1.3, 2.5): b.cbox(x, -4.3, 0.08, 0.4, 0.3, 1.25, TRIM); b.lantern(x, -4.3, 1.33, s=0.24, h=0.3)
    for q in (rect(1.0 - 0.1, 1.6, -3.6, -1.6), rect(2.3, 3.8, -3.6, -1.6)): b.sweep(q, [(0, 0.08), (0, 0.2), (-0.08, 0.2), (-0.08, 0.16)], TRIM); b.fill([offset(q, -0.08)], 0.16, LEAF)
    b.tree(1.25, -2.9, 0.15, 2.6, 0.78, 3); b.tree(3.1, -2.6, 0.15, 3.0, 0.95, 7); b.tree(1.3, -1.9, 0.15, 2.1, 0.6, 12); b.planter(3.0, -0.35, 0.08, 1.8, 0.36, 22)
    b.box(1.72, 2.15, -1.3, -0.95, 0.3, 0.36, WOOD, skip=''); b.lathe(1.95, -2.6, [(0.32, 0.08), (0.32, 0.3), (0.26, 0.3), (0.26, 0.22), (0.05, 0.22), (0.05, 0.62), (0.2, 0.7), (0, 0.7)], 8, TRIM, sharp=20)
    return b


def terraces():
    """10: block stepping back in planted terraces."""
    b = K('#9a5a34', {METAL: DARK}, Lawn='#6b7f4e')
    g, h = 1.95, 1.34
    # x0, x1, y0, y1, z0, storeys
    steps = [(-4.15, 4.15, -4.05, 4.15, g, 1), (-4.15, 4.15, -2.7, 4.15, g + h, 2), (-4.15, 2.9, -1.35, 4.15, g + 3 * h, 2), (-4.15, 1.6, 0.0, 4.15, g + 5 * h, 2)]
    p = rect(-4.15, 4.15, -4.05, 4.15)
    b.walls(p, lambda i, fr, L: b.shops(fr, L, g, 5, doors=(2,) if i != 2 else (0, 3), awnings=(0, 1, 3, 4) if i in (0, 1) else (1,) if i == 3 else (), end=0.4, depth=0.44))
    for s, (x0, x1, y0, y1, z, n) in enumerate(steps):
        q, z1 = rect(x0, x1, y0, y1), z + n * h
        def side(i, fr, L):
            k = max(2, round(L / 1.36))
            b.grid(fr, L, z + (0.06 if s == 0 else 0), z1, k, floors(z, n, h, 0.34 if i in (0, 1) else 0.42, 0.24), pier=0.26 if i in (0, 1) else 0.42, end=0.36, d=0.24, sp=0.08 if i in (0, 1) else 0.03, nx=2, ny=1 if i in (0, 1) else 2, sill=TRIM)
        b.walls(q, side)
        nxt = steps[s + 1] if s < 3 else None
        b.sweep(q, [(0, z1 - 0.12), (0.12, z1 - 0.08), (0.12, z1 + 0.1), (0.02, z1 + 0.12), (0.02, z1 + 0.34), (-0.16, z1 + 0.34), (-0.16, z1 + 0.02)], TRIM)
        b.fill([offset(q, -0.16)], z1 + 0.02, ROOF if s == 3 else WOOD if s % 2 else ROOF)
        zz = z1 + 0.02
        if nxt:
            w = nxt[1] - x0 if nxt[1] < x1 else x1 - x0
            ym = (y0 + nxt[2]) / 2
            b.planter(x0 + 1.3, y0 + 0.42, zz, 1.9, 0.4, s * 11, bush=0.27); b.planter(x0 + 3.9, y0 + 0.42, zz, 1.9, 0.4, s * 11 + 5, bush=0.27); b.planter(x1 - 1.4, y0 + 0.42, zz, 1.6, 0.4, s * 11 + 8, bush=0.27)
            b.tree(x1 - 0.6, y0 + 0.75, zz, 1.3, 0.46, s + 40)
            if s: b.tree(x0 + 0.5, y0 + 0.8, zz, 1.15, 0.42, s + 50)
            if nxt[1] < x1:  # side terrace
                b.box(nxt[1] + 0.25, x1 - 0.3, 0.8, 3.8, zz, zz + 0.05, 'Wall_Lawn'); b.planter(x1 - 0.42, 0.4 + s * 0.4, zz, 0.36, 1.9, s + 60, bush=0.25); b.tree(x1 - 0.6, 3.4, zz, 1.4, 0.5, s + 70)
        b.railing([(x0 + 0.06, y0 + 0.06, z1 + 0.34), (x1 - 0.06, y0 + 0.06, z1 + 0.34), (x1 - 0.06, y1 - 0.1, z1 + 0.34)], 0.26, DARK, step=1.6, rails=1, t=0.035, caps=False)
    t = steps[3][4] + 2 * h + 0.02
    b.box(-3.8, 0.0, 1.6, 3.8, t, t + 1.25, MAIN); b.box(-3.95, 0.15, 1.3, 3.95, t + 1.25, t + 1.38, TRIM, skip='', top=ROOF)
    fr = Fr((-1.9, 1.6, 0), (0, -1, 0)); num = [b.light() for _ in range(5)]
    b.fbox(fr, -1.7, 1.7, t + 0.05, t + 1.12, 0, 0.02, DARK, skip='kb')
    for i in range(5): b.pane([fr.p(-1.62 + i * 0.66, t + 0.1, 0.05), fr.p(-1.04 + i * 0.66, t + 0.1, 0.05), fr.p(-1.04 + i * 0.66, t + 1.06, 0.05), fr.p(-1.62 + i * 0.66, t + 1.06, 0.05)], num[i])
    b.unit(-2.9, 2.7, t + 1.38, 1.1, 0.9); b.unit(-1.4, 2.8, t + 1.38, 0.8, 0.7, 0.5); b.antenna(-0.4, 3.2, t + 1.38, 1.9)
    b.box(0.3, 1.3, 0.5, 3.7, t, t + 0.05, 'Wall_Lawn'); b.tree(0.85, 3.2, t, 1.3, 0.48, 81); b.tree(-3.6, 0.6, t, 1.2, 0.42, 85); b.planter(-1.4, 0.4, t, 2.6, 0.4, 90, bush=0.25)
    return b


MAKE = {6: slab, 7: warehouse, 8: hotel, 9: court, 10: terraces}
if __name__ == '__main__':
    for k in sys.argv[sys.argv.index('--') + 1:]:
        MAKE[int(k)]().export(f'office-{k}')
