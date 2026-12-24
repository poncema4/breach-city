"""Who is who. Shapes only; the colors are in src/city/people-cast.ts, so one person can also be a stranger with other colors."""
from figure import *

CAST = {}
def person(fn): CAST[fn.__name__] = fn; return fn
def line(*zx): z, x = zip(*zx); return lambda q: np.interp(q, z, x)


def locks(q, L, k=.005, n=5, flat=None):
    d = None
    for pts, r in L: e = strand(q, pts, r, n, flat); d = e if d is None else smin(d, e, k)
    return d
def both(L): return L + [([flip(p) for p in pts], r) for pts, r in L]
def curls(q, pts, k=.008): d = None; return __import__('functools').reduce(lambda a, b: smin(a, b, k), (egg(q, c, (r, r, r * .92)) for c, r in pts))


# -------------------------------------------------------------------- things several people wear

def lapels(p, op, top=1.31, low=1.05, wide=.050, notch=True, lift=.0055, slot='trim', tris=200):
    """Turned-back front edges, wider at the chest, with a notch."""
    def m(X, z):
        o = op(z); t = np.clip((z - low) / (top - low), 0, 1); w = wide * np.minimum(t * 1.9, 1) * (1 - .18 * smooth(.86, 1, t)); d = np.maximum(X - o - w, o - .002 - X); d = np.maximum(d, np.maximum(z - top, low - z))
        return np.maximum(d, -(np.maximum(np.abs(z - (top - .055) - (X - o - w) * .35) - .0055, o + w * .50 - X))) if notch else d
    p.sewn('lapels', p.over_base, m, lift, slot, tris, (-.17, -.27, low - .02), (.17, .03, top + .03), h=.0045, r=.003); return p


def tie(p, end=.985, w=.021, tris=130, slot='accent', hide=('over',)):
    b = p.base; p.sewn('tie', b, lambda X, z: np.maximum(np.maximum(X - np.interp(z, [end, end + .03, 1.295], [.001, w, .010]), z - 1.30), end - z), .008, slot, tris - 50, (-.05, -.27, end - .02), (.05, 0, 1.31), h=.0045, hide=hide)
    p.add('knot', lambda P: egg(P, (0, -.0835 * p.Bd.s['depth'] ** .3, 1.312), (.0155, .012, .017)), (-.03, -.13, 1.27), (.03, -.04, 1.35), 50, slot, head_or_chest, .004, uv=cloth_uv); return p


def bow(p, z=1.312, y=-.090, s=1.0, slot='accent', tris=150, droop=.0):
    def f(P): q = M(P) - v3(0, y, z); e = egg(q, (.030 * s, 0, -droop), (.027 * s, .010, .0175 * s), 0, 0, 12); e = smax(e, -egg(q, (.034 * s, -.013, 0), (.014, .006, .003)), .006); return smin(e, egg(q, (0, -.004, 0), (.0095, .010, .0115)), .004)
    p.add('bow', f, (-.08 * s - .01, y - .05, z - .05), (.08 * s + .01, y + .05, z + .05), tris, slot, head_or_chest, .004); return p


def vest_hiviz(p, tris=560):
    """A bright safety vest with two bands round the body and two over the shoulders."""
    op = line((.8, -.030), (1.06, -.020), (1.13, .010), (1.28, .040)); p.jacket(.035, .84, op, tris, .35, sleeves=False, slot='vest', name='vest', drop=.045); b = p.vest_base
    band = lambda X, z: np.minimum(np.minimum(np.abs(z - .925) - .0165, np.abs(z - 1.045) - .0165), np.maximum(np.abs(X - .092) - .0155, 1.045 - z)); cut = lambda X, z: np.maximum(band(X, z), op(z) + .004 - X)
    p.add('strips', lambda P: smax(patch(P, p.get('vest').fn(P), .0070, cut(np.abs(P[..., 0]), P[..., 2]), .0025), -armhole(P), .003), (-.24, -.27, .88), (.24, .2, 1.40), 330, 'strip', p.torso_w, .0055)
    p.sewn('zip', b, lambda X, z: np.maximum(X - .0045, np.maximum(z - 1.105, .845 - z)), .009, 'strap', 60, (-.03, -.28, .83), (.03, .02, 1.12), h=.004)
    p.sewn('pockets', b, [(.045, .955), (.115, .955), (.115, 1.015), (.045, 1.015)], .006, 'vest', 90, (-.16, -.28, .93), (.16, .02, 1.04)); p.sewn('pass', b, [(.060, 1.085), (.108, 1.085), (.108, 1.15), (.060, 1.15)], .0150, 'badge', 44, (.02, -.28, 1.06), (.14, 0, 1.17), mirror=False); p.sewn('pass ink', b, [(.070, 1.112), (.098, 1.112), (.098, 1.142), (.070, 1.142)], .0178, 'ink', 30, (.03, -.28, 1.09), (.13, 0, 1.16), mirror=False); return p


def helmet(p, tris=420, tip=4, strap=True):
    o = p.H.o
    def f(P):
        q = turn(P, tuple(o + v3(0, .008, .062)), tip); e = egg(q, (0, .006, .004), (.150, .168, .126)); e = smin(e, np.maximum(rod(M(q) * v3(1, 1, 1), (0, -.115, .088), (0, .10, .106), .022), -1), .02); e = smin(e, rod(M(q), (.052, -.10, .092), (.056, .09, .10), .012), .014); e = smax(e, -.004 - q[..., 2], .006)
        brim = smax(np.hypot(q[..., 0] / .158, (q[..., 1] + .022) / .196) * .17 - .17, np.abs(q[..., 2] - .002 + .10 * np.clip(-q[..., 1] - .10, 0, 1) ** 1.2) - .0052, .005); return smin(e, brim, .010)
    p.add('helmet', f, (-.19, -.27, 1.52), (.19, .22, 1.80), tris, 'helmet', only('head'), .006); p.get('skin').hide += ('helmet',)
    w = p.H.f['w']; j = float(p.H.shape(np.array([[0, -.05, -.20]], F))[0]) - .20
    if strap: V, T, N = join(*[tube([(s * .133 * w, -.018, 1.575), (s * .131 * w, -.030, 1.49), (s * .088 * w, -.058, 1.535 + j + .022), (0, -.064, 1.535 + j - .004)], [.0034, .0034], 3, 2, flat=((0, 1, 0), 1)) for s in (1, -1)]); p.parts.append(Shell('chin strap', V, T, 'strap', lambda P: tidy(dict(head=smooth(1.41, 1.47, P[:, 2]), jaw=1 - smooth(1.41, 1.47, P[:, 2]))), N))
    p.sewn('crest', f, lambda X, z: np.hypot(X, z - 1.664) - .019, .0032, 'badge', 60, (-.04, -.24, 1.62), (.04, 0, 1.71), bones=only('head'), h=.004, r=.002); return p


