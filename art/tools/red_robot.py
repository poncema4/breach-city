"""The assistant's robot with its four faces, the dial, the microphone, reading glasses and two photos. blender -b --factory-startup -P art/tools/red_robot.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *
import numpy as np


def robot(eyes, mouth, color='#b9f0dd', dy=0, tilt=(0, 0)):
    """A round enamel head with a dark glass face. Two lamps for eyes and a line of light for the mouth do the talking."""
    fresh(); mood(1.0, 3.4); cream, teal = mat('enamel', '#e6dcc4', 0.3, 0.05, 0.14, 0.06, coat=0.6), mat('teal', '#2f6d6a', 0.32, 0.2, 0.25, 0.08, coat=0.5); light = mat('eyelight', color, 0.3, glow=1.5, bump=0, wear=0)
    ball(0, 4, 0, 27, cream, (1, 0.9, 0.86)); box(-24, 6, 24, 20, -17, 17, cream, 1.0); glass = ball(0, 3, -8, 22, mat('facegl', '#0a2027', 0.12, 0, 0.1, 0, coat=1), (1.0, 0.86, 0.74)); r = ring(0, 3, -13.4, 20.6, 1.5, BRASS()); r.scale = (1, 0.76, 1)
    for s in (-1, 1): rod((s * 24, 4, 0), (s * 31, 4, 0), 7.4, teal, 48, 0.12); rod((s * 30, 4, 0), (s * 33, 4, 0), 4.4, BRASS(), 32, 0.08)
    rod((0, -18, 0), (0, -29, 0), 1.3, BRASS()); ball(0, -31, 0, 3.8, LAMP()); rod((0, -17, 0), (0, -20.5, 0), 4.6, teal, 32, 0.1); rod((0, 22, 0), (0, 33, 0), 8, DARK(), 40); [ring(0, y, 0, 8, 1.1, STEEL(), False) for y in (26, 29.5)]
    b = ball(0, 56, 0, 27, teal, (1.12, 0.8, 0.9)); plate(disc(0, 47, 5.4, 32), -23.2, -20, BRASS(), 0.08); ring(0, 47, -23, 4.2, 0.6, mat('brassdark', '#7a5a26', 0.45, 0.9))
    F = -28.6
    for i, (w, h) in enumerate(eyes): s = -1 if i == 0 else 1; o = plate(rounded(-w, -h, w, h, min(w, h) * 0.96), -0.4, 0.4, light, 0.08); o.location = (s * 0.86, F / 10 + 0.12, -0.12 - dy / 10); o.rotation_euler = (math.radians(90), math.radians(tilt[i]), 0)
    tube([(x, y + 11 + dy * 0.5, F + 2.4 + abs(x) * 0.12) for x, y in mouth], 1.05, light)


smile = [(x, 2.6 - (x / 6.5) ** 2 * 3.2) for x in np.linspace(-6.5, 6.5, 13)]; flat = [(x, 0.6 + 0.10 * x) for x in np.linspace(-5, 5, 5)]; frown = [(x, 0.4 + (x / 6) ** 2 * 2.6) for x in np.linspace(-6, 6, 13)]
if want('robot'):
    out = []
    for k, a in enumerate((dict(eyes=[(3.5, 4.9)] * 2, mouth=smile), dict(eyes=[(3.5, 4.4), (3.5, 2.7)], mouth=flat, tilt=(0, 6)), dict(eyes=[(4.0, 1.9)] * 2, mouth=frown, color='#ff9a62', tilt=(-12, 12)), dict(eyes=[(3.6, 3.4)] * 2, mouth=smile, dy=2.4))):
        robot(**a); shot(f'zz-robot-{k}', -41, -37, 41, 45, px=150 / 82, tilt=5); im = bpy.data.images.load(os.path.join(OUT, f'zz-robot-{k}.png'), check_existing=False); w, h = im.size; q = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(q); out.append(q.reshape(h, w, 4)[::-1])
    save('face-robot', np.concatenate(out, 1))
if want('dial'):
    fresh(); half = lambda r, y=38: [(40 + r * math.cos(math.radians(a)), y + r * math.sin(math.radians(a))) for a in range(180, 361, 4)]
    plate([(4.6, 43.2)] + half(35.4) + [(75.4, 43.2)], -2, 3, BRASS(), 0.16, [[(9, 40)] + half(31) + [(71, 40)]]); plate([(8, 41)] + half(32) + [(72, 41)], 0, 2, mat('dialface', '#14262e', 0.5, 0, 0.12, 0.05), 0.02)
    for a in range(-160, -19, 14): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); tube([(40 + c * 26.4, 38 + s * 26.4, -0.4), (40 + c * 29.4, 38 + s * 29.4, -0.4)], 0.42, mat('tick', '#e8dcc0', 0.6))
    [screw(x, 41.4, -2.2, 1.2) for x in (7, 73)]; shot('headset-dial', 2, 0, 78, 44, px=4, tilt=0)
    fresh(); rod((0, 0, -5), (0, 0, 2), 14, BRASS(), 64, 0.25); rod((0, 0, -6.4), (0, 0, -4), 10.6, DARK(), 48, 0.1)
    for i in range(-3, 4):
        for j in range(-3, 4):
            if i * i + j * j < 10: ball(i * 2.7, j * 2.7, -6.2, 0.95, STEEL(), (1, 0.5, 1))
    ring(0, 0, -6, 11, 0.8, STEEL()); shot('headset-mic', -16, -16, 16, 16, px=4.4, tilt=0)
if want('glasses'):
    fresh(); catcher(6); [ring(s * 11, 0, 0, 8.4, 1.25, BRASS()) for s in (-1, 1)]; tube([(-3, -2, 0), (0, -4.2, -0.6), (3, -2, 0)], 1.0, BRASS()); [tube([(s * 19.2, -2, 0), (s * 22, -3, 1), (s * 21, -2, 9)], 0.9, BRASS()) for s in (-1, 1)]
    g = bpy.data.materials.new('lens'); g.use_nodes = True; p = g.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (0.75, 0.88, 0.92, 1); p.inputs['Alpha'].default_value = 0.28; p.inputs['Roughness'].default_value = 0.05; p.inputs['Coat Weight'].default_value = 1; [ball(s * 11, 0, 0, 8.2, g, (1, 0.25, 1)) for s in (-1, 1)]; shot('hiding-glasses', -25, -14, 25, 15, px=4, tilt=0)
if want('photos'):
    from importlib import import_module
    def quay(): box(-300, 0, 300, 40, -200, 30, mat('quayfloor', '#6b655a', 0.9, 0, 0.45, 0.5), 0.05)
    fresh(); quay(); w = mat('crate', '#9a7040', 0.6, 0, 0.5, 0.4, 1.6, stretch=(0.25, 2.5, 2.5)); wd = mat('cratedark', '#6f4c28', 0.6, 0, 0.5, 0.4, 1.6, stretch=(2.5, 2.5, 0.25))
    for k in range(5): box(-34, -48 + k * 9.6, 34, -39 + k * 9.6, -22, 22, w, 0.08)
    for x in (-34, 28): box(x, -48, x + 6, 0, -24, 24, wd, 0.1)
    box(-34, -48, 34, -42, -24.4, 24, w, 0.1); box(-34, -6, 34, 0, -24.4, 24, w, 0.1); box(-34, -49.6, 34, -47.6, -22, 22, w, 0.08); tube([(-28, -8, -23.4), (28, -40, -23.4)], 2.4, wd, False); plate(disc(0, -24, 7), -25, -23, CREAM(), 0.03); model('container-stack', 78, 0, 130, 1.2, 70); model('container-stack', -90, 0, 160, 1.2, 110); evening = box(-400, -260, 400, 60, 400, 410, mat('skyback', '#c4835a', 1, glow=0.35), 0); shot('hiding-crate', -52, -62, 52, 14, px=3, sky=True, tilt=10)
if want('ships'):
    fresh(); mood(0.35, 1.6); from red_sea import water, sky; sky(); water(6); model('container-ship', 8, 6, 60, 0.115, 84); model('ferry', -42, 6, 100, 0.17, 80); model('tug', 40, 6, -40, 0.3, 100); model('buoy', -22, 6, -60, 0.8, 20); shot('hiding-ships', -62, -28, 62, 16, px=3, sky=True, tilt=8)
print('DONE')
