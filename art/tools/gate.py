"""Gatekeeper: the harbor mouth, the bridge, the cable rope and the payment belt. blender -b --factory-startup -P art/tools/gate.py -- [part ...]"""
import os, sys, random, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_tools import *

want = lambda n: not args or n in args
BOX = (-20, -70, 620, 312)


def water(top=150, far=150):
    """Open water from the far quay to the bottom of the picture."""
    m = bpy.data.materials.new('water'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.012, 0.06, 0.1, 1); p.inputs['Roughness'].default_value = 0.12; p.inputs['IOR'].default_value = 1.4
    tc = N.new('ShaderNodeTexCoord'); prev = None
    for scale, stretch, dist in ((0.35, 0.35, 0.5), (1.1, 0.3, 0.16), (3.2, 0.35, 0.05)):
        mp, ns, b = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump'); mp.inputs['Scale'].default_value = (scale * stretch, scale, 1); ns.inputs['Detail'].default_value = 3; ns.inputs['Scale'].default_value = 1
        L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], ns.inputs['Vector']); b.inputs['Distance'].default_value = dist; b.inputs['Strength'].default_value = 0.7; L.new(ns.outputs[0], b.inputs['Height'])
        if prev: L.new(prev, b.inputs['Normal'])
        prev = b.outputs[0]
    L.new(prev, p.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(30, far / 2 - 70, Zz(top))); o = bpy.context.object; o.scale = (400, far + 140, 1); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)  # it ends at the far quay, so the sky stands behind the houses


def holdout(y):
    bpy.ops.mesh.primitive_plane_add(size=200, location=(20, 0, Zz(y))); bpy.context.object.is_holdout = True


def pier(x, top, foot=330, w=26, lamp=True):
    """A stone pier in courses, with a coping, a fender and a lamp."""
    r, y, k = random.Random(int(x)), top + 7, 0
    while y < foot:
        h = 11; off = (k % 2) * 5
        cut = [x - w / 2, x - w / 6 + off - 2, x + w / 5 + off - 2, x + w / 2]
        for a, b in zip(cut, cut[1:]): box(a + 0.35, y + 0.35, b - 0.35, y + h - 0.35, -13 + r.uniform(0, 0.9), 13, mat(f'st{r.randrange(5)}', ('#8c8474', '#978f7e', '#7d7768', '#a0967f', '#868077')[r.randrange(5)], 0.92, 0, 0.45, 0.55), 0.07)
        box(x - w / 2 + 1, y, x + w / 2 - 1, y + h, -11, 11, DARK(), 0); y += h; k += 1
    box(x - w / 2 - 3, top, x + w / 2 + 3, top + 7, -16, 16, COPE(), 0.12)
    for dx in (-8, 8): rod((x + dx, top + 24, -15), (x + dx, foot, -15), 2.1, WOOD())
    if lamp: model('lamp', x + (9 if x < 300 else -9), top, 6, 0.8, 0)
    s = -1 if x < 300 else 1; box(x + s * 12 - 8, top - 10, x + s * 12 + 8, top + 1, -9, 9, SLATE(), 0.16); box(x + s * 12 - 9, top - 12, x + s * 12 + 9, top - 9, -10, 10, DARK(), 0.08); rod((x + s * 12 + 4, top - 5, -10), (x + s * 12 + 4, top - 5, -8.6), 1.5, LAMP())


def town(y, depth, x0, x1, seed, scale=1.0, names=None):
    r, x = random.Random(seed), x0; box(x0 - 40, y, x1 + 40, y + 60, depth - 20, depth + 900, STONE(), 0) if False else [box(x0 - 60 + i * 46, y + (0 if j else 5), x0 - 14.5 + i * 46, y + 4.5 + j * 40, depth - 20 - (0 if j else 2), depth + 240, COPE() if not j else STONE(), 0.05) for i in range(int((x1 - x0) / 46) + 3) for j in (0, 1)]; names = names or [f'office-{i}' for i in range(1, 11)]
    while x < x1:
        n = names[r.randrange(len(names))]; model(n, x, y, depth + 70 + r.uniform(0, 40), scale * r.uniform(0.85, 1.05), r.choice([0, 180]), tint={'Wall_main': r.choice(['#8c5b49', '#a98f72', '#7f8890', '#5e6d7d', '#6d5a5c'])}); x += 95 * scale
        if r.random() < 0.7: model(f'tree-{1 + r.randrange(3)}', x - 45 * scale, y, depth + 5, 0.9 * scale)