def moustache(p, L, k=.006, tris=150, slot='hair'): p.hair(lambda q: locks(M(q), L, k), tris, (-.09, -.2, 1.40), (.09, -.08, 1.53), .0035, name='moustache', slot=slot, eps=.0015); return p
def earrings(p, r=.012, drop=.0, y=.010): V, T, N = join(*[tube([(s * .128 * p.H.f['w'], y + r * math.cos(a), 1.482 - r - drop + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 8)], [.0028] * 2, 3, 1, closed=True) for s in (1, -1)]); p.parts.append(Shell('earrings', V, T, 'metal', only('head'), N)); return p
def turtleneck(p, slot='top', r=1.0, tris=150, top=1.385): p.add('neckline', lambda P: smax(np.abs(np.hypot(P[..., 0], P[..., 1] - .014 + .02 * (P[..., 2] - 1.33)) - np.interp(P[..., 2], [1.30, 1.345, 1.40], [.078, .066, .062]).astype(F) * r) - .0055, np.maximum(P[..., 2] - top - P[..., 1] * .25, (1.316 + .012 * smooth(-.02, .06, P[..., 1])) - P[..., 2]), .005), (-.13, -.13, 1.25), (.13, .13, 1.43), tris, slot, lambda P: tidy(dict(chest=1 - smooth(1.31, 1.36, P[:, 2]), neck=smooth(1.31, 1.36, P[:, 2]))), .004, uv=cloth_uv); return p


def full_beard(H, thick=.010, low=.008, mo=1.0, rough=.0):
    """A soft beard from ear to ear with the mouth left free, and a moustache over it."""
    f = H.f; mz = -.0665 * f['long']; M_ = H.path([(0, mz + .0165, .002), (.014, mz + .0155, .003), (.029, mz + .0085, .002), (.040, mz - .008, .001)])
    def fn(q):
        X = np.abs(q[..., 0]); s = H.skin(q + H.o, True); top = np.interp(X, [0, .030, .055, .085, .108, .13], [mz + .004, mz + .003, mz - .004, -.066, -.036, -.012]).astype(F); m = np.maximum(q[..., 2] - top, q[..., 1] - np.interp(q[..., 2], [-.17, -.06, .02], [-.030, .000, .008])); m = smax(m, -.128 * f['long'] - low - q[..., 2] + .35 * np.maximum(q[..., 1] + .075, 0), .012)
        m = smax(m, -egg(q, (0, -.12, mz - .002 - .006 * f['grin']), (.031 * f['mouth'], .08, .0066 + .0100 * f['grin'])), .005); e = smax(s - thick - low * smooth(mz - .01, mz - .06, q[..., 2]) - .0012 * np.sin(np.arctan2(X, -q[..., 1]) * 22 + q[..., 2] * 30), m, .012)
        return smin(e, strand(M(q), M_, [.0066 * mo, .0078 * mo, .0072 * mo, .0045], 4), .006) - (grid(q, 150) * rough if rough else 0)
    return fn


# -------------------------------------------------------------------- the office

@person
def nadia():
    """Accounts payable. Careful and warm: auburn waves with a side parting, glasses, teal cardigan over a dotted blouse."""
    p = Person('nadia', dict(w=.98, jaw=.92, chin=.92, cheek=1.06, nose=.86, nosew=.95, eye=1.10, cat=3, happy=.25, smile=.85, ear=.9, neck=.84), dict(sh=.86, chest=.92, waist=.84, hip=1.02, bust=.86, arm=.88, leg=.92), dict(lash=1.5, wing=.3, brow=dict(h=.037, arch=.008, r=.0040, slant=-.003), blush=.9)); W = []
    for i in range(6): t = i / 5; W.append(([(.036, -.075 + t * .11, .163 - t * .004), (-.036, -.118 + t * .15, .132 + t * .015), (-.102, -.100 + t * .165, .062), (-.134, -.058 + t * .150, -.022), (-.122, -.062 + t * .150, -.080), (-.136 + .008 * (i % 2), -.066 + t * .155, -.118 - .006 * (i % 2))], [.012, .028, .032, .031, .027, .014]))
    for i in range(5): t = i / 4; W.append(([(.040, -.070 + t * .11, .163 - t * .004), (.088, -.098 + t * .13, .118 + t * .01), (.130, -.066 + t * .13, .030), (.134, -.044 + t * .125, -.040), (.118, -.056 + t * .12, -.085), (.134 - .006 * (i % 2), -.062 + t * .125, -.116 - .006 * (i % 2))], [.010, .025, .031, .030, .026, .014]))
    for x in (-.085, -.045, 0, .045, .085): W.append(([(x * .4, .05, .165), (x * 1.05, .145, .090), (x * 1.25, .160, -.01), (x * 1.15, .128, -.080), (x * 1.2, .134, -.122)], [.02, .034, .034, .029, .014]))
    p.hair(lambda q: smin(p.cap(q, .008, ((.006, -.165, -.022), (.094, .100, .138)), -.05), locks(q, W, .010), .014), 640); p.parts.append(glasses(p.H, .034, .030, .0021, .12, -.002)); p.hands(400); p.shirt(.009, .945, 300, cuff=False, sleeve=.35, spread=.022, long=.05)
    op = line((.8, .034), (.98, .020), (1.10, .036), (1.30, .060)); p.jacket(.021, .83, op, 860, .9, (.060, .052, .045), .94); p.trousers(520, r=(.082, .055, .047), hide=('over',)); p.shoes('heel', 300)
    p.sewn('band', p.over_base, lambda X, z: np.abs(X - op(z) - .009) - .0095, .0045, 'trim', 150, (-.12, -.26, .82), (.12, .02, 1.335), h=.0045); p.sewn('pockets', p.over_base, [(.055, .850), (.128, .850), (.128, .918), (.055, .918)], .0045, 'over', 80, (-.17, -.26, .82), (.17, .05, .95)); p.lanyard(p.base, 1.06, 200, hide=('over',)); return p


