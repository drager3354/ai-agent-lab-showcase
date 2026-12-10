# 신발 레이어 + "신을 때 지울 맨발" 마스크를 만든다(10-27, 사용자 결정: 신을 땐 맨발을 지움)
# 이유: AI가 발을 새로 그려 원래 맨발보다 작음 → 신발만 얹으면 발가락이 삐져나옴
# 사용: python shoes-layer.py 몸.png 마스크.png 빨간신발.png 레이어(clothes-layer 결과).png 새레이어.png 지울곳.png [확인그림.png]
# 새레이어 = 빨간 부분 + 밑창·선까지(흑백, 앱이 색 막을 곱하니 살색은 안 넣음), 지울곳 = 앱이 몸 그림에서 투명하게 할 곳
import sys
from PIL import Image, ImageChops
import numpy as np, scipy.ndimage as nd

body, mask, fill, layer, out, hide_out = sys.argv[1:7]
B = np.array(Image.open(body).convert('RGBA'))
F = np.array(Image.open(fill).convert('RGB')).astype(int)
L = np.array(Image.open(layer).convert('RGBA'))
M = np.array(Image.open(mask).convert('L')) > 127
r, g, b = F[..., 0], F[..., 1], F[..., 2]
skin = (r > g) & (g > b) & (r - b > 8) & (r - b < 90) & (r - g < 60)
# 배경 = 마스크 밖과 이어진 흰 곳(밑창처럼 선에 갇힌 흰색은 신발)
lab, _ = nd.label(F.min(2) > 228)
bg = np.isin(lab, list(set(np.unique(lab[~M])) - {0}))
core = M & ~bg & ~skin | (L[..., 3] > 0)
S = nd.binary_opening(nd.binary_fill_holes(nd.binary_closing(core, iterations=4)) & M, iterations=2)
import os
S = nd.gaussian_filter(S.astype(float), float(os.environ.get('SMOOTH', 2.5))) > 0.5  # 발목 위 톱니 다듬기
lum = np.clip(F[..., 0] * .3 + F[..., 1] * .59 + F[..., 2] * .11, 0, 255).astype(np.uint8)
L2 = L.copy()
add = S & (L[..., 3] == 0)
L2[add, 0] = L2[add, 1] = L2[add, 2] = lum[add]
L2[..., 3] = np.where(S, 255, 0)  # 가장자리 반투명이면 지운 몸이 비쳐 흰 실선(10-27)
hide = (nd.binary_dilation(M & bg, iterations=2) | S) & M
Image.fromarray(L2).save(out)
Image.fromarray(np.where(hide, 255, 0).astype(np.uint8)).save(hide_out)
print('shoe', int(S.sum()), 'hide', int(hide.sum()))
if len(sys.argv) > 7:  # 확인그림: 흰 신발 | 빨강 곱하기, 발 부분만
    B2 = B.copy(); B2[hide, :3] = 255
    c = Image.fromarray(B2); c.alpha_composite(Image.fromarray(L2))
    film = Image.composite(Image.new('RGB', c.size, (200, 40, 40)), Image.new('RGB', c.size, 'white'), Image.fromarray(L2).split()[3])
    mul = ImageChops.multiply(c.convert('RGB'), film)
    ys, xs = np.where(M); box = (xs.min() - 10, ys.min() - 150, xs.max() + 10, min(ys.max() + 10, c.height))
    a, m = c.convert('RGB').crop(box), mul.crop(box)
    v = Image.new('RGB', (a.width * 2, a.height), 'white'); v.paste(a, (0, 0)); v.paste(m, (a.width, 0))
    v.save(sys.argv[7])
