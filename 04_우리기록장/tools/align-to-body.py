# 코덱스가 편집한 그림을 원래 몸 그림에 정렬한다(다리 부분 ECC, 이동·확대 소량 보정). 10-27 신발 시험: 보정량 2px 미만
# ⚠ cv2.imread는 한글 경로를 못 읽음(None) → 몸·마스크는 영문 경로(예: scratchpad) 사본으로 넘길 것
# 사용: python align-to-body.py 몸.png 마스크.png 코덱스결과.png 정렬결과.png
import sys, numpy as np, cv2
from PIL import Image
body, mask, out, dst = sys.argv[1:5]
a = cv2.imread(body, 0); b = cv2.imread(out, 0)
b = cv2.resize(b, (a.shape[1], a.shape[0]))
y0 = np.where(np.array(Image.open(mask).convert('L')) > 127)[0].min()
roi = np.zeros_like(a, dtype=np.uint8); roi[max(0, y0 - 350):y0 - 10, :] = 255   # 마스크 바로 위 다리만 기준
w = np.eye(2, 3, dtype=np.float32)
cc, w = cv2.findTransformECC(a.astype(np.float32), b.astype(np.float32), w, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), roi, 5)
c = cv2.resize(cv2.imread(out), (a.shape[1], a.shape[0]))
cv2.imwrite(dst, cv2.warpAffine(c, w, (a.shape[1], a.shape[0]), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderValue=(255, 255, 255)))
print('cc', round(float(cc), 3), 'shift', round(float(w[0, 2]), 1), round(float(w[1, 2]), 1))
