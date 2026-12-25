"""Vault: three pictures of the harbor, the crank and its tape, the tanks, and the boxes with backup tapes. blender ... -P art/tools/blue_vault.py -- part ..."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

PARTS = ('picture1', 'picture2', 'picture3', 'quay', 'crank', 'tape', 'tank', 'tap', 'case', 'safe', 'handle', 'wagon', 'calendar')
mine = args or list(PARTS); args[:] = mine
import gate as G  # its water, its sky and its town. It makes no picture of its own, because none of our names is one of its parts


def isle(x, away, up=0.0, s=1.0):
    """The rock that the lighthouse stands on."""
    r = random.Random(3)
    for i in range(46):
        a, q = r.uniform(0, math.tau), r.uniform(0.2, 1) ** 0.6 * 9 * s; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r.uniform(1.2, 2.6) * s, location=(x + math.cos(a) * q, away + math.sin(a) * q * 0.7, up - 0.9 * s + (1 - q / (9 * s)) * 1.6 * s)); o = bpy.context.object; o.scale = (1.2, 1, r.uniform(0.5, 0.9)); o.rotation_euler = (r.random(), r.random(), r.random() * 3); _add_mat(o, STONE())


def _add_mat(o, m): o.data.materials.append(m)


def skyline(away, x0, x1, seed, scale, up=1.2, tall=()):
    r, x = random.Random(seed), x0; box(x0 * 10 - 200, -up * 10, x1 * 10 + 200, 30, away * 10 - 60, away * 10 + 900, STONE(), 0); box(x0 * 10 - 200, -up * 10 - 4, x1 * 10 + 200, -up * 10 + 3, away * 10 - 66, away * 10 - 50, COPE(), 0.05)
    while x < x1: put(f'office-{1 + r.randrange(10)}', x, away + 7 + r.uniform(0, 5), up, scale * r.uniform(0.85, 1.15), r.choice([0, 90, 180]), {'Wall_main': r.choice(['#8c5b49', '#a98f72', '#7f8890', '#5e6d7d', '#6d5a5c'])}); x += 10.2 * scale
    for n, tx, s in tall: put(n, tx, away + 24, up, s, 0)
    for i in range(int((x1 - x0) / 9)): put('lamp', x0 + i * 9, away - 4, up, 1.3)


def moon(x, away, z, r, m): bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(x, away, z)); o = bpy.context.object; o.data.materials.append(m); o.visible_diffuse = False


def sky(low, mid, high, cloud):
    """The gate's sky, wider, in other colors."""
    G.evening(); o = bpy.context.object; o.location = (0, 420, 90); o.scale = (640, 330, 1); q = o.data.materials[0].node_tree.nodes
    for n in q:
        if n.type == 'VALTORGB' and len(n.color_ramp.elements) == 4:
            for e, c, p in zip(n.color_ramp.elements, (low, mid[0], mid[1], high), (0.22, 0.34, 0.5, 0.8)): e.color = (*c, 1); e.position = p
        if n.type == 'MIX': n.inputs[7].default_value = (*cloud, 1)


W, H = (1200, 800) if SAMPLES > 30 else (600, 400)
if want('picture1'):  # dusk: the ferry comes home, the moon is up
    clear(); light('room', 1.1, 0.42); sky((0.75, 0.27, 0.1), ((0.42, 0.2, 0.22), (0.12, 0.14, 0.26)), (0.02, 0.05, 0.14), (0.7, 0.3, 0.2)); G.water(0)
    skyline(120, -110, 60, 7, 1.5, 1.6, (('dc', -44, 1.3), ('mail', 4, 1.6))); moon(-52, 300, 88, 7.5, mat('moon', '#fff1d0', 0.9, 0, 0.12, 0, 0.5, glow=0.7))
    isle(25, 42, 0, 1.0); put('vpn', 25, 42, 1.1, 0.98, 200); put('ferry', -15, 21, 0, 1.0, 62); put('buoy', 4, 14, 0, 0.9); put('jetty', 13.5, 14, 0.4, 1, -70); put('gull', -7, 24, 13, 1.0, 40); put('gull', -3, 28, 15, 1.0, 70); view('vault-picture-1', (0, -22, 8.5), (0, 42, 10.2), 31, W, H)
