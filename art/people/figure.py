"""Puts a person together from parts and writes the model file."""
import os, sys
from head import *
from body import *
from body import cloth_uv, leg_uv
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'art', 'people', 'export')
CHECK = os.path.join(ROOT, 'media', 'people', 'check')  # what tools and check.py need to test a figure in motion; not shipped
# The order is the contract with src/city/people.ts, where the colors live.
SLOTS = ['skin', 'lips', 'hair', 'brow', 'lash', 'eye', 'mouth', 'teeth', 'top', 'collar', 'accent', 'over', 'trim', 'legs', 'belt', 'shoes', 'sole', 'metal', 'frame', 'badge', 'ink', 'strap', 'vest', 'strip', 'helmet', 'socks', 'hat', 'band', 'gloves', 'button', 'device', 'inner']
EDGE = .034  # how far a shirt still reaches in under the edge of a jacket, for whoever looks in from the side
# Triangles before what nobody can see is taken away. Whoever hides little under their clothes starts lower, so everybody ends below 5,000.
LIMIT = dict(ruben=5080, sofia=5010, arthur=4850, joss=4990, marta=4980, intruder=4920)
KEEP = ('skin', 'hands', 'hair', 'helmet', 'hat', 'beard', 'vest')
COVERS = {'helmet', 'hat', 'vest', 'over'}  # what must hide everything that starts out beneath it
BOX = ((-.52, -.26, .55), (.52, .27, 1.42))


