"""Loose things around the landmarks: parts that move, smooth surfaces, shading in the corners and named clips.

Builds on Model from lib_core (same axes: x right, z up, front faces -y). What is added here:
- m.part(name, origin)   everything drawn after it belongs to a separate object that turns around origin
- m.soft(angle)          curved surfaces drawn inside it are shaded smoothly, up to that angle
- m.tone                 brightness of what is drawn next (0 to 1), kept in the vertex colors together with
                         the ambient occlusion that is baked at the end
- m.key(part, clip, ...) keyframes; every clip becomes one animation of that name in the .glb
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bpy
from contextlib import contextmanager
from collections import defaultdict
from mathutils import Vector as V, Euler, Matrix
from mathutils.bvhtree import BVHTree
import lib_core
from lib_core import Model, Frame, rect, ngon, rounded, offset, fillet, linear, Z, ROOT, OUT

TAU = math.pi * 2
FPS = 24
# name: color, roughness, metalness. Names in GLOW give light in the game.
MAT = {
    'Paint': ('#c9c4b8', .28, .25), 'Glass': ('#1d262e', .08, .1), 'Dark': ('#23272c', .7, .1), 'Rubber': ('#1b1c1e', .92, 0), 'Chrome': ('#c3c9cc', .22, .85),
    'Seat': ('#6a4a38', .8, 0), 'Plate': ('#d8d2bd', .6, 0), 'Head': ('#ffe9b8', .3, 0), 'Tail': ('#c2362a', .3, 0),
    'Leaf': ('#ffffff', .85, 0), 'Bark': ('#6a5747', .95, 0),
    'Iron': ('#3a424a', .5, .35), 'Steel': ('#7f8d97', .45, .5), 'Zinc': ('#a9b5bd', .4, .6), 'Brass': ('#b8a06a', .32, .8), 'Copper': ('#4b8b7a', .6, .2), 'Rust': ('#7a4a35', .85, .1),
    'Stone': ('#a99c83', .92, 0), 'Trim': ('#d3c7ac', .88, 0), 'Plinth': ('#756e62', .95, 0), 'Brick': ('#8d5945', .92, 0), 'Slate': ('#4b5966', .7, .05), 'Concrete': ('#8b9190', .95, 0),
    'Asphalt': ('#33373c', .95, 0), 'Walk': ('#8b867b', .95, 0), 'Line': ('#d8d0ba', .9, 0), 'Wood': ('#7b6149', .92, 0), 'Rope': ('#a8926b', .95, 0), 'Canvas': ('#d8cfbb', .85, 0),
    'Red': ('#a83c2c', .5, .1), 'White': ('#dcd8cc', .55, .05), 'Ochre': ('#c98f35', .5, .15), 'Teal': ('#5f9893', .5, .12), 'Navy': ('#6d8292', .5, .12), 'Green': ('#6b8f76', .5, .12), 'Weed': ('#4b5a42', .9, 0), 'Oxide': ('#ad5a42', .55, .12),
    'Black': ('#15181b', .6, .1), 'Skin': ('#b98a68', .7, 0), 'Hivis': ('#d98a2a', .7, 0),
    'Light': ('#ffd79a', .4, 0), 'Signal': ('#ffd79a', .3, 0), 'Edge': ('#5a6a66', .4, .2), 'Lamp': ('#ff7a4a', .3, 0), 'Window': ('#e8b56a', .2, 0),
}
GLOW = {'Light': ((1, .62, .28), 5), 'Signal': ((1, .62, .28), 7), 'Lamp': ((1, .2, .06), 5), 'Window': ((1, .56, .22), 1.6), 'Head': ((1, .85, .55), 5), 'Tail': ((1, .1, .05), 2.5)}
for k, (c, _, _) in MAT.items(): lib_core.PALETTE.setdefault(k, c)


class Prop(Model):
    def __init__(self, name):
        super().__init__(name)
        self.parts, self.cur, self.group, self.limit, self.tone, self.info, self.keys, self.n = {'body': (V((0, 0, 0)), None)}, 'body', 0, 0, 1.0, [], defaultdict(dict), 0
        self.rnd = random.Random(name)

    # ---- what the next faces belong to
    @contextmanager
    def part(self, name, origin=None, parent=None):
        if name not in self.parts: self.parts[name] = (V(origin or (0, 0, 0)), parent)
        old, self.cur = self.cur, name
        try: yield self
        finally: self.cur = old

    @contextmanager
    def soft(self, limit=50):
        old = self.group, self.limit
        self.n += 1; self.group, self.limit = self.n, limit
        try: yield self
        finally: self.group, self.limit = old

    @contextmanager
    def toned(self, t):
        old, self.tone = self.tone, t
        try: yield self
        finally: self.tone = old

    def face(self, pts, mat, normals=None, uv=(0.5, 0.5)):
        n = len(self.faces); super().face(pts, mat, normals, uv)
        if len(self.faces) > n: self.info.append((self.cur, self.group, self.limit, self.tone))

    def pane(self, pts): self.face(pts, 'Window')

    # ---- a few more shapes
    def cube(self, c, s, mat, rot=(0, 0, 0), skip='', ch=0.0):
        """Box around a middle point, turned by rot (radians), with optional cut edges on top."""
        R = Euler(rot).to_matrix(); c = V(c); x, y, z = (k / 2 for k in s)
        p = lambda i, j, k: c + R @ V((i * x, j * y, k * z))
        F = {'b': [(-1, -1, -1), (-1, 1, -1), (1, 1, -1), (1, -1, -1)], 'f': [(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)], 'k': [(1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)],
             'l': [(-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)], 'r': [(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)], 't': [(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]}
        if not ch:
            for k, q in F.items():
                if k not in skip: self.face([p(*a) for a in q], mat)
            return
        w = 1 - ch / z; ix, iy = 1 - ch / x, 1 - ch / y
        for k, q in F.items():
            if k in skip: continue
            if k == 't': self.face([p(a * ix, b * iy, 1) for a, b, _ in q], mat)
            elif k == 'b': self.face([p(*a) for a in q], mat)
            else:
                a, b = q[0], q[1]
                self.face([p(*a), p(*b), p(b[0], b[1], w), p(a[0], a[1], w)], mat)
                self.face([p(a[0], a[1], w), p(b[0], b[1], w), p(b[0] * ix, b[1] * iy, 1), p(a[0] * ix, a[1] * iy, 1)], mat)

    def bar(self, a, b, w, h, mat, up=Z, caps=True):
        """Flat bar from a to b: w across, h along up."""
        a, b, up = V(a), V(b), V(up); d = (b - a).normalized()
        if abs(d.dot(up)) > .98: up = V((1, 0, 0))
        s = d.cross(up).normalized(); t = s.cross(d); s, t = s * w / 2, t * h / 2
        A, B = [a - s - t, a + s - t, a + s + t, a - s + t], [b - s - t, b + s - t, b + s + t, b - s + t]
        for i in range(4): j = (i + 1) % 4; self.face([A[i], A[j], B[j], B[i]], mat)
        if caps: self.face(A[::-1], mat); self.face(B, mat)

    def angle(self, a, b, w, t, mat, up=Z, side=1):
        """Rolled steel channel from a to b: a web and two flanges, open to one side. Reads as steel, not as a stick."""
        a, b, up = V(a), V(b), V(up); d = (b - a).normalized()
        if abs(d.dot(up)) > .98: up = V((1, 0, 0))
        s = d.cross(up).normalized() * side; u = s.cross(d) * side * w / 2
        self.bar(a, b, t, w, mat, u)
        for k in (-1, 1): self.bar(a + s * w * .3 + u * k, b + s * w * .3 + u * k, w * .6, t, mat, u)

    def lattice(self, a, b, h, n, mat, up=Z, chord=.16, web=.09, depth=.12, gussets=True, x=False):
        """Flat riveted lattice girder: two chords, posts and diagonals with gusset plates. a and b lie on the bottom chord."""
        a, b, up = V(a), V(b), V(up).normalized(); d = (b - a).normalized(); s = d.cross(up).normalized(); L = (b - a).length
        for o in (0, h): self.bar(a + up * o, b + up * o, depth, chord, mat, up)
        for i in range(n + 1):
            p = a.lerp(b, i / n); self.bar(p, p + up * h, web, depth * .6, mat, s, False)
            if i < n:
                q = a.lerp(b, (i + 1) / n)
                self.bar(*((p, q + up * h) if i % 2 or x else (p + up * h, q)), web, depth * .4, mat, s, False)
                if x: self.bar(p + up * h, q, web, depth * .3, mat, s, False)
            if gussets:
                for o in (0, h):
                    c = p + up * o; k = chord * 1.15
                    for e in (-1, 1):
                        g = [c + d * k * u + up * k * v + s * e * (depth / 2 + .012) for u, v in ((-1, -.5), (1, -.5), (1, .5), (.5, 1 if o == 0 else .5), (-.5, 1 if o == 0 else .5), (-1, .5))]
                        self.face(g if e < 0 else g[::-1], mat)

    def rivets(self, f, pts, r, mat, d=0.0, seg=5):
        """Low domed rivet heads on a wall plane."""
        for u, v in pts:
            c = f.p(u, v, d); q = [f.u * math.cos(TAU * i / seg) * r + f.v * math.sin(TAU * i / seg) * r for i in range(seg)]
            for i in range(seg): self.face([c + q[i], c + q[(i + 1) % seg], c + f.n * r * .6], mat)

    def ball(self, c, r, mat, seg=8, rows=5, squash=1.0):
        self.lathe(c, [(r * math.sin(math.pi * i / rows), -r * squash * math.cos(math.pi * i / rows)) for i in range(rows + 1)], seg, mat, curved=True)

    def lantern(self, c, s, iron='Iron', glow='Light', seg=6, top=True):
        """Glazed lantern: base ring, slanted glass between bars, cap with a finial. s is its height; c the middle of its base."""
        c = V(c); r = s * .3
        if getattr(self, 'lite', False): self.lathe(c, [(r * .7, s * .06), (r, s * .62)], 5, glow, smooth=False); self.lathe(c, [(r * 1.2, s * .62), (r * .4, s * .85), (0, s * 1.05)], 5, iron, smooth=False); self.lathe(c, [(0, 0), (r * .8, s * .07)], 5, iron, smooth=False); return
        self.lathe(c, [(r * .55, 0), (r * .8, s * .05), (r * .8, s * .1), (0, s * .1)], seg, iron, smooth=False)
        lo, hi = r * .72, r * 1.05
        self.lathe(c, [(lo * .9, s * .1), (hi * .9, s * .62)], seg, glow, smooth=False)
        for i in range(seg):
            a = TAU * i / seg; d = V((math.cos(a), math.sin(a), 0))
            self.bar(c + d * lo + Z * s * .08, c + d * hi + Z * s * .64, r * .13, r * .13, iron, V((-d.y, d.x, 0)), False)
        self.lathe(c, [(hi * .95, s * .62), (hi * 1.28, s * .62), (hi * 1.28, s * .66), (hi * .6, s * .8), (hi * .42, s * .82), (hi * .42, s * .88), (0, s * .95)], seg, iron, smooth=False)
        if top: self.lathe(c + Z * s * .92, [(r * .1, 0), (r * .22, s * .05), (r * .1, s * .09), (0, s * .16)], 5, iron)

    def lifering(self, c, ax, r):
        c, ax = V(c), V(ax).normalized(); e = V((0, 0, 1)); s = ax.cross(e)
        P = [c + (e * math.cos(TAU * i / 12) + s * math.sin(TAU * i / 12)) * r for i in range(12)]
        for i in range(12): self.tube([P[i], P[(i + 1) % 12]], r * .22, 'Red' if i % 3 == 0 else 'White', 5)

    # ---- moving
    def key(self, part, clip, frame, rot=None, loc=None, ease='BEZIER'):
        """rot in degrees around x, y, z; loc as an offset from the part's origin."""
        self.keys[clip].setdefault(part, []).append((frame, rot, loc, ease))

    # ---- output
    def _normals(self):
        """Corner normals: flat, given, or averaged with neighbours of the same soft group."""
        F = [V((0, 0, 0)) for _ in self.faces]; around = defaultdict(list)
        for i, (ids, _, ns, _) in enumerate(self.faces):
            p = [V(self.verts[j]) for j in ids]; n = V((0, 0, 0))
            for a, b in zip(p[1:], p[2:]): n += (a - p[0]).cross(b - p[0])
            F[i] = n
            if self.info[i][1] and not ns:
                for j in ids: around[(j, self.info[i][0], self.info[i][1])].append(i)
        out = []
        for i, (ids, _, ns, _) in enumerate(self.faces):
            part, group, limit, _ = self.info[i]; me = F[i].normalized()
            if ns: out.append([V(n).normalized() for n in ns]); continue
            if not group: out.append([me] * len(ids)); continue
            c = math.cos(math.radians(limit)); out.append([sum((F[k] for k in around[(j, part, group)] if F[k].normalized().dot(me) > c - 1e-4), V((0, 0, 0))).normalized() for j in ids])
        return out

    def _shade(self, nor, reach, power, ground, rays):
        """Ambient occlusion per corner, times the tone it was drawn with."""
        vs = [V(v) for v in self.verts]; polys = [f[0] for f in self.faces]
        if ground is not None:
            k = len(vs); vs += [V((x * 90, y * 90, ground - .002)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; polys = polys + [[k, k + 1, k + 2, k + 3]]
        tree = BVHTree.FromPolygons(vs, polys); dirs = []
        for i in range(rays): r, a = math.sqrt((i + .5) / rays), i * 2.399963; dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
        memo, out = {}, []
        for i, (ids, _, _, _) in enumerate(self.faces):
            p = [V(self.verts[j]) for j in ids]; mid = sum(p, V((0, 0, 0))) / len(p); row = []
            fn = sum(((a - p[0]).cross(b - p[0]) for a, b in zip(p[1:], p[2:])), V((0, 0, 0))).normalized()
            for q, n in zip(p, nor[i]):
                at = q.lerp(mid, .12) + fn * .012; k = tuple(round(c, 2) for c in (*at, *n))
                if k not in memo:
                    x = n.orthogonal().normalized(); y = n.cross(x); hit = 0
                    for a, b, c in dirs:
                        d = (x * a + y * b + n * c)
                        if d.dot(fn) < .02: d = (d + fn * .3).normalized()
                        h = tree.ray_cast(at, d, reach)
                        if h[0] is not None: hit += 1 - (h[3] / reach) ** 1.5
                    memo[k] = 1 - power * hit / rays
                row.append(memo[k] * self.info[i][3])
            out.append(row)
        return out

    def build(self, reach=1.2, power=.75, ground=0.0, rays=28):
        """Makes the objects in the scene. Returns them by part name."""
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene; sc.render.fps = FPS; sc.frame_start = 0
        nor = self._normals(); col = self._shade(nor, reach, power, ground, rays) if power else [[self.info[i][3]] * len(f[0]) for i, f in enumerate(self.faces)]
        mats = {}
        for n in self.mats:
            c, r, k = MAT[n]; m = mats[n] = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Base Color'].default_value = linear(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = k; m.use_backface_culling = True
        obs = {}
        for name, (o, parent) in self.parts.items():
            pick = [i for i in range(len(self.faces)) if self.info[i][0] == name]; me = bpy.data.meshes.new(f'{self.name}_{name}')
            ids = {}; [ids.setdefault(j, len(ids)) for i in pick for j in self.faces[i][0]]
            me.from_pydata([V(self.verts[j]) - o for j in ids], [], [[ids[j] for j in self.faces[i][0]] for i in pick])
            use = sorted({self.faces[i][1] for i in pick}); [me.materials.append(mats[self.mats[k]]) for k in use]
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); L = []
            for p, i in zip(me.polygons, pick):
                p.material_index, p.use_smooth = use.index(self.faces[i][1]), True
                for q, li in enumerate(p.loop_indices):  # shade is kept in red alone: one byte to pack instead of three
                    ca.data[li].color = (max(0, min(1, col[i][q])), 1, 1, 1); L.append(tuple(nor[i][q]))
            if pick: me.normals_split_custom_set(L); me.color_attributes.active_color = ca
            ob = bpy.data.objects.new(name, me if pick else None); sc.collection.objects.link(ob); obs[name] = ob
            if parent: ob.parent = obs[parent]; ob.location = o - self.parts[parent][0]
            else: ob.location = o
        for clip, tracks in self.keys.items():
            for part, keys in tracks.items():
                ob = obs[part]; ob.rotation_mode = 'XYZ'; home = ob.location.copy(); act = bpy.data.actions.new(f'{clip}_{part}')
                ad = ob.animation_data or ob.animation_data_create(); ad.action = act
                for frame, rot, loc, ease in keys:
                    if rot is not None: ob.rotation_euler = [math.radians(a) for a in rot]; ob.keyframe_insert('rotation_euler', frame=frame)
                    if loc is not None: ob.location = home + V(loc); ob.keyframe_insert('location', frame=frame)
                    for layer in act.layers:
                        for strip in layer.strips:
                            for bag in strip.channelbags:
                                for fc in bag.fcurves:
                                    k = fc.keyframe_points[-1]
                                    if abs(k.co.x - frame) < .01: k.interpolation = ease
                slot = ad.action_slot; tr = ad.nla_tracks.new(); tr.name = clip; st = tr.strips.new(clip, 0, act)
                if slot: st.action_slot = slot
                ad.action = None; ob.location = home; ob.rotation_euler = (0, 0, 0)
                sc.frame_end = max(sc.frame_end if sc.frame_end != 250 else 1, max(k[0] for k in keys))
        sc.frame_set(0)
        return obs

    def export(self, **kw):
        obs = self.build(**kw); path = os.path.join(OUT, self.name + '.glb'); os.makedirs(OUT, exist_ok=True)
        moving = bool(self.keys)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_animations=moving, export_animation_mode='NLA_TRACKS', export_force_sampling=True,
                                  export_frame_step=2, export_optimize_animation_size=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False,
                                  export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=False, export_extras=False)
        zs = [v[2] for v in self.verts]
        print(f'BUILT {self.name}: {self.tris()} tris, {len(self.parts)} parts, clips {[f"{k} {max(f[0] for t in v.values() for f in t)}f" for k, v in self.keys.items()]}, z {min(zs):.2f}..{max(zs):.2f}, {os.path.getsize(path) / 1e3:.0f} kB', flush=True)
        if '--look' in sys.argv: self.look(obs)
        return obs

    views = [(38, 22, None, 0, 'dusk'), (215, 14, None, 0, 'day')]  # azimuth, elevation, (target, height of view), frame, light

    def look(self, obs):
        sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 16; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
        sc.render.resolution_x, sc.render.resolution_y = 960, 760
        glow = []
        for m in bpy.data.materials:
            t = m.node_tree; b = t.nodes['Principled BSDF']; c = tuple(b.inputs['Base Color'].default_value)
            if m.name in GLOW: b.inputs['Emission Color'].default_value = (*GLOW[m.name][0], 1); glow.append((b, GLOW[m.name][1])); continue
            tint = getattr(self, 'tint', None)
            if tint and m.name in tint: c = linear(tint[m.name])
            a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = c
            sp = t.nodes.new('ShaderNodeSeparateColor'); cb = t.nodes.new('ShaderNodeCombineColor'); t.links.new(a.outputs[0], sp.inputs[0]); [t.links.new(sp.outputs[0], cb.inputs[q]) for q in range(3)]; t.links.new(cb.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], b.inputs['Base Color'])
        P = [ob.matrix_world @ v.co for ob in obs.values() if ob.data for v in ob.data.vertices]; lo, hi = [V([f(p[i] for p in P) for i in range(3)]) for f in (min, max)]
        me = bpy.data.meshes.new('g'); s = 300; me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', me); g.location.z = getattr(self, 'floor', -.004); sc.collection.objects.link(g)
        gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .1, .11, 1); me.materials.append(gm)
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
        sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sc.collection.objects.link(sun); sun.data.angle = .03
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(20); cam.data.clip_end = 2000
        for i, (az, el, at, frame, light, *clip) in enumerate(self.views):
            for ob in obs.values():
                for tr in (ob.animation_data.nla_tracks if ob.animation_data else []): tr.mute = bool(clip) and tr.name != clip[0]
            sc.frame_set(frame); day = light == 'day'
            bg.inputs[0].default_value = (.62, .7, .82, 1) if day else (.16, .2, .36, 1); bg.inputs[1].default_value = .75 if day else .6
            sun.data.energy, sun.data.color = (3.2, (1, .93, .84)) if day else (1.3, (1, .62, .42))
            a, e = math.radians(az), math.radians(el); d = V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); b = a + .8
            sun.rotation_euler = V((math.sin(b), -math.cos(b), .9)).to_track_quat('Z', 'Y').to_euler()
            for n, p in glow: n.inputs['Emission Strength'].default_value = p * (.3 if day else 1)
            t, span = at or ((lo + hi) / 2, (hi - lo).length * .92)
            cam.location = V(t) + d * (span / 2 / math.tan(cam.data.angle / 2)); cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
            sc.render.filepath = os.path.join(ROOT, 'media', 'props', f'{self.name}-{i + 1}.png'); bpy.ops.render.render(write_still=True)
