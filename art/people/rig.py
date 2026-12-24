"""One skeleton for everybody, so every movement fits every person. 39 bones, at most 4 of them on one point."""
import bpy, math
import numpy as np
from mathutils import Vector, Vector as V
from sdf import *

SH, EL, WR = (.158, .010, 1.285), (.288, .014, 1.090), (.383, -.012, .895)
HIP, KNEE, ANK, BALL, TIP = (.083, .0, .865), (.090, -.012, .468), (.093, .014, .088), (.100, -.095, .026), (.104, -.165, .024)
EYE = (.0455, -.0862, 1.532)
d = V(WR) - V(EL); FORE = tuple(d.normalized())
def out(k): return tuple(V(WR) + V(FORE) * k)
def flip(p): return (-p[0], p[1], p[2])
# The hand hangs with its thumb forward and its palm to the thigh.
HS = V((-.05, -1, .12)); HS = (HS - V(FORE) * HS.dot(V(FORE))).normalized(); HN = V(FORE).cross(HS); HN = HN if HN.x < 0 else -HN
def hand(a, s, n): return tuple(V(WR) + V(FORE) * a + HS * s + HN * n)

# name: (head, tail, parent, direction the bone bends towards)
B = {
    'root': ((0, 0, 0), (0, -.2, 0), None, (0, 0, 1)),
    'hips': ((0, .005, .90), (0, .005, .985), 'root', (0, -1, 0)), 'spine': ((0, .005, .985), (0, .008, 1.13), 'hips', (0, -1, 0)), 'chest': ((0, .008, 1.13), (0, .016, 1.335), 'spine', (0, -1, 0)),
    'neck': ((0, .016, 1.335), (0, .002, 1.41), 'chest', (0, -1, 0)), 'head': ((0, .002, 1.41), (0, .002, 1.70), 'neck', (0, -1, 0)),
    'jaw': ((0, -.015, 1.475), (0, -.10, 1.41), 'head', (0, -.6, -.8)), 'prop': ((0, -.28, 1.05), (0, -.28, 1.13), 'chest', (0, -1, 0)),
    'coatB': ((0, .085, .93), (0, .13, .60), 'hips', (0, 1, 0)),
}
for s, m in (('L', lambda p: p), ('R', flip)):
    B.update({
        'eye' + s: (m(EYE), m((EYE[0], EYE[1] - .05, EYE[2])), 'head', (0, 0, 1)), 'lid' + s: (m(EYE), m((EYE[0], EYE[1] - .04, EYE[2] + .02)), 'head', (0, 0, 1)), 'brow' + s: (m((.047, -.118, 1.578)), m((.047, -.15, 1.578)), 'head', (0, 0, 1)),
        'clav' + s: (m((.022, .0, 1.302)), m(SH), 'chest', (0, -1, 0)), 'arm' + s: (m(SH), m(EL), 'clav' + s, (0, -1, 0)), 'fore' + s: (m(EL), m(WR), 'arm' + s, (0, -1, 0)), 'hand' + s: (m(WR), m(hand(.075, 0, 0)), 'fore' + s, m(tuple(HN))),
        'fing' + s: (m(hand(.078, 0, .002)), m(hand(.118, 0, .004)), 'hand' + s, m(tuple(HN))), 'tips' + s: (m(hand(.118, 0, .004)), m(hand(.158, 0, .008)), 'fing' + s, m(tuple(HN))), 'thumb' + s: (m(hand(.022, .024, .008)), m(hand(.085, .052, .024)), 'hand' + s, m(tuple(HN))),
        'leg' + s: (m(HIP), m(KNEE), 'hips', (0, -1, 0)), 'shin' + s: (m(KNEE), m(ANK), 'leg' + s, (0, -1, 0)), 'foot' + s: (m(ANK), m(BALL), 'shin' + s, (0, 0, 1)), 'toe' + s: (m(BALL), m(TIP), 'foot' + s, (0, 0, 1)),
        'coat' + s: (m((.10, -.075, .93)), m((.13, -.11, .60)), 'hips', (0, -1, 0)),
    })


def armature(name='Person', eye=None):
    """eye: where this person's eyes are. The clips only turn eyes and lids, so they may sit anywhere."""
    a = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, a); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p, z) in B.items():
        if eye and n[:3] in ('eye', 'lid'): m = (lambda p: p) if n[3] == 'L' else flip; d_ = Vector(m(eye)) - Vector(h); h, t = Vector(h) + d_, Vector(t) + d_
        e = a.edit_bones.new(n); e.head, e.tail = h, t; e.align_roll(V(z)); e.use_connect = False
        if p: e.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return ob


# -------------------------------------------------------------------- which bones carry a point

def sides(P, w): t = smooth(-.018, .018, P[:, 0]); return w * t, w * (1 - t)


def tidy(W):
    k = [n for n in W if np.abs(W[n]).max() > 1e-4]; M = np.stack([np.clip(W[n], 0, None) for n in k], 1); M /= np.maximum(M.sum(1), 1e-6)[:, None]; return {n: M[:, i] for i, n in enumerate(k)}


