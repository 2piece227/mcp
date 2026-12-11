#!/usr/bin/env python3
"""raw/pod/pod_{closed,open,empty}.png → assets/cp_pod_*.png. 세 그림을 같은 캔버스(몸통 왼쪽 정렬)로 맞춰
뚜껑이 열릴 때 몸통이 제자리에 있게 한다. meta.ox = 그릴 때 오른쪽으로 미는 양(px, 배율 적용)."""
import json, os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SC = 2
ims = {n: Image.open(os.path.join(ROOT, 'raw', 'pod', f'pod_{n}.png')).convert('RGBA') for n in ['closed', 'open', 'empty']}
ims = {n: im.crop(im.getbbox()) for n, im in ims.items()}
W = max(i.width for i in ims.values()); H = max(i.height for i in ims.values())
for n, im in ims.items():
    c = Image.new('RGBA', (W, H)); c.alpha_composite(im, (0, H - im.height)); body = 36
    c.save(os.path.join(ROOT, 'assets', f'cp_pod_{n}.png'))
    json.dump({'type': 'building', 'w': W * SC, 'h': H * SC, 'widthM': round(W * SC / 32, 2), 'ox': (W - body) // 2 * SC}, open(os.path.join(ROOT, 'assets', f'cp_pod_{n}.json'), 'w'))
    print(n, (W, H))