class Person:
    def __init__(self, name, head, body, look=None):
        self.name, self.H, self.Bd, self.parts, self.look = name, Head(**head), Body(**body), [], look or {}; self.seed = sum(map(ord, name)) % 17
        self.parts += self.H.parts(**self.look)

    def add(self, name, fn, lo, hi, tris, slot, bones, h=.006, **k): self.parts.append(Part(name, fn, lo, hi, tris, slot, bones, h, **k)); return self
    def get(self, n): return next(p for p in self.parts if p.name == n)

    # ---------------------------------------------------------------- hair
    def hair(self, fn, tris=620, lo=(-.24, -.21, 1.36), hi=(.24, .24, 1.80), h=.006, bones=None, hide=(), slot='hair', name='hair', tint=None, eps=.002):
        o = self.H.o; base = self.H.scalp(0)
        def root(V, N): p = V - o; return np.clip(.80 + .30 * smooth(-.10, .16, p[:, 2]) + grid(p, 60) * .05, .6, 1.2)
        self.add(name, lambda P: fn(P - o), lo, hi, tris, slot, bones or only('head'), h, tint=tint or root, hide=hide, soft=0, eps=eps, uv=lambda V, T: np.stack([np.arctan2(V[T][..., 0], .05 - V[T][..., 1]) * .12, V[T][..., 2]], -1)); self.get('skin').hide += (name,); return self

    def cap(self, q, grow=.010, face=((0, -.165, -.035), (.100, .098, .140)), nape=-.075, k=.012):
        """Hair lying on the skull, open at the face."""
        e = self.H.scalp(grow)(q + self.H.o); e = smin(e, egg(q, (0, .050, -.02), (.108 * self.H.f['w'] + grow, .092 + grow, .10)), .04); e = smax(e, -egg(q, *face), k); ears = egg(M(q), (.125 * self.H.f['w'], -.002, -.022), (.03, .030, .046)); e = smax(e, -ears, .010); return smax(e, nape - .25 * (q[..., 1] - .05) - q[..., 2], .012)

    # ---------------------------------------------------------------- hands and feet
    def hands(self, tris=430, glove=0.0, slot='skin', bare=None):
        k = .85 if bare is None else bare
        self.add('hands', lambda P: smax(hand_field(P, 1, glove), .0 - (M(P) - v3(*WR)) @ v3(*FORE) - .055 * k, .004), (-.52, -.12, .69), (.52, .09, .98), tris, slot, hand_w, .0036, soft=1, eps=.0015, blush=lambda V, N: np.clip(.45 * smooth(.09, .15, (M(V) - v3(*WR)) @ v3(*FORE)) + .1, 0, 1) if slot == 'skin' else np.zeros(len(V), F)); return self

    def shoes(self, kind='derby', tris=400, socks=None):
        for n, i, slot, t in (('shoes', 0, 'shoes', .68), ('soles', 1, 'sole', .32)): self.add(n, lambda P, i=i: shoe_field(P, kind)[i], (-.17, -.22, -.01), (.17, .09, .20), int(tris * t), slot, shoe_w, .0042, soft=1)
        if socks: self.add('socks', lambda P: smin(smin(rod(M(P), (ANK[0], ANK[1], .05), (ANK[0], ANK[1], .30), .035, .050), rod(M(P), (ANK[0], ANK[1], .30), KNEE, .050, .055), .03), rod(M(P), KNEE, (.088, 0, .56), .054, .060), .03), (-.2, -.1, 0), (.2, .12, .64), 200, 'socks', leg_w, .008, hide=('shoes', socks))
        return self

    # ---------------------------------------------------------------- clothes
    def shirt(self, lift=.010, hem=.945, tris=900, folds=1.0, slot='top', drop=.0, sleeve=1.0, r=(.053, .044, .037), cuff=True, collar_=True, buttons=True, spread=.02, long=.042, hide=(), neck=.060, cuff_at=None):
        Bd, sd = self.Bd, self.seed; L = .45 * sleeve
        def base(P): d = smin(Bd.torso(P) - lift, Bd.arms(P, *r), .045); return d
        self.get('skin').hide += ('top',); self.get('skin').deep = .004
        def fn(P):
            d = base(P) - Bd.folds(P, folds, sd); q = M(P); ax = (v3(*EL) - v3(*SH)) / .2344; al = np.where((q - v3(*EL)) @ v3(*FORE) > 0, .235 + (q - v3(*EL)) @ v3(*FORE), np.minimum((q - v3(*SH)) @ ax, .235)); far = q[..., 0] > .18
            d = np.where(far, smax(d, al - L, .006), d); d = cut_low(P, d, hem); return neck_hole(P, d, drop, neck)
        self.base = base; self.torso_w = lambda P: arm_w(P, Bd.torso); self.add('top', fn, *BOX, tris, slot, self.torso_w, .0075, uv=cloth_uv, hide=hide)
        if cuff:
            c = .45 * (cuff_at or sleeve) - .012; f = v3(*FORE); at = v3(*EL) + f * (c - .235); rr = float(np.interp(c, [.235, .45], [r[1], r[2]])) * Bd.s['arm'] + .0045
            self.add('cuffs', lambda P: smax(np.abs(rod(M(P), tuple(at - f * .03), tuple(at + f * .03), rr)) - .004, np.abs((M(P) - at) @ f) - .017, .004), (-.52, -.12, .8), (.52, .12, 1.15), 150, 'collar' if slot == 'top' else slot, self.torso_w, .004, hide=hide)
        if collar_: self.add('collar', lambda P: collar(P, spread, long), (-.13, -.13, 1.24), (.13, .11, 1.40), 280, 'collar', head_or_chest, .0035, hide=(), soft=1)
        if buttons:
            self.add('placket', lambda P: patch(P, base(P) - Bd.folds(P, folds, sd), .0035, np.maximum(np.abs(P[..., 0]) - .0135, P[..., 1]), .002), (-.05, -.2, hem - .02), (.05, .0, 1.33), 60, slot, self.torso_w, .005, uv=cloth_uv, hide=hide, tint=lambda V, N: np.full(len(V), 1.06, F)); self.dots('buttons', base, [(0, z) for z in np.arange(1.255, hem + .06, -.078)], .0055, .006, 'button', hide=hide)
        return self

    def lay(self, base, xz, r, lift, y0=-.26):
        """A flat ribbon that follows a garment."""
        p = []
        for x, z in xz:
            q = np.array([[x, y0, z]], F)
            for _ in range(60): q[0, 1] += float(base(q)[0]) * .7
            p.append(q[0] + slope(base, q)[0] * lift)
        return tube(p, [r, r], 4, 1, flat=((0, 1, .15), .3))

    def dots(self, name, base, at, r, lift, slot, mirror=False, hide=(), y0=-.24, bones=None):
        """Buttons, studs, pins: small domes on a surface."""
        V, T, N = [], [], []
        for x, z in at:
            for s in ((1, -1) if mirror else (1,)):
                p = np.array([[x * s, y0, z]], F)
                for _ in range(50): p[0, 1] += float(base(p)[0]) * .8
                n = slope(base, p)[0]; u = np.cross(n, v3(0, 0, 1)); u /= np.sqrt(u @ u); w = np.cross(u, n); k = len(V); V.append(p[0] + n * lift); N.append(n)
                for rr, h, m in ((1, 0, 1),):
                    for i in range(5): a = i / 5 * 2 * math.pi; d = u * math.cos(a) + w * math.sin(a); V.append(p[0] + d * r * rr + n * lift * h); e = d * m + n * (1.2 - m); N.append(e / np.sqrt(e @ e))
                for i in range(5): j = (i + 1) % 5; T.append((k, k + 1 + i, k + 1 + j))
        self.parts.append(Shell(name, V, T, slot, bones or self.torso_w, N)); self.parts[-1].hide = hide; return self

    def jacket(self, lift=.024, hem=.80, open_=lambda z: .02 + 0 * z, tris=820, folds=.8, r=(.063, .054, .046), sleeve=1.0, slot='over', flare=.0, name='over', drop=.03, bones=None, sleeves=True, k=.05, waist=0.0):
        Bd, sd = self.Bd, self.seed + 3; L = .45 * sleeve
        under = getattr(self, 'base', None); self.sleeved = sleeves
        def base(P):
            z = P[..., 2]; t = Bd.torso(P * v3(1, 1, 1)); low = smooth(.98, .80, z); t = smin(t, np.maximum(np.hypot(P[..., 0] / 1.18, P[..., 1] - .004) - (.112 * Bd.s['hip'] + flare * np.clip(.98 - z, 0, 1)), np.maximum(z - .96, .55 - z)), .05) if hem < .84 else t
            t = t - lift - waist * np.exp(-((z - 1.0) / .06) ** 2); t = smin(t, Bd.arms(P, *r), k) if sleeves else t; 
            if under is None: return t
            if sleeves: return np.minimum(t, under(P) - .014)
            return np.where(np.abs(P[..., 0]) < .19, np.minimum(t, under(P) - .020), t)
        def fn(P):
            d = base(P) - Bd.folds(P, folds, sd, waist=.93); q = M(P)
            if sleeves: lw = (q - v3(*EL)) @ v3(*FORE); al = np.where(lw > 0, .235 + lw, 0); d = np.where(q[..., 0] > .18, smax(d, al - L, .006), d)
            else: d = smax(d, -armhole(P), .006)
            d = cut_low(P, d, hem); d = neck_hole(P, d, drop, .066); X = np.abs(P[..., 0]); return np.where(P[..., 1] < .0, smax(d, open_(P[..., 2]).astype(F) - X, .008), d)
        setattr(self, name + '_base', base); self.torso_w = lambda P: hem_w(P, Bd.torso); self.get('skin').hide += (name,); self.add(name, fn, (BOX[0][0], -.26, hem - .03), BOX[1], tris, slot, bones or self.torso_w, .0075, uv=cloth_uv)
        for p in self.parts:
            if p.name in ('top', 'cuffs', 'placket', 'legs', 'belt', 'skirt'): p.hide = tuple(p.hide) + (name,); p.deep = .030
        return self

    def sewn(self, name, base, shape, lift, slot, tris, lo, hi, side='front', bones=None, h=.004, tint=None, r=.0035, mirror=True, hide=(), fold=None):
        """Lapels, pockets, badges, bands: a flat outline in x and z laid on a garment."""
        def mask(P): X = np.abs(P[..., 0]) if mirror else P[..., 0]; m = shape(X, P[..., 2]) if callable(shape) else poly(X, P[..., 2], shape); return np.maximum(m, P[..., 1] - .03) if side == 'front' else np.maximum(m, .0 - P[..., 1]) if side == 'back' else m
        self.add(name, lambda P: patch(P, base(P) - (fold(P) if fold else 0), lift, mask(P), r), lo, hi, tris, slot, bones or self.torso_w, h, uv=cloth_uv, tint=tint, hide=hide); return self

    def trousers(self, tris=760, lift=.006, r=(.086, .062, .054), flare=0.0, top=.955, folds=1.0, end=.045, slot='legs', belt=True, hide=(), buckle=True):
        Bd, sd = self.Bd, self.seed
        def base(P): return smin(smax(Bd.torso(P) - lift, P[..., 2] - top, .004) , Bd.legs(P, *r, flare), .035)
        def fn(P): d = base(P) - Bd.leg_folds(P, folds, sd); d = smax(d, -(np.abs(P[..., 0]) - .004 + np.maximum(P[..., 2] - .775, 0) * 2.0), .012) ; return smax(cut_low(P, d, end), P[..., 2] - top, .004)
        self.leg_base = base; self.add('legs', fn, (-.24, -.24, end - .03), (.24, .2, top + .02), tris, slot, leg_w, .0075, uv=leg_uv, hide=hide)
        if belt:
            self.add('belt', lambda P: smax(Bd.torso(P) - lift - .0055, np.abs(P[..., 2] - top + .017) - .0165, .003), (-.24, -.24, top - .05), (.24, .2, top + .02), 110, 'belt', leg_w, .006, hide=hide)
            if buckle: self.add('buckle', lambda P: patch(P, Bd.torso(P) - lift, .011, smax(np.maximum(np.abs(P[..., 0]) - .020, np.abs(P[..., 2] - top + .017) - .0185), -np.maximum(np.abs(P[..., 0]) - .011, np.abs(P[..., 2] - top + .017) - .010), .002), .002), (-.04, -.25, top - .05), (.04, -.02, top + .02), 70, 'metal', leg_w, .003, hide=hide)
        return self

    def skirt(self, hem=.50, tris=560, flare=.03, top=.965, slot='legs', pleats=0, hide=()):
        Bd = self.Bd; hw = .128 * Bd.s['hip'] + .012
        def fn(P):
            z = P[..., 2]; t = np.clip((.86 - z) / .4, 0, 1); a = np.arctan2(P[..., 0], -P[..., 1]); R = hw + flare * t; fold = (.0035 + pleats * .010 * t) * np.sin(a * (9 if not pleats else 14) + .6 * np.sin(z * 9)) * smooth(.93, .70, z)
            c = (np.hypot(P[..., 0] / 1.12, (P[..., 1] - .004) / .92) - R) * .95 - fold; d = smin(Bd.torso(P) - .008, np.maximum(c, z - .86), .05); return smax(cut_low(P, d, hem, .005), z - top, .004)
        def w(P): W = leg_w(P); t = smooth(-.10, .10, P[:, 0]); lg = W.get('legL', 0) + W.get('legR', 0) + W.get('shinL', 0) + W.get('shinR', 0); keep = {k: v for k, v in W.items() if k[:-1] not in ('leg', 'shin', 'foot')}; keep['legL'], keep['legR'] = lg * t, lg * (1 - t); return tidy(keep)
        self.leg_base = fn; self.add('skirt', fn, (-.26, -.26, hem - .03), (.26, .24, top + .02), tris, slot, w, .0075, uv=leg_uv2, hide=hide); self.get('skirt').soft = 4
        return self.add('belt', lambda P: smax(Bd.torso(P) - .0125, np.abs(P[..., 2] - top + .014) - .014, .003), (-.24, -.24, top - .05), (.24, .2, top + .02), 100, 'belt', leg_w, .006, hide=hide)

    def lanyard(self, base, z=1.075, x=.0, tris=240, hide=(), badge=(.027, .036)):
        """Company badge on a ribbon. Everybody who belongs here wears one; the intruder does not."""
        lo, hi = (-.14, -.26, .98), (.14, .10, 1.37); w = badge
        def ribbon(X, zz): return np.abs(poly_line(X, zz, [(x, z + w[1] + .004), (.054, 1.32)])) - .0052
        V, T, N = join(*[self.lay(base, [(s * u * .056, mix(z + w[1], 1.318, u)) for u in np.linspace(0.02, 1, 9)], .0062, .0075) for s in (1, -1)]); self.parts.append(Shell('strap', V, T, 'strap', self.torso_w, N))
        self.sewn('badge', base, lambda X, zz: np.maximum(X - w[0], np.abs(zz - z) - w[1]), .0125, 'badge', 44, (-.08, -.27, z - .06), (.08, 0, z + .06), h=.004, r=.003, hide=hide); self.sewn('ink', base, lambda X, zz: np.minimum(np.maximum(X - w[0] * .55, np.abs(zz - z - .010) - .015), np.maximum(X - w[0] * .72, np.abs(zz - z + .021) - .005)), .0150, 'ink', 60, (-.08, -.27, z - .06), (.08, 0, z + .06), h=.0028, r=.001, hide=hide)
        return self

    # ---------------------------------------------------------------- out
    def build(self):
        import time; t0 = time.time(); fields = [p.fn for p in self.parts if p.fn is not None and p.solid]; boxes = [(np.array(p.lo, F) - .12, np.array(p.hi, F) + .12) for p in self.parts if p.fn is not None and p.solid]
        def world(P):
            d = np.full(len(P), 1., F)
            for f, (a, b) in zip(fields, boxes):
                m = ((P > a) & (P < b)).all(1)
                if m.any(): d[m] = np.minimum(d[m], f(P[m]))
            return d
        need = sum(p.tris for p in self.parts if isinstance(p, Part) and not isinstance(p, Shell)); shells = sum(len(p.mesh[1]) for p in self.parts if isinstance(p, Shell)); fixed = sum(p.tris for p in self.parts if p.name in KEEP); k_ = min(1, (LIMIT.get(self.name, 5130) - shells - fixed) / (need - fixed))
        for p in self.parts:
            if not isinstance(p, Shell) and p.name not in KEEP: p.tris = max(24, int(p.tris * k_))
        done = []
        for p in self.parts: t1 = time.time(); done.append(p.build(world, [(self.get(h).fn, .022 if p.name == 'skin' and h in ('hair', 'beard', 'top', 'over') else 0) for h in p.hide if any(q.name == h for q in self.parts)])); p.took = time.time() - t1
        if os.environ.get('SLOW'): print(' '.join(f'{p.name}={p.took:.1f}' for p in self.parts))
        done = [d for d in done if len(d['T'])]
        # Whatever is under a cover and not close to its edge is taken away: nobody can ever see it, and it can never come through.
        for d in done:
            own = next(p for p in self.parts if p.name == d['name'])
            for h in own.hide:
                g = next((x for x in done if x['name'] == h), None)
                if g is None or not len(d['T']): continue
                ct = g['T'][outer(g['V'], g['T'], h in ('helmet', 'hat'))]; e = np.sort(np.concatenate([ct[:, [0, 1]], ct[:, [1, 2]], ct[:, [2, 0]]]), 1); u, n = np.unique(e, axis=0, return_counts=True); rim = u[n == 1]; m_ = g['V'][rim].mean(1); fold = (np.abs(m_[:, 0]) > .105) & (m_[:, 2] > .98) & (m_[:, 2] < 1.262) & (h in ('over', 'top') and getattr(self, 'sleeved', True)); rim = rim[np.logical_not(fold)]; rp = np.concatenate([g['V'][rim].mean(1), g['V'][rim[:, 0]], g['V'][rim[:, 1]]]) if len(rim) else np.zeros((0, 3)); rt = KDTree(max(len(rp), 1)); [rt.insert(v, i) for i, v in enumerate(rp)]; rt.balance(); tree = BVHTree.FromPolygons(g['V'].tolist(), ct.tolist()); inner = g.get('inner', 0)
                def behind(v):
                    q, m, _, s = tree.find_nearest(Vector(v.tolist()), .07)
                    if q is None: return False
                    k = (Vector(v.tolist()) - q).dot(m); return k < 0 and -k > .80 * s and (not len(rp) or rt.find(q)[2] > (.050 if own.name == 'skin' else EDGE))
                gone = np.array([(h not in ('helmet', 'hat') or v[2] > 1.622) and behind(v) for v in d['V']]); keep = ~gone[d['T']].all(1); d['T'], d['uv'] = d['T'][keep], np.array(d['uv'])[keep]
        for d in done: # points nobody uses any more
            use = np.unique(d['T']) if len(d['T']) else np.zeros(0, int); m = -np.ones(len(d['V']), int); m[use] = np.arange(len(use)); d['T'] = m[d['T']]; d['W'] = {n: w[use] for n, w in d['W'].items()}
            for k_ in ('V', 'N', 'ao', 'tint', 'blush'): d[k_] = np.broadcast_to(np.asarray(d[k_]), (len(m), *np.shape(d[k_])[1:]))[use]
        done = [d for d in done if len(d['T'])]
        # What lies under a garment moves exactly like the garment, so nothing can push through when somebody bends.
        for d in done:
            for h in next(p for p in self.parts if p.name == d['name']).hide:
                g = next((x for x in done if x['name'] == h), None)
                if g is None: continue
                if d['name'] == 'skin' and h in ('helmet', 'hat'): continue
                tree = BVHTree.FromPolygons(g['V'].tolist(), g['T'].tolist()); names = sorted(set(d['W']) | set(g['W'])); A = np.stack([d['W'].get(n, np.zeros(len(d['V']), F)) for n in names], 1); G = np.stack([g['W'].get(n, np.zeros(len(g['V']), F)) for n in names], 1)
                for i, v in enumerate(d['V']):
                    q, _, f, far = tree.find_nearest(Vector(v.tolist()), .08)
                    if q is None: continue
                    a, b, c = (g['V'][x].astype(np.float64) for x in g['T'][f]); e1, e2, w = b - a, c - a, np.array(q) - a; d11, d12, d22, w1, w2 = e1 @ e1, e1 @ e2, e2 @ e2, w @ e1, w @ e2; det = max(d11 * d22 - d12 * d12, 1e-14); y, z = (d22 * w1 - d12 * w2) / det, (d11 * w2 - d12 * w1) / det
                    k = float(smooth(.075, .045, far)); A[i] = A[i] * (1 - k) + (G[g['T'][f]] * np.clip([1 - y - z, y, z], 0, 1)[:, None]).sum(0) * k
                d['W'] = {n: A[:, i] for i, n in enumerate(names)}
        V = np.vstack([d['V'] for d in done]); N = np.vstack([d['N'] for d in done]); T, UV, k = [], [], 0
        for d in done:
            t = d['T']; f = np.cross(d['V'][t[:, 1]] - d['V'][t[:, 0]], d['V'][t[:, 2]] - d['V'][t[:, 0]]); bad = (f * d['N'][t].sum(1)).sum(1) < 0; t = t.copy(); u = np.array(d['uv'], F).copy(); bad &= 'lids' not in d['name']  # lids borrow the light of the face around them, so their normals say nothing about their side
            t[bad] = t[bad][:, ::-1]; u[bad] = u[bad][:, ::-1]
            T.append(t + k); UV.append(u); k += len(d['V'])
        T, UV = np.vstack(T), np.vstack(UV)
        me = bpy.data.meshes.new(self.name); me.from_pydata(V.tolist(), [], T.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(T)); col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        C_ = np.concatenate([np.stack([np.full(len(d['V']), SLOTS.index(d['slot']) * 8 / 255), np.clip(d['tint'] * .5, 0, 1), d['blush'], d['ao']], 1) for d in done]).astype(F); col.data.foreach_set('color', C_.ravel())
        uv = me.uv_layers.new(name='UVMap'); q = UV.reshape(-1, 2); q = np.stack([.5 + q[:, 0] * .3, .7 - q[:, 1] * .3], 1)  # kept between 0 and 1 so it packs small; the shader undoes it
        uv.data.foreach_set('uv', q.astype(F).ravel()); me.normals_split_custom_set_from_vertices(N.tolist())
        m = bpy.data.materials.new('person'); me.materials.append(m); arm = armature(eye=self.H.eye); ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob); ob.parent = arm; ob.modifiers.new('a', 'ARMATURE').object = arm; k = 0; bones = list(BONES); full = np.zeros((len(V), len(bones)), F)
        for d in done:
            names = sorted(d['W']); W = np.stack([d['W'][n] for n in names], 1); order = np.argsort(-W, 1)[:, :4]; keep = np.zeros_like(W); np.put_along_axis(keep, order, np.take_along_axis(W, order, 1), 1); keep[keep < .02] = 0; keep /= np.maximum(keep.sum(1), 1e-6)[:, None]
            for j, n in enumerate(names):
                I = np.nonzero(keep[:, j] > 0)[0]; full[k:k + len(keep), bones.index(n)] = keep[:, j]
                if len(I): g = ob.vertex_groups.get(n) or ob.vertex_groups.new(name=n); [g.add([int(i) + k], float(keep[i, j]), 'REPLACE') for i in I]
            k += len(d['V'])
        os.makedirs(CHECK, exist_ok=True); np.savez(os.path.join(CHECK, self.name + '.npz'), V=V, T=T, W=full, bones=bones, parts=np.array([d['name'] for d in done]), counts=np.array([[len(d['V']), len(d['T'])] for d in done]))
        print(f"BUILT {self.name}: {len(T)} tris, {len(V)} points, {time.time() - t0:.0f} s | " + ' '.join(f"{d['name']}:{len(d['T'])}" for d in done)); return arm, ob


