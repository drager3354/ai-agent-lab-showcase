"""사람 몸 그림(design/v9_사람/human_base2.png)의 실루엣을 본떠 옷 레이어를 코드로 직접 그리는 도구(코덱스 이미지가 안 될 때·몸에 정확히 맞춰야 할 때).

사용 (프로젝트 폴더에서):  python -I -X utf8 tools/draw-clothes.py hoodie [longsleeve ...]
 - 결과: design/v9_사람/layers/top_<이름>.png (1024x1536 투명 PNG, 흰 옷 + 그늘·윤곽선. 앱이 곱하기로 색칠함)
 - 몸의 높이별 폭(2026-10-26 실측): 목 y180~230(x457~544), 어깨 y240~300(x317~684), 팔은 y450부터 몸통에서 떨어짐,
   손목 y≈780, 엉덩이 y≈700~720(몸통 x363~640)
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, binary_closing

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
V9 = os.path.join(ROOT, 'design', 'v9_사람')
W, H = 1024, 1536
OUTLINE = (72, 72, 80)

sys.path.insert(0, HERE)


def body_mask():
    """build-genie.py 의 cut_background 로 몸 그림에서 배경을 걷어 낸 실루엣(참/거짓 배열)."""
    src = open(os.path.join(HERE, 'build-genie.py'), encoding='utf-8').read().split('\ndef main')[0]
    ns = {'__file__': os.path.join(HERE, 'build-genie.py'), 'sys': sys}
    exec(src, ns)
    im = ns['cut_background'](Image.open(os.path.join(V9, 'human_base2.png')).convert('RGBA'))
    return np.array(im.getchannel('A')) > 40


def grow(mask, r):
    return distance_transform_edt(~mask) <= r


def smooth(mask, blur=2.0):
    im = Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(blur))
    return np.array(im) > 128


def top(kind):
    body = body_mask()
    yy, xx = np.mgrid[0:H, 0:W]
    hem, cuff = (774, 790) if kind == 'hoodie' else (742, 790)
    torso = body & (yy >= 236) & (yy <= hem)
    torso &= ~((yy > 480) & ((xx < 350) | (xx > 676)))   # y480 아래의 바깥쪽은 팔이므로 따로
    arm_l = body & (yy >= 236) & (yy <= cuff) & (xx < 352) & (yy > 440)
    arm_r = body & (yy >= 236) & (yy <= cuff) & (xx > 674) & (yy > 440)
    shoulders = body & (yy >= 236) & (yy <= 480)   # 어깨~위팔은 몸통과 한 덩어리
    r_t, r_a = (13, 11) if kind == 'hoodie' else (8, 7)
    m = grow(torso | shoulders, r_t) | grow(arm_l | arm_r, r_a)
    m &= (yy >= 236)
    m &= ~((yy > hem) & (xx > 352) & (xx < 672))                  # 밑단 아래는 몸통 부분 자름
    m &= ~((yy > cuff))                                           # 소매 끝
    # 몸통 밑단 자르기: 팔(소매) 쪽은 cuff 까지, 몸통은 hem 까지
    m &= ~((yy > hem) & (xx >= 352) & (xx <= 672))
    m = binary_closing(m, iterations=3)
    from scipy.ndimage import label
    inv, n = label(~m)
    for i in range(1, n + 1):
        comp = inv == i
        if comp.sum() < 4000 and not comp[0].any() and not comp[-1].any(): m |= comp   # 겨드랑이의 작은 구멍 메움
    # 목둘레: 맨살 목이 보이도록 파냄
    neck = Image.new('L', (W, H), 0); d = ImageDraw.Draw(neck)
    if kind == 'hoodie':
        d.ellipse((512 - 46, 150, 512 + 46, 292), fill=255)
    else:
        d.ellipse((512 - 50, 150, 512 + 50, 284), fill=255)
    m &= ~(np.array(neck) > 0)
    if kind == 'hoodie':
        ring = Image.new('L', (W, H), 0); d = ImageDraw.Draw(ring)
        d.ellipse((512 - 84, 214, 512 + 84, 322), fill=255)      # 내려 입은 모자(목 뒤 두툼한 고리)
        ring = np.array(ring) > 0
        ring &= ~(np.array(neck) > 0)
        ring &= (yy < 300)
        m |= ring
    m = smooth(m, 2.2)

    # ---- 색(밝기): 흰 바탕 + 가장자리·안쪽 그늘 ----
    dist = distance_transform_edt(m)
    v = 252 - 38 * np.clip(1 - dist / 22.0, 0, 1) ** 1.6
    # 가슴·배에 완만한 세로 그늘, 옆구리 쪽 약간 어둡게
    cx = (xx - 512) / 160.0
    v -= 14 * np.clip(np.abs(cx) - 0.55, 0, 1)
    # 주름: 가로로 완만하게 휜 그늘 몇 줄
    for (y0, amp, w_, dk) in ((430, 10, 130, 9), (530, 14, 150, 10), (640, 12, 140, 9)):
        wave = y0 + amp * np.sin((xx - 512) / 52.0)
        v -= dk * np.exp(-((yy - wave) / 6.0) ** 2) * (np.abs(xx - 512) < w_)
    img = np.stack([v, v, v + 3], axis=2).clip(0, 255)

    rgba = Image.fromarray(img.astype('uint8')).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)

    # 골지(밑단·소매 끝): 어두운 세로줄
    def rib(x0, x1, y0, y1):
        for x in range(x0, x1, 7):
            d.line((x, y0, x, y1), fill=(150, 150, 158, 200), width=2)
        d.line((x0, y0, x1, y0), fill=OUTLINE + (230,), width=2)
    if kind == 'hoodie':
        rib(352, 672, hem - 22, hem)
    rib(268, 352, cuff - 20, cuff)
    rib(672, 758, cuff - 20, cuff)
    if kind == 'hoodie':
        # 앞주머니(캥거루) + 끈
        pts = [(412, 606), (612, 606), (642, hem - 34), (382, hem - 34)]
        d.polygon(pts, outline=OUTLINE + (255,))
        d.line(pts + [pts[0]], fill=OUTLINE + (255,), width=2)
        for x in (492, 532):
            d.line((x, 262, x - 3, 400), fill=(120, 120, 128, 255), width=3)
            d.ellipse((x - 5, 396, x + 1, 410), fill=(110, 110, 118, 255))
        d.arc((512 - 84, 214, 512 + 84, 322), 200, 340, fill=OUTLINE + (255,), width=2)
    rgba.alpha_composite(ov)
    # 몸통과 소매 사이 솔기(겨드랑이 아래로 내려오는 선)
    ov2 = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d2 = ImageDraw.Draw(ov2)
    d2.line((372, 300, 366, 470, 372, 640), fill=(120, 120, 128, 140), width=2)
    d2.line((652, 300, 658, 470, 652, 640), fill=(120, 120, 128, 140), width=2)
    rgba.alpha_composite(ov2)

    # 윤곽선: 마스크 테두리
    edge = m & ~(distance_transform_edt(m) > 2.2)
    line = np.zeros((H, W, 4), 'uint8'); line[edge] = OUTLINE + (255,)
    rgba.alpha_composite(Image.fromarray(line))
    al = Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
    rgba.putalpha(al)
    return rgba


def main():
    for kind in sys.argv[1:] or ['hoodie']:
        out = top(kind)
        dest = os.path.join(V9, 'layers', 'top_' + kind + '.png')
        out.save(dest)
        print('저장', dest)


main()
