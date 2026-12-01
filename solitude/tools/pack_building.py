#!/usr/bin/env python3
"""건물 한 장 그림을 게임용으로 자른다: 투명 여백을 잘라내고 발(아래 가운데) 기준을 기록.
사용: pack_building.py <png> <이름>  → assets/bld_<이름>.png + .json {type:'building', w, h, widthM}
"""
import sys, json, os
from PIL import Image
src, name = sys.argv[1], sys.argv[2]
desat = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0  # 1.0 = 그대로, 0.7 = 채도 30% 낮춤
scale = int(sys.argv[4]) if len(sys.argv) > 4 else 1      # 게임에서 그릴 정수 배율
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
im = Image.open(src).convert('RGBA')
a = im.split()[3].point(lambda v: 255 if v > 40 else 0)
bb = a.getbbox(); im = im.crop(bb)
if desat < 1.0:
    from PIL import ImageEnhance
    a = im.split()[3]; rgb = ImageEnhance.Color(im.convert('RGB')).enhance(desat); im = rgb.convert('RGBA'); im.putalpha(a)
w, h = im.size
out = name if name.startswith(('fac_', 'prop_', 'icon_', 'card_')) else f'bld_{name}'
im.save(os.path.join(ROOT, 'assets', f'{out}.png'))
json.dump({'type': 'building', 'w': w * scale, 'h': h * scale, 'widthM': round(w * scale / 32)}, open(os.path.join(ROOT, 'assets', f'{out}.json'), 'w'))
print(name, (w, h), 'widthM', round(w / 32))
