"""Movements. blender -b --factory-startup -P art/people/clips.py    writes art/people/export/clips.glb

An animator's controls (hips, chest, hands, feet, eyes ...) get keys with soft easing in Blender. Layers add up, later joints trail
behind earlier ones, and every loop repeats in the curves themselves, so its end is its beginning. The bones are then solved from the
controls frame by frame: a planted foot stays planted, a hand stays on the keyboard. Numbers at the end prove both.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
from rig import B as BONES
from mathutils import Matrix, Quaternion, Vector
FPS = 24
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FPS
ARM = armature('Person'); REST = {n: ARM.data.bones[n].matrix_local.copy() for n in BONES}; PAR = {n: BONES[n][2] for n in BONES}
L1, L2, K1, K2 = (Vector(EL) - Vector(SH)).length, (Vector(WR) - Vector(EL)).length, (Vector(KNEE) - Vector(HIP)).length, (Vector(ANK) - Vector(KNEE)).length
rad = math.radians


class Clip:
    def __init__(self, name, frames, base, loop=True, step=1):
        self.name, self.N, self.loop, self.step, self.base, self.layers, self.k, self.stride = name, frames, loop, step, dict(base), {}, 0, 0
        self.act = bpy.data.actions.new('ctrl_' + name)

    def key(self, ch, keys, lag=0.0, ease='BEZIER', close=True):
        """A layer on a control: (frame, value) pairs. The curve is a real Blender curve and repeats if the clip does."""
        fc = self.act.fcurves.new(f'["{ch}~{self.k}"]'); self.k += 1; keys = sorted(keys)
        if self.loop and close and keys[-1][0] < self.N: keys = keys + [(self.N + keys[0][0], keys[0][1])]
        fc.keyframe_points.add(len(keys))
        for p, q in zip(fc.keyframe_points, keys): p.co = q[:2]; p.interpolation = q[2] if len(q) > 2 else ease; p.handle_left_type = p.handle_right_type = 'AUTO_CLAMPED'
        if self.loop: fc.modifiers.new('CYCLES')
        fc.update(); self.layers.setdefault(ch, []).append((fc, lag)); return self

    def wave(self, ch, amp, times=1, phase=0.0, lag=0.0):
        """A swing: up, middle, down, middle. phase from 0 to 1."""
        n = self.N / times; ks = [((i * .25 + phase) * n, amp * (0, 1, 0, -1)[i % 4]) for i in range(int(4 * times))]; ks = sorted((t % self.N, v) for t, v in ks); f = ks[0]
        return self.key(ch, ks if f[0] > 1e-6 else ks, lag)

    def at(self, ch, f, d=0.0):
        v = self.base.get(ch, d)
        for fc, lag in self.layers.get(ch, ()): v += fc.evaluate(f - lag if self.loop else max(0, f - lag))
        return v


def rot(p=0, y=0, r=0): return Matrix.Rotation(rad(y), 4, 'Y') @ Matrix.Rotation(rad(p), 4, 'X') @ Matrix.Rotation(rad(r), 4, 'Z')
def frame(o, y, z):
    y = y.normalized(); z = (z - y * z.dot(y)).normalized(); x = y.cross(z); m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = o; return m
# How the hand bone lies against the fingers (y) and the palm (z): constant, from the rest pose.
HAND = {s: frame(Vector(BONES['hand' + s][0]), Vector(m(FORE)), Vector(m(tuple(HN)))).inverted() @ REST['hand' + s] for s, m in (('L', lambda p: p), ('R', flip))}
over = [0.0]


def bend(a, b, l1, l2, pole):
    """Where the elbow or knee goes."""
    d = b - a; L = d.length; mx = (l1 + l2) * .9995; over[0] = max(over[0], L - mx)
    if L > mx: d = d * (mx / L); L = mx; b = a + d
    u = d / L; x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(l1 * l1 - x * x, 0)); p = (pole - u * pole.dot(u)).normalized(); return a + u * x + p * h, b


def solve(c, f):
    """All bones for one frame, as matrices in the space of the armature."""
    g = lambda n, d=0.0: c.at(n, f, d); W, loc = {}, {}
    def put(n, basis=None, world=None):
        base = (W[PAR[n]] @ REST[PAR[n]].inverted() @ REST[n]) if PAR[n] else REST[n]
        W[n] = world if world is not None else base @ (basis or Matrix()); loc[n] = base.inverted() @ W[n]
    put('root'); m = Matrix.Translation((g('hips.r'), g('hips.z'), g('hips.f'))) @ rot(g('hips.p'), g('hips.y'), g('hips.l')); put('hips', m)
    for n in ('spine', 'chest', 'neck', 'head'): put(n, rot(g(n + '.p'), g(n + '.y'), g(n + '.l')))
    put('jaw', rot(g('jaw'))); put('prop', Matrix.Translation((g('prop.x'), g('prop.z'), g('prop.f'))) @ rot(g('prop.p'), g('prop.y'), g('prop.l')))
    spaces = {'world': Matrix(), 'chest': W['chest'] @ REST['chest'].inverted(), 'head': W['head'] @ REST['head'].inverted(), 'prop': W['prop'] @ REST['prop'].inverted(), 'hips': W['hips'] @ REST['hips'].inverted()}
    for s, k in (('L', 1), ('R', -1)):
        put('eye' + s, rot(-g('look.p') * .7, 0, -g('look.y') * .7)); put('lid' + s, rot(-(g('lid') + g('lid' + s)) * .80)); put('brow' + s, Matrix.Translation((0, 0, 0)) @ Matrix.Translation((0, g('brow.in') * -.001 * 0, 0)) @ Matrix.Translation(REST['brow' + s].to_3x3().inverted() @ Vector((0, 0, (g('brow') + g('brow' + s)) * .001))) @ Matrix.Rotation(rad(k * g('brow.tilt')), 4, 'Y'))
        put('clav' + s, Matrix.Rotation(rad(k * (g('clav.up') + g(f'clav{s}.up'))), 4, REST['clav' + s].to_3x3().inverted() @ Vector((0, -1, 0))) @ Matrix.Rotation(rad(-k * (g('clav.fwd') + g(f'clav{s}.fwd'))), 4, REST['clav' + s].to_3x3().inverted() @ Vector((0, 0, 1))))
        h = 'hand' + s; sp = spaces[c.base.get(h + '.space', 'chest')]; v = lambda q, d: Vector((k * g(f'{h}.{q}x', d[0]), g(f'{h}.{q}y', d[1]), g(f'{h}.{q}z', d[2])))
        w = sp @ v('', (.225, -.03, .862)); fd = (sp.to_3x3() @ v('f', (.05, -.10, -1))).normalized(); pd = (sp.to_3x3() @ v('n', (-1, .12, 0))).normalized(); pole = (W['chest'] @ REST['chest'].inverted()).to_3x3() @ v('e', (.45, .85, -.2))
        a = (W['clav' + s] @ REST['clav' + s].inverted() @ REST['arm' + s]).translation; e, w = bend(a, w, L1, L2, pole); ya, yf = (e - a).normalized(), (w - e).normalized(); z = yf - ya * yf.dot(ya)
        if z.length < 1e-3: z = -(pole - ya * pole.dot(ya))
        x = ya.cross(z.normalized()); put('arm' + s, world=frame(a, ya, z)); hm = frame(w, fd, pd) @ HAND[s]; hm.translation = w; ff = frame(e, yf, x.cross(yf))
        t = (ff @ (REST['fore' + s].inverted() @ REST[h])).to_3x3().inverted() @ hm.to_3x3(); q = t.to_quaternion(); tw = 2 * math.atan2(q.y, q.w); tw = (tw + math.pi) % (2 * math.pi) - math.pi; put('fore' + s, world=ff @ Matrix.Rotation(tw * .5, 4, 'Y')); put(h, world=hm)
        cu, th = g('curl') + g('curl' + s), g('thumb') + g('thumb' + s); put('fing' + s, Matrix.Rotation(rad(cu), 4, 'X')); put('tips' + s, Matrix.Rotation(rad(cu * 1.1 + g('tips') + g('tips' + s)), 4, 'X')); put('thumb' + s, Matrix.Rotation(rad(th), 4, 'X') @ Matrix.Rotation(rad(k * g('thumb' + s + '.in')), 4, 'Z'))
        o = 'foot' + s; yaw = Matrix.Rotation(rad(k * g(o + '.y')), 4, 'Z'); m0 = lambda p: Vector((k * p[0], p[1], p[2])); flat = Matrix.Translation((k * g(o + '.x'), g(o + '.f'), g(o + '.z'))) @ Matrix.Translation(m0((ANK[0], ANK[1], 0))) @ yaw @ Matrix.Translation(-m0((ANK[0], ANK[1], 0)))
        rl, hl = g(o + '.roll'), g(o + '.heel'); bp, hp = Vector((0, BALL[1], .012)), Vector((0, .05, .0)); R = Matrix.Translation(bp) @ Matrix.Rotation(rad(rl), 4, 'X') @ Matrix.Translation(-bp) @ Matrix.Translation(hp) @ Matrix.Rotation(rad(-hl), 4, 'X') @ Matrix.Translation(-hp); ft = flat @ R @ REST['foot' + s]
        hip = (W['hips'] @ REST['hips'].inverted() @ REST['leg' + s]).translation; kp = (W['hips'] @ REST['hips'].inverted()).to_3x3() @ Vector((k * (.10 + g('knee.out') + g(f'knee{s}.out')), -1, 0)) + (yaw @ Vector((0, -.6, 0))); kn, an = bend(hip, ft.translation.copy(), K1, K2, kp); yl, ys = (kn - hip).normalized(), (an - kn).normalized(); z = -(ys - yl * ys.dot(yl))
        if z.length < 1e-3: z = kp
        put('leg' + s, world=frame(hip, yl, z)); xk = yl.cross((z - yl * z.dot(yl)).normalized()); put('shin' + s, world=frame(kn, ys, xk.cross(ys))); ft.translation = an; put(o, world=ft); put('toe' + s, Matrix.Rotation(rad(rl * .95 + g(o + '.toe')), 4, 'X'))
    # The coat: each flap is pushed by the leg under it and swings after it.
    def swing(s): d = (W['leg' + s].to_3x3() @ Vector((0, 1, 0))); h = W['hips'].to_3x3() @ REST['hips'].to_3x3().inverted(); d = h.inverted() @ d; return math.degrees(math.atan2(-d.y, -d.z))
    l, r = swing('L'), swing('R'); c.coat = (l, r); put('coatL', rot(max(l, -8) * .98 + 3 + g('coat.f'))); put('coatR', rot(max(r, -8) * .98 + 3 + g('coat.f'))); put('coatB', rot(max(-min(l, r), 0) * .85 + 2 + g('coat.b'), 0, g('coat.l')))
    return W, loc


def bake(c):
    """Turns the controls into keys on the bones, one Blender action per movement."""
    act = bpy.data.actions.new(c.name); fr = list(range(0, c.N + 1, c.step)); over[0] = 0; Q = {n: [] for n in BONES}; P = {n: [] for n in BONES}; feet = {'L': [], 'R': []}
    for f in fr:
        W, loc = solve(c, f)
        for n in BONES: l, q, _ = loc[n].decompose(); prev = Q[n][-1] if Q[n] else None; Q[n].append(-q if prev and prev.dot(q) < 0 else q); P[n].append(l)
        for s in 'LR': feet[s].append((W['toe' + s].translation.copy(), (W['foot' + s] @ REST['foot' + s].inverted() @ Vector((ANK[0] * (1 if s == 'L' else -1), .05, 0)))))
    if c.name in ('walk', 'carry', 'sneak'): # cloth trails: blur and delay round the loop
        n = len(fr) - 1
        for b in ('coatL', 'coatR', 'coatB'):
            a = [2 * math.atan2(q.x, q.w) for q in Q[b][:n]]; lagged = [sum(a[(i - j) % n] * w for j, w in enumerate((.10, .20, .26, .22, .14, .08))) for i in range(n)]; Q[b] = [Quaternion((1, 0, 0), lagged[i % n]) for i in range(n + 1)]
    seam = 0
    for n in BONES:
        if c.loop: seam = max(seam, math.degrees(Q[n][0].rotation_difference(Q[n][-1]).angle) % 360, (P[n][0] - P[n][-1]).length * 100); Q[n][-1] = Q[n][0].copy() if Q[n][-1].dot(Q[n][0]) > 0 else -Q[n][0]; P[n][-1] = P[n][0]
        for path, vals, size in ((f'pose.bones["{n}"].rotation_quaternion', Q[n], 4), (f'pose.bones["{n}"].location', P[n], 3)):
            if size == 3 and n not in ('hips', 'prop', 'browL', 'browR'): continue
            for i in range(size):
                fc = act.fcurves.new(path, index=i, action_group=n); fc.keyframe_points.add(len(fr)); fc.keyframe_points.foreach_set('co', [x for f, v in zip(fr, vals) for x in (f, v[i])]); [setattr(p, 'interpolation', 'LINEAR') for p in fc.keyframe_points]; fc.update()
    slide = 0
    if c.stride: # a foot on the ground must move back exactly as fast as the person moves forward
        for s in 'LR':
            for i in range(len(fr) - 1):
                for j in (0, 1):
                    a, b = feet[s][i][j], feet[s][i + 1][j]; z0 = .026 if j == 0 else .0
                    if a.z < z0 + .002 and b.z < z0 + .002: slide = max(slide, (b - a - Vector((0, c.stride / FPS, 0))).to_2d().length * 100)
    print(f'CLIP {c.name}: {c.N / FPS:.2f} s, seam {seam:.4f} deg/cm, reach {max(over[0], 0) * 100:.2f} cm' + (f', slide {slide:.3f} cm per frame at {c.stride:.2f}/s' if c.stride else '')); return act
