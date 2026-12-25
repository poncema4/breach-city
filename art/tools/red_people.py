"""Portraits of the people of the city, for the attacker's tools: the same figures as in the rooms, head and shoulders, with four faces each.

blender -b --factory-startup -P art/tools/red_people.py -- [name ...]   writes face-<name>.png: friendly, unsure, doubtful and reading, side by side
"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_tools import *

sc.render.use_persistent_data = True
SRC = os.path.join(ROOT, 'src', 'city', 'people-cast.ts'); EXP = os.path.join(ROOT, 'art', 'people', 'export')
text = open(SRC, encoding='utf8').read()
SLOTS = re.findall(r"'(\w+)'", re.search(r'SLOTS = \[(.*?)\]', text, re.S).group(1))


def paints(src):
    """`{ skin: '#..', top: ['#..', W.Dots, '#..'] }` as a dictionary of (color, weave, second color)."""
    out = {}
    for k, one, many in re.findall(r"(\w+): (?:'(#[0-9a-f]{6})'|\[([^\]]*)\])", src):
        c = re.findall(r"#[0-9a-f]{6}", many) if many else [one]
        if not c[0:1] or not c[0]: continue
        w = re.search(r'W\.(\w+)', many or ''); out[k] = (c[0], w.group(1) if w else 'Plain', c[1] if len(c) > 1 else c[0])
    return out


BASE = paints(re.search(r'const BASE: Paints = \{(.*?)\};', text, re.S).group(1))
CAST = {}
for line in text.splitlines():
    m = re.match(r'  (\w+): \{ size: ([\d.]+),(.*)', line)
    if not m: continue
    head, _, rest = m.group(3).partition('wardrobe:'); own = {**BASE, **paints(head)}; CAST[m.group(1)] = [own] + [{**own, **paints(x)} for x in re.findall(r'\{([^{}]*)\}', rest)]
# Everybody who can be met: the figure, which of its clothes, and colors of their own.
WHO = {n: (n, 0, {}) for n in ('nadia', 'margot', 'ruben', 'grace', 'theo', 'yusuf', 'sofia', 'amara', 'mei', 'arthur', 'joss', 'marta')}
WHO.update(helena=('margot', 2, {}), tamsin=('nadia', 1, {}), colette=('nadia', 2, {}), ines=('sofia', 2, {}), priya=('sofia', 0, {'hair': ('#17120f', 'Plain', '#3c312b'), 'top': ('#e9d6a8', 'Knit', '#a8402c'), 'accent': ('#2f6d6a', 'Plain', '#2f6d6a')}),
           marcus=('yusuf', 1, {}), omar=('theo', 1, {}), jonah=('theo', 2, {}), piet=('arthur', 2, {}), leo=('ruben', 1, {}))


def surface(slot, p):
    color, weave, second = p; m = bpy.data.materials.new(slot); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; c, c2 = lin(color), lin(second)
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'Col2'; sp = N.new('ShaderNodeSeparateColor'); L.new(at.outputs['Color'], sp.inputs[0]); tc = N.new('ShaderNodeTexCoord')
    base = N.new('ShaderNodeMix'); base.data_type = 'RGBA'; base.inputs[0].default_value = 0; base.inputs[6].default_value = (*c, 1); base.inputs[7].default_value = (*c2, 1); rough, spec = 0.85, 0.2
    def noise(scale, detail=3, stretch=(1, 1, 1)): mp, n = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'); mp.inputs['Scale'].default_value = stretch; L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; return n.outputs[0]
    def bump(h, k, d=0.002): q = N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = k; q.inputs['Distance'].default_value = d; L.new(h, q.inputs['Height']); L.new(q.outputs[0], b.inputs['Normal'])
    def ramp(v, a, z): r = N.new('ShaderNodeMapRange'); L.new(v, r.inputs[0]); r.inputs[1].default_value = a; r.inputs[2].default_value = z; return r.outputs[0]
    if slot == 'eye':
        uv, sub, div = N.new('ShaderNodeUVMap'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = (0.5, 0.7, 0); div.operation = 'SCALE'; div.inputs['Scale'].default_value = 1 / 0.3; L.new(uv.outputs[0], sub.inputs[0]); L.new(sub.outputs[0], div.inputs[0])
        def disc(v, r, soft=0.02): q = N.new('ShaderNodeVectorMath'); q.operation = 'DISTANCE'; q.inputs[1].default_value = v; L.new(div.outputs[0], q.inputs[0]); return ramp(q.outputs['Value'], r + soft, r - soft)
        def over(under, mask, col): x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(mask, x.inputs[0]); (L.new(under, x.inputs[6]) if not isinstance(under, tuple) else setattr(x.inputs[6], 'default_value', under)); x.inputs[7].default_value = col; return x.outputs[2]
        o = over((0.86, 0.82, 0.75, 1), disc((0, 0, 0), 0.46), (*[v * 0.35 for v in c], 1)); o = over(o, disc((0, 0, 0), 0.40, 0.04), (*[min(1, v * 1.5) for v in c], 1)); o = over(o, disc((0, 0, 0), 0.26), (0.012, 0.009, 0.008, 1)); L.new(o, b.inputs['Base Color'])
        k = disc((-0.115, -0.095, 0), 0.085); L.new(k, b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, 0.95, 0.88, 1); b.inputs['Roughness'].default_value = 0.35; return m
    if slot in ('skin', 'lips'):
        red = N.new('ShaderNodeMix'); red.data_type = 'RGBA'; k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.6; L.new(sp.outputs['Blue'], k.inputs[0]); L.new(k.outputs[0], red.inputs[0]); red.inputs[6].default_value = (*c, 1); red.inputs[7].default_value = (min(1, c[0] * 1.1), c[1] * 0.62, c[2] * 0.56, 1); base = red
        b.inputs['Subsurface Weight'].default_value = 0.18; b.inputs['Subsurface Radius'].default_value = (0.02, 0.007, 0.004); b.inputs['Subsurface Scale'].default_value = 1; rough = 0.62; bump(noise(260), 0.08)
    elif slot in ('hair', 'brow'):
        rough = 0.5 if weave != 'Curl' else 0.85; n = noise(170, 4) if weave == 'Curl' else noise(60, 4, (2.6, 2.6, 0.10)); L.new(ramp(n, 0.5, 0.95), base.inputs[0]); bump(n, 0.55 if weave == 'Curl' else 0.28, 0.004)
    elif slot in ('metal', 'frame'):
        b.inputs['Metallic'].default_value = 1; rough = 0.28; lp, tr, mx = N.new('ShaderNodeLightPath'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')  # thin frames draw no lines on a face
        L.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
    elif slot in ('badge', 'device', 'button', 'helmet', 'teeth'): rough, spec = 0.4, 0.5
    else:
        if weave in ('Sailor', 'Rib', 'Knit', 'Pinstripe', 'Check', 'Window'):
            w = N.new('ShaderNodeTexWave'); w.bands_direction = 'Z' if weave == 'Sailor' else 'X'; w.inputs['Scale'].default_value = {'Sailor': 7.5, 'Rib': 38, 'Knit': 26, 'Pinstripe': 14, 'Check': 9, 'Window': 8}[weave]; w.inputs['Distortion'].default_value = 0; L.new(tc.outputs['Object'], w.inputs['Vector'])
            if weave in ('Rib', 'Knit'): bump(w.outputs[1], 0.5, 0.004)
            else: L.new(ramp(w.outputs[1], *((0.48, 0.56) if weave == 'Sailor' else (0.88, 0.95))), base.inputs[0])
        elif weave == 'Tweed': L.new(ramp(noise(330, 1), 0.45, 0.62), base.inputs[0]); bump(noise(330), 0.4)
        else: bump(noise(400), 0.3)
    v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; L.new(base.outputs[2], v.inputs[0]); L.new(sp.outputs['Green'], v.inputs['Scale']); L.new(v.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec; return m


def load(who):
    fig, outfit, more = WHO[who]; clear(); pal = {**CAST[fig][outfit], **more}
    if 'lips' not in pal: s = lin(pal['skin'][0]); pal['lips'] = (tuple(v * k for v, k in zip(s, (0.78, 0.52, 0.52))), 'Plain', pal['skin'][0])
    bpy.ops.import_scene.gltf(filepath=os.path.join(EXP, fig + '.glb')); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = next(o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) > 500); me = ob.data; col = me.color_attributes[0]
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o is not ob: bpy.data.objects.remove(o)
    corner = col.domain == 'CORNER'; val = {}
    for i, l in enumerate(me.loops): val.setdefault(l.vertex_index, tuple(col.data[i if corner else l.vertex_index].color))
    c2 = me.color_attributes.new('Col2', 'FLOAT_COLOR', 'POINT'); slot = {}
    for i, v in val.items(): slot[i] = min(len(SLOTS) - 1, round(v[0] * 255 / 8)); ao = 0.45 + 0.55 * v[3]; c2.data[i].color = (0, v[1] * 2 * ao, v[2], 1)
    me.materials.clear(); at = {}
    for p in me.polygons:
        s = slot[p.vertices[0]]
        if s not in at: n = SLOTS[s]; at[s] = len(me.materials); c = pal.get(n, ('#888888', 'Plain', '#888888')); me.materials.append(surface(n, c) if isinstance(c[0], str) else surface(n, ('#%02x%02x%02x' % tuple(int(255 * (12.92 * v if v < 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055)) for v in c[0]), c[1], c[2])))
        p.material_index = at[s]
    lips = [i for i, s in slot.items() if SLOTS[s] in ('lips', 'mouth')]; return arm, ob, lips, [me.vertices[i].co.copy() for i in lips]


def spin(arm, name, deg, axis='X', move=(0, 0, 0)):
    pb = arm.pose.bones.get(name)
    if pb: h = pb.matrix.translation.copy(); pb.matrix = Matrix.Translation(h + Vector(move)) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ pb.matrix; bpy.context.view_layer.update()


def face(arm, ob, lips, rest, lid=0, look=0, brow=(0, 0), tilt=(0, 0), jaw=0, corner=0.0, nod=0, lean=0):
    for pb in arm.pose.bones: pb.matrix_basis.identity()
    bpy.context.view_layer.update(); spin(arm, 'head', nod); spin(arm, 'head', lean, 'Y')
    for i, s in enumerate('LR'): spin(arm, 'eye' + s, look); spin(arm, 'lid' + s, lid + look * 0.8); spin(arm, 'brow' + s, tilt[i] * (1 if s == 'L' else -1), 'Y', (0, 0, brow[i] / 1000))
    spin(arm, 'jaw', jaw); mid = sum((v.y if abs(v.x) < 0.005 else 0) for v in rest)
    for i, v in zip(lips, rest): k = min(1.4, abs(v.x) / 0.026) ** 2; ob.data.vertices[i].co = v + Vector((0, -0.0012 * abs(corner), 0)) - Vector((0, 0, corner / 1000 * k)) + Vector((0, 0, corner / 2600))


FACES = [dict(), dict(brow=(3, 6), tilt=(6, -4), lid=4, corner=3.6, lean=3), dict(brow=(-4.5, 1), tilt=(-15, -11), lid=15, corner=8, lean=-4, nod=2), dict(look=20, nod=9, corner=1)]
rim = bpy.data.objects.new('rim', bpy.data.lights.new('rim', 'SUN')); sc.collection.objects.link(rim); rim.rotation_euler = [math.radians(v) for v in (-62, 0, 24)]; rim.data.energy = 1.6; rim.data.color = (0.62, 0.8, 1); rim.data.angle = 0.2
bpy.data.lights['key'].energy = 3.7; bpy.data.lights['key'].angle = 0.25; bpy.data.lights['fill'].energy = 1.1; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.1
S = int(os.environ.get('PX', 150))
import numpy as np
for who in (args or WHO):
    arm, ob, lips, rest = load(who); arm.rotation_mode = 'XYZ'; arm.rotation_euler = (0, 0, math.radians(20)); out = []; high = 1.86 if who in ('grace', 'amara') else 1.775
    w = 0.52 if high < 1.8 else 0.60; CAM.data.ortho_scale = w; c = Vector((0, 0, high - w / 2 + 0.008)); CAM.location = c + Vector((0, -6, 0.35)); CAM.rotation_euler = (math.radians(90) - math.atan2(0.35, 6), 0, 0); sc.render.resolution_x = sc.render.resolution_y = S; sc.render.film_transparent = True
    for k, f in enumerate(FACES):
        face(arm, ob, lips, rest, **f); sc.render.filepath = os.path.join(OUT, f'zz-face-{k}.png'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath); a = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(a); out.append(a.reshape(S, S, 4)); bpy.data.images.remove(im)
    a = np.concatenate(out, 1); im = bpy.data.images.new('strip', S * 4, S, alpha=True); im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(OUT, f'face-{who}.png'); im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im); print('SHOT face', who, flush=True)
print('DONE')
