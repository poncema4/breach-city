"""The cable cars up to the cloud: cabin, the grip that rides the cable, the wheel at each end, and two kinds of pylon.
Clips: gondola 'Sway' (hangs from its hanger and rocks), grip 'Run' (its wheels, by distance), sheave 'Turn'.
blender -b --factory-startup -P art/props/cable.py -- [name ...] [--look]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_props import *


def gondola():
    m = Prop('gondola'); m.floor = -4; W, L = .74, 1.14; top, bot = -1.62, -3.12
    P = lambda w, l, r: rounded(-w, w, -l, l, (r,) * 4, 4)
    with m.part('cabin', (0, 0, 0)):
        # hanger: a bent box arm with a damper, and the pin it swings on
        arm = fillet([(0, 0, -.06), (0, 0, -.5), (0, -.34, -.86), (0, -.34, -1.2), (0, 0, -1.5), (0, 0, top + .16)], .2, 3)
        with m.soft(40):
            for a, b in zip(arm, arm[1:]): m.bar(a, b, .13, .15, 'Zinc', V((0, 1, 0)), False)
        m.lathe((-.2, 0, 0), [(0, 0), (.12, 0), (.12, .4), (0, .4)], 10, 'Brass', (1, 0, 0), smooth=False)
        m.tube([(.09, -.06, -.42), (.09, -.3, -.98)], .035, 'Steel', 6); m.tube([(.09, -.2, -.72), (.09, -.31, -1.0)], .055, 'Red', 6, caps=True)
        for s in (-1, 1): m.bar((0, 0, -1.44), (s * .55, 0, top + .1), .1, .07, 'Zinc'); m.bar((0, 0, -1.44), (0, s * .8, top + .1), .07, .1, 'Zinc', V((1, 0, 0)))
        # hull: curved belly, waist line, window band, eaves and a domed roof
        with m.soft(38):
            m.loft(P(W, L, .34), [(-.34, bot), (-.16, bot + .05), (-.05, bot + .17), (0, bot + .36), (.012, bot + .62)], 'Paint'); m.face([(*q, bot) for q in offset(P(W, L, .34), -.34)][::-1], 'Dark')
            m.loft(P(W, L, .34), [(.02, bot + .62), (.035, bot + .635), (.035, bot + .69), (.0, bot + .7)], 'Brass')
            m.loft(P(W, L, .34), [(.0, top - .14), (0, top - .04), (.09, top - .03), (.1, top + .02), (.05, top + .06), (-.12, top + .13), (-.36, top + .17)], 'White'); m.face([(*q, top + .17) for q in offset(P(W, L, .34), -.36)], 'White')
        z0, z1 = bot + .7, top - .14; q = P(W, L, .34); n = len(q); m.loft(offset(q, -.05), [(0, z0), (0, z1)], 'Window')
        for i in range(n):  # posts; the round corners get slimmer ones
            a = V((*q[i], 0)); b = V((*q[(i + 1) % n], 0)); w = (b - a).length; out = V((a.x, a.y, 0)).normalized()
            m.bar(a - out * .02 + Z * z0, a - out * .02 + Z * z1, .05 if w < .3 else .075, .06, 'Paint', V((-out.y, out.x, 0)), False)
            if w > .3:
                f = Frame(a, b - a); k = 3 if w > 1.2 else 2
                for j in range(1, k): m.fbox(f, w * j / k - .022, w * j / k + .022, z0, z1, -.05, .012, 'Paint', 'tb')
                m.fbox(f, 0, w, z1 - .17, z1 - .14, -.05, .008, 'Paint'); m.fbox(f, .02, w - .02, z0, z0 + .035, -.05, .02, 'Paint', 'b')
        for s in (-1, 1):  # sliding door on each side, with rail, handle and step
            f = Frame((s * (W + .012), 0, 0), (0, s, 0)); m.fbox(f, -.36, .36, bot + .2, bot + .62, 0, .022, 'Paint'); m.fbox(f, -.3, .3, bot + .26, bot + .56, .022, .034, 'White')
            m.fbox(f, -.62, .62, top - .1, top - .06, 0, .05, 'Zinc', ''); m.fbox(f, -.38, -.34, bot + .2, z1, -.01, .03, 'Brass'); m.fbox(f, .34, .38, bot + .2, z1, -.01, .03, 'Brass'); m.fbox(f, .2, .24, bot + .78, bot + 1.0, .0, .05, 'Brass')
            m.fbox(f, -.34, .34, bot + .1, bot + .14, -.1, .13, 'Zinc', '')
            m.tube([f.p(-1.0, bot + .4, -.04), f.p(-1.0, bot + .4, .05), f.p(1.0, bot + .4, .05), f.p(1.0, bot + .4, -.04)], .028, 'Rubber', 5)
        # people inside, as shapes against the light
        for x, y, h, r in ((.0, -L + .02, .30, 0), (.26, -L + .02, .24, 0), (-.24, L - .02, .3, 2)):
            f = Frame((x, y, z0), (1 if r == 0 else -1, 0, 0)); d = -.022
            m.face([f.p(u, v, d) for u, v in ((-.12, 0), (.12, 0), (.12, h - .06), (.07, h), (-.07, h), (-.12, h - .06))], 'Seat'); m.face([f.p(.062 * math.cos(t), h + .06 + .07 * math.sin(t), d) for t in (TAU * i / 8 for i in range(8))], 'Seat')
        # number plate, end lamps, roof hatch and vents
        for s in (-1, 1):
            f = Frame((0, s * (L + .012), 0), (-s, 0, 0)); m.fbox(f, -.16, .16, bot + .34, bot + .54, 0, .025, 'White'); m.fbox(f, -.1, .1, bot + .39, bot + .49, .025, .032, 'Navy')
            for u in (-.3, .3): m.lathe(f.p(u, bot + .44, 0), [(.075, 0), (.075, .05), (.055, .055)], 8, 'Brass', f.n, smooth=False); m.disc(f.p(u, bot + .44, .056), .055, 8, 'Light', f.n)
            m.cube((s * .32, .62, top + .19), (.2, .3, .06), 'Zinc', skip='b')
        m.railing([(-.42, -.8, top + .1), (-.42, .8, top + .1)], .14, 'Zinc', .8, .014, mid=False); m.railing([(.42, -.8, top + .1), (.42, .8, top + .1)], .14, 'Zinc', .8, .014, mid=False)
    n = 6
    for k in range(17):
        t = k / 16; m.key('cabin', 'Sway', k * 7, rot=(1.75 * math.sin(TAU * t), .5 * math.sin(TAU * 2 * t + .7) - .5 * math.sin(.7), .8 * math.sin(TAU * t + 1.2) - .8 * math.sin(1.2)))
    m.tint = {'Paint': '#c4553c'}; m.views = [(38, 14, ((0, 0, -1.7), 4.4), 0, 'dusk'), (-60, 24, ((0, 0, -1.7), 4.4), 28, 'day', 'Sway')]
    m.export(reach=.6, power=.6, ground=None)


def grip():
    """Sits on the cable, which runs along y through the origin."""
    m = Prop('grip'); m.floor = -2
    for s in (-1, 1): f = Frame((s * .1, 0, 0), (0, s, 0)); m.slab(f, [(-.62, -.02), (-.5, -.13), (.5, -.13), (.62, -.02), (.62, .12), (.2, .2), (-.2, .2), (-.62, .12)], -.02, .02, 'Zinc'); m.rivets(f, [(-.3, .05), (.3, .05), (-.05, .12), (.05, -.06)], .025, 'Dark', .02, 5)
    m.cube((0, 0, -.12), (.24, .3, .16), 'Red', ch=.03); m.tube([(0, .05, .16), (0, .05, .42), (0, .22, .52)], .025, 'Steel', 5, caps=True)
    for i, y in enumerate((-.46, .46)):
        with m.part(f'wheel{i}', (0, y, .15)):
            m.lathe((-.075, y, .15), [(.05, 0), (.2, 0), (.2, .03), (.15, .055), (.15, .095), (.2, .12), (.2, .15), (.05, .15)], 14, 'Steel', (1, 0, 0), smooth=False)
            for s in (-1, 1):
                m.lathe((s * .075, y, .15), [(.06, 0), (.06, .05), (0, .06)], 7, 'Brass', (s, 0, 0), smooth=False)
                for k in range(4): a = TAU * k / 4; m.disc((s * .077, y + .12 * math.cos(a), .15 + .12 * math.sin(a)), .035, 5, 'Dark', (s, 0, 0))
        m.key(f'wheel{i}', 'Run', 0, rot=(0, 0, 0), ease='LINEAR'); m.key(f'wheel{i}', 'Run', 32, rot=(360, 0, 0), ease='LINEAR')
    m.views = [(50, 24, ((0, 0, .1), 1.5), 0, 'day')]; m.export(reach=.3, power=.6, ground=None)


def sheave():
    """The big wheel the cable goes around, standing upright in the pylon head and facing the front."""
    m = Prop('sheave'); m.floor = -2; r = 1.05
    with m.part('wheel', (0, 0, 0)):
        with m.soft(30): m.lathe((0, .11, 0), [(r * .86, 0), (r, 0), (r, .05), (r * .93, .1), (r * .93, .12), (r, .17), (r, .22), (r * .86, .22), (r * .86, 0)], 26, 'Ochre', (0, -1, 0), smooth=False)
        for i in range(8):
            a = TAU * i / 8; d = V((math.cos(a), 0, math.sin(a))); m.bar(d * .16, d * r * .9, .07, .1, 'Ochre', (0, 1, 0), False); m.bar(d * .5 - V((0, .06, 0)), d * r * .88 - V((0, .06, 0)), .15, .02, 'Ochre', (0, 1, 0), False)
        for s in (-1, 1): m.lathe((0, 0, 0), [(.26, .06), (.26, .12), (.15, .16), (.15, .24), (0, .26)], 10, 'Brass' if s < 0 else 'Iron', (0, s, 0), smooth=False)
        f = Frame((0, -.11, 0), (1, 0, 0)); m.rivets(f, [(r * .93 * math.cos(TAU * i / 16), r * .93 * math.sin(TAU * i / 16)) for i in range(16)], .03, 'Iron', 0, 4)
    m.key('wheel', 'Turn', 0, rot=(0, 0, 0), ease='LINEAR'); m.key('wheel', 'Turn', 48, rot=(0, 90, 0), ease='LINEAR')  # a quarter turn looks the same as none: the rim has 8 spokes
    m.views = [(30, 12, None, 0, 'day')]; m.export(reach=.4, power=.6, ground=None)


def head(m, z):
    """What carries the wheel and both cables: a cross girder with guide rollers, a walkway, a little roof and lamps."""
    P = 'Green'
    for y in (-.42, .42): m.lattice((-2.25, y, z + 1.12), (2.25, y, z + 1.12), .42, 6, P, chord=.12, web=.07, depth=.1, gussets=False); m.bar((-2.25, y, z + .3), (-2.25, y, z + 1.5), .14, .14, P); m.bar((2.25, y, z + .3), (2.25, y, z + 1.5), .14, .14, P)
    for y in (-.42, .42): m.bar((0, y, z + 1.14), (0, y, z - .1), .2, .08, P, (0, 1, 0)); m.lathe((0, y - .05, z), [(0, 0), (.19, 0), (.19, .1), (0, .1)], 9, 'Iron', (0, 1, 0), smooth=False)
    for x in (-.9, .9):
        for y in (-.3, .3): m.bar((x, y, z + 1.14), (x, y, z + .3), .07, .07, P); m.lathe((x - .07, y, z + .17), [(.05, 0), (.14, 0), (.1, .05), (.1, .09), (.14, .14), (.05, .14)], 9, 'Steel', (1, 0, 0), smooth=False)
    m.loft([(-2.6, -.75), (2.6, -.75), (2.6, .75), (-2.6, .75)], [(-.1, z + 1.54), (0, z + 1.54), (0, z + 1.62), (-.3, z + 1.78), (-.72, z + 2.2)], 'Copper', 'Copper')
    for x in (-1.9, 0, 1.9): m.ball((x, 0, z + 2.24), .08, 'Brass', 6, 4)
    for x in (-2.25, 2.25): m.lantern((x * 1.02, -.62, z + .52), .5, 'Iron', 'Light', 5, False); m.bar((x * 1.02, -.4, z + .52), (x * 1.02, -.7, z + .52), .05, .05, 'Iron')
    m.lathe((0, -.5, z + 1.36), [(.34, 0), (.34, .06), (.27, .09), (.26, .05), (0, .05)], 14, 'Brass', (0, -1, 0), smooth=False); f = Frame((0, -.555, z + 1.36), (1, 0, 0)); m.slab(f, [(.0, -.18), (.16, .05), (.05, .15), (-.05, .15), (-.16, .05)], 0, .03, 'White', False)


def pylon():
    """Four legs over the crossing at the foot of the line. Cars drive through; the cabin waits inside the arch."""
    m = Prop('pylon'); m.floor = 0; z = 7.5; P = 'Green'; at = lambda sx, sy, h: V((sx * (3.12 - .87 * (h / 9.0) ** .8), sy * (3.12 - 2.7 * (h / 9.0) ** 1.15), h))
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = at(sx, sy, 0); m.loft(rect(c.x - .42, c.x + .42, c.y - .42, c.y + .42), [(.04, 0), (.04, .16), (0, .22), (0, .72), (.06, .78), (.06, .9), (-.06, .96)], 'Stone', 'Trim')
            H = [.9, 2.6, 4.3, 6.0, 7.4, 8.6]
            for a, b in zip(H, H[1:]):  # built-up leg: four angles and lacing
                A, B = at(sx, sy, a), at(sx, sy, b); w = lambda h: .2 - .07 * h / 9
                for ex in (-1, 1):
                    for ey in (-1, 1): m.bar(A + V((ex * w(a), ey * w(a), 0)), B + V((ex * w(b), ey * w(b), 0)), .07, .07, P, (0, 1, 0), False)
                for e in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                    s = V((e[1], e[0], 0)); p, q = A + V((e[0] * w(a), e[1] * w(a), 0)), B + V((e[0] * w(b), e[1] * w(b), 0)); mid = p.lerp(q, .5); wm = w((a + b) / 2)
                    m.bar(p + s * w(a), mid - s * wm, .05, .03, P, V((*e, 0)), False); m.bar(mid - s * wm, q + s * w(b), .05, .03, P, V((*e, 0)), False)
                m.cube(B, (w(b) * 2.3, w(b) * 2.3, .07), P)
    for sx in (-1, 1):  # side frames: braces and an arch along the road
        for a, b in ((4.3, 6.0), (6.0, 7.4)):
            for s in (-1, 1): m.bar(at(sx, -s, a), at(sx, s, b), .09, .05, P, (1, 0, 0), False)
            m.bar(at(sx, -1, b), at(sx, 1, b), .12, .12, P, caps=False)
        q = [at(sx, 0, 0) for _ in ()]; arc = [V((at(sx, 1, 2.6 + 1.7 * math.sin(t)).x, math.cos(t) * abs(at(1, 1, 2.6).y), 2.6 + 1.6 * math.sin(t))) for t in (math.pi * i / 10 for i in range(11))]
        for u, v in zip(arc, arc[1:]): m.bar(u, v, .1, .12, P, (1, 0, 0), False)
    for sy in (-1, 1):
        arc = [V((math.cos(t) * at(1, 1, 4.3).x, sy * abs(at(1, 1, 4.3 + 1.6 * math.sin(t)).y), 4.3 + 1.6 * math.sin(t))) for t in (math.pi * i / 10 for i in range(11))]
        for u, v in zip(arc, arc[1:]): m.bar(u, v, .1, .12, P, (0, 1, 0), False)
        m.bar(at(-1, sy, 8.6), at(1, sy, 8.6), .14, .14, P, caps=False)
    for i in range(20): p = at(1, 1, 1.15 + i * .36); m.tube([p + V((.24, -.13, 0)), p + V((.24, .13, 0))], .02, 'Iron', 3, False)  # rungs up one leg
    p = at(-1, -1, 2.4); m.bar(p, p + V((0, -.62, 0)), .05, .05, 'Iron'); m.bar(p - Z * .35, p + V((0, -.5, 0)), .035, .035, 'Iron'); m.lantern(p + V((0, -.6, .02)), .46, 'Iron', 'Light', 5, False)
    head(m, z)
    m.views = [(30, 12, None, 0, 'dusk'), (62, 6, ((0, 0, 5), 13), 0, 'day')]; m.export(reach=1, power=.6)


def rim():
    """On the edge of the platform: two posts on brackets, tied back to the deck behind them (+y is toward the platform's middle)."""
    m = Prop('pylon-rim'); m.floor = -3; z = 6.8; P = 'Green'
    for s in (-1, 1):
        x = s * 2.25
        for y in (-.42, .42): m.bar((x, y, -1.6), (x, y, z + 1.5), .14, .14, P)
        n = 6
        for i in range(n): a, b = -.9 + i * (z + 2) / n, -.9 + (i + 1) * (z + 2) / n; k = .42 if i % 2 else -.42; m.bar((x, -k, a), (x, k, b), .08, .05, P, (1, 0, 0), False); m.bar((x, -.42, b), (x, .42, b), .08, .05, P, (1, 0, 0), False)
        m.lattice((x, .42, 5.6), (x, 3.6, .2), .24, 5, P, chord=.09, web=.05, depth=.12, gussets=False)
        m.bar((x, .42, -1.5), (x, 1.5, -.1), .16, .2, P); m.cube((x, 3.5, .1), (.5, .7, .2), 'Iron'); m.cube((x, 1.2, .04), (.4, 1.6, .1), 'Iron')
        m.lantern((x, -.72, 2.6), .46, 'Iron', 'Light', 5, False); m.bar((x, -.4, 2.6), (x, -.76, 2.6), .05, .05, 'Iron')
    m.box(-2.2, 2.2, -.5, .46, -.12, -.02, 'Steel', ''); m.railing([(-2.2, -.46, -.02), (2.2, -.46, -.02)], .8, P, .74, .03)
    m.bar((-2.25, 0, -.2), (2.25, 0, -.2), .2, .2, P)
    head(m, z); m.views = [(30, 12, None, 0, 'dusk'), (140, 8, None, 0, 'day')]; m.export(reach=1, power=.6, ground=None)


ALL = {'gondola': gondola, 'grip': grip, 'sheave': sheave, 'pylon': pylon, 'pylon-rim': rim}
for k in [a for a in sys.argv[sys.argv.index('--') + 1:] if a in ALL] or ALL: ALL[k]()
