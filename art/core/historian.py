"""Readings archive: a tape machine as big as a house, winding every measurement onto one great reel."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('historian')
C, P, SL, D, B, CR, T, RU = 'Wall_Concrete', 'Wall_Pale', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Cream', 'Wall_Teal', 'Wall_Rust'
m.yard(line=B)
TAU = 2 * math.pi


def reel(cx, cz, R, rt, hub, y0, y1, seg, spokes, grid):
    """Upright reel: two pierced flanges with lit archive floors behind them, wound tape between."""
    t = .32
    for s in (-1, 1):  # s=-1 looks at the front
        ax = V((0, s, 0)); yo = y0 if s < 0 else y1
        c = V((cx, yo, cz)); e1 = V((-s, 0, 0))
        pt = lambda r, a, d: c + (e1 * math.cos(a) + Z * math.sin(a)) * r + ax * d
        ri = R * .8
        m.lathe(c, [(R - .02, -t), (R, -t), (R, -.06), (R - .06, 0), (ri + .08, 0), (ri, -.06), (ri, -t)], seg, CR, ax)
        m.lathe(c, [(hub + .12, -t), (hub + .12, 0), (hub, .1), (hub * .62, .1), (hub * .56, .02), (hub * .36, .02), (hub * .3, .3), (0, .3)], 20, B, ax)
        for i in range(6): m.lathe(pt(hub * .8, i * TAU / 6, .1), [(hub * .07, 0), (hub * .07, .07), (0, .07)], 6, D, ax, smooth=False)
        m.lathe(c, [(rt - .12, -t), (R - .02, -t)], seg, CR, ax)
        m.disc(c - ax * (t - .02), ri + .05, seg, D, ax)
        wa = .30
        for i in range(spokes):  # broad spokes with flared feet
            a = math.pi / 2 + i * TAU / spokes
            k = 4
            r0, r1 = hub + .05, ri + .03
            row = [(r0 + (r1 - r0) * j / k, wa * (1.25 if j in (0, k) else 1.0 if j != 2 else .86) * (r0 / (r0 + (r1 - r0) * j / k)) ** .55) for j in range(k + 1)]
            for (ra, w0), (rb, w1) in zip(row, row[1:]):
                q = [pt(ra, a - w0, 0), pt(rb, a - w1, 0), pt(rb, a + w1, 0), pt(ra, a + w0, 0)]
                m.face(q, CR)
                for g in (-1, 1):
                    q = [pt(ra, a + g * w0, 0), pt(rb, a + g * w1, 0), pt(rb, a + g * w1, -t), pt(ra, a + g * w0, -t)]
                    m.face(q if g > 0 else q[::-1], CR)
        w, h = grid
        nx, nz = int(ri / w) + 1, int(ri / h) + 1
        for i in range(-nx, nx + 1):
            for j in range(-nz, nz):
                u, v = i * w, j * h + h / 2
                cs = [(u + p * w * .43, v + q * h * .42) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                rr = [math.hypot(*p) for p in cs]
                if max(rr) > ri - .02 or min(rr) < hub: continue
                off = min(abs((math.atan2(v, u) - math.pi / 2 - k * TAU / spokes + math.pi) % TAU - math.pi) for k in range(spokes))
                if off * math.hypot(u, v) < wa * hub * .8: continue
                m.pane([c + e1 * p + Z * q - ax * (t - .05) for p, q in cs])
    # tape: grooves and a belt of dormer panes on the upper half
    ax = V((0, 1, 0)); L = y1 - y0 - 2 * t; o = V((cx, y0 + t, cz)); pr = []
    k = 4
    for i in range(k):
        a, b = L * i / k, L * (i + 1) / k
        pr += [(rt - .08, a), (rt, a + .08), (rt, b - .08), (rt - .08, b)]
    m.lathe(o, pr, seg, RU, ax)


# Archive house: the reel sits in a deep saddle
bx = rect(-6.7, 6.7, -3.3, 4.6)
m.loft(bx, [(.1, .14), (.1, .55), (0, .65)], SL)
ent = lambda i, j, p: p.y < 0 and abs(p.x + 1.7) < 1.7
m.block(bx, .65, 3.5, (13, 7, 13, 7), 2, (.7, 1.0), depth=.2, band=.12, pier_mat=C, band_mat=P, edge=.12, omit=ent, fill=C)
m.loft(bx, [(0, 3.5), (.18, 3.56), (.18, 3.82), (.05, 3.9), (.05, 4.12), (-.14, 4.12), (-.14, 3.92)], P, SL)
A, Q = (-1.75, 7.95, 5.05), (5.05, 6.0, 1.7)
reel(*A[:2], A[2], 4.35, 1.25, -1.9, 2.3, 44, 3, (.82, 1.05))
reel(*Q[:2], Q[2], 1.2, .5, -1.2, 1.6, 26, 3, (.42, .5))
# Saddle blocks and the small reel's pedestal
for s in (-1, 1):
    for y in (-1.5, 1.45):
        q = Frame((A[0], y - .3, 0), (1, 0, 0))
        pts = [(s * 1.2, 3.9), (s * 4.7, 3.9), (s * 4.45, 5.3), (s * 4.1, 5.35)] + [(s * 5.0 * math.cos(a), A[1] + 5.0 * math.sin(a)) for a in (-.72, -.9, -1.1, -1.3)]
        pts = [(u, v) for u, v in pts if v >= 3.9]
        pts = [(s * 2.0, 3.9), (s * 4.6, 3.9), (s * 4.3, 5.2), (s * 3.95, 5.0), (s * 3.2, 4.1)]
        m.slab(q, pts if s > 0 else pts[::-1], -.55, 0, C)
m.rings([(rect(4.35, 5.75, -.7, 1.1), 3.9), (rect(4.7, 5.4, -.5, .9), 4.7)], C)
# Tape running over the top from reel to reel, through a lit reading head
c1, c2, r1, r2 = V((A[0], A[1])), V((Q[0], Q[1])), 4.37, 1.22
d = c2 - c1; phi = math.atan2(d.y, d.x) + math.acos((r1 - r2) / d.length)
e = V((math.cos(phi), math.sin(phi))); a, b = c1 + e * r1, c2 + e * r2
for y0, y1 in ((-.75, 1.15),):
    for k in (0, .07):
        q = [(a.x + e.x * k, y0, a.y + e.y * k), (b.x + e.x * k, y0, b.y + e.y * k), (b.x + e.x * k, y1, b.y + e.y * k), (a.x + e.x * k, y1, a.y + e.y * k)]
        m.face(q if k else q[::-1], RU if k else D)
h = a.lerp(b, .56); td = (b - a).normalized()
f = Frame((h.x, -1.05, h.y), (td.x, 0, td.y), (-td.y, 0, td.x))
m.fbox(f, -.55, .55, -.3, .5, -2.5, 0, B); m.face([f.p(.55, -.3, -2.5), f.p(-.55, -.3, -2.5), f.p(-.55, .5, -2.5), f.p(.55, .5, -2.5)], B)
m.fbox(f, -.36, .36, .0, .3, 0, .05, 'Light')
m.tube([(h.x, .2, 3.9), (h.x, .2, h.y - .2)], .16, SL, 8)
# Portal, counter dial, steps
f = Frame((-3.3, -4.1, 0), (1, 0, 0))
m.box(-3.3, -.1, -4.1, -3.25, .14, 3.3, CR, 'bk'); m.doors(f, 1.6, 1.4, .4, 1.6, D, 2); m.fbox(f, .5, 2.7, 2.2, 2.34, 0, .55, B)
for i in range(6):  # a running count in lit figures
    m.fbox(f, .42 + i * .4, .76 + i * .4, 2.56, 3.02, 0, .05, D); m.fbox(f, .49 + i * .4, .69 + i * .4, 2.62, 2.96, .05, .07, 'Light', 'lrtb')
for k in range(2): m.box(-2.9 + .2 * k, -.5 - .2 * k, -4.9 + k * .35, -4.1, .14 + k * .13, .27 + k * .13, C, 'bk')
# Tape canisters on the forecourt
for x, y, z in ((2.3, -5.1, .14), (3.65, -5.4, .14), (3.6, -4.1, .14), (2.3, -5.1, .62), (5.0, -4.9, .14)):
    m.lathe((x, y, z), [(.62, 0), (.62, .4), (.54, .46), (.18, .46), (.16, .4), (0, .4)], 16, T if z < .2 else CR)
for x in (-6.5, .9, 6.5): m.lamp(x, -6.3, .14, 2.1)
m.export()
