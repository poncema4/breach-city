"""Update server: a waterworks pump house that sends fresh water, and fixes, to the whole city."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('patch')
C, BR, T, SL, D, TE, O, CU, B = 'Wall_Concrete', 'Wall_Brick', 'Wall_Trim', 'Wall_Slate', 'Wall_Dark', 'Wall_Teal', 'Wall_Ochre', 'Wall_Copper', None
m.loft(rect(-7.9, 7.9, -7.9, 7.7), [(0, 0), (0, .12), (-.06, .16)], C, C)
X0, X1, Y0, Y1, H = -7.2, 3.0, -.4, 6.6, 5.6
hall = rect(X0, X1, Y0, Y1)
m.loft(hall, [(.12, .16), (.12, .7), (0, .84)], C)
m.loft(hall, [(0, .84), (0, 4.95), (.06, 5.0), (.06, 5.12), (.16, 5.3), (.16, 5.44), (.34, 5.54), (.34, 5.7)], BR, T)
# replace the plain cornice colour with stone bands
for z in (1.35, 4.9): m.loft(hall, [(0, z), (.05, z), (.05, z + .14), (0, z + .14)], T)
walls = ((Frame((X0, Y0, 0), (1, 0, 0)), 10.2, 5), (Frame((X1, Y0, 0), (0, 1, 0)), 7.0, 3), (Frame((X1, Y1, 0), (-1, 0, 0)), 10.2, 5), (Frame((X0, Y1, 0), (0, -1, 0)), 7.0, 3))
for k, (f, L, n) in enumerate(walls):
    w = L / n
    for i in range(n):
        if k == 0 and i == 2: continue
        m.arched(f, (i + .5) * w, 1.62, 1.2, 1.95, T, D, 2, 3, 8, .12)
    for i in range(n + 1):  # brick buttresses between the windows
        u = min(max(i * w, .3), L - .3)
        m.fbox(f, u - .24, u + .24, .84, 5.0, 0, .2, BR, 'tb')
        m.fbox(f, u - .3, u + .3, 4.62, 5.0, .0, .28, T)
# Entrance bay with its own gable and a round window
f = Frame((-3.4, Y0 - .55, 0), (1, 0, 0))
m.box(-3.4, -.8, Y0 - .55, Y0 + .3, .16, 6.2, BR, 'bkt')
for u in (.0, 2.2): m.fbox(f, u, u + .4, .16, 6.2, 0, .1, T, 'b')
m.gable(f, 2.6, 6.2, 1.25, -3.6, 0, CU, BR, .24, .14)
m.lathe(f.p(1.3, 6.42, 0), [(.42, 0), (.42, .1), (.32, .14), (.28, .05)], 16, T, f.n); m.disc(f.p(1.3, 6.42, .05), .29, 16, 'Light', f.n)
m.arched(f, 1.3, 3.0, 1.3, 1.5, T, D, 2, 2, 8, .14)
m.doors(f, 1.3, 1.1, .4, 1.6, D, 2)
m.fbox(f, .4, 2.2, 2.2, 2.36, 0, .6, T); m.fbox(f, 1.1, 1.5, 2.42, 2.58, 0, .14, 'Light')
m.box(-3.0, -1.2, Y0 - 1.15, Y0 - .56, .16, .28, C, 'bk'); m.box(-2.85, -1.35, Y0 - .9, Y0 - .56, .28, .4, C, 'bk')
# Main roof with a glazed ridge lantern
g = Frame((X1, Y0, 0), (0, 1, 0))
m.gable(g, Y1 - Y0, 5.7, 2.5, -(X1 - X0), 0, SL, BR, .37, .16)
m.lathe(g.p(3.5, 6.7, 0), [(.62, 0), (.62, .1), (.5, .14), (.46, .05)], 16, T, g.n)
m.pane([g.p(3.5 + .47 * math.cos(i * math.pi / 8), 6.7 + .47 * math.sin(i * math.pi / 8), .05) for i in range(16)])
yc = (Y0 + Y1) / 2
m.box(-6.2, 2.0, yc - .7, yc + .7, 7.7, 8.75, SL, 'bt')
for s in (-1, 1):
    q = Frame((-2.1, yc + s * .7, 0), (-s, 0, 0))
    for i in range(9): m.pane([q.p(-3.96 + i * .88, 8.06, .02), q.p(-3.96 + i * .88 + .72, 8.06, .02), q.p(-3.96 + i * .88 + .72, 8.68, .02), q.p(-3.96 + i * .88, 8.68, .02)])
m.gable(Frame((2.0, yc - .7, 0), (0, 1, 0)), 1.4, 8.75, .5, -8.2, 0, CU, SL, .2, .1)
for x in (-5.2, -2.1, 1.0):
    m.lathe((x, yc, 9.3), [(.2, 0), (.16, .4), (.3, .46), (.26, .62), (0, .8)], 8, CU)
for i in range(8):  # standing seams
    x = X0 + .6 + i * 1.29
    if -3.8 < x < -.4: continue
    for s in (-1, 1): m.tube([(x, yc + s * .75, 7.7 + .12), (x, yc + s * 3.8, 5.68)], .05, SL, 3, False)

# Standpipe: banded brick tower with a copper tank on top
cx, cy = 5.35, 4.7
m.lathe((cx, cy, 0), [(2.15, .16), (2.15, .8), (1.95, .95)], 20, C)
m.lathe((cx, cy, 0), [(1.95, .95), (1.62, 8.6)], 20, BR)
for z in (3.0, 5.4, 7.8):
    r = 1.95 - .33 * (z - .95) / 7.65
    m.lathe((cx, cy, z), [(r, -.14), (r + .1, -.1), (r + .1, .1), (r - .01, .14)], 20, T)
m.lathe((cx, cy, 0), [(1.62, 8.6), (1.75, 8.65), (2.25, 9.25), (2.25, 9.45)], 20, T)
m.lathe((cx, cy, 0), [(2.1, 9.45), (2.1, 11.5)], 20, CU)
for z in (9.95, 10.95): m.lathe((cx, cy, z), [(2.1, -.08), (2.2, -.05), (2.2, .05), (2.1, .08)], 20, SL)
m.lathe((cx, cy, 0), [(2.1, 11.5), (2.4, 11.55), (2.4, 11.72), (1.5, 12.7), (.5, 13.2)], 20, SL)
m.lathe((cx, cy, 13.15), [(.5, 0), (.5, .45), (.62, .48), (0, .85)], 10, CU); m.lathe((cx, cy, 13.98), [(.05, -.02), (.13, .06), (0, .24)], 6, 'Light', smooth=False)
for a in (-90, -18, 54, 126, 198):
    t = math.radians(a); d = V((math.cos(t), math.sin(t), 0)); u = Z.cross(d)
    for z in (1.6, 3.7, 6.1):
        r = 1.95 - .33 * (z + .5 - .95) / 7.65
        q = Frame(V((cx, cy, 0)) + d * (r - .12), u)
        m.fbox(q, -.38, .38, z - .1, z + 1.2, 0, .2, T, 'b')
        m.pane([q.p(-.25, z, .22), q.p(.25, z, .22), q.p(.25, z + 1.05, .22), q.p(-.25, z + 1.05, .22)])
m.railing([(cx + 2.15 * math.cos(i * math.pi / 5), cy + 2.15 * math.sin(i * math.pi / 5), 9.45) for i in range(10)], .5, D, 1.5, .03, closed=True, mid=False)

# Settling tank with water and a turning bridge
tx, ty, tr = 4.7, -3.4, 2.75
m.lathe((tx, ty, 0), [(tr + .15, .16), (tr + .15, .5), (tr, .56), (tr, 1.75), (tr + .1, 1.78), (tr + .1, 1.98), (tr - .22, 1.98), (tr - .22, 1.6)], 28, C)
m.disc((tx, ty, 1.6), tr - .22, 28, TE)
m.lathe((tx, ty, 1.55), [(.4, 0), (.4, .6), (.26, .68), (.26, .95), (0, 1.0)], 12, SL)
m.box(tx - tr + .1, tx + tr - .1, ty - .24, ty + .24, 2.1, 2.2, D, '')
for s in (-1, 1): m.railing([(tx - tr + .15, ty + s * .22, 2.2), (tx + tr - .15, ty + s * .22, 2.2)], .5, O, .9, .028, mid=False)
for i in range(12):
    t = i * math.pi / 6; d = V((math.cos(t), math.sin(t), 0)); q = Frame(V((tx, ty, 0)) + d * (tr - .06), Z.cross(d))
    m.fbox(q, -.13, .13, .5, 1.76, 0, .2, C, 'tb')


# Great mains: out of the hall, through valves, into the ground
def flange(p, ax, r):
    m.lathe(V(p) - V(ax).normalized() * .09, [(r, 0), (r + .13, 0), (r + .13, .18), (r, .18)], 14, SL, ax)


for x, mt in ((-6.2, TE), (-4.6, TE)):
    r = .5
    m.tube(fillet([(x, Y0 + .1, 1.05), (x, -5.9, 1.05), (x, -5.9, .1)], .75, 5), r, mt, 14)
    for y in (Y0 - .12, -2.0, -3.5, -4.9): flange((x, y, 1.05), (0, 1, 0), r)
    flange((x, -5.9, .26), Z, r)
    m.lathe((x, -2.75, 1.05), [(0, 0), (.42, 0), (.42, .72), (.52, .74), (.52, .86), (.2, .92), (.16, 1.3), (0, 1.3)], 12, SL)  # gate valve
    m.wheel((x, -2.75, 2.45), Z, .5, O, 5, .06, 16, 5)
    for y in (-1.3, -4.3): m.box(x - .3, x + .3, y - .16, y + .16, .16, .62, C)
m.tube(fillet([(-2.1 + 1.9, Y0 + .1, 1.0), (-.2, -3.4, 1.0), (tx - tr + .05, -3.4, 1.0)], .7, 5), .36, O, 12)
for p, ax in (((-.2, Y0 - .12, 1.0), (0, 1, 0)), ((-.2, -2.1, 1.0), (0, 1, 0)), ((1.0, -3.4, 1.0), (1, 0, 0)), ((1.8, -3.4, 1.0), (1, 0, 0))): flange(p, ax, .36)
m.wheel((-.2, -1.4, 2.0), Z, .36, TE, 4, .05, 14, 5); m.tube([(-.2, -1.4, 1.3), (-.2, -1.4, 2.0)], .1, SL, 6)
m.box(.15, .55, -3.6, -3.2, .16, .7, C)
m.tube(fillet([(tx, ty + tr - .05, 1.1), (tx, 1.6, 1.1), (cx, 1.9, 1.1), (cx, cy - 1.9, 1.1)], .5, 3), .3, TE, 10)
flange((tx, ty + tr + .1, 1.1), (0, 1, 0), .3)
# Gauge board and yard
m.box(-3.3, -1.3, -6.7, -6.45, .16, .3, C); m.box(-3.2, -1.4, -6.62, -6.5, .3, 1.7, SL, 'b')
q = Frame((-3.2, -6.62, 0), (1, 0, 0))
for i in range(3):
    m.lathe(q.p(.35 + i * .55, 1.2, 0), [(.23, 0), (.23, .05), (.18, .05)], 12, O, q.n); m.disc(q.p(.35 + i * .55, 1.2, .045), .18, 12, 'Light', q.n)
    m.fbox(q, .33 + i * .55, .37 + i * .55, 1.2, 1.34, .05, .07, D, 'b')
for x, y in ((-7.4, -7.3), (.2, -7.3), (7.4, -7.3), (7.4, .8)): m.lamp(x, y, .16, 2.0)
m.railing([(-7.5, -7.6, .16), (-.6, -7.6, .16)], .7, D, 1.15, .03)
m.export()
