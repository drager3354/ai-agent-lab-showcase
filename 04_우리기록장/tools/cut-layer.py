# 확정한 옷 레이어를 마스크 모양으로 잘라 짧은 옷을 만든다(AI 호출 없음): 긴바지→반바지, 긴팔→반팔
# 사용: python cut-layer.py 몸.png 레이어.png 마스크.png 결과.png [확인그림.png]
# 이유: 허깅페이스 무료 한도로 새로 못 그릴 때(10-27). 사용자가 고른 천·주름을 그대로 두고 길이만 줄임, 잘린 곳에 밑단 선
import sys
from PIL import Image
import numpy as np, scipy.ndimage as nd

base_p, lay_p, mask_p, out_p = sys.argv[1:5]
view_p = sys.argv[5] if len(sys.argv) > 5 else None
b = np.array(Image.open(base_p).convert('RGB')).astype(float)
L = np.array(Image.open(lay_p).convert('RGBA')).astype(float)
H, W = L.shape[:2]
m = np.array(Image.open(mask_p).convert('L')) > 127

shade = L[..., 0] / 255
old = L[..., 3] > 127
cloth = old & m
# 새로 잘린 가장자리 = 새 옷의 테두리 중 원래 옷 안쪽이던 곳(원래 윤곽선은 그대로 둠)
inner_old = nd.binary_erosion(old, iterations=3)
edge = cloth & ~nd.binary_erosion(cloth, iterations=3) & inner_old
cut = cloth & ~nd.binary_erosion(cloth, iterations=14) & nd.binary_dilation(edge, iterations=14)
fold = cut & ~nd.binary_erosion(cloth, iterations=11) & nd.binary_erosion(cloth, iterations=9)
line = np.percentile(shade[old], 1)  # 레이어 안의 가장 진한 선 밝기(≈0.68)
shade = np.where(fold, np.minimum(shade, 0.88), shade)   # 접어 박은 밑단 단
shade = np.where(edge, line, shade)                        # 잘린 끝 선

alpha = L[..., 3] / 255 * m
soft = np.clip(nd.gaussian_filter(cloth.astype(float), 0.7) * 1.15, 0, 1)
alpha = np.where(nd.binary_dilation(edge, iterations=2), np.minimum(alpha, soft), alpha)
alpha[alpha < 0.05] = 0
out = np.zeros((H, W, 4), np.uint8)
out[..., :3] = (np.clip(shade, 0, 1) * 255)[..., None].astype(np.uint8)
out[..., 3] = (alpha * 255).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(out_p)

if view_p:
    tiles = []
    for tint in [(245, 245, 245), (60, 90, 170), (55, 55, 60)]:
        c = shade[..., None] * np.array(tint, float)
        a = alpha[..., None]
        tiles.append(b * (1 - a) + c * a)
    v = np.concatenate(tiles, 1).clip(0, 255).astype(np.uint8)
    Image.fromarray(v).resize((W * 3 // 2, H // 2), Image.LANCZOS).save(view_p)
