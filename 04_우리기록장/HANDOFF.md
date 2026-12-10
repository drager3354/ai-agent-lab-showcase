# 04_개인_우리기록장 인수인계 (Claude ↔ Codex 공용)

> 최종 갱신: 2026-10-16 저녁, Claude Sonnet 5.5 (정식 @4 반영 직후)
> **먼저 읽을 것 순서**: 이 문서 → `WORKLOG.md` 맨 아래 항목 → `계획서.md` 9장(사용자 방향성)·10장 → 루트 `CLAUDE.md`(사용자 성향·규칙)·`참고/GAS_화면함정.md`
> 사용자 = 코딩 초보, 부트캠프 TA. **쉬운 말로 설명**, 애매한 건 추천안 + 확인 질문. 바꿀 때마다 **git 커밋 + WORKLOG 기록(제목에 `[작업자: …]` 표시)**.

---

## 0. 지금 상태 한 줄
"우리 기록장"(진·봄이 둘이 쓰는 약속 캘린더 + 사진 일기) — **정식 링크 = 테스트 주소 = 최신(@5)**. 기능은 계획서 10장 v2까지 구현 완료. 남은 건 **사용자 폰 확인 3가지**(6장)와 대표 사진이 처음에 왜 저장 안 됐는지 미해결 의문뿐.

## 0-1. 지니 옷입히기 기능 진행 상태
- 사용자 결정: 실제 옷 사진 합성 없이, 기존 여우 캐릭터(지니)에 간단한 옷 그림을 골라 입히는 방식. 상의(반팔·긴팔) · 하의(긴바지·반바지·치마) · 아우터(바람막이·자켓·니트·코트, **패딩 없음**) + 아우터 재질(얇은 소재·면·데님·니트·울) · 신발(운동화·구두·샌들·부츠).
- 그림은 **스티치 시안**(`design/v3/`)을 `tools/build-genie.py`로 `Index.html`의 `GENIE` 블록에 자동 삽입(손으로 고치지 말 것). 몸·옷은 같은 `viewBox 0 0 240 420` 레이어로 겹침(몸→신발→하의→상의→아우터). 새 옷 모양이 필요하면 스티치에서 같은 좌표로 레이어를 만들고 `build-genie.py`의 `PARTS`·`Index.html`의 `PART_IDS`에 추가.
- 현재: **정식(@5)까지 반영됨**(2026-10-17). 사용자 폰 확인 대기(정식 링크에서 옷 입는 모습·옷 추가·착장 저장·`?debug=check`). 자세한 내용은 WORKLOG 맨 아래.
## 1. 주소·ID (전부 공개해도 되는 값)
| 항목 | 값 |
|---|---|
| Apps Script 편집기 | https://script.google.com/d/16QOj6Cky9GPM9mSB5iGC2MFxUEMCgT-OfI1jdXEi-5OPww2TBrAF_h0c/edit |
| **테스트 주소**(/dev, push하면 바로 반영, 편집자=진만 열림) | https://script.google.com/macros/s/AKfycbz0k1IwkmHgV5yT6jgqpBcMg3P06uumIr5EaOi-2wE5/dev |
| **정식 링크**(/exec, 봄이와 공유, 홈 화면 아이콘) | https://script.google.com/macros/s/AKfycbzTdmVo93unZUMCy8hhYFJf09kLtZOfQIhceQ_ogJWwmAez0FoCvK0CP90sr8tWywCq3w/exec |
| 정식 배포 ID | `AKfycbzTdmVo93unZUMCy8hhYFJf09kLtZOfQIhceQ_ogJWwmAez0FoCvK0CP90sr8tWywCq3w` (현재 **@5** = 지니 옷입히기 포함; @4 = 지도 버튼·기념일 저장 버튼; @3 = 기념일 날짜 수정+접기 / @2 = v2 디자인 / @1 = v1) |
| DB 스프레드시트 | https://docs.google.com/spreadsheets/d/1qUMWTDQNxuOEcwTqeNsWr87_I0LUg3vRgjKfDOuhWRg/edit |
| DB 드라이브 폴더 | https://drive.google.com/drive/folders/1t9QIP2gwWH3Pl2choCLOX6x7o1j8bd0i |
| 스티치 프로젝트 | ID `4334715300672969850` ("Shared Friendship Journal App") |
| clasp 로그인 계정 | hera1667@gmail.com (= 진) — **로그인 정보는 Windows 계정(PC 사용자)마다 따로**: 이 PC의 `drage` 계정은 2026-10-16 저녁 로그인함(`~/.clasprc.json`). "No credentials found"가 나오면 사용자가 `npx @google/clasp login`(브라우저 로그인)을 해야 함 — AI가 대신 못 함 |
| 롤백(문제 생기면) | `npx @google/clasp deploy -i <정식 배포 ID> -V 3 -d "롤백"` (3 대신 돌아갈 버전 번호) |

