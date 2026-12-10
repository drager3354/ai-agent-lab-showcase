"""지니(사람 아바타) 그림을 줄여서 src/Index.html 의 GENIE 블록으로 넣는 도구.

사용 (프로젝트 폴더에서):  python -I -X utf8 tools/build-genie.py
 - design/v9_사람/human_base2.png(몸)+mini_fox.png 와 design/v10_인페인팅/layer_*.png(옷 15종, 같은 1024x1536 투명 PNG)를 읽어
   512x768 WebP 로 줄이고(옷 한 장 약 수십 KB), Index.html 의  /*GENIE:BEGIN*/ ... /*GENIE:END*/  사이를 자동으로 다시 쓴다(손으로 고치지 말 것).
 - 앱은 옷을 '흰 옷 그림 + 같은 모양으로 오려 낸 색 막을 곱하기(mix-blend-mode: multiply)'로 칠한다. 재질 무늬(데님 등)는 같은 막 위의 CSS 그라디언트.
 - 그림은 web/genie/<id>.<해시>.webp 로 저장(Firebase에 올림: 이 폴더에서 `npx firebase-tools@latest deploy --only hosting --project hebron-shop`)하고, CSS 변수(--u)에는 주소만 넣어 클래스(.gu-<id>)로 재사용 → 옷장 카드가 몇 벌이어도 늘지 않는다.
   ⚠ 그림을 화면 파일에 base64로 직접 넣지 말 것: 한 줄 288KB가 되어 구글 서버가 가공하다 코드를 망가뜨림(2026-10-22 /dev 문법 오류 사고)
 - GAS가 문자열 속 // 를 주석으로 오해하므로 출력의 //, </ 앞에 역슬래시를 붙여 바꾼다(BS 변수).
 - 같은 크기 규칙: 옷 그림은 몸 그림과 같은 캔버스에 같은 위치로 그려져 있어야 한다(codex-image.sh로 몸 그림을 기준으로 시켜서 만듦).
"""
import hashlib
import io
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASCOT = os.path.join(ROOT, 'design', 'mascot')   # 얼굴 아이콘·맨 위 로고 원본
V9 = os.path.join(ROOT, 'design', 'v9_사람')   # 사람 몸(human_base2.png)+꼬맹이 여우(mini_fox.png)
V10 = os.path.join(ROOT, 'design', 'v10_인페인팅')   # 사람 옷(인페인팅으로 확정한 레이어). 앱 옷 id → 이 폴더의 (레이어, 신을 때 지울 맨발 마스크)
HUMAN_LAYERS = {
    'top_tee': ('layer_tee2', None), 'top_longsleeve': ('layer_loose5', None), 'top_hoodie': ('layer_hoodie', None), 'top_shirt': ('layer_shirt', None),
    'bottom_long': ('layer_pants5', None), 'bottom_short': ('layer_shorts2', None),
    'outer_coat': ('layer_coat5d', None), 'outer_windbreaker': ('layer_windbreaker', None), 'outer_jacket': ('layer_jacket', None), 'outer_knit': ('layer_knit', None),
    'shoes_sneakers': ('layer_shoes_full', 'hide_shoes'), 'shoes_loafers': ('layer_loafers', 'hide_loafers'), 'shoes_sandals': ('layer_sandals', 'hide_sandals'),
    'shoes_boots': ('layer_boots', 'hide_boots'), 'shoes_slippers': ('layer_slippers', 'hide_slippers'),
}
INDEX = os.path.join(ROOT, 'src', 'Index.html')
W, H = 512, 768
TYPE_OF = {'top': '상의', 'bottom': '하의', 'outer': '아우터', 'shoes': '신발'}
ORDER = ['shoes', 'bottom', 'top', 'outer']   # 몸 위에 겹치는 순서(앱 JS와 같게)


GENIE_BASE = 'https://woori-gilokjang.web.app/genie/'   # 그림 파일을 올리는 Firebase 사이트(web/genie/) — 화면(Index.html)에는 주소만 넣는다
OUT_DIR = os.path.join(ROOT, 'web', 'genie')


