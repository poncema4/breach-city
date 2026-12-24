"""blender -b --factory-startup -P art/people/build.py -- [name ...]   People into art/people/export. Then: node tools/pack-people.mjs"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figure import *
from cast import CAST
os.makedirs(OUT, exist_ok=True)
names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(CAST)
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True); arm, ob = CAST[n]().build(); export([arm, ob], os.path.join(OUT, n + '.glb'))
