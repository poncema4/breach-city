"""Surfaces that several of the attacker's tools lie on: frames, painted steel, cork, a table top, paper, felt. blender -b --factory-startup -P art/tools/red_shared.py -- [part ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from red_kit import *

if want('iron'):
    fresh(); m = mat('iron', '#5d7480', 0.34, 0.8, 0.22, 0.04, 0.5); frame(120, 120, 12, m, m, 5, 0.14); [screw(x, y, -5, 2.6, turn=t) for x, y, t in ((6, 6, 20), (114, 6, 75), (6, 114, 130), (114, 114, 50))]; shot('red-iron', 0, 0, 120, 120, px=3, tilt=0)
if want('oak'):
    fresh(); frame(120, 120, 12, oak(), oak('oak2', across=True), 5, 0.16); shot('red-oak', 0, 0, 120, 120, px=3, tilt=0)
if want('brass'):
    fresh(); frame(120, 120, 7, BRASS(), BRASS(), 4, 0.2); [screw(x, y, -4, 1.7, STEEL(), t) for x, y, t in ((3.5, 3.5, 20), (116.5, 3.5, 75), (3.5, 116.5, 130), (116.5, 116.5, 50))]; shot('red-brass', 0, 0, 120, 120, px=3, tilt=0)
if want('steel'):
    fresh(); m = mat('painted', '#35505f', 0.42, 0.55, 0.3, 0.05, 0.35); box(-20, -20, 320, 200, 0, 5, m, 0); shot('red-steel', 0, 0, 300, 170, px=2, tilt=0); level('red-steel', '#2a3b46', 0.8)
if want('cork'):
    fresh(); m = mat('cork', '#9a6f42', 0.95, 0, 0.55, 0.7, 2.6); box(-20, -20, 320, 200, 0, 5, m, 0); r = random.Random(3); dk, lt = mat('corkdark', '#4a2f18', 0.95), mat('corklight', '#c0935e', 0.95)
    for i in range(260): x, y, s = r.uniform(-5, 305), r.uniform(-5, 175), r.uniform(0.35, 1.5); a = r.uniform(0, 3); ball(x, y, 0.05, s, dk if r.random() < 0.6 else lt, (1, 0.12, r.uniform(0.35, 0.9))).rotation_euler = (0, a, 0)
    shot('red-cork', 0, 0, 300, 170, px=2.2, tilt=0); level('red-cork', '#7c5a35', 1.0)
if want('table'):
    fresh(); mood(0.7, 2.6); r = random.Random(8)
    for i in range(6): box(-20, i * 30 - 4.7, 320, i * 30 + 24.7, r.uniform(0, 0.4), 6, mat(f'plank{i}', ('#6d4a2a', '#7a5431', '#64431f', '#735030', '#6a4826', '#7d5834')[i], 0.45, 0, 0.6, 0.4, 1.5 + i * 0.07, coat=0.3, stretch=(0.14, 3, 3)), 0.06)
    box(-20, -20, 320, 200, 5, 8, RUBBER(), 0); shot('red-table', 0, 0, 300, 170, px=2.2, tilt=0); level('red-table', '#5f4427', 0.9)
if want('paper'):
    fresh(); m = mat('sheet', '#f1e6cf', 0.9, 0, 0.05, 0.35, 2.2); box(-20, -20, 320, 200, 0, 2, m, 0); r = random.Random(5); f = mat('fibre', '#b99f74', 0.9)
    for i in range(130): x, y, a, l = r.uniform(0, 300), r.uniform(0, 170), r.uniform(0, 6.28), r.uniform(1, 3.4); tube([(x, y, 0), (x + math.cos(a) * l, y + math.sin(a) * l, 0)], 0.07, f, False)
    shot('red-paper', 0, 0, 300, 170, px=2, tilt=0); level('red-paper', '#f1e6cf', 0.7)
if want('felt'):
    fresh(); m = mat('felt', '#24414f', 1.0, 0, 0.3, 0.9, 4); box(-20, -20, 180, 180, 0, 2, m, 0); shot('red-felt', 0, 0, 120, 120, px=2, tilt=0); level('red-felt', '#20384a', 0.8)
if want('lamps'):
    for k, on, c in (('off', False, '#74e2bd'), ('green', True, '#52e0ae')): fresh(); lamp(0, 0, 0, 9, on, c, '#2c4048'); shot('red-lamp-' + k, -10.5, -10.5, 10.5, 10.5, px=3.5, tilt=4)
print('DONE')
