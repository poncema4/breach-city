"""Bodies, hands, shoes and clothes. Clothes are lifted off the body, cut to shape and given folds."""
from rig import *
from rig import B as BONES

SHAPE = dict(sh=1, chest=1, waist=1, belly=0, hip=1, bust=0, depth=1, arm=1, leg=1, stoop=0)
M = lambda P: np.abs(P) * v3(1, 0, 0) + P * v3(0, 1, 1)  # mirrored


def poly(x, z, pts):
    """Distance to a flat outline, negative inside."""
    p = np.stack([x, z], -1); n = len(pts); d = np.full(x.shape, 9., F); s = np.ones(x.shape, F)
    for i in range(n):
        a, b = np.array(pts[i], F), np.array(pts[i - 1], F); e, w = b - a, p - a; t = np.clip(w @ e / (e @ e), 0, 1); q = w - t[..., None] * e; d = np.minimum(d, np.hypot(q[..., 0], q[..., 1]))
        c1, c2, c3 = p[..., 1] >= a[1], p[..., 1] < b[1], e[0] * w[..., 1] > e[1] * w[..., 0]; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return d * s


class Body:
    def __init__(self, **k): self.s = {**SHAPE, **k}

    def torso(self, P):
        s = self.s; q = M(P); d = s['depth']
        e = egg(q, (0, .012, 1.17), (.142 * s['chest'], .102 * d, .165)); e = smin(e, rod(q, (0, .014, 1.268), (.128 * s['sh'], .012, 1.268), .058, .050), .07)
        e = smin(e, rod(q, (0, .022, 1.325), (.12 * s['sh'], .014, 1.280), .046, .034), .04); e = smin(e, egg(q, (0, .004, 1.02), (.122 * s['waist'], .094 * d * (1 + (s['waist'] - 1) * .6), .125)), .07)
        e = smin(e, egg(q, (0, .012, .905), (.138 * s['hip'], .108 * d, .115)), .07)
        if s['belly']: e = smin(e, egg(q, (0, -.045 - .02 * s['belly'], 1.0), (.112 + .02 * s['belly'], .085 + .03 * s['belly'], .115)), .07)
        if s['bust']: e = smin(e, egg(q, (.058, -.066 - .012 * s['bust'], 1.165), (.056 * s['bust'], .050 * s['bust'], .058 * s['bust']), 0, 0, 12), .045)
        return e

    def arms(self, P, r0=.050, r1=.041, r2=.034, k=.05):
        s = self.s['arm']; q = M(P); return smin(rod(q, (SH[0] - .004, SH[1], SH[2] - .014), EL, r0 * s, r1 * s), rod(q, EL, WR, r1 * s, r2 * s), .02)

    def legs(self, P, r0=.082, r1=.058, r2=.047, flare=0.0):
        s = self.s['leg']; q = M(P); a = smin(rod(q, (HIP[0] * .98, .006, .86), KNEE, r0 * s, r1 * s * .97), egg(q, (.094, -.018, .70), (r0 * .92 * s, r0 * .98 * s, .15)), .05); b = rod(q, KNEE, (ANK[0], ANK[1] + .002, .055), r1 * s, r2 * s + flare); return smin(smin(a, b, .03), egg(q, (.093, .012, .345), ((r1 + .004) * s, (r1 + .010) * s, .11)), .04)

    # ---------------------------------------------------------------- folds
    def folds(self, P, amp=1.0, seed=0, waist=.95, arms=1.0):
        q = M(P); sd = np.sign(P[..., 0]); a, b = v3(*SH), v3(*EL); ax = (b - a) / np.sqrt((b - a) @ (b - a)); L = .235
        s = (q - a) @ ax; low = (q - v3(*EL)) @ v3(*FORE); al = np.where(low > 0, L + low, np.minimum(s, L)); ph = np.arctan2(q[..., 1] - .0, q[..., 0] - np.interp(al, [0, L, .45], [SH[0], EL[0], WR[0]]))
        near_arm = smooth(.01, -.04, np.minimum(rod(q, a, b, .05), rod(q, b, WR, .045)) - .02) * smooth(.12, .2, q[..., 0]); f = np.exp(-((al - L) / .075) ** 2) + .75 * np.exp(-((al - .40) / .05) ** 2) + .35 * np.exp(-((al - .06) / .05) ** 2)
        f = f * np.sin(al * 88 + 1.3 * np.sin(ph + seed) + seed * 2 + sd * .8) * .0062 * near_arm * arms
        body = 1 - near_arm; z, x, y = P[..., 2], P[..., 0], P[..., 1]
        w = np.exp(-((z - waist) / .05) ** 2) * np.sin(z * 120 + 1.7 * np.sin(x * 16 + seed) + y * 14) * .0056 + np.exp(-((z - 1.09) / .06) ** 2) * np.sin((z - sd * x * .55) * 95 + seed) * .0044 * smooth(.02, .10, q[..., 0])
        w = w + smooth(1.10, 1.2, z) * (1 - smooth(1.24, 1.29, z)) * smooth(.06, .13, q[..., 0]) * np.sin((q[..., 0] * .8 + z * .5) * 110) * .0045
        return (f + w * body + grid(P, 26, seed) * .0012) * amp

    def leg_folds(self, P, amp=1.0, seed=0):
        q = M(P); z = P[..., 2]; sd = np.sign(P[..., 0]); a = np.arctan2(q[..., 1], q[..., 0] - .09)
        k = np.exp(-((z - .455) / .055) ** 2) * .9 + np.exp(-((z - .11) / .05) ** 2) * 1.25 + np.exp(-((z - .80) / .05) ** 2) * .7
        return (k * np.sin(z * 100 + 1.4 * np.sin(a + seed + sd) + sd) * .0068 + grid(P, 22, seed + 3) * .0014) * amp


