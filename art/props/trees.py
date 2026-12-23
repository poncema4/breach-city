"""Street trees: a lime, an upright maple and a poplar. The crown is hundreds of separate leaves on real branches, shaded as one soft mass.
Clip 'Sway': every branch rocks on its own; it starts anywhere in the loop for each tree. Names ending in -lite are for slow phones.
blender -b --factory-startup -P art/props/trees.py -- [name ...] [--look]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_props import *
import mathutils.noise as noise

# branch groups: middle, radius (across, up), where the branch leaves the trunk
KINDS = {
    'tree-1': dict(h=1.55, r=.085, lean=.03, groups=[((0, 0, 2.2), .72, .62, 1.3), ((.56, .1, 1.74), .5, .42, .98), ((-.52, -.2, 1.8), .52, .44, 1.02), ((-.1, .56, 1.7), .48, .4, .94), ((.12, -.55, 1.72), .47, .4, .92)], leaf=(.2, .125), n=370),
    'tree-2': dict(h=2.1, r=.075, lean=.05, groups=[((.02, .02, 2.55), .47, .52, 1.8), ((-.36, .18, 1.72), .42, .42, 1.0), ((.37, -.14, 2.0), .44, .44, 1.2), ((.05, .36, 2.12), .42, .44, 1.3), ((-.22, -.32, 2.08), .42, .44, 1.25), ((.12, -.05, 1.58), .42, .34, .9)], leaf=(.17, .14), n=370),
    'tree-3': dict(h=2.7, r=.07, lean=.0, groups=[((0, 0, .98), .4, .42, .5), ((.03, .02, 1.5), .44, .5, 1.0), ((-.03, .0, 2.02), .37, .5, 1.5), ((.01, -.01, 2.52), .26, .46, 2.0), ((0, 0, 2.92), .14, .32, 2.4)], leaf=(.2, .085), n=360),
}


def tree(name, lite):
    k = KINDS[name]; m = Prop(name + ('-lite' if lite else '')); R = random.Random(name); trunk = [V((k['lean'] * math.sin(z * 2.2), k['lean'] * math.sin(z * 1.6 + 1), z)) for z in [0, .12, .5, .9, 1.25, 1.6, 2.0, 2.4] if z <= k['h']]
    # trunk with a root flare and bark ribs, then the branches
    seg = 5 if lite else 8; ring = lambda p, r, i: [(p.x + r * (1 + (.12 if j % 2 else -.05) * (not lite)) * math.cos(TAU * j / seg + i * .12), p.y + r * (1 + (.12 if j % 2 else -.05) * (not lite)) * math.sin(TAU * j / seg + i * .12)) for j in range(seg)]
    rad = [k['r'] * f for f in (1.9, 1.15, .95, .85, .72, .6, .45, .3)]
    with m.soft(70): m.rings([(ring(p, r, i), p.z) for i, (p, r) in enumerate(zip(trunk, rad))], 'Bark', 'Bark')
    if not lite: m.loft(rect(-.34, .34, -.34, .34), [(.0, 0), (.0, .035), (-.045, .035), (-.045, .02)], 'Trim', 'Bark'); m.railing([(-.22, -.22, .02), (.22, -.22, .02), (.22, .22, .02), (-.22, .22, .02)], .5, 'Iron', .44, .012, closed=True)
    area = [g[1] ** 2 for g in k['groups']]; low = min(g[0][2] - g[2] for g in k['groups']); high = max(g[0][2] + g[2] for g in k['groups']); hub = V((0, 0, (low * .6 + high * .4)))
    for gi, (c, rh, rv, z0) in enumerate(k['groups']):
        c = V(c); root = V((0, 0, z0)); part = f'branch{gi}'
        with m.part(part, root):
            tip = c - (c - root) * .25; mid = root.lerp(tip, .5) + Z * -.05
            if (tip - root).length > .2: m.tube([root, mid, tip], k['r'] * .42, 'Bark', 3 if lite else 5, True)
            # a dark lumpy heart, so no sky shines through the middle
            seg, rows = (5, 3) if lite else (8, 4); rr = lambda a, t: .86 * (1 + .16 * noise.noise(V((math.cos(a) * 2, math.sin(a) * 2, t * 3 + gi * 7))))
            P = [[c + V((math.cos(TAU * j / seg) * math.sin(t) * rh, math.sin(TAU * j / seg) * math.sin(t) * rh, -math.cos(t) * rv)) * rr(TAU * j / seg, t) for j in range(seg)] for t in (math.pi * i / rows for i in range(rows + 1))]
            nn = lambda p: ((p - c).normalized() * .6 + (p - hub).normalized() * .5).normalized()
            with m.toned(.5 if not lite else .62):
                for a, b in zip(P, P[1:]):
                    for j in range(seg): q = [a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]]; m.face(q, 'Leaf', [nn(p) for p in q])
            # leaves: folded along the middle, on the outside of the mass, hanging a little
            N = round((78 if lite else k['n']) * area[gi] / sum(area)); big = 2.05 if lite else 1.0
            for i in range(N):
                u = 1 - 2 * (i + .5) / N; a = i * 2.399963 + gi; d = V((math.sqrt(1 - u * u) * math.cos(a), math.sqrt(1 - u * u) * math.sin(a), u)); s = .84 + .13 * R.random() + .06 * noise.noise(d * 2.3 + V((gi, 0, 0)))
                p = c + V((d.x * rh, d.y * rh, d.z * rv)) * s
                if any(g != gi and ((p.x - q[0][0]) / q[1]) ** 2 + ((p.y - q[0][1]) / q[1]) ** 2 + ((p.z - q[0][2]) / q[2]) ** 2 < .45 for g, q in enumerate(k['groups'])): continue  # buried inside a neighbour
                out = nn(p); along = (V((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.9, .35))) + d * .35).normalized(); along = (along - out * along.dot(out) * .75).normalized(); side = along.cross(out).normalized(); up = side.cross(along)
                l, w = (x * big * R.uniform(.8, 1.2) for x in k['leaf']); bend = up * w * .28; q0, q1, q2, q3 = p - along * l * .5, p - side * w * .5 + bend, p + along * l * .5 - up * l * .12, p + side * w * .5 + bend
                light = max(0, min(1, (p.z - low) / (high - low))); m.tone = (.5 + .42 * light) * R.uniform(.82, 1.08) * (.9 + .1 * out.z); v = lambda p_: (nn(p_) * .85 + up * .35).normalized()
                m.face([q0, q3, q2], 'Leaf', [v(q0), v(q3), v(q2)]); m.face([q0, q2, q1], 'Leaf', [v(q0), v(q2), v(q1)]); m.tone = 1.0
        far = 1.0 if name != 'tree-3' else .8 + gi * .35
        for i in range(17):
            t = i / 16; m.key(part, 'Sway', i * 9, rot=tuple(far * f * (math.sin(TAU * t + o) - math.sin(o) + .35 * (math.sin(TAU * 3 * t + o * 2) - math.sin(o * 2))) for f, o in ((2.1, gi * 1.3), (1.8, gi * .9 + 2), (1.6, gi * 2.1 + 1))))
    m.tint = {'Leaf': {'tree-1': '#6f8f55', 'tree-2': '#a08a45', 'tree-3': '#4f7a5a'}[name]}
    m.views = [(38, 14, None, 0, 'dusk'), (150, 20, None, 0, 'day')]; m.export(reach=.45, power=.35, rays=12)


want = [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')] if '--' in sys.argv else []
for k in KINDS:
    for lite in (False, True):
        if not want or k + ('-lite' if lite else '') in want: tree(k, lite)