@person
def margot():
    """Head of finance. Short sentences, straight back: a sleek silver bob, navy blazer with sharp lapels over a roll neck, gold at the ears."""
    p = Person('margot', dict(w=.93, long=1.10, jaw=.86, chin=.84, cheek=.98, nose=1.25, nosew=.80, nosey=-.003, bridge=.004, eye=1.0, sleepy=.42, cat=4, smile=.45, crook=.35, mouth=.92, lip=.55, ear=.9, neck=.80, age=.5), dict(sh=.92, chest=.90, waist=.80, hip=.96, bust=.72, arm=.88, leg=.92), dict(lash=1.5, wing=.5, brow=dict(h=.036, arch=.012, r=.0036, slant=.004, other=.004), blush=.5)); L = []
    for i in range(6): t = i / 5; L.append(([(.030, -.072 + t * .11, .166), (-.040, -.112 + t * .14, .138), (-.104, -.092 + t * .155, .066), (-.136, -.056 + t * .145, -.020), (-.134, -.056 + t * .150, -.085), (-.112, -.066 + t * .150, -.128)], [.013, .027, .031, .031, .030, .016]))
    for i in range(6): t = i / 5; L.append(([(.036, -.070 + t * .11, .166), (.088, -.094 + t * .13, .122), (.130, -.064 + t * .135, .036), (.140, -.046 + t * .135, -.040), (.134, -.054 + t * .145, -.090), (.112, -.066 + t * .145, -.128)], [.012, .025, .030, .031, .029, .016]))
    for x in (-.085, -.04, .005, .05, .09): L.append(([(x * .4, .05, .166), (x * 1.05, .146, .088), (x * 1.18, .160, -.02), (x * 1.1, .130, -.110)], [.02, .034, .036, .018]))
    p.hair(lambda q: smin(p.cap(q, .010, ((.004, -.165, -.022), (.097, .100, .138)), -.06), locks(q, L, .009), .012), 660); p.hands(400); p.shirt(.008, .945, 240, .8, cuff=False, collar_=False, buttons=False, sleeve=.35); turtleneck(p, 'collar', .94)
    op = line((.78, .030), (.95, .004), (1.02, .004), (1.29, .062)); p.jacket(.023, .79, op, 860, .75, (.060, .052, .044), .97, waist=-.004); lapels(p, op, 1.305, 1.02, .052, slot='over'); p.trousers(520, r=(.084, .064, .058), flare=.014, hide=('over',), end=.03); p.shoes('heel', 260)
    p.dots('coat buttons', p.over_base, [(.026, .985), (.028, .925)], .0085, .007, 'metal', mirror=True); p.sewn('pocket flaps', p.over_base, [(.062, .888), (.130, .894), (.130, .912), (.062, .906)], .0055, 'over', 80, (-.17, -.26, .87), (.17, .05, .93)); p.sewn('silk', p.over_base, [(.068, 1.150), (.104, 1.155), (.098, 1.182), (.088, 1.168), (.078, 1.186)], .008, 'accent', 50, (.05, -.26, 1.13), (.12, .0, 1.20), mirror=False); earrings(p, .009); return p


@person
def ruben():
    """Runs the servers. Broad, close-cropped, unhurried: square glasses, open hoodie over a T-shirt, sneakers."""
    p = Person('ruben', dict(w=1.07, long=1.0, jaw=1.12, chin=1.06, cheek=1.12, nose=1.15, nosew=1.65, eye=1.0, sleepy=.30, happy=.35, cat=0, smile=.7, neck=1.08), dict(sh=1.07, chest=1.08, waist=1.10, belly=.5, hip=1.03, arm=1.08, leg=1.04), dict(lash=.7, brow=dict(h=.032, arch=.005, r=.0062, w=.026, slant=-.003), blush=.6, stubble=.35)); H = p.H
    p.hair(lambda q: p.cap(q, .012, ((0, -.160, -.018), (.099, .088, .136)), -.05, .006) + np.interp(q[..., 2], [0, .06, .13], [.010, .006, 0]).astype(F) - grid(q, 170) * .0018, 460, eps=.002)
    p.parts.append(glasses(H, .034, .027, .0026, .45, -.003)); p.hands(400); p.shirt(.009, .945, 220, cuff=False, collar_=False, buttons=False, sleeve=.10)
    op = line((.8, .050), (.95, .042), (1.10, .050), (1.22, .066), (1.30, .080)); p.jacket(.031, .85, op, 860, 1.15, (.067, .059, .050), .93, waist=.004)
    p.add('hood', lambda P: smin(strand(M(P), [(.074, -.080, 1.270), (.098, -.020, 1.320), (.078, .070, 1.340), (0, .112, 1.325)], [.014, .025, .034, .038], 5), egg(P, (0, .110, 1.265), (.092, .045, .085)), .03) - grid(P, 45) * .003, (-.17, -.15, 1.14), (.17, .21, 1.43), 280, 'over', only('chest'), .006, uv=cloth_uv)
    b = p.over_base; p.sewn('zip', b, lambda X, z: np.abs(X - op(z) - .004) - .0045, .0035, 'metal', 90, (-.12, -.27, .84), (.12, .02, 1.30), h=.004); p.sewn('pockets', b, [(.052, .885), (.140, .885), (.140, .925), (.110, .985), (.052, .985)], .005, 'over', 90, (-.19, -.27, .86), (.19, .05, 1.0))
    p.add('ribs', lambda P: smax(np.abs(rod(M(P), EL, WR, .066, .0555)) - .007, np.abs((M(P) - v3(*EL)) @ v3(*FORE) - .190) - .018, .004), (-.52, -.12, .8), (.52, .12, 1.05), 130, 'trim', p.torso_w, .0045, uv=cloth_uv)
    for s, x in ((1, 'cordL'), (-1, 'cordR')): V, T, N = tube([(s * .070, -.098, 1.262), (s * .062, -.142, 1.20), (s * .058, -.150, 1.135)], [.0034, .0034, .0040], 4, 2); p.parts.append(Shell(x, V, T, 'trim', only('chest'), N))
    p.trousers(520, r=(.090, .064, .056), hide=('over',)); p.shoes('sneaker', 320); p.lanyard(p.base, 1.09, 190, hide=('over',)); return p


@person
def grace():
    """Supplier payments. Kind, careful, nearly sixty: hair in a high bun, small earrings, rust cardigan, bow and skirt."""
    p = Person('grace', dict(w=1.08, long=.92, jaw=1.10, chin=.90, cheek=1.32, nose=1.0, nosew=1.15, nosey=-.002, eye=.98, happy=.6, cat=-3, smile=1.0, mouth=.95, ear=.9, neck=.90, age=.4), dict(sh=.90, chest=1.02, waist=1.10, belly=.35, hip=1.14, bust=1.12, arm=.98, leg=.98), dict(lash=1.0, brow=dict(h=.040, arch=.009, r=.0040, slant=-.007), blush=1.3)); L = []
    for i in range(9): x = -.100 + i * .025; L.append(([(x * 1.02, -.108 + abs(x) * .55, .090 - abs(x) * .34), (x * 1.05, -.100 + abs(x) * .50, .138 - abs(x) * .42), (x * .70, -.020, .178 - abs(x) * .25), (x * .25, .040, .188)], [.012, .018, .018, .014]))
    L += both([([(.114, -.055, .020), (.128, .000, .060), (.095, .050, .130), (.03, .058, .182)], [.008, .018, .022, .016]), ([(.095, .095, -.050), (.110, .100, .020), (.080, .110, .100), (.02, .075, .180)], [.012, .026, .026, .018]), ([(.03, .135, -.055), (.03, .150, .030), (.02, .120, .120), (0, .080, .180)], [.014, .030, .030, .02])])
    B_ = [([(.052 * math.cos(a), .052 + .052 * math.sin(a), .208 + .010 * math.sin(a * 2)) for a in np.linspace(0, 5.6, 7)], [.022, .026, .028, .028, .028, .026, .018]), ([(-.030, .052, .236), (.004, .036, .250), (.034, .058, .238)], [.022, .026, .020])]
    p.hair(lambda q: smin(smin(p.cap(q, .006, ((0, -.165, -.014), (.104, .106, .134)), -.05), locks(q, L, .006), .009), locks(q, B_, .007), .008), 700, hi=(.24, .24, 1.86)); earrings(p, .008)
    p.hands(390); p.shirt(.009, .945, 260, cuff=False, sleeve=.35, spread=.02, long=.045, buttons=False); bow(p, 1.300, -.098, 1.25, tris=150, droop=.006); op = line((.8, .040), (.98, .030), (1.10, .040), (1.30, .062)); p.jacket(.026, .82, op, 820, .9, (.063, .055, .047), .94)
    p.sewn('band', p.over_base, lambda X, z: np.abs(X - op(z) - .009) - .0095, .0045, 'trim', 150, (-.14, -.28, .81), (.14, .02, 1.335), h=.0045); p.dots('pearls', p.over_base, [(.048, z) for z in (.88, .95, 1.02, 1.09)], .0065, .007, 'button'); p.skirt(.47, 440, .035, hide=('over',)); p.shoes('heel', 260, socks='skirt'); return p