# -------------------------------------------------------------------- how clothes get their patterns: meters across and along

def cloth_uv(V, T):
    """Corner coordinates in meters: round the body or the arm, and along it. Seams run down the back and the inside of the arm."""
    q = M(V); arm = np.minimum(rod(q, SH, EL, .045), rod(q, EL, WR, .04)) < .022; arm &= q[:, 0] > .165; at = arm[T].mean(1) > .5; C_ = V[T]; Q = q[T]; out = np.zeros((*T.shape, 2), F)
    a = np.arctan2(C_[..., 0], -(C_[..., 1] - .012)); lo = a.max(1) - a.min(1) > math.pi; a = np.where(lo[:, None] & (a < 0), a + 2 * math.pi, a); out[..., 0], out[..., 1] = a * .135, C_[..., 2]
    ax = v3(*EL) - v3(*SH); L = np.sqrt(ax @ ax); ax /= L; s = (Q - v3(*SH)) @ ax; lw = (Q - v3(*EL)) @ v3(*FORE); al = np.where(lw > 0, L + lw, s); mid = np.where((lw > 0)[..., None], v3(*EL) + v3(*FORE) * lw[..., None], v3(*SH) + ax * s[..., None]); r = Q - mid; ua = np.arctan2(-r[..., 1], r[..., 0] * .85 + r[..., 2] * .5)
    lo = ua.max(1) - ua.min(1) > math.pi; ua = np.where(lo[:, None] & (ua < 0), ua + 2 * math.pi, ua); out[at, :, 0], out[at, :, 1] = (ua * .055)[at], (1.285 - al)[at]; return out


def leg_uv(V, T):
    C_ = V[T]; side = np.sign(C_[..., 0].mean(1))[:, None]; x = C_[..., 0] * side - .088; a = np.arctan2(x, -C_[..., 1]); lo = a.max(1) - a.min(1) > math.pi; a = np.where(lo[:, None] & (a < 0), a + 2 * math.pi, a); return np.stack([a * .07, C_[..., 2]], -1).astype(F)


# -------------------------------------------------------------------- garments. Each returns (field, helper) and is turned into a Part in cast.py

def cut_low(P, d, z, r=.006): return smax(d, z - P[..., 2], r)
def cut_high(P, d, z, r=.006): return smax(d, P[..., 2] - z, r)
def front(P): return P[..., 1] < .02
def patch(P, base, lift, mask, r=.0035):
    """A piece sewn onto a garment: follows it, stands off by lift, ends at the outline."""
    return smax(base - lift, mask, r)


