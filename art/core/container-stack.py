"""A small stack of shipping containers in three colors."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib_core import *

m = Model('container-stack')
cols = ('Wall_Rust', 'Wall_Teal', 'Wall_Ochre')
for i, hs in enumerate((3, 2)):
    for k in range(hs): m.container(-.66 + i * 1.32, .06 * ((i + k) % 2), k * 1.27, cols[(i * 2 + k) % 3], 'y', 3.0, 1.22, 1.25)
m.export()