@person
def theo():
    """Help desk. Patient, quick to help, never far from the phone: short curls, a neat beard, headset, knitted tank top with rolled sleeves."""
    p = Person('theo', dict(w=.94, long=1.12, jaw=.88, chin=.92, cheek=.92, nose=1.45, nosew=.95, eye=1.10, open=1.08, happy=.2, cat=0, smile=1.15, mouth=1.1, grin=.9, ear=1.35, neck=.82), dict(sh=.94, chest=.92, waist=.90, hip=.92, arm=.86, leg=.90), dict(lash=.8, brow=dict(h=.043, arch=.010, r=.0050, slant=-.005), blush=1.1)); R = np.random.RandomState(9); C_ = []
    for i in range(64):
        a, b = i * 2.399, 1 - (i + .5) / 64 * 1.15; s = math.sqrt(max(0, 1 - b * b)); d = v3(s * math.cos(a), s * math.sin(a), b); c = v3(0, .016, .044) + d * v3(.114, .128, .124)
        if c[1] < -.070 and c[2] < .100: continue
        C_.append((tuple(c + R.uniform(-.004, .004, 3)), .022 + R.uniform(0, .008)))
    p.hair(lambda q: smin(p.cap(q, .006, ((0, -.165, -.012), (.103, .104, .134)), -.05), curls(q, C_, .010), .008), 620); p.hair(full_beard(p.H, .005, .003, .72, .0010), 300, (-.17, -.2, 1.33), (.17, .06, 1.58), .005, name='beard', bones=head_w)
    V, T, N = tube([(-.130, .010, 1.545), (-.128, .012, 1.64), (-.075, .015, 1.722), (0, .016, 1.745), (.075, .015, 1.722), (.128, .012, 1.64), (.130, .010, 1.545)], [.0075, .0062, .0062, .0075], 4, 3, flat=((0, 1, 0), 1.3)); p.parts.append(Shell('headband', V, T, 'device', only('head'), N))
    p.add('ear cups', lambda P: smax(np.hypot(*(turn(M(P), (.134, .014, 1.525), 0, 0, 0)[..., i] for i in (1, 2))) - .034, np.abs(M(P)[..., 0] - .135) - .012, .010), (-.17, -.04, 1.47), (.17, .07, 1.58), 130, 'device', only('head'), .0045); V, T, N = tube([(-.142, -.010, 1.512), (-.128, -.075, 1.468), (-.072, -.138, 1.447), (-.040, -.148, 1.449)], [.0030, .0030, .0030, .0085], 4, 3); p.parts.append(Shell('microphone', V, T, 'device', only('head'), N))
    p.hands(420, bare=1.6); p.shirt(.010, .945, 480, 1.1, sleeve=.56, r=(.055, .049, .046), spread=.016, long=.044, hide=('over',), buttons=False); b = p.arm_skin = lambda P: smax(p.Bd.arms(P, .040, .037, .0265), .03 - (M(P) - v3(*EL)) @ v3(*FORE), .004); p.add('forearms', b, (-.52, -.12, .82), (.52, .12, 1.15), 130, 'skin', lambda P: arm_w(P, p.Bd.torso), .005, hide=('top',))
    op = lambda z: np.interp(z, [1.09, 1.31], [-.05, .058]); p.jacket(.021, .885, op, 520, .9, sleeves=False, drop=.05); p.sewn('band', p.over_base, lambda X, z: np.abs(X - op(z) - .006) - .008, .0045, 'trim', 110, (-.12, -.26, 1.06), (.12, .02, 1.33), h=.0045); p.sewn('hem', p.over_base, lambda X, z: np.abs(z - .899) - .014, .0085, 'trim', 130, (-.22, -.24, .87), (.22, .2, .93), side='all', h=.006)
    tie(p, 1.10, .017, 100); p.trousers(500, r=(.080, .056, .050), hide=('over',), belt=False); p.shoes('sneaker', 300); p.lanyard(p.over_base, 1.02, 180); return p


@person
def yusuf():
    """Payroll. Pays everybody on the 25th and has never been late: big moustache, wavy hair, short beard, cream waistcoat, tie, sleeves with garters."""
    p = Person('yusuf', dict(w=1.02, long=1.06, jaw=1.06, chin=1.12, cheek=1.10, nose=1.85, nosew=1.10, nosey=-.004, bridge=.004, eye=.98, happy=.4, sleepy=.1, cat=-1, smile=.8, ear=1.05, neck=1.0), dict(sh=.98, chest=1.02, waist=1.10, belly=.85, hip=1.02, arm=.98, leg=.96), dict(lash=.7, brow=dict(h=.038, arch=.009, r=.0074, w=.027, slant=-.004), blush=.7)); L = []
    for i in range(6): t = i / 5; L.append(([(.050 - t * .012, -.085 + t * .10, .148), (.000, -.098 + t * .125, .160), (-.060, -.080 + t * .14, .142), (-.110, -.040 + t * .125, .086), (-.126, -.005 + t * .10, .030)], [.012, .025, .026, .022, .010]))
    for i in range(4): t = i / 3; L.append(([(.055, -.080 + t * .12, .150), (.095, -.055 + t * .13, .120), (.122, -.015 + t * .11, .060), (.124, .010 + t * .08, .015)], [.012, .021, .019, .008]))
    p.hair(lambda q: smin(p.cap(q, .007, ((0, -.165, -.002), (.108, .108, .134)), -.05), locks(q, L, .005), .008), 520); p.hair(full_beard(p.H, .0055, .003, .5, .0004), 300, (-.17, -.2, 1.33), (.17, .06, 1.58), .005, name='beard', bones=head_w); moustache(p, [(p.H.path([(0, -.054, .006), (.018, -.056, .008), (.036, -.062, .006), (.052, -.052, .004)]), [.0088, .0112, .0088, .0040]), (p.H.path([(.004, -.060, .004), (.022, -.064, .005), (.038, -.070, .003)]), [.0074, .0080, .0036])])
    p.hands(400); p.shirt(.012, .945, 640, 1.3, r=(.059, .052, .040), spread=.012, long=.040, hide=('over',), buttons=False); tie(p, 1.05, .020, 110, hide=()); op = lambda z: np.interp(z, [.80, .87, .95, 1.10, 1.30], [.016, -.012, -.020, -.006, .056]); p.jacket(.020, .850, op, 520, .6, sleeves=False, drop=.05)
    p.sewn('edge', p.over_base, lambda X, z: np.maximum(np.abs(X - op(z) - .004) - .0045, 1.09 - z), .004, 'trim', 70, (-.12, -.28, 1.06), (.12, .02, 1.33), h=.004); p.dots('waistcoat buttons', p.over_base, [(0, z) for z in (.90, .955, 1.01, 1.065)], .0075, .007, 'metal'); p.sewn('welts', p.over_base, [(.055, .945), (.115, .955), (.115, .968), (.055, .958)], .005, 'trim', 60, (-.16, -.28, .92), (.16, .05, .99))
    p.parts.append(Shell('watch chain', *tube([(.010, -.196, 1.005), (.045, -.194, .975), (.080, -.172, .962)], [.0024] * 2, 3, 4)[:2], 'metal', p.torso_w)); g = v3(*SH) + (v3(*EL) - v3(*SH)) * .62; ax = (v3(*EL) - v3(*SH)); ax = ax / np.sqrt(ax @ ax); p.add('garters', lambda P: smax(rod(M(P), SH, EL, .0635, .0565), np.abs((M(P) - g) @ ax) - .0075, .004), (-.4, -.1, 1.08), (.4, .12, 1.26), 110, 'belt', p.torso_w, .0045)
    p.trousers(500, r=(.088, .062, .053), hide=('over',), belt=False); p.shoes('derby', 280); return p


