"""Check every exported landmark: blender -b --factory-startup --python-exit-code 1 -P art/core/check.py"""
import bpy, os, sys, json, struct, math
from collections import defaultdict
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# name: (lot width, triangle limit)
SPEC = {**{n: (16, 14000) for n in ('dc', 'erp-db', 'erp-app', 'backup', 'soc')}, 'platform': (0, 26000),
        **{n: (10, 8000) for n in ('cloud-app', 'storage', 'data', 'vault', 'assistant', 'build')},
        **{n: (16, 9000) for n in ('wms', 'hr-app', 'intranet', 'patch', 'print')}, **{n: (12, 9000) for n in ('website', 'partner')},
        **{n: (14.4, 15000) for n in ('tos', 'scada', 'historian', 'crane', 'gate', 'reefer', 'eng', 'safety')},
        'container-ship': (60.5, 15000), 'outsider': (26.5, 8000), 'container-stack': (4, 1500), 'forklift': (2.4, 1500)}
PROPS = ('container-stack', 'forklift', 'outsider')  # no windows for the shader to light, no front door
FLOATS = ('container-ship', 'outsider')  # waterline at zero, hull below it
NAMES = list(SPEC)
OUT = os.environ.get('ART_OUT') or os.path.join(ROOT, 'art', 'export')
only = (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []) or NAMES
fails = []


def clip(poly, a, b):
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        s, t = ((b[0] - a[0]) * (r[1] - a[1]) - (b[1] - a[1]) * (r[0] - a[0]) for r in (p, q))
        if s >= 0: out.append(p)
        if s * t < 0:
            k = s / (s - t); out.append((p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))
    return out


def area(p):
    return sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(p, p[1:] + p[:1])) / 2 if len(p) > 2 else 0


def coplanar(tris, gap=0.006):
    """Total area where two triangles face the same way and share a plane (would flicker)."""
    groups, bad = defaultdict(list), []
    for t, n, mat in tris:
        d = n.dot(t[0])
        k = tuple(round(c * 200) for c in n)
        ax = max(range(3), key=lambda i: abs(n[i]) + i * .01)
        u, v = [i for i in range(3) if i != ax]
        q = [(p[u], p[v]) for p in t]
        if area(q) < 0: q.reverse()
        item = (d, q, min(p[0] for p in q), max(p[0] for p in q), min(p[1] for p in q), max(p[1] for p in q), mat, t[0])
        groups[k].append(item)
    for g in groups.values():
        g.sort(key=lambda i: i[0])
        for i, a in enumerate(g):
            for b in g[i + 1:]:
                if b[0] - a[0] > gap: break
                if a[2] >= b[3] - 1e-4 or b[2] >= a[3] - 1e-4 or a[4] >= b[5] - 1e-4 or b[4] >= a[5] - 1e-4: continue
                p = a[1]
                for s, e in zip(b[1], b[1][1:] + b[1][:1]):
                    p = clip(p, s, e)
                    if len(p) < 3: break
                if area(p) > 2e-3: bad.append((round(area(p), 3), a[6], b[6], tuple(round(c, 2) for c in a[7])))
    return bad


