# 인페인팅 결과(빨간 옷)에서 옷만 오려 흰 레이어로 만든다
# 사용: python clothes-layer.py 몸.png 마스크.png 빨간옷.png 레이어.png [확인그림.png]
import sys, os
from PIL import Image
import numpy as np, scipy.ndimage as nd

base_p, mask_p, fill_p, out_p = sys.argv[1:5]
view_p = sys.argv[5] if len(sys.argv) > 5 else None
base = Image.open(base_p).convert('RGB')
W, H = base.size
b = np.array(base).astype(float)
f = np.array(Image.open(fill_p).convert('RGB').resize((W, H), Image.LANCZOS)).astype(float)
m = np.array(Image.open(mask_p).convert('L')) > 127

r, g, bl = f[..., 0], f[..., 1], f[..., 2]
redness = r - np.maximum(g, bl)
# 비율 조건: 옷 아래 다리 그늘(분홍)이 옷으로 잡히지 않게
red = (redness > 30) & (r > 45) & (redness > 0.35 * r)
red &= nd.binary_dilation(m, iterations=4)
cloth = nd.binary_closing(red, iterations=2)
cloth = nd.binary_fill_holes(cloth)
# 작은 조각 버림
lab, n = nd.label(cloth)
if n:
    sizes = nd.sum(cloth, lab, range(1, n + 1))
    cloth = np.isin(lab, 1 + np.where(sizes >= 400)[0])
cloth = nd.binary_opening(cloth, iterations=1)

# 밝기: 빨강 채널을 옷 안 70% 값으로 나눔(흰 옷이 회색이 되지 않게)
ref = np.percentile(r[cloth], 70) if cloth.any() else 255
shade = np.clip(r / ref, 0, 1) ** 0.7

# AI가 몸을 옮겨 그려 옷 밖으로 원래 몸이 드러나는 곳(마스크 안) → 옷을 넓혀 덮음
sil = nd.binary_fill_holes(nd.binary_closing((765 - b.sum(2)) > 40, iterations=3))
fsil = nd.binary_fill_holes(nd.binary_closing((765 - f.sum(2)) > 40, iterations=3))
# 피부색(분홍기)만 — 흰 민소매 옆선까지 덮으면 허리에 혹이 생김(반바지, 10-26)
skin = (b[..., 0] - b[..., 2]) > 10
leak = m & sil & ~fsil & ~cloth & skin
lab, n = nd.label(leak)
if n:
    touch = np.unique(lab[nd.binary_dilation(cloth, iterations=2) & leak])
    leak = np.isin(lab, touch[touch > 0])
print('ok', W, H, 'cloth', int(cloth.sum()), 'leak', int(leak.sum()))
orig = cloth.copy()
cloth = cloth | nd.binary_dilation(leak, iterations=3) & m
# 넓힌 윤곽을 둥글게: 흐린 뒤 반으로 자름(원래 옷 영역은 유지)
cloth = (nd.gaussian_filter(cloth.astype(float), 4) > 0.5) | orig
cloth = nd.binary_fill_holes(cloth)
new = cloth & ~orig
if new.any():
    # 넓힌 곳은 주변 원래 옷 밝기의 흐린 평균(가장 가까운 픽셀 복사는 줄무늬가 생김, 긴바지 10-26)
    o = orig.astype(float)
    near = nd.gaussian_filter(shade * o, 8) / np.maximum(nd.gaussian_filter(o, 8), 1e-3)
    _, idx = nd.distance_transform_edt(~orig, return_indices=True)
    far = nd.gaussian_filter(o, 8) < 0.02
    near = np.where(far, nd.gaussian_filter(shade, 3)[idx[0], idx[1]], near)
    shade = np.where(new, np.minimum(near, 0.97), shade)
    # 넓힌 곳 옆의 원래 윤곽선(겹선)을 지움
    seam = nd.binary_dilation(new, iterations=5) & orig
    shade = np.where(seam, nd.median_filter(shade, 11), shade)
# 가장자리 얼룩 점 지우기 + 테두리 선 다시 그리기(RIM=1일 때만 — 긴팔에서 목둘레 골지를 뭉개서 기본 끔, 10-26)
if os.environ.get('RIM') == '1':
    rim = cloth & ~nd.binary_erosion(cloth, iterations=5)
    shade = np.where(rim, np.maximum(shade, nd.median_filter(shade, 7)), shade)
    edge = cloth & ~nd.binary_erosion(cloth, iterations=2)
    shade = np.where(edge, 0.5, shade)
alpha = np.clip(nd.gaussian_filter(cloth.astype(float), 0.7) * 1.15, 0, 1)
alpha[alpha < 0.05] = 0
lay = np.zeros((H, W, 4), np.uint8)
lay[..., :3] = (shade * 255)[..., None].astype(np.uint8)
lay[..., 3] = (alpha * 255).astype(np.uint8)
Image.fromarray(lay, 'RGBA').save(out_p)

if view_p:
    tiles = []
    for tint in [(245, 245, 245), (60, 90, 170), (55, 55, 60)]:
        c = shade[..., None] * np.array(tint, float)
        a = alpha[..., None]
        tiles.append(b * (1 - a) + c * a)
    v = np.concatenate(tiles, 1).clip(0, 255).astype(np.uint8)
    Image.fromarray(v).resize((W * 3 // 2, H // 2), Image.LANCZOS).save(view_p)
