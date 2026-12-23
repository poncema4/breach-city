"""Contact renders of drafts: each model twice, front and back, in one picture. -- name... [dusk] [tint]"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import MODELS, ROOT, lin

TINT = [('#8c5b49', '#b99a7c'), ('#a98f72', '#d2c1a3'), ('#5e6d7d', '#8796a5'), ('#b7a88f', '#d8ccb6'), ('#6d5a5c', '#9f8a86'), ('#7f8890', '#a9b0b5')]


def scene(dusk, w=1500, h=900):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 24
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, -0.02))
    g = bpy.data.materials.new('ground'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.1, 0.11, 1); bpy.context.object.data.materials.append(g)
    W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True
    b = W.node_tree.nodes['Background']; b.inputs[0].default_value = (0.16, 0.2, 0.36, 1) if dusk else (0.62, 0.7, 0.82, 1); b.inputs[1].default_value = 0.5 if dusk else 0.75
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(s)
    s.rotation_euler = (math.radians(50), 0, math.radians(-10)); s.data.angle = 0.03
    s.data.energy, s.data.color = (0.9, (1, 0.62, 0.42)) if dusk else (3.2, (1, 0.93, 0.84))
    return sc


def light_up(m, dusk):
    t, p = m.node_tree, m.node_tree.nodes['Principled BSDF']
    if m.name.startswith(('Light', 'Head')):
        p.inputs['Emission Color'].default_value = (1, 0.72, 0.36, 1); p.inputs['Emission Strength'].default_value = 3 if dusk else 0.5
    if m.name.startswith('Window') and dusk:
        n = t.nodes.new; uv, fl, ns, gt, mu = n('ShaderNodeUVMap'), n('ShaderNodeVectorMath'), n('ShaderNodeTexWhiteNoise'), n('ShaderNodeMath'), n('ShaderNodeMath')
        fl.operation = 'FLOOR'; ns.noise_dimensions = '2D'; gt.operation = 'LESS_THAN'; gt.inputs[1].default_value = 0.6; mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 2.0
        for a, b in ((uv, fl), (fl, ns), (ns, gt), (gt, mu)): t.links.new(a.outputs[0], b.inputs[0])
        t.links.new(mu.outputs[0], p.inputs['Emission Strength']); p.inputs['Emission Color'].default_value = (1, 0.55, 0.2, 1)


def load(name, at, rot=0, tint=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, name + '.glb'))
    ob = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
    ob.rotation_mode = 'XYZ'; ob.location = at; ob.rotation_euler = (0, 0, math.radians(rot))
    for m in ob.data.materials:
        k = m.name.split('.')[0]
        if tint and k in ('Wall_main', 'Wall_trim', 'Paint'): m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(tint[k == 'Wall_trim']), 1)
    return ob


def shoot(sc, objs, path, az=32, el=24, fit=1.05):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
    lo, hi = Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 70
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    q = (-d).to_track_quat('-Z', 'Y'); cam.rotation_euler = q.to_euler()
    ax, ay = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    tx = 36 / 2 / 70; ty = tx * sc.render.resolution_y / sc.render.resolution_x
    t = (lo + hi) / 2
    for _ in range(4):  # center, then back off until everything fits
        dist = max(max(abs((p - t).dot(ax)) / tx, abs((p - t).dot(ay)) / ty) + (p - t).dot(d) for p in pts) * fit
        u = [(p - t).dot(ax) / (dist - (p - t).dot(d)) for p in pts]; v = [(p - t).dot(ay) / (dist - (p - t).dot(d)) for p in pts]
        t = t + ax * (max(u) + min(u)) / 2 * dist + ay * (max(v) + min(v)) / 2 * dist
    cam.location = t + d * dist
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    dusk, names = 'dusk' in args, [a for a in args if a not in ('dusk', 'sheet')]
    out = os.path.join(ROOT, 'media', 'art-edge'); os.makedirs(out, exist_ok=True)
    groups = [names] if 'sheet' in args else [[n] for n in names]
    for g in groups:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = scene(dusk); a = math.radians(32); right = Vector((math.cos(a), math.sin(a), 0)); back = Vector((-math.sin(a), math.cos(a), 0))
        if len(g) == 1:
            step = 13 if g[0].startswith('office') else 4
            objs = [load(g[0], (0, 0, 0)), load(g[0], right * step, 180)]; name = g[0]
        else:
            small = not g[0].startswith('office')
            objs = [load(n, right * (i % (4 if small else 5)) * (2.4 if small else 13.5) + back * (i // (4 if small else 5)) * (3.2 if small else 17), 0, None if small else TINT[i % 6]) for i, n in enumerate(g)]; name = 'street' if small else 'sheet'
            if small: objs += [load(n, right * (i % 4) * 2.4 - back * 3.4, 180) for i, n in enumerate(g[:4])]
        for m in bpy.data.materials: light_up(m, dusk) if m.use_nodes and m.name != 'ground' else None
        shoot(sc, objs, os.path.join(out, name + ('-dusk' if dusk else '') + '.png'))