@person
def sofia():
    """Customs papers for six countries. Lively, thirty: a cloud of dark curls, big glasses, striped top, red scarf, wide trousers."""
    p = Person('sofia', dict(w=.95, long=1.0, jaw=.86, chin=.86, cheek=1.08, nose=.95, nosew=.82, bridge=.002, eye=1.16, cat=5, happy=.3, smile=1.05, mouth=1.0, lip=.45, ear=.85, neck=.80), dict(sh=.86, chest=.90, waist=.76, hip=1.02, bust=.88, arm=.84, leg=.92), dict(lash=1.8, wing=.5, brow=dict(h=.038, arch=.010, r=.0050, slant=-.002), blush=.9)); R = np.random.RandomState(12); C_ = []
    for i in range(74):
        a, b = i * 2.399, 1 - (i + .5) / 74 * 1.62; s = math.sqrt(max(0, 1 - b * b)); d = v3(s * math.cos(a), s * math.sin(a), b); wide = 1 + .22 * max(0, -b); c = v3(0, .026, .030) + d * v3(.132 * wide, .134 * wide, .138)
        if c[1] < -.040 - .10 * max(0, -b) and c[2] < .108: continue
        C_.append((tuple(c + R.uniform(-.006, .006, 3)), .034 + R.uniform(0, .010)))
    for s in (1, -1):
        for i in range(9): z = .050 - i * .029; C_.append(((s * (.122 + .012 * (i % 2) + .016 * smooth(0, 6, i)), -.052 + .020 * (i % 3) - .010, z), .030 + .004 * (i % 2)))
        for i in range(5): C_.append(((s * (.060 + .022 * i), .100 - .026 * i, -.165 - .012 * (i % 2)), .036))
    C_ += [((-.040, -.112, .122), .030), ((.012, -.118, .126), .031), ((.064, -.104, .112), .030), ((-.086, -.086, .092), .029), ((.100, -.074, .080), .028), ((0, .13, -.165), .038)]
    hb = lambda P: tidy(dict(head=smooth(1.27, 1.40, P[:, 2]), chest=1 - smooth(1.27, 1.40, P[:, 2]))); p.hair(lambda q: smin(p.cap(q, .010, ((0, -.165, -.024), (.098, .100, .138)), -.05), smin(curls(q, C_, .012), egg(q, (0, .075, -.075), (.128, .070, .100)), .03), .010), 800, (-.25, -.24, 1.24), (.25, .27, 1.80), bones=hb); p.parts.append(glasses(p.H, .036, .031, .0021, .05, -.002))
    p.hands(400, bare=1.2); p.shirt(.008, .985, 860, .8, cuff=False, collar_=False, buttons=False, sleeve=.80, r=(.049, .043, .038), neck=.080, drop=.02); p.add('forearms', lambda P: smax(p.Bd.arms(P, .040, .036, .0265), .10 - (M(P) - v3(*EL)) @ v3(*FORE), .004), (-.52, -.12, .82), (.52, .12, 1.05), 90, 'skin', lambda P: arm_w(P, p.Bd.torso), .005, hide=('top',))
    p.add('scarf', lambda P: smin(np.hypot(np.hypot(P[..., 0], P[..., 1] - .008) - .072 - .010 * smooth(.02, -.08, P[..., 1]), (P[..., 2] - 1.325 - P[..., 1] * .30) * .8) - .0175 - .003 * np.sin(np.arctan2(P[..., 0], -P[..., 1]) * 9 + P[..., 2] * 90), smin(strand(P, [(.012, -.092, 1.290), (.040, -.122, 1.245), (.058, -.140, 1.185)], [.012, .015, .017], 4, ((.3, 1, .4), 1.9)), strand(P, [(.006, -.092, 1.290), (-.010, -.126, 1.240), (-.022, -.146, 1.200)], [.012, .014, .015], 4, ((-.2, 1, .4), 1.9)), .006), .010), (-.13, -.18, 1.15), (.13, .13, 1.39), 330, 'accent', head_or_chest, .005, uv=cloth_uv)
    p.trousers(560, r=(.086, .070, .070), flare=.022, top=1.0, end=.028, folds=.8); p.shoes('heel', 240); p.dots('sailor buttons', p.leg_base, [(.050, .955), (.048, .915), (.046, .875)], .0075, .007, 'metal', mirror=True, bones=leg_w); earrings(p, .017); return p