def save_webp(img, name):
    """WebP 로 저장하고 (주소, 바이트) 돌려줌. 파일 이름에 내용 해시를 넣어 그림이 바뀌면 주소도 바뀜 → 오래 캐시해도 안전."""
    buf = io.BytesIO()
    img.save(buf, 'WEBP', quality=80, method=6)
    data = buf.getvalue()
    fn = '%s.%s.webp' % (name, hashlib.sha1(data).hexdigest()[:8])
    open(os.path.join(OUT_DIR, fn), 'wb').write(data)
    return GENIE_BASE + fn, len(data)


def cut_background(im):
    """몸 그림의 흰 배경을 투명하게: 가장자리와 이어진 '거의 순백' 칸만 지운다(꼬리 끝·가슴의 크림색 털은 순백이 아니라 남음)."""
    from PIL import ImageDraw, ImageFilter
    w, h = im.size
    rgb = im.convert('RGB')
    key = Image.new('RGB', (w, h), (255, 0, 255))
    px, kp = rgb.load(), key.load()
    near = lambda c: min(c) >= 247 and max(c) - min(c) <= 5
    mask = Image.new('L', (w, h), 0)
    mp = mask.load()
    for y in range(h):
        for x in range(w):
            if near(px[x, y]): mp[x, y] = 255
    # 가장자리와 이어진 흰 영역만 남기기(바깥 배경)
    flood = Image.new('L', (w + 2, h + 2), 0)
    flood.paste(mask, (1, 1))
    for seed in [(1, 1), (w, 1), (1, h), (w, h)]:
        if flood.getpixel(seed) == 255:
            ImageDraw.floodfill(flood, seed, 128)
    outside = flood.crop((1, 1, w + 1, h + 1)).point(lambda v: 255 if v == 128 else 0)
    outside = outside.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))   # 털끝 흰 테두리를 살짝 먹고 부드럽게
    alpha = im.getchannel('A')
    inv = outside.point(lambda v: 255 - v)
    from PIL import ImageChops
    im.putalpha(ImageChops.multiply(alpha, inv))
    return im