def dusk(sky=0.75, key=3.4):
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = sky; bpy.data.lights['key'].energy = key; bpy.data.lights['fill'].energy = key * 0.2


def evening():
    """The sky behind everything: long clouds, lit from below."""
    m = bpy.data.materials.new('sky'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N['Principled BSDF']); e = N.new('ShaderNodeEmission'); L.new(e.outputs[0], N['Material Output'].inputs[0])
    uv, sp, ramp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB'); L.new(uv.outputs['UV'], sp.inputs[0]); L.new(sp.outputs['Y'], ramp.inputs[0]); q = ramp.color_ramp.elements
    q[0].position = 0.28; q[0].color = (0.5, 0.2, 0.13, 1); q[1].position = 0.95; q[1].color = (0.02, 0.05, 0.12, 1); k = q.new(0.45); k.color = (0.24, 0.16, 0.24, 1); k = q.new(0.65); k.color = (0.07, 0.11, 0.2, 1)
    mp, ns, cr, mx = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeValToRGB'), N.new('ShaderNodeMix'); mp.inputs['Scale'].default_value = (3.2, 11, 1); L.new(uv.outputs['UV'], mp.inputs[0]); ns.inputs['Detail'].default_value = 9; ns.inputs['Distortion'].default_value = 0.6; ns.inputs['Scale'].default_value = 1.1; L.new(mp.outputs[0], ns.inputs['Vector']); L.new(ns.outputs[0], cr.inputs[0])
    c = cr.color_ramp.elements; c[0].position = 0.48; c[0].color = (0, 0, 0, 1); c[1].position = 0.72; c[1].color = (0.75, 0.75, 0.75, 1); mx.data_type = 'RGBA'; L.new(cr.outputs[0], mx.inputs[0]); L.new(ramp.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (0.42, 0.2, 0.17, 1); L.new(mx.outputs[2], e.inputs[0]); e.inputs[1].default_value = 0.8
    bpy.ops.mesh.primitive_plane_add(size=1, location=(30, 230, 30)); o = bpy.context.object; o.scale = (130, 70, 1); o.rotation_euler = (math.radians(90), 0, 0); o.data.materials.append(m); o.visible_diffuse = False


# ------------------------------------------------ the harbor mouth
if want('outside'):
    clear(); evening(); water(152, 92); dusk(0.3, 0.75); town(146, 900, -60, 680, 5, 0.4); model('container-ship', 520, 152, 560, 0.2, 90)
    for x, d, s in ((100, -560, 1.1), (512, -640, 1.2), (300, -900, 1.0)): model('buoy', x, 152, d, s, 20)
    for x in range(-30, 640, 23): box(x, 145, x + 22.4, 149, -1175, -1010, WOOD(), 0.05); rod((x + 4, 145, -1010), (x + 4, 175, -1010), 2.6, WOOD())
    for x in (40, 250, 470): model('bollard', x, 145, -1060, 2.2)
    tube([(40 + i * 10.5, 140 + 7 * math.sin(math.pi * i / 20), -1060) for i in range(21)], 0.8, mat('rope', '#a48a5c', 0.9, 0, 0.4, 0.5, 6))
    shot('gate-outside', *BOX, px=2.2, sky=True); dusk()
if want('piers'):
    clear(); pier(190, 108); pier(410, 108); holdout(156); shot('gate-piers', 160, 70, 440, 160, px=4)
if want('boom'):
    clear()
    for i in range(27): ring(201 + i * 7.7, 152 + 3 * math.sin(i / 26 * math.pi), 0, 3.2, 1.0, DARK()).rotation_euler = (math.radians(90 if i % 2 else 25), 0, 0)
    for i in range(6): x = 215 + i * 34; y = 152 + 3 * math.sin((x - 201) / 200 * math.pi); rod((x - 9, y, 0), (x + 9, y, 0), 8.2, RED(), bevel=0.2); [rod((x + s * 9 - 1, y, 0), (x + s * 9 + 1, y, 0), 8.8, CREAM(), bevel=0.05) for s in (-0.55, 0.55)]
    shot('gate-boom', 196, 138, 404, 168, px=3)
# ------------------------------------------------ what comes by
def afloat(name, src, scale, tint=None, turn=76):
    clear(); model(src, 0, 0, 0, scale, turn, tint)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0.02)); bpy.context.object.is_holdout = True; shot(name, -30, -48, 30, 6, px=5, tilt=10)
