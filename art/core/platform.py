"""The cloud district: a riveted platform carried by airships. The origin is the middle of the deck surface."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('platform')
P, ST, SL, D, B, CR, LF, RU = 'Wall_Pale', 'Wall_Steel', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Cream', 'Wall_Leaf', 'Wall_Rust'
HX, HY = 34, 25
deck = rect(-HX, HX, -HY, HY)
X, Y = V((1, 0, 0)), V((0, 1, 0))


def cut(hx, hy, c):
    return chamfered(-hx, hx, -hy, hy, (c,) * 4)


# ---- deck slab and rim
FB = -4.1
m.loft(deck, [(-1.1, FB), (-1.1, FB + .25), (.2, FB + .25), (.36, FB + .4), (.36, FB + .62), (.12, FB + .72)], ST)
m.face([(-32.9, 23.9, FB), (32.9, 23.9, FB), (32.9, -23.9, FB), (-32.9, -23.9, FB)], D)
m.loft(deck, [(.12, -1.62), (.3, -1.52), (.3, -1.32), (.12, -1.24), (.12, -.55), (.42, -.42), (.42, -.14), (.3, -.06), (0, -.06)], P, SL)
docks = {0: (HX - 27, HX + 27), 1: (HY - 18,), 3: (HY + 18,)}  # side -> distance along it
for i in range(4):
    a, b = V((*deck[i], 0)), V((*deck[(i + 1) % 4], 0))
    L = (b - a).length
    f = Frame(a, b - a)
    n = round(L / 2)
    w = L / n
    near = lambda u: any(abs(u - q) < 3 for q in docks.get(i, ()))
    # service storey: lit panes between riveted posts
    for k in range(n):
        u = (k + .5) * w
        if near(u):
            continue
        for s in (-1, 1):
            c = u + s * .42
            m.pane([f.p(c - .36, FB + .95, .0), f.p(c + .36, FB + .95, .0), f.p(c + .36, FB + 1.95, .0), f.p(c - .36, FB + 1.95, .0)])
    m.face([f.p(0, FB + .6, -.04), f.p(L, FB + .6, -.04), f.p(L, -1.5, -.04), f.p(0, -1.5, -.04)], D)
    m.fbox(f, 0, L, FB + .68, FB + .9, -.04, .1, SL, 'lrb'); m.fbox(f, 0, L, FB + 2.0, -1.6, -.04, .1, SL, 'lrt')
    for k in range(n + 1):
        u = k * w
        if near(u) or k in (0, n): continue
        m.fbox(f, u - .14, u + .14, FB + .7, -1.5, 0, .28, ST, 'tb')
        m.fbox(f, u - .1, u + .1, -1.28, -.45, .12, .26, ST, 'tb')
        for v in (-1.08, -.72):
            q = [(u - w / 2 + dx, v + dz) for dx, dz in ((-.09, -.09), (.09, -.09), (.09, .09), (-.09, .09))]
            for j in range(4):
                m.face([f.p(*q[j], .12), f.p(*q[(j + 1) % 4], .12), f.p(u - w / 2, v, .22)], B)
        if k % 2 == 0:  # rim lamps
            m.fbox(f, u - .13, u + .13, -1.98, -1.62, .28, .62, B, 'b')
            m.lathe(f.p(u, -2.42, .45), [(0, 0), (.16, .1), (.16, .44)], 6, 'Light', smooth=False)
    for q in docks.get(i, ()):  # docking gate for a cable car
        m.fbox(f, q - 2.5, q + 2.5, FB + .73, -1.6, -.04, .16, SL, 'blr')
        for s in (-1, 1):
            m.fbox(f, q + s * 2.75 - .25, q + s * 2.75 + .25, FB + .3, -.5, .1, .8, B)
            m.face([f.p(q + s * 2.75 - .11, FB + .6, .82), f.p(q + s * 2.75 + .11, FB + .6, .82), f.p(q + s * 2.75 + .11, -.8, .82), f.p(q + s * 2.75 - .11, -.8, .82)], 'Light')
        for k in range(5):  # chevrons pointing up to the landing
            v = FB + .95 + k * .3
            m.slab(f, [(q - 1.6, v), (q, v + .5), (q + 1.6, v), (q + 1.6, v + .14), (q, v + .64), (q - 1.6, v + .14)][::1], .16, .2, B, False) if k in (0, 2, 4) else None
# railing, open at the docks
ri = .32
for a, b in (((-HX + ri, -HY + ri), (-30, -HY + ri)), ((-24, -HY + ri), (24, -HY + ri)), ((30, -HY + ri), (HX - ri, -HY + ri)),
             ((HX - ri, -HY + ri), (HX - ri, -21)), ((HX - ri, -15), (HX - ri, HY - ri)), ((HX - ri, HY - ri), (-HX + ri, HY - ri)),
             ((-HX + ri, HY - ri), (-HX + ri, -15)), ((-HX + ri, -21), (-HX + ri, -HY + ri))):
    p, q = V((*a, -.06)), V((*b, -.06))
    m.railing([p, q], .95, B, 2.0, .045)


# ---- hanging gardens along the rim
def garden(i, u0, u1, seed):
    a, b = V((*deck[i], 0)), V((*deck[(i + 1) % 4], 0))
    f = Frame(a, b - a)
    m.slab(Frame(f.p(u0, FB + .1, .36), -f.n), [(-1.3, .75), (-1.1, 0), (-.1, 0), (0, .75)], 0, u1 - u0, SL)
    n = round((u1 - u0) / .95)
    for k in range(n):
        h = (seed * 7 + k * 5) % 9 / 9
        u = u0 + .5 + k * (u1 - u0 - 1) / (n - 1)
        c = f.p(u, FB + .7, 1.0 + .2 * math.sin(k * 2.1 + seed))
        r = .42 + h * .2
        m.lathe(c, [(r * .7, 0), (r, r * .7), (r * .55, r * 1.5), (0, r * 1.8)], 6, LF, phase=k, smooth=False)
        l = .9 + ((seed * 3 + k * 4) % 7) / 7 * 1.9  # trailing vines
        x = f.p(u, FB + .85, 1.76)
        for s in (1, -1):
            q = [x - f.u * .26, x + f.u * .26, x + f.u * .16 - Z * l * .6 - f.n * .1, x + f.u * .02 - Z * l - f.n * .06, x - f.u * .2 - Z * l * .55]
            m.face(q[::-1] if s > 0 else [p - f.n * .02 for p in q], LF)


for i, u0, u1, s in ((0, 16, 22, 1), (0, 46, 52, 2), (0, 29.5, 38.5, 3), (1, 17, 23, 4), (1, 38, 44, 5), (3, 6, 12, 6), (3, 27, 33, 7), (2, 12, 18, 8), (2, 50, 56, 9)):
    garden(i, u0, u1, s)

# ---- girder hull
Z0, Z1 = FB, -9.0
top, low, core = cut(31, 22, 6), cut(26.5, 17.5, 5.5), cut(24, 15, 5)


def along(poly, i, t):
    a, b = V((*poly[i], 0)), V((*poly[(i + 1) % 8], 0))
    return a.lerp(b, t)


counts = [12, 2, 8, 2, 12, 2, 8, 2]
for i in range(8):  # open truss: chords, posts and crossing diagonals
    for k in range(counts[i]):
        t0, t1 = k / counts[i], (k + 1) / counts[i]
        a, b = along(top, i, t0) + Z * Z0, along(low, i, t0) + Z * Z1
        c, d = along(top, i, t1) + Z * Z0, along(low, i, t1) + Z * Z1
        m.tube([b, a], .17, ST, 4, False)
        m.tube([b, c] if k % 2 else [d, a], .11, P, 4, False)
        m.tube([(a + b) / 2, (c + d) / 2], .09, ST, 3, False)
m.tube([(*p, Z1) for p in low], .24, ST, 4, False, closed=True)
m.block(core, Z1, Z0, [24, 4, 14, 4, 24, 4, 14, 4], 3, (.86, 1.05), depth=.2, band=.1, pier_mat=SL, band_mat=SL)
# catwalk round the hull
m.loft(cut(28.4, 19.4, 5.9), [(-4.5, Z1 - .3), (0, Z1 - .3), (0, Z1 - .08), (-4.5, Z1 - .08)], D)
m.railing([(*p, Z1 - .08) for p in cut(28.2, 19.2, 5.85)], .9, B, 2.4, .05, closed=True)
# keel: plated hull drawn in to a ridge, with ribs, seams and a band of portholes
st = [((26, 17, 5.6), Z1 - .3), ((25.4, 16.4, 5.5), -10.6), ((22, 13.2, 5), -12.9), ((15, 8, 3.8), -14.6), ((9, 3.6, 2), -15.3)]
R = [(cut(*s), z) for s, z in st]
m.rings(R[::-1][:4] + [R[0]], ST, None, SL)
for i in range(8):
    for k in range(counts[i]):
        t = k / counts[i]
        path = [along(p, i, t) + Z * z for p, z in R]
        m.tube(path, .2, SL, 4, False)
for p, z in (R[1], R[2], R[3]):
    m.tube([(*q, z) for q in p], .13, B, 4, False, closed=True)
for i in range(8):  # portholes between the ribs
    a0, a1, b0, b1 = [along(p, i, t) + Z * z for p, z in (R[1], R[2]) for t in (0, 1)]
    for k in range(counts[i]):
        for s in ((.33, .67) if (b1 - b0).length / counts[i] > 3.2 else (.5,)):
            t = (k + s) / counts[i]
            lo, hi = b0.lerp(b1, t), a0.lerp(a1, t)
            u = (a1 - a0).normalized(); v = (hi - lo).normalized(); c = (lo + hi) / 2 + v * .1
            f = Frame(c, u, v)
            m.fbox(f, -.5, .5, -.58, .58, -.05, .05, D)
            m.pane([f.p(-.4, -.48, .07), f.p(.4, -.48, .07), f.p(.4, .48, .07), f.p(-.4, .48, .07)])
# observation blister under the keel
m.lathe((0, 0, -16.9), [(0, -.9), (1.3, -.7), (2.1, -.1), (2.35, .3)], 16, B, curved=True)
m.lathe((0, 0, -16.6), [(2.3, 0), (2.6, 1.4)], 16, D, smooth=False)
for i in range(16):
    a = (i + .5) * math.pi / 8
    n = V((math.cos(a), math.sin(a), 0)); u = Z.cross(n)
    f = Frame(n * 2.3 * math.cos(math.pi / 16) - Z * 16.6, u, n * .295 + Z * 1.4)
    m.pane([f.p(-.36, .22, .04), f.p(.36, .22, .04), f.p(.38, 1.22, .04), f.p(-.38, 1.22, .04)])
m.lathe((0, 0, -15.2), [(2.6, 0), (2.9, .05), (2.9, .3), (2.2, .5)], 16, SL)


# ---- ducted fans on outriggers
def fan(c, ax, arm, r=2.1):
    c, ax = V(c), V(ax).normalized()
    m.lathe(c, [(r - .02, .55), (r - .12, 0), (r, -.6), (r + .24, -.62), (r + .36, -.2), (r + .3, .4), (r + .06, .62), (r - .02, .55)], 22, CR, ax, curved=True)
    m.lathe(c, [(.0, -1.15), (.3, -.95), (.46, -.4), (.46, .3), (.34, .66), (0, .95)], 10, B, ax, curved=True)
    e1 = (V((0, 0, 1)) - ax * ax.z).normalized(); e2 = ax.cross(e1)
    for k in range(5):
        t = k * 2 * math.pi / 5 + .3
        d, s = e1 * math.cos(t) + e2 * math.sin(t), e2 * math.cos(t) - e1 * math.sin(t)
        q = [c + d * .4 - s * .16 + ax * .22, c + d * .4 + s * .16 + ax * .05, c + d * (r - .25) + s * .34 + ax * .12, c + d * (r - .25) - s * .3 + ax * .3]
        m.face(q, SL); m.face([p - ax * .03 for p in q][::-1], SL)
    for k in range(3):
        t = k * 2.094 + math.pi / 2
        d = e1 * math.cos(t) + e2 * math.sin(t)
        m.tube([c + d * .4 - ax * .4, c + d * r - ax * .4], .08, ST, 4, False)
    for p in arm:
        m.tube([c - (c - V(p)).normalized() * (r + .2), V(p)], .16, ST, 5, False)


for x in (-10.5, 10.5):
    fan((x, -28.4, -6.6), (0, -1, 0), [(x - 2.4, -23.5, FB), (x + 2.4, -23.5, FB), (x, -19.4, -8.8)])
    fan((x * 1.6, 28.4, -6.6), (0, 1, 0), [(x * 1.6 - 2.4, 23.5, FB), (x * 1.6 + 2.4, 23.5, FB), (x * 1.6, 19.4, -8.8)])
for s in (-1, 1):
    for y in (-6, 12):
        fan((s * 37.6, y, -6.8), (0, -1, 0), [(s * 32.5, y - 2.2, FB), (s * 32.5, y + 2.2, FB), (s * 28.2, y, -8.9)])

# ---- airships
SHAPE = [(0, 0), (.012, .2), (.045, .43), (.11, .69), (.2, .88), (.32, .985), (.44, 1), (.57, .95), (.7, .82), (.82, .62), (.93, .33), (1, .05)]


def airship(c, nose, L, R, ropes, small=False):
    c, ax = V(c), -V(nose).normalized()  # the axis runs from the nose to the tail
    side = Z.cross(ax)
    o = c - ax * L / 2
    at = lambda t: next(r0 + (r1 - r0) * (t - t0) / (t1 - t0) for (t0, r0), (t1, r1) in zip(SHAPE, SHAPE[1:]) if t <= t1 + 1e-9) * R
    N = 16 if small else 20
    pr = [(r * R, t * L) for t, r in SHAPE]
    m.lathe(o, pr[2:9], N, CR, ax, curved=True)
    m.lathe(o, [(p[0] * 1.008, p[1]) for p in pr[:3]], N, B, ax, curved=True)
    m.lathe(o, pr[8:], N, ST, ax, curved=True)
    for i in range(N):  # raised gore seams
        a = 2 * math.pi * i / N
        e1 = (X - ax * X.dot(ax)); e1 = e1.normalized() if e1.length > .1 else Y
        d = e1 * math.cos(a) + ax.cross(e1) * math.sin(a); s = ax.cross(d) * .07 * (.7 if small else 1)
        if i % 2 and small: continue
        for (r0, h0), (r1, h1) in zip(pr[2:9], pr[3:10]):
            p, q = o + d * r0 + ax * h0, o + d * r1 + ax * h1
            m.face([p - s, p + s * 0 + d * .12, q + d * .12, q - s][::-1], B); m.face([p + d * .12, p + s, q + s, q + d * .12][::-1], B)
    for t in (.2, .44, .7):  # ring frames
        r = at(t)
        m.lathe(o + ax * t * L, [(r + .02, -.22), (r + .16, -.16), (r + .16, .16), (r - .02, .22)], N, SL, ax)
    for k in range(4):  # cruciform fins with rudders
        a = k * math.pi / 2
        d = Z * math.cos(a) + side * math.sin(a)
        f = Frame(o, ax, d)
        A, h = at(.76), R * (1.12 if small else 1.05)
        m.slab(f, [(.74 * L, A * .92), (.9 * L, at(.9) * .9), (.9 * L, h), (.83 * L, h)], -.12, .12, CR)
        m.slab(f, [(.905 * L, at(.9) * .85), (1.0 * L, R * .22), (.985 * L, h * .82), (.905 * L, h)], -.08, .08, RU)
    for t, z in ((0, .1), (1, .06)):
        m.lathe(o + ax * (t * L + (.12 if t else -.3)), [(0, 0), (.2, .08), (.2, .3), (0, .4)], 6, 'Light', ax, smooth=False)
    # gondola: keel beam, cabin with lit windows, two engine cars
    gz = -R - (.9 if small else 1.15)
    gl, gw, gh = (5, .8, 1.35) if small else (9, 1.05, 1.6)
    g = c - ax * L * .08 + Z * gz
    F = lambda u, s, z: g + ax * u + side * s + Z * z
    out = [(-gl / 2, 0), (-gl / 2 + .9, -gw), (gl / 2 - .5, -gw * .85), (gl / 2, 0), (gl / 2 - .5, gw * .85), (-gl / 2 + .9, gw)]
    ring = lambda k, z: [F(u * k, s * k, z) for u, s in out]
    for (k0, z0, k1, z1, mt) in ((.8, -gh / 2 - .3, 1, -gh / 2, B), (1, -gh / 2, 1, gh / 2, P), (1.05, gh / 2, .8, gh / 2 + .3, SL)):
        a, b = ring(k0, z0), ring(k1, z1)
        for i in range(6):
            m.face([a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]], mt)
    m.face(ring(.8, -gh / 2 - .3)[::-1], B); m.face(ring(.8, gh / 2 + .3), SL)
    for i in (0, 1, 2, 3, 4, 5):
        a, b = ring(1, 0)[i], ring(1, 0)[(i + 1) % 6]
        w = (b - a).length; n = max(1, int(w / .92)); f = Frame(a, b - a)
        for k in range(n):
            u = (k + .5) * w / n; h = .34
            m.pane([f.p(u - h, -.28, .03), f.p(u + h, -.28, .03), f.p(u + h, .5, .03), f.p(u - h, .5, .03)])
    for u in (-gl * .3, gl * .3):
        for s in (-1, 1):
            m.tube([F(u, s * gw * .6, gh / 2 + .2), F(u * 1.15, s * gw * 1.3, -gz * 0 + (R - at(.42)) + 1.15 + R * .1)], .07, SL, 3, False)
    for s in (-1, 1):
        if small: break
        e = c + ax * L * .1 + side * s * (R * .62) - Z * (R * .92)
        m.lathe(e, [(0, -1.1), (.42, -.8), (.5, 0), (.36, .9), (0, 1.15)], 8, B, ax, curved=True)
        m.tube([e + Z * .4, e + Z * (R * .16) - side * s * R * .05], .1, SL, 3, False)
        for k in range(3):
            t = k * 2.094 + .4
            d = side * math.cos(t) + Z * math.sin(t); q = ax.cross(d) * .13
            b = e + ax * 1.2
            pts = [b + d * .3 - q, b + d * .3 + q, b + d * 1.25 + q, b + d * 1.25 - q]
            m.face(pts, D); m.face([p - ax * .03 for p in pts][::-1], D)
    for t, ang, p in ropes:  # mooring lines from the ring frames to the rim
        r = at(t) + .1
        a = math.radians(ang)
        m.tube([o + ax * t * L + side * r * math.sin(a) - Z * r * math.cos(a), V(p)], .075, D, 3, False)


def cleat(p):
    p = V(p); m.box(p.x - .3, p.x + .3, p.y - .3, p.y + .3, -.62, -.1, B)


for s in (-1, 1):  # two long ships along the sides, noses to the harbor
    rp = []
    # side = Z x axis; the axis runs to +y, so side points to -x
    for t, y in ((.2, -10), (.2, -2), (.44, 2), (.44, 10), (.7, 12), (.7, 22)):
        rp += [(t, s * 58, (s * 34.5, y, -.3))]
    for y in (-10, -2, 2, 10, 12, 22): cleat((s * 34.5, y, 0))
    airship((s * 49, 8, 13.5), (0, -1, 0), 50, 7.2, rp)
    # rigid trussed boom that keeps the ship off the rim
    for y in (-5, 15):
        a, b = V((s * 34.3, y, -.9)), V((s * 47.4, y + (7 if y < 0 else -7), 5.0))
        for dy in (-.7, .7):
            m.tube([a + Y * dy, b + Y * dy * .5], .13, ST, 4, False)
        m.tube([a - Z * 1.6, b], .13, ST, 4, False)
        for k in range(5):
            p, q = a.lerp(b, k / 5), a.lerp(b, (k + .5) / 5)
            m.tube([p + Y * .7 * (1 - k / 10), q - Z * 1.6 * (1 - (k + .5) / 5)], .06, P, 3, False)
            m.tube([p - Y * .7 * (1 - k / 10), q - Z * 1.6 * (1 - (k + .5) / 5)], .06, P, 3, False)
for s in (-1, 1):  # two across the back
    rp = []
    for t, x in ((.2, 32), (.2, 24), (.44, 21), (.44, 13), (.7, 10), (.7, 3)):
        rp.append((t, -s * 52, (s * x, 25.5, -.3)))
        m.box(s * x - .3, s * x + .3, 25.2, 25.8, -.62, -.1, B)
    airship((s * 18.2, 36.5, 19), (s, 0, 0), 34, 6, rp)
rp = [(t, ang, (x, 25.5, -.3)) for t, ang, x in ((.32, -40, 6), (.32, 40, -6), (.57, -40, 7), (.57, 40, -7))]
for x in (-6.5, 6.5): m.box(x - .8, x + .8, 25.2, 25.8, -.62, -.1, B)
airship((0, 43, 35), (0, -1, 0), 25, 4.6, rp, True)
m.export()