@person
def amara():
    """Security analyst, the defender's colleague. Calm and awake: natural hair tied high with a band, bomber jacket with the harbor shield, boots."""
    p = Person('amara', dict(w=.97, long=1.0, jaw=.94, chin=.94, cheek=1.16, nose=1.0, nosew=1.42, eye=1.10, cat=4, smile=.65, crook=.3, mouth=.98, ear=.85, neck=.82), dict(sh=.92, chest=.94, waist=.82, hip=.98, bust=.76, arm=.92, leg=.94), dict(lash=1.6, wing=.45, brow=dict(h=.037, arch=.009, r=.0052, slant=.003, other=.003), blush=.55)); R = np.random.RandomState(2); C_ = []
    for i in range(60): a, b = i * 2.399, 1 - (i + .5) / 60 * 1.9; s = math.sqrt(max(0, 1 - b * b)); C_.append((tuple(v3(0, .062, .208) + v3(s * math.cos(a), s * math.sin(a), b) * v3(.108, .100, .078)), .024 + R.uniform(0, .007)))
    p.hair(lambda q: smin(smin(p.cap(q, .006, ((0, -.165, -.006), (.106, .108, .132)), -.055), egg(q, (0, .060, .205), (.110, .102, .082)), .012), curls(q, C_, .010), .010) - grid(q, 150) * .0014, 640, hi=(.24, .24, 1.88)); o = p.H.o
    p.add('headband', lambda P: smax(np.abs(p.H.scalp(.013)(P)) - .006, np.abs((P[..., 2] - o[2] - .110) * .80 + (P[..., 1] + .045) * .62) - .0165, .005), (-.17, -.19, 1.50), (.17, .19, 1.78), 230, 'accent', only('head'), .005)
    p.hands(400); p.shirt(.008, .945, 220, .8, cuff=False, collar_=False, buttons=False, sleeve=.10); turtleneck(p, 'top', .96); op = line((.8, .010), (1.08, .012), (1.22, .038), (1.30, .064)); p.jacket(.029, .885, op, 900, 1.35, (.068, .062, .050), .95, waist=.006)
    ribd = lambda z: np.abs(z - .905) - .021; p.sewn('waist rib', lambda P: p.over_base(P) + .010 * 0, lambda X, z: np.maximum(ribd(z), op(z) - X), .0090, 'trim', 170, (-.24, -.27, .87), (.24, .22, .94), side='all', h=.006)
    p.add('ribs', lambda P: smax(np.abs(rod(M(P), EL, WR, .068, .0560)) - .007, np.abs((M(P) - v3(*EL)) @ v3(*FORE) - .194) - .018, .004), (-.52, -.12, .8), (.52, .12, 1.05), 130, 'trim', p.torso_w, .0045, uv=cloth_uv); p.add('stand collar', lambda P: smax(np.abs(np.hypot(P[..., 0], P[..., 1] - .012) - np.interp(P[..., 2], [1.29, 1.35], [.100, .080]).astype(F)) - .0065, np.maximum(np.abs(P[..., 2] - P[..., 1] * .32 - 1.333) - .021, .040 - np.where(P[..., 1] < 0, np.abs(P[..., 0]), 1)), .005), (-.13, -.13, 1.26), (.13, .13, 1.42), 170, 'trim', head_or_chest, .0045, uv=cloth_uv)
    p.sewn('zip', p.over_base, lambda X, z: np.abs(X - op(z) - .004) - .0045, .0035, 'metal', 80, (-.12, -.27, .90), (.12, .02, 1.30), h=.004); sh = [(.092, 1.105), (.118, 1.130), (.120, 1.168), (.092, 1.177), (.064, 1.168), (.066, 1.130)]; p.sewn('shield', p.over_base, sh, .0060, 'metal', 60, (.05, -.27, 1.08), (.14, .02, 1.20), mirror=False); p.sewn('shield inside', p.over_base, [(.092, 1.114), (.111, 1.133), (.113, 1.162), (.092, 1.169), (.071, 1.162), (.073, 1.133)], .0078, 'accent', 44, (.05, -.27, 1.08), (.14, .02, 1.20), mirror=False, h=.0032)
    p.sewn('pockets', p.over_base, lambda X, z: np.abs(X * .8 + z * .6 - .667) - .0065 + 9 * (np.abs(z - .985) > .035), .005, 'trim', 60, (-.19, -.27, .93), (.19, .05, 1.04)); p.trousers(520, r=(.083, .056, .042), hide=('over',), end=.15); p.shoes('boot', 420); earrings(p, .006); p.lanyard(p.base, 1.02, 180, hide=('over',)); return p


@person
def mei():
    """Office staff. Exact and quiet: straight black bob with a fringe, pinafore dress over a roll neck, loafers."""
    p = Person('mei', dict(w=1.03, long=.90, jaw=.98, chin=.84, cheek=1.22, nose=.66, nosew=1.0, eye=1.08, cat=6, open=.92, smile=.6, mouth=.78, ear=.8, neck=.78), dict(sh=.84, chest=.88, waist=.78, hip=.94, bust=.66, arm=.82, leg=.88), dict(lash=1.4, wing=.55, brow=dict(h=.036, arch=.005, r=.0044, w=.021, slant=-.001), blush=1.1)); L = []
    for i in range(9): x = -.092 + i * .023; L.append(([(x * .35, -.030, .172), (x * .85, -.108 + abs(x) * .25, .140), (x, -.140 + abs(x) * .42, .080), (x * 1.02, -.140 + abs(x) * .46, .040)], [.013, .021, .019, .012]))
    for s in (1, -1):
        for i in range(6): t = i / 5; L.append(([(s * .010, -.045 + t * .10, .170), (s * .085, -.066 + t * .12, .130), (s * .132, -.050 + t * .135, .040), (s * .138, -.044 + t * .140, -.050), (s * (.124 - .010 * t), -.052 + t * .150, -.128)], [.012, .024, .024, .024, .013]))
    for x in (-.08, -.03, .03, .08): L.append(([(x * .4, .06, .165), (x * 1.1, .148, .080), (x * 1.2, .156, -.03), (x * 1.15, .126, -.122)], [.02, .032, .032, .015]))
    p.hair(lambda q: smin(p.cap(q, .010, ((0, -.165, -.050), (.100, .102, .135)), -.06), locks(q, L, .007), .010), 640); p.hands(400); p.shirt(.008, .945, 640, .9, cuff=False, collar_=False, buttons=False, r=(.050, .043, .037)); turtleneck(p, 'top', .94)
    p.skirt(.52, 440, .045, pleats=1); op = lambda z: np.interp(z, [.9, 1.3], [-.05, -.05]); b = lambda P: p.Bd.torso(P) - .014; p.sewn('bib', b, lambda X, z: np.maximum(np.where(z > 1.165, np.maximum(X - .078, .050 - X), X - np.interp(z, [.94, 1.0, 1.165], [.118, .104, .078])), z - 1.315), .003, 'legs', 260, (-.17, -.24, .93), (.17, .05, 1.335)); p.sewn('straps behind', b, lambda X, z: np.maximum(np.where(z > 1.10, np.maximum(X - .078, .050 - X), X - .112), z - 1.33), .003, 'legs', 160, (-.17, -.02, .93), (.17, .2, 1.345), side='back', h=.006)
    p.dots('bib buttons', b, [(.064, 1.172)], .010, .008, 'metal', mirror=True); p.shoes('derby', 260, socks='skirt'); return p