if want('boats'):
    afloat('gate-boat-1', 'tug', 0.9); afloat('gate-boat-2', 'boat-mail', 0.88); afloat('gate-boat-3', 'ferry', 0.4)
if want('trucks'):
    for i, (n, s, t) in enumerate((('car-3', 1.5, '#b4553a'), ('car-2', 1.75, '#4d7f86'), ('car-4', 1.28, '#c9a24f'))): clear(); model(n, 0, 0, 0, s, 80, {'Paint': t}); shot(f'gate-truck-{i + 1}', -30, -44, 30, 5, px=5)
if want('cabins'):
    for i, t in enumerate(('#b4553a', '#4d7f86', '#c9a24f')): clear(); model('gondola', 0, -56, 0, 1.75, 80, {'Paint': t}); shot(f'gate-cabin-{i + 1}', -30, -64, 30, 6, px=5)
if want('money'):
    for i, c in enumerate(('#c79a4a', '#5f8f86', '#b4553a')):
        clear(); body = mat(f'leather{i}', c, 0.55, 0, 0.35, 0.3, 2)
        box(-20, -27, 20, -1, -10, 10, body, 0.35); box(-21, -17, 21, -13, -10.8, 10.8, DARK(), 0.05)
        for x in (-13, 13): box(x - 2, -28, x + 2, 0, -11, 11, WOOD(), 0.06); box(x - 3, -18, x + 3, -11, -12, -10, BRASS(), 0.08)
        tube([(-7, -27, 0), (-6, -33, 0), (6, -33, 0), (7, -27, 0)], 1.3, DARK()); rod((0, -15, -12.4), (0, -15, -10), 4.4, BRASS(), bevel=0.06); shot(f'gate-pay-{i + 1}', -30, -44, 30, 5, px=5)
# ------------------------------------------------ the barrier: a post and an arm that turns around (0, 0)
if want('arm'):
    clear(); rod((-92, 0, 0), (12, 0, 0), 3.6, CREAM(), bevel=0.08)
    for x in (-86, -66, -46, -26): rod((x, 0, 0), (x + 10, 0, 0), 3.75, RED(), bevel=0.02)
    box(8, -7, 22, 7, -5, 5, DARK(), 0.12); rod((0, 0, -7), (0, 0, 7), 4.6, BRASS(), bevel=0.1); ball(-92, 0, -1, 2.6, mat('redlamp', '#ff3b22', glow=6)); shot('gate-arm', -98, -12, 26, 12, px=5, tilt=6)
    clear(); box(-7, -6, 7, 44, -6, 6, SLATE(), 0.14); box(-9, 41, 9, 46, -8, 8, COPE(), 0.1); box(-4, 10, 4, 24, -6.6, -5, DARK(), 0.05); rod((0, 15, -7.4), (0, 15, -6), 1.6, LAMP()); box(-8, -9, 8, -5, -7, 7, DARK(), 0.1); shot('gate-post', -14, -14, 14, 50, px=5, tilt=6)


def ground(x0, x1, y, foot=330):
    """A quay with a paved road on top, seen from the side."""
    box(x0, y, x1, y + 6, -30, 75, mat('asphalt', '#4b4f52', 0.95, 0, 0.35, 0.5, 2), 0.05); box(x0, y - 1.5, x1, y + 8, -34, -28, COPE(), 0.12)
    r, q, k = random.Random(int(x0) + 9), y + 8, 0
    while q < foot:
        x = x0 - (k % 2) * 9
        while x < x1: box(max(x, x0) + 0.3, q + 0.3, min(x + 19, x1) - 0.3, q + 10.7, -31 + r.uniform(0, 1.2), 0, mat(f'st{r.randrange(5)}', '#8c8474', 0.92, 0, 0.45, 0.55), 0.08); x += 19
        q += 11; k += 1
    box(x0, y + 8, x1, foot, -29.5, 30, DARK(), 0)


