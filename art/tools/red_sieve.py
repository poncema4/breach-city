"""Memory sieve and smuggler's tap: hall, belt, claw, scoop, plates, water, valve. blender -b --factory-startup -P art/tools/red_sieve.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *


def sea(base, rough=0.12, big=0.5):
    """Still water seen straight on, with slow ripples."""
    m = bpy.data.materials.new('sea'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; p.inputs['Base Color'].default_value = (*lin(base), 1); p.inputs['Roughness'].default_value = rough; prev = None; tc = N.new('ShaderNodeTexCoord')
    for scale, dist in ((big, 0.5), (big * 3.1, 0.12), (big * 9, 0.03)):
        mp, ns, b = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump'); mp.inputs['Scale'].default_value = (scale * 0.55, scale, scale * 1.4); ns.inputs['Scale'].default_value = 1; ns.inputs['Detail'].default_value = 3; ns.inputs['Distortion'].default_value = 1.2
        L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], ns.inputs['Vector']); b.inputs['Distance'].default_value = dist; b.inputs['Strength'].default_value = 0.8; L.new(ns.outputs[0], b.inputs['Height'])
        if prev: L.new(prev, b.inputs['Normal'])
        prev = b.outputs[0]
    L.new(prev, p.inputs['Normal']); return m


def seamless(a):
    """The right edge flows into the left one, so the water can run past for ever."""
    import numpy as np
    n = 90; t = np.linspace(0, 1, n)[None, :, None]; b = a[:, :-n].copy(); b[:, :n] = a[:, :n] * t + a[:, -n:] * (1 - t); return b


if want('hall'):
    fresh(); mood(0.6, 1.7); wall = mat('hallwall', '#2c4852', 0.92, 0, 0.35, 0.3); box(-40, -60, 700, 260, 60, 70, wall, 0)
    for i in range(12): box(-30 + i * 62, -60, -26 + i * 62, 230, 54, 61, mat('pilaster', '#27404a', 0.8, 0.1, 0.35, 0.2), 0.1)
    for y, r_, d in ((26, 5, 40), (42, 3, 44), (52, 3, 44)):
        rod((-40, y, d), (700, y, d), r_, mat('pipe', '#5a6c72', 0.4, 0.7, 0.4)); [rod((x, y, d), (x + 5, y, d), r_ * 1.35, BRASS(), bevel=0.05) for x in range(40, 700, 124)]
    for x in (100, 310, 520):
        rod((x, -80, 24), (x, 58, 24), 0.7, DARK(), 12); rod((x, 58, 24), (x, 72, 24), 3.4, GREEN(), r2=15); ball(x, 73, 24, 5, LAMP()); point(x, 84, 14, 900)
    box(-40, 236, 700, 330, -90, 70, mat('hallfloor', '#4a4238', 0.55, 0, 0.45, 0.2, 1.4), 0); box(-40, 218, 700, 238, 50, 61, mat('skirt', '#1f333b', 0.8, 0.1), 0.1); [box(x, 176, x + 46, 236, 10, 50, WOOD(), 0.2) or box(x - 1, 190, x + 47, 195, 8, 52, DARK(), 0.05) for x in (28, 88, 500, 566)]
    shot('sieve-hall', 0, 0, 640, 280, px=1.7, sky=True, tilt=6)
if want('belt'):
    fresh(); box(-40, 0, 80, 9, -12, 12, RUBBER(), 0); [box(x, -1.6, x + 5, 9, -13, 13, mat('cleat', '#2c343a', 0.7, 0, 0.3, 0.2), 0.08) for x in (-19, 15, 49)]; shot('sieve-belt', 0, -3, 34, 10, px=4, tilt=6)
    fresh(); box(-80, 0, 160, 15, -4, 8, SLATE(), 0.1); [(rod((x, 7.5, -7), (x, 7.5, 0), 5, STEEL(), bevel=0.08), screw(x, 7.5, -7, 1.8)) for x in range(-51, 150, 34)]; box(-80, 13, 160, 17, -6, 8, DARK(), 0.1); shot('sieve-rail', 0, 0, 68, 18, px=3.4, tilt=6)
if want('claw'):
    for k, inn in (('open', 0), ('shut', 12)):
        fresh()
        rod((0, -30, 0), (0, -6, 0), 4, STEEL(), bevel=0.05); box(-13, -11, 13, 5, -8, 8, RED(), 0.25); box(-29, -3, 29, 3.5, -5, 5, BRASS(), 0.15); screw(0, -3, -8.4, 3); [screw(x, 0, -5.4, 1.9) for x in (-24, 24)]
        for s in (-1, 1):
            for d in (-4, 4): tube([(s * 25, 1, d), (s * (36 - inn * 0.5), 12, d), (s * (35 - inn), 25, d), (s * (26 - inn), 33, d)], 2.1, STEEL())
            box(min(s * (24 - inn), s * (32 - inn)), 28, max(s * (24 - inn), s * (32 - inn)), 35, -7, 7, RUBBER(), 0.15)
        shot('sieve-claw-' + k, -42, -26, 42, 42, px=3.4, tilt=8)
    fresh(); rod((0, -40, 0), (0, 60, 0), 4, STEEL()); rod((0, -40, 0), (0, 60, 0), 2, BRASS()); shot('sieve-rod', -5, 0, 5, 20, px=4, tilt=0)
    fresh(); box(-3, 0, 3, 46, -4, 4, BRASS(), 0.12); [box(-4.4, y, 4.4, y + 5, -5, 5, DARK(), 0.1) for y in (0, 41)]; rod((0, 23, -5.4), (0, 23, -3), 2, LAMP()); shot('sieve-post', -5, -1, 5, 47, px=4, tilt=4)
if want('scoop'):
    fresh(); bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=4.75); o = bpy.context.object; me = o.data
    import bmesh
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z > 0.02], context='VERTS'); b.to_mesh(me); b.free(); o.scale = (1, 1, 0.62); o.data.materials.append(BRASS()); w = o.modifiers.new('w', 'WIREFRAME'); w.thickness = 0.09
    ring(0, 0, 0, 48.5, 2.4, BRASS(), face=False); ring(0, 1.6, 0, 48.4, 1.1, mat('brassdark', '#7a5a26', 0.45, 0.9), face=False); [rod((s * 48, 0, 0), (s * 56, -1, 0), 2.6, WOOD(), bevel=0.05) for s in (-1, 1)]; shot('sieve-scoop', -58, -14, 58, 34, px=2.5, tilt=16)
if want('tag'):
    fresh(); plate(rounded(0.4, 0.4, 79.6, 39.6, 6), -1.5, 1.5, BRASS(), 0.06); plate(rounded(2.2, 2.2, 77.8, 37.8, 4.6), -2.1, -1, mat('enamel', '#173c48', 0.3, 0.1, 0.25, 0.08, 0.9, coat=0.5), 0.05); shot('sieve-tag', 0, 0, 80, 40, px=3.4, tilt=0)
if want('pool'):
    fresh(); mood(0.9, 1.6); m = sea('#0b3540', 0.16, 0.42); box(-60, -60, 700, 400, 0, 1, m, 0); shot('sieve-pool', 0, 0, 480, 230, px=1.7, sky=True, tilt=0); level('sieve-pool', '#10363f', 1.1)
if want('water'):
    fresh(); mood(1.1, 2.6); m = sea('#1d6a7c', 0.2, 0.6); box(-60, -60, 700, 400, 0, 1, m, 0); shot('tap-water', 0, 0, 360, 170, px=1.7, sky=True, tilt=0); level('tap-water', '#1f5c6b', 0.75); pixels('tap-water', seamless)
if want('wheel'):
    fresh(); ring(0, 0, 0, 42, 5.4, BRASS()); ring(0, 0, 0, 42, 5.6, BRASS()).scale = (1, 1, 1)
    for k in range(5): a = k / 5 * 2 * math.pi; rod((0, 0, 1), (math.cos(a) * 41, math.sin(a) * 41, 0), 3.6, BRASS(), r2=2.8); ball(math.cos(a) * 42, math.sin(a) * 42, 0, 6.6, BRASS())
    rod((0, 0, -5), (0, 0, 5), 10.5, BRASS(), 48, 0.15); rod((0, 0, -8), (0, 0, -3), 5.4, STEEL(), 6, 0.06); shot('tap-wheel', -50, -50, 50, 50, px=3, tilt=0)
    fresh(); rod((0, 0, 0), (0, 0, 6), 34, SLATE(), 64, 0.2); ring(0, 0, 0, 27, 1.4, DARK()); [screw(math.cos(a / 8 * 6.283) * 30, math.sin(a / 8 * 6.283) * 30, 0, 2.4, STEEL(), a * 40) for a in range(8)]; rod((0, 0, -3), (0, 0, 2), 15, STEEL(), 48, 0.15); shot('tap-flange', -36, -36, 36, 36, px=3, tilt=0)
    fresh(); ball(0, 0, 0, 8, BRASS()); ring(0, 0, 0, 8.2, 1.1, RED()); shot('tap-float', -10, -10, 10, 10, px=5, tilt=0)
print('DONE')
