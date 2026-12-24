"""Sculpting with distance fields, for headless Blender.

A part of a person is a function that says how far a point is from its surface. Parts melt into each other (smin),
carve each other (smax) and carry folds as small shifts of that distance. The surface is then meshed finely, thinned out to
a triangle budget by Blender, pulled back onto the true surface and given the normals of the true surface, so a mesh with
few triangles still shades like the sculpt. The same field gives soft shading baked into the corners of cloth and hair.
Blender axes: x to the figure's left, z up, the figure looks along -y.
"""
import bpy, math
import numpy as np

F = np.float32


def v3(*p): return np.array(p, dtype=F)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def length(p): return np.sqrt((p * p).sum(-1))


def ball(p, c, r): return length(p - v3(*c)) - r


def turn(p, c, rx=0, ry=0, rz=0):
    """Points as seen from a frame at c that is turned by these angles (degrees, x then y then z)."""
    q = p - v3(*c)
    for ax, a in ((2, rz), (1, ry), (0, rx)):
        if a:
            s, k = math.sin(math.radians(-a)), math.cos(math.radians(-a)); i, j = ((1, 2), (2, 0), (0, 1))[ax]
            u, w = q[..., i] * k - q[..., j] * s, q[..., i] * s + q[..., j] * k
            q = q.copy(); q[..., i], q[..., j] = u, w
    return q


def egg(p, c, r, rx=0, ry=0, rz=0):
    q = turn(p, c, rx, ry, rz); r = v3(*r); a = length(q / r); b = length(q / (r * r))
    return np.where(b > 1e-6, a * (a - 1) / np.maximum(b, 1e-6), -r.min())


def brick(p, c, h, r=.005, rx=0, ry=0, rz=0):
    q = np.abs(turn(p, c, rx, ry, rz)) - (v3(*h) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def rod(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a, b = v3(*a), v3(*b); d = b - a; t = np.clip((p - a) @ d / max(float(d @ d), 1e-9), 0, 1)
    return length(p - a - t[..., None] * d) - mix(ra, rb, t)


def curve(pts, n=8):
    """A soft curve through the points."""
    P = np.array(pts, dtype=F); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-2]], dtype=F)


def strand(p, pts, radii, n=6, flat=None, k=0.0):
    """A tapered strand along a curve. flat=(direction, factor) squeezes it across that direction."""
    C = curve(pts, n) if n > 1 and len(pts) > 2 else np.array(pts, dtype=F)
    R = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(radii)), radii).astype(F); r = R.max(); o = np.maximum(np.maximum(C.min(0) - r - p, p - C.max(0) - r), 0); far = length(o); hit = far < .02; best = far + .004
    if not hit.any(): return best
    q0 = p[hit]; near_ = None
    for i in range(len(C) - 1):
        a, d = C[i], C[i + 1] - C[i]; w = q0 - a; t = np.clip(w @ d / max(float(d @ d), 1e-9), 0, 1); q = w - t[..., None] * d
        if flat is not None: f = v3(*flat[0]); f = f / np.sqrt(f @ f); s = q @ f; q = q + (s * (flat[1] - 1))[..., None] * f
        e = length(q) - mix(R[i], R[i + 1], t); near_ = e if near_ is None else (smin(near_, e, k) if k else np.minimum(near_, e))
    best[hit] = near_; return best


def ring(p, c, R, r, axis='z', sq=(1, 1)):
    q = p - v3(*c); i, j, k = {'z': (0, 1, 2), 'y': (0, 2, 1), 'x': (1, 2, 0)}[axis]
    return np.hypot(np.hypot(q[..., i] / sq[0], q[..., j] / sq[1]) - R, q[..., k]) - r


def grid(p, f, seed=0):
    """Soft lumps, for cloth that is not perfectly even."""
    q = p * f + seed * 1.7; return (np.sin(q[..., 0] * 1.1 + np.sin(q[..., 2] * .9 + seed)) * np.sin(q[..., 2] * 1.3 + np.sin(q[..., 1] * 1.2)) + np.sin(q[..., 1] * 1.6 + q[..., 0] * .7)) * .5


# -------------------------------------------------------------------- from a field to a mesh