def outer(V, T, head):
    """The faces of a garment that are seen, not the cut edges at hem, neck and front, nor the underside of a brim."""
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; n = np.cross(b - a, c - a); n = n / np.maximum(np.sqrt((n * n).sum(1)), 1e-12)[:, None]; m = (a + b + c) / 3
    if head: d = m - np.array([0, .01, 1.555]); return (n * d).sum(1) / np.maximum(np.sqrt((d * d).sum(1)), 1e-9) > .25
    r = np.stack([m[:, 0], m[:, 1] - .01, 0 * m[:, 0]], 1); q = np.abs(m) * np.array([1, 0, 0]) + m * np.array([0, 1, 1]); ax = np.array(EL) - np.array(SH); ax = ax / np.sqrt(ax @ ax); w = q - np.array(SH); w = w - (w @ ax)[:, None] * ax; w[:, 0] *= np.sign(m[:, 0]); arm = np.abs(m[:, 0]) > .19
    d = np.where(arm[:, None], w, r); top = (m[:, 2] > 1.25) & (n[:, 2] > .3) & (np.hypot(m[:, 0], m[:, 1]) > .085); return ((n * d).sum(1) / np.maximum(np.sqrt((d * d).sum(1)), 1e-9) > .35) | top


def hem_w(P, torso):
    A, L_ = arm_w(P, torso), leg_w(P); t = (1 - smooth(.86, .95, P[:, 2])) * (np.abs(P[:, 0]) < .19); arm = sum((A.get(n + s, 0) for n in ('arm', 'fore', 'hand') for s in 'LR'), np.zeros(len(P), F)); t = t * (1 - np.clip(arm * 3, 0, 1)); return tidy({n: A.get(n, 0) * (1 - t) + L_.get(n, 0) * t + np.zeros(len(P), F) for n in set(A) | set(L_)})


