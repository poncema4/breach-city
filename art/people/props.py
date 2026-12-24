"""Things people hold. Each hangs on one bone and takes its colors from whoever holds it."""
from figure import *


def make(arm):
    out = []; hr = lambda a, s, n: v3(*flip(hand(a, s, n))); A, S_, N_ = v3(*flip(FORE)), v3(*flip(tuple(HS))), v3(*flip(tuple(HN)))
    def slab(o, h, r=.003): return lambda P: brick(np.stack([(P - o) @ x for x in (A, S_, N_)], -1), (0, 0, 0), h, r)
    def add(name, bone, parts=(), ready=None):
        ps = ready or [Part(n, fn, tuple(v3(*c) - r), tuple(v3(*c) + r), t, slot, only(bone), h, soft=0, uv=uv) for n, fn, c, r, t, slot, h, uv in parts]; fields = [p.fn for p in ps if p.fn]; world = lambda P: np.minimum.reduce([f(P) for f in fields]) if fields else np.full(len(P), 1.); k, V, T, N, C_, U = 0, [], [], [], [], []
        for p in ps: q = p.build(world, []); f_ = np.cross(q['V'][q['T'][:, 1]] - q['V'][q['T'][:, 0]], q['V'][q['T'][:, 2]] - q['V'][q['T'][:, 0]]); bad = (f_ * q['N'][q['T']].sum(1)).sum(1) < 0; q['T'] = q['T'].copy(); q['uv'] = np.array(q['uv']).copy(); q['T'][bad] = q['T'][bad][:, ::-1]; q['uv'][bad] = q['uv'][bad][:, ::-1]; V.append(q['V']); N.append(q['N']); T.append(q['T'] + k); U.append(np.array(q['uv']).reshape(-1, 2)); k += len(q['V']); C_.append(np.stack([np.full(len(q['V']), SLOTS.index(q['slot']) * 8 / 255), q['tint'] * .5, q['blush'], q['ao']], 1))
        V, T, N, C_, U = map(np.vstack, (V, T, N, C_, U)); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], T.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(T)); me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', C_.astype(F).ravel()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.stack([.5 + U[:, 0] * .3, .7 - U[:, 1] * .3], 1).astype(F).ravel()); me.normals_split_custom_set_from_vertices(N.tolist())
        me.materials.append(bpy.data.materials.get('person') or bpy.data.materials.new('person')); ob = bpy.data.objects.new(f'{name}__{bone}', me); bpy.context.scene.collection.objects.link(ob); out.append(ob); print(f'PROP {name}: {len(T)} tris')
    def turned(c, d): return lambda P: (length((P - c) - ((P - c) @ d)[:, None] * d), (P - c) @ d)
    # A phone: long side along the palm, screen to the cheek.
    c = hr(.082, .004, .030); add('phone', 'handR', [('body', slab(c, (.074, .036, .0050), .004), c, .1, 60, 'device', .004, None), ('glass', slab(c + N_ * .0012, (.068, .032, .0046), .001), c, .1, 24, 'frame', .003, None), ('lens', slab(c - N_ * .0030 + A * .055 + S_ * .018, (.010, .010, .0045), .0015), c + A * .05, .05, 24, 'metal', .0025, None)])
    # A torch: it lies in the palm and points on where the hand points.
    d = A * .93 + S_ * .36; d = d / np.sqrt(d @ d); c = hr(.080, .002, .028) - d * .012; t = turned(c, d)
    def grip(P): r, h = t(P); return smax(r - .0145 - .0012 * np.sin(h * 420), np.abs(h - .002) - .060, .003)
    def bell(P): r, h = t(P); return smax(r - np.interp(h, [.050, .072, .100], [.015, .026, .028]).astype(F), np.abs(h - .078) - .026, .003)
    def lamp(P): r, h = t(P); return smax(r - .0235, np.abs(h - .098) - .0085, .001)
    add('torch', 'handR', [('grip', grip, c, .1, 130, 'device', .004, None), ('bell', bell, c + d * .075, .06, 110, 'metal', .004, None), ('lamp', lamp, c + d * .10, .05, 40, 'strip', .003, None)])
    lit = c + d * .106; e1 = np.cross(d, v3(0, 0, 1)); e1 /= np.sqrt(e1 @ e1); e2 = np.cross(d, e1); n = 20; ring_ = lambda r, h: [lit + d * h + (e1 * math.cos(a) + e2 * math.sin(a)) * r for a in np.linspace(0, 2 * math.pi, n + 1)]
    V = ring_(.020, 0) + ring_(.36, 1.45); T = [t for i in range(n) for t in ((i, i + 1, n + 1 + i + 1), (i, n + 1 + i + 1, n + 1 + i))]; me = bpy.data.meshes.new('beam'); me.from_pydata([v.tolist() for v in V], [], T); me.polygons.foreach_set('use_smooth', [True] * len(T)); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', [x for t in T for i in t for x in (.5, 1.0 if i > n else 0.0)]); me.materials.append(bpy.data.materials.new('beam')); ob = bpy.data.objects.new('beam__handR', me); bpy.context.scene.collection.objects.link(ob); out.append(ob)
    # A mug in the right fist, turned on a wheel.
    c2 = hr(.080, .014, .054); u1, u2 = A, N_; parts_ = []
    def turnery(prof, slot, seg=14):
        V, N, T = [], [], []
        for i, (r, h) in enumerate(prof):
            a, b = prof[max(i - 1, 0)], prof[min(i + 1, len(prof) - 1)]; tr, th = b[0] - a[0], b[1] - a[1]; l = math.hypot(tr, th) or 1
            for k in range(seg): t = 2 * math.pi * k / seg; o = u1 * math.cos(t) + u2 * math.sin(t); V.append(c2 + o * r + S_ * h); N.append(o * (th / l) - S_ * (tr / l))
        for i in range(len(prof) - 1):
            for k in range(seg): a, b, e, f = i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k; T += [(a, b, e), (a, e, f)]
        parts_.append(Shell(slot, V, T, slot, only('handR'), N))
    turnery([(.0005, -.047), (.033, -.047), (.0365, -.042), (.0375, -.026)], 'badge'); turnery([(.0378, -.026), (.0382, -.006)], 'accent'); turnery([(.0375, -.006), (.0385, .045), (.0372, .0475), (.0345, .045), (.0335, .030)], 'badge'); turnery([(.0340, .034), (.0005, .034)], 'belt')
    V, T, N = tube([c2 - A * .036 + S_ * .028, c2 - A * .064 + S_ * .022, c2 - A * .066 - S_ * .014, c2 - A * .037 - S_ * .024], [.0052] * 2, 5, 3); parts_.append(Shell('handle', V, T, 'badge', only('handR'), N)); add('mug', 'handR', ready=parts_)
    # Papers on a folder, and a crate. Both hang on the bone in front of the chest.
    p0 = v3(0, -.278, 1.105); add('papers', 'prop', [('folder', lambda P: brick(P, tuple(p0 + v3(0, -.006, 0)), (.128, .0032, .158), .003), p0, .2, 60, 'accent', .006, None), ('sheet', lambda P: brick(P, tuple(p0 + v3(.003, .0005, -.002)), (.112, .0028, .146), .001), p0, .19, 30, 'badge', .006, None), ('lines', lambda P: np.minimum.reduce([brick(P, tuple(p0 + v3(-.012 + .010 * (i % 3), .0030, .105 - i * .030)), (.080 - .010 * (i % 3), .0012, .0040), .0008) for i in range(7)]), p0, .14, 84, 'frame', .004, None)])
    b0 = v3(0, -.335, 1.075); w, dd, hg = .200, .135, .115
    def crate(P): s = np.abs(((P[..., 2] - b0[2] + hg) / .0767) % 1 - .5) * .0767; return brick(P, tuple(b0), (w - .008, dd - .008, hg - .004), .003) + .005 * smooth(.030, .038, s)
    def posts(P): return np.maximum(np.maximum(np.abs(np.abs(P[..., 0]) - w + .016) - .018, np.abs(P[..., 1] - b0[1]) - dd - .004), np.abs(P[..., 2] - b0[2]) - hg - .004)
    f0 = b0 + v3(0, -dd, 0); add('box', 'prop', [('crate', crate, b0, .28, 200, 'inner', .009, lambda V, T: np.stack([V[T][..., 0] + V[T][..., 1], V[T][..., 2]], -1)), ('posts', posts, b0, .28, 120, 'belt', .008, None), ('label', lambda P: brick(P, tuple(f0 + v3(0, -.001, .012)), (.062, .0045, .040), .001), f0, .1, 24, 'badge', .005, None), ('mark', lambda P: np.minimum(brick(P, tuple(f0 + v3(-.022, -.004, .018)), (.022, .0035, .018), .001), brick(P, tuple(f0 + v3(.026, -.004, .010)), (.018, .0035, .004), .001)), f0, .1, 40, 'accent', .004, None)]); return out
