#!/usr/bin/env python3
"""PixelLab Wang 타일셋(시트 PNG + 메타데이터 JSON)을 게임용으로 정리한다.
사용: pack_tileset.py <sheet.png> <metadata.json> <이름> <아래지형키> <위지형키>
→ assets/tiles_<이름>.png (원본 시트 그대로) + .json {type:'wang', lower, upper, tile, masks: {mask: [x,y]}}
mask 비트: NW=8, NE=4, SW=2, SE=1 (위 지형이면 1)
"""
import sys, json, os, shutil
png, meta, name, lower, upper = sys.argv[1:6]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(meta))
masks = {}
for t in d['tileset_data']['tiles']:
    c = t['corners']; bb = t['bounding_box']
    m = (8 if c['NW'] == 'upper' else 0) | (4 if c['NE'] == 'upper' else 0) | (2 if c['SW'] == 'upper' else 0) | (1 if c['SE'] == 'upper' else 0)
    masks.setdefault(str(m), [bb['x'], bb['y']])
out = {'type': 'wang', 'lower': lower, 'upper': upper, 'tile': d['tile_size']['width'], 'masks': masks}
shutil.copy(png, os.path.join(ROOT, 'assets', f'tiles_{name}.png'))
json.dump(out, open(os.path.join(ROOT, 'assets', f'tiles_{name}.json'), 'w'))
print(name, len(masks), 'masks', sorted(int(k) for k in masks))