def main():
    base = cut_background(Image.open(os.path.join(V9, 'human_base2.png')).convert('RGBA'))
    fox = Image.open(os.path.join(V9, 'mini_fox.png')).convert('RGBA')   # 꼬맹이 여우 동행: 몸 그림 오른쪽 아래에 같이 구움(옷 레이어는 그 자리를 안 덮음)
    fox = cut_background(fox)
    bb = fox.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox(); fox = fox.crop(bb)
    k = 250 / fox.width; fox = fox.resize((250, round(fox.height * k)), Image.LANCZOS)
    base.alpha_composite(fox, (base.width - fox.width - 40, base.height - fox.height - 40))
    full = base.size
    layers = sorted(HUMAN_LAYERS)
    os.makedirs(OUT_DIR, exist_ok=True)
    css = ['.gl{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}'
           '.gb{background-repeat:no-repeat;background-size:100% 100%;background-image:var(--u)}'
           '.gm{-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-image:var(--u);mask-image:var(--u)}']
    total = 0
    url, n = save_webp(base.resize((W, H), Image.LANCZOS), 'base'); total += n
    css.append('.gu-base{--u:url(%s)}' % url)
    css.append('.gh{-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-image:var(--m);mask-image:var(--m)}')
    import numpy as np
    union = {}
    for name in layers:
        im = Image.open(os.path.join(V10, HUMAN_LAYERS[name][0] + '.png')).convert('RGBA')
        if im.size != full:
            raise SystemExit('%s 크기가 몸 그림과 다름: %s != %s' % (name, im.size, full))
        small = im.resize((W, H), Image.LANCZOS)
        url, n = save_webp(small, name); total += n
        css.append('.gu-%s{--u:url(%s)}' % (name, url))
        if HUMAN_LAYERS[name][1]:   # 신발을 신으면 몸 그림의 맨발을 지움: 지울 곳만 투명한 마스크를 몸 그림(.gu-base)에 씌움(.gh-<신발id>)
            hide = np.array(Image.open(os.path.join(V10, HUMAN_LAYERS[name][1] + '.png')).convert('L')) > 127
            keep = Image.fromarray(np.where(hide, 0, 255).astype('uint8')).resize((W, H), Image.LANCZOS)
            url, n = save_webp(keep, 'k_' + name[6:]); total += n
            css.append('.gh-%s{--m:url(%s)}' % (name, url))
        kind = name.split('_')[0]
        bb = small.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
        if bb:
            u = union.get(kind)
            union[kind] = bb if not u else (min(u[0], bb[0]), min(u[1], bb[1]), max(u[2], bb[2]), max(u[3], bb[3]))
    # 앱 안의 작은 얼굴 아이콘(맨 위 로고·글쓴이 표시): design/mascot/{fox,bunny}_face.png → 배경 제거·정사각 → 128px
    css.append('.cface{display:block;width:100%;height:100%;border-radius:9999px;background-color:#e9eefb;background-repeat:no-repeat;background-position:center;background-size:90%;background-image:var(--u)}')
    for who in ('fox', 'bunny'):
        fp = os.path.join(MASCOT, who + '_face.png')
        if not os.path.exists(fp):
            continue
        im = cut_background(Image.open(fp).convert('RGBA'))
        bb = im.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
        if bb:
            im = im.crop(bb)
        side = max(im.size)
        sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        url, n = save_webp(sq.resize((128, 128), Image.LANCZOS), 'face_' + who); total += n
        css.append('.gu-face_%s{--u:url(%s)}' % (who, url))
    # 맨 위 로고: 여우+토끼가 같이 있는 그림(design/mascot/pair.png) → 배경 제거·잘라내기·가로 180px
    pp = os.path.join(MASCOT, 'pair.png')
    if os.path.exists(pp):
        im = cut_background(Image.open(pp).convert('RGBA'))
        bb = im.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
        if bb:
            im = im.crop(bb)
        h = round(180 * im.height / im.width)
        url, n = save_webp(im.resize((180, h), Image.LANCZOS), 'pair'); total += n
        css.append('.gu-pair{--u:url(%s)}' % url)
        css.append('.cpair{display:block;width:100%;height:100%;background-repeat:no-repeat;background-position:center;background-size:contain;background-image:var(--u)}')
    # 재질 무늬(아우터 전용): 같은 막 위에 깔리는 어두운 반투명 무늬(곱하기라 밝은 곳은 그대로, 어두운 줄만 남음)
    css.append('.gx-thin{background-image:repeating-linear-gradient(135deg,rgba(70,50,30,.10) 0 1px,transparent 1px 7px)}')
    css.append('.gx-cotton{background-image:radial-gradient(rgba(70,50,30,.20) 0.9px,transparent 1.3px);background-size:6px 6px}')
    css.append('.gx-denim{background-image:repeating-linear-gradient(45deg,rgba(25,40,80,.22) 0 1.4px,transparent 1.4px 4px)}')
    css.append('.gx-knit{background-image:repeating-linear-gradient(90deg,rgba(60,40,25,.22) 0 1.6px,transparent 1.6px 5px)}')
    css.append('.gx-wool{background-image:radial-gradient(rgba(70,50,30,.26) 0.8px,transparent 1.2px),radial-gradient(rgba(70,50,30,.18) 0.7px,transparent 1.1px);background-size:5px 5px,7px 7px;background-position:0 0,2px 3px}')
    # 카드용 잘라보기: 종류별 옷이 차지하는 영역을 정사각형(여유 22%)으로
    crop = {}
    for kind, (x0, y0, x1, y1) in union.items():
        s = max(x1 - x0, y1 - y0) * 1.22
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        x = min(max(cx - s / 2, 0), W - s); y = min(max(cy - s / 2, 0), H - s)
        crop[TYPE_OF[kind]] = [round(x, 1), round(y, 1), round(s, 1)]
    data = {'css': ''.join(css).replace(GENIE_BASE, '~'), 'base': GENIE_BASE, 'crop': crop, 'w': W, 'h': H, 'ids': layers}
    js = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    BS = chr(92)
    js = js.replace('//', BS + '/' + BS + '/').replace('</', '<' + BS + '/')
    html = open(INDEX, encoding='utf-8').read()
    a, b = html.index('/*GENIE:BEGIN*/'), html.index('/*GENIE:END*/')
    html = html[:a] + '/*GENIE:BEGIN*/\nconst GENIE = ' + js + ';\n' + html[b:]
    open(INDEX, 'w', encoding='utf-8').write(html)
    print('WebP 합계 %d KB, 그림 %d장, 카드 잘라보기 %s' % (total // 1024, len(layers) + 1, crop))


main()
