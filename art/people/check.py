"""blender -b --factory-startup -P art/people/check.py -- [name ...]
Fails when hair, skin or clothes come out through the helmet, hat, vest, coat or jacket that covers them. Every clip is tested at eight
moments, on points, edge middles and face middles. A point counts as covered when, at rest, it lies behind the cover and not beside its edge."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from figure import outer
from mathutils import Vector
from mathutils.bvhtree import BVHTree
DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', 'people', 'check'); COVERS = ('helmet', 'hat', 'vest', 'over'); TOL = .0012; SLEEVELESS = ('theo', 'yusuf'); ON_TOP = {'lapels', 'band', 'pockets', 'pocket flaps', 'silk', 'coat buttons', 'waist rib', 'zip', 'shield', 'shield inside', 'strips', 'pass', 'pass ink', 'hat band', 'crest', 'sash', 'buckle', 'loose end', 'storm flap', 'sleeve straps', 'hem', 'edge', 'waistcoat buttons', 'welts', 'watch chain', 'elbow patches', 'jacket buttons', 'pearls', 'ribs', 'cordL', 'cordR', 'hood', 'collar', 'stand collar', 'strap', 'badge', 'ink', 'hands', 'garters', 'chin strap', 'cuffs', 'bow', 'knot', 'tie', 'scarf', 'neckline', 'beard'}
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; names = args or sorted(f[:-4] for f in os.listdir(DIR) if not f.startswith('_')); P = np.load(os.path.join(DIR, '_poses.npz')); bad = 0; tests = 0
for who in names:
    D = np.load(os.path.join(DIR, who + '.npz')); V, T, W = D['V'], D['T'], D['W']; parts, k, t = {}, 0, 0
    for n, (a, b) in zip(D['parts'], D['counts']): parts[str(n)] = (T[t:t + b]); k += a; t += b
    skinned = lambda m: np.einsum('vb,bij,vj->vi', W, m, np.c_[V, np.ones(len(V))])[:, :3]
    for cover in COVERS:
        if cover not in parts: continue
        ct = parts[cover][outer(V, parts[cover], cover in ('helmet', 'hat'))]; e = np.sort(np.concatenate([ct[:, [0, 1]], ct[:, [1, 2]], ct[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); open_ = set(u[c == 1].ravel().tolist()); solid = np.array([not (set(f.tolist()) & open_) for f in ct])
        under = {n: f for n, f in parts.items() if n != cover and n not in ON_TOP and n not in COVERS and not (n == 'hair' and cover in ('vest', 'over'))}
        def samples(f, X): return np.concatenate([X[f].mean(1), *(X[f[:, [i, (i + 1) % 3]]].mean(1) for i in range(3)), *(X[f[:, i]] for i in range(3))])
        middle = lambda pts: np.abs(pts[:, 0]) < .185
        zone = [middle(V[ct].mean(1)), ~middle(V[ct].mean(1))] if cover in ('vest', 'over') else [np.ones(len(ct), bool)]  # body against body, sleeve against sleeve: an arm across the chest covers nothing
        def side(X, pts, where): # how far outside, and whether straight behind the cover
            h = np.zeros(len(pts)); ok = np.zeros(len(pts), bool); reach = .17 if who == 'intruder' and cover == 'over' else .05
            for z, faces in enumerate(zone):
                if not faces.any(): continue
                tree, whole, mine = BVHTree.FromPolygons(X.tolist(), ct[faces].tolist()), solid[faces], np.nonzero((where if z == 0 else ~where) if len(zone) > 1 else np.ones(len(pts), bool))[0]
                for i in mine: p = pts[i]; q, n, f, d = tree.find_nearest(Vector(p)); s = (Vector(p) - q).dot(n); ok[i] = d < reach and (d < .004 or abs(s) > .90 * d) and whole[f]; h[i] = s
            return h, ok
        rest = {n: side(V, samples(f, V), middle(samples(f, V))) for n, f in under.items()}; hidden = {n: ok & (h < 0) & ~((cover == 'vest' or who in SLEEVELESS) & (np.abs(samples(under[n], V)[:, 0]) > .12) & (samples(under[n], V)[:, 2] > 1.09)) for n, (h, ok) in rest.items()}  # at an armhole the sleeve is meant to come out
        for name, m in zip(P['names'], P['mats']):
            X = skinned(m); 
            for n, f in under.items():
                H = hidden[n]
                if not H.any(): continue
                h, ok = side(X, samples(f, X)[H], middle(samples(f, V)[H])); tests += int(H.sum()); out = ok & (h > TOL)
                if out.sum() > 0: bad += int(out.sum()); print(f'THROUGH {who} [{name}]: {n} comes {h[out].max() * 1000:.1f} mm out of {cover} at {int(out.sum())} places, around {np.round(samples(f, V)[H][out].mean(0), 2).tolist()} at rest')
        # at rest nothing at all may stand out of a helmet or hat
        if cover in ('helmet', 'hat'):
            for n, (h, ok) in rest.items():
                o = ok & (h > TOL)
                if o.any(): bad += int(o.sum()); print(f'THROUGH {who} [rest]: {n} stands {h[o].max() * 1000:.1f} mm out of {cover} at {int(o.sum())} places')
# The other way round: nothing may be missing either. Somebody in front of the figure looks into the open jacket from several sides, and has to
# see cloth on the front of the body, never the inside of a garment and never right through.
for who in names:
    D = np.load(os.path.join(DIR, who + '.npz')); V, T, W = D['V'], D['T'], D['W']; owner = np.repeat(np.arange(len(D['parts'])), D['counts'][:, 1]); holes = {}; hems = {i: V[T[owner == i]][:, :, 2].min() for i in range(len(D['parts']))}
    for name, m in zip(P['names'], P['mats']):
        if str(name) not in ('rest', 'idle 0.50', 'type 0.25', 'startle 0.12', 'jolt 0.12', 'phone 0.25', 'coffee 0.50', 'walk 0.25'): continue
        X = np.einsum('vb,bij,vj->vi', W, m, np.c_[V, np.ones(len(V))])[:, :3]; tree = BVHTree.FromPolygons(X.tolist(), T.tolist()); hip, ch = m[list(P['bones']).index('hips')], m[list(P['bones']).index('chest')]
        for z in np.arange(.80, 1.30, .012):
            B = ch if z > 1.10 else hip
            for x in np.arange(-.075, .076, .012):
                p = (B @ np.array([x, -.02, z, 1]))[:3]
                for a in (-35, 0, 35):
                    r = np.radians(a); d = B[:3, :3] @ np.array([np.sin(r), np.cos(r), 0]); o = p - d * .6; q, n, f, dist = tree.ray_cast(Vector(o), Vector(d)); tests += 1
                    if q is not None and D['parts'][owner[f]] in ('band', 'cuffs', 'lapels', 'edge', 'ribs', 'collar', 'zip', 'strap', 'hands', 'forearms', 'loose end', 'tie'): continue  # thin trims may show their back edge
                    if q is not None and D['parts'][owner[f]] in COVERS and V[T[f]][:, 2].mean() < hems[owner[f]] + .05: continue  # a look in under a swinging hem
                    if q is None or n.dot(Vector(d)) > .05 or dist > .585: holes.setdefault(str(name), []).append((round(float(x), 3), round(float(z), 3), 'through' if q is None else str(D['parts'][owner[f]]) + (' inside' if n.dot(Vector(d)) > .05 else ' behind')))
    for k, l in ((k, l) for k, l in holes.items() if len(l) > 2): bad += len(l); print(f'HOLE {who} [{k}]: {len(l)} looks go wrong, first {l[:3]}')
print(f'CHECK {"FAILED" if bad else "passed"}: {len(names)} people, {len(P["names"])} poses, {tests} points tested, {bad} came through'); sys.stdout.flush(); os._exit(1 if bad else 0)
