"""Checks every harbor-edge GLB against the loader contract. blender -b --factory-startup -P art/edge/check.py"""
import json
import os
import struct
import sys
from collections import defaultdict

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_edge import MODELS

#        half lot, height range, max tris, boat
SPEC = {'vpn': (6, (22, 25), 12000, 0), 'mail': (6, (14, 17), 12000, 0), 'proxy': (6, (12, 17), 12000, 0), 'jump': (8, (16, 19), 12000, 0),
        'files': (8, (15, 17), 12000, 0), 'boat-mail': (3.3, (3, 4), 5000, 1), 'ferry': (7.6, (5, 7.5), 5000, 1)}
for _i in range(1, 11):
    SPEC[f'office-{_i}'] = (4.6, (23, 29) if _i in (4, 8) else (8, 17), 9000 if _i in (4, 8) else 6000, 0)
STREET = {  # length, max tris, materials
    'car-1': (1.9, 500, 'car'), 'car-2': (2.1, 500, 'car'), 'car-3': (2.7, 500, 'car'), 'car-4': (3.2, 500, 'car'),
    'tree-1': (3, 260, 'tree'), 'tree-2': (3, 260, 'tree'), 'tree-3': (3, 260, 'tree'), 'lamp': (3.6, 160, 'lamp')}
NAMES = {'car': {'Paint', 'Glass', 'Dark', 'Head', 'Tail'}, 'tree': {'Leaf', 'Trunk'}, 'lamp': {'Metal', 'Light'}}
ONLY = (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []) or [k for k in [*SPEC, *STREET] if os.path.exists(os.path.join(MODELS, k + '.glb'))]
bad = []


def raw(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + n])
    return j, d[28 + n:]


