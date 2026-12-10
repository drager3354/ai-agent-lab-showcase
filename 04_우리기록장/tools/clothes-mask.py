# 사람 몸 그림에서 옷 종류별 인페인팅 마스크를 만든다(흰 = 다시 그릴 곳)
# 사용: python clothes-mask.py 몸.png 종류(shorts|pants|shoes) 여유px 마스크.png [밑단y]
# 좌표는 human_base2.png(1024x1536) 기준: 허리 640, 팔·손은 x<350 또는 x>655
import sys
from PIL import Image
import numpy as np, scipy.ndimage as nd

base_p, kind, margin, out_p = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
b = np.array(Image.open(base_p).convert('RGB')).astype(int)
H, W = b.shape[:2]
sil = nd.binary_fill_holes(nd.binary_closing((765 - b.sum(2)) > 40, iterations=3))
yy, xx = np.mgrid[:H, :W]

WAIST, ARM_L, ARM_R = 640, 350, 655
bottom = int(sys.argv[5]) if len(sys.argv) > 5 else {'shorts': 930, 'pants': 1375, 'shoes': 1330}[kind]  # 반바지 930=허벅지 중간(짧아 보임, 10-26), 무릎 바로 위≈1010
HAND_END = 870
legs = sil & (yy >= WAIST) & (yy <= bottom) & (((xx > ARM_L) & (xx < ARM_R)) | (yy > HAND_END))
m = nd.binary_dilation(legs, iterations=margin)
# 위로 20px 더: 바지 허리가 원래 흰 속옷 띠를 덮게(긴바지 1차에 띠가 비침, 10-26)
m &= (yy >= WAIST - 20) & (yy <= bottom + margin // 2)
# 팔·손은 그대로 둠
arms = sil & ((xx <= ARM_L) | (xx >= ARM_R)) & (yy > 500) & (yy <= HAND_END)
m &= ~nd.binary_dilation(arms, iterations=4)
if kind == 'pants' and margin >= 60:
    # 통 넓은 바지: 다리 모양 대신 허리→밑단 곧은 통 두 개(다리 따라 넓히면 스키니가 됨, 10-26)
    from PIL import ImageDraw
    poly = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(poly)
    w = margin - 60
    # 밑단 폭 = 허벅지 폭(밑단을 넓히면 나팔바지가 됨, 10-26)
    d.polygon([(355 - w, WAIST - 20), (512, WAIST - 20), (500, 780), (492, 1400), (368 - w, 1400)], fill=255)
    d.polygon([(512, WAIST - 20), (655 + w, WAIST - 20), (672 + w, 1400), (528, 1400), (520, 780)], fill=255)
    m = (np.array(poly) > 0) | nd.binary_dilation(legs, iterations=10)
    m &= ~nd.binary_dilation(arms, iterations=4)
if kind == 'shoes':
    # 신발: 발목(≈1345)~발끝(≈1485) 발 모양을 여유만큼 넓힘, 밑창 두께로 아래는 끝까지. 밑단y = 신발 윗선(10-26)
    m = nd.binary_dilation(sil & (yy >= bottom), iterations=margin) & (yy >= bottom - margin // 2)
Image.fromarray((m * 255).astype(np.uint8), 'L').save(out_p)
print('ok', kind, int(m.sum()))
