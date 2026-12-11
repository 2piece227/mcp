#!/usr/bin/env python3
"""raw/city2/*.png (2026-12-11 추가 건물) → assets/cb_<이름>. pack_city.py와 같은 방식 (투명 여백 자르기 + 배율)"""
import json, os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw', 'city2')
SPEC = {'apt_tower': 3, 'glass_tower': 3, 'hospital': 2, 'bank': 1.5, 'school': 2, 'gas': 1.5, 'shophouse_grey': 1.5, 'police': 1.5,
        'apt_low': 2, 'conv2': 1.5, 'bakery': 1.5, 'hanok': 1.5, 'post': 1.5, 'shophouse_red': 1.5, 'villa_white': 1.5, 'center': 2}
for name, sc in SPEC.items():
    im = Image.open(os.path.join(RAW, name + '.png')).convert('RGBA')
    bb = im.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox(); im = im.crop(bb); w, h = im.size
    im.save(os.path.join(ROOT, 'assets', f'cb_{name}.png'))
    json.dump({'type': 'building', 'w': round(w * sc), 'h': round(h * sc), 'widthM': round(w * sc / 32, 1)}, open(os.path.join(ROOT, 'assets', f'cb_{name}.json'), 'w'))
    print(name, (w, h), 'x', sc, '->', round(w * sc / 32, 1), 'm wide', round(h * sc / 32, 1), 'm tall')
