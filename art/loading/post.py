"""Turns the EXR renders into graded PNGs and the lighting-order map. blender -b --factory-startup -P art/loading/post.py -- <wide|tall>"""
import os
import sys

import bpy
import numpy as np
import OpenImageIO as oiio

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'media', 'loading')
sys.path.insert(0, HERE)
from composition import COMPS

NAME = sys.argv[sys.argv.index('--') + 1]
C = COMPS[NAME]


def blur(a, s):
    """Gaussian blur through the frequency domain, edges mirrored."""
    p = int(s * 3) + 1
    b = np.pad(a, ((p, p), (p, p)) + ((0, 0),) * (a.ndim - 2), mode='reflect' if p < min(a.shape[:2]) else 'edge')
    fy, fx = np.fft.fftfreq(b.shape[0])[:, None], np.fft.rfftfreq(b.shape[1])[None]
    k = np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy))
    if a.ndim == 3: k = k[..., None]
    return np.fft.irfft2(np.fft.rfft2(b, axes=(0, 1)) * k, s=b.shape[:2], axes=(0, 1))[p:-p, p:-p].astype(np.float32)


def grade(a, bloom):
    """Lens bloom, a little warmth in the lights, darker corners."""
    h, w = a.shape[:2]; u = w / 2400 if w > h else w / 900
    hot = np.minimum(np.maximum(a - 0.55, 0), 9)
    a = a + (blur(hot, 3 * u) * 0.16 + blur(hot, 12 * u) * 0.11 + blur(hot, 46 * u) * 0.07) * bloom
    y, x = np.mgrid[0:h, 0:w]; r = ((x / w - 0.5) / 0.75) ** 2 + ((y / h - 0.5) / 0.85) ** 2
    return a * (1 - 0.42 * np.clip(r, 0, 1))[..., None]


def save(a, path):
    h, w = a.shape[:2]; sc = bpy.context.scene
    im = bpy.data.images.new('o', w, h, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'
    px = np.ones((h, w, 4), np.float32); px[..., :3] = a[::-1]; im.pixels.foreach_set(px.ravel()); im.update()
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = C.get('exposure', 0.9)
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.color_depth = '8'; sc.render.dither_intensity = 1.0
    im.save_render(path, scene=sc)


dark = os.path.join(OUT, f'{NAME}-sleep.exr')
if os.path.exists(dark):
    off = oiio.ImageBuf(dark).get_pixels(oiio.FLOAT)[..., :3]
    save(grade(off, 0.6), os.path.join(OUT, f'{NAME}-sleep.png'))
path = os.path.join(OUT, f'{NAME}-awake.exr')
if os.path.exists(path):
    buf = oiio.ImageBuf(path); names = buf.spec().channelnames
    px = buf.get_pixels(oiio.FLOAT)
    pick = lambda key: px[..., [names.index(next(n for n in names if key in n and n.endswith('.' + c))) for c in 'RGB']]
    save(grade(pick('Combined'), 1.0), os.path.join(OUT, f'{NAME}-awake.png'))
    # which light changes this spot the most? Blurred first, so glow and reflections belong to their building
    h, w = px.shape[:2]; step = max(1, round(w / C.get('map', 480)))
    score = []
    for g in C['order']:
        s = pick(f'Combined_{g}').max(axis=2); s = np.minimum(s, 2.0)
        s = blur(s, step * 1.2) + 0.12 * blur(s, step * 7)
        score.append(s[step // 2::step, step // 2::step])
    s = np.stack(score); ids = s.argmax(0)
    for _ in range(2):  # melt lone specks into what surrounds them
        votes = np.stack([blur((ids == k).astype(np.float32), 1.4) for k in range(len(C['order']))]); ids = votes.argmax(0)
    np.save(os.path.join(OUT, f'{NAME}-ids.npy'), ids)
    m = (ids * 10 + 5).astype(np.uint8)[..., None]
    o = oiio.ImageOutput.create('x.png'); sp = oiio.ImageSpec(m.shape[1], m.shape[0], 1, oiio.UINT8); o.open(os.path.join(OUT, f'{NAME}-order.png'), sp); o.write_image(m); o.close()
    print('MAP', m.shape, [int((ids == k).sum()) for k in range(len(C['order']))])