def positions(j, blob, mat=None):
    out = []
    for p in j['meshes'][0]['primitives']:
        if mat and j['materials'][p['material']]['name'] != mat: continue
        a = j['accessors'][p['attributes']['POSITION']]; v = j['bufferViews'][a['bufferView']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        out += struct.iter_unpack('<3f', blob[o:o + 12 * a['count']])
    return out


def overlap(a, b):
    """True when two coplanar 2D triangles share area (separating axis test with slack)."""
    for t in (a, b):
        for i in range(3):
            e = t[(i + 1) % 3] - t[i]
            n = Vector((e.y, -e.x))
            if n.length < 1e-6: return False
            n.normalize()
            pa, pb = [n.dot(q) for q in a], [n.dot(q) for q in b]
            if max(pa) < min(pb) + 0.01 or max(pb) < min(pa) + 0.01: return False
    return True


def street(name):
    size, cap, kind = STREET[name]
    j, blob = raw(os.path.join(MODELS, name + '.glb'))
    p = positions(j, blob)
    lo, hi = [min(q[i] for q in p) for i in range(3)], [max(q[i] for q in p) for i in range(3)]
    tris = sum(j['accessors'][q['indices']]['count'] for q in j['meshes'][0]['primitives']) // 3
    got = hi[2] - lo[2] if kind == 'car' else hi[1]
    ok = {m['name'] for m in j['materials']} == NAMES[kind] and tris <= cap and abs(lo[1]) < 0.005 and abs(got - size) < (0.2 if kind == 'tree' else 0.03)
    if kind == 'car': ok = ok and min(q[2] for q in positions(j, blob, 'Head')) > 0 > max(q[2] for q in positions(j, blob, 'Tail'))  # front is +Z
    if not ok: bad.append(f'{name}: {lo} {hi} {tris}')
    print(f'CHECK {name}: size {hi[0]-lo[0]:.2f} x {hi[2]-lo[2]:.2f} x {hi[1]:.2f} tris {tris}')


for name in ONLY:
    if name in STREET: street(name); continue
    half, hr, cap, boat = SPEC[name]
    office = name.startswith('office')
    def need(ok, msg):
        if not ok: bad.append(f'{name}: {msg}')
    path = os.path.join(MODELS, name + '.glb')
    j, blob = raw(path)
    need(len(j['nodes']) == 1 and len(j['meshes']) == 1, 'one node, one mesh')
    need(not any(k in j for k in ('cameras', 'animations', 'textures', 'images', 'skins')), 'no cameras/animations/textures')
    need('KHR_draco_mesh_compression' not in j.get('extensionsUsed', []), 'no draco')
    need(not any(k in j['nodes'][0] for k in ('translation', 'rotation', 'scale', 'matrix')), 'transforms applied')
    mats = [m['name'] for m in j['materials']]
    need(len(mats) <= 10 and all(m in ('Window', 'Light') or m.startswith('Wall_') for m in mats) and {'Window', 'Light'} <= set(mats), f'materials {mats}')
    need(all('baseColorFactor' in m['pbrMetallicRoughness'] for m in j['materials']), 'base colors')
    need(os.path.getsize(path) < (450e3 if office else 1.2e6), f'file size {os.path.getsize(path)}')
    if office: need({'Wall_main', 'Wall_trim'} <= set(mats), 'recolour materials')
    # front is +Z in glTF
    pos = positions(j, blob)
    if name == 'files': need(sum(p[2] for p in pos if p[1] > 9) < 0, 'chimney at the back')
    elif name in ('vpn', 'mail', 'proxy', 'jump'):
        lamps = [p[2] for p in positions(j, blob, 'Light') if p[1] < 4]
        need(sum(lamps) / len(lamps) > 1.5, 'lamps at the front')
    elif name == 'boat-mail':
        z = max(p[2] for p in positions(j, blob, 'Wall_Hull')); s = min(p[2] for p in positions(j, blob, 'Wall_Hull'))
        w = lambda at: max(abs(p[0]) for p in positions(j, blob, 'Wall_Hull') if abs(p[2] - at) < 0.25)
        need(w(z) < 0.4 < w(s), 'bow at +Z')

    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=path)
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    me = ob.data
    co = [ob.matrix_world @ v.co for v in me.vertices]
    lo, hi = [min(c[i] for c in co) for i in range(3)], [max(c[i] for c in co) for i in range(3)]
    need(all(-half - 1e-3 <= lo[i] and hi[i] <= half + 1e-3 for i in (0, 1)), f'bounds {lo} {hi}')
    need(-0.65 < lo[2] < -0.4 if boat else abs(lo[2]) < 1e-3, f'base {lo[2]}')
    need(hr[0] <= hi[2] <= hr[1], f'height {hi[2]}')
    me.calc_loop_triangles()
    need(len(me.loop_triangles) <= cap, f'{len(me.loop_triangles)} tris')
    win = [i for i, m in enumerate(me.materials) if m.name.split('.')[0] == 'Window'][0]
    uv, panes, planes = me.uv_layers[0].data, defaultdict(list), defaultdict(list)
    for t in me.loop_triangles:
        c = [co[i] for i in t.vertices]
        if t.material_index == win:
            u = [tuple(uv[l].uv) for l in t.loops]
            need(all(abs(a - b) < 1e-4 for q in u for a, b in zip(q, u[0])), 'pane UV not constant')
            # Blender flips V on the way out and back, so this is the authored value
            need(abs(u[0][0] % 1 - 0.35) < 1e-3 and abs(u[0][1] % 1 - 0.5) < 1e-3, f'pane UV {u[0]}')
            panes[(round(u[0][0], 2), round(u[0][1], 2))].append(c)
        n = (c[1] - c[0]).cross(c[2] - c[0])
        if n.length < 1e-7: continue
        n.normalize()
        planes[(round(n.x, 2), round(n.y, 2), round(n.z, 2), round(n.dot(c[0]) / 0.004))].append((c, t.material_index, n))
    for k, tris in panes.items():
        n0 = (tris[0][1] - tris[0][0]).cross(tris[0][2] - tris[0][0]).normalized()
        pts = [p for t in tris for p in t]
        need(max(abs(n0.dot(p - pts[0])) for p in pts) < 2e-3 and max((p - q).length for p in pts for q in pts) < 10, f'pane {k} is not one flat pane')
    z, where = 0, []
    for g in planes.values():  # coplanar faces of different materials that overlap would flicker
        if len(g) < 2: continue
        n = g[0][2]; x = n.orthogonal().normalized(); y = n.cross(x)
        q = [([Vector((x.dot(p), y.dot(p))) for p in c], m, c) for c, m, _ in g]
        for a in range(len(q)):
            for b in range(a):
                if q[a][1] != q[b][1] and overlap(q[a][0], q[b][0]):
                    z += 1; where.append((me.materials[q[a][1]].name, me.materials[q[b][1]].name, tuple(round(v, 2) for v in sum(q[a][2], Vector()) / 3)))
    print(f'CHECK {name}: size {hi[0]-lo[0]:.2f} x {hi[1]-lo[1]:.2f} x {hi[2]:.2f} tris {len(me.loop_triangles)} panes {len(panes)} lights {sum(1 for m in mats if m == "Light")} '
          f'mats {len(mats)} kb {os.path.getsize(path)//1024} coplanar {z}')
    for w in where[:14]: print('   coplanar', *w)
print('RESULT', 'FAIL' if bad else 'ALL PASS')
for b in sorted(set(bad)): print('  BAD', b)