if want('picture2'):  # sunset: a container ship under the cranes
    clear(); light('room', 1.6, 0.5); sky((0.95, 0.42, 0.12), ((0.75, 0.32, 0.16), (0.4, 0.26, 0.3)), (0.08, 0.15, 0.3), (0.95, 0.5, 0.25)); G.water(0)
    skyline(170, -150, 90, 12, 1.2, 1.4, (('data', 20, 1.7),)); moon(6, 300, 46, 10, mat('sunball', '#ffc46a', 0.9, 0, 0, 0, glow=2.2)); box(-900, -18, -60, 40, 700, 1400, CONCRETE(), 0.2)
    for x in (-46, -30, -14): put('dock-crane', x, 74, 1.8, 2.5, 90)
    put('container-ship', -24, 58, 0, 0.85, 90); [put('container-stack', x, 71, 1.8, 1.2, 90, {'Paint': c}) for x, c in ((-54, '#b4553a'), (-38, '#4d7f86'), (-22, '#c9a24f'))]
    isle(27, 40, 0, 1.0); put('vpn', 27, 40, 1.1, 0.98, 160); put('tug', 6, 16, 0, 1.25, 40); put('buoy', -14, 13, 0, 1.1); put('gull', 8, 24, 14, 1.0, 40); view('vault-picture-2', (0, -22, 8.5), (0, 42, 10.2), 31, W, H)
if want('picture3'):  # blue hour: the stone bridge, a tug and the mail boat
    clear(); light('room', 0.8, 0.5); sky((0.32, 0.26, 0.34), ((0.16, 0.2, 0.36), (0.06, 0.11, 0.27)), (0.012, 0.03, 0.1), (0.25, 0.24, 0.4)); G.water(0)
    skyline(130, -120, 80, 31, 1.35, 1.6, (('storage', -30, 1.9), ('dc', 16, 1.2))); [put('bridge-stone', -52 + i * 21.8, 62, 6.4, 2.0, 90) for i in range(3)]
    isle(26, 42, 0, 1.0); put('vpn', 26, 42, 1.1, 0.98, 220); put('boat-mail', -15, 14, 0, 1.6, 75); put('tug', 6, 30, 0, 1.3, -60); put('buoy', 14.5, 15, 0, 1.1); [put('gull', x, 24, z, 1.0, 50) for x, z in ((-12, 14), (-8, 15.5))]
    view('vault-picture-3', (0, -22, 8.5), (0, 42, 10.2), 31, W, H)
if want('crank'):
    clear(); light('front', 3.0); IRON = mat('iron', '#5b7482', 0.4, 0.45, 0.25, 0.12, 1.4, coat=0.2)  # the wheel: a rim, five spokes and a hub, seen straight on
    lathe(80, 80, 0, [(63, 0), (64, 4), (68, 7), (74, 7), (77, 4), (78, 0), (76, -4), (64, -4), (63, 0)], IRON, up=False)
    for i in range(5):
        a = i / 5 * math.tau + 0.31; c, q = math.cos(a), math.sin(a); rod((80 + 12 * c, 80 + 12 * q, -1), (80 + 66 * c, 80 + 66 * q, 0), 5.2, IRON, r2=4)
    for i in range(40): a = i / 40 * math.tau; rod((80 + 71 * math.cos(a), 80 + 71 * math.sin(a), -8), (80 + 71 * math.cos(a), 80 + 71 * math.sin(a), -6), 1.5, GOLD(), 12, 0.02)
    lathe(80, 80, 0, [(0, 14), (9, 14), (11, 12), (12, 8), (18, 7), (20, 5), (20, -2)], GOLD(), up=False); shot('vault-wheel', 0, 0, 160, 160, px=3.2, tilt=0)
    clear(); light('front', 3.0); slab(71, 26, 89, 92, -17, -10, mat('armsteel', '#93a2aa', 0.36, 0.7, 0.2, 0.08), 9, 0.14); lathe(80, 80, -17, [(0, 6), (5, 6), (7, 4.5), (8, 0)], GOLD(), up=False); shot('vault-arm', 60, 6, 100, 100, px=3.2, tilt=0)
    clear(); light(); lathe(28, 28, 0, [(7, -4), (7, 4), (11, 5), (18, 9), (21.5, 16), (21, 23), (15, 29), (7, 31.5), (0, 32)], mat('knobred', '#c8402a', 0.24, 0, 0.12, 0.03, coat=0.8), up=False); shot('vault-knob', 5, 5, 51, 51, px=3.4, tilt=0)
