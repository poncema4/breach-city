"""Counterbalance forklift with a crate on its forks. Faces the front."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('forklift')
O, D, ST, SL, P = 'Wall_Ochre', 'Wall_Dark', 'Wall_Steel', 'Wall_Slate', 'Wall_Trim'
# body: rounded counterweight, bonnet and floor
prof = [(-.34, .16), (.3, .12), (.56, .2), (.62, .34), (.6, .56), (.34, .62), (.1, .6), (.06, .36), (-.34, .34)]
f = Frame((.3, 0, 0), (0, 1, 0)); m.slab(f, prof[:7], -.6, 0, O); m.slab(f, [(-.34, .16), (.12, .14), (.12, .36), (-.34, .34)], -.58, -.02, D)
m.box(-.22, .22, .02, .42, .6, .68, D); m.box(-.2, .2, .34, .44, .66, .98, D, '')  # seat
m.tube([(0, -.28, .34), (0, -.18, .66)], .025, D, 5, False); m.tube([(.11 * math.cos(a), -.17 + .035 * math.sin(a), .68 + .1 * math.sin(a)) for a in (i * math.pi / 4 for i in range(8))], .016, D, 4, False, closed=True)
for s in (-1, 1):  # guard frame, wheels
    m.tube([(s * .27, .5, .58), (s * .25, .36, 1.2), (s * .25, -.24, 1.22), (s * .27, -.36, .34)], .026, D, 5, False)
    for y, r in ((-.26, .17), (.4, .145)): m.lathe((s * .2, y, r), [(0, 0), (r, 0), (r, .13), (r * .55, .13), (r * .5, .1), (0, .1)], 12, D, (s, 0, 0)); m.lathe((s * .3, y, r), [(r * .5, 0), (r * .4, .035), (0, .035)], 8, P, (s, 0, 0))
    m.box(s * .17 - .03, s * .17 + .03, -.5, -.42, .06, 1.3, SL); m.box(s * .17 - .045, s * .17 + .045, -1.05, -.52, .3, .335, ST, ''); m.box(s * .17 - .045, s * .17 + .045, -.545, -.518, .3, .72, ST, '')
    m.lathe((s * .25, -.27, 1.08), [(.05, 0), (.05, .03), (0, .035)], 7, 'Light', (0, -1, 0), smooth=False)
for y in (-.1, .12): m.box(-.24, .24, y - .03, y + .03, 1.2, 1.235, D, '')
for z in (.34, .68, 1.26): m.box(-.2, .2, -.49, -.44, z, z + .06, SL, '')
m.box(-.22, .22, -.535, -.505, .42, .5, SL, ''); m.tube([(0, -.46, .3), (0, -.46, 1.24)], .03, ST, 6)
m.lathe((0, .12, 1.235), [(.045, 0), (.045, .07), (0, .1)], 7, 'Light', smooth=False)
# pallet and crate
for x in (-.27, 0, .27): m.box(x - .045, x + .045, -1.08, -.58, .336, .4, P, '')
m.box(-.34, .34, -1.1, -.57, .4, .43, P, ''); m.box(-.3, .3, -1.07, -.6, .43, .86, 'Wall_Teal')
q = Frame((-.3, -1.07, 0), (1, 0, 0))
for u in (.03, .27, .51): m.fbox(q, u, u + .06, .45, .84, 0, .02, P, 'tb')
m.export()
