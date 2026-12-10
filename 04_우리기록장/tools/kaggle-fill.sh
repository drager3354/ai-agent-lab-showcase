# 사람 옷 인페인팅을 Kaggle 무료 GPU에서 한 번에(허깅페이스 무료 한도 대신, 10-27)
# 사용: bash tools/kaggle-fill.sh shoes tee ...   (종류: shorts tee shoes hoodie shirt, 다른 그림을 원하면 tee:7처럼 seed) — 오래 걸리니 뒤에서
# 준비: ~/.kaggle/kaggle.json, 허깅페이스 FLUX.1-Fill-dev 사용 동의, ~/.cache/huggingface/token
# 입력은 비공개 데이터셋(토큰 포함)으로 올림 — 올릴 폴더는 저장소 밖 임시 폴더(토큰이 git에 안 들어가게)
set -e
cd "/g/내 드라이브/연구소/GAS/04_개인_우리기록장"
D=design/v10_인페인팅; U=$(python -c "import json,os;print(json.load(open(os.path.expanduser('~/.kaggle/kaggle.json')))['username'])")
S=$(mktemp -d); K=$S/kernel; I=$S/input; mkdir -p $K $I
cp design/v9_사람/human_base2.png $I/; cp ~/.cache/huggingface/token $I/hf_token
python - "$I" "$@" <<'EOF'
import json, shutil, sys
I, kinds = sys.argv[1], sys.argv[2:]
D = 'design/v10_인페인팅'
P = {  # 지시문은 fill-queue.sh와 같음
 'shorts': ('mask_shorts2.png', "a man wearing plain solid red knee-length casual chino shorts, thick sturdy cotton twill fabric, relaxed straight fit, hem ends just above the knees, belt loops, no print, anime illustration style, clean line art", 'fill_red_shorts2.png'),
 'tee': ('mask_tee.png', "a man wearing a blank plain solid red short-sleeve crew neck t-shirt, completely plain uniform red cotton jersey fabric, minimalist basic tee, relaxed regular fit, sleeves end at mid upper arm, hem covers the waistband, anime illustration style, clean line art", 'fill_red_tee.png'),
 'shoes': ('mask_shoes.png', "a man wearing plain solid red low-top canvas sneakers, rubber soles, laces, chunky casual shape, no logo, anime illustration style, clean line art", 'fill_red_shoes.png'),
 'boots': ('mask_shoes.png', "a man wearing plain solid red leather ankle boots, rounded toe, lace-up front, thick rubber sole, shaft ends just above the ankle bone, smooth uniform leather, anime illustration style, clean line art", 'fill_red_boots.png'),
 'loafers': ('mask_shoes.png', "a man wearing plain solid red leather penny loafers, low cut slip-on shoes, smooth uniform leather, thin flat sole, anime illustration style, clean line art", 'fill_red_loafers.png'),
 'sandals': ('mask_shoes.png', "a man wearing plain solid red flat sport sandals, wide straps across the foot and a heel strap, thick flat rubber sole, anime illustration style, clean line art", 'fill_red_sandals.png'),
 'slippers': ('mask_shoes.png', "a man wearing plain solid red rubber slide slippers, one wide strap across the top of the foot, thick flat sole, anime illustration style, clean line art", 'fill_red_slippers.png'),
 'sandals2': ('mask_shoes.png', "a man wearing plain solid red closed-toe fisherman sandals, covered toe box, two wide straps across the instep and a buckle, thick flat rubber sole, smooth uniform material, anime illustration style, clean line art", 'fill_red_sandals2.png'),
 'slippers2': ('mask_shoes.png', "a man wearing plain solid red low-cut house slippers, closed rounded toe, one wide band across the top of the foot, thin flat sole, soft uniform felt material, anime illustration style, clean line art", 'fill_red_slippers2.png'),
 'hoodie': ('mask_collar.png', "a man wearing a plain solid red pullover hoodie, hood down resting behind the neck, drawstrings, kangaroo pocket, thick fleece cotton, relaxed fit, long sleeves with ribbed cuffs, no print, anime illustration style, clean line art", 'fill_red_hoodie.png'),
 'coat': ('mask_coat5.png', "a man wearing a long oversized red wool overcoat over a white t-shirt and navy trousers, mid-calf length, roomy boxy relaxed silhouette much wider than the body, dropped shoulders, wide straight sleeves, worn open and unbuttoned, front hangs open showing the t-shirt and trousers, notch lapels, thick heavy brushed wool melton fabric with soft fuzzy texture, heavy drape with deep vertical folds, solid red, anime illustration style, clean line art", 'fill_red_coat5.png', 'base_dressed.png'),
 'coat6': ('mask_coat6.png', "a man wearing a long red wool overcoat over a white t-shirt and navy trousers, mid-calf length, relaxed straight silhouette, natural shoulders, straight tailored sleeves ending exactly at the wrist bone with the hands fully visible, worn open and unbuttoned, front hangs open showing the t-shirt and trousers, thick notch lapels with visible fabric thickness at the lapel and front edges, thick heavy brushed wool melton fabric, strong cel shading with deep shadows in the folds and under the lapels, the coat casts soft shadows on the t-shirt, solid red, anime illustration style, clean line art", 'fill_red_coat6.png', 'base_dressed.png'),
 'shirt': ('mask_collar.png', "a man wearing a plain solid red long-sleeve button-up casual cotton shirt, pointed collar, buttons down the front, chest pocket, buttoned cuffs, relaxed fit, untucked, no print, anime illustration style, clean line art", 'fill_red_shirt.png'),
}
jobs = [dict(zip(('mask', 'prompt', 'out', 'base'), P[k.split(':')[0]]), seed=int(k.split(':')[1]) if ':' in k else 42) for k in kinds]
for j in jobs: shutil.copy(f"{D}/{j.get('base', '')}", I) if j.get('base') else None  # 옷 입힌 몸 위에 그릴 때(코트, 10-27)
for j in jobs: shutil.copy(f"{D}/{j['mask']}", I)
json.dump(jobs, open(f'{I}/jobs.json', 'w'), ensure_ascii=False)
EOF
echo "{\"title\":\"woori-fill-inputs\",\"id\":\"$U/woori-fill-inputs\",\"licenses\":[{\"name\":\"CC0-1.0\"}]}" > $I/dataset-metadata.json
# -p에 전체 경로를 주면 윈도우에서 올리기 임시 경로가 깨짐(10-27) → 그 폴더로 들어가 -p .
if kaggle datasets status $U/woori-fill-inputs >/dev/null 2>&1; then (cd $I && kaggle datasets version -p . -m "$*" -q); else (cd $I && kaggle datasets create -p . -q); fi | tail -1
rm $I/hf_token
for i in $(seq 60); do [ "$(kaggle datasets status $U/woori-fill-inputs 2>/dev/null)" = "ready" ] && break; sleep 10; done
cp tools/kaggle-fill/fill.py $K/
echo "{\"id\":\"$U/woori-fill\",\"title\":\"woori-fill\",\"code_file\":\"fill.py\",\"language\":\"python\",\"kernel_type\":\"script\",\"is_private\":true,\"enable_gpu\":true,\"enable_internet\":true,\"dataset_sources\":[\"$U/woori-fill-inputs\"],\"competition_sources\":[],\"kernel_sources\":[]}" > $K/kernel-metadata.json
(cd $K && kaggle kernels push -p .) | tail -1
sleep 30
while :; do st=$(kaggle kernels status $U/woori-fill 2>&1); case "$st" in *complete*|*error*|*cancel*) break;; esac; sleep 60; done
echo "$st"
kaggle kernels output $U/woori-fill -p $S/out -q >/dev/null 2>&1 || true
grep -hE "^(GPU|OK|LATENT|PIXEL)|Error|error" $S/out/*.log 2>/dev/null | tail -8
for f in $S/out/fill_red_*.png; do [ -f "$f" ] && cp "$f" $D/ && echo "받음 $(basename $f)"; done
rm -rf $S
