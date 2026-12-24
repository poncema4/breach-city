"""The movements themselves. Values are degrees and meters; p leans forward, y turns to the left, l leans to the right."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clips import *

# ---- poses to start from
STAND = {'hips.r': .022, 'hips.z': -.012, 'hips.l': -2.6, 'hips.p': -1, 'spine.p': 1.5, 'spine.l': 2.2, 'chest.p': -2, 'chest.l': 1.8, 'neck.p': 9, 'head.p': -8, 'head.l': -1.6,
         'footL.x': .012, 'footL.f': .0, 'footL.y': 11, 'footR.x': .022, 'footR.f': -.035, 'footR.y': 17, 'kneeR.out': .12, 'curl': 20, 'thumb': 6, 'handL.x': .232, 'handL.y': -.030, 'handL.z': .866, 'handR.x': .236, 'handR.y': -.052, 'handR.z': .872, 'handR.fy': -.22, 'lid': 0}
SIT = {'hips.z': -.325, 'hips.f': -.045, 'hips.p': -4, 'spine.p': 5, 'chest.p': 5, 'neck.p': 9, 'head.p': -4, 'footL.f': -.36, 'footR.f': -.34, 'footL.x': .022, 'footR.x': .030, 'footL.y': 8, 'footR.y': 12, 'curl': 16, 'thumb': 6, 'handL.space': 'world', 'handR.space': 'world', 'knee.out': .05}
TYPE = {**SIT, 'handL.x': .092, 'handR.x': .092, 'handL.y': -.318, 'handR.y': -.318, 'handL.z': .812, 'handR.z': .812, **{f'hand{s}.{k}': v for s in 'LR' for k, v in {'fx': -.16, 'fy': -1, 'fz': -.13, 'nx': -.10, 'ny': -.12, 'nz': -1, 'ex': .75, 'ey': .5, 'ez': -.6}.items()}, 'curl': 20, 'tips': 8, 'thumb': 8, 'look.p': -9}


def blinks(c, *at):
    """Lids fall fast and rise slower. Two people never share these moments because their clips start apart."""
    for f in at: c.key('lid', [(0, 0), (f, 0), (f + 2, 56), (f + 3, 56), (f + 6.5, 0)] if c.loop else [(0, 0), (f, 0), (f + 2, 56), (f + 3, 56), (f + 6.5, 0), (c.N, 0)])
def glance(c, keys, eyes=.55, head=1.0, lead=3):
    """Look somewhere: the eyes go first, the head follows, the chest a little after."""
    c.key('look.y', [(f, y * eyes) for f, y in keys]); hd = [(f, y * head * .62) for f, y in keys]; c.key('head.y', hd, lead); c.key('neck.y', [(f, y * head * .30) for f, y in keys], lead + 2); c.key('chest.y', [(f, y * head * .12) for f, y in keys], lead + 5)
def hold(f0, f1, v, rise=7, fall=9): return [(f0, 0), (f0 + rise, v), (f1, v * .96), (f1 + fall, 0)]
def breathe(c, times, amp=1.0):
    c.wave('chest.p', -.9 * amp, times); c.wave('spine.p', .45 * amp, times, 0, 1); c.wave('clav.up', 1.1 * amp, times, 0, 1.5); c.wave('neck.p', .5 * amp, times, 0, 3); c.wave('handL.z', .0022 * amp, times, 0, 3); c.wave('handR.z', .0022 * amp, times, 0, 3.6)


def idle():
    c = Clip('idle', 216, STAND, step=2); N = c.N; breathe(c, 3)
    # Weight goes over to the other leg half way, with hips first and shoulders countering.
    s = [(0, 0), (92, 0), (112, 1), (196, 1)]; k = lambda ch, v, lag=0: c.key(ch, [(f, u * v) for f, u in s], lag)
    k('hips.r', -.046); k('hips.l', 5.2, 1); k('spine.l', -4.4, 3); k('chest.l', -3.4, 4); k('head.l', 3.0, 7); k('hips.y', 5, 1); k('chest.y', -5, 5); k('kneeL.out', .10, 1); c.key('hips.z', [(0, 0), (92, 0), (101, .004), (112, -.001), (196, -.001), (206, .004)])
    k('handL.x', .012, 7); k('handR.x', -.010, 8); k('handL.y', -.022, 8); k('handR.y', .022, 9); k('handL.fy', -.12, 10); k('handR.fy', .10, 11); c.key('curlR', [(0, 0), (118, 0), (128, 12), (160, 10), (176, 0)], 0); c.wave('curlL', 4, 2)
    glance(c, [(0, 0), (20, 0), (26, 24), (62, 22), (69, 0), (120, 0), (126, -30), (158, -27), (166, 0)]); c.key('head.p', [(0, 0), (30, 0), (38, 3), (62, 3), (72, 0), (128, 0), (138, -3), (158, -2), (170, 0)]); blinks(c, 23, 84, 122, 163); c.key('brow', [(0, 0), (124, 0), (130, 2.6), (156, 2), (166, 0)]); return c


def typing():
    c = Clip('type', 168, {**TYPE, 'look.p': -10}, step=2); breathe(c, 2, .7); R = __import__('random').Random(5)
    # Bursts of keys, a pause to read, and one hand away to the mouse.
    def taps(s, spans, gap):
        ks, cu = [(0, 0)], [(0, 0)]
        for a, b in spans:
            f = a
            while f < b: d = R.uniform(.55, 1); ks += [(f, .004), (f + gap * .45, -.007 * d)]; cu += [(f, -3), (f + gap * .45, 9 * d)]; f += gap
            ks.append((f + 2, 0)); cu.append((f + 2, 0))
        c.key(f'hand{s}.z', ks); c.key('curl' + s, cu)
    taps('L', [(4, 48), (66, 82), (124, 158)], 4.4); taps('R', [(6, 44), (126, 156)], 5.0); c.key('handL.x', [(0, 0), (16, .012), (30, -.008), (48, 0), (124, 0), (140, .012), (156, 0)]); c.key('handR.x', [(0, 0), (12, -.008), (34, .014), (48, 0), (58, 0), (68, .105), (106, .110), (117, 0)]); c.key('handR.y', [(0, 0), (58, 0), (68, -.020), (80, -.045), (92, -.022), (106, -.02), (117, 0)]); c.key('handR.z', [(0, 0), (56, 0), (62, .022), (69, -.004), (106, -.004), (111, .020), (118, 0)])
    c.key('look.y', [(0, -6), (20, 7), (22, -6), (44, 6), (54, 0), (62, 14), (72, -12), (92, -14), (104, 2), (124, 0), (142, 7), (146, -5)]); c.key('look.p', [(0, 0), (52, 0), (56, -14), (64, -14), (68, 3), (118, 3), (122, -12), (128, -2)]); c.key('head.y', [(0, 0), (54, 0), (66, 6), (76, -7), (96, -8), (112, 0)], 2); c.key('head.p', [(0, 0), (50, 1), (60, -3), (74, 4), (98, 4), (116, 0)], 2); c.key('spine.p', [(0, 0), (54, 0), (76, 4.5), (100, 4.5), (122, 0)], 2); c.key('chest.l', [(0, 0), (60, 0), (72, 2), (106, 2), (118, 0)], 3)
    blinks(c, 50, 101, 150); c.key('brow', [(0, 0), (66, 0), (76, -2.4), (96, -2.2), (108, 1.6), (120, 0)]); c.key('footR.roll', [(0, 0), (70, 0), (78, 13), (84, 5), (90, 13), (96, 5), (102, 12), (112, 0)]); return c


def drive():
    """Two hands on two levers, eyes on the hook far below and on the ship."""
    H = {f'hand{s}.{k}': v for s in 'LR' for k, v in {'x': .385, 'y': -.175, 'z': .905, 'fx': -.05, 'fy': -.80, 'fz': -.75, 'nx': -.25, 'ny': .55, 'nz': -.8, 'ex': .45, 'ey': .9, 'ez': -1.1}.items()}
    c = Clip('drive', 168, {**SIT, **H, 'curl': 46, 'thumb': 20, 'look.p': -10, 'neck.p': 0, 'head.p': -9}, step=2); breathe(c, 2, .7); c.wave('handL.y', .018, 2, .1); c.wave('handR.y', .018, 2, .55); c.wave('handL.x', .012, 1, .2); c.wave('handR.x', .012, 1, .7); c.wave('handL.fy', .10, 2, .1); c.wave('handR.fy', .10, 2, .55)
    c.key('look.y', [(0, 0), (30, 0), (34, 16), (62, 14), (67, -14), (100, -12), (106, 4)]); c.key('head.y', [(0, 0), (32, 0), (42, 13), (64, 12), (76, -12), (102, -11), (116, 0)], 1); c.key('head.p', [(0, 0), (36, 0), (48, 6), (66, 5), (80, -4), (104, -3), (118, 0)], 2); c.key('spine.p', [(0, 0), (36, 0), (54, 5), (72, 5), (92, 0)], 2); blinks(c, 32, 65, 130); c.key('brow', [(0, 0), (40, 0), (50, -2), (64, -2), (74, 0)]); return c


def sit():
    """Hands in the lap, eyes on something else. For a machine that has stopped."""
    c = Clip('sit', 144, {**SIT, 'handL.space': 'hips', 'handR.space': 'hips', 'handL.x': .062, 'handL.y': -.300, 'handL.z': .985, 'handR.x': .070, 'handR.y': -.278, 'handR.z': 1.012, 'handL.fx': -.75, 'handL.fy': -.72, 'handL.fz': -.10, 'handR.fx': -.8, 'handR.fy': -.62, 'handR.fz': -.12, 'handL.nx': -.1, 'handL.ny': -.1, 'handL.nz': -1, 'handR.nx': -.1, 'handR.ny': -.1, 'handR.nz': -1, 'handL.ex': .8, 'handR.ex': .8, 'curl': 24, 'spine.p': 3, 'chest.p': 2}, step=2)
    breathe(c, 2); glance(c, [(0, 0), (26, 0), (33, 26), (66, 24), (74, 0), (96, 0), (102, -18), (126, -16), (134, 0)]); c.key('head.l', [(0, 0), (34, 0), (44, 5), (64, 4), (78, 0)]); c.wave('hips.l', .8, 1); c.key('thumbR', [(0, 0), (84, 0), (88, 14), (92, 0), (96, 14), (100, 0)]); blinks(c, 30, 71, 98); return c


def phone():
    c = Clip('phone', 192, {**STAND, 'handR.space': 'head', 'handR.x': .195, 'handR.y': -.070, 'handR.z': 1.430, 'handR.fx': -.10, 'handR.fy': .42, 'handR.fz': 1, 'handR.nx': -1, 'handR.ny': -.18, 'handR.nz': .05, 'handR.ex': .55, 'handR.ey': -.30, 'handR.ez': -1, 'curlR': 14, 'thumbR': 16, 'clavR.up': 5, 'head.l': 4.5}, step=2); breathe(c, 3)
    # Listens, answers, and talks with the free hand, which always starts moving a little before the word.
    word = [(6, 7), (14, 11), (24, 6), (33, 10), (44, 5), (52, 9), (112, 8), (121, 12), (130, 6), (138, 10), (147, 7)]; ks = [(0, 0)]
    for f, v in word: ks += [(f - 3, 1.2), (f, v), (f + 3.4, 1.5)]
    c.key('jaw', ks + [(60, 0), (104, 0), (154, 0)]); c.key('brow', [(0, 0), (12, 3), (24, .5), (34, 3), (60, 0), (118, 3.4), (132, 1), (156, 0)])
    out = lambda ch, a, b=0: c.key(ch, [(0, a * .5), (8, a), (17, a * .55), (27, a * 1.05), (37, a * .6), (47, a * .95), (64, 0), (98, 0), (112, b or a), (124, (b or a) * .6), (136, (b or a) * 1.05), (150, a * .5)])
    out('handL.y', -.17, -.20); out('handL.z', .165, .20); out('handL.x', .030); out('handL.fy', -1.5); out('handL.fz', .92, 1.1); out('handL.nz', .55); out('handL.nx', .35); out('curlL', -8)
    glance(c, [(0, 8), (24, 10), (40, -6), (60, -8), (72, 16), (98, 18), (110, 0), (140, 6)], .6, .7); c.key('head.p', [(0, 0), (14, 3), (22, -1), (34, 3), (60, 0), (70, 5), (76, 0), (82, 5), (90, 0), (122, 4), (132, 0)], 1); c.key('hips.r', [(0, 0), (58, 0), (76, -.040), (150, -.040), (172, 0)]); c.key('hips.l', [(0, 0), (58, 0), (77, 4.6), (150, 4.6), (173, 0)], 1); c.key('chest.l', [(0, 0), (58, 0), (80, -4.4), (150, -4.4), (176, 0)], 3); blinks(c, 28, 66, 104, 156); return c


def read():
    """Holds papers in both hands, reads line by line, turns a page."""
    c = Clip('read', 192, {**STAND, 'prop.p': -52, 'prop.z': .035, 'prop.f': .015, 'handL.space': 'prop', 'handR.space': 'prop', 'neck.p': 15, 'head.p': 2, 'look.p': -14, **{f'hand{s}.{k}': v for s in 'LR' for k, v in {'x': .172, 'y': -.250, 'z': 1.000, 'fx': -.62, 'fy': -.12, 'fz': .80, 'nx': -.55, 'ny': -.72, 'nz': -.35, 'ex': .9, 'ey': .3, 'ez': -.9}.items()}, 'curl': 26, 'thumb': 24}, step=2)
    breathe(c, 3); ks, f = [], 0
    for y in range(7): ks += [(f, 9), (f + 14, -9)]; f += 16 if y != 3 else 40
    c.key('look.y', ks); c.key('look.p', [(0, 2), (60, -3), (66, -1), (88, 2), (172, -4)]); c.key('head.y', [(0, 1.5), (60, -1.5), (76, -7), (92, 1.5), (170, -1.5)], 3); c.key('head.p', [(0, 0), (62, 2.5), (90, 0), (170, 2.5)], 3); c.key('head.l', [(0, 0), (100, 0), (116, 4), (160, 4), (178, 0)])
    # the right hand lets go, reaches over and brings the page across
    t = lambda ch, vs: c.key(ch, [(0, 0), (62, 0), *zip((68, 74, 81, 88), vs), (96, 0)]); t('handR.x', (-.02, -.10, -.19, -.05)); t('handR.y', (-.055, -.075, -.055, -.02)); t('handR.z', (.035, .055, .045, .012)); t('curlR', (-14, 8, 6, -6)); c.key('prop.p', [(0, 0), (66, 0), (76, 4), (90, -2), (100, 0)], 1); c.wave('prop.z', .006, 1); blinks(c, 60, 99, 160); c.key('brow', [(0, 0), (104, 0), (114, -2.6), (158, -2.4), (172, 0)])
    c.key('hips.r', [(0, 0), (100, 0), (118, -.042), (164, -.042), (182, 0)]); c.key('hips.l', [(0, 0), (100, 0), (119, 4.8), (164, 4.8), (183, 0)], 1); c.key('chest.l', [(0, 0), (100, 0), (122, -4.6), (164, -4.6), (186, 0)], 2); return c


def coffee():
    c = Clip('coffee', 168, {**STAND, 'handR.x': .115, 'handR.y': -.275, 'handR.z': 1.075, 'handR.fx': -.55, 'handR.fy': -1, 'handR.fz': .12, 'handR.nx': -1, 'handR.ny': .35, 'handR.nz': 0, 'handR.ex': .7, 'handR.ey': .5, 'handR.ez': -1, 'curlR': 44, 'thumbR': 22, 'handL.x': .165, 'handL.y': -.060, 'handL.z': .935, 'handL.fx': -.75, 'handL.fy': -.5, 'handL.fz': -.75, 'handL.ex': 1.0}, step=2); breathe(c, 2)
    lift = lambda ch, v: c.key(ch, [(0, 0), (60, 0), (72, v * .94), (77, v), (91, v), (106, v * .05), (112, 0)]); lift('handR.x', -.070); lift('handR.y', .045); lift('handR.z', .300); lift('handR.fz', .62); lift('handR.ny', -.25); lift('handR.ez', .5); c.key('head.p', [(0, 0), (66, 0), (77, -6), (90, -7), (104, 1), (114, 0)]); c.key('neck.p', [(0, 0), (66, 0), (78, -3), (90, -3), (104, 0)], 1); c.key('lid', [(0, 0), (70, 0), (78, 42), (90, 42), (97, 0)])
    glance(c, [(0, 0), (14, 0), (21, 26), (48, 24), (60, 0), (118, 0), (126, -22), (152, -20), (161, 0)]); blinks(c, 17, 122); c.key('brow', [(0, 0), (94, 0), (102, 3), (116, 0)]); c.key('hips.r', [(0, 0), (110, 0), (130, -.040), (150, -.040), (166, 0)]); c.key('hips.l', [(0, 0), (110, 0), (131, 4.6), (150, 4.6), (166, 0)]); c.key('chest.l', [(0, 0), (110, 0), (134, -4), (150, -4), (167, 0)]); return c


def gait(c, travel, share, lift, wide, heel=16, roll=38, toeout=6, front=-.52):
    """Feet of a walk. A planted foot moves straight back at one speed, so the walker can move forward at exactly that speed."""
    N = c.N; st = N * share; c.stride = travel / (st / FPS); y0 = travel * front; y1 = y0 + travel; sw = N - st
    for s, o in (('L', 0), ('R', N / 2)):
        def put(ch, ks):
            ks = sorted((round((f + o) % N, 3), v, *r) for f, v, *r in ks); fc = c.act.fcurves.new(f'["foot{s}.{ch}~{c.k}"]'); c.k += 1; ks = [(f - N, v, *r) for f, v, *r in ks] + ks + [(f + N, v, *r) for f, v, *r in ks]; fc.keyframe_points.add(len(ks))
            for p, q in zip(fc.keyframe_points, ks): p.co = q[:2]; p.interpolation = q[2] if len(q) > 2 else 'BEZIER'; p.handle_left_type = p.handle_right_type = 'AUTO_CLAMPED'
            fc.update(); c.layers.setdefault(f'foot{s}.{ch}', []).append((fc, 0))
        put('f', [(0, y0, 'LINEAR'), (st, y1), (st + sw * .28, y1 * .62), (st + sw * .70, y0 * .86), (st + sw * .88, y0 * 1.03)]); put('z', [(0, 0, 'LINEAR'), (st, 0), (st + sw * .30, lift), (st + sw * .68, lift * .62), (st + sw * .90, lift * .16)])
        put('roll', [(st * .55, 0), (st, roll), (st + sw * .34, roll * .55), (st + sw * .62, 0)]); put('heel', [(0, heel), (st * .17, 0), (st + sw * .5, 0), (st + sw * .86, heel * 1.1)]); c.base[f'foot{s}.y'] = toeout; c.base[f'foot{s}.x'] = wide


def walk():
    c = Clip('walk', 26, {'hips.z': -.024, 'hips.p': 2, 'spine.p': 1, 'chest.p': 0, 'neck.p': 8, 'head.p': -8, 'curl': 22, 'thumb': 6, 'handL.x': .222, 'handR.x': .222, 'handL.y': -.03, 'handR.y': -.03, 'handL.z': .872, 'handR.z': .872}); N = c.N; gait(c, .46, 16 / 26, .050, -.028)
    c.wave('hips.z', .013, 2, .10); c.wave('hips.r', .017, 1, .08); c.wave('hips.y', -6.5, 1, .75); c.wave('hips.l', -3.2, 1, .06); c.wave('spine.y', 4, 1, .75, 1); c.wave('chest.y', 8, 1, .75, 1.6); c.wave('chest.l', 2.6, 1, .06, 1); c.wave('neck.y', -3.4, 1, .75, 1.8); c.wave('head.y', -2.2, 1, .75, 2.0); c.wave('head.p', 1.1, 2, .1, 2); c.wave('chest.p', .9, 2, .1, 1.5)
    for s, k in (('L', 1), ('R', -1)): c.wave(f'hand{s}.y', .155 * k, 1, .75, 1.6); c.wave(f'hand{s}.fy', .30 * k, 1, .75, 3.2); c.key(f'hand{s}.z', [(0, .002), (.25 * N, .012 if k > 0 else .042), (.5 * N, .002), (.75 * N, .042 if k > 0 else .012)], 1.6); c.wave(f'hand{s}.x', -.014 * k, 1, .75, 1.6)
    return c


def carry():
    """A crate that has some weight: short steps, elbows in, leaning back against it."""
    H = {f'hand{s}.{k}': v for s in 'LR' for k, v in {'x': .192, 'y': -.265, 'z': .985, 'fx': -.10, 'fy': -1, 'fz': -.12, 'nx': -.75, 'ny': 0, 'nz': .85, 'ex': .65, 'ey': .8, 'ez': -.7}.items()}
    c = Clip('carry', 28, {'hips.z': -.042, 'hips.p': -5, 'spine.p': -3, 'chest.p': 1, 'neck.p': 10, 'head.p': -3, 'curl': 34, 'thumb': 4, 'prop.z': .020, 'prop.f': .005, 'prop.p': 3, 'handL.space': 'prop', 'handR.space': 'prop', 'brow': -1, 'clav.fwd': 6, **H}); gait(c, .40, 18 / 28, .040, -.016, 12, 32, 9)
    c.wave('hips.z', .010, 2, .10); c.wave('hips.r', .024, 1, .08); c.wave('hips.y', -4, 1, .75); c.wave('hips.l', -3.4, 1, .06); c.wave('chest.y', 3, 1, .75, 1.5); c.wave('chest.l', 3.4, 1, .06, 1); c.wave('head.l', -1.6, 1, .06, 2); c.wave('prop.z', .008, 2, .10, 2.2); c.wave('prop.l', 1.8, 1, .06, 2); c.wave('head.y', -2, 1, .75, 2); c.wave('clav.up', 1.6, 2, .1, 2); return c


def startle():
    """Something went wrong: a dip, a jump back with hands up, a hard look left and right, and slowly down again."""
    c = Clip('startle', 84, STAND, loop=False); k = lambda ch, ks, lag=0: c.key(ch, [(0, 0), *ks, (84, 0)], lag); hold = 50
    k('hips.z', [(2, -.022), (5, .022), (9, -.050), (15, -.034), (hold, -.030), (72, 0)]); k('hips.f', [(2, -.008), (7, .052), (12, .044), (hold, .040), (72, 0)]); k('hips.p', [(3, 4), (7, -6), (13, -4), (hold, -3), (70, 0)]); k('spine.p', [(3, 5), (7, -9), (13, -5), (hold, -4), (72, 0)], 1); k('chest.p', [(3, 4), (7, -8), (14, -4), (hold, -3), (72, 0)], 1); k('clav.up', [(3, -2), (7, 17), (14, 12), (hold, 9), (74, 0)], 1); k('head.p', [(3, 6), (8, -3), (14, 3), (hold, 2), (72, 0)], 2)
    for s, x, z, d in (('L', .135, 1.200, 0), ('R', .150, 1.155, 1.2)):
        q = lambda ch, v: k(f'hand{s}.{ch}', [(2 + d, -v * .06), (8 + d, v * 1.10), (13 + d, v), (hold - 4, v * .92), (70 + d, 0)]); b = c.base; q('x', x - b[f'hand{s}.x']); q('y', -.285 - b[f'hand{s}.y']); q('z', z - b[f'hand{s}.z']); q('fz', 1.85); q('fy', -.25); q('ny', -1.05); q('nx', .62); q('ez', -.7); q('ey', -.5); k('curl' + s, [(4, 14), (8, -18), (14, -8), (hold, 0), (70, 0)])
    k('footR.f', [(3, 0), (8, .120), (hold + 6, .120), (hold + 15, .02), (hold + 17, 0)]); k('footR.z', [(3, 0), (5.5, .040), (8, 0), (hold + 6, 0), (hold + 11, .034), (hold + 17, 0)]); k('kneeL.out', [(8, .12), (hold, .1), (70, 0)]); k('jaw', [(3, 0), (7, 17), (16, 11), (40, 6), (54, 0)]); k('brow', [(3, -1), (7, 9.5), (hold, 7), (72, 0)]); k('brow.tilt', [(7, -9), (hold, -7), (72, 0)]); k('lid', [(1.5, 40), (3, 48), (7, -13), (24, -11), (26, 50), (27, 50), (30, -10), (hold, -6), (57, 52), (58, 52), (62, 0)])
    k('look.y', [(12, 0), (15, 24), (27, 22), (30, -26), (43, -24), (48, 0)]); k('head.y', [(14, 0), (20, 21), (28, 20), (35, -24), (45, -22), (54, 0)]); k('neck.y', [(15, 0), (22, 9), (29, 9), (37, -10), (46, -10), (56, 0)]); k('chest.y', [(17, 0), (25, 5), (31, 5), (40, -6), (48, -6), (60, 0)]); return c


def jolt():
    """The same at a desk: hands fly off the keys, a push back into the chair, then a slow lean towards the screen."""
    c = Clip('jolt', 80, {**TYPE, 'look.p': -10}, loop=False); k = lambda ch, ks, lag=0: c.key(ch, [(0, 0), *ks, (80, 0)], lag)
    k('hips.f', [(2, -.004), (7, .034), (30, .030), (56, -.004), (70, 0)]); k('spine.p', [(3, 4), (8, -12), (26, -10), (46, 5), (60, 5), (74, 0)], 1); k('chest.p', [(3, 3), (8, -10), (26, -7), (46, 3), (74, 0)], 1); k('clav.up', [(7, 16), (28, 11), (46, 4), (70, 0)], 1); k('head.p', [(3, 6), (9, -5), (26, -3), (48, 1), (72, 0)], 2)
    for s, d in (('L', 0), ('R', 1)):
        q = lambda ch, v: k(f'hand{s}.{ch}', [(2 + d, 0), (8 + d, v * 1.1), (13 + d, v), (30, v * .85), (46 + d, v * .12), (56 + d, 0)]); q('x', .075); q('y', .075); q('z', .235); q('fz', 1.1); q('ny', -.75); q('nz', .75); k('curl' + s, [(8, -20), (28, -12), (50, 0)])
    k('jaw', [(3, 0), (7, 16), (18, 9), (34, 3), (46, 0)]); k('brow', [(7, 9), (30, 7), (46, -2.5), (62, -2.5), (74, 0)]); k('brow.tilt', [(7, -8), (30, -6), (48, 0)]); k('lid', [(1.5, 40), (3, 48), (7, -13), (30, -9), (36, 50), (37, 50), (41, 0)]); k('look.y', [(14, 0), (17, 20), (25, 18), (28, -8), (40, 6), (52, -6), (62, 0)]); k('head.y', [(15, 0), (21, 16), (27, 15), (36, 0)]); k('footL.roll', [(4, 0), (9, 26), (30, 20), (44, 0)]); return c


# ---- the one who should not be here. One hand always has the torch.
TORCH = {'handR.x': .135, 'handR.y': -.300, 'handR.z': 1.070, 'handR.fx': -.50, 'handR.fy': -.9, 'handR.fz': .10, 'handR.nx': -.45, 'handR.ny': 0, 'handR.nz': -1, 'handR.ex': .7, 'handR.ey': .7, 'handR.ez': -.9, 'curlR': 46, 'thumbR': 20}
LOW = {**STAND, 'hips.z': -.085, 'hips.p': 9, 'spine.p': 11, 'chest.p': 8, 'neck.p': 4, 'head.p': -21, 'clav.up': 7, 'brow': -1.5, 'curlL': 14, 'lid': 5}


def sneak():
    """On tiptoe with knees high: a slow step, a held breath, the next one."""
    c = Clip('sneak', 52, {**LOW, **TORCH, 'hips.z': -.100, 'handL.x': .235, 'handL.y': -.190, 'handL.z': 1.010, 'handL.fx': .12, 'handL.fy': -.85, 'handL.fz': .25, 'handL.nx': -.15, 'handL.ny': -.2, 'handL.nz': -1, 'handL.ez': -.3}); gait(c, .40, 34 / 52, .150, -.036, -2, 30, 4, -.62)
    c.key('hips.z', [(0, -.022), (10, -.006), (19, .016), (26, -.022), (36, -.006), (45, .016)]); c.wave('hips.r', .034, 1, .06); c.wave('hips.y', -7, 1, .75); c.wave('hips.l', -4, 1, .05); c.wave('spine.p', 2.2, 2, .02, 2); c.wave('chest.y', 9, 1, .75, 3); c.wave('chest.l', 4, 1, .05, 3); c.wave('clav.up', 2.5, 2, .1, 2); c.wave('handL.z', .032, 1, .80, 4); c.wave('handL.y', .055, 1, .75, 3); c.wave('handL.fz', .25, 1, .80, 6); c.wave('handR.fx', .34, 1, .1, 2); c.wave('handR.y', -.03, 1, .75, 3)
    c.key('look.y', [(0, -14), (17, -12), (20, 18), (42, 16), (46, -14)]); c.key('head.y', [(0, -12), (18, -10), (27, 14), (42, 13)], 2); c.wave('neck.y', -4, 1, .75, 3); blinks(c, 19); return c


def search():
    """Bent over an open drawer: the free hand flicks through files, finds one, holds it to the light."""
    c = Clip('search', 192, {**LOW, 'hips.p': 14, 'hips.f': .055, 'hips.z': -.060, 'spine.p': 14, 'head.p': -9, 'look.p': -20, 'handR.x': .175, 'handR.y': -.225, 'handR.z': 1.285, 'handR.fx': -.42, 'handR.fy': -.8, 'handR.fz': -.65, 'handR.nx': -.5, 'handR.ny': .5, 'handR.nz': -.7, 'handR.ex': 1, 'handR.ey': .2, 'handR.ez': -.35, 'curlR': 48, 'thumbR': 20, 'handL.space': 'world', 'handL.x': .110, 'handL.y': -.430, 'handL.z': .985, 'handL.fx': -.20, 'handL.fy': -.75, 'handL.fz': -.85, 'handL.nx': -.5, 'handL.ny': .8, 'handL.nz': -.5, 'handL.ex': .8, 'handL.ez': -.2}, step=2); breathe(c, 3, .8)
    y, z, cu, f = [], [], [], 0
    for i in range(7): y += [(f, .040 - i * .012), (f + 7, .020 - i * .012), (f + 11, .034 - i * .012)]; z += [(f, 0), (f + 4, .034), (f + 9, .006)]; cu += [(f, 26), (f + 5, 2), (f + 10, 24)]; f += 13
    c.key('handL.y', y + [(98, -.045), (112, .110), (150, .115), (164, .060), (180, .040)]); c.key('handL.z', z + [(98, -.030), (103, -.020), (114, .225), (150, .230), (163, .06), (176, 0)]); c.key('curlL', cu + [(96, 8), (102, 40), (152, 40), (160, 10), (180, 24)]); c.key('handL.fz', [(0, 0), (98, 0), (114, 1.0), (150, 1.0), (166, 0)]); c.key('handL.nx', [(0, 0), (100, 0), (114, -.5), (150, -.5), (166, 0)])
    c.key('spine.p', [(0, 0), (94, 2), (114, -10), (150, -10), (168, 0)], 1); c.key('hips.p', [(0, 0), (94, 1), (115, -5), (150, -5), (170, 0)]); c.key('head.y', [(0, 6), (40, 2), (88, -2), (112, 9), (128, 7), (136, -26), (147, -24), (164, 6)], 1); c.key('neck.y', [(0, 0), (128, 0), (138, -12), (147, -12), (160, 0)], 2); c.key('look.y', [(0, 4), (13, -2), (26, 4), (39, -3), (52, 3), (65, -3), (90, 4), (112, 6), (128, 4), (132, -26), (145, -24), (152, 4)]); c.key('look.p', [(0, 0), (102, 0), (114, 12), (130, 12), (134, 18), (146, 18), (158, 0)])
    c.key('handR.fx', [(0, 0), (30, -.06), (60, .05), (96, -.02), (114, .16), (150, .16), (168, 0)], 2); c.key('handR.fz', [(0, 0), (98, 0), (116, .40), (150, .40), (168, 0)], 1); blinks(c, 44, 108, 149); c.key('brow', [(0, 0), (100, 0), (114, 5), (130, 4), (136, 6), (148, 5), (164, 0)]); c.key('hips.r', [(0, .008), (50, -.012), (110, .010), (150, .01)]); return c


def torch():
    """Stands still and lets the light go round the room. The eyes follow the light, the head follows the eyes."""
    c = Clip('torch', 168, {**LOW, **TORCH, 'hips.z': -.055, 'hips.p': 4, 'spine.p': 5, 'chest.p': 3, 'head.p': -9, 'handR.z': 1.125, 'handL.x': .215, 'handL.y': -.115, 'handL.z': .925, 'handL.fy': -.5}, step=2); breathe(c, 3); s = [(0, 0), (10, 0), (34, 1), (56, 1.05), (62, 1), (96, -1), (120, -1.06), (128, -1), (152, 0)]; k = lambda ch, v, lag=0: c.key(ch, [(f, u * v) for f, u in s], lag)
    k('handR.fx', -.80); k('handR.x', -.075); k('look.y', 22, 2); k('head.y', 22, 5); k('neck.y', 11, 6); k('chest.y', 10, 7); k('spine.y', 5, 8); k('hips.r', .022, 6); k('hips.y', 4, 8)
    c.key('handR.fz', [(0, 0), (34, .06), (44, .34), (56, .30), (66, 0), (96, -.05), (108, -.42), (120, -.36), (134, 0)]); c.key('handR.z', [(0, 0), (34, 0), (46, .028), (58, .024), (68, 0), (108, -.018), (134, 0)]); c.key('look.p', [(0, 0), (34, 0), (46, 9), (58, 8), (68, 0), (98, 0), (110, -12), (122, -11), (136, 0)], 2); c.key('head.p', [(0, 0), (34, 0), (48, -5), (60, -4), (72, 0), (112, 6), (138, 0)], 5); blinks(c, 30, 64, 126); c.key('brow', [(0, 0), (40, 0), (48, 4), (60, 3), (70, 0), (104, -2), (124, -2), (140, 0)]); c.wave('curlL', 6, 2); return c


def lookback():
    """A sound behind him: freezes, turns head, then shoulders, light held against the coat; waits; turns back."""
    c = Clip('lookback', 144, {**LOW, **TORCH, 'hips.z': -.060, 'handL.x': .205, 'handL.y': -.170, 'handL.z': .960, 'handL.fy': -.7, 'handL.nz': -.5}, step=2); breathe(c, 2, .7); s = [(0, 0), (22, 0), (42, 1), (92, 1), (116, 0)]; k = lambda ch, v, lag=0: c.key(ch, [(f, u * v) for f, u in s], lag)
    c.key('look.y', [(0, 0), (16, 0), (20, 34), (44, 26), (62, 34), (66, 12), (74, 34), (92, 26), (100, -6), (118, 0)]); k('head.y', 46, 0); k('neck.y', 22, 1); k('chest.y', 26, 4); k('spine.y', 16, 5); k('hips.y', 14, 6); k('hips.r', -.022, 4); k('head.l', -5, 2); k('kneeL.out', .10, 5); k('spine.p', -3, 4); k('clav.up', 7, 1)
    k('handR.y', .100, 1); k('handR.x', -.075, 1); k('handR.fz', -.95, 2); k('handR.fy', .45, 2); k('handR.z', -.030, 1); k('handL.y', -.060, 5); k('handL.z', .080, 5); k('handL.fz', .75, 6); c.key('curlL', [(0, 0), (42, -14), (92, -12), (116, 0)], 6); c.key('head.p', [(0, 0), (16, 0), (20, -3), (42, 2), (92, 1), (116, 0)]); c.key('brow', [(0, 0), (16, 0), (21, 7), (92, 5), (112, 0)]); c.key('lid', [(0, 0), (16, 0), (21, -11), (54, -8), (56, 50), (57, 50), (60, -8), (92, -4), (97, 50), (98, 50), (103, 0)]); return c


CLIPS = [idle, typing, sit, drive, phone, read, coffee, walk, carry, startle, jolt, sneak, search, torch, lookback]
if __name__ == '__main__':
    import props
    acts = [(c, bake(c)) for c in (f() for f in CLIPS)]
    # For check.py: every clip at eight moments, as skinning matrices.
    D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', 'people', 'check'); os.makedirs(D, exist_ok=True); names, mats = ['rest'], [np.tile(np.eye(4), (len(BONES), 1, 1))]
    for c, _ in acts:
        for i in range(8): W, _l = solve(c, i / 8 * c.N); names.append(f'{c.name} {i / 8:.2f}'); mats.append(np.array([np.array(W[n] @ REST[n].inverted()) for n in BONES]))
    np.savez(os.path.join(D, '_poses.npz'), names=np.array(names), mats=np.array(mats), bones=list(BONES))
    ARM.animation_data_create(); [setattr(b, 'rotation_mode', 'QUATERNION') for b in ARM.pose.bones]
    for c, a in acts: t = ARM.animation_data.nla_tracks.new(); t.name = c.name; s = t.strips.new(c.name, 0, a); s.name = c.name
    ARM['stride'] = {c.name: round(c.stride, 4) for c, _ in acts if c.stride}
    from figure import export, OUT
    os.makedirs(OUT, exist_ok=True); things = props.make(ARM)
    export([ARM, *things], os.path.join(OUT, 'clips.glb'), export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=False, export_extras=True, export_anim_slide_to_zero=False)
