"""Surfaces and small parts that several defender tools use. blender -b --factory-startup -P art/tools/blue_desk.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blue_kit import *

if want('steel'):  # sliced into nine: 22 at each edge
    clear(); light(); slab(0, 0, 160, 160, -6, 4, NAVY(), 9, 0.12); [screw(x, y, -6, 3.1, STEEL(), a) for x, y, a in ((10, 10, 30), (150, 10, 80), (10, 150, 120), (150, 150, 10))]; shot('desk-steel', 0, 0, 160, 160, px=2, tilt=0)
if want('brass'):  # 12 at each edge
    clear(); light(); slab(0, 0, 140, 70, -4, 3, mat('softbrass', '#efc978', 0.4, 0.45, 0.12, 0.12, 2, stretch=(0.02, 1, 5)), 4, 0.14); spot(40, -30, -70, 420, (1, 0.9, 0.7), 5); [screw(x, y, -4, 1.7, BRASS(), a) for x, y, a in ((5.5, 5.5, 30), (134.5, 5.5, 80), (5.5, 64.5, 120), (134.5, 64.5, 10))]; shot('desk-brass', 0, 0, 140, 70, px=2, tilt=0); dim()
if want('wood'):
    clear(); light(); r = random.Random(4)
    for i in range(6):
        x = -r.uniform(0, 160)
        while x < 520: w = r.uniform(170, 280); box(x + 0.4, i * 56 + 0.4, x + w - 0.4, i * 56 + 55.6, -2 + r.uniform(0, 0.5), 4, mat(f'plank{r.randrange(4)}', ('#5f3d22', '#6b4527', '#553620', '#73492a')[r.randrange(4)], 0.5, 0, 0.5, 0.25, 1.2, coat=0.2, stretch=(0.18, 3, 3)), 0.07); x += w
    shot('desk-wood', 0, 0, 480, 336, px=1.5, tilt=0)
if want('cork'):
    clear(); light(); box(-10, -10, 410, 280, 0, 5, speckle('cork', '#a8845a', ('#7a5638', '#b08a60', '#bd9a70', '#8f6c49'), 2.6), 0); shot('desk-cork', 0, 0, 400, 270, px=1.5, tilt=0)
if want('paper'):  # laid over any paper color with "multiply", so it is nearly white
    clear(); light(key=1.9, sky=0.8); sc.render.image_settings.color_mode = 'BW'; sc.view_settings.exposure = 0.49; box(-10, -10, 330, 230, 0, 5, mat('white', '#ffffff', 0.98, 0, 0.07, 0.5, 3.5), 0); sc.view_settings.look = 'None'; sc.view_settings.view_transform = 'Standard'; shot('desk-paper', 0, 0, 320, 220, px=1.5, tilt=0); sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.exposure = 0; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
if want('led'):
    for n, c, g in (('green', '#3fdc98', 0.8), ('amber', '#ffa126', 1.1), ('red', '#ff3a1c', 0.9), ('off', '#31424c', 0)):
        clear(); light(); ring(12, 12, -1, 8.6, 2, STEEL()); rod((12, 12, 0), (12, 12, 3), 9, DARK()); ball(12, 12, 0, 7.6, mat(f'led{n}', c, 0.18, 0, 0.05, 0, glow=g, coat=1), (1, 0.55, 1)); shot(f'desk-led-{n}', 0, 0, 24, 24, px=3, tilt=0)
if want('frame'):  # 14 at each edge, open in the middle
    clear(); light(); slab(0, 0, 160, 120, -6, 0, GOLD(), 7, 0.22, holes=[loop(9, 9, 151, 111, 4)]); slab(3, 3, 157, 117, 0, 3, mat('oldbrass', '#6d4c1e', 0.45, 0.8, 0.3), 6, 0.05, holes=[loop(11, 11, 149, 109, 3)]); [screw(x, y, -6, 2.1, BRASS(), a) for x, y, a in ((5.6, 5.6, 30), (154.4, 5.6, 80), (5.6, 114.4, 120), (154.4, 114.4, 10))]; shot('desk-frame', 0, 0, 160, 120, px=2, tilt=0)
if want('knob'):
    clear(); light(); slab(1, 1, 43, 31, -9, 0, GOLD(), 5, 0.22); [box(x - 0.9, 5, x + 0.9, 27, -9.6, -8.6, mat('groove', '#4a3210', 0.6, 0.6, 0.2), 0.03) for x in (13, 17.5, 22, 26.5, 31)]; shot('desk-knob', 0, 0, 44, 32, px=3, tilt=0)
if want('dial'):
    clear(); light('front'); lathe(60, 60, 0, [(0, 16), (34, 16), (37, 15), (39, 12), (40, 2), (47, 0)], mat('bakelite', '#23292d', 0.32, 0, 0.12, 0.05, coat=0.6), up=False)
    for i in range(24): a = i / 24 * math.tau; rod((60 + 39.6 * math.cos(a), 60 + 39.6 * math.sin(a), -2), (60 + 38.6 * math.cos(a), 60 + 38.6 * math.sin(a), -13), 2.1, mat('bakelite', '#23292d'), 12, 0.03)
    lathe(60, 60, 0, [(0, 17.5), (24, 17.5), (25.5, 16.8), (26, 15)], mat('capsteel', '#8b979e', 0.45, 0.6, 0.12, 0.05), up=False); box(57.4, 21, 62.6, 50, -18.6, -14, RED(), 0.12); shot('desk-dial', 10, 10, 110, 110, px=2.6, tilt=0)
    clear(); light(); lathe(60, 60, 0, [(47, 3), (50, 4), (57, 4), (59.5, 2), (59.5, -4)], STEEL(), up=False); rod((60, 60, 0), (60, 60, 4), 50, DARK())
    [rod((60 + 53.5 * math.cos(math.radians(a)), 60 + 53.5 * math.sin(math.radians(a)), -4.3), (60 + 53.5 * math.cos(math.radians(a)), 60 + 53.5 * math.sin(math.radians(a)), -3), 1.3, DARK(), 16) for a in range(0, 360, 15)]; shot('desk-dialring', 0, 0, 120, 120, px=2.4, tilt=0)
if want('flag'):
    for n, c in (('red', '#d33f26'), ('green', '#2f9a76'), ('amber', '#efa83c')):
        clear(); light(); rod((3.4, 1.5, 0), (3.4, 33, 0), 1.0, STEEL(), 16); ball(3.4, 1.9, 0, 1.7, BRASS()); cloth(4.2, 3.6, 19, 14, 0, mat(f'flag{n}', c, 0.8, 0, 0.16, 0.12, 2)); shot(f'desk-flag-{n}', 0, 0, 24, 34, px=4, tilt=4)
if want('pin'):
    clear(); light(); lathe(12, 13, 0, [(0, 9), (4.8, 9), (5.8, 8), (5.6, 6.8), (3.2, 5.4), (2.9, 2), (5.2, 0.6), (6.6, 0)], RED(), up=False); shot('desk-pin', 3, 3, 21, 21, px=4, tilt=14)
print('DONE')
