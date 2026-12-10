# 나팔로 나온 긴바지(빨간 옷 인페인팅 결과)를 무릎 아래만 가로로 눌러 일자 통으로 만든다(AI 호출 없음)
# 사용: python straighten-pants.py 몸.png 빨간옷.png 결과.png
# 이유: 마스크·지시문으로는 스키니 아니면 나팔만 나옴(10-26). 나팔 그림의 선·주름을 그대로 두고 폭만 무릎 폭으로 맞춤
import sys
from PIL import Image
import numpy as np, scipy.ndimage as nd

base_p, fill_p, out_p = sys.argv[1:4]
base = Image.open(base_p).convert('RGB')
W, H = base.size
b = np.array(base).astype(float)
f = np.array(Image.open(fill_p).convert('RGB').resize((W, H), Image.LANCZOS)).astype(float)
red = (f[..., 0] - np.maximum(f[..., 1], f[..., 2])) > 40
# 원래 맨다리 윤곽: 누른 바지가 이걸 다 덮어야 살이 안 삐져나옴(1차에 정강이 안쪽 비침, 10-26)
skin = nd.binary_fill_holes(nd.binary_closing((765 - b.sum(2)) > 40, iterations=3))
cloth = nd.binary_dilation(red, iterations=3)  # 바깥 테두리 선까지
out = f.copy()

for lo, hi in ((0, W // 2), (W // 2, W)):
    span = {}
    for y in range(700, H):
        xs = np.nonzero(cloth[y, lo:hi])[0]
        if len(xs) > 20:
            span[y] = (lo + xs[0], lo + xs[-1])
    ys = sorted(span)
    wid = nd.uniform_filter1d(np.array([span[y][1] - span[y][0] for y in ys], float), 15)
    cand = [i for i, y in enumerate(ys) if 880 <= y <= 1150]
    knee = cand[int(np.argmin(wid[cand]))]
    tw = wid[knee]
    print('다리', lo, '무릎 y', ys[knee], '폭', int(tw), '밑단 최대폭', int(wid[knee:].max()))
    for y in ys[knee:]:
        L, R = span[y]
        w = R - L
        if w <= tw:
            continue
        c = (L + R) / 2
        nL, nR = int(round(c - tw / 2)), int(round(c + tw / 2))
        sx = np.nonzero(skin[y, L:R + 1])[0]
        if len(sx):
            sL, sR = L + sx[0] - 4, L + sx[-1] + 4
            if sL < nL: nL, nR = sL, sL + (nR - nL)
            if sR > nR: nR = max(sR, nR); nL = min(nL, nR - int(tw))
        out[y, L:R + 1] = b[y, L:R + 1]  # 비는 곳은 원래 몸 그림
        src = np.linspace(L, R, nR - nL + 1)
        for ch in range(3):
            out[y, nL:nR + 1, ch] = np.interp(src, np.arange(W), f[y, :, ch])

Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(out_p)
print('ok', out_p)