def leaf(s):
    """Half of the drawbridge, hinged at the tower (0, 5) and reaching 110 to the side s."""
    e = lambda x: x * s; B = lambda a, y0, b, y1, *r: box(min(e(a), e(b)), y0, max(e(a), e(b)), y1, *r)
    for i in range(22): B(i * 5 + 0.2, 0, i * 5 + 4.8, 3, -13, 60, WOOD(), 0.04)
    teal = mat('teal', '#4d7f86', 0.45, 0.2, 0.35, 0.15)
    for d in (-13, 58):
        B(0, 3, 110, 6.5, d, d + 2.4, teal, 0.05); tube([(e(3), 22, d + 1), (e(38), 17, d + 1), (e(74), 12, d + 1), (e(107), 6, d + 1)], 1.5, teal, False)
        for i in range(7): x = 4 + i * 16; y = 22 - max(0, x - 3) * 0.155; rod((e(x), 5, d + 1), (e(x), y, d + 1), 0.9, teal); rod((e(x), y, d + 1), (e(min(107, x + 16)), 5, d + 1), 0.8, teal)
        for i in range(14): rod((e(5 + i * 7.7), 4.8, d - 0.5), (e(5 + i * 7.7), 4.8, d), 0.55, BRASS(), 12)
    for i in range(12): rod((e(2 + i * 9.6), 0, 60), (e(2 + i * 9.6), -11, 60), 0.55, DARK(), 12)
    for y in (-11, -6): rod((e(1), y, 60), (e(109), y, 60), 0.6, DARK(), 12)
    B(-4, -1, 5, 12, -14, 14, SLATE(), 0.12); rod((0, 5, -15), (0, 5, -13), 4, BRASS(), bevel=0.08)


if want('bridge'):
    clear(); evening(); water(236, 152); dusk(0.32, 0.85); town(230, 1500, -60, 680, 11, 0.4); ground(-60, 188, 150); ground(412, 680, 150)
    for x in (20, 120, 480, 585): model('lamp', x, 150, 30, 1.0, 0)
    model('container-stack', 60, 150, 120, 1.1, 90); model('tree-1', 545, 150, 90, 1.0); model('tree-2', 148, 150, 95, 0.9); model('ferry', 306, 236, 200, 0.42, 80)
    shot('gate-bridge', *BOX, px=2.2, sky=True); dusk()
if want('leaves'):
    clear(); leaf(1); shot('gate-leaf-l', -8, -16, 112, 26, px=4); clear(); leaf(-1); shot('gate-leaf-r', -112, -16, 8, 26, px=4)
if want('cables'):
    clear(); evening(); water(236, 152); dusk(0.32, 0.85); town(230, 1500, -60, 680, 21, 0.4); ground(-60, 188, 206); ground(412, 680, 206)
    teal = mat('teal', '#4d7f86', 0.45, 0.2, 0.35, 0.15)
    for x in (190, 410):
        for s in (-1, 1): rod((x + s * 13, 206, 2), (x + s * 5, 96, 2), 2.2, teal)
        for k in range(6): y = 200 - k * 18; w = 13 - k * 1.35; rod((x - w, y, 2), (x + w - 1.3, y - 18, 2), 0.9, teal); rod((x + w, y, 2), (x - w + 1.3, y - 18, 2), 0.9, teal); rod((x - w, y, 2), (x + w, y, 2), 0.8, teal)
        box(x - 22, 90, x + 22, 97, -3, 7, SLATE(), 0.1); [(ring(x + q, 93, -4, 5, 1.6, BRASS()), rod((x + q, 93, -5), (x + q, 93, 0), 1.6, DARK())) for q in (-14, 0, 14)]; box(x - 16, 200, x + 16, 208, -14, 14, CONCRETE(), 0.12)
    rod((-60, 93.5, -4), (680, 93.5, -4), 0.9, STEEL(), 16); rod((-60, 88, 20), (680, 88, 20), 0.8, STEEL(), 16)
    for x in (60, 520): model('lamp', x, 206, 30, 1.0, 0)
    model('tree-1', 110, 206, 60, 1.1); model('tree-3', 560, 206, 60, 1.0); shot('gate-cables', *BOX, px=2.2, sky=True); dusk()
