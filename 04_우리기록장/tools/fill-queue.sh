# 사람 옷 인페인팅 대기열: 없는 결과만 순서대로 그림, 한도 막히면 20분 쉬고 최대 15번(10-26)
# 사용: bash tools/fill-queue.sh  (오래 걸리니 뒤에서 돌릴 것)
cd "/g/내 드라이브/연구소/GAS/04_개인_우리기록장"
D=design/v10_인페인팅; B=design/v9_사람/human_base2.png
job() { [ -f "$D/$3" ] && return 0; python tools/fill-inpaint.py $B "$D/$1" "$2" "$D/$3" > /dev/null 2>&1; [ -f "$D/$3" ] && echo "OK $3 $(date +%H:%M)"; }
for i in $(seq 1 15); do
  job mask_shorts2.png "a man wearing plain solid red knee-length casual chino shorts, thick sturdy cotton twill fabric, relaxed straight fit, hem ends just above the knees, belt loops, no print, anime illustration style, clean line art" fill_red_shorts2.png
  [ -f "$D/fill_red_shorts2.png" ] && job mask_tee.png "a man wearing a blank plain solid red short-sleeve crew neck t-shirt, completely plain uniform red cotton jersey fabric, minimalist basic tee, relaxed regular fit, sleeves end at mid upper arm, hem covers the waistband, anime illustration style, clean line art" fill_red_tee.png
  [ -f "$D/fill_red_tee.png" ] && job mask_shoes.png "a man wearing plain solid red low-top canvas sneakers, rubber soles, laces, chunky casual shape, no logo, anime illustration style, clean line art" fill_red_shoes.png
  [ -f "$D/fill_red_shoes.png" ] && job mask_collar.png "a man wearing a plain solid red pullover hoodie, hood down resting behind the neck, drawstrings, kangaroo pocket, thick fleece cotton, relaxed fit, long sleeves with ribbed cuffs, no print, anime illustration style, clean line art" fill_red_hoodie.png
  [ -f "$D/fill_red_hoodie.png" ] && job mask_collar.png "a man wearing a plain solid red long-sleeve button-up casual cotton shirt, pointed collar, buttons down the front, chest pocket, buttoned cuffs, relaxed fit, untucked, no print, anime illustration style, clean line art" fill_red_shirt.png
  [ -f "$D/fill_red_shirt.png" ] && { echo "ALL DONE"; exit 0; }
  echo "wait $i $(date +%H:%M)"; sleep 1200
done
