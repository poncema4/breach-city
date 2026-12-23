"""Preview renders of exported GLBs: blender -b --factory-startup -P render.py -- name [view ...]

Views: day (3/4 front right), dusk (same, windows lit), close, back.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import MODELS, ROOT

CLOSE = {  # target (x, y, z), distance, azimuth from the front to the right, elevation
    'vpn': ((1.0, 0, 19.6), 13, 30, 12), 'mail': ((-1.2, -3, 4), 17, 12, 14), 'proxy': ((0, -3, 4.5), 17, 18, 12),
    'jump': ((0, -2, 5), 20, 14, 8), 'files': ((3, -5, 3), 19, 24, 16), 'boat-mail': ((0, 0, 0.9), 7, -40, 22), 'ferry': ((0, -2.5, 2), 13, 50, 18)}
OUT = os.path.join(ROOT, 'media', 'art-edge')


def windows(m, on):
    """Light panes per UV cell the way the game does."""
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    uv = t.nodes.new('ShaderNodeUVMap')
    fl = t.nodes.new('ShaderNodeVectorMath'); fl.operation = 'FLOOR'
    ns = t.nodes.new('ShaderNodeTexWhiteNoise'); ns.noise_dimensions = '2D'
    gt = t.nodes.new('ShaderNodeMath'); gt.operation = 'LESS_THAN'; gt.inputs[1].default_value = 0.62
    mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 2.2 if on else 0
    t.links.new(uv.outputs[0], fl.inputs[0]); t.links.new(fl.outputs[0], ns.inputs[0]); t.links.new(ns.outputs[0], gt.inputs[0])
    t.links.new(gt.outputs[0], mu.inputs[0]); t.links.new(mu.outputs[0], p.inputs['Emission Strength'])
    p.inputs['Emission Color'].default_value = (1, 0.55, 0.2, 1)
    p.inputs['Roughness'].default_value = 0.2


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    name, views = args[0], args[1:] or ['day', 'close', 'dusk']
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, name + '.glb'))
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    lo, hi = Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.eevee.taa_render_samples = 24
    sc.eevee.use_raytracing = False
    sc.render.resolution_x = sc.render.resolution_y = 900
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -0.02 if 'boat' not in name and name != 'ferry' else 0.0))
    g = bpy.data.materials.new('ground'); g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.1, 0.11, 1)
    bpy.context.object.data.materials.append(g)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-28)); sun.data.angle = 0.03
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 60
    for m in ob.data.materials:
        if m.name == 'Window': windows(m, False); win = m
        if m.name == 'Light': lamp = m
    os.makedirs(OUT, exist_ok=True)
    for v in views:
        dusk = v.startswith('dusk')
        w.node_tree.nodes['Background'].inputs[0].default_value = (0.16, 0.2, 0.36, 1) if dusk else (0.62, 0.7, 0.82, 1)
        w.node_tree.nodes['Background'].inputs[1].default_value = 0.5 if dusk else 0.75
        sun.data.energy, sun.data.color = (0.9, (1, 0.62, 0.42)) if dusk else (3.2, (1, 0.93, 0.84))
        for n in win.node_tree.nodes:
            if n.type == 'MATH' and n.operation == 'MULTIPLY': n.inputs[1].default_value = 2.2 if dusk else 0
        p = lamp.node_tree.nodes['Principled BSDF']
        p.inputs['Emission Color'].default_value = (1, 0.72, 0.36, 1); p.inputs['Emission Strength'].default_value = 3 if dusk else 0.5
        if v == 'close':
            t, d, az, el = CLOSE[name]; t = Vector(t)
        else:
            t, az, el = (lo + hi) / 2, 34, 28
            if v == 'back': az = 214
            if v == 'front': az, el = 0, 8
            d = (hi - lo).length * 1.72
        a, e = math.radians(az), math.radians(el)
        cam.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d
        cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(OUT, f'{name}-{v}.png')
        bpy.ops.render.render(write_still=True)


main()
