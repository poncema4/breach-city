"""Shared kit for the pictures inside the tools: the city's models and materials in evening light. Headless Blender.

A picture is drawn in the units of the tool's own drawing: x to the right, y down, 10 units to one Blender unit, and the
camera looks along +Y from slightly above. `shot('name', x0, y0, x1, y1)` writes media/tools-art/name.png with a clear
background unless sky=True. pack.mjs turns the pictures into the files that the site loads.
"""
import json
import math
import os
import struct
import sys

import bpy
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODELS, OUT = os.path.join(ROOT, 'art', 'export'), os.path.join(ROOT, 'media', 'tools-art')
os.makedirs(OUT, exist_ok=True)
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SAMPLES = int(os.environ.get('SPP', 48))
lin = lambda h: tuple((lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 6))  # the laptop stays usable
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'

MAT = {}


def mat(name, color, rough=0.55, metal=0.0, wear=0.25, bump=0.15, grain=1.0, glow=0.0, coat=0.0, stretch=(1, 1, 1), panes=False):
    """A painted, worn surface. No surface in the city is one flat color, so none is here either."""
    if name in MAT: return MAT[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']
    c = lin(color) if isinstance(color, str) else tuple(color)[:3]
    tc, mp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(tc.outputs['Object'], mp.inputs[0])
    big, fine = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = 0.9 * grain; big.inputs['Detail'].default_value = 6; fine.inputs['Scale'].default_value = 9 * grain; fine.inputs['Detail'].default_value = 4
    for q in (big, fine): L.new(mp.outputs[0], q.inputs['Vector'])
    ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; L.new(big.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 0.8; L.new(fine.outputs[0], ad.inputs[2])
    mr = N.new('ShaderNodeMapRange'); L.new(ad.outputs[0], mr.inputs[0]); mr.inputs[1].default_value = 0.6; mr.inputs[2].default_value = 1.2; mr.inputs[3].default_value = 1 - wear; mr.inputs[4].default_value = 1 + wear * 0.6
    s = N.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; s.inputs[0].default_value = c; L.new(mr.outputs[0], s.inputs['Scale']); L.new(s.outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    if bump: b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = 0.04; L.new(fine.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal'])
    if panes:  # somebody is still at work behind some of the windows
        uv, fl, wn, lt, mm = N.new('ShaderNodeUVMap'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeTexWhiteNoise'), N.new('ShaderNodeMath'), N.new('ShaderNodeMath'); fl.operation = 'FLOOR'; lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = 0.42; mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = glow
        L.new(uv.outputs[0], fl.inputs[0]); L.new(fl.outputs[0], wn.inputs['Vector']); L.new(wn.outputs['Value'], lt.inputs[0]); L.new(lt.outputs[0], mm.inputs[0]); L.new(mm.outputs[0], p.inputs['Emission Strength']); p.inputs['Emission Color'].default_value = (1, 0.5, 0.18, 1); p.inputs['Base Color'].default_value = (0.02, 0.03, 0.045, 1); [L.remove(q) for q in list(L) if q.to_socket == p.inputs['Base Color']]
    elif glow: p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = glow
    MAT[name] = m
    return m


STEEL = lambda: mat('steel', '#8b979e', 0.38, 0.85, 0.3)
DARK = lambda: mat('dark', '#262e35', 0.5, 0.6, 0.35)
BRASS = lambda: mat('brass', '#c79a4a', 0.28, 1.0, 0.25, 0.08)
STONE = lambda: mat('stone', '#8f887a', 0.9, 0, 0.45, 0.5)
COPE = lambda: mat('cope', '#b3a992', 0.85, 0, 0.35, 0.35)
WOOD = lambda: mat('wood', '#7a5434', 0.62, 0, 0.5, 0.35, 1.4, stretch=(0.25, 2.5, 2.5))
RED = lambda: mat('red', '#c0402a', 0.4, 0, 0.25, 0.1, coat=0.3)
CREAM = lambda: mat('cream', '#e9dfc8', 0.5, 0, 0.18, 0.1, coat=0.2)
SLATE = lambda: mat('slate', '#34454f', 0.45, 0.3, 0.3, 0.12)
RUBBER = lambda: mat('rubber', '#15191c', 0.75, 0, 0.3, 0.2)
LAMP = lambda: mat('lampglow', '#ffb861', 0.4, glow=9)
CONCRETE = lambda: mat('concrete', '#7f8482', 0.9, 0, 0.4, 0.4)
GREEN = lambda: mat('green', '#3f8f77', 0.42, 0, 0.25, 0.1, coat=0.25)


def _add(ob, m, bevel, seg=3, smooth=False):
    if ob.data and m: ob.data.materials.clear(); ob.data.materials.append(m)
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.harden_normals = False
    if smooth:
        for p in ob.data.polygons: p.use_smooth = True
    return ob


def X(x): return x / 10
def Zz(y): return -y / 10


def box(x0, y0, x1, y1, d0, d1, m, bevel=0.06):
    """A block in drawing units; d0 to d1 is its depth, away from the viewer is positive (in drawing units too)."""
    a, b, c, d = X(x0), X(x1), Zz(y1), Zz(y0); f, g = d0 / 10, d1 / 10
    me = bpy.data.meshes.new('box'); v = [(x, y, z) for z in (c, d) for x, y in ((a, f), (b, f), (b, g), (a, g))]
    me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    ob = bpy.data.objects.new('box', me); sc.collection.objects.link(ob); return _add(ob, m, bevel)


def rod(p0, p1, r, m, seg=32, bevel=0.0, r2=None):
    """A round bar between two points given as (x, y, depth)."""
    a, b = (Vector((X(p[0]), p[2] / 10, Zz(p[1]))) for p in (p0, p1)); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r / 10, radius2=(r if r2 is None else r2) / 10, depth=d.length, location=(a + b) / 2)
    ob = bpy.context.object; ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); _add(ob, m, bevel)
    for p in ob.data.polygons: p.use_smooth = len(p.vertices) == 4
    return ob


def ball(x, y, d, r, m, squash=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r / 10, location=(X(x), d / 10, Zz(y))); ob = bpy.context.object; ob.scale = squash
    return _add(ob, m, 0, smooth=True)


def ring(x, y, d, R, r, m, face=True):
    bpy.ops.mesh.primitive_torus_add(major_radius=R / 10, minor_radius=r / 10, major_segments=56, minor_segments=16, location=(X(x), d / 10, Zz(y))); ob = bpy.context.object
    if face: ob.rotation_euler = (math.radians(90), 0, 0)
    return _add(ob, m, 0, smooth=True)


def plate(pts, d0, d1, m, bevel=0.05, holes=()):
    """A flat outline cut from sheet: points in drawing units, holes as lists of points."""
    cu = bpy.data.curves.new('plate', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = (d1 - d0) / 20 - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 2
    for pl in (pts, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(pl) - 1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, pl): q.co = (X(x), Zz(y), 0, 1)
    ob = bpy.data.objects.new('plate', cu); sc.collection.objects.link(ob); cu.materials.append(m)
    ob.rotation_euler = (math.radians(90), 0, 0); ob.location = (0, (d0 + d1) / 20, 0); return ob


def tube(pts, r, m, smooth=True):
    """A bent pipe or cable through points (x, y, depth)."""
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r / 10; cu.bevel_resolution = 6; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for q, (x, y, d) in zip(s.points, pts): q.co = (X(x), d / 10, Zz(y), 1); q.radius = 1
    s.use_smooth = smooth; ob = bpy.data.objects.new('tube', cu); sc.collection.objects.link(ob); cu.materials.append(m); return ob


def arc(cx, cy, R, a0, a1, d=0, n=24): return [(cx + R * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + R * math.sin(math.radians(a0 + (a1 - a0) * i / n)), d) for i in range(n + 1)]


SEEN = {}


def colors(name):
    """The real paint of a model. Its color channel in the mesh holds shade and movement for the game, and no color."""
    b = open(os.path.join(MODELS, name + '.glb'), 'rb').read(); j = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])
    return {m['name'].split('.')[0]: tuple(m.get('pbrMetallicRoughness', {}).get('baseColorFactor', (0.8, 0.8, 0.8, 1)))[:3] for m in j['materials']}


def model(name, x, y, d=0, scale=1.0, turn=90, tint=None, lit=True, tilt=0):
    """One of the city's own models. turn=90 drives to the right."""
    if name not in SEEN:
        was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, name + '.glb')); new = [o for o in bpy.data.objects if o not in was and o.type == 'MESH']
        SEEN[name + ':paint'] = colors(name); SEEN[name] = [(o.data, o.matrix_world.copy()) for o in new]
        for o in [o for o in bpy.data.objects if o not in was]: bpy.data.objects.remove(o)
    out = []
    for me, w in SEEN[name]:
        me = me.copy(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
        o.matrix_world = Matrix.Translation((X(x), d / 10, Zz(y))) @ Matrix.Rotation(math.radians(tilt), 4, 'Y') @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Scale(scale, 4) @ w
        for i, q in enumerate(me.materials):
            k = q.name.split('.')[0]; c = lin('#4f6b43') if k == 'Leaf' else SEEN[name + ':paint'].get(k, (0.5, 0.5, 0.5))
            if tint and k in tint: c = lin(tint[k])
            glow = 5 if lit and k in ('Light', 'Lamp', 'Head') else 2.2 if lit and k == 'Window' else 0
            metal = 0.8 if k in ('Zinc', 'Steel', 'Chrome', 'Brass') else 0
            me.materials[i] = mat(f'{k}-{"".join("%02x" % int(min(1, v) * 255) for v in c)}-{glow}', (1, 0.55, 0.22) if glow else c, 0.12 if k in ('Glass', 'Window') else 0.42, metal, 0.18, 0.06, glow=glow, panes=k == 'Window' and glow)
        out.append(o)
    return out


def world(strength=0.75, warm=True):
    """Evening sky: a glow low on the right, deep blue above. It lights everything and shows in shiny things."""
    w = bpy.data.worlds.new('evening'); sc.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = N['Background']; bg.inputs[1].default_value = strength
    g, sp, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB'); L.new(g.outputs['Generated'], sp.inputs[0]); L.new(sp.outputs['Z'], r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0.0; e[0].color = (0.62, 0.34, 0.24, 1) if warm else (0.4, 0.42, 0.46, 1); e[1].position = 0.75; e[1].color = (0.09, 0.16, 0.3, 1); q = r.color_ramp.elements.new(0.22); q.color = (0.36, 0.36, 0.46, 1)
    L.new(r.outputs[0], bg.inputs[0])


def lights(key=3.4, fill=0.7):
    for name, rot, e, c, ang in (('key', (52, 0, 38), key, (1, 0.78, 0.55), 0.08), ('fill', (58, 0, -48), fill, (0.55, 0.72, 1), 0.5)):
        s = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')); sc.collection.objects.link(s); s.rotation_euler = [math.radians(v) for v in rot]; s.data.energy = e; s.data.color = c; s.data.angle = ang


CAM = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(CAM); sc.camera = CAM; CAM.data.type = 'ORTHO'


def shot(name, x0, y0, x1, y1, px=3.0, tilt=8.0, sky=False, transparent=None):
    """Photograph a rectangle of the drawing. `px` picture points for each unit of the drawing."""
    w, h = x1 - x0, y1 - y0; sc.render.film_transparent = (not sky) if transparent is None else transparent
    sc.render.resolution_x, sc.render.resolution_y = round(w * px), round(h * px); CAM.data.ortho_scale = max(w, h) / 10
    c = Vector((X((x0 + x1) / 2), 0, Zz((y0 + y1) / 2))); t = math.radians(tilt); CAM.location = c + Vector((0, -math.cos(t), math.sin(t))) * 120; CAM.rotation_euler = (math.radians(90) - t, 0, 0); CAM.data.clip_end = 2000
    sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); print('SHOT', name, sc.render.resolution_x, sc.render.resolution_y, flush=True)


def clear():
    for o in list(bpy.data.objects):
        if o.type not in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)


world(); lights()
