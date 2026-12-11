#!/usr/bin/env python3
"""raw/furn/*.png (PixelLab 가구 그림) → assets/fu_<이름>.png/json. 투명 여백만 자른다.
게임에서는 가구 바닥 너비에 맞춰 늘려 그린다 (30_render.js drawFurnSprite)."""
import json, os, glob
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for f in sorted(glob.glob(os.path.join(ROOT, 'raw', 'furn', '*.png'))):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGBA')
    bb = im.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
    if not bb: continue
    im = im.crop(bb)
    im.save(os.path.join(ROOT, 'assets', 'fu_' + name + '.png'))
    json.dump({'type': 'furn', 'w': im.width, 'h': im.height}, open(os.path.join(ROOT, 'assets', 'fu_' + name + '.json'), 'w'))
    print('fu_' + name, im.size)
