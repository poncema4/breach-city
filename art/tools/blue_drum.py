"""The drum of the rhythm reader: a brass-rimmed wheel with a milled steel face and one groove from the middle to the top."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_tools import *

clear()
rod((0, 0, 4), (0, 0, -2), 90, SLATE(), 128, 0.1)
for r in (84, 66, 48, 30): ring(0, 0, -2, r, 0.9, DARK())
ring(0, 0, -3, 92, 4.6, BRASS())
for i in range(48): a = math.radians(i * 7.5 + 3.75); rod((92 * math.sin(a), -92 * math.cos(a), -8), (92 * math.sin(a), -92 * math.cos(a), -6.8), 1.3, DARK(), 12)
box(-9, -97, 9, -22, -3.4, -1.6, BRASS(), 0.12); box(-6.4, -95, 6.4, -24, -3.9, -3, mat('groove', '#0b1318', 0.6), 0.05)
plate([(-8, -99), (8, -99), (0, -88)], -9, -4, RED(), 0.04)
rod((0, 0, -10), (0, 0, 0), 15, STEEL(), 64, 0.12); rod((0, 0, -12), (0, 0, -9), 8, BRASS(), 6, 0.08)
shot('reader-drum', -100, -100, 100, 100, px=3, tilt=0)
