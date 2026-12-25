"""Open sea and an evening sky, the same as in the gatekeeper's pictures."""
from red_kit import *


def water(top):
    m = bpy.data.materials.new('water'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; p.inputs['Base Color'].default_value = (0.012, 0.06, 0.1, 1); p.inputs['Roughness'].default_value = 0.12; tc = N.new('ShaderNodeTexCoord'); prev = None
    for scale, stretch, dist in ((0.5, 0.35, 0.4), (1.6, 0.3, 0.12), (4.4, 0.35, 0.04)):
        mp, ns, b = N.new('ShaderNodeMapping'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump'); mp.inputs['Scale'].default_value = (scale * stretch, scale, 1); ns.inputs['Detail'].default_value = 3; ns.inputs['Scale'].default_value = 1; L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], ns.inputs['Vector']); b.inputs['Distance'].default_value = dist; b.inputs['Strength'].default_value = 0.7; L.new(ns.outputs[0], b.inputs['Height'])
        if prev: L.new(prev, b.inputs['Normal'])
        prev = b.outputs[0]
    L.new(prev, p.inputs['Normal']); bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, Zz(top))); bpy.context.object.data.materials.append(m)


def sky():
    m = bpy.data.materials.new('sky'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N['Principled BSDF']); e = N.new('ShaderNodeEmission'); L.new(e.outputs[0], N['Material Output'].inputs[0]); tc, sp, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB'); L.new(tc.outputs['UV'], sp.inputs[0]); L.new(sp.outputs['Y'], r.inputs[0])
    q = r.color_ramp.elements; q[0].position = 0.45; q[0].color = (0.62, 0.27, 0.16, 1); q[1].position = 0.62; q[1].color = (0.10, 0.13, 0.24, 1); k = q.new(0.52); k.color = (0.36, 0.2, 0.24, 1); L.new(r.outputs[0], e.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 230, 0)); o = bpy.context.object; o.scale = (160, 90, 1); o.rotation_euler = (math.radians(90), 0, 0); o.data.materials.append(m); o.visible_diffuse = False
