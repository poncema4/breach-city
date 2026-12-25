"""What the cards of the Gatekeeper's rules talk about: a raft, a basket, a chair on a rope, a hand cart, a parcel, a phone and three cases. blender -b --factory-startup -P art/tools/rule_things.py"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_tools import *

VIEW = dict(px=5, tilt=16)
TEAL, OCHRE = lambda: mat('teal', '#4d7f86', 0.45, 0.1, 0.3, 0.12), lambda: mat('ochre', '#c9953f', 0.5, 0, 0.3, 0.15)
CARD, TAPE = lambda: mat('card', '#a97c50', 0.85, 0, 0.3, 0.3, 2), lambda: mat('tape', '#d9c49a', 0.4, 0, 0.15, 0.05)


def crate(x, y, w, h, d=0, m=None):
    m = m or WOOD(); n = 4
    for i in range(n): box(x - w / 2, y - h + i * h / n + 0.2, x + w / 2, y - h + (i + 1) * h / n - 0.2, d - w / 2, d + w / 2, m, 0.05)
    for s in (-1, 1): box(x + s * w / 2 - 1.6 * (s > 0) - 0.2, y - h - 0.3, x + s * w / 2 + 1.6 * (s < 0) + 0.2, y + 0.3, d - w / 2 - 0.9, d - w / 2, m, 0.05)


# raft: logs under water planks, a crate, a barrel, a flag, floating
clear()
for i in range(7): rod((-24, 0.5, -11 + i * 3.7), (24, 0.5, -11 + i * 3.7), 2.1, WOOD(), 20, 0.04)
for x in (-17, 0, 17): box(x - 1.6, -2.8, x + 1.6, -1.2, -13, 13, mat('plank', '#8d6843', 0.7, 0, 0.45, 0.35, 1.5), 0.05); [tube([(x - 2.2, 0, d), (x, -3.4, d), (x + 2.2, 0, d)], 0.5, mat('rope', '#a48a5c', 0.9, 0, 0.4, 0.5, 6)) for d in (-9, 0, 9)]
crate(-9, -2.8, 13, 12, 2); rod((9, -2.8, 2), (9, -14, 2), 5.2, RED(), 32, 0.1); [ring(9, y, 2, 5.3, 0.45, STEEL(), False) for y in (-5, -8.5, -12)]
rod((21, 0, 0), (21, -30, 0), 0.7, WOOD(), 14); plate([(21, -30), (34, -27), (21, -23)], -0.3, 0.3, OCHRE(), 0.02)
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, Zz(1.4))); bpy.context.object.is_holdout = True
shot('rule-raft', -30, -34, 38, 6, **VIEW)
# basket under a rope pulley
clear()
for i in range(9): ring(0, -2 - i * 1.7, 0, 13 + i * 0.75, 1.05, mat(f'wicker{i % 2}', ('#a9783f', '#8d6234')[i % 2], 0.8, 0, 0.45, 0.6, 5), False)
for i in range(18): a = i * math.tau / 18; rod((13 * math.cos(a), 0, 13 * math.sin(a)), (19 * math.cos(a), -17, 19 * math.sin(a)), 0.55, WOOD(), 10)
rod((0, 0, 0), (0, -1.5, 0), 13, WOOD(), 40); crate(-3, -9, 11, 11, 0); box(3, -23, 13, -10, -6, 5, CARD(), 0.12)
for s in (-1, 1): tube([(s * 18.5, -17, 0), (s * 12, -30, 0), (0, -38, 0)], 0.7, mat('rope', '#a48a5c', 0.9, 0, 0.4, 0.5, 6), False)
ring(0, -41, 0, 3.4, 1.2, STEEL()); rod((-34, -44.5, 0), (34, -44.5, 0), 0.9, DARK(), 16); shot('rule-basket', -34, -48, 34, 5, **VIEW)
# a chair on the rope
clear()
for i in range(5): box(-15, -8 + i * 0.01, 15, -6.6, -9 + i * 3.6, -6 + i * 3.6, WOOD(), 0.08)
for i in range(4): box(-15, -24 + i * 4, 15, -21 + i * 4, 9, 10.4, WOOD(), 0.08)
for s in (-1, 1): tube([(s * 16, -7, -9), (s * 16, -7, 9), (s * 16, -26, 10), (s * 10, -36, 4), (0, -39, 0)], 0.95, TEAL(), False); tube([(s * 16, -14, -8), (s * 16, -14, 9)], 0.9, TEAL(), False)
ring(0, -42, 0, 3.2, 1.2, STEEL()); rod((-34, -45.4, 0), (34, -45.4, 0), 0.9, DARK(), 16); shot('rule-bench', -34, -49, 34, 5, **VIEW)
# hand cart with crates
clear()
box(-22, -9, 20, -7, -11, 11, WOOD(), 0.1); box(-22, -7, 20, -5.6, -10, 10, SLATE(), 0.05)
for x in (-14, 12): [(ring(x, -4, d, 3.4, 1.25, RUBBER()), rod((x, -4, d - 1), (x, -4, d + 1), 2.6, STEEL(), 24)) for d in (-10, 10)]
tube([(20, -8, -8), (27, -26, -8), (27, -26, 8), (20, -8, 8)], 0.9, RED(), False); crate(-11, -9, 14, 13, 0); crate(6, -9, 14, 11, 0, mat('crate2', '#93703f', 0.65, 0, 0.45, 0.35, 1.4)); box(-15, -30, -5, -22, -5, 5, CARD(), 0.12); shot('rule-cart', -32, -36, 34, 5, **VIEW)
# parcel with tape and a label
clear()
box(-20, -26, 20, 0, -14, 14, CARD(), 0.18); box(-3, -26.3, 3, 0.1, -14.3, 14.3, TAPE(), 0.02); box(6, -16, 17, -7, -14.5, -13.9, CREAM(), 0.03); [box(7.5, y, 15.5 - i * 2, y + 1, -14.8, -14.4, DARK(), 0) for i, y in enumerate((-14.5, -12, -9.5))]; box(-17, -9, -9, -3, -14.4, -13.9, RED(), 0.03); shot('rule-parcel', -32, -36, 32, 5, **VIEW)
# a phone with a key on its screen
clear()
box(-11, -40, 11, 0, -2.2, 2.2, DARK(), 0.28); box(-9.6, -36.5, 9.6, -4, -2.6, -2, mat('screen', '#123c48', 0.12, glow=0.35), 0.05); box(-3, -38.9, 3, -38, -2.6, -2, STEEL(), 0.02); ring(0, -2, -2.4, 1.1, 0.25, STEEL())
ring(-3, -25, -3.1, 3.6, 1.1, BRASS()); rod((-3, -21.4, -3.1), (-3, -10, -3.1), 1.1, BRASS(), 16); [box(-3, y, 2.4, y + 1.8, -4, -2.4, BRASS(), 0.03) for y in (-14.5, -11.5)]; shot('rule-phone', -30, -44, 30, 5, **VIEW)
print('DONE')
