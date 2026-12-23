"""The loading picture: our own city at dusk, seen from the water. Cycles, headless.

blender -b --factory-startup -P art/loading/scene.py -- <wide|tall> <sleep|awake> [width] [samples]
Writes linear EXRs to media/loading/. 'awake' also writes one light group per building, which post.py
turns into the lighting-order map. Run post.py afterwards.
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MODELS, OUT = os.path.join(ROOT, 'art', 'export'), os.path.join(ROOT, 'media', 'loading')
sys.path.insert(0, HERE)
from composition import COMPS

args = sys.argv[sys.argv.index('--') + 1:]
NAME, STATE = args[0], args[1]
C = COMPS[NAME]
WIDTH, SAMPLES = int(args[2]) if len(args) > 2 else C['size'][0], int(args[3]) if len(args) > 3 else 160
ON = STATE == 'awake'
CAM = Vector(C['camera'])
QUAY = 3.2
FACADES = [('#8c5b49', '#b99a7c'), ('#a98f72', '#d2c1a3'), ('#7f8890', '#a9b0b5'), ('#5e6d7d', '#8796a5'), ('#b7a88f', '#d8ccb6'), ('#6d5a5c', '#9f8a86')]
lin = lambda h: tuple((lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))


# ---------------------------------------------------------------- sky, painted the way the game's sky is
def value_noise(x, y, seed):
    rnd = np.random.default_rng(seed).random((257, 257)).astype(np.float32)
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    g = lambda i, j: rnd[(yi + j) % 257, (xi + i) % 257]
    return (g(0, 0) * (1 - fx) + g(1, 0) * fx) * (1 - fy) + (g(0, 1) * (1 - fx) + g(1, 1) * fx) * fy


def fbm(x, y, seed, octaves=6):
    s, a, t = 0, 0.5, 0
    for o in range(octaves):
        s = s + value_noise(x * 2.03 ** o + o * 17.3, y * 2.03 ** o + o * 9.1, seed + o) * a; t += a; a *= 0.52
    return s / t


def sky_image():
    W, H = 4096, 2048  # upper half only matters, the rest repeats the horizon
    az = (np.arange(W) + 0.5) / W * 2 * np.pi - np.pi  # 0 = +X, Blender's equirect layout: u = 0.5 at -Y ... handled by mapping below
    el = ((np.arange(H) + 0.5) / H - 0.5) * np.pi
    A, E = np.meshgrid(az, el)
    y = np.maximum(np.sin(E), 0).astype(np.float32)
    # A is measured from +Y (straight ahead of the camera), positive to the right
    d = np.angle(np.exp(1j * (A - math.radians(C['ember']))))
    west = ((np.cos(d) * 0.5 + 0.5) ** 12).astype(np.float32)
    st = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    mix = lambda a, b, t: a + (b - a) * t[..., None]
    col = lambda *c: np.array(c, np.float32)[None, None, :]
    low = mix(col(0.062, 0.125, 0.19), col(0.95, 0.27, 0.065), west)
    band = mix(col(0.052, 0.112, 0.182), col(0.34, 0.135, 0.15), west)
    c = mix(low, band, st(0.0, 0.11, y))
    c = mix(c, np.broadcast_to(col(0.03, 0.08, 0.15), c.shape), st(0.05, 0.3, y))
    c = mix(c, np.broadcast_to(col(0.008, 0.022, 0.055), c.shape), st(0.22, 0.8, y))
    # long banks of cloud: grey-blue above, lit from below near the sunset
    u, v = A * 2.6, y * 15 + A * 0.9
    warp = fbm(u * 1.3, v * 0.6, 40, 3)
    n = fbm(u + warp * 0.7, v + warp * 1.6, 3)
    m = st(0.50, 0.70, n) * st(0.02, 0.08, y) * (1 - st(0.26, 0.5, y))
    lit = fbm(u + warp * 0.7, v + warp * 1.6 - 0.35, 3)
    edge = np.clip((n - lit) * 5 + 0.35, 0, 1)
    dark = mix(col(0.042, 0.068, 0.102), col(0.16, 0.085, 0.10), west)
    fire = mix(col(0.10, 0.12, 0.17), col(0.85, 0.21, 0.075), west * (1 - st(0.08, 0.3, y)))
    cl = dark + (fire - dark) * edge[..., None]
    c = mix(c, cl, m * 0.82)
    rng = np.random.default_rng(8)  # stars, only high up
    k = 420
    sx, sy = rng.integers(0, W, k), (H * (0.5 + rng.uniform(0.06, 0.4, k))).astype(int)
    c[sy, sx] += (rng.uniform(0.02, 0.22, k) * st(0.2, 0.5, y[sy, sx]) * (1 - m[sy, sx]))[:, None]
    img = bpy.data.images.new('sky', W, H, float_buffer=True)
    img.colorspace_settings.name = 'Linear Rec.709'
    px = np.ones((H, W, 4), np.float32); px[..., :3] = c
    img.pixels.foreach_set(px.ravel()); img.pack()
    return img


SKY = sky_image()


def env(nodes, links, vec=None):
    """Sky lookup for a direction. The picture is centred on +Y; Blender centres equirects on -Y... so turn it."""
    m = nodes.new('ShaderNodeMapping'); m.vector_type = 'POINT'
    m.inputs['Rotation'].default_value = (0, 0, math.radians(-90))
    t = nodes.new('ShaderNodeTexEnvironment'); t.image = SKY; t.interpolation = 'Cubic'
    if vec is None:
        g = nodes.new('ShaderNodeTexCoord'); vec = g.outputs['Generated']
    links.new(vec, m.inputs['Vector']); links.new(m.outputs[0], t.inputs[0])
    return t.outputs[0]


def haze_group():
    """Air between the camera and things: fades to the sky behind them, also inside reflections."""
    g = bpy.data.node_groups.new('Haze', 'ShaderNodeTree')
    g.interface.new_socket('Shader', in_out='INPUT', socket_type='NodeSocketShader')
    g.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
    N, L = g.nodes, g.links
    i, o = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    geo = N.new('ShaderNodeNewGeometry')
    sub = N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = CAM
    L.new(geo.outputs['Position'], sub.inputs[0])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(sub.outputs[0], ln.inputs[0])
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
    M = lambda op, a, b: (lambda n: (setattr(n, 'operation', op), [L.new(v, n.inputs[k]) if hasattr(v, 'links') else setattr(n.inputs[k], 'default_value', v) for k, v in enumerate((a, b))], n.outputs[0])[-1])(N.new('ShaderNodeMath'))
    d = M('MAXIMUM', M('SUBTRACT', ln.outputs['Value'], C['clear']), 0.0)
    # thicker near the water
    thick = M('ADD', M('MULTIPLY', M('EXPONENT', M('DIVIDE', sep.outputs['Z'], -16.0), 0.0), 1.15), 0.62)
    f = M('SUBTRACT', 1.0, M('EXPONENT', M('MULTIPLY', M('DIVIDE', d, -C['haze']), thick), 0.0))
    lp = N.new('ShaderNodeLightPath')
    f = M('MULTIPLY', f, M('MAXIMUM', lp.outputs['Is Camera Ray'], lp.outputs['Is Glossy Ray']))
    flat = N.new('ShaderNodeVectorMath'); flat.operation = 'MULTIPLY'; flat.inputs[1].default_value = (1, 1, 0); L.new(sub.outputs[0], flat.inputs[0])
    nrm = N.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'; L.new(flat.outputs[0], nrm.inputs[0])
    up = N.new('ShaderNodeVectorMath'); up.operation = 'ADD'; up.inputs[1].default_value = (0, 0, 0.075); L.new(nrm.outputs[0], up.inputs[0])
    em = N.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = C.get('haze_gain', 0.8)
    # low things take the glow of the horizon, high ones (the airships) the sky that is really behind them
    tr = N.new('ShaderNodeVectorMath'); tr.operation = 'NORMALIZE'; L.new(sub.outputs[0], tr.inputs[0])
    sz = N.new('ShaderNodeSeparateXYZ'); L.new(tr.outputs[0], sz.inputs[0])
    lift = N.new('ShaderNodeCombineXYZ'); L.new(M('MAXIMUM', sz.outputs['Z'], 0.075), lift.inputs['Z']); L.new(lift.outputs[0], up.inputs[1])
    L.new(env(N, L, up.outputs[0]), em.inputs['Color'])
    mx = N.new('ShaderNodeMixShader'); L.new(f, mx.inputs[0]); L.new(i.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    return g


HAZE = haze_group()


def hazy(m, shader):
    t = m.node_tree; g = t.nodes.new('ShaderNodeGroup'); g.node_tree = HAZE
    out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
    t.links.new(shader, g.inputs[0]); t.links.new(g.outputs[0], out.inputs[0])


CACHE = {}


def material(kind, color=(0.5, 0.5, 0.5)):
    """One of ours, rebuilt for a close, physically lit picture."""
    key = (kind, tuple(round(c, 4) for c in color))
    if key in CACHE: return CACHE[key]
    m = bpy.data.materials.new(kind); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N['Principled BSDF']
    n = lambda t, **k: (lambda q: ([setattr(q, a, b) for a, b in k.items()], q)[1])(N.new(t))
    if kind == 'Window':
        p.inputs['Base Color'].default_value = (0.012, 0.018, 0.026, 1); p.inputs['Roughness'].default_value = 0.09; p.inputs['Specular IOR Level'].default_value = 0.7
        if ON:
            uv, fl, ob = n('ShaderNodeUVMap'), n('ShaderNodeVectorMath', operation='FLOOR'), n('ShaderNodeObjectInfo')
            L.new(uv.outputs[0], fl.inputs[0])
            w = n('ShaderNodeTexWhiteNoise', noise_dimensions='4D'); L.new(fl.outputs[0], w.inputs['Vector']); L.new(ob.outputs['Random'], w.inputs['W'])
            lit = n('ShaderNodeMath', operation='LESS_THAN'); L.new(w.outputs['Value'], lit.inputs[0]); lit.inputs[1].default_value = 0.68
            s = n('ShaderNodeSeparateColor'); L.new(w.outputs['Color'], s.inputs[0])
            ramp = n('ShaderNodeValToRGB'); L.new(s.outputs[1], ramp.inputs[0])
            e = ramp.color_ramp.elements; e[0].color = (1, 0.26, 0.04, 1); e[1].color = (1, 0.52, 0.18, 1); e[1].position = 0.9
            # rooms are not evenly lit: brighter toward the ceiling lamp, with furniture and curtains in the way
            tc, ns = n('ShaderNodeTexCoord'), n('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 2.3; L.new(tc.outputs['Object'], ns.inputs[0])
            mr = n('ShaderNodeMapRange'); L.new(ns.outputs[0], mr.inputs[0]); mr.inputs[1].default_value = 0.35; mr.inputs[2].default_value = 0.65; mr.inputs[3].default_value = 0.45; mr.inputs[4].default_value = 1.25
            a = n('ShaderNodeMath', operation='MULTIPLY_ADD'); L.new(s.outputs[2], a.inputs[0]); a.inputs[1].default_value = 1.5; a.inputs[2].default_value = 0.45
            b = n('ShaderNodeMath', operation='MULTIPLY'); L.new(a.outputs[0], b.inputs[0]); L.new(mr.outputs[0], b.inputs[1])
            c = n('ShaderNodeMath', operation='MULTIPLY'); L.new(b.outputs[0], c.inputs[0]); L.new(lit.outputs[0], c.inputs[1])
            L.new(ramp.outputs[0], p.inputs['Emission Color']); L.new(c.outputs[0], p.inputs['Emission Strength'])
    elif kind in ('Light', 'Lamp'):
        p.inputs['Base Color'].default_value = (0.42, 0.38, 0.3, 1); p.inputs['Roughness'].default_value = 0.3
        if ON: p.inputs['Emission Color'].default_value = (1, 0.56, 0.2, 1); p.inputs['Emission Strength'].default_value = 4 if kind == 'Light' else 45
    elif kind == 'Lens':
        p.inputs['Base Color'].default_value = (0.42, 0.38, 0.3, 1)
        if ON: p.inputs['Emission Color'].default_value = (1, 0.72, 0.4, 1); p.inputs['Emission Strength'].default_value = 40
    else:
        tc = n('ShaderNodeTexCoord')
        big, fine = n('ShaderNodeTexNoise'), n('ShaderNodeTexNoise')
        big.inputs['Scale'].default_value = 0.5; big.inputs['Detail'].default_value = 5; fine.inputs['Scale'].default_value = 7; fine.inputs['Detail'].default_value = 3
        st = n('ShaderNodeMapping'); st.inputs['Scale'].default_value = (1, 1, 0.22); L.new(tc.outputs['Object'], st.inputs[0])  # rain streaks run down
        L.new(tc.outputs['Object'], big.inputs[0]); L.new(st.outputs[0], fine.inputs[0])
        ad = n('ShaderNodeMath', operation='MULTIPLY_ADD'); L.new(big.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 0.9; L.new(fine.outputs[0], ad.inputs[2])
        mr = n('ShaderNodeMapRange'); L.new(ad.outputs[0], mr.inputs[0]); mr.inputs[1].default_value = 0.65; mr.inputs[2].default_value = 1.25; mr.inputs[3].default_value = 0.6; mr.inputs[4].default_value = 1.12
        sc = n('ShaderNodeVectorMath', operation='SCALE'); sc.inputs[0].default_value = color; L.new(mr.outputs[0], sc.inputs['Scale']); L.new(sc.outputs[0], p.inputs['Base Color'])
        metal = any(k in kind for k in ('Copper', 'Brass', 'Steel', 'Metal'))
        p.inputs['Roughness'].default_value = 0.45 if metal or 'Slate' in kind or 'Hull' in kind else 0.8
        p.inputs['Metallic'].default_value = 0.5 if 'Brass' in kind else 0.0
        bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.12; bp.inputs['Distance'].default_value = 0.05; L.new(fine.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], p.inputs['Normal'])
    m.cycles.emission_sampling = 'AUTO'
    hazy(m, p.outputs[0])
    CACHE[key] = m
    return m


sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
GROUPS = [g for g in C['order']]
vl = bpy.context.view_layer
if ON:
    for g in GROUPS: vl.lightgroups.add(name=g)
    vl.lightgroups.add(name='sky')
LOADED = {}


def split(name, tint):
    """Import a model once, as three meshes: walls, panes, lamps. Only the last two carry light."""
    key = (name, tint)
    if key in LOADED: return LOADED[key]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, name + '.glb'))
    ob = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
    me = ob.data; me.transform(ob.matrix_world)
    for i, m in enumerate(me.materials):
        k = m.name.split('.')[0]; col = tuple(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value)[:3]
        if tint is not None and k in ('Wall_main', 'Wall_trim'): col = lin(FACADES[tint][k == 'Wall_trim'])
        me.materials[i] = material(k, col)
    if name == 'lamp':
        for i, m in enumerate(me.materials):
            if m.name.startswith('Light'): me.materials[i] = material('Lamp')
    if name == 'vpn':  # the lens of the lighthouse is far brighter than its door lamp
        lens = material('Lens'); me.materials.append(lens); li = next(i for i, m in enumerate(me.materials) if m.name.startswith('Light'))
        for p in me.polygons:
            if p.material_index == li and p.center.z > 19: p.material_index = len(me.materials) - 1
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    ob.matrix_world = Matrix(); n0 = set(bpy.data.objects)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    parts, dull = [], []
    for o in [ob] + [o for o in bpy.data.objects if o not in n0]:
        if not o.data.polygons: bpy.data.objects.remove(o); continue
        k = o.data.materials[o.data.polygons[0].material_index].name.split('.')[0]
        (parts if k in ('Window', 'Light', 'Lamp', 'Lens') else dull).append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in dull: o.select_set(True)
    bpy.context.view_layer.objects.active = dull[0]
    if len(dull) > 1: bpy.ops.object.join()
    res = [(dull[0].data, False)] + [(o.data, True) for o in parts]
    for o in [dull[0]] + parts: bpy.data.objects.remove(o)
    LOADED[key] = res
    return res


def place(name, x, y, z, rot=0, scale=1.0, group=None, tint=None):
    for me, glows in split(name, tint):
        o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Scale(scale, 4)
        if ON and glows and group: o.lightgroup = group


def box(x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    me = bpy.data.meshes.new('box'); v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(mat)
    o = bpy.data.objects.new('box', me); sc.collection.objects.link(o)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    return o


def tube(pts, r, mat, seg=12, taper=1.0):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for i, (q, p) in enumerate(zip(s.points, pts)): q.co = (*p, 1); q.radius = 1 + (taper - 1) * i / (len(pts) - 1)
    cu.materials.append(mat); o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o)
    return o


STONE, COPE, WET, WOOD, ROPE, IRON = material('Wall_Quay', lin('#6f695f')), material('Wall_Cope', lin('#a39a88')), material('Wall_Wet', lin('#23292a')), material('Wall_Pile', lin('#4a3c30')), material('Wall_Rope', lin('#8d7a5a')), material('Wall_Iron', lin('#1d2226'))
rnd = random.Random(4)


def quay(x0, x1, y0, y1, lamps, front=True):
    """Harbor wall: wet foot, courses of stone, coping, fenders, ladders, bollards."""
    box(x0, x1, y0, y1, -3, 0.35, WET); box(x0 + 0.06, x1 - 0.06, y0 + 0.06, y1, 0.35, QUAY - 0.32, STONE)
    box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1, QUAY - 0.32, QUAY, COPE, 0.05)
    for z in (1.05, 1.75, 2.4): box(x0 + 0.05, x1 - 0.05, y0 + 0.02, y0 + 0.2, z, z + 0.05, WET)
    x = x0 + 2
    while x < x1 - 1:
        tube([(x, y0 - 0.14, -0.6), (x, y0 - 0.14, QUAY - 0.4)], 0.16, WOOD)
        if rnd.random() < 0.5: tube([(x + 2.4, y0 + 0.5, QUAY), (x + 2.4, y0 + 0.5, QUAY + 0.42)], 0.13, IRON, taper=1.5)
        x += 5.2
    for x in lamps: place('lamp', x, y0 + 1.1, QUAY, 0, 1.35, 'street')


for q in C['quays']: quay(*q)
for it in C['items']:
    n, x, y, *r = it; k = dict(zip(('rot', 'scale', 'group', 'tint'), r)); z = k.pop('z', None)
    place(n, x, y, QUAY, **k)
for n, x, y, z, rot, s, g in C['afloat']: place(n, x, y, z, rot, s, g)
for i, (x, y) in enumerate(C['trees']): place(f'tree-{i % 3 + 1}', x, y, QUAY, i * 57, rnd.uniform(0.95, 1.5))

# mooring posts close to the camera, one with a gull on it
gull = material('Wall_Gull', lin('#b9bdbd'))
for x, y, h, lean in C['posts']:
    tube([(x, y, -2), (x + lean * 0.5, y, h * 0.5), (x + lean, y, h)], 0.17, WOOD); tube([(x + lean, y, h), (x + lean * 1.02, y, h + 0.05)], 0.19, IRON)
for x, y, z0, z1 in C['bands']: tube([(x, y, z0), (x, y, z1)], 0.4, ROPE)
for a, b, sag in C['ropes']:
    a, b = Vector(a), Vector(b); tube([a.lerp(b, t / 16) - Vector((0, 0, sag * math.sin(math.pi * t / 16))) for t in range(17)], 0.035, ROPE)
for x, y, z, s, turn in C['gulls']:
    P = lambda *q: Vector((x, y, z)) + Matrix.Rotation(turn, 3, 'Z') @ Vector(q) * s
    for loc, sz, rot in (((0, 0, 0.3), (0.34, 0.13, 0.14), -0.25), ((0.3, 0, 0.5), (0.1, 0.085, 0.09), 0), ((-0.34, 0, 0.24), (0.24, 0.05, 0.035), -0.1)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, location=P(*loc)); o = bpy.context.object
        o.scale = [v * s for v in sz]; o.rotation_euler = (0, rot, turn); o.data.materials.append(gull)
        for p in o.data.polygons: p.use_smooth = True
    tube([P(0.39, 0, 0.5), P(0.52, 0, 0.47)], 0.018 * s, material('Wall_Beak', lin('#c98d3a')))
    for d in (-0.04, 0.05): tube([P(0.02, d, 0), P(0.02, d, 0.22)], 0.012 * s, IRON)

# hills across the bay with a few houses
for dist, height, seed, shade in ((620, 34, 3, '#2c3b4a'), (460, 17, 9, '#1c2a37')):
    me = bpy.data.meshes.new('hill'); v, f = [], []
    for i in range(241):
        a = math.radians(-60 + i * 0.5); t = height * (0.5 + 0.3 * math.sin(a * 5 + seed) + 0.16 * math.sin(a * 13 + seed * 3) + 0.07 * math.sin(a * 37 + seed) + 0.03 * math.sin(a * 90))
        for z in (-3, max(1.5, t)): v.append((CAM.x + math.sin(a) * dist, CAM.y + math.cos(a) * dist, z))
        if i: f.append((2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 1))
    me.from_pydata(v, [], f); me.materials.append(material('Wall_Hill', lin(shade))); o = bpy.data.objects.new('hill', me); sc.collection.objects.link(o)
v, f = [], []
for i in range(150):
    a, z, s = math.radians(rnd.uniform(-55, 55)), 0.8 + rnd.random() ** 2 * 9, rnd.uniform(0.22, 0.5); x, y = CAM.x + math.sin(a) * 455, CAM.y + math.cos(a) * 455; k = len(v)
    v += [(x - s, y, z - s), (x + s, y, z - s), (x + s, y, z + s), (x - s, y, z + s)]; f.append((k, k + 1, k + 2, k + 3))
me = bpy.data.meshes.new('houses'); me.from_pydata(v, [], f); me.materials.append(material('Light')); o = bpy.data.objects.new('houses', me); sc.collection.objects.link(o)
if ON: o.lightgroup = 'far'

# the water: deep, nearly still, with ripples that pull every light into a long streak
bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, 0)); w = bpy.context.object
m = bpy.data.materials.new('water'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']
p.inputs['Base Color'].default_value = (0.004, 0.012, 0.019, 1); p.inputs['Roughness'].default_value = 0.05; p.inputs['IOR'].default_value = 1.45
tc = N.new('ShaderNodeTexCoord'); prev = None
for scale, stretch, dist, seed in C['waves']:
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale * stretch, scale, scale); mp.inputs['Location'].default_value = (seed, seed * 2, 0); mp.inputs['Rotation'].default_value = (0, 0, math.radians(seed % 7 * 4 - 10))
    ns = N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 1; ns.inputs['Detail'].default_value = 2; L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], ns.inputs[0])
    b = N.new('ShaderNodeBump'); b.inputs['Distance'].default_value = dist; L.new(ns.outputs[0], b.inputs['Height'])
    if prev: L.new(prev.outputs[0], b.inputs['Normal'])
    prev = b
L.new(prev.outputs[0], p.inputs['Normal']); hazy(m, p.outputs[0]); w.data.materials.append(m)

# the lighthouse beam, a real cone in the air
if ON and C.get('beam'):
    a, b, r1 = (Vector(q) if not isinstance(q, float) else q for q in C['beam'])
    d = (b - a); bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=r1, radius2=0.5, depth=d.length, end_fill_type='NOTHING', location=(a + b) / 2, rotation=(-d).to_track_quat('Z', 'Y').to_euler()); o = bpy.context.object
    for q in o.data.polygons: q.use_smooth = True
    m = bpy.data.materials.new('beam'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N['Principled BSDF'])
    geo, sub, ln = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = a; ln.operation = 'LENGTH'
    L.new(geo.outputs['Position'], sub.inputs[0]); L.new(sub.outputs[0], ln.inputs[0])
    X = lambda op, u, v: (lambda n: (setattr(n, 'operation', op), [L.new(q, n.inputs[k]) if hasattr(q, 'links') else setattr(n.inputs[k], 'default_value', q) for k, q in enumerate((u, v))], n.outputs[0])[-1])(N.new('ShaderNodeMath'))
    t = X('MAXIMUM', X('SUBTRACT', 1.0, X('DIVIDE', ln.outputs['Value'], d.length)), 0.0)
    fall = X('DIVIDE', X('POWER', t, 1.3), X('ADD', X('MULTIPLY', ln.outputs['Value'], 0.02), 0.6))
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.5
    soft = X('POWER', X('SUBTRACT', 1.0, lw.outputs['Facing']), 2.6)
    em, tr, ad = N.new('ShaderNodeEmission'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeAddShader'); em.inputs[0].default_value = (1, 0.74, 0.46, 1)
    L.new(X('MULTIPLY', X('MULTIPLY', fall, soft), C.get('beam_gain', 0.5)), em.inputs[1]); L.new(em.outputs[0], ad.inputs[0]); L.new(tr.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], N['Material Output'].inputs[0])
    m.cycles.emission_sampling = 'NONE'; o.data.materials.append(m); o.lightgroup = 'beam'; o.visible_shadow = False; o.visible_diffuse = False

# world, last sunlight, camera
W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True
W.node_tree.links.new(env(W.node_tree.nodes, W.node_tree.links), W.node_tree.nodes['Background'].inputs[0])
if ON: W.lightgroup = 'sky'
s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(s); s.data.energy = C.get('sun', 0.5); s.data.color = (1, 0.45, 0.22); s.data.angle = math.radians(12)
az = math.radians(C['ember']); s.rotation_euler = (Vector((-math.sin(az), -math.cos(az), -0.14))).to_track_quat('-Z', 'Y').to_euler()
if ON: s.lightgroup = 'sky'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = CAM; cam.rotation_euler = (math.radians(90), 0, math.radians(-C.get('turn', 0)))
wpx, hpx = C['size']; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36; cam.data.lens = 18 / C['half']; cam.data.clip_end = 5000
# horizon height as a share of the picture, set with lens shift so walls stay vertical
cam.data.shift_y = (0.5 - C['horizon']) * hpx / wpx
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = C['focus']; cam.data.dof.aperture_fstop = C['fstop']

r = sc.render; r.engine = 'CYCLES'; r.resolution_x = WIDTH; r.resolution_y = round(WIDTH * hpx / wpx); r.resolution_percentage = 100
r.threads_mode = 'FIXED'; r.threads = 9
cy = sc.cycles; cy.device = 'CPU'; cy.samples = SAMPLES; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 5; cy.diffuse_bounces = 2; cy.glossy_bounces = 3; cy.transparent_max_bounces = 8; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.sample_clamp_indirect = 3; cy.sample_clamp_direct = 0
cy.use_auto_tile = True; cy.tile_size = 1024
r.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if ON else 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.image_settings.color_mode = 'RGBA'
os.makedirs(OUT, exist_ok=True); r.filepath = os.path.join(OUT, f'{NAME}-{STATE}.exr')
bpy.ops.render.render(write_still=True)
print('RENDERED', r.filepath)