## 2. ⚠ 절대 하지 말 것 (실수하면 되돌리기 어려움)
1. **`clasp deploy`를 `-i` 없이 실행 금지** → 새 링크가 생겨서 봄이·진 홈 화면 아이콘이 옛 버전을 가리킴. 정식 반영은 반드시 `deploy -i <정식 배포 ID> -d "설명"`
2. **봄이 이메일을 코드·git·MD에 적지 말 것** (스크립트 속성 USERS에만 있음). 추가가 필요하면 WORKLOG "봄이 계정 등록" 절차(SETUP_USERS에 잠깐 넣고 push → 실행 → 즉시 비우고 push, 커밋 안 함)
3. **감정·기분 기록 기능 제안 금지** (기분 점수·이모지·공감/댓글) — 사용자: "같이 보는 거라 부담, 괜히 다툼". 한 줄 소감만 (계획서 9장)
4. 연애 느낌(하트·핑크·데이트·커플)은 **금지는 아니나 일부러 넣진 않음**(10-24 사용자). 봄이가 요청한 색 등은 OK. 기본 톤 (용어: 약속, 처음 만난 날, 알게 된 지 N일, N주년)
5. `appsscript.json`의 `access: ANYONE` + `executeAs: USER_ACCESSING` 바꾸지 말 것 (둘만 접속 확인이 이 조합에서만 됨)
6. 시트 데이터 복사·수정은 **헤더 이름 기준**으로만 (위치 기준 금지)
7. **인라인 JS 문자열 안에 `//` 쓰지 말 것 → `\/\/`로** (예: `'https:\/\/…'`, `'intent:\/\/…'`). 구글이 화면을 내보내기 전에 주석을 지우다가 문자열 속 `//`를 주석으로 오해해 코드를 잘라버림 → 앱 전체가 빈 화면(2026-10-16 실제 사고). `node tools/check.js`는 이걸 못 잡음 → **push 후 `…/dev?debug=check`가 "OK"인지 꼭 확인** (3-1 참고) ← `node ../tools/ship.js`가 push 전에 자동으로 잡아줌 (단 왜 어떤 줄만 잘리는지는 미확정 — 02번의 `https://` 링크 문자열은 멀쩡히 동작 중이므로 기존 코드는 굳이 안 건드림)
8. **`fullTest()`는 실제 대표 사진·드라이브 파일을 건드림** — 사진 관련 코드를 고친 날에만, 대표 사진 백업(원본 파일 따로 보관) 후 실행. 평소엔 빠른 `selfTest()`만 (2026-10-16 대표 사진 삭제 사고, WORKLOG 15:10 항목)
10. **`web/app/`의 옛 `app-*.js` 지우지 말 것** (11-25부터 화면 코드는 배포 때 `tools/build-dist.js`가 이 폴더에 만들고 Firebase에 올림. 정식·옛 버전이 자기 파일을 부르므로 지우고 `firebase deploy`하면 그 버전이 빈 화면 + 롤백도 깨짐)
9. 대표 사진을 휴지통에서 **파일만 복원해도 안 돌아옴** (`replaceCover_`가 시트의 사진 행도 같이 지움) → 화면에서 대표 사진을 다시 올리는 게 복구법