def nets(fn, lo, hi, h):
    """Surface nets: one vertex per cell the surface passes through."""
    lo, hi = np.array(lo, F), np.array(hi, F); n = np.ceil((hi - lo) / h).astype(int) + 1
    # First a coarse look, then the fine grid only in the blocks the surface can pass through.
    c = 5; m = (n + c - 1) // c; mid = [lo[i] + (np.arange(m[i]) * c + (c - 1) / 2) * h for i in range(3)]; G = np.stack(np.meshgrid(*mid, indexing='ij'), -1).reshape(-1, 3).astype(F)
    Dc = np.concatenate([fn(G[i:i + 100000]) for i in range(0, len(G), 100000)]); D = np.repeat(np.repeat(np.repeat(Dc.reshape(m), c, 0), c, 1), c, 2)[:n[0], :n[1], :n[2]].astype(F).copy()
    I = np.argwhere(np.abs(Dc.reshape(m)) < c * h * 1.5 + .006); off = np.stack(np.meshgrid(*[np.arange(c)] * 3, indexing='ij'), -1).reshape(-1, 3); J = (I[:, None] * c + off[None]).reshape(-1, 3); J = J[(J < n).all(1)]; P = (lo + J * h).astype(F)
    D[tuple(J.T)] = np.concatenate([fn(P[i:i + 100000]) for i in range(0, len(P), 100000)]) if len(P) else 0; S = D < 0
    if S[0].any() or S[-1].any() or S[:, 0].any() or S[:, -1].any() or S[:, :, 0].any() or S[:, :, -1].any(): print('   note: a part is cut by its box', lo, hi)
    acc, cnt = np.zeros((*(n - 1), 3), np.float64), np.zeros(n - 1)
    for d in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[d], b[d] = slice(0, -1), slice(1, None); A, B = D[tuple(a)], D[tuple(b)]
        I = np.argwhere((A < 0) != (B < 0)); t = A[tuple(I.T)] / (A[tuple(I.T)] - B[tuple(I.T)]); q = I.astype(np.float64); q[:, d] += t; o = [i for i in range(3) if i != d]
        for u in (0, 1):
            for w in (0, 1):
                c = I.copy(); c[:, o[0]] -= u; c[:, o[1]] -= w; ok = ((c >= 0) & (c < n - 1)).all(1); np.add.at(acc, tuple(c[ok].T), q[ok]); np.add.at(cnt, tuple(c[ok].T), 1)
    on = cnt > 0; idx = -np.ones(n - 1, int); idx[on] = np.arange(on.sum()); V = (acc[on] / cnt[on][:, None] * h + lo).astype(F); Q = []
    for d in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[d], b[d] = slice(0, -1), slice(1, None); I = np.argwhere(S[tuple(a)] != S[tuple(b)]); o = [(d + 1) % 3, (d + 2) % 3]
        ok = (I[:, o[0]] > 0) & (I[:, o[1]] > 0) & (I[:, o[0]] < n[o[0]] - 1) & (I[:, o[1]] < n[o[1]] - 1); I = I[ok]; c = []
        for u, w in ((1, 1), (0, 1), (0, 0), (1, 0)): e = I.copy(); e[:, o[0]] -= u; e[:, o[1]] -= w; c.append(idx[tuple(e.T)])
        q = np.stack(c, 1); inside = S[tuple(I.T)]; q[~inside] = q[~inside][:, ::-1]; Q.append(q)
    return V, np.vstack(Q)


def slope(fn, V, e=.0025):
    g = np.stack([fn(V + v3(*(e if i == j else 0 for j in range(3)))) - fn(V - v3(*(e if i == j else 0 for j in range(3)))) for i in range(3)], -1); return g / np.maximum(length(g), 1e-9)[:, None]


def settle(fn, V, n=3, cap=.006):
    for _ in range(n): V = V - slope(fn, V) * np.clip(fn(V), -cap, cap)[:, None]
    return V