for name in only:
    def need(ok, what):
        if not ok: fails.append(f'{name}: {what}'); print('FAIL', name, what)
    path = os.path.join(OUT, name + '.glb')
    lot, limit = SPEC[name]
    prop, sky = name in PROPS, name == 'platform'  # hangs in the air, so it has its own rules
    raw = open(path, 'rb').read()
    js = json.loads(raw[20:20 + struct.unpack('<I', raw[12:16])[0]])
    need(len(raw) <= (1.8e6 if sky else 1.2e6), f'file size {len(raw)}')
    need(not any(k in js for k in ('animations', 'cameras', 'textures', 'images', 'extensionsRequired')), 'extra content in file')
    need(len(js['meshes']) == 1 and len(js['nodes']) == 1, 'more than one mesh or node')
    need(not {'translation', 'rotation', 'scale', 'matrix'} & set(js['nodes'][0]), 'node transform not applied')
    names = [m['name'] for m in js['materials']]
    need(len(names) <= 10 and (prop or 'Window' in names) and all(n == 'Window' or n.split('_')[0] == 'Light' or n.startswith('Wall_') for n in names), f'materials {names}')
    need(all('baseColorFactor' in m['pbrMetallicRoughness'] for m in js['materials']), 'material without a base color')
    # Pane uv read straight from the file, before Blender flips v.
    bin0 = 28 + struct.unpack('<I', raw[12:16])[0]
    wuv = set()
    for prim in js['meshes'][0]['primitives']:
        if js['materials'][prim['material']]['name'] == 'Window':
            a = js['accessors'][prim['attributes']['TEXCOORD_0']]; bv = js['bufferViews'][a['bufferView']]
            f = struct.unpack_from(f"<{a['count'] * 2}f", raw, bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0))
            wuv |= {(round(f[i], 3), round(f[i + 1], 3)) for i in range(0, len(f), 2)}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    ob, me = obs[0], obs[0].data
    vs = [ob.matrix_world @ v.co for v in me.vertices]
    lo, hi = [min(v[i] for v in vs) for i in range(3)], [max(v[i] for v in vs) for i in range(3)]
    if sky:
        for v in vs:  # only the rim railing may stand over the deck
            if abs(v.x) < 33.4 and abs(v.y) < 24.4 and v.z > -.0601: need(False, f'something over the deck at {tuple(v)}'); break
            # Nothing outside may hide a building from a camera in front of the platform.
            if abs(v.x) < 34 and v.y < 24 and 1.5 < v.z < 30: need(False, f'blocks the view at {tuple(v)}'); break
        need(any(abs(v.z + .06) < 1e-3 for v in vs), 'no deck surface at -0.06')
    else:
        need(min(lo[0], lo[1]) >= -lot / 2 and max(hi[0], hi[1]) <= lot / 2, f'bounds {lo} {hi}')
        need(abs(lo[2]) < 1e-3 or name in FLOATS and -2 < lo[2] < -.3, f'base at {lo[2]}')
    me.calc_loop_triangles()
    need(len(me.loop_triangles) <= limit, f'{len(me.loop_triangles)} triangles')
    uv, cells, sizes = me.uv_layers[0].data, defaultdict(list), []
    for t in me.loop_triangles:
        if me.materials[t.material_index].name.split('.')[0] == 'Window':
            c = {(round(uv[l].uv[0], 3), round(uv[l].uv[1], 3)) for l in t.loops}
            need(len(c) == 1, f'pane with mixed uv {c}')
            cells[c.pop()].append(t)
    n = len(cells)
    want = {(round(i % 64 + .35, 3), i // 64 + .5) for i in range(n)}
    need(wuv == want, 'pane uv cells do not follow the numbering')
    need(all(len(c) >= 2 and all(c[0].normal.dot(t.normal) > .999 for t in c) for c in cells.values()), 'a pane is not one flat face')
    for c in cells.values():
        ps = [me.vertices[v].co for t in c for v in t.vertices]
        z = [p.z for p in ps]; sizes.append((max((a.xy - b.xy).length for a in ps for b in ps), max(z) - min(z)))
    # Same-facing triangles on one plane would flicker.
    bad = coplanar([([vs[v] for v in t.vertices], t.normal.copy(), me.materials[t.material_index].name) for t in me.loop_triangles])
    dup = len(me.loop_triangles) - len({tuple(sorted(tuple(round(c, 3) for c in vs[v]) for v in t.vertices)) for t in me.loop_triangles})
    need(not bad, f'{len(bad)} coplanar overlaps, e.g. {sorted(bad, reverse=True)[:6]}')
    need(not dup, f'{dup} duplicate triangles')
    need(min(t.area for t in me.loop_triangles) > 1e-7, 'degenerate triangle')
    # Front: the low entrance lights must sit on the Blender -y side (glTF +z).
    marks = [vs[v].y for t in me.loop_triangles if me.materials[t.material_index].name.split('.')[0] == 'Light' and vs[t.vertices[0]].z < 7 for v in t.vertices]
    need(sky or prop or name in FLOATS or marks and sum(marks) / len(marks) < -1.5, f'low entrance lights are not on the front ({len(marks)})')
    n, sizes = n or 1, sizes or [(0, 0)]
    w = sorted(s[0] for s in sizes); h = sorted(s[1] for s in sizes)
    print(f'CHECK {name}: size {hi[0] - lo[0]:.2f} x {hi[1] - lo[1]:.2f} x {hi[2]:.2f}, {len(me.loop_triangles)} tris, {n} panes (median {w[n // 2]:.2f} x {h[n // 2]:.2f}), {len(raw) / 1e6:.2f} MB, {names}')
print(f'ALL GOOD, {len(only)} models' if not fails else f'{len(fails)} FAILURES')
if fails: raise SystemExit(1)
