"""What the defender's tools share on top of kit_tools: a straight-on light for things that turn, plates with screws, small meshes."""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_tools import *

sc.cycles.film_transparent_glass = True
want = lambda n: not args or n in args


def light(way='room', key=3.4, sky=0.75):
    """room: from the upper left, like the city. front: from the viewer, so a picture may be turned without its light going wrong."""
    k, f = bpy.data.lights['key'], bpy.data.lights['fill']; o = {x.data.name: x for x in bpy.data.objects if x.type == 'LIGHT' and x.data.name in ('key', 'fill')}
    if way == 'front': o['key'].rotation_euler = (math.radians(83), 0, 0); k.angle = 0.6; k.energy = key * 0.36; k.color = (1, 0.88, 0.74); f.energy = key * 0.12
    else: o['key'].rotation_euler = [math.radians(v) for v in (52, 0, -38)]; k.angle = 0.1; k.energy = key; k.color = (1, 0.8, 0.6); f.energy = key * 0.2; o['fill'].rotation_euler = [math.radians(v) for v in (58, 0, 48)]
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = sky


def screw(x, y, d, r, m=None, slot=35):
    rod((x, y, d - r * 0.55), (x, y, d + 1), r, m or BRASS(), bevel=r * 0.03); c, s = math.cos(math.radians(slot)) * r * 0.8, math.sin(math.radians(slot)) * r * 0.8
    rod((x - c, y - s, d - r * 0.5), (x + c, y + s, d - r * 0.5), r * 0.16, DARK(), 8)


def slab(x0, y0, x1, y1, d0, d1, m, r=4, bevel=0.08, holes=()):
    """A plate with round corners."""
    pts = [(p[0], p[1]) for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)) for p in arc(cx, cy, r, a, a + 90, n=8)]
    return plate(pts, d0, d1, m, bevel, holes)


def loop(x0, y0, x1, y1, r):
    return [(p[0], p[1]) for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)) for p in arc(cx, cy, r, a, a + 90, n=8)]


def circle(x, y, r, n=48): return [(x + r * math.cos(i / n * math.tau), y + r * math.sin(i / n * math.tau)) for i in range(n)]


def lathe(x, y, d, prof, m, seg=64, up=True):
    """A turned body. prof: (radius, height) from the foot up. up=False: it lies with its axis to the viewer, height goes toward the viewer."""
    v, f = [], []
    for r, h in prof:
        for i in range(seg):
            a = i / seg * math.tau; c, s = r * math.cos(a) / 10, r * math.sin(a) / 10; v.append((c, s, h / 10) if up else (c, -h / 10, s))
    for j in range(len(prof) - 1):
        for i in range(seg): a, b = j * seg + i, j * seg + (i + 1) % seg; f.append((a, b, b + seg, a + seg))
    me = bpy.data.meshes.new('lathe'); me.from_pydata(v, [], f if up else [q[::-1] for q in f]); me.validate(); ob = bpy.data.objects.new('lathe', me); sc.collection.objects.link(ob); ob.location = (X(x), d / 10, Zz(y)); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    e = ob.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(40)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return ob


def cloth(x, y, w, z, d, m, wave=1.2, pennant=True):
    """A flag that moves in the wind. (x, y) is its upper corner at the pole."""
    n, k, v, f = 24, 8, [], []
    for i in range(n + 1):
        for j in range(k + 1): t = i / n; h = (1 - t * 0.92) if pennant else 1; v.append((X(x + w * t), (d - wave * math.sin(t * 7) * t ** 0.5 * 2) / 10, Zz(y + z / 2 + (j / k - 0.5) * z * h - math.sin(t * 5) * 0.4)))
    for i in range(n):
        for j in range(k): a = i * (k + 1) + j; f.append((a, a + 1, a + k + 2, a + k + 1))
    me = bpy.data.meshes.new('cloth'); me.from_pydata(v, [], f); ob = bpy.data.objects.new('cloth', me); sc.collection.objects.link(ob); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    s = ob.modifiers.new('s', 'SOLIDIFY'); s.thickness = 0.03; return ob


