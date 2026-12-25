"""The waterfront: tug, mail jetty, quay wall and its coping, bollard, channel buoy, gull and a dockside crane.
Clips: tug 'Radar', buoy 'Bob', gull 'Flap', dock-crane 'Work' (swing, hoist and back). Water level is z = 0 for things afloat and -3.2 for the quay.
blender -b --factory-startup -P art/props/harbor.py -- [name ...] [--look]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_props import *


def tug():
    m = Prop('tug'); m.floor = 0; sh = lambda s: .75 * max(0, 1 - s / .5) ** 2 + .12 * max(0, (s - .7) / .3) ** 2; DK = .62
    R = m.hull([(-.75, .75, -2.35, 2.45, 1.7, .55), (-.05, 1.12, -2.75, 2.75, 1.9, .72), (.08, 1.15, -2.8, 2.78, 1.9, .74), (.62, 1.24, -2.95, 2.84, 2.0, .8), (.98, 1.28, -3.05, 2.86, 2.1, .82)], sh, ['Oxide', 'White', 'Dark', 'Green'], DK, 'Wood', 'White', 14, .09)
    # rubbing strake and a row of tyres hung on chains, a big pudding fender on the bow
    for s in (-1, 1):
        P = [(x * s * 1.02, y, z - .16) for x, y, z in R[-1]]
        for a, b in zip(P, P[1:]): m.bar(a, b, .1, .12, 'Rubber', caps=False)
        for i in (4, 6, 8, 10, 12):
            x, y, z = R[-1][i]; c = V((x * s + s * .1, y, .42 + .1 * (z - .98))); m.lathe(c - V((s * .07, 0, 0)), [(.11, 0), (.23, 0), (.25, .07), (.23, .14), (.11, .14), (.11, 0)], 10, 'Rubber', (s, 0, 0), smooth=False); m.tube([(x * s, y, z + .02), c + V((s * .02, 0, .2))], .016, 'Zinc', 3, False)
    zb = R[-1][0][2]
    with m.soft(60): m.tube([(-.62, -2.62, zb - .22), (-.36, -2.98, zb - .16), (0, -3.14, zb - .13), (.36, -2.98, zb - .16), (.62, -2.62, zb - .22)], .17, 'Rope', 8, True, True)
    for t in range(9): x = -.56 + t * .14; y = -3.13 + abs(x) ** 1.6 * 1.05; m.tube([V((x, y, zb - .15)) + V((0, .18 * math.cos(a), .18 * math.sin(a))) for a in (TAU * i / 7 for i in range(7))], .018, 'Bark', 3, False, closed=True)
    # deckhouse with rounded front, portholes, doors; wheelhouse with raked glass on top
    H = rounded(-.72, .72, -1.25, .95, (.4, .4, .14, .14), 4)
    with m.soft(35): m.loft(H, [(0, DK), (0, DK + .82)], 'White')
    m.loft(H, [(0, DK + .82), (.09, DK + .83), (.09, DK + .9), (0, DK + .92)], 'Green', 'Wood')
    for s in (-1, 1):
        f = Frame((s * .72, 0, 0), (0, s, 0))
        for u in (-.62, .12): m.lathe(f.p(u * s, DK + .5, 0), [(.14, 0), (.14, .035), (.1, .045)], 10, 'Brass', f.n, smooth=False); m.disc(f.p(u * s, DK + .5, .03), .1, 10, 'Window', f.n)
        m.fbox(f, .42 * s - .17, .42 * s + .17, DK + .06, DK + .74, 0, .03, 'Wood'); m.fbox(f, .42 * s - .1, .42 * s + .1, DK + .44, DK + .64, .03, .04, 'Window'); m.fbox(f, .42 * s + .1, .42 * s + .13, DK + .36, DK + .4, .03, .06, 'Brass')
        m.lifering(f.p(-.26 * s, DK + .46, .05), (s, 0, 0), .15)
    z = DK + .92; W0 = rounded(-.5, .5, -1.02, .2, (.26, .26, .06, .06), 2); W1 = rounded(-.56, .56, -1.12, .22, (.28, .28, .06, .06), 2)
    m.loft(W0, [(0, z), (0, z + .34), (.03, z + .35), (.03, z + .4)], 'Wood'); n = len(W0); m.raked(W0, z + .4, W1, z + .82, [2 if (V(W0[i]) - V(W0[(i + 1) % n])).length > .5 else 1 for i in range(n)], 1, 'Wood', 'Wood', (), .05, .022)
    with m.soft(30): m.loft(W1, [(0, z + .82), (.1, z + .84), (.1, z + .89), (-.06, z + .96), (-.3, z + 1.0)], 'White', 'White')
    for s in (-1, 1): m.lathe((s * .62, -.5, z + .52), [(.0, -.06), (.06, -.06), (.075, .06), (.0, .08)], 7, 'Red' if s < 0 else 'Green', (0, -1, 0), smooth=False); m.bar((s * .54, -.5, z + .52), (s * .62, -.5, z + .52), .04, .06, 'Iron')
    m.lathe((-.2, -.95, z + .98), [(.05, 0), (.05, .06), (.11, .1), (.11, .24), (.08, .27)], 8, 'Zinc', smooth=False); m.disc((-.2, -1.065, z + 1.15), .085, 8, 'Light', (0, -1, 0))
    # funnel with its band, whistle, ventilators, companion hatch
    with m.soft(40): m.lathe((0, .55, z), [(.27, 0), (.25, .5)], 14, 'Ochre'); m.lathe((0, .55, z + .5), [(.255, 0), (.25, .2)], 14, 'White'); m.lathe((0, .55, z + .7), [(.25, 0), (.245, .16), (.3, .2), (.3, .26), (.2, .26), (.2, .1), (0, .1)], 14, 'Black', smooth=False)
    m.tube([(0, .27, z + .1), (0, .24, z + .8), (0, .3, z + .92)], .025, 'Brass', 5)
    for s in (-1, 1): m.tube(fillet([(s * .5, .62, z), (s * .5, .62, z + .42), (s * .5, .44, z + .52)], .12, 3), .07, 'White', 7); m.lathe((s * .5, .47, z + .5), [(.07, 0), (.14, .1), (.1, .1), (0, .04)], 9, 'Red', (0, -.9, .45), smooth=False)
    # mast behind the wheelhouse: ladder rungs, stays, lamps, turning radar
    b = V((0, .22, z + .9)); m.tube([b, b + V((0, .06, 1.5))], .045, 'White', 6); m.bar(b + V((-.42, .04, .95)), b + V((.42, .04, .95)), .04, .04, 'White')
    for s in (-1, 1): m.tube([b + V((0, .06, 1.35)), (s * .7, .9, DK + .95)], .01, 'Iron', 3, False); m.lathe(b + V((s * .36, .04, .97)), [(.035, 0), (.045, .09), (0, .12)], 6, 'Light', smooth=False)
    m.lathe(b + V((0, .06, 1.5)), [(.05, 0), (.05, .04), (.085, .06), (.085, .2), (.05, .23), (0, .27)], 8, 'Signal', smooth=False); m.tube([b + V((0, .1, .35)), b + V((0, -.16, .4)), b + V((0, -.16, .5))], .025, 'White', 4)
    o = b + V((0, -.16, .54))
    with m.part('radar', o): m.lathe(o, [(.05, -.04), (.05, .03), (0, .04)], 7, 'Iron'); m.cube(o + V((0, 0, .07)), (.62, .07, .075), 'White', ch=.015); m.cube(o + V((0, -.036, .07)), (.58, .01, .04), 'Red', skip='k')
    for i in range(9): m.key('radar', 'Radar', i * 6, rot=(0, 0, 45 * i), ease='LINEAR')
    # foredeck: windlass, bitts, anchor; aft: towing bow, winch with rope, hook, coils
    dz = DK + sh(.16); m.lathe((-.24, -1.95, dz + .14), [(.1, 0), (.1, .06), (.055, .09), (.055, .39), (.1, .42), (.1, .48), (0, .48)], 8, 'Iron', (1, 0, 0), smooth=False); m.cube((0, -1.95, dz + .07), (.3, .24, .16), 'Green')
    for y, w in ((-1.55, .3), (2.35, .5)):
        for s in (-1, 1): zz = DK + sh((y + 3) / 5.9); m.lathe((s * w, y, zz), [(.07, 0), (.055, .06), (.055, .24), (.08, .27), (.08, .31), (0, .33)], 7, 'Iron', smooth=False)
        m.bar((-w, y, DK + sh((y + 3) / 5.9) + .16), (w, y, DK + sh((y + 3) / 5.9) + .16), .06, .06, 'Iron')
    q = fillet([(-1.05, 1.55, DK + .1), (-.9, 1.55, DK + .85), (.9, 1.55, DK + .85), (1.05, 1.55, DK + .1)], .3, 3); m.tube(q, .045, 'White', 6)
    m.lathe((-.3, 1.2, DK + .24), [(.24, 0), (.24, .05), (.14, .05), (.14, .55), (.24, .55), (.24, .6), (0, .6)], 10, 'Green', (1, 0, 0), smooth=False); m.lathe((-.24, 1.2, DK + .24), [(.19, 0), (.19, .48)], 10, 'Rope', (1, 0, 0), smooth=False)
    m.lathe((.62, 2.1, DK + .1), [(.24, 0), (.24, .06), (.2, .06), (.2, .12), (.1, .12), (.1, .02)], 11, 'Rope', smooth=False); m.cube((-.55, 2.0, DK + .2), (.4, .4, .2), 'Wood', ch=.03)
    m.tube([(0, 2.8, DK + .4), (0, 3.0, DK + 1.3)], .018, 'White', 4)
    m.views = [(38, 16, None, 0, 'dusk'), (220, 24, None, 0, 'day'), (0, 5, ((0, 0, 1.4), 4.6), 0, 'day')]; m.export(reach=.5, power=.65, ground=None)


def jetty():
    """The landing for the mail boat. It grows out of the quay at y = 0 toward the sea at -y; the deck is level with the street."""
    m = Prop('jetty'); m.floor = -3.2; R = m.rnd; L = 13.0; y = .5; i = 0
    while y > -L + .1:  # every plank is its own: width, wear, a hair out of line
        w = .36 + R.random() * .12
        with m.toned(.62 + .38 * R.random()): m.cube((R.uniform(-.03, .03), y - w / 2, -.06 + R.uniform(-.008, .008)), (4.5 + R.uniform(-.08, .05), w - .03, .12), 'Wood', (0, 0, R.uniform(-.006, .006)), skip='bfk' if False else 'b')
        y -= w
    for x in (-1.75, 0, 1.75): m.bar((x, .4, -.24), (x, -L + .1, -.24), .2, .24, 'Bark')
    for k, y in enumerate((-1.3, -4.3, -7.3, -10.3, -12.8)):  # bents: raked piles, caps, crossed braces, iron bands, weed at the waterline
        m.bar((-2.5, y, -.44), (2.5, y, -.44), .26, .2, 'Bark')
        for s in (-1, 1):
            tall = k in (1, 3, 4); a, b = V((s * 2.12, y - .02, .78 if tall else -.34)), V((s * 2.5, y - .02, -5)); m.tube([a, a.lerp(b, .52), b], .15, 'Wood', 8, True, True)
            for t in ((.02, .06) if tall else ()): c = a.lerp(b, t); m.lathe(c, [(.165, -.03), (.165, .03)], 8, 'Iron', smooth=False)
            c = a.lerp(b, (a.z + 3.05) / (a.z + 5)); d = (b - a).normalized()
            with m.toned(.7): m.lathe(c, [(.17, -.4), (.175, 0), (.155, .22)], 8, 'Weed', -d)
            if tall:
                m.lathe(a, [(.16, 0), (.16, .03), (0, .1)], 8, 'Copper', smooth=False); r0 = a.lerp(b, .09)
                for q in range(4): m.lathe(r0 - Z * q * .045, [(.15, 0), (.185, .022), (.15, .045)], 9, 'Rope', smooth=False)
        for s in (-1, 1): m.bar((s * 2.15, y + .14 * s, -.6), (s * -2.35, y + .14 * s, -2.7), .1, .16, 'Bark', (0, 0, 1), False)
    for s in (-1, 1):  # rope rail between the tall piles
        P = [V((s * 2.16, y, .56)) for y in (-.3, -4.32, -10.32, -12.82)]; m.lathe((s * 2.16, -.3, -.1), [(.09, 0), (.09, .72), (0, .8)], 7, 'Wood', smooth=False)
        for a, b in zip(P, P[1:]): n = 6; q = [a.lerp(b, i / n) - Z * (1 - (2 * i / n - 1) ** 2) * (.05 + .02 * (b - a).length) for i in range(n + 1)]; m.tube(q, .028, 'Rope', 5) if s > 0 or a.y > -4 else None
    # ladder and fenders on the side where the boat lies
    for y0 in (-6.1, -9.2):
        for dy in (-.2, .2): m.tube([(-2.0, y0 + dy, -.06), (-2.0, y0 + dy, .5), (-2.34, y0 + dy, .5), (-2.36, y0 + dy, -3.7)], .03, 'Iron', 5); m.tube([(-2.35, y0 + dy, -.12), (-2.05, y0 + dy, -.12)], .03, 'Iron', 4, False)
        for i in range(9): m.tube([(-2.35, y0 - .2, .2 - i * .42), (-2.35, y0 + .2, .2 - i * .42)], .022, 'Iron', 4, False)
    for y0 in (-2.9, -5.3, -8.3, -11.3): m.lathe((-2.42, y0, -.95), [(0, 0), (.12, .04), (.15, .15), (.15, .65), (.12, .76), (0, .8)], 8, 'White'); m.tube([(-2.42, y0, -.15), (-2.24, y0, .02)], .018, 'Rope', 3, False)
    # lamp posts, bollards, mail crates, barrel, trolley, rope coil, life ring board, notice
    for s, y0 in ((1, -3.0), (1, -9.0)):
        p = V((s * 1.98, y0, 0)); m.lathe(p, [(.13, 0), (.13, .1), (.07, .18), (.05, 1.9)], 7, 'Iron'); m.bar(p + Z * 1.86, p + V((-s * .42, 0, 1.94)), .045, .045, 'Iron'); m.bar(p + Z * 1.5, p + V((-s * .34, 0, 1.9)), .03, .03, 'Iron'); m.lantern(p + V((-s * .42, 0, 1.42)), .46, 'Iron', 'Light', 6)
    for y0 in (-4.9, -8.0, -11.9): bollard_at(m, V((-1.85, y0, 0)), .85)
    for x, y0, z, s, r, t in ((1.35, -5.3, 0, .62, .1, 'Wood'), (1.42, -5.25, .62, .5, -.15, 'Wood'), (.72, -5.5, 0, .5, .35, 'Wood'), (1.4, -6.15, 0, .55, -.2, 'Oxide')):
        c = V((x, y0, z + s * .4)); m.cube(c, (s, s, s * .8), t, (0, 0, r), skip='b')
        E = Euler((0, 0, r)).to_matrix()
        for a in (-1, 1):
            for b in (-1, 1): m.cube(c + E @ V((a * s * .5, b * s * .5, 0)), (.06, .06, s * .82), 'Trim' if t == 'Wood' else 'Iron', (0, 0, r), skip='b')
            m.cube(c + E @ V((0, a * s * .5, 0)), (s, .04, .06), 'Trim', (0, 0, r)); m.cube(c + E @ V((a * s * .5, 0, 0)), (.04, s, .06), 'Trim', (0, 0, r))
    for x, y0 in ((1.55, -7.0), (1.2, -7.45)): m.lathe((x, y0, 0), [(.19, 0), (.24, .14), (.255, .3), (.24, .46), (.19, .6), (.17, .57), (0, .57)], 10, 'Wood'); [m.lathe((x, y0, z), [(.243, 0), (.25, .05)], 10, 'Iron', smooth=False) for z in (.12, .42)]
    m.lathe((-1.0, -10.8, 0), [(.34, 0), (.34, .07), (.28, .07), (.28, .14), (.17, .14), (.17, .02)], 12, 'Rope', smooth=False)
    m.bar((1.9, -11.6, 0), (1.9, -11.6, 1.25), .09, .09, 'Wood'); m.cube((1.86, -11.6, 1.0), (.05, .62, .62), 'White'); m.lifering((1.79, -11.6, 1.0), (-1, 0, 0), .22)
    m.views = [(-40, 16, ((0, -6, -.8), 13), 0, 'dusk'), (30, 24, ((0, -6, -.8), 13), 0, 'day'), (-65, 14, ((-1, -8, 0), 6), 0, 'day')]; m.export(reach=.8, power=.7, ground=None)


def bollard_at(m, p, s):
    with m.soft(40): m.lathe(p, [(.24 * s, 0), (.24 * s, .05 * s), (.15 * s, .12 * s), (.12 * s, .3 * s), (.13 * s, .42 * s), (.24 * s, .5 * s), (.25 * s, .58 * s), (.17 * s, .66 * s), (0, .69 * s)], 10, 'Iron')


def bollard():
    m = Prop('bollard'); m.loft(rect(-.3, .3, -.3, .3), [(.0, 0), (0, .06), (-.03, .08)], 'Plinth', 'Plinth'); bollard_at(m, V((0, 0, .06)), 1.25)
    for q in range(3): m.lathe((0, 0, .24 + q * .06), [(.17, 0), (.215, .03), (.17, .06)], 10, 'Rope', smooth=False)
    m.views = [(30, 24, None, 0, 'day')]; m.export(reach=.3, power=.7)


def quay(lite=False):
    """One bay of harbor wall, 5.2 long, seen from the water (-y). Street level is z = 0, the water lies at -3.2."""
    m = Prop('quay-wall' + ('-lite' if lite else '')); m.floor = -3.2; R = m.rnd; W = 5.2; z = -.02; h = [.42, .5, .5, .55, .6, .62, .8]; f = Frame((-W / 2, 0, 0), (1, 0, 0))
    m.face([f.p(0, -4, -.05), f.p(W, -4, -.05), f.p(W, 0, -.05), f.p(0, 0, -.05)], 'Plinth')
    for k, hh in enumerate(h):
        z0 = z - hh; u = 0 if k % 2 == 0 else -.55
        while u < W - .01:  # rough blocks in courses, darker and greener toward the water
            w = R.uniform(1.1, 1.5); a, b = max(0, u) - .02, min(W, u + w) + .02; u += w
            if W - u < .5: b = W + .02; u = W
            d = R.uniform(.0, .035); wet = z0 < -2.6; g = lambda p, q, e=0: f.p(p, q, e); c = .05
            with m.toned(R.uniform(.72, 1.0) * (.8 if wet else 1)):
                mat = 'Weed' if wet else 'Stone'; lo, hi = z0 - .02, z + .0
                m.face([g(a + c, lo + c, d), g(b - c, lo + c, d), g(b - c, hi - c, d), g(a + c, hi - c, d)], mat)
                if not lite: m.face([g(a + c, hi - c, d), g(b - c, hi - c, d), g(b - c, hi, -.05), g(a + c, hi, -.05)], mat)  # the lit upper edge; the joints are the dark sheet behind
        z = z0
    # timber fenders on iron brackets, a mooring ring, a drain
    for u in (.75, W - .75):
        m.fbox(f, u - .13, u + .13, -3.7, -.35, .0, .3, 'Bark', 'b'); m.fbox(f, u - .05, u + .05, -3.6, -.45, .3, .36, 'Rubber', 'tb')
        for q in () if lite else (-.7, -2.4): m.fbox(f, u - .19, u + .19, q - .05, q + .05, .02, .33, 'Iron', '')
    if lite: m.export(reach=.5, power=.6, ground=None); return
    c = f.p(W / 2, -1.3, .06); m.tube([c + V((.17 * math.sin(TAU * i / 9), -.02, .17 * math.cos(TAU * i / 9) - .15)) for i in range(9)], .026, 'Rust', 4, False, closed=True); m.lathe(f.p(W / 2, -1.27, .0), [(.09, 0), (.09, .05), (0, .08)], 6, 'Rust', f.n, smooth=False)
    m.views = [(28, 18, None, 0, 'dusk'), (-30, 8, None, 0, 'day')]; m.export(reach=.5, power=.6, ground=None)


def coping(lite=False):
    """The low wall along the edge: moulded cap stones between small piers. 5.2 long, stands on z = 0, water side at -y."""
    m = Prop('quay-coping' + ('-lite' if lite else '')); R = m.rnd; W = 5.2
    m.box(-W / 2, W / 2, -.24, .24, 0, .36, 'Stone', 'blr')
    n = 1 if lite else 4
    for i in range(n):
        a, b = -W / 2 + i * W / n + (0 if lite else .012), -W / 2 + (i + 1) * W / n - (0 if lite else .012)
        with m.toned(R.uniform(.84, 1)): m.loft(rect(a, b, -.24, .24), [(.05, .36), (.1, .48), (.02, .55)] if lite else [(.05, .36), (.1, .4), (.1, .48), (.02, .55)], 'Trim', 'Trim', skip=(1, 3))
        if not lite: m.face([(b, -.3, .37), (b, .3, .37), (b, .26, .54), (b, -.26, .54)], 'Trim'); m.face([(a, .3, .37), (a, -.3, .37), (a, -.26, .54), (a, .26, .54)], 'Trim')
    for x in (-W / 2,):
        m.loft(rect(x - .34, x + .34, -.36, .36), [(.02, 0), (0, .62), (.08, .68), (.08, .76), (-.3, .92)] if lite else [(.04, 0), (.04, .1), (0, .14), (0, .62), (.08, .68), (.08, .76), (-.1, .86), (-.3, .92)], 'Stone', 'Trim'); m.ball((x, 0, 1.0), .13, 'Trim', 5 if lite else 8, 3 if lite else 5)
    m.views = [(28, 22, None, 0, 'day')]; m.export(reach=.4, power=.7)


def buoy():
    m = Prop('buoy'); m.floor = 0; o = (0, 0, -.2)
    with m.part('float', o):
        with m.soft(40): m.lathe((0, 0, 0), [(.0, -.75), (.5, -.62), (.86, -.3), (.9, .1), (.86, .3), (.6, .4), (0, .44)], 14, 'Red')
        m.lathe((0, 0, .02), [(.92, 0), (.98, .04), (.98, .14), (.92, .18)], 14, 'Rubber', smooth=False)
        for i in range(4):
            a = TAU * (i + .5) / 4; d = V((math.cos(a), math.sin(a), 0)); e = V((math.cos(a + TAU / 4), math.sin(a + TAU / 4), 0)); r = lambda z: .56 - .34 * (z - .4) / 1.6
            m.bar(d * r(.4) + Z * .4, d * r(2) + Z * 2, .07, .07, 'White', caps=False)
            for z in (.95, 1.5, 2.0): m.bar(d * r(z) + Z * z, e * r(z) + Z * z, .05, .05, 'White', caps=False)
            m.bar(d * r(.95) + Z * .95, e * r(1.5) + Z * 1.5, .035, .035, 'Red', caps=False); m.bar(e * r(.42) + Z * .42, d * r(.95) + Z * .95, .035, .035, 'Red', caps=False)
            m.tube([d * .7 + Z * .36, d * .74 + Z * .52, d * .62 + Z * .52, d * .6 + Z * .4], .022, 'Iron', 4)
        m.lathe((0, 0, .95), [(.2, 0), (.24, .1), (.24, .3), (.16, .42), (0, .46)], 10, 'Brass', smooth=False)  # the bell
        m.loft(ngon(8, .3), [(0, 1.98), (.03, 2.0), (.03, 2.06)], 'White', 'White'); m.lantern((0, 0, 2.06), .55, 'Iron', 'Lamp', 6); m.cube((.0, -.3, 1.72), (.4, .03, .36), 'White'); m.cube((.0, -.32, 1.72), (.1, .02, .24), 'Black', skip='k')
    for i in range(17): t = i / 16; m.key('float', 'Bob', i * 6, rot=(7 * math.sin(TAU * t), 5 * (math.sin(TAU * t + 1.4) - math.sin(1.4)), 4 * math.sin(TAU * t)), loc=(0, 0, .09 * (math.sin(TAU * 2 * t + .6) - math.sin(.6))))
    m.views = [(30, 12, None, 0, 'dusk'), (30, 12, None, 24, 'day', 'Bob')]; m.export(reach=.5, power=.6, ground=None)


def gull():
    """Flies toward -y. Two joints in each wing."""
    m = Prop('gull'); m.floor = -2; S = [(-.42, .012, 0), (-.36, .05, .01), (-.26, .075, .02), (-.05, .1, .015), (.18, .075, .0), (.34, .03, .01)]
    with m.soft(60):
        P = [[V((r * math.cos(TAU * i / 7), y, z + r * .9 * math.sin(TAU * i / 7))) for i in range(7)] for y, r, z in S]
        for a, b in zip(P, P[1:]):
            for i in range(7): j = (i + 1) % 7; m.face([a[j], a[i], b[i], b[j]][::-1] if False else [a[i], a[j], b[j], b[i]], 'White')
    m.lathe((0, -.42, .0), [(.02, 0), (.014, .07), (0, .1)], 4, 'Ochre', (0, -1, -.15), smooth=False)
    m.face([(-.03, .3, .015), (.03, .3, .015), (.1, .5, .02), (-.1, .5, .02)], 'White'); m.face([(-.03, .3, .012), (-.1, .5, .016), (.1, .5, .016), (.03, .3, .012)], 'White')
    for s in (-1, 1):
        o, k = V((s * .06, -.05, .04)), V((s * .5, -.09, .05)); a, b = f'wing{s}', f'tip{s}'
        def sheet(pts, mat, top='Zinc'): q = [V(p) for p in pts]; q = q if s > 0 else q[::-1]; m.face([p + Z * .012 for p in q], top); m.face([p for p in q[::-1]], mat)
        with m.part(a, o): sheet([(s * .05, -.18, .04), (s * .5, -.2, .05), (s * .5, .06, .05), (s * .05, .14, .04)], 'White')
        with m.part(b, k, a): sheet([(s * .5, -.2, .05), (s * .78, -.12, .05), (s * .78, .05, .05), (s * .5, .06, .05)], 'White'); sheet([(s * .78, -.12, .05), (s * 1.0, .03, .05), (s * .78, .05, .05)], 'Black', 'Black')
        for i in range(13): t = i / 12; m.key(a, 'Flap', i * 2, rot=(0, -s * (8 + 30 * math.cos(TAU * t)), 0)); m.key(b, 'Flap', i * 2, rot=(0, -s * (-12 + 26 * math.cos(TAU * t - 1.0)), 0))
    m.views = [(40, 24, None, 4, 'day', 'Flap')]; m.export(power=0)


def crane():
    """Level-luffing dockside crane on rails: portal legs, turning house, jib, and a box on the hook."""
    m = Prop('dock-crane'); G = 'Ochre'; zt = 3.4
    for s in (-1, 1):
        m.bar((-1.9, s * 1.35, .06), (1.9, s * 1.35, .06), .16, .1, 'Steel')
        for t in (-1, 1):
            m.cube((t * 1.3, s * 1.35, .32), (.8, .3, .26), 'Iron'); [m.lathe((t * 1.3 + u, s * 1.35 - .1, .26), [(0, 0), (.15, 0), (.15, .2), (0, .2)], 9, 'Dark', (0, 1, 0), smooth=False) for u in (-.22, .22)]
            m.bar((t * 1.3, s * 1.35, .42), (t * .72, s * .72, zt - .1), .24, .24, G); f = Frame((t * 1.3 - .13, s * 1.35 + (-.14 if s < 0 else .14), 0), (1, 0, 0) if s < 0 else (-1, 0, 0))
            m.bar((t * 1.3, s * 1.35, .5), (t * .1, s * 1.05, 1.95), .08, .1, G)
        m.bar((-1.0, s * 1.06, 1.95), (1.0, s * 1.06, 1.95), .16, .2, G); m.bar((s * 1.0, -1.06, 1.95), (s * 1.0, 1.06, 1.95), .16, .2, G)
    m.loft(ngon(10, .98), [(0, zt - .12), (.08, zt - .06), (.08, zt + .06), (0, zt + .1)], 'Iron', 'Iron'); m.railing([(p[0], p[1], zt + .1) for p in ngon(8, 1.02)], .42, 'Iron', 1.2, .022, closed=True); m.ladder((1.18, -.55, .12), (1, 0, 0), zt, 'Iron', 1.4, .34, .2)
    o = V((0, 0, zt + .1)); jl, je = V((0, -.62, zt + .9)), V((0, -6.6, zt + 6.3)); tip = je
    with m.part('top', o):
        m.lathe(o, [(.7, 0), (.7, .18), (0, .18)], 14, 'Steel', smooth=False); z = zt + .28
        m.box(-.72, .72, -.7, 1.35, z, z + 1.3, G, 'b'); m.loft(rect(-.72, .72, -.7, 1.35), [(0, z + 1.3), (.07, z + 1.3), (.07, z + 1.36), (-.2, z + 1.6)], 'Iron', 'Iron'); m.box(-.8, .8, 1.35, 1.95, z - .05, z + .95, 'Concrete', '')
        for s in (-1, 1):
            f = Frame((s * .72, 0, 0), (0, s, 0)); m.fbox(f, -.1 - .25, -.1 + .25, z + .1, z + 1.0, 0, .02, 'Iron') if s > 0 else [m.fbox(f, u, u + .3, z + .5 + 0 * i, z + .9, 0, .02, 'Window') for i, u in enumerate((-.9, -.5, -.1))]
            for i in range(4): m.fbox(f, *sorted((s * .75, s * 1.15)), z + .35 + i * .12, z + .41 + i * .12, 0, .03, 'Iron')
        c = rect(-.72 - .62, -.72, -1.05, -.05); m.loft(c, [(0, z + .15), (0, z + .5)], G); m.raked(c, z + .5, offset(c, .05), z + 1.12, [2, 1, 1, 2], 1, 'Iron', G, (1,), .06, .03); m.loft(offset(c, .05), [(0, z + 1.12), (.06, z + 1.14), (.06, z + 1.2), (-.2, z + 1.26)], 'White', 'White'); m.face([(x, y, z + .15) for x, y in c[::-1]], 'Iron')
        # A-frame, jib of four chords, ropes
        A = V((0, .5, z + 3.1))
        for s in (-1, 1): m.bar((s * .55, -.4, z + 1.3), A + V((s * .12, 0, 0)), .12, .12, G); m.bar((s * .55, 1.1, z + 1.3), A + V((s * .12, 0, 0)), .1, .1, G)
        m.lathe(A - V((.2, 0, 0)), [(0, 0), (.2, 0), (.2, .4), (0, .4)], 10, 'Iron', (1, 0, 0), smooth=False)
        n = 9; P = []
        for i in range(n + 1): t = i / n; c = jl.lerp(je, t); w = .34 * (1 - t) + .1; k = .1 + .5 * math.sin(math.pi * min(1, t * 1.15 + .06)) ** .8 * .55; d = (je - jl).normalized(); up = V((1, 0, 0)).cross(d) * -1; P.append([c + V((-w, 0, 0)) - up * k * .5, c + V((w, 0, 0)) - up * k * .5, c + V((w, 0, 0)) + up * k * .5, c + V((-w, 0, 0)) + up * k * .5])
        for i in range(n):
            for q in range(4): m.bar(P[i][q], P[i + 1][q], .065, .065, G, caps=False); a, b = (q, (q + 1) % 4) if i % 2 else ((q + 1) % 4, q); m.bar(P[i][a], P[i + 1][b], .035, .035, G, caps=False)
        m.lathe(je - V((.14, 0, 0)), [(0, 0), (.24, 0), (.2, .05), (.2, .23), (.24, .28), (0, .28)], 11, 'Iron', (1, 0, 0), smooth=False); m.lathe(je + V((0, .1, .2)), [(.05, 0), (.05, .1), (0, .14)], 6, 'Lamp', smooth=False)
        for s in (-1, 1): m.tube([A + V((s * .1, 0, .1)), jl.lerp(je, .82) + V((s * .1, 0, .2))], .018, 'Iron', 3, False); m.tube([A + V((s * .05, -.1, .18)), je + V((s * .05, .05, .22))], .014, 'Iron', 3, False)
        m.lathe((-.2, -.75, z + .95), [(.05, 0), (.13, .02), (.15, .12), (0, .12)], 8, 'Iron', (0, -.9, -.4), smooth=False); m.disc(V((-.2, -.75, z + .95)) + V((0, -.9, -.4)).normalized() * .125, .12, 8, 'Light', (0, -.9, -.4))
    # rope, hook block and a crate: drawn at the lowest point; the rope is long enough to vanish inside the jib head
    hz = 1.0; h = V((0, je.y - .22, hz))
    with m.part('hook', V((0, je.y - .22, je.z)), 'top'):
        for s in (-1, 1): m.bar((s * .06, h.y, hz + .9), (s * .06, h.y, je.z - .1), .02, .02, 'Iron', caps=False)
        m.cube((0, h.y, hz + .8), (.24, .16, .3), 'Red', ch=.04); m.tube([(0, h.y, hz + .66), (0, h.y, hz + .5), (.08, h.y, hz + .42), (0, h.y, hz + .36)], .03, 'Iron', 5)
        for a in (-1, 1):
            for b in (-1, 1): m.tube([(0, h.y, hz + .42), (a * .5, h.y + b * .42, hz - .1)], .013, 'Iron', 3, False)
        m.cube((0, h.y, hz - .5), (1.05, .9, .8), 'Wood')
        for a in (-1, 1): [m.cube((a * .4, h.y + b * .45, hz - .5), (.1, .05, .82), 'Trim') for b in (-1, 1)]; m.cube((0, h.y + a * .45, hz - .5), (1.08, .04, .09), 'Trim'); m.cube((a * .5, h.y, hz - .93), (.1, .92, .08), 'Bark')
    # one round: lift, swing over the quay, lower, lift again, swing back, lower
    for f, a in ((0, -84), (40, -84), (118, 10), (160, 10), (185, 10), (262, -84), (300, -84)): m.key('top', 'Work', f, rot=(0, 0, a))
    for f, u in ((0, 0), (12, 0), (56, 6.2), (112, 6.2), (146, 4.2), (164, 4.2), (190, 6.2), (250, 6.2), (300, 0)): m.key('hook', 'Work', f, loc=(0, 0, u))
    m.views = [(40, 12, ((0, -2, 4.6), 13), 0, 'dusk'), (120, 10, ((0, -2, 4.6), 13), 118, 'day', 'Work'), (-30, 20, ((0, -.5, 3.6), 7), 0, 'day')]; m.export(reach=.7, power=.6)


ALL = {'tug': tug, 'jetty': jetty, 'bollard': bollard, 'quay-wall': quay, 'quay-coping': coping, 'quay-wall-lite': lambda: quay(True), 'quay-coping-lite': lambda: coping(True), 'buoy': buoy, 'gull': gull, 'dock-crane': crane}
for k in [a for a in sys.argv[sys.argv.index('--') + 1:] if a in ALL] or ALL: ALL[k]()