@person
def arthur():
    """Office staff near retirement: bald crown, white moustache, bow tie, tweed jacket with elbow patches."""
    p = Person('arthur', dict(w=1.0, long=1.08, jaw=.96, chin=1.0, cheek=1.10, nose=2.0, nosew=1.45, nosey=-.004, eye=.94, happy=.55, sleepy=.12, cat=-4, smile=.8, ear=1.40, neck=.86, age=.8), dict(sh=.92, chest=.96, waist=1.04, belly=.55, hip=1.0, arm=.90, leg=.92), dict(lash=.6, brow=dict(h=.041, arch=.010, r=.0076, w=.025, slant=-.009), blush=1.2, even=True, tris=790))
    side = both([([(.112, -.050, .030), (.132, -.012, .050), (.134, .045, .045), (.108, .105, .030), (.05, .150, .020)], [.008, .018, .023, .023, .02]), ([(.118, -.030, .010), (.130, .035, .010), (.112, .092, -.005), (.055, .134, -.015)], [.006, .016, .022, .02]), ([(.108, .055, -.030), (.080, .100, -.045), (.02, .124, -.055)], [.010, .018, .018])]); p.hair(lambda q: locks(q, side, .006), 420)
    moustache(p, [(p.H.path([(0, -.056, .006), (.020, -.058, .009), (.040, -.068, .007), (.056, -.084, .003)]), [.0092, .0124, .0106, .0044]), (p.H.path([(.002, -.062, .004), (.022, -.069, .006), (.038, -.082, .003)]), [.0082, .0094, .0040])], tris=170); p.parts.append(glasses(p.H, .033, .027, .0021, .25, -.004)); p.hands(400)
    p.shirt(.009, .945, 260, .8, cuff=True, sleeve=.35, cuff_at=1.0, r=(.050, .042, .036), hide=('over',), spread=.006, long=.034, buttons=False); bow(p, 1.312, -.092, 1.15); op = line((.78, .050), (.95, .010), (1.05, .006), (1.29, .056)); p.jacket(.024, .79, op, 860, 1.1, (.062, .055, .046), .94); lapels(p, op, 1.305, 1.055, .046, slot='over', tris=180)
    p.add('elbow patches', lambda P: patch(P, p.over_base(P) - p.Bd.folds(P, 1.1, p.seed + 3, waist=.93), .0035, length((M(P) - v3(EL[0], EL[1] + .05, EL[2])) * v3(1, .4, .72)) - .038, .003), (-.42, .0, 1.0), (.42, .12, 1.18), 90, 'trim', p.torso_w, .005); p.sewn('pockets', p.over_base, [(.066, .835), (.142, .835), (.142, .910), (.066, .910)], .005, 'over', 80, (-.19, -.27, .81), (.19, .05, .93)); p.dots('jacket buttons', p.over_base, [(.012, 1.035), (.012, .965)], .009, .008, 'button'); p.trousers(480, r=(.086, .064, .056), hide=('over',), buckle=False); p.shoes('derby', 280); return p


# -------------------------------------------------------------------- the port

@person
def joss():
    """Docker. Wide shoulders, short beard, broken-in boots: yellow helmet, orange vest, lumberjack shirt."""
    p = Person('joss', dict(w=1.04, long=1.03, jaw=1.12, chin=1.10, cheek=1.02, square=.8, nose=1.35, nosew=1.35, eye=1.0, cat=0, happy=.45, smile=1.0, mouth=.9, ear=1.05, neck=1.15), dict(sh=1.12, chest=1.12, waist=1.06, belly=.3, hip=1.02, arm=1.14, leg=1.06), dict(lash=.7, brow=dict(h=.036, arch=.008, r=.0062, w=.025, slant=-.004), blush=1.0)); H = p.H
    beard = full_beard(H, .010, .006, 1.0)
    p.hair(beard, 330, (-.17, -.2, 1.33), (.17, .06, 1.58), .005, name='beard', bones=head_w); p.hair(lambda q: smax(p.cap(q, .007, ((0, -.165, -.02), (.104, .112, .136)), -.05), q[..., 2] - .060, .004), 240, h=.008, hide=('helmet',)); helmet(p, 400, strap=False)
    p.hands(400, .0035, 'gloves'); p.shirt(.012, .85, 660, 1.3, r=(.061, .054, .045), hide=('vest',), spread=.018, long=.048, buttons=False); vest_hiviz(p, 480); p.trousers(500, r=(.092, .068, .046), hide=('vest',), end=.15, buckle=False); p.shoes('boot', 420); return p


@person
def marta():
    """Port worker. Looks into the cab as well as at the screen: white helmet, thick braid, yellow vest over a rain hoodie."""
    p = Person('marta', dict(w=1.04, long=.96, jaw=1.06, chin=1.0, cheek=1.26, square=.3, nose=.92, nosew=1.1, nosey=.002, eye=1.04, happy=.35, cat=1, smile=.85, crook=.45, mouth=1.0, ear=.85, neck=.90), dict(sh=.94, chest=.96, waist=.90, hip=1.02, bust=.80, arm=.94, leg=.98), dict(lash=1.1, brow=dict(h=.035, arch=.007, r=.0050, slant=-.002), blush=1.3)); L = []
    for s in (1, -1): L += [([(s * .060, -.116, .066), (s * .100, -.082, .046), (s * .122, -.030, .004), (s * .092, .070, -.050)], [.010, .017, .018, .012])]
    for i in range(7): z = -.055 - i * .032; w = .017 - .0012 * i; L += [([(.030 - (.012 if i % 2 else -.012), .128 - i * .020, z + .018), (.034, .120 - i * .021 - .010, z), (.030 + (.012 if i % 2 else -.012) + i * .008, .128 - i * .021, z - .018)], [w * .8, w * 1.15, w * .7])]
    hb = lambda P: tidy(dict(head=smooth(1.30, 1.42, P[:, 2]), chest=1 - smooth(1.30, 1.42, P[:, 2]))); p.hair(lambda q: smax(smin(p.cap(q, .008, ((0, -.165, -.016), (.100, .110, .136)), -.06), locks(q, L, .0035), .006), q[..., 2] - .056, .004), 430, (-.2, -.2, 1.20), bones=hb, hide=('helmet',)); helmet(p, 400, 2)
    p.hands(390, .003, 'gloves'); p.shirt(.016, .85, 660, 1.35, r=(.062, .056, .046), hide=('vest',), collar_=False, buttons=False, cuff=False); p.add('cuffs', lambda P: smax(np.abs(rod(M(P), EL, WR, .060, .049)) - .006, np.abs((M(P) - v3(*EL)) @ v3(*FORE) - .194) - .016, .004), (-.52, -.12, .8), (.52, .12, 1.05), 110, 'collar', p.torso_w, .0045, uv=cloth_uv)
    p.add('hood', lambda P: smin(strand(M(P), [(.074, -.048, 1.338), (.094, .010, 1.352), (.080, .080, 1.352), (0, .122, 1.340)], [.013, .024, .031, .033], 5), egg(P, (0, .122, 1.285), (.088, .040, .078)), .03) - grid(P, 45) * .003, (-.16, -.16, 1.17), (.16, .19, 1.43), 280, 'top', only('chest'), .006, uv=cloth_uv); vest_hiviz(p, 480); p.trousers(500, r=(.088, .064, .046), hide=('vest',), end=.15, buckle=False); p.shoes('boot', 420); return p


# -------------------------------------------------------------------- and somebody who does not belong here