def neck_hole(P, d, drop=.0, r=.060, z=1.335):
    """Opening for the neck, lower at the front."""
    q = P - v3(0, .012, z); t = q[..., 2] - q[..., 1] * .35 * 1.0 + drop * smooth(.0, -.08, q[..., 1]); return smax(d, -(np.maximum(np.hypot(q[..., 0], q[..., 1] * 1.05) - r, -t)), .008)


def collar(P, spread=.020, long=.040, r=1.0, lift=0.0, z0=1.352, up=0.0):
    """Shirt collar: a stand round the neck with two points turned down at the front."""
    q = P - v3(0, .008, 0); X, z = np.abs(q[..., 0]), q[..., 2]; f = smooth(.01, -.06, q[..., 1]); top = z0 + .018 * smooth(-.05, .06, q[..., 1]); cone = np.hypot(q[..., 0] * .97, q[..., 1]) - (np.interp(z, [1.27, 1.31, 1.345, 1.40], [.112, .082, .0655, .060]).astype(F) * r + lift)
    d = np.abs(cone) - .0056; d = smax(d, z - top - up, .005); low = 1.322 - long * f * smooth(.0, .034, X) ; d = smax(d, low - z, .004); gap = .004 + spread * smooth(1.35, 1.27, z) ; return np.where(q[..., 1] < 0, smax(d, gap - X, .004), d)


def hand_field(P, relax=1.0, glove=0.0):
    q = M(P) - v3(*WR); a, s, n = q @ v3(*FORE), q @ v3(*HS), q @ v3(*HN); p = np.stack([a, s, n], -1)
    e = brick(p, (.045, .001, 0), (.040, .032, .0135), .013); e = smin(e, rod(p, (-.03, 0, 0), (.02, 0, 0), .024, .023), .02); e = smin(e, egg(p, (.030, .022, .009), (.030, .017, .014)), .012)  # palm, wrist, ball of the thumb
    for i, (y, L, r) in enumerate(((.0245, .064, .0093), (.0082, .072, .0098), (-.0082, .067, .0094), (-.0235, .053, .0083))):
        c = .006 + .003 * i * relax; pts = [(.072, y, .001), (.072 + L * .5, y * 1.05, .001 + c * .6), (.072 + L, y * 1.02, .003 + c * 2.0)]; e = smin(e, strand(p, pts, [r * 1.05, r, r * .86], 3), .0055)
    e = smin(e, strand(p, [(.016, .024, .006), (.050, .044, .016), (.086, .050, .024)], [.0135, .0112, .0090], 3), .010); return e - glove


def nails(P): return None


def shoe_field(P, kind='derby'):
    q = M(P); q = turn(q, (ANK[0], ANK[1], 0), 0, 0, 4); y = q[..., 1]
    up = smin(egg(q, (.002, -.095, .036), (.045, .095, .038)), egg(q, (0, -.005, .048), (.038, .050, .042)), .03); up = smin(up, rod(q, (0, .0, .05), (0, .006, .098), .038, .037), .02); up = smax(up, .012 - q[..., 2], .004); w = .043 - .006 * smooth(-.09, .0, y) - .010 * smooth(-.12, -.19, y)
    sole = smax(smax(np.hypot(np.maximum(np.abs(q[..., 0] - .001) - w + .02, 0), 0) - .02, np.maximum(y - .050, -.196 - y), .035), np.abs(q[..., 2] - .011) - (.0115), .004)
    if kind == 'heel': up = smax(up, q[..., 2] - .075 - .02 * smooth(-.03, .03, y), .006); up = smax(up, -egg(q, (0, -.045, .085), (.030, .058, .042)), .008)
    if kind == 'boot': up = smin(up, rod(q, (0, .004, .08), (0, .012, .230), .049, .066), .015); up = smax(up, q[..., 2] - .182, .003); sole = sole - .004
    if kind == 'sneaker': sole = sole - .004; up = up - .003
    return up, sole