def thin(V, Q, tris, weight=None):
    """Blender takes triangles away where they are missed the least."""
    me = bpy.data.meshes.new('tmp'); me.from_pydata(V.tolist(), [], Q.tolist()); ob = bpy.data.objects.new('tmp', me); bpy.context.scene.collection.objects.link(ob)
    now = sum(len(q) - 2 for q in Q); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / now)
    if weight is not None: g = ob.vertex_groups.new(name='w'); [g.add([i], float(w), 'REPLACE') for i, w in enumerate(np.clip(1.02 - weight, .06, 1))]; m.vertex_group = 'w'; m.vertex_group_factor = 1.0
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); e = ev.to_mesh(); e.calc_loop_triangles(); W = np.zeros(len(e.vertices) * 3, F); e.vertices.foreach_get('co', W); T = np.zeros(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', T)
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return W.reshape(-1, 3), T.reshape(-1, 3)


def near(T, n):
    """For every vertex the ones it is joined to, as an averaging step."""
    a = np.concatenate([T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]); b = np.concatenate([T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]); c = np.maximum(np.bincount(a, minlength=n), 1)[:, None]
    def step(W, k=.5): s = np.zeros_like(W); np.add.at(s, a, W[b]); return W * (1 - k) + s / c * k
    return step


def shade(world, V, N):
    """How open the space above a point is: 1 in the open, less in creases and under collars."""
    o = np.zeros(len(V), F); tot = 0
    for d, w in ((.006, 1.0), (.014, .9), (.03, .8), (.06, .6), (.11, .35)): o += w * np.clip((d - world(V + N * d)) / d, 0, 1); tot += w
    return np.clip(1 - o / tot * 1.25, .12, 1)


class Part:
    def __init__(self, name, fn, lo, hi, tris, slot, bones, h=.006, uv=None, tint=None, blush=None, hide=(), deep=.012, soft=2, focus=None, solid=True, eps=.0025):
        self.__dict__.update(locals())

    def build(self, world, covers):
        V, Q = nets(self.fn, self.lo, self.hi, self.h); V = settle(self.fn, V, 2)
        gone = np.zeros(len(V), bool)
        for c, more in covers: gone |= c(V) < -(self.deep + more)  # under other clothes or hair, never seen
        if gone.any():
            Q = Q[~gone[Q].all(1)]
            if not len(Q): return dict(name=self.name, V=np.zeros((0, 3), F), T=np.zeros((0, 3), int), N=np.zeros((0, 3), F), ao=np.zeros(0, F), W={}, uv=np.zeros((0, 3, 2), F), slot=self.slot, tint=np.zeros(0, F), blush=np.zeros(0, F))  # all of it is under something else
            keep = np.unique(Q); m = -np.ones(len(V), int); m[keep] = np.arange(len(keep)); V, Q = V[keep], m[Q]
        V, T = thin(V, Q, self.tris, self.focus(V) if self.focus else None); V = settle(self.fn, V, 2, .003); return self.finish(V, T, world)

    def finish(self, V, T, world, N=None):
        if N is None: N = slope(self.fn, V, self.eps)
        n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ok = length(n) > 1e-10; T = T[ok]
        ao = shade(world, V, N) if getattr(self, 'ao', None) is None else np.full(len(V), self.ao, F); step = near(T, len(V)); ao = step(ao[:, None], .35)[:, 0]
        W = self.bones(V)
        if self.soft: names = sorted(W); M = np.stack([W[k] for k in names], 1).astype(F); [M := step(M) for _ in range(self.soft)]; W = {k: M[:, i] for i, k in enumerate(names)}
        uv = self.uv(V, T) if self.uv else V[T][..., [0, 2]]
        return dict(name=self.name, V=V, T=T, N=N, ao=ao, W=W, uv=uv, slot=self.slot, tint=self.tint(V, N) if self.tint else np.ones(len(V), F), blush=self.blush(V, N) if self.blush else np.zeros(len(V), F))


class Shell(Part):
    """A part given as a ready mesh: eyes, lids, thin things. fn is only used to darken other parts and may be None."""
    def __init__(self, name, V, T, slot, bones, N=None, uv=None, tint=None, blush=None, soft=0):
        self.__dict__.update(name=name, slot=slot, bones=bones, uv=uv, tint=tint, blush=blush, soft=soft, fn=None, mesh=(np.array(V, F), np.array(T, int), None if N is None else np.array(N, F)), hide=(), solid=False)

    def build(self, world, covers):
        V, T, N = self.mesh
        if N is None:
            f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V); [np.add.at(N, T[:, i], f) for i in range(3)]; N = N / np.maximum(length(N), 1e-9)[:, None]
        return self.finish(V, T, world, N)


def tube(pts, radii, seg=6, n=5, flat=None, closed=False):
    """Mesh of a strand: for things too thin to sculpt (glasses, cords, lashes)."""
    C = curve(pts, n) if n > 1 else np.array(pts, F)
    if closed: C = C[:-1] if np.allclose(C[0], C[-1], atol=1e-5) else C
    m = len(C); R = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(radii)), radii); V, N, T, up = [], [], [], None
    for i in range(m):
        t = C[(i + 1) % m] - C[i - 1] if closed else C[min(i + 1, m - 1)] - C[max(i - 1, 0)]; t = t / np.sqrt(t @ t)
        if flat is not None: u = np.cross(t, v3(*flat[0]))
        elif up is None: u = np.cross(t, v3(0, 0, 1) if abs(t[2]) < .8 else v3(1, 0, 0))
        else: u = up - t * (up @ t)
        u = u / np.sqrt(u @ u); up = u; w = np.cross(t, u)
        for j in range(seg): a = j / seg * 2 * math.pi; d = u * math.cos(a) + w * math.sin(a) * (flat[1] if flat else 1); V.append(C[i] + d * R[i]); N.append(u * math.cos(a) * (flat[1] if flat else 1) + w * math.sin(a))
    for i in range(m if closed else m - 1):
        for j in range(seg): a, b, c, d = i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % m) * seg + (j + 1) % seg, ((i + 1) % m) * seg + j; T += [(a, b, c), (a, c, d)]
    if not closed:
        for i, s in ((0, -1), (m - 1, 1)):
            k = len(V); V.append(C[i]); t = (C[i] - C[i - 1]) if i else (C[0] - C[1]); N.append(t / np.sqrt(t @ t)); [T.append((k, i * seg + j, i * seg + (j + 1) % seg) if s > 0 else (k, i * seg + (j + 1) % seg, i * seg + j)) for j in range(seg)]
    N = np.array(N); return np.array(V, F), np.array(T, int), (N / length(N)[:, None]).astype(F)


def join(*ms):
    V, T, N, k = [], [], [], 0
    for v, t, n in ms: V.append(v); T.append(t + k); N.append(n); k += len(v)
    return np.vstack(V), np.vstack(T), np.vstack(N)