## 3. 파일 지도 (04_개인_우리기록장/) — 코드는 `src/`, 도구는 `tools/`, 자료는 `design/` (2026-10-16 정리, `.clasp.json`의 `rootDir: "src"`)
| 파일 | 역할 | GAS로 올라가나 |
|---|---|---|
| `src/Code.gs` | `doGet`(첫 화면 + BOOT 데이터 동봉, `?debug=check|full` 진단) + 화면이 부르는 `api_*` 함수 전부 | ✅ |
| `src/Data.gs` | `CONFIG`(시트 이름·상태값), `TABLE_DEFS`(시트별 머리글), 시트 읽기/쓰기 헬퍼 | ✅ |
| `src/Setup.gs` | `setupDatabase`(최초 1회, **다시 실행하면 새 스프레드시트를 만들고 설정을 비움 — 금지**), `renameToCurrentNames`, `registerUsers` | ✅ |
| `src/Test.gs` | `selfTest()`(빠른 핵심 점검, 약 15초) / `fullTest()`(사진·대표 사진까지, 약 2분, 위험) | ✅ |
| `src/Index.html` | 화면 전부 (홈/캘린더/하루 기록/약속 + 시트들). JS 한 파일 | ✅ |
| `src/Styles.html` | **자동 생성 CSS** (직접 고치지 말 것) | ✅ |
| `tools/tailwind.config.js` | 색·글자 크기 토큰 (스티치 디자인 시스템 기준) | ❌ |
| `tools/build-css.js` | Index.html에 쓰인 클래스로 Styles.html 생성(ship이 자동 실행) | ❌ |
| `tools/check.js` | 화면 그리는 함수들을 예시 데이터로 실행해 오류 확인 | ❌ |
| `web/app/app-<해시>.js` | **화면 코드 본체(자동 생성, 11-25)**: 배포 때 `build-dist.js`가 `src/Index.html` 스크립트를 압축해 여기로 빼고 구글엔 `<script src>`만 넣음 → 구글 화면 크기 한계(약 160,109자) 해소. 고칠 땐 여전히 `src/`만, `ship`이 Firebase까지 올림 |
| `closet/closet.js` | 옷 입히기 화면 코드 원본(11-25부터 여기만 고침, 배포 때 build-dist가 `web/app/closet-<해시>.js`로 복사) |
| `web/closet/closet-v1.js` | 정식 @24·@25가 쓰는 옷 코드 고정본(미리보기 주소이기도 함) — 고치지·지우지 말 것 |
| `tools/boot-check.js` | 빈 화면 방지(`fitPage_`) 시험 |
| `tools/build-genie.py` | **새 지니(여우, 2026-10-22)**: `design/v6/fox_base.png`(몸)+`design/v6/layers/*.png`(옷 15종, 흰 투명 PNG)를 줄여(WebP) `Index.html`의 `GENIE` 블록으로 자동 삽입. 옷 색=색 막 곱하기, 재질=CSS 무늬 (`python -I -X utf8 tools/build-genie.py`). 그림은 `GAS/tools/codex-image.sh`(코덱스 이미지 생성)로 만듦 | ❌ |
| `tools/overlay_check.py` · `tools/zoom_check.py` | (옛 스티치 SVG 옷용 — 새 PNG 방식에선 안 씀. 삭제 가능) | ❌ |
| `../tools/stitch-wait.py`(GAS 공용) | 스티치가 시간 초과를 낸 뒤 화면이 생길 때까지 REST로 기다렸다가 HTML 저장 | ❌ |
| `../tools/ship.js`(GAS 공용) + `tools/ship.config.json` | **올리기 한 방 명령**(검사→CSS→점검→push, `--deploy "설명"`이면 정식까지). 배포 ID·주소 설정 포함 | ❌ |
| `../tools/lint-gas.js`(GAS 공용) | push 전 위험 패턴 자동 검사 (문자열 속 `//`, 허용 안 된 `<? ?>`) — ship이 호출 | ❌ |
| `tools/served-check.js` | 구글이 가공한 화면을 점검용 사본(`tools/staging`)에 올려 문법·크기 확인 + Firebase 화면·옷 코드 확인(ship이 자동 실행) | ❌ |
| `tools/preview.js` | 가짜 서버 응답을 넣은 미리보기 HTML을 만들어 Edge 헤드리스로 화면·JS 오류를 확인 (사용법은 파일 맨 위) | ❌ |
| `design/` | 스티치 설명문·디자인 가이드, `design/v2/` 스티치 화면·아이콘·캐릭터 원본 | ❌ |
| `design/계획서.md` / `WORKLOG.md` / 이 문서 | 기록 | ❌ (`src/` 밖이라 안 올라감) |

