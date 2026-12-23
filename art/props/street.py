"""Street and yard things: the harbor lamp, a stack of shipping containers and a forklift with its driver.
Clip: forklift 'Lift' (forks and crate go up, wait, and come down). lamp-lite is for slow phones and far away.
blender -b --factory-startup -P art/props/street.py -- [name ...] [--look]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_props import *


def lamp(lite=False):
    m = Prop('lamp-lite' if lite else 'lamp'); n = 6 if lite else 8
    if lite: m.lathe((0, 0, 0), [(.17, 0), (.17, .12), (.1, .2), (.09, .62), (.045, .7), (.035, 2.95)], n, 'Iron'); m.bar((-.26, 0, 2.62), (.26, 0, 2.62), .035, .035, 'Iron')
    else:
        m.lathe((0, 0, 0), [(.19, 0), (.19, .07), (.15, .1), (.15, .16), (.1, .24), (.085, .52), (.12, .58), (.12, .64), (.055, .72), (.045, 1.7), (.07, 1.73), (.07, 1.79), (.04, 1.82), (.034, 2.8), (.06, 2.84), (.12, 2.97), (.12, 3.02)], n, 'Iron', smooth=True)
        for i in range(4): a = TAU * i / 4 + .39; d = V((math.cos(a), math.sin(a), 0)); m.bar(d * .115 + Z * .2, d * .1 + Z * .54, .03, .02, 'Iron', d, False)
        for s in (-1, 1):  # scrolled arms with a brass knob, for the banners and the ladder
            q = [(s * .04, 0, 2.34), (s * .2, 0, 2.4), (s * .27, 0, 2.56), (s * .16, 0, 2.64), (s * .05, 0, 2.62)]; [m.bar(a, b, .022, .022, 'Iron', (0, 1, 0), False) for a, b in zip(q, q[1:])]
            m.bar((s * .04, 0, 2.66), (s * .31, 0, 2.66), .028, .028, 'Iron', (0, 1, 0)); m.cube((s * .33, 0, 2.66), (.05, .05, .05), 'Brass', (0, math.pi / 4, 0))
    if lite: m.lathe((0, 0, 0), [(.115, 3.02), (.18, 3.34)], 6, 'Light', smooth=False); m.lathe((0, 0, 0), [(.035, 2.95), (.13, 3.02)], 6, 'Iron'); m.lathe((0, 0, 0), [(.17, 3.34), (.25, 3.34), (.1, 3.5), (0, 3.62)], 6, 'Iron', smooth=False)
    else: m.lantern((0, 0, 2.99), .66, 'Iron', 'Light', 6)
    m.views = [(30, 10, None, 0, 'dusk'), (30, 6, ((0, 0, 3.0), 1.7), 0, 'dusk')]; m.export(reach=.3, power=.5, rays=16)


def container(m, x, y, z, mat, top=True, l=3.0, w=1.22, h=1.25, out=0, lite=False):
    """Pressed walls, corner posts with castings, and doors with their locking bars at the front. out: which side can be seen, -1, 1 or 0 for both."""
    t = .05; x0, x1, y0, y1 = x - w / 2, x + w / 2, y - l / 2, y + l / 2
    if top:
        m.face([(x0 + t, y0 + t, z + h - .03), (x1 - t, y0 + t, z + h - .03), (x1 - t, y1 - t, z + h - .03), (x0 + t, y1 - t, z + h - .03)], mat)
        for i in range(0 if lite else 7): yy = y0 + .28 + i * .4; m.box(x0 + t, x1 - t, yy - .05, yy + .05, z + h - .03, z + h - .012, mat, 'blr')
    for s in (-1, 1):
        if out not in (0, s): continue
        f = Frame((x + s * w / 2, y, z), (0, s, 0)); L = l / 2; n = 4 if lite else 8; a = -L + .09; st = (l - .18) / n
        for i in range(n):  # trapezoid corrugation, drawn as it is pressed
            u = [a + i * st, a + (i + .28) * st, a + (i + .5) * st, a + (i + .78) * st, a + (i + 1) * st]; d = [-.04, -.04, -.005, -.005, -.04]
            for j in range(4):
                with m.toned((.86, .94, 1, .94)[j]): m.face([f.p(u[j], .1, d[j]), f.p(u[j + 1], .1, d[j + 1]), f.p(u[j + 1], h - .07, d[j + 1]), f.p(u[j], h - .07, d[j])], mat)
        m.fbox(f, -L, L, 0, .1, -t, .0, mat); m.fbox(f, -L, L, h - .07, h, -t, .0, mat)
        if lite: continue
        m.fbox(f, .55, 1.15, .86, .98, -.004, .004, 'White'); m.fbox(f, -1.2, -.86, .7, 1.0, -.004, .004, 'White')
    for k, (yy, s) in enumerate(((y0, -1), (y1, 1))):
        f = Frame((x, yy, z), (-s, 0, 0)); W = w / 2; m.face([f.p(-W + t, .08, -.03), f.p(W - t, .08, -.03), f.p(W - t, h - .07, -.03), f.p(-W + t, h - .07, -.03)], mat)
        for u in (-W, W - .07): m.fbox(f, u, u + .07, .0, h, -.06, .0, mat)
        m.fbox(f, -W, W, 0, .09, -.05, -.004, mat); m.fbox(f, -W, W, h - .08, h, -.05, -.004, mat)
        if lite: [m.face([f.p(u - .02, .09, -.015), f.p(u + .02, .09, -.015), f.p(u + .02, h - .08, -.015), f.p(u - .02, h - .08, -.015)], 'Zinc') for u in (-.35, .35)] if s < 0 else 0; continue
        if s < 0:
            m.fbox(f, -.008, .008, .09, h - .08, -.03, -.018, 'Black')
            for u in (-.4, -.15, .15, .4): m.fbox(f, u - .014, u + .014, .05, h - .04, -.02, .012, 'Zinc', 'tb'); m.fbox(f, u - .03, u + .03, .09, .13, .0, .02, 'Zinc'); m.fbox(f, u - .03, u + .03, h - .13, h - .09, .0, .02, 'Zinc')
            for u in (-.4, .15): m.fbox(f, u, u + .2, .5, .53, .01, .026, 'Zinc')
            m.fbox(f, .2, .5, .86, 1.0, -.03, -.022, 'White'); m.fbox(f, -.5, -.42, .3, .38, -.03, -.022, 'Ochre')
        else: [m.fbox(f, u - .05, u + .05, .1, h - .08, -.03, -.005, mat, 'tb') for u in (-.4, -.2, 0, .2, .4)]
    if lite: return
    for sx in (-1, 1):
        for sy in (-1, 1):
            for zz in (0, h - .09): m.cube((x + sx * (w / 2 - .035), y + sy * (l / 2 - .045), z + zz + .045), (.085, .105, .095), 'Iron')


def stack(lite=False):
    m = Prop('container-stack' + ('-lite' if lite else '')); P = [('Oxide', 'Teal', 'Ochre'), ('Navy', 'Oxide')]
    for i, (x, col) in enumerate(((-.66, P[0]), (.66, P[1]))):
        for k, c in enumerate(col): container(m, x, .06 * ((i + k) % 2) - .03, .06 + k * 1.27, c, k == len(col) - 1, out=(-1, 1)[i] if k < 2 else 0, lite=lite)
        for y in (-1.25, 0, 1.25): m.box(x - .58, x + .58, y - .07, y + .07, 0, .07, 'Wood', 'b')
    for s in () if lite else (-1, 1):  # lashing rods on the doors of the tall pile
        m.tube([(-.66 + s * .55, -1.6, .12), (-.66 - s * .5, -1.6, 2.55)], .018, 'Zinc', 4); m.cube((-.66 + s * .55, -1.58, .14), (.09, .06, .1), 'Ochre')
    m.views = [(38, 20, None, 0, 'dusk'), (-140, 24, None, 0, 'day')]; m.export(reach=.4, power=.65, rays=20)


def forklift():
    m = Prop('forklift'); G = 'Ochre'
    with m.soft(35):  # cast counterweight, bonnet, floor
        S = [(.18, -.02), (.3, .0), (.42, .02), (.55, .0), (.63, -.04), (.66, -.1)]; ring = lambda i, z: rounded(-.3 + i, .3 - i, .06, .62 - i * .8, (.03, .03, .16, .16), 4)
        m.rings([(ring(0, 0), .16), (ring(-.012, 0), .3), (ring(-.012, 0), .46), (ring(.0, 0), .58), (ring(.05, 0), .65)], G, G)
    m.box(-.29, .29, -.36, .08, .15, .3, 'Dark', ''); m.box(-.27, .27, -.34, .06, .3, .312, 'Rubber', 'b'); m.box(-.29, .29, -.4, -.33, .15, .56, G, '')
    for i in range(5): m.box(-.14, .14, .575 + .0, .6 + .012, .24 + i * .05, .265 + i * .05, 'Dark', 'k') if i < 4 else None
    m.lathe((.0, .56, .46), [(0, 0)] and [(.05, 0), (.05, .05), (0, .06)], 7, 'Tail', (0, 1, 0), smooth=False)
    # seat, driver in a bright jacket, wheel, levers
    m.cube((0, .16, .68), (.32, .3, .09), 'Black', ch=.02); m.cube((0, .32, .86), (.3, .08, .34), 'Black', (-.12, 0, 0), ch=.02)
    m.cube((0, .2, .87), (.25, .16, .34), 'Hivis', (-.08, 0, 0), ch=.03); m.cube((0, .105, .84), (.26, .012, .03), 'White', (-.08, 0, 0)); m.ball((0, .2, 1.12), .08, 'Skin', 8, 5)
    with m.soft(60): m.lathe((0, .2, 1.13), [(.12, .0), (.095, .01), (.085, .06), (.05, .095), (0, .105)], 9, 'White')
    for s in (-1, 1): m.tube([(s * .14, .2, .98), (s * .17, .04, .82), (s * .08, -.12, .8)], .035, 'Hivis', 5); m.tube([(s * .08, .12, .73), (s * .09, -.1, .7), (s * .09, -.14, .36)], .045, 'Navy', 5); m.cube((s * .09, -.18, .34), (.08, .15, .05), 'Black')
    m.tube([(0, -.3, .4), (0, -.18, .74)], .022, 'Iron', 5); m.tube([V((0, -.17, .76)) + V((.1 * math.cos(a), .04 * math.sin(a), .09 * math.sin(a))) for a in (TAU * i / 9 for i in range(9))], .014, 'Black', 4, closed=True); [m.tube([(x, -.3, .5), (x, -.27, .72)], .01, 'Iron', 3) for x in (.14, .18, .22)]
    # overhead guard with bars and lamps
    for s in (-1, 1):
        m.tube(fillet([(s * .27, .5, .6), (s * .25, .4, 1.36), (s * .25, -.24, 1.4), (s * .27, -.38, .5)], .1, 3), .025, 'Iron', 6); m.lathe((s * .24, -.3, 1.24), [(.055, 0), (.055, .05), (.045, .055)], 8, 'Iron', (0, -1, 0), smooth=False); m.disc((s * .24, -.356, 1.24), .045, 8, 'Light', (0, -1, 0))
        for y, r, w in ((-.24, .18, .13), (.42, .145, .11)):
            m.lathe((s * .2, y, r), [(r * .5, 0), (r * .95, 0), (r, .02), (r, w - .02), (r * .95, w), (r * .58, w), (r * .55, w - .03), (0, w - .03)], 12, 'Rubber', (s, 0, 0), smooth=False); m.lathe((s * (.2 + w - .03), y, r), [(r * .5, .004), (r * .3, .03), (0, .03)], 8, 'White', (s, 0, 0), smooth=False)
    for i in range(6): m.bar((-.24, -.18 + i * .11, 1.385 - i * .006), (.24, -.18 + i * .11, 1.385 - i * .006), .025, .025, 'Iron', caps=False)
    m.lathe((0, .38, 1.38), [(.05, 0), (.05, .03), (.04, .04), (.035, .12), (0, .14)], 7, 'Lamp', smooth=False)
    # outer mast; the inner one, the carriage and the load move
    for s in (-1, 1): m.box(*sorted((s * .15, s * .2)), -.5, -.42, .06, 1.42, 'Iron', '')
    for z in (.12, .74, 1.38): m.box(-.16, .16, -.48, -.44, z, z + .05, 'Iron', ''); m.tube([(0, -.46, .1), (0, -.46, .8)], .03, 'Zinc', 6)
    with m.part('carriage', (0, -.5, .3)):
        for s in (-1, 1): m.box(*sorted((s * .09, s * .14)), -.49, -.44, .2, 1.36, 'Zinc', ''); m.box(*sorted((s * .1, s * .19)), -1.12, -.55, .2, .232, 'Zinc', ''); m.box(*sorted((s * .1, s * .19)), -.575, -.545, .2, .62, 'Zinc', '')
        for z in (.3, .52): m.box(-.28, .28, -.545, -.5, z, z + .06, 'Iron', '')
        for u in range(5): x = -.26 + u * .13; m.bar((x, -.52, .58), (x, -.52, .92), .02, .02, 'Iron', caps=False)
        m.bar((-.27, -.52, .92), (.27, -.52, .92), .025, .025, 'Iron')
        for x in (-.29, 0, .29): m.box(x - .05, x + .05, -1.14, -.6, .233, .29, 'Bark', '')
        for i in range(5): y = -1.13 + i * .115; m.box(-.36, .36, y, y + .09, .29, .315, 'Wood', '')
        r = m.rnd
        for i, (x, y, z, w, d, h, c) in enumerate(((-.16, -.87, .315, .32, .48, .26, 'Wood'), (.17, -.87, .315, .31, .48, .26, 'Wood'), (-.02, -.88, .575, .4, .4, .24, 'Teal'))):
            m.cube((x, y, z + h / 2), (w - .01, d, h), c, skip='b', ch=.012)
            for e in (-1, 1): m.cube((x + e * (w / 2 - .05), y - d / 2, z + h / 2), (.05, .014, h * .9), 'Trim'); m.cube((x, y + e * d * .28, z + h + .002), (w - .03, .04, .012), 'Trim')
    for f, z in ((0, 0), (20, 0), (74, .82), (124, .82), (176, 0), (216, 0)): m.key('carriage', 'Lift', f, loc=(0, 0, z))
    m.views = [(-38, 16, None, 0, 'dusk'), (140, 20, None, 100, 'day', 'Lift')]; m.export(reach=.35, power=.65, rays=20)


ALL = {'lamp': lamp, 'lamp-lite': lambda: lamp(True), 'container-stack': stack, 'container-stack-lite': lambda: stack(True), 'forklift': forklift}
for k in [a for a in sys.argv[sys.argv.index('--') + 1:] if a in ALL] or ALL: ALL[k]()
