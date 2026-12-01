#!/usr/bin/env python3
"""PixelLab 캐릭터 ZIP(폴더)을 게임용 시트로 묶는다.
사용: pack_character.py <풀린 폴더> <이름>   → assets/<이름>.png + assets/<이름>.json
시트: 행 = 8방향, 열 = [정지, 걷기 프레임...]. 모든 칸은 같은 크기, 발 위치는 칸 아래 가운데 기준.
"""
import sys, json, os, glob
from PIL import Image
src, name = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIRS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
state = glob.glob(os.path.join(src, '*', 'rotations'))[0].rsplit('/rotations', 1)[0]
anims = {}
for d in sorted(glob.glob(os.path.join(state, 'animations', '*'))):
    anims[os.path.basename(d)] = d
rows = []
for dname in DIRS:
    frames = [Image.open(os.path.join(state, 'rotations', dname + '.png')).convert('RGBA')]
    meta_cols = {'idle': [0]}
    for an, ad in anims.items():
        fs = sorted(glob.glob(os.path.join(ad, dname, 'frame_*.png')))
        start = len(frames)
        frames += [Image.open(f).convert('RGBA') for f in fs]
        meta_cols[an] = list(range(start, len(frames)))
    rows.append((frames, meta_cols))
# 공통 칸 크기와 발 기준: 모든 프레임을 아래 가운데 정렬
cw = max(f.size[0] for fr, _ in rows for f in fr); ch = max(f.size[1] for fr, _ in rows for f in fr)
ncol = max(len(fr) for fr, _ in rows)
sheet = Image.new('RGBA', (cw * ncol, ch * len(rows)), (0, 0, 0, 0))
# 캔버스 크기가 달라도 발끝(그림 아래 끝)이 같은 선에 오도록 맞춘다. 가로는 캔버스 가운데 기준.
foot = ch - 2
for r, (fr, _) in enumerate(rows):
    for c, im in enumerate(fr):
        bb = im.getbbox() or (0, 0, im.size[0], im.size[1])
        ox = (cw - im.size[0]) // 2; oy = foot - bb[3]
        sheet.alpha_composite(im, (c * cw + ox, r * ch + oy))
meta = {'cell': [cw, ch], 'foot': [cw // 2, foot], 'dirs': DIRS, 'anims': rows[0][1]}
sheet.save(os.path.join(ROOT, 'assets', name + '.png'))
json.dump(meta, open(os.path.join(ROOT, 'assets', name + '.json'), 'w'), ensure_ascii=False)
print(name, sheet.size, meta)
# 참고: player의 search 동작은 PixelLab 템플릿 가운데 프레임이 깨져 있어 json에서 [1,2,4,2]로 고쳐 쓴다 (다시 묶으면 다시 고칠 것)