def glass(name='glass', tint=(0.85, 0.95, 0.95), rough=0.03):
    if name in MAT: return MAT[name]
    m = mat(name, tint, rough, 0, 0, 0); p = m.node_tree.nodes['Principled BSDF']; [m.node_tree.links.remove(l) for l in list(m.node_tree.links) if l.to_socket == p.inputs['Base Color']]; p.inputs['Base Color'].default_value = (*tint, 1); p.inputs['Transmission Weight'].default_value = 1; p.inputs['IOR'].default_value = 1.3; return m


NAVY = lambda: mat('navy', '#36566a', 0.42, 0.25, 0.22, 0.08, 1.6, coat=0.25)
DEEP = lambda: mat('deep', '#1c2f3b', 0.5, 0.2, 0.25, 0.1, 1.6)
GOLD = lambda: mat('gold', '#e6bd72', 0.34, 0.72, 0.18, 0.08, 1.5)
COPPER = lambda: mat('copper', '#c2744a', 0.26, 1.0, 0.3, 0.06)
WALNUT = lambda: mat('walnut', '#6b4527', 0.5, 0, 0.55, 0.25, 1.2, coat=0.25, stretch=(0.18, 3, 3))
PAPER = lambda: mat('paper', '#efe4cb', 0.95, 0, 0.1, 0.35, 5)


def speckle(name, base, spots, scale=5, rough=0.95, bump=0.5):
    """Cork, sponge, stone chips: small cells of a few colors."""
    if name in MAT: return MAT[name]
    m = mat(name, base, rough, 0, 0.3, bump, 4); N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; old = [l for l in L if l.to_socket == p.inputs['Base Color']][0].from_socket
    tc, vo, wn, rp, mx, nz = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexVoronoi'), N.new('ShaderNodeSeparateColor'), N.new('ShaderNodeValToRGB'), N.new('ShaderNodeMix'), N.new('ShaderNodeTexNoise')
    vo.inputs['Scale'].default_value = scale; nz.inputs['Scale'].default_value = scale * 2; ad = N.new('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; L.new(nz.outputs['Color'], ad.inputs[0]); ad.inputs[1].default_value = (0.25, 0.25, 0.25); L.new(tc.outputs['Object'], nz.inputs['Vector']); L.new(tc.outputs['Object'], ad.inputs[2]); L.new(ad.outputs[0], vo.inputs['Vector'])
    L.new(vo.outputs['Color'], wn.inputs[0]); L.new(wn.outputs[0], rp.inputs[0]); e = rp.color_ramp.elements; rp.color_ramp.interpolation = 'CONSTANT'; e[0].color = (*lin(spots[0]), 1); e[1].position = 0.3; e[1].color = (*lin(spots[1]), 1)
    for i, c in enumerate(spots[2:]): q = e.new(0.5 + i * 0.2); q.color = (*lin(c), 1)
    mx.data_type = 'RGBA'; mx.inputs[0].default_value = 0.55; L.new(old, mx.inputs[6]); L.new(rp.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], p.inputs['Base Color']); return m


def spot(x, y, d, power, color=(1, 0.75, 0.5), size=1.0):
    """A lamp of its own for one picture. dim() takes them all away."""
    l = bpy.data.lights.new('own', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = size; o = bpy.data.objects.new('own', l); sc.collection.objects.link(o); o.location = (X(x), d / 10, Zz(y)); return o


def dim():
    for o in [o for o in bpy.data.objects if o.name.startswith('own')]: bpy.data.objects.remove(o)


def view(name, eye, look, lens, w, h):
    """A photograph with depth, for whole scenes. eye and look are places in the city: right, away, up."""
    CAM.data.type = 'PERSP'; CAM.data.lens = lens; CAM.data.clip_end = 4000; CAM.location = eye; CAM.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.film_transparent = False; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); CAM.data.type = 'ORTHO'; print('SHOT', name, w, h, flush=True)


def put(name, x, away, up=0, scale=1.0, turn=0, tint=None): return model(name, x * 10, -up * 10, away * 10, scale, turn, tint)