def armhole(P):
    """What a sleeveless garment leaves free: everything beyond a slanting plane at the shoulder, round the arm."""
    q = M(P); a, b = v3(*SH), v3(*EL); ax = (b - a) / np.sqrt((b - a) @ (b - a)); w = q - a; rad_ = length(w - (w @ ax)[..., None] * ax); return np.maximum(rad_ - .098, -((q - v3(.138, 0, 1.28)) @ v3(.955, 0, -.295)))


def head_or_chest(P): n = smooth(1.335, 1.375, P[:, 2]) * .55; return dict(chest=1 - n, neck=n)


def poly_line(X, z, pts):
    d = np.full(X.shape, 9., F)
    for a, b in zip(pts, pts[1:]): a, b = np.array(a, F), np.array(b, F); e = b - a; p = np.stack([X, z], -1) - a; t = np.clip(p @ e / (e @ e), 0, 1); q = p - t[..., None] * e; d = np.minimum(d, np.hypot(q[..., 0], q[..., 1]))
    return d


def leg_uv2(V, T):
    C_ = V[T]; a = np.arctan2(C_[..., 0], -C_[..., 1]); lo = a.max(1) - a.min(1) > math.pi; a = np.where(lo[:, None] & (a < 0), a + 2 * math.pi, a); return np.stack([a * .15, C_[..., 2]], -1).astype(F)


def export(objs, path, **k):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_skins=True, export_all_influences=False, export_influence_nb=4, export_def_bones=False, export_rest_position_armature=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials='EXPORT', export_cameras=False, export_lights=False, **{'export_animations': False, **k})
    print('  wrote', os.path.basename(path), f'{os.path.getsize(path) / 1e3:.0f} kB')
