# 이미 만든 옷 레이어는 그대로 두고, 옷 가장자리 밖으로 보이는 원래 살만 메운다(어깨·위팔)
# 사용: python layer-cover-skin.py 몸.png 레이어.png 결과.png
# 이유: 오리기를 다시 하면 목둘레 골지 등 사용자가 고른 결과가 바뀜(긴팔 loose3, 10-26)
import sys
from PIL import Image
import numpy as np, scipy.ndimage as nd

base_p, lay_p, out_p = sys.argv[1:4]
b = np.array(Image.open(base_p).convert('RGB')).astype(float)
lay = np.array(Image.open(lay_p).convert('RGBA')).astype(float)
H, W = b.shape[:2]
alpha = lay[..., 3] / 255
shade = lay[..., 0] / 255
orig = alpha > 0.5
sil = nd.binary_fill_holes(nd.binary_closing((765 - b.sum(2)) > 40, iterations=3))
skin = (b[..., 0] - b[..., 2]) > 10
yy, xx = np.mgrid[:H, :W]
side = ((xx < 410) | (xx > 595)) & (yy > 250) & (yy < 640)  # 목·손은 안 덮음
leak = sil & skin & ~orig & side & nd.binary_dilation(orig, iterations=12)
lab, n = nd.label(leak)
if n:
    touch = np.unique(lab[nd.binary_dilation(orig, iterations=2) & leak])
    leak = np.isin(lab, touch[touch > 0])
cloth = orig | (nd.binary_dilation(leak, iterations=2) & side)
cloth = (nd.gaussian_filter(cloth.astype(float), 3) > 0.5) | orig
new = cloth & ~orig
print('메운 픽셀', int(new.sum()))
# 메운 곳 밝기 = 주변 옷 밝기 흐린 평균, 바깥 테두리 선은 원래 옷 선 어두기
# 원래 옷 테두리 선(어두운 가장자리)은 빼고 안쪽 밝기만 평균
o = nd.binary_erosion(orig, iterations=4).astype(float)
near = nd.gaussian_filter(shade * o, 8) / np.maximum(nd.gaussian_filter(o, 8), 1e-3)
# 메운 곳 + 그 옆 원래 테두리 선(겹선)을 주변 밝기로
seam = new | (nd.binary_dilation(new, iterations=4) & orig & ~nd.binary_erosion(orig, iterations=5))
shade = np.where(seam, np.clip(near, 0.5, 0.97), shade)
nedge = cloth & ~nd.binary_erosion(cloth, iterations=2) & nd.binary_dilation(new, iterations=2)
shade = np.where(nedge, np.minimum(shade, 0.45), shade)
a2 = np.where(new, np.clip(nd.gaussian_filter(cloth.astype(float), 0.7) * 1.15, 0, 1), alpha)
a2 = np.where(seam & ~new, 1.0, a2)  # 옛 가장자리 반투명 픽셀 사이로 살 선이 비침
out = np.zeros((H, W, 4), np.uint8)
out[..., :3] = (shade * 255)[..., None].astype(np.uint8)
out[..., 3] = (a2 * 255).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(out_p)