if want('clamp'):
    clear(); rod((0, -110, 0), (0, 58, 0), 3.4, STEEL()); rod((0, -110, 0), (0, 6, 0), 5.4, DARK(), bevel=0.1); [ring(0, y, 0, 5.6, 1.1, BRASS(), False) for y in (-60, -30, 5)]; box(-22, 56, 22, 82, -9, 5, RED(), 0.2); box(-18, 80, 18, 85, -8, 4, RUBBER(), 0.08); [rod((x, 62, -10), (x, 62, -8), 1.7, BRASS(), 6) for x in (-16, 16)]; [rod((x, 76, -10), (x, 76, -8), 1.7, BRASS(), 6) for x in (-16, 16)]; box(-9, 64, 9, 74, -10, -8.6, CREAM(), 0.05); shot('gate-clamp', -30, -100, 30, 90, px=4)
if want('hall'):
    clear(); dusk(0.45, 1.5); wall = mat('plaster', '#3f5d63', 0.9, 0, 0.3, 0.25); box(-80, -240, 700, 230, 60, 70, wall, 0); box(-80, 226, 700, 420, -120, 60, mat('floor', '#5a4a3b', 0.5, 0, 0.45, 0.2, 1.5, coat=0.3, stretch=(0.3, 2, 2)), 0)
    for i in range(20): box(-60 + i * 36, 176, -26 + i * 36, 228, 57, 61, WOOD(), 0.1)
    box(-80, 170, 700, 176, 55, 61, WOOD(), 0.1)
    for x in (60, 540):
        box(x - 42, 4, x + 42, 84, 57, 61, WOOD(), 0.12); box(x - 37, 9, x + 37, 79, 55.5, 58, mat('pane', '#ffb35c', 0.3, glow=1.6), 0); [box(x + q - 1, 9, x + q + 1, 79, 54.5, 56, WOOD(), 0.03) for q in (-12, 12)]; box(x - 37, 43, x + 37, 45, 54.5, 56, WOOD(), 0.03)
    for x in (130, 470): rod((x, -90, 20), (x, 10, 20), 0.6, DARK(), 12); rod((x, 10, 20), (x, 22, 20), 4, GREEN(), r2=13); ball(x, 23, 20, 5, LAMP()); bpy.ops.object.light_add(type='POINT', location=(X(x), 1.4, Zz(30))); bpy.context.object.data.energy = 260; bpy.context.object.data.color = (1, 0.7, 0.4); bpy.context.object.data.shadow_soft_size = 0.4
    box(-80, 150, 700, 155, -17, 17, RUBBER(), 0.1); box(-80, 155, 700, 164, -19, -17, SLATE(), 0.08)
    box(-80, 139, 700, 144, 20, 50, RUBBER(), 0.1); box(-80, 144, 700, 152, 18, 20, SLATE(), 0.08)
    for i in range(48): rod((-70 + i * 16, 159.5, -20), (-70 + i * 16, 159.5, 18), 3.2, STEEL(), bevel=0.05)
    for x in (30, 118, 300, 482, 570): box(x - 5, 164, x + 5, 228, -14, 12, SLATE(), 0.12); box(x - 9, 224, x + 9, 230, -18, 16, DARK(), 0.1)
    for x in (192, 408): box(x - 8, 60, x + 8, 228, 18, 34, SLATE(), 0.15); box(x - 9, 142, x + 9, 150, 16, 36, BRASS(), 0.1)
    shot('gate-money', *BOX, px=2.2, sky=True, tilt=8); dusk()
if want('blind'):
    clear(); [box(0, i * 7, 204, i * 7 + 6.4, -3 + (i % 2) * 0.3, 1, RED(), 0.18) for i in range(12)]; box(0, 80, 204, 86, -5, 2, DARK(), 0.12); shot('gate-blind', 0, 0, 204, 86, px=3, tilt=0)
    clear(); box(0, 0, 244, 26, -10, 8, SLATE(), 0.35); [rod((x, 13, -11), (x, 13, -9), 2.2, BRASS(), 6) for x in (10, 234)]; box(92, 6, 152, 20, -11.5, -9, CREAM(), 0.08); shot('gate-blindbox', -4, -4, 248, 30, px=3)
print('DONE')
