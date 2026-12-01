#!/usr/bin/env python3
"""아이템 아이콘(개별 32px PNG들)을 한 장으로 묶는다: pack_icons.py <폴더> → assets/icons.png + icons.json
폴더 안 파일 이름 = 아이템 id (예: canned.png)"""
import sys, os, json, glob
from PIL import Image
src = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
files = sorted(glob.glob(os.path.join(src, '*.png'))); n = 32; cols = 8
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGBA', (cols * n, rows * n), (0, 0, 0, 0)); mp = {}
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA').resize((n, n), Image.NEAREST)
    sheet.alpha_composite(im, ((i % cols) * n, (i // cols) * n)); mp[os.path.basename(f)[:-4]] = i
sheet.save(os.path.join(ROOT, 'assets', 'icons.png'))
json.dump({'type': 'icons', 'size': n, 'cols': cols, 'map': mp}, open(os.path.join(ROOT, 'assets', 'icons.json'), 'w'))
print(len(files), 'icons')
