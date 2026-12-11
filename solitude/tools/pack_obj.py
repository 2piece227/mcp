#!/usr/bin/env python3
"""raw/obj/*.png (PixelLab 만든 물건 그림) → assets/ob_<이름>.png/json. 투명 여백만 자른다."""
import json, os, glob
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for f in sorted(glob.glob(os.path.join(ROOT, 'raw', 'obj', '*.png'))):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGBA'); bb = im.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
    if not bb: continue
    im = im.crop(bb); im.save(os.path.join(ROOT, 'assets', 'ob_' + name + '.png'))
    json.dump({'type': 'obj', 'w': im.width, 'h': im.height}, open(os.path.join(ROOT, 'assets', 'ob_' + name + '.json'), 'w'))
    print('ob_' + name, im.size)