### 3-1. 진단 주소 (등록된 두 사람만 열림)
- `<테스트 주소>?debug=check` → 서버가 실제로 보내는 코드를 문법 검사해 "스크립트 2개 검사 / OK"만 보여줌. **배포 전후 필수 확인**
- `<테스트 주소>?debug=full` → 서버가 보내는 화면 전체를 글자로. Ctrl+S로 저장 → `node`의 `vm.Script`로 돌려 몇 번째 줄이 끊겼는지 찾을 수 있음 (2026-10-16에 이렇게 원인 찾음)
- 브라우저 콘솔의 `VM…:줄:칸` 위치는 **구글이 끼워 넣은 줄이 섞여 있어 우리 파일 줄 번호와 안 맞음** — 줄 번호만 믿고 추측하지 말고 `?debug=full`로 직접 볼 것

## 4. 고친 뒤 올리는 순서 (매번 이대로)
```
cd "G:\내 드라이브\연구소\GAS\04_개인_우리기록장"
node ../tools/ship.js                       # ①위험 패턴 검사 ②CSS 만들기 ③화면 점검 ④테스트 주소 push — 한 방 (약 11초). 실패하면 그 단계에서 멈춤
# ⑤ 테스트 주소 + 주소 끝에 ?debug=check 를 사용자가 열어 "OK" 확인 (AI는 구글 로그인이 없어 못 열음) → 사용자에게 폰 확인 요청
# ⑥ 사용자가 "올려"라고 한 뒤에만 (설명만 바꿔서):
node ../tools/ship.js --deploy "설명"       # 위 ①~④ 후 정식 배포 ID에 덮어쓰기 (-i 자동 사용, 배포 ID는 tools/ship.config.json). 결과 "@5"처럼 버전 번호 출력
# ⑦ 정식 주소(/exec?debug=check)도 열어 "OK" 확인 요청
# ⑧ git 커밋 + WORKLOG 기록 ([작업자: …] 표시)
```
- 수동으로 할 때(스크립트가 안 될 때): `node tools/build-css.js` → `node tools/build-dist.js` → `npx firebase-tools@latest deploy --only hosting --project hebron-shop`(화면 코드) → `node tools/check.js` → `npx @google/clasp push --force` → `npx @google/clasp deploy -i <정식 배포 ID> -d "설명"` (배포 ID는 1장)
- 서버(.gs)를 고쳤으면 사용자에게 **편집기에서 `Test.gs` → `selfTest` ▶ 실행** 부탁 → "🎉 빠른 핵심 점검 통과"
- **배포 전 시뮬레이션**(루트 CLAUDE.md "배포 전 시뮬레이션 규칙"): 올리기 전에 바꾼 코드를 처음부터 다시 읽고, 빈 값·실제 시트 데이터에서도 안 깨지는지 따라가 볼 것 — 스크립트의 검사들은 그걸 대신하지 않음
- `push --force`의 `--force`는 "덮어써도 되냐"는 확인 질문을 건너뛰는 옵션일 뿐. `.clasp.json`의 `rootDir: "src"` 덕에 `src/` 밖(문서·도구·ship 설정)은 구글 서버로 안 올라감
- 버전 번호 확인: `npx @google/clasp deployments`(배포별 @번호), 롤백의 `-V` 숫자 = 이 @번호
- git이 PATH에 없으면 `"C:\Program Files\Git\bin\git.exe"`
- 새 Material 아이콘을 쓰면 `Index.html` 맨 위 `icon_names=` 목록에 **알파벳순으로 추가** (안 하면 아이콘 대신 글자가 보임)
- **화면 모양을 직접 확인하는 법**: `node tools/preview.js`(도구 맨 위 사용법)로 미리보기 HTML을 만들어 Edge 헤드리스로 캡처. 단 ⚠ 미리보기는 구글 서버의 처리(주석 지우기 등)를 거치지 않음

