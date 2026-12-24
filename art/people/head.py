"""Heads for a storybook: one soft form with full cheeks, eyes set into it, a small nose, a simple warm mouth. The numbers of each face are in cast.py.

What makes them friendly, and must stay: the iris is larger than the opening of the eye, so no white shows above or below it; lids are part
of the face; nose and mouth are hinted at and never modelled in detail; nothing on the skin shines.
"""
from rig import *

C = (0, .002, 1.535)
FACE = dict(w=1, long=1, jaw=1, chin=1, cheek=1, square=0, nose=1, nosew=1, nosey=0, bridge=0, ear=1, neck=1, age=0,
            eye=1, gap=1, eyez=-.012, open=1, sleepy=0, cat=2, happy=0, smile=.6, mouth=1, crook=0, lip=0, grin=0, shadow=0)


class Head:
    def __init__(self, **k):
        self.f = f = {**FACE, **k}; self.o = v3(*C); self.R = .0262 * f['eye']; x, z = .0435 * f['gap'], f['eyez']
        # The eyeball sits as deep as the face around it asks for.
        self.eye = None; self.ny = float(self.under(0, -.020 + f['nosey'])[1] - self.o[1]) + .003; s = self.under(x, z); self.eye = (x, float(s[1]) + self.R - .0070, float(self.o[2]) + z)

    def shape(self, q):
        """The plain form of the head, mirrored, before eyes and nose."""
        f = self.f; w, l = f['w'], f['long']
        e = egg(q, (0, .014, .036), (.123 * w, .134, .124)); e = smin(e, egg(q, (0, -.022, -.046 * l), (.099 * w * (.45 + .55 * f['jaw']), .095, .084 * l)), .07)
        e = smin(e, egg(q, (.051 * w, -.060, -.047 * l), (.044 * f['cheek'], .041 * f['cheek'], .036 * f['cheek'])), .055); e = smin(e, ball(q, (0, -.077, -.106 * l), .027 * f['chin']), .055)
        if f['square']: e = smin(e, rod(q, (.076 * w * f['jaw'], .000, -.066 * l), (.034 * f['jaw'], -.066, -.110 * l), .022 * f['square']), .05)
        return e

    def skin(self, P, bare=False):
        """bare: without eyes, for laying brows and mouths on."""
        f = self.f; p = P - self.o; q = p.copy(); q[..., 0] = np.abs(p[..., 0]); e = self.shape(q)
        n, nw = f['nose'], f['nosew']; s = -.020 + f['nosey']; y = getattr(self, 'ny', -.118)
        e = smin(e, strand(q, [(0, y + .012, .014), (0, y + .004 - f['bridge'], s + .018), (0, y - .009 * n, s)], [.006, .0080 + .001 * n, .0125 * (.45 + .55 * n)], 4), .016)  # a small nose
        e = smin(e, egg(q, (0, y - .011 * n, s - .001), (.0150 * nw * (.6 + .4 * n), .0120 * n, .0118 * (.5 + .5 * n))), .010)
        e = smin(e, self.ear(q, f['ear']), .012)
        nk = f['neck']; e = smin(e, smin(rod(P, (0, .020, 1.30), (0, .012, 1.44), .053 * nk, .049 * nk), egg(P, (0, .02, 1.29), (.075, .06, .03)), .03), .028)
        if bare or self.eye is None: return e
        c = v3(*self.eye); g = P * v3(1, 1, 1); g[..., 0] = np.abs(P[..., 0]); return smax(e, -(length(g - c) - self.R * 1.035), .005)

    def ear(self, q, s):
        t = turn(q, (.119 * self.f['w'], .016, -.018), 0, 0, 26); o = egg(t, (0, 0, 0), (.0115, .021 * s, .029 * s)); return smax(o, -egg(t, (.0115, -.002, .001), (.0075, .012 * s, .018 * s)), .008)

    def on(self, x, z, lift=0.0, y0=-.24):
        """The point of the face in front of (x, z), in head coordinates."""
        p = np.array([[x, y0, z]], F) + self.o
        for _ in range(80):
            d = self.skin(p, True) - lift
            if abs(d[0]) < 1e-4: break
            p[0, 1] += d[0] * .8
        return p[0]

    def under(self, x, z, lift=0.0):
        """The same, but the nose is not in the way."""
        q = np.array([[abs(x), -.24, z]], F)
        for _ in range(80):
            d = self.shape(q) - lift
            if abs(d[0]) < 1e-4: break
            q[0, 1] += d[0] * .8
        return v3(x, q[0, 1], z) + self.o

    def path(self, pts): return [tuple(self.under(x, z, l) - self.o) for x, z, l in pts]

    def mouth(self, u):
        """The line of the mouth, u from -1 to 1. Corners go up; crook lifts one side more."""
        f = self.f; a = np.abs(u); return u * .0265 * f['mouth'], -.0665 * f['long'] + f['smile'] * (.0125 * a ** 2.2 - .0035) + f['crook'] * .010 * np.clip(u, 0, 1) ** 1.6

    # ---------------------------------------------------------------- parts
    def parts(self, lash=1.0, wing=0.0, brow=None, blush=.7, stubble=0.0, freckles=0, tris=760, even=False):
        f, o, R = self.f, self.o, self.R; out = []; E = v3(*self.eye)
        def dusk(V): p = V - o; return 1 - f['shadow'] * smooth(-.060, .004, p[:, 2] + .25 * (p[:, 1] + .12)) * smooth(.03, -.03, p[:, 1])  # what a hat brim keeps in the dark

        def tint(V, N):
            p = V - o; X = np.abs(p[:, 0]); t = dusk(V)
            if stubble: q = p.copy(); q[:, 0] = X; t = t * (1 - stubble * .34 * smooth(.02, -.03, p[:, 2] + .050 - .55 * np.clip(X - .03, 0, 1)) * smooth(.03, -.02, p[:, 1]) * smooth(1.385, 1.41, V[:, 2] - V[:, 1] * .25))
            if freckles: h = p * 230; t = t * (1 - .17 * (np.sin(h[:, 0] * 1.7 + 1) * np.sin(h[:, 2] * 1.9) > .1) * np.exp(-((X - .050) ** 2 / .0009 + (p[:, 2] + .036) ** 2 / .0004)) * (p[:, 1] < -.05))
            return t

        def rosy(V, N):
            p = V - o; X = np.abs(p[:, 0]); b = np.exp(-((X - .066) ** 2 / .00085 + (p[:, 2] + .044) ** 2 / .00055)) * (p[:, 1] < -.02); b = b + .55 * np.exp(-(p[:, 0] ** 2 / .0003 + (p[:, 2] + .020 - f['nosey']) ** 2 / .00025)) * (p[:, 1] < -.118); b = b + .5 * smooth(.108, .128, X) * (np.abs(p[:, 1] - .016) < .04); return np.clip(b * blush, 0, 1)

        def front(V):
            p = V - o
            if even: return np.full(len(V), .7, F)
            return np.clip(.25 + .9 * smooth(.02, -.09, p[:, 1]) * smooth(-.17, -.12, p[:, 2]) * smooth(.12, .07, p[:, 2]), 0, 1)
        out.append(Part('skin', self.skin, (-.17, -.21, 1.27), (.17, .17, 1.72), tris, 'skin', head_w, .0055, tint=tint, blush=rosy, focus=front, soft=1, eps=.004))
        # Eyes. The shader draws iris, pupil and the one highlight.
        V_, T_, N_, U_ = [], [], [], []
        for s in (1, -1):
            c = E * v3(s, 1, 1); k0 = len(V_); V_.append(c + v3(0, -R, 0)); N_.append(v3(0, -1, 0)); U_.append((0, 0)); n = 12
            for a in (22, 44, 70):
                for i in range(n): b = 2 * math.pi * i / n; d = v3(math.sin(math.radians(a)) * math.cos(b), -math.cos(math.radians(a)), math.sin(math.radians(a)) * math.sin(b)); V_.append(c + d * R); N_.append(d); U_.append((a / 90 * math.cos(b), a / 90 * math.sin(b)))
            for i in range(n): T_.append((k0, k0 + 1 + i, k0 + 1 + (i + 1) % n))
            for j in range(2):
                for i in range(n): a, b, c_, d_ = k0 + 1 + j * n + i, k0 + 1 + j * n + (i + 1) % n, k0 + 1 + (j + 1) * n + (i + 1) % n, k0 + 1 + (j + 1) * n + i; T_ += [(a, d_, c_), (a, c_, b)]
        U = np.array(U_, F); e = Shell('eyes', V_, T_, 'eye', only('eyeL', 'eyeR'), N_, uv=lambda V, T: U[T], tint=lambda V, N: .35 + .65 * dusk(V)); e.ao = 1; out.append(e)
        # Lids: slices of a slightly larger ball. Their outer rows take the light like the cheek and brow they run into.
        lo, up, r = 30 * f['open'] - f['sleepy'] * 17, 27 * f['open'] - f['happy'] * 11, R * 1.07

        def rim(az, top, t): c = math.cos(math.radians(az)); return (lo if top else -up) * c ** .75 + f['cat'] * (t - .5) * 2 + (0 if top else f['happy'] * 5 * c)
        def lid(top, rows, cols=8):  # it turns on a hinge from corner to corner of the eye, so it is cut like an orange along that hinge
            V, T, N, t_ = [], [], [], []
            for s in (1, -1):
                k0 = len(V)
                for j in range(rows + 1):
                    for i in range(cols + 1): t = i / cols; az = mix(-74, 74, t); th = math.radians(mix(rim(az, top, t), 128 if top else -84, j / rows)); a = math.radians(az); d = v3(s * math.sin(a), -math.cos(a) * math.cos(th), math.cos(a) * math.sin(th)); V.append(E * v3(s, 1, 1) + d * r); N.append(d); t_.append(j / rows)
                for j in range(rows):
                    for i in range(cols): a, b, c, d = k0 + j * (cols + 1) + i, k0 + j * (cols + 1) + i + 1, k0 + (j + 1) * (cols + 1) + i + 1, k0 + (j + 1) * (cols + 1) + i; T += [(a, b, c), (a, c, d)]
            V, N, t_ = np.array(V, F), np.array(N, F), np.array(t_, F)[:, None]; T = np.array(T); away = (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * N[T].sum(1)).sum(1) < 0; T[away] = T[away][:, ::-1]; g = slope(lambda P: self.skin(P, True), V, .008); k = .45 + .55 * smooth(0, .6, t_); N = N * (1 - k) + g * k; return V, T, N / length(N)[:, None], t_[:, 0]
        for top, name, bones in ((True, 'lids', only('lidL', 'lidR')), (False, 'lower lids', only('head'))):
            V, T, N, t_ = lid(top, 4 if top else 3); p = Shell(name, V, T, 'skin', bones, N, tint=lambda V, N, t_=t_, top=top: tint(V, N) * (1 - (.07 if top else .02) * (1 - smooth(0, .5, t_))), blush=lambda V, N: np.full(len(V), .12, F) + rosy(V, N) * .8); p.ao = .97; out.append(p)
        # A lash line: soft and dark, a little heavier towards the outside.
        ps = []
        for i in range(8): t = i / 7; az = mix(-72, 76, t); el = math.radians(rim(az, True, t) + wing * max(0, t - .8) * 50); a = math.radians(az); ps.append(tuple(E + v3(math.sin(a), -math.cos(a) * math.cos(el), math.cos(a) * math.sin(el)) * r * 1.008))
        rr = np.array([.0006, .0015, .0020, .0024, .0012 + wing * .001]) * (.55 + lash * .45); V, T, N = join(tube(ps, rr, 3, 1), tube([flip(a) for a in ps], rr, 3, 1)); out.append(Shell('lashes', V, T, 'lash', only('lidL', 'lidR'), N))
        # Brows: one clear stroke each. They carry the mood.
        b = dict(h=.032, arch=.007, w=.0245, r=.0050, slant=0.0, other=0.0, inner=.0); b.update(brow or {}); L = []
        for s in (1, -1):
            pts = []
            for t in np.linspace(0, 1, 6): x = E[0] - b['w'] * .92 + 2 * b['w'] * t + b['inner']; pts.append(self.under(s * x, f['eyez'] + b['h'] + b['arch'] * math.sin(t * math.pi * .85) - .006 * t * t + b['slant'] * (t - .4) + (b['other'] if s < 0 else 0), .0022))
            L.append(tube(pts, np.array([.70, 1.0, 1.0, .85, .35]) * b['r'], 5, 1, flat=((0, 1, 0), .62)))
        V, T, N = join(*L); out.append(Shell('brows', V, T, 'brow', only('browL', 'browR'), N, tint=lambda V, N: dusk(V) * .5 + .5))
        # The mouth: a soft line that can open. The lower edge hangs on the jaw.
        u = np.linspace(-1, 1, 9); x, z = self.mouth(u); full = (1 - u ** 2) ** .5; op = (f['grin'] * .013 + .0005) * full; q = lambda dz, lift: np.array([self.under(float(a), float(c), lift) for a, c in zip(x, z + dz)])
        jawed = lambda P: tidy(dict(jaw=np.interp(np.abs(P[:, 0]), [.010, .0265 * f['mouth']], [1, .15]), head=np.interp(np.abs(P[:, 0]), [.010, .0265 * f['mouth']], [0, .85])))
        th = .0015 + .0006 * full; out.append(Shell('upper lip', *(lambda m: (m[0], m[1]))(tube(q(0, .0006), th + f['lip'] * .0021 * full, 4, 1, flat=((0, 0, 1), .8))), 'lips', only('head'))); out.append(Shell('lower lip', *(lambda m: (m[0], m[1]))(tube(q(-op - f['lip'] * .0030 * full, .0004), th + f['lip'] * .0030 * full, 4, 1, flat=((0, 0, 1), .8))), 'lips', jawed))
        k = len(u); Vm = np.vstack([q(0, .0009), q(-op, .0009)]); Tm = [t for i in range(k - 1) for t in ((i, i + 1, k + i + 1), (i, k + i + 1, k + i))]; Nm = np.tile(v3(0, -1, 0), (2 * k, 1)); lw = jawed(Vm); wj = np.r_[np.zeros(k), lw['jaw'][k:]].astype(F); out.append(Shell('mouth', Vm, Tm, 'mouth', lambda P: dict(head=1 - wj, jaw=wj), Nm))
        if f['grin']: h = np.minimum(op * .62, .0062); Vt = np.vstack([q(0, .0016)[1:-1], q(-h, .0016)[1:-1]]); k2 = k - 2; Tt = [t for i in range(k2 - 1) for t in ((i, i + 1, k2 + i + 1), (i, k2 + i + 1, k2 + i))]; out.append(Shell('teeth', Vt, Tt, 'teeth', only('head'), np.tile(v3(0, -1, 0), (2 * k2, 1))))
        return out

    def scalp(self, grow=.0):
        """Skull plus a bit: what hair and hats sit on."""
        w = self.f['w']; o = self.o; return lambda P: egg(P - o, (0, .016, .038), (.125 * w + grow, .137 + grow, .126 + grow))


