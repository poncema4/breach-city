"""Render a finished GLB: blender -b --factory-startup -P art/core/preview.py -- name [view ...]
A view is day|dusk:azimuth:elevation:target_z:height_of_view[:target_x]; azimuth 0 looks at the front, 90 at the right."""
import bpy, sys, os, math
from mathutils import Vector as V
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
name, *views = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.environ.get('ART_OUT') or os.path.join(ROOT, 'art', 'export'), name + '.glb'))
sc = bpy.context.scene
top = max((o.matrix_world @ V(c)).z for o in sc.objects if o.type == 'MESH' for c in o.bound_box)
views = views or [f'dusk:38:30:{top * 0.47}:{max(top * 1.12, 19)}', f'day:30:16:{min(top * 0.3, 5)}:12']
for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try: sc.render.engine = eng; break
    except TypeError: pass
sc.eevee.taa_render_samples = int(os.environ.get("ART_SAMPLES", 24))
sc.view_settings.view_transform = 'AgX'
sc.render.resolution_x = sc.render.resolution_y = 900
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']
sky = name == 'platform'; gz, gs = (-33, 400) if sky else (0, 60)
me = bpy.data.meshes.new('g'); me.from_pydata([(-gs, -gs, gz), (gs, -gs, gz), (gs, gs, gz), (-gs, gs, gz)], [], [(0, 1, 2, 3)])
g = bpy.data.objects.new('g', me); sc.collection.objects.link(g)
gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .1, .11, 1); me.materials.append(gm)
glow = []
for m in bpy.data.materials:
    if m.name.split('.')[0] not in ('Window', 'Light'): continue
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if m.name.startswith('Light'):
        b.inputs['Emission Color'].default_value = (.8, .06, .03, 1) if 'Red' in m.name else (1, .72, .36, 1); glow.append((b, 5.0, 1.2)); continue
    b.inputs['Roughness'].default_value = 0.15
    N = nt.nodes.new; uv = N('ShaderNodeUVMap'); fl = N('ShaderNodeVectorMath'); fl.operation = 'FLOOR'
    wn = N('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '2D'
    st = N('ShaderNodeMath'); st.operation = 'LESS_THAN'; st.inputs[1].default_value = .56
    mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'
    L = nt.links.new
    L(uv.outputs[0], fl.inputs[0]); L(fl.outputs[0], wn.inputs[0]); L(wn.outputs[0], st.inputs[0]); L(st.outputs[0], mu.inputs[0])
    L(mu.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, .56, .22, 1); glow.append((mu, 2.6, 0.0))
if sky:  # stand-in streets and buildings so the deck reads at its real size
    for x0, x1, y0, y1, z1 in [(-33, 33, -24, 24, 0)] + [(x - 4.5, x + 4.5, y - 4.5, y + 4.5, 10) for x in (-18, 0, 18) for y in (-9, 9)]:
        vs = [(x, y, z) for z in (-.01, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        b = bpy.data.meshes.new('b'); b.from_pydata(vs, [], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); b.materials.append(gm)
        sc.collection.objects.link(bpy.data.objects.new('b', b))
sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sc.collection.objects.link(sun); sun.data.angle = .03
fill = bpy.data.objects.new('f', bpy.data.lights.new('f', 'SUN')); sc.collection.objects.link(fill); fill.data.use_shadow = False
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(14); cam.data.clip_end = 3000
for i, vw in enumerate(views):
    mode, az, el, tz, span, *tx = vw.split(':'); az, el, tz, span = math.radians(float(az)), math.radians(float(el)), float(tz), float(span)
    day = mode == 'day'
    bg.inputs[0].default_value = (.6, .72, .9, 1) if day else (.1, .15, .3, 1); bg.inputs[1].default_value = .55 if day else .8
    sun.data.energy = 3.4 if day else 1.8; sun.data.color = (1, .93, .82) if day else (1, .55, .33)
    sun.rotation_euler = V((.62, -.5, .75) if day else (.9, -.25, .35)).to_track_quat('Z', 'Y').to_euler()
    fill.data.energy = .35 if day else .45; fill.data.color = (.6, .75, 1); fill.rotation_euler = V((-.7, -.7, .6)).to_track_quat('Z', 'Y').to_euler()
    for n, dusk_v, day_v in glow:
        s = day_v if day else dusk_v
        if n.type == 'BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value = s
        else: n.inputs[1].default_value = s
    d = V((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    cam.location = V((float(tx[0]) if tx else 0, 0, tz)) + d * (span / 2 / math.tan(cam.data.angle / 2)); cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(ROOT, 'media', 'art-core', f'{name}-{i + 1}.png'); bpy.ops.render.render(write_still=True)
