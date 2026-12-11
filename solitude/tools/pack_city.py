#!/usr/bin/env python3
"""raw/city/*.png (PixelLab 도시 그림)을 게임 에셋으로: 투명 여백을 자르고 배율을 적어 둔다.
건물 = assets/cb_<이름>, 소품 = assets/cp_<이름>  (meta: type building, w, h = 그릴 크기 px, widthM)"""
import json, os, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw', 'city')
# 이름: (접두사, 배율)
SPEC = {  # 배율은 1.5·2·2.5 (화면이 2배로 확대되므로 이 값이면 픽셀이 고르게 3·4·5배가 된다). 문 높이를 주인공 키에 맞췄다
  'conv': ('cb', 1.5), 'pharmacy': ('cb', 1.5), 'hardware': ('cb', 1.5), 'cafe': ('cb', 1.5), 'restaurant': ('cb', 1.5),
  'villa_red': ('cb', 1.5), 'villa_beige': ('cb', 1.5), 'house_gate': ('cb', 1.5), 'house_stone': ('cb', 2), 'house_small': ('cb', 2),
  'commercial': ('cb', 2), 'office': ('cb', 2.5), 'firestation': ('cb', 1.5), 'mart': ('cb', 2.5), 'church': ('cb', 1.5),
  'subway': ('cb', 1.5), 'lab': ('cb', 1.5), 'tower': ('cb', 2.5),
  'spring': ('cp', 1.5), 'busstop': ('cp', 1.5), 'bus': ('cp', 1.5), 'rubble': ('cp', 1.5),
  'tree_street': ('cp', 1.5), 'tree_pine': ('cp', 1.5), 'car_side': ('cp', 1.5), 'car_front': ('cp', 1.5), 'streetlight': ('cp', 1.5), 'vending': ('cp', 1.5),
}
for name, (pre, sc) in SPEC.items():
    src = os.path.join(RAW, name + '.png')
    if not os.path.exists(src): print('skip', name); continue
    im = Image.open(src).convert('RGBA')
    a = im.split()[3].point(lambda v: 255 if v > 40 else 0); bb = a.getbbox()
    if name == 'conv':  # 오른쪽 아래 글자 찌꺼기 제거: 건물 덩어리만
        bb = (bb[0], bb[1], min(bb[2], 250), min(bb[3], 210))
    im = im.crop(bb)
    w, h = im.size
    out = f'{pre}_{name}'
    im.save(os.path.join(ROOT, 'assets', out + '.png'))
    json.dump({'type': 'building', 'w': round(w * sc), 'h': round(h * sc), 'widthM': round(w * sc / 32, 1)}, open(os.path.join(ROOT, 'assets', out + '.json'), 'w'))
    print(out, (w, h), 'x', sc, '->', round(w * sc / 32, 1), 'm')