@person
def intruder():
    """A burglar out of an old crime film: hat pulled aslant, long nose, crooked smile, collar up, belted raincoat over a striped jersey."""
    p = Person('intruder', dict(w=.92, long=1.18, jaw=.84, chin=1.0, cheek=.96, nose=2.3, nosew=.86, nosey=-.004, bridge=.006, eye=1.02, sleepy=.72, cat=5, smile=.55, crook=1.5, mouth=1.15, shadow=.75, ear=1.05, neck=.88), dict(sh=1.02, chest=.96, waist=.92, hip=.94, arm=.94, leg=.94), dict(lash=.9, brow=dict(h=.024, arch=.008, r=.0060, w=.027, slant=.009, other=.008), blush=.5, stubble=1.0)); o = p.H.o
    p.hair(lambda q: smin(p.cap(q, .006, ((0, -.165, -.010), (.104, .108, .134)), -.02), locks(q, both([([(.108, -.056, .050), (.117, -.040, .010), (.114, -.044, -.030)], [.007, .009, .003])]), .004), .006) + 9 * (q[..., 2] > .10), 200, h=.007, hide=('hat',))
    def crown(P):
        q = turn(turn(P, tuple(o + v3(0, .008, .092)), 9, 0, 0), (0, 0, 0), 0, -6, 0); z = q[..., 2]; e = smax(np.hypot(q[..., 0] / .90, q[..., 1] / 1.06) - np.interp(z, [0, .02, .10, .15], [.137, .137, .122, .106]).astype(F), np.maximum(z - .140 + .10 * np.clip(q[..., 1], -.1, .1), -.01 - z), .025)
        e = smax(e, -strand(q, [(0, -.12, .140), (0, 0, .150), (0, .13, .132)], [.030, .024, .012], 3, ((1, 0, 0), 1.5)), .020); return smax(e, -egg(M(q), (.105, -.085, .100), (.032, .045, .045)), .022), q
    def hat(P):
        e, q = crown(P); dip = .036 * smooth(-.08, -.24, q[..., 1]) - .034 * smooth(.08, .24, q[..., 1]) - .030 * (np.abs(q[..., 0]) / .2) ** 2 * smooth(.25, .0, np.abs(q[..., 1] + .02)); return smin(e, smax(np.hypot(q[..., 0] / .92, q[..., 1]) - .218, np.abs(q[..., 2] + dip) - .0052, .005), .008)
    p.add('hat', hat, (-.27, -.28, 1.53), (.27, .29, 1.83), 520, 'hat', only('head'), .006); p.get('skin').hide += ('hat',)
    def ribbon(P): e, q = crown(P); return smax(e - .0040, np.abs(q[..., 2] - .025) - .0145, .003)
    p.add('hat band', ribbon, (-.17, -.18, 1.58), (.17, .20, 1.72), 170, 'band', only('head'), .005)
    p.hands(410, .0025, 'gloves'); p.shirt(.008, .945, 230, .8, cuff=False, collar_=False, buttons=False, sleeve=.16); turtleneck(p, 'top', .96, 130, 1.372); Bd, sd = p.Bd, 5; op = line((.50, .060), (.80, .016), (.98, -.002), (1.06, .006), (1.29, .072))
    under = p.base
    def base(P):
        z = P[..., 2]; a = np.arctan2(P[..., 0], -P[..., 1]); t = np.clip(.97 - z, 0, .6); R_ = .124 + .19 * t + .028 * t * np.sin(a * 7 + .5) * smooth(0, .25, t); low = np.maximum((np.hypot(P[..., 0] / 1.14, P[..., 1] - .006) - R_) * .92, z - .97); d = smin(Bd.torso(P) - .024, low, .05); d = d + .010 * np.exp(-((z - .985) / .022) ** 2); return np.minimum(smin(d, Bd.arms(P, .067, .060, .054), .05), under(P) - .014)
    def coat(P):
        d = base(P) - Bd.folds(P, 1.15, sd, waist=1.03); q = M(P); lw = (q - v3(*EL)) @ v3(*FORE); d = np.where(q[..., 0] > .20, np.where(P[..., 2] > .8, smax(d, np.where(lw > 0, .235 + lw, 0) - .432, .006), d), d); d = neck_hole(P, cut_low(P, d, .50), .03, .070); return np.where(P[..., 1] < 0, smax(d, op(P[..., 2]).astype(F) - np.abs(P[..., 0]), .008), d)
    p.over_base = base; w = coat_w(Bd.torso); p.torso_w = w; p.add('over', coat, (-.52, -.32, .47), (.52, .30, 1.42), 1050, 'over', w, .0085, uv=cloth_uv); p.get('top').hide = ('over',); lapels(p, op, 1.30, 1.06, .062, slot='over', tris=170)
    def up(P): q = P - v3(0, .010, 0); z = q[..., 2]; X = np.abs(q[..., 0]); a = smooth(.02, -.09, q[..., 1]); cone = np.hypot(q[..., 0] * .95, q[..., 1]) - np.interp(z, [1.26, 1.33, 1.37, 1.46], [.122, .094, .096, .130]).astype(F) - .022 * a * smooth(1.33, 1.42, z); d = np.abs(cone) - .0058; tip = .030 + .62 * np.clip(z - 1.30, 0, .2); d = smax(d, z - 1.440 + .034 * a, .006); d = smax(d, 1.300 - .045 * a - z, .005); return np.where(q[..., 1] < 0, smax(d, tip - X, .006), d)
    p.add('collar', up, (-.17, -.19, 1.24), (.17, .17, 1.49), 330, 'over', only('chest'), .005, uv=cloth_uv)
    p.add('sash', lambda P: smax(base(P) - .010, np.abs(P[..., 2] - .985) - .0165, .004), (-.24, -.26, .95), (.24, .22, 1.02), 170, 'belt', w, .006, tint=None); p.sewn('buckle', lambda P: base(P) - .008, lambda X, z: smax(np.maximum(X - .024, np.abs(z - .985) - .024), -np.maximum(X - .014, np.abs(z - .985) - .013), .002), .008, 'metal', 60, (-.05, -.28, .95), (.05, 0, 1.02), h=.0035); V, T, N = tube([(.020, -.140, .985), (.052, -.168, .960), (.060, -.178, .890), (.054, -.182, .825)], [.013, .015, .014, .013], 4, 3, flat=((.2, 1, 0), .32)); p.parts.append(Shell('loose end', V, T, 'belt', w, N))
    p.sewn('pocket flaps', base, lambda X, z: np.abs((X - .118) * .85 + (z - .845) * .5) - .013 + 9 * (np.abs(z - .845 - (X - .118) * .0) > .045), .006, 'over', 90, (-.21, -.32, .78), (.21, .05, .91), h=.005); p.dots('coat buttons', base, [(.042, 1.035), (.036, .915), (.044, .845)], .0095, .008, 'button', mirror=True)
    p.sewn('storm flap', base, lambda X, z: np.maximum(1.15 + .25 * np.clip(X - .02, 0, 1) - z, X - .145) + 9 * (z > 1.30), .006, 'over', 130, (-.19, -.02, 1.12), (.19, .2, 1.32), side='back', h=.006); s0 = lambda P: rod(M(P), EL, WR, .066, .0565); p.add('sleeve straps', lambda P: smax(np.abs(s0(P)) - .0045, np.abs((M(P) - v3(*EL)) @ v3(*FORE) - .160) - .010, .003), (-.52, -.12, .85), (.52, .12, 1.05), 90, 'belt', w, .0045)
    p.trousers(330, r=(.080, .060, .056), hide=('over',), belt=False); p.shoes('derby', 280); return p