if want('tape'):
    clear(); light(key=3, sky=0.9)  # one window of the reader: a piece of tape behind it, in three states. It stretches sideways without harm.
    for n, c, g in (('tape', '#54392a', 0), ('fine', '#35b98a', 0.55), ('gap', '#d8452c', 0.4)):
        clear(); slab(0, 0, 30, 60, -4, 2, DARK(), 3, 0.1, holes=[loop(3, 5, 27, 55, 2.5)]); box(-4, 3, 34, 57, 1.5, 3, mat(f'film-{n}', c, 0.16, 0.1, 0.22, 0.02, 1, glow=g, coat=0.8, stretch=(0.1, 1, 2)), 0)
        if n == 'gap': rod((9, 20, 0.6), (21, 40, 0.6), 2.1, mat('hole', '#2a0804', 0.8)); rod((21, 20, 0.6), (9, 40, 0.6), 2.1, mat('hole', '#2a0804', 0.8))
        else: [box(-4, y, 34, y + 1, 1.2, 1.6, mat(f'line-{n}', '#2c1c13' if n == 'tape' else '#1d6e52', 0.3), 0) for y in (17, 30, 43)]
        shot(f'vault-{n}', 0, 0, 30, 60, px=2.6, tilt=0)
    clear(); light(); slab(2, 0, 14, 68, -9, -2, GOLD(), 3, 0.18); box(6.6, 8, 9.4, 60, -10.2, -8, mat('eye', '#ff5a36', 0.3, glow=2), 0.05); [screw(8, y, -9, 1.7, STEEL()) for y in (4, 64)]; shot('vault-head', 0, 0, 16, 68, px=3.4, tilt=0)
if want('tank'):
    clear(); light(); g = None  # sliced into nine: 26 above, 22 below, 20 at the sides
    lathe(80, 146, 0, [(77, 0), (79, 2), (79, 12), (76, 15), (72, 16)], STEEL(), 96); lathe(80, 24, 0, [(72, 0), (76, 1), (79, 4), (79, 13), (76, 16), (70, 16), (70, 13)], STEEL(), 96)
    for i in range(9): a = math.radians(-90 + (i - 4) * 19); [screw(80 + 79 * math.cos(a + math.pi / 2 + math.pi / 2) if False else 80 + 78 * math.sin((i - 4) * 0.33), y, -79 * math.cos((i - 4) * 0.33), 1.8, GOLD()) for y in (16, 139)]
    shot('vault-tankrims', 0, 0, 160, 150, px=2, tilt=0)
    for n, c in (('water', '#1f86b8'), ('right', '#2c9d78'), ('over', '#c24a30')):
        clear(); light(key=2.6, sky=0.45); lathe(80, 200, 0, [(73, 0), (73, 180), (0, 180)], mat(f'water-{n}', c, 0.08, 0, 0.1, 0.02, 0.5, glow=0.15, coat=0.25), 96); shot(f'vault-{n}', 7, 14, 153, 60, px=1.6, tilt=6)