def spine_w(P):
    z = P[:, 2] - .15 * (P[:, 1] - .01); a, b, c, e = smooth(.93, 1.03, z), smooth(1.06, 1.19, z), smooth(1.30, 1.37, z), smooth(1.385, 1.43, z)
    return dict(hips=1 - a, spine=a * (1 - b), chest=b * (1 - c), neck=c * (1 - e), head=e)


def limb(p, a, b, c, r): return rod(p, a, b, r), rod(p, b, c, r)


def arm_w(P, torso):
    """Sleeves and torso in one piece: a point belongs to whatever it is closer to."""
    Q = np.abs(P) * v3(1, 0, 0) + P * v3(0, 1, 1); d = np.minimum(rod(Q, SH, EL, .045), rod(Q, EL, WR, .04)); w = smooth(-.035, .05, torso(P) - d) * smooth(.08, .165, Q[:, 0])
    ax = V(EL) - V(SH); L = ax.length; ax.normalize(); bx = V(WR) - V(EL); bx.normalize(); el = (ax + bx).normalized()
    f = smooth(-.045, .045, (Q - v3(*EL)) @ v3(*el)); h = smooth(-.018, .022, (Q - v3(*WR)) @ v3(*FORE)); W = spine_w(P); k = 1 - w
    cl = smooth(.03, .13, Q[:, 0]) * smooth(1.18, 1.27, P[:, 2]) * .75 * k; W = {n: x * k for n, x in W.items()}; W['chest'] = np.maximum(W['chest'] - cl, 0)
    L_, R_ = P[:, 0] > 0, P[:, 0] <= 0
    for s, m in (('L', L_), ('R', R_)): W['clav' + s] = cl * m; W['arm' + s] = w * (1 - f) * m; W['fore' + s] = w * f * (1 - h) * m; W['hand' + s] = w * f * h * m
    return tidy(W)


def leg_w(P, soft=1.0):
    z = P[:, 2] - .35 * P[:, 1]; t = 1 - smooth(.80, .93, z + .10 * soft * np.clip(np.abs(P[:, 0]) - .05, 0, .1)); k = 1 - smooth(KNEE[2] - .05, KNEE[2] + .05, P[:, 2]); a = 1 - smooth(.07, .12, P[:, 2]); W = spine_w(P); W = {n: x * (1 - t) for n, x in W.items()}
    for n, w in (('leg', t * (1 - k)), ('shin', t * k * (1 - a)), ('foot', t * k * a)): W[n + 'L'], W[n + 'R'] = sides(P, w)
    return tidy(W)


def shoe_w(P):
    a = smooth(.085, .15, P[:, 2]); t = smooth(.075, .115, -P[:, 1]) * (1 - a); W = {}
    for n, w in (('shin', a), ('foot', (1 - a) * (1 - t)), ('toe', t)): W[n + 'L'], W[n + 'R'] = w * (P[:, 0] > 0), w * (P[:, 0] <= 0)
    return tidy(W)


def head_w(P):
    nk = 1 - smooth(1.365, 1.41, P[:, 2] - .3 * P[:, 1] - .02); ch = 1 - smooth(1.30, 1.345, P[:, 2]); j = smooth(.0, .05, -.055 - P[:, 1] + .0) * (1 - smooth(1.440, 1.458, P[:, 2])) * smooth(1.35, 1.385, P[:, 2] - P[:, 1] * .15) * (1 - nk) * .85
    return tidy(dict(chest=nk * ch, neck=nk * (1 - ch), jaw=j, head=(1 - nk) * (1 - j)))


def only(*names):
    """All of it on one bone; two names split it left and right."""
    def w(P):
        if len(names) == 1: return {names[0]: np.ones(len(P), F)}
        l = (P[:, 0] > 0).astype(F); return {names[0]: l, names[1]: 1 - l}
    return w


def hand_w(P):
    Q = P * v3(1, 1, 1); Q[:, 0] = np.abs(Q[:, 0]); q = Q - v3(*WR); a, s, n = q @ v3(*FORE), q @ v3(*HS), q @ v3(*HN)
    th = smooth(-.004, .008, s - .026 - .0 * a) * smooth(.018, .042, a); fo = 1 - smooth(-.02, .008, a); f = smooth(.068, .088, a) * (1 - th); t = smooth(.108, .126, a); W = {}
    for nme, w in (('fore', fo), ('hand', (1 - fo) * (1 - th) * (1 - f)), ('thumb', th * (1 - fo)), ('fing', f * (1 - t)), ('tips', f * t)): W[nme + 'L'], W[nme + 'R'] = w * (P[:, 0] > 0), w * (P[:, 0] <= 0)
    return tidy(W)


def coat_w(torso):
    """A long coat: hips above, then its own three flaps, which follow the legs with a delay."""
    def w(P):
        W = arm_w(P, torso); low = 1 - smooth(.74, .93, P[:, 2]); a = np.arctan2(P[:, 0], -P[:, 1]); back = smooth(1.75, 2.7, np.abs(a)); W = {n: x * (1 - low) for n, x in W.items()}; lt = smooth(-.03, .03, P[:, 0])
        W['coatB'] = low * back; W['coatL'] = low * (1 - back) * lt; W['coatR'] = low * (1 - back) * (1 - lt); return tidy(W)
    return w
