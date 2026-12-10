# 긴팔 마스크에서 소매를 잘라 반팔 마스크를 만든다(흰 = 다시 그릴 곳)
# 사용: python mask-cut-sleeves.py 긴팔마스크.png 소매끝y(0=안 자름) 마스크.png [collar]
# collar: 남방 깃·후드티 모자가 들어가게 목둘레를 위로 넓힘(턱 끝≈205, 목 x 460~555)
# 좌표는 human_base2.png(1024x1536) 기준: 몸통은 x 372~640, 그 밖은 팔(10-26 겹쳐 보고 정함)
import sys
from PIL import Image
import numpy as np

src, cut_y, out_p = sys.argv[1], int(sys.argv[2]), sys.argv[3]
m = np.array(Image.open(src).convert('L')) > 127
yy, xx = np.mgrid[:m.shape[0], :m.shape[1]]
TORSO_L, TORSO_R = 372, 640
if cut_y:
    m &= ~((yy > cut_y) & ((xx < TORSO_L) | (xx > TORSO_R)))
if len(sys.argv) > 4 and sys.argv[4] == 'collar':
    neck = (yy >= 195) & (yy < 240) & (xx >= 405) & (xx <= 610)
    face = (yy < 212) & (xx >= 462) & (xx <= 552)  # 턱은 남김
    m |= neck & ~face
Image.fromarray((m * 255).astype(np.uint8), 'L').save(out_p)
print('ok', int(m.sum()))