def glasses(H, w=.030, h=.024, r=.0020, square=.0, low=-.002):
    """Frames that rest on the nose, with arms to the ears."""
    n, ms, E = 14, [], H.eye; yy = E[1] - H.R * 1.075 - .0075
    # They stand clear of cheek and lid all the way round.
    rim = [(E[0] + w * math.cos(a), E[2] - float(H.o[2]) + low + h * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 16)]; yy = max(yy - .017, min(yy, min(float(H.on(x, z)[1]) for x, z in rim) - .0035))
    for s in (1, -1):
        pts = []
        for i in range(n + 1): a = 2 * math.pi * i / n; ca, sa = math.cos(a), math.sin(a); e = 2 + square * 5; k = 1 / (abs(ca) ** e + abs(sa) ** e) ** (1 / e); x = ca * w * k; pts.append((s * (E[0] + x), yy + .012 * max(0, x / w) ** 2, E[2] + low + sa * h * k))
        ms.append(tube(pts, [r, r], 4, 1, closed=True)); e = (s * (E[0] + w), yy + .012, E[2] + low + h * .3); ms.append(tube([e, (s * .095 * H.f['w'], yy + .040, e[2] + .003), (s * .119 * H.f['w'], -.012, e[2] + .002)], [r * .9, r * .8], 3, 2))
    ms.append(tube([(E[0] - w, yy + .001, E[2] + low + h * .25), (0, yy - .003, E[2] + low + h * .45), (-E[0] + w, yy + .001, E[2] + low + h * .25)], [r, r], 4, 3)); V, T, N = join(*ms); return Shell('glasses', V, T, 'frame', only('head'), N)