if want('tap'):
    clear(); light(); lathe(24, 34, 0, [(4.2, 0), (4.6, 1), (4.6, 4), (3.6, 5), (3.6, 9)], GOLD()); tube([(24, 27, 0), (24, 20, 0), *[(p[0], p[1], 0) for p in arc(31, 20, 7, 180, 270, n=10)], (52, 13, 0)], 3.6, GOLD()); rod((40, 13, 0), (45, 13, 0), 5.2, GOLD(), bevel=0.05); rod((33, 13, 0), (33, 6, 0), 2.2, GOLD()); rod((25, 5.4, 0), (41, 5.4, 0), 2.1, RED(), bevel=0.15); ball(25, 5.4, 0, 2.8, RED()); ball(41, 5.4, 0, 2.8, RED()); rod((52, 13, 0), (56, 13, 0), 7, STEEL(), bevel=0.06); shot('vault-tap', 17, 1, 57, 36, px=4, tilt=4)
if want('case'):  # a tape cartridge. Sliced into nine: 16 above and below, 34 left, 14 right
    for n, c, lab in (('changes', '#30404a', '#eef3ee'), ('full', '#5c3d1c', '#ffe9b4')):
        clear(); light(); shell = mat(f'shell-{n}', c, 0.42, 0.05, 0.18, 0.12, 2, coat=0.25); slab(0, 0, 200, 80, -7, 6, shell, 6, 0.16); slab(33, 8, 192, 72, -7.7, -6.5, mat(f'label-{n}', lab, 0.8, 0, 0.1, 0.12, 2), 3, 0.03)
        for y in range(16, 66, 6): box(6, y, 12, y + 2.6, -8, -6.6, mat(f'rib-{n}', c, 0.35, 0.1, 0.1), 0.05)
        [screw(x, y, -7, 1.9, STEEL(), a) for x, y, a in ((7, 7, 20), (7, 73, 70))]; ring(22.5, 40, -7, 7.2, 1.0, STEEL()); rod((22.5, 40, -6.6), (22.5, 40, -5), 6.6, mat('pit', '#0a0f13', 0.7)); shot(f'vault-{n}-case', 0, 0, 200, 80, px=2, tilt=0)
if want('safe'):  # the inside with its frame: 24 at each edge. The door: 26 at each edge
    clear(); light(key=2.6); body = mat('safegreen', '#3d5b57', 0.45, 0.35, 0.28, 0.12, 1.5, coat=0.25); slab(0, 0, 200, 260, -10, 4, body, 9, 0.2, holes=[loop(14, 14, 186, 246, 5)]); box(10, 10, 190, 250, 52, 56, mat('felt', '#4a3226', 0.95, 0, 0.3, 0.4, 3), 0); box(8, 10, 14, 250, 0, 56, DARK(), 0); box(186, 10, 192, 250, 0, 56, DARK(), 0); box(10, 246, 190, 252, 0, 56, DARK(), 0); box(10, 8, 190, 14, 0, 56, DARK(), 0); spot(100, 40, 10, 160, (1, 0.72, 0.42), 1.5); [screw(x, y, -10, 2.4, GOLD()) for x in (7, 193) for y in (7, 90, 170, 253)]; shot('vault-inside', 0, 0, 200, 260, px=1.6, tilt=0); dim()
    clear(); light(); slab(0, 0, 200, 260, -8, 4, mat('safegreen', '#3d5b57'), 9, 0.2); slab(16, 16, 184, 244, -13, -7, mat('safegreen', '#3d5b57'), 7, 0.25); [screw(x, y, -8, 3, GOLD()) for x in (8.5, 191.5) for y in (9, 251)]; [rod((x, 0.5, -8), (x, 259.5, -8), 0.7, GOLD(), 12) for x in (14.5, 185.5)]; shot('vault-door', 0, 0, 200, 260, px=1.6, tilt=0)
