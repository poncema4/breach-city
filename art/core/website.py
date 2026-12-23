"""Public website: a corner showroom with a browser window for a sign and a globe on the tower."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('website')
CR, P, SL, D, B, T, O = 'Wall_Cream', 'Wall_Pale', 'Wall_Slate', 'Wall_Dark', 'Wall_Brass', 'Wall_Teal', 'Wall_Ochre'
m.loft(rounded(-5.9, 5.9, -5.9, 5.7, (.0, 2.2, 0, 0), 6), [(0, 0), (0, .12), (-.06, .16)], P, P)
body = rounded(-5.3, 5.3, -4.5, 5.2, (0, 2.4, 0, 0), 5)
n = len(body)
seg = [(V(body[(i + 1) % n]) - V(body[i])).length for i in range(n)]
curve = [s < 1.2 for s in seg]
m.loft(body, [(.06, .16), (.06, .5), (-.06, .56)], D)
inner = offset(body, -.06)
# Two floors of shop windows
ent = lambda i, j, p: j == 0 and p.y < -4 and -3.2 < p.x < -.9
for i in range(n):
    m.facade(inner[i], inner[(i + 1) % n], .56, 2.75, 1 if curve[i] else max(1, round(seg[i] / 1.1)), 1, (.94, 1.95), depth=.16, band=.1, pier_mat=B if curve[i] else CR, band_mat=D, omit=ent, fill=D)
m.loft(body, [(-.22, 2.75), (.34, 2.8), (.34, 3.16), (.2, 3.24), (-.1, 3.24)], CR)
m.loft(body, [(.34, 2.9), (.39, 2.9), (.39, 3.06), (.34, 3.06)], 'Light')
for j in range(2):
    z = 3.24 + j * 1.75
    for i in range(n):
        m.facade(inner[i], inner[(i + 1) % n], z, z + 1.75, 1 if curve[i] else max(1, round(seg[i] / .98)), 1, (.76, 1.24), depth=.14, band=.09, pier_mat=CR, band_mat=T if not j else SL)
    m.loft(body, [(-.06, z + 1.68), (.07, z + 1.7), (.07, z + 1.82), (-.06, z + 1.84)], B)
H = 6.74
m.loft(body, [(-.06, H + .1), (.1, H + .14), (.26, H + .3), (.26, H + .48), (.05, H + .54), (.05, H + .86), (-.12, H + .86), (-.12, H + .55)], CR, SL)
# Entrance with a drum of light, striped awnings over the windows
f = Frame((-5.3, -4.5, 0), (1, 0, 0))
m.doors(f, 3.25, 1.5, .4, 1.75, B, 2)
m.box(-3.1, -1.0, -5.2, -4.55, .16, .3, CR, 'bk')
for s in (-1, 1): m.lathe((-2.05 + s * 1.15, -4.75, .16), [(.13, 0), (.13, .1), (.09, .16), (.09, 2.55), (.14, 2.62)], 8, B)
for c, w in ((1.1, 1.9), (5.15, 1.7), (6.95, 1.4)):  # awnings
    k = 5
    for i in range(k):
        a, b = c - w / 2 + i * w / k, c - w / 2 + (i + 1) * w / k
        q = [f.p(a, 2.3, .75), f.p(b, 2.3, .75), f.p(b, 2.68, .05), f.p(a, 2.68, .05)]
        mt = (O, CR)[i % 2]
        m.face(q, mt); m.face([p - Z * .03 for p in q][::-1], mt)
        m.fbox(f, a, b, 2.16, 2.3, .73, .75, mt, 'lrtb')
        m.face([f.p(b, 2.16, .72), f.p(a, 2.16, .72), f.p(a, 2.3, .72), f.p(b, 2.3, .72)], mt)

# Corner tower with a wire globe: the world wide web
cx, cy = 3.35, -2.55
m.lathe((cx, cy, 0), [(1.75, H + .5), (1.75, H + .9), (1.62, H + .96)], 20, CR)
m.lathe((cx, cy, 0), [(1.5, H + .96), (1.5, H + 2.1)], 20, D, smooth=False, phase=-math.pi / 2 - math.pi / 20)
for i in range(20):
    a = -math.pi / 2 + i * math.pi / 10; d = V((math.cos(a), math.sin(a), 0)); q = Frame(V((cx, cy, 0)) + d * 1.5 * math.cos(math.pi / 20), Z.cross(d))
    m.pane([q.p(-.19, H + 1.06, .02), q.p(.19, H + 1.06, .02), q.p(.19, H + 2.0, .02), q.p(-.19, H + 2.0, .02)])
m.lathe((cx, cy, 0), [(1.5, H + 2.1), (1.8, H + 2.16), (1.8, H + 2.36), (1.2, H + 2.6), (.5, H + 2.75), (.32, H + 3.0)], 20, CR)
gc, R = V((cx, cy, H + 4.55)), 1.42
m.lathe(gc, [(R * .86 * math.sin(t), -R * .86 * math.cos(t)) for t in (i * math.pi / 8 for i in range(9))], 16, SL, curved=True)
for k in range(6):  # meridians
    a = k * math.pi / 6; d = V((math.cos(a), math.sin(a), 0))
    m.tube([gc + (d * math.cos(t) + Z * math.sin(t)) * R for t in (i * math.pi / 9 for i in range(18))], .045, B, 4, False, closed=True)
for la in (-50, -25, 0, 25, 50):
    r, h = R * math.cos(math.radians(la)), R * math.sin(math.radians(la))
    m.tube([gc + V((r * math.cos(t), r * math.sin(t), h)) for t in (i * math.pi / 9 for i in range(18))], .045 if la else .08, B, 4, False, closed=True)
for lo, la in ((-60, 20), (-110, -10), (-20, 40), (30, -20), (160, 25), (100, 0), (-85, 48), (-40, -30)):  # cities
    lo, la = math.radians(lo), math.radians(la); d = V((math.cos(lo) * math.cos(la), math.sin(lo) * math.cos(la), math.sin(la)))
    m.lathe(gc + d * R * .84, [(.13, 0), (.13, .06), (0, .12)], 6, 'Light', d, smooth=False)

# Sign: a browser window standing on the roof
fx0, fx1, y, z0, z1 = -5.1, 1.0, -3.5, H + 1.2, 12.9
q = Frame((fx0, y, 0), (1, 0, 0)); W = fx1 - fx0
m.slab(q, [(0, z0 + .12), (.12, z0), (W - .12, z0), (W, z0 + .12), (W, z1 - .12), (W - .12, z1), (.12, z1), (0, z1 - .12)], -.3, 0, D)
m.fbox(q, .12, W - .12, z1 - .72, z1 - .12, 0, .06, T)
for i in range(3): m.lathe(q.p(.42 + i * .34, z1 - .42, .06), [(.11, 0), (.11, .05), (0, .05)], 10, (O, B, CR)[i], q.n, smooth=False)
m.fbox(q, 1.5, W - .4, z1 - .57, z1 - .27, .06, .11, 'Light')
m.fbox(q, .12, W - .12, z0 + .12, z1 - .76, 0, .03, CR)
# page: a picture, a headline, lines of text and a button, all in light
m.fbox(q, .4, 2.9, z0 + 1.0, z1 - 1.05, .03, .08, SL)
m.lathe(q.p(2.2, z1 - 1.65, .08), [(.3, 0), (.3, .04), (0, .04)], 14, 'Light', q.n, smooth=False)
m.slab(q, [(.55, z0 + 1.12), (1.75, z0 + 1.12), (1.1, z0 + 2.1)], .08, .12, 'Light', False); m.slab(q, [(1.85, z0 + 1.12), (2.75, z0 + 1.12), (2.3, z0 + 1.7)], .08, .12, 'Light', False)
for v, l, h, mt in ((z1 - 1.3, 2.6, .28, 'Light'), (z1 - 1.72, 2.1, .28, 'Light'), (z1 - 2.1, 2.5, .1, SL), (z1 - 2.3, 2.3, .1, SL), (z1 - 2.5, 2.55, .1, SL)):
    m.fbox(q, 3.15, 3.15 + l, v - h / 2 + .05, v + h / 2 + .05, .03, .09, mt)
m.fbox(q, 3.15, 4.4, z0 + 1.0, z0 + 1.42, .03, .12, O); m.fbox(q, 3.35, 4.2, z0 + 1.16, z0 + 1.26, .12, .14, 'Light')
for i in range(3): m.fbox(q, .4 + i * 1.82, .4 + i * 1.82 + 1.62, z0 + .3, z0 + .82, .03, .09, (B, T, O)[i])
for x in (-4.5, -2.05, .4):  # frame and braces
    for s in (-.12, .12): m.tube([(x + s, y + .15, H + .5), (x + s, y + .15, z0 + .05)], .06, SL, 4, False)
    m.tube([(x, y + 2.2, H + .5), (x, y + .3, z1 - .7)], .07, SL, 4, False); m.tube([(x, y + 1.3, H + .5 + (z1 - 1.2 - H) * .47), (x, y + .3, z0 + .3)], .05, SL, 4, False)
m.unit(-3.4, 3.2, H + .55, 1.7, 1.4, .8); m.unit(2.6, 3.0, H + .55, 1.4, 1.4, .7)
m.lamp(-5.4, -5.4, .16, 1.7); m.lamp(.4, -5.4, .16, 1.7);
m.export()
