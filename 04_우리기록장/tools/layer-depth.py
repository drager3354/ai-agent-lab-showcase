# 얇아 보이는 겉옷 레이어에 두께감을 준다: 명암 키우기 + 테두리 안쪽 어둡게 + 몸 위 그림자(검정이라 앱의 색 곱하기에도 그대로)
# 사용: python layer-depth.py 레이어.png 새레이어.png [명암배수=2.2] [그림자진하기=0.4]
import sys
from PIL import Image
import numpy as np, scipy.ndimage as nd

src, out = sys.argv[1:3]
k = float(sys.argv[3]) if len(sys.argv) > 3 else 2.2
sh = float(sys.argv[4]) if len(sys.argv) > 4 else 0.4
L = np.array(Image.open(src).convert('RGBA')).astype(float)
a = L[..., 3] / 255
cloth = a > 0.5
g = L[..., 0] / 255

# 명암: 큰 주름(흐린 밝기)만 키우고 잔 질감은 그대로
big = nd.gaussian_filter(g, 6)
m = np.median(g[cloth])
g2 = g + (big - m) * (k - 1)
# 두께: 옷 테두리 안쪽 몇 픽셀을 어둡게(옷깃·앞여밈·밑단 끝이 접혀 보이게)
d = nd.distance_transform_edt(cloth)
g2 *= 1 - 0.35 * np.exp(-d / 4)
g2 = np.clip(g2, 0, 1)

# 그림자: 옷 모양을 흐려 아래·안쪽으로 밀어 옷 밖(몸 위)에만
blur = nd.gaussian_filter(cloth.astype(float), 10)
shadow = np.roll(blur, (10, 0), (0, 1)) * sh * (~cloth)

o = np.zeros_like(L)
o[..., :3] = (g2 * 255)[..., None] * cloth[..., None]
o[..., 3] = np.where(cloth, L[..., 3], shadow * 255)
Image.fromarray(o.astype('uint8')).save(out)