## 5. 꼭 알아야 할 구조 (헷갈리기 쉬운 것)
- **데이터 모델(시트)**: `일정`(상태: 하고싶음/예정/완료/취소 — 날짜 없으면 하고싶음, 하고싶음에 날짜 넣으면 예정), `일기`, `사진`(파일은 드라이브, 시트엔 파일ID), `설정`(처음만난날, 커버사진ID), `소감`(약속당 한 사람 한 줄), `기념일`(이름·날짜·매년반복). 모든 칸 텍스트 서식
- **화면 표시 상태말**: 완료 → "다녀왔어요", 하고싶음 → "하고 싶어요" (`STATUS_LABEL`)
- **첫 로딩 속도**: `doGet`이 `BOOT = {ym, home, month, plans}`를 **`<script type="application/json" id="bootData">` 데이터 칸**에 담아 보냄 → 화면 `takeBoot()`가 홈은 바로 그리고 캘린더·약속은 기억칸에 넣음. 읽기 실패하면 BOOT=null이라 평소처럼 서버에서 따로 받음
- **기억칸(localStorage, 키 앞에 `rb_`)**: `home`, `month_YYYY-MM`, `day_YYYY-MM-DD`, `plans`, 썸네일 `th_사진ID`, 대표사진 `cover`, 1분 신선도 `ts_키`, 기념일 보기 설정 `annivPref`, **구역 접기 `fold`**. 저장 후엔 `refreshCurrent()`
- **구역 접기**: `foldSection(키, 제목, 오른쪽, 내용)` — 제목을 누르면 접힘, 접은 상태는 `rb_fold`에 저장(이 기기만). 홈 4곳(다가오는 기념일·약속, 그때 오늘, 최근 기록) + 캘린더 2곳(이번 달 기념일·약속). 스크린샷 찍을 때 가리려고 사용자가 요청
- **기념일 관리 화면**: 표시 설정(개수·스위치 2개)은 임시본 `annivDraft`에서 고치고 **[표시 설정 저장]**(`saveAnnivPref`)을 눌러야 반영. 기념일 추가/삭제로 시트가 다시 그려져도 임시본 유지(`openAnnivManager(true)`)
- **기념일 자동 계산(화면에서)**: `annivEvents()` — 100·200·300·500·1000일, 이후 1000일마다 + N주년 + 직접 등록(매년 반복 가능, 2/29는 평년 2/28). 종류 `annivKind`: days/years/birthday(이름에 "생일")/custom
- **아이콘·캐릭터 SVG**: `Index.html`의 `SVG`, `CHAR`(여우=진, 토끼=봄이, `charOf`: `S.users` 2번째=토끼)
- **로딩 표시**: 헤더 로고의 여우·토끼가 번갈아 콩콩 (`body.syncing`)
- **지도 버튼**(`mapLinks`): 안드로이드 → `intent://…#Intent;scheme=…;package=…;end`(네이버·카카오·티맵 앱 열기, 새 창), 그 외(PC·아이폰) → 웹 지도 새 탭(네이버·카카오 2칸). 구글 화면은 보안 틀(iframe) 안이라 현재 창에서 `nmap://` 같은 주소로 이동하면 막힘
- **대표 사진 올리기**(`uploadCover`): 고르면 서버 저장 전에 미리보기를 먼저 띄움. **저장 실패 시** 가짜 미리보기를 지우고 `대표 사진이 저장되지 않았어요: 이유`를 9초 보여줌

