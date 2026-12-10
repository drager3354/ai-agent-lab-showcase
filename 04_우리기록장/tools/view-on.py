# 흰 옷 레이어를 앱처럼 색 곱해서 몸(옷 입힌 몸 등) 위에 얹은 확인 그림을 만든다
# 사용: python view-on.py 몸.png 레이어.png 확인그림.png [색 #rrggbb ...]  (색 여러 개면 옆으로 나란히)
import sys
from PIL import Image
import numpy as np

base_p, layer_p, out_p = sys.argv[1:4]
colors = sys.argv[4:] or ['#c0392b']
base = Image.open(base_p).convert('RGBA')
layer = Image.open(layer_p).convert('RGBA').resize(base.size, Image.LANCZOS)
L = np.array(layer).astype(float)
views = []
for c in colors:
    rgb = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)
    t = L.copy()
    t[..., :3] = L[..., :3] * rgb / 255  # 앱의 multiply와 같은 계산
    views.append(Image.alpha_composite(base, Image.fromarray(t.astype('uint8'))))
W, H = base.size
sheet = Image.new('RGB', (W * len(views), H), 'white')
for i, v in enumerate(views):
    sheet.paste(v.convert('RGB'), (W * i, 0))
sheet.save(out_p)
