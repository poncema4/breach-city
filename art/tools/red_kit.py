"""What the scripts for the attacker's tools share on top of kit_tools: soft shadows on a clear background, wooden and steel frames, screws."""
import random
from kit_tools import *

want = lambda n: not args or n in args


def catcher(d=0, y=None):
    """Something that only shows the shadows that fall on it: a wall behind the thing at depth d, or a floor at height y."""
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, d / 10, 0) if y is None else (0, 0, Zz(y))); o = bpy.context.object
    if y is None: o.rotation_euler = (math.radians(90), 0, 0)
    o.is_shadow_catcher = True; o['shade'] = 1; return o


def point(x, y, d, power, color=(1, 0.72, 0.42), size=0.5):
    bpy.ops.object.light_add(type='POINT', location=(X(x), d / 10, Zz(y))); o = bpy.context.object; o.data.energy = power; o.data.color = color; o.data.shadow_soft_size = size; o['mine'] = 1; return o


def studio():
    """Bright and dark stripes behind the camera, only seen in reflections. A flat metal face shows them, so it looks like metal and not like paint."""
    m = bpy.data.materials.new('studio'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N['Principled BSDF']); e, tc, mp = N.new('ShaderNodeEmission'), N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, math.radians(38), 0); L.new(tc.outputs['Object'], mp.inputs[0]); out = None
    for scale, k in ((0.05, 0.6), (0.21, 0.5)):
        st, ns, mr = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMapRange'); st.inputs['Scale'].default_value = (scale * 2.2, 1, scale * 0.25); L.new(mp.outputs[0], st.inputs[0]); L.new(st.outputs[0], ns.inputs['Vector']); ns.inputs['Detail'].default_value = 1; mr.inputs[1].default_value = 0.42; mr.inputs[2].default_value = 0.66; mr.inputs[3].default_value = 0.04; mr.inputs[4].default_value = 1.7 * k; mr.interpolation_type = 'SMOOTHSTEP'; L.new(ns.outputs[0], mr.inputs[0])
        if out: a = N.new('ShaderNodeMath'); L.new(out, a.inputs[0]); L.new(mr.outputs[0], a.inputs[1]); out = a.outputs[0]
        else: out = mr.outputs[0]
    L.new(out, e.inputs[1]); e.inputs[0].default_value = (1, 0.86, 0.68, 1); L.new(e.outputs[0], N['Material Output'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(15, -45, -8)); o = bpy.context.object; o.scale = (160, 160, 1); o.rotation_euler = (math.radians(90), 0, 0); bpy.ops.object.transform_apply(location=False); o.data.materials.append(m)
    for k in ('camera', 'diffuse', 'transmission', 'shadow', 'volume_scatter'): setattr(o, 'visible_' + k, False)


def fresh():
    clear(); studio()
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' and o.get('mine'): bpy.data.objects.remove(o)
    mood()


def mood(sky=0.75, key=3.4, fill=None):
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = sky; bpy.data.lights['key'].energy = key; bpy.data.lights['fill'].energy = key * 0.2 if fill is None else fill


def screw(x, y, d, r=2.2, m=None, turn=30):
    rod((x, y, d - 0.9), (x, y, d + 1), r, m or BRASS(), 24, 0.03); c, s = math.cos(math.radians(turn)) * r * 0.75, math.sin(math.radians(turn)) * r * 0.75
    tube([(x - c, y - s, d - 0.95), (x + c, y + s, d - 0.95)], r * 0.13, DARK(), False)


def frame(w, h, t, along, across, d=8, bevel=0.12):
    """Four bars with mitred corners around a clear middle: the grain runs along each of them."""
    for pts, m in (([(0, 0), (w, 0), (w - t, t), (t, t)], along), ([(0, h), (t, h - t), (w - t, h - t), (w, h)], along), ([(0, 0), (t, t), (t, h - t), (0, h)], across), ([(w, 0), (w, h), (w - t, h - t), (w - t, t)], across)): plate(pts, -d, 0, m, bevel)


def oak(name='oak', color='#5f3f22', across=False, wear=0.55): return mat(name, color, 0.5, 0, wear, 0.45, 1.6, coat=0.25, stretch=(3, 3, 0.18) if across else (0.18, 3, 3))


def lamp(x, y, d, r, on, color='#ffb861', off='#4a4038'):
    """A small signal lamp in a brass ring, seen from the front."""
    ring(x, y, d - 1, r * 0.86, r * 0.2, BRASS()); rod((x, y, d - 1), (x, y, d + 1), r * 0.92, DARK())
    ball(x, y, d - 0.6, r * 0.74, mat(f'glass-{color}-{on}', color if on else off, 0.12, glow=1.1 if on else 0, wear=0.1, bump=0, coat=1), (1, 0.6, 1))


def pixels(name, fn):
    """Works on a finished picture as numbers: rows from the top, four channels, 0 to 1 as on the screen."""
    import numpy as np
    f = os.path.join(OUT, name + '.png'); im = bpy.data.images.load(f, check_existing=False); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); save(name, fn(a.reshape(h, w, 4)[::-1].copy()))


def save(name, a):
    import numpy as np
    h, w = a.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=True); im.pixels.foreach_set(np.clip(a, 0, 1)[::-1].astype(np.float32).ravel()); im.filepath_raw = os.path.join(OUT, name + '.png'); im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im); print('SHOT', name, w, h, flush=True)


def level(name, color, keep=1.0):
    """Moves the average color of a picture to a color of the interface. keep: how much of the light and dark stays."""
    c = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    def f(a):
        m = a[..., :3].reshape(-1, 3).mean(0); a[..., :3] = c + (a[..., :3] - m) * keep; return a
    pixels(name, f)


_shot = shot


def shot(name, *a, **k):
    """A picture with a shadow on nothing: the shadow fades out before the edge of the picture, so no straight cut can be seen."""
    import numpy as np
    _shot(name, *a, **k)
    if not any(o.get('shade') for o in bpy.data.objects): return
    def fade(q):
        h, w = q.shape[:2]; y, x = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(x + 0.5, w - x - 0.5) / w, np.minimum(y + 0.5, h - y - 0.5) / h); soft = np.clip(e / 0.10, 0, 1); al = q[..., 3]; dark = q[..., :3].max(-1) < 0.12; low = np.clip((al - 0.04) / 0.9, 0, 1); q[..., 3] = np.where(dark & (al < 0.97), low * soft, al); return q
    pixels(name, fade)


def rounded(x0, y0, x1, y1, r, n=8): return [(p[0], p[1]) for c in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)) for p in arc(c[0], c[1], r, c[2], c[2] + 90, 0, n)]
def disc(x, y, r, n=48): return [(p[0], p[1]) for p in arc(x, y, r, 0, 360 - 360 / n, 0, n - 1)]


LAMP = lambda: mat('lampsoft', '#ffa94a', 0.3, glow=1.6, bump=0, wear=0.08, coat=1)