## 6. 지금 기다리는 것 / 다음 할 일
> **새 세션이 처음 할 일**: 사용자가 "04번 이어서 해줘"라고만 하면 구체 과제는 문서에 없음 → 아래 1번(폰 확인 3가지) 결과를 **먼저 쉬운 말로 물어보고**, 없으면 "이번엔 뭘 바꾸고 싶으세요?"를 객관식으로 확인. 아래 1번은 **확인 대기일 뿐 코드 수정을 막는 blocker가 아님**(WORKLOG에 "blocker 없음"이라고 적힌 이유). 사용자의 "결정 대기"가 적혀 있을 때만 코드 수정·배포를 멈출 것
1. **사용자가 폰에서 확인할 것 (사용자가 "다음에 확인하자"고 함)**
   - ① 대표 사진을 다시 올리고 새로고침해도 남는지. 실패하면 빨간 알림 문구를 알려달라고 하기
   - ② 갤럭시 크롬에서 지도 3버튼이 앱을 여는지 (안 열리면: 웹 지도 새 탭으로 통일하는 안)
   - ③ 기념일 관리 [표시 설정 저장] 동작
2. **미해결 의문**: 사용자가 올렸다고 한 대표 사진이 서버(`사진` 시트에 "대표 사진" 행·`설정`의 `커버사진ID`)에 저장되지 않았음. 가능성: ⓐ 저장 요청이 실패했는데 오류가 2.6초만 떠서 놓침(→ 이제 9초+가짜 미리보기 제거로 대응) ⓑ 이전 점검 사고의 잔여. **다음에 또 비면**: 어느 주소(테스트/정식)에서 무슨 동작을 했는지 묻고, 시트 `설정`·`사진` 탭 값을 보여달라고 하기
3. 주년 아이콘은 달력(추천 적용). 원하면 선물상자/깃발줄로 교체 — 원본 SVG는 `design/v2/8_year_icons.html`
4. (보류 아이디어) 앨범 탭, 일기 검색 — 사용자가 고르지 않음. 반응·댓글은 감정 표현 우려로 보류
5. 정리 후보: `?debug=full`은 두 사람만 열리지만 개인 데이터를 글자로 보여주므로, 당분간 문제 없다고 판단되면 `doGet`에서 `full`만 지워도 됨 (`check`는 유지 권장)

## 7. 스티치(디자인 AI) 사용 메모
- Claude Code에는 스티치 MCP가 연결돼 있어 직접 화면·아이콘 생성 요청이 가능했음(**PC·Windows 계정마다 설정이 다를 수 있음 — 이 PC `drage` 계정에서의 연결 여부는 미확인**). 코덱스에서 쓰려면 코덱스 쪽에 따로 MCP 설정 필요 (API 키는 사용자만 가진 비밀 — 채팅에 붙여넣게 하지 말 것)
- 요청 요령: 아이콘은 "인라인 SVG viewBox 0 0 64 64"로 명시, 한 번에 5개 이하. 시간 초과 나면 결과를 못 찾을 수 있으니 개수 줄여 재요청
- 스티치 결과는 "그림"이라 **겉모습만 이식**, 기능 코드는 유지. 스티치가 지어낸 기능(공감·댓글, 날씨, 지도 미리보기)은 넣지 말 것

## 8. 작업자 표시 규칙 (2026-10-16 신설)
- WORKLOG 항목 제목 끝에 `[작업자: Claude Sonnet 5.5]`, `[작업자: Codex]`처럼 표시. 커밋 메시지 끝에 `Co-Authored-By: …` 줄 (git 작성자 이름은 둘 다 사용자 계정이라 서명 줄이 유일한 구분 수단)
- 오늘(2026-10-16) 기록 중 15:17~15:29(빠른 selfTest, v2 정식 @2, 기념일 연도 수정)은 코덱스, 그 외는 Claude (WORKLOG "작업자 표시 규칙 도입" 항목에 소급 정리)