if want('handle'):
    clear(); light(); lathe(50, 50, 0, [(36, 7), (42, 6), (45, 3), (46, 0)], STEEL(), up=False); lathe(50, 50, 0, [(0, 7), (36, 7), (37, 6)], DARK(), up=False); [screw(50 + 41 * math.cos(math.radians(a)), 50 + 41 * math.sin(math.radians(a)), -6.4, 2.2, GOLD(), a) for a in range(45, 400, 90)]; shot('vault-lock', 2, 2, 98, 98, px=2.6, tilt=0)
    clear(); light('front', 3.2); lathe(50, 50, 0, [(0, 12), (15, 12), (17, 10), (18, 6)], GOLD(), up=False); slab(46.6, 14, 53.4, 88, -30, -13, GOLD(), 3, 0.15); ring(50, 18, -21, 11, 3.6, GOLD()); shot('vault-key', 14, 2, 86, 98, px=2.6, tilt=0)
if want('wagon'):  # an open wagon on its rails. 34 left and right
    clear(); light(); box(4, 0, 196, 7, -14, 14, mat('teal', '#4d7f86', 0.45, 0.2, 0.35, 0.15), 0.08); box(4, 7, 196, 11, -12, 12, DARK(), 0.06); [rod((x, 1, -14.4), (x, 6, -14.4), 0.9, GOLD(), 12) for x in range(12, 196, 16)]
    for x in (24, 46, 154, 176): lathe(x, 17, -9, [(0, 3), (2.4, 3), (3, 1.6), (7, 1.4), (8.6, 2.2), (9, 0)], mat('wheelsteel', '#55626a', 0.4, 0.5, 0.2), up=False); rod((x, 17, -8), (x, 17, -1), 8, DARK())
    for x in (35, 165): box(x - 16, 11, x + 16, 15, -11, -9, SLATE(), 0.08)
    box(-10, 26, 210, 40, -30, 60, mat('ballast', '#6b655c', 0.95, 0, 0.5, 0.9, 3), 0); [box(3 + i * 25, 25, 15 + i * 25, 28, -20, 14, WOOD(), 0.06) for i in range(8)]; box(-10, 23.4, 210, 26, -13, -10, STEEL(), 0.03)
    for s in (0, 1): x = 198 if s else 2; rod((x - 4, 8, 0), (x + 4, 8, 0), 2.6, STEEL())
    shot('vault-wagon', 0, -4, 200, 30, px=2, tilt=10)
if want('quay'):  # the quay that the train stands on, repeated
    clear(); light(key=2.4, sky=0.5); r = random.Random(5); box(-20, 0, 260, 7, -8, 10, COPE(), 0.1)
    for j in range(8):
        for i in range(-1, 9): box(i * 30 + (j % 2) * 15 + 0.4, 7 + j * 13 + 0.4, i * 30 + (j % 2) * 15 + 29.6, 19.6 + j * 13, -5 + r.uniform(0, 0.9), 5, mat(f'st{r.randrange(3)}', ('#8c8474', '#7d7768', '#978f7e')[r.randrange(3)], 0.92, 0, 0.45, 0.55), 0.09)
    shot('vault-quay', 0, 0, 240, 104, px=1.6, tilt=0)
if want('calendar'):  # the wire that holds the sheets, 24 wide, repeated
    clear(); light(); box(-20, 0, 60, 16, -2, 4, RED(), 0.06)
    for x in (6, 18, 30): rod((x, 11, -2.4), (x, 11, 0), 2.4, DARK()); ring(x, 5.5, -1, 5.6, 0.95, STEEL()).rotation_euler = (math.radians(90), 0, math.radians(74))
    shot('vault-wire', 0, -3, 24, 17, px=3, tilt=6)
print('DONE')
