# 01_개인_미니카레이싱

- 한 줄 주제: 부품을 맞바꿔 조립하고, 자동으로 달리는 1대1 미니카 경주를 지켜보며 개입하는 텍스트 게임(번개돌이 4WD 레이싱카를 원작보다 낫게)
- 누가 쓰나: 사용자 본인, PC(가로) 먼저. 폰·태블릿은 나중에 따로
- 데이터: 서버·로그인·개인정보 없음, 브라우저 저장(localStorage)
- 공개 시험판(2026-12-07 갱신): [minicar-demo-1120.web.app](https://minicar-demo-1120.web.app)(동네 허브) · 차고 직행 [/construct.html](https://minicar-demo-1120.web.app/construct.html). 올리기: `node 시험/build-demo.js` → 이 폴더에서 `npx firebase-tools@latest deploy --only hosting --project minicar-demo-1120`(계정 hera1667@gmail.com, 검색 제외 헤더). 정식 출시 아님
- 구성(2026-12-07): 단일 통합 SPA(`시험/index.html` + `app.js`·`ui.css`) + 공통 코어(`sim.js`·`parts.js`·`tracks.js`) + 픽셀 동네 배경(`img/town-bg.webp` + `town25d.js` 원거리 2D 슬라이스 주행 미니카 `stackcar.js` & 산책 주민) + 3D PBR 조립실·레이스(`car3d.js`·`track3d.js`) + Web Audio 합성음(`sfx.js`). 자체 점검: `node 시험/sim.js` · `node 시험/stage.test.js` · `node 시험/browser.test.js`
- 로컬 보기: `시험/`에서 `python -m http.server 8765` → `http://localhost:8765/index.html`
- 상태: 기존 픽셀 동네 지도 기반 움직임 재구성 + 조립실·레이스 3D 복원 및 공개 시험판 배포(2026-12-07), 사용자 실플레이 확인 대기
- 관계: 18(텍스트RPG) 재설계 인터뷰에서 갈라져 나온 새 프로젝트. 18은 그대로 둠
- 그림 작업(제미나이): `gemini/RULES.md` 따름(요청은 `gemini/req/`, 받는 곳은 `gemini/out/`)
- 먼저 볼 것: WORKLOG 맨 위 "현재 상태" → `계획서.md`(게임 설계)

## 프로젝트 한 장 (2026-11-09 인터뷰, 항목별 사용자 확인)
- 무엇을·왜: 번개돌이 4WD 레이싱카처럼 부품을 맞바꿔 조립하고, 자동으로 달리는 1대1 경주를 지켜보며 개입하는 텍스트 게임을 원작보다 낫게. 왜: 만들 생각만 해도 벌써 재밌다
- 누가·어디서: 사용자 본인. PC(가로) 먼저, 폰·태블릿은 나중에 따로
- 첫 버전 성공 기준: ① 부품·코스 궁합(코스에 따라 승패가 뒤집힘) ② 중계 중 개입. 목표는 프로 경기장 우승
- 이번엔 안 할 것: 실패·파괴되는 강화, 환생, 헌금·완공 엔딩(다음 버전). 그림·서버·출시는 열어 둠. 원작 이름·캐릭터는 쓰지 않고 새로 지음
- 판단 우선순위: 원작 느낌 살리기
- 데이터·접근: 나만, localStorage, 기기 간 이어하기 없음
- 도구 조합: 웹 한 벌 + three.js(CDN, 차 모형은 코드로 만든 `mini.js`) + `sim.js`(규칙, node로 점검). 그림은 차=FLUX AI 생성(흰 배경 지움)·장식=Kenney CC0, 잠정(사용자 확인 전 추천안)

## 이름
- 폴더 이름(미니카레이싱)과 게임 제목은 별개. 제목은 토스 인앱·플레이스토어 출시를 검토할 때 상표 검색(KIPRIS)을 거쳐 짓는다. "번개돌이"·"미니 사구"는 쓰지 않는다

## 소리·그림 출처
- 소리는 `시험/sfx.js`(WebAudio 합성). 원작 효과음은 저작권이라 쓰지 않고, 측정한 숫자·느낌만 `소리명세.md`에 두어 그걸 보고 새로 합성한다(클린룸). 원작 소리 파일은 11-23 삭제함.
- 그림(`시험/img/`): 동네 지도(`town-map.jpg`) · 8종 챔피언 에나멜 뱃지(`ui/badge1~8.png`) · 부품 아이콘(`parts/*.png`) · 상대 도트 초상 16장(`rival-0~15.jpg`)은 기존 Gemini 생성 에셋 재활용. 3D 미니카(`car3d.js`)·몰드 플라스틱 트랙·4종 미니어처 디오라마(`track3d.js`)·벡터 미니맵은 Three.js/Canvas 코드로 직접 생성(2D 거대 인물·원작 상표 문구 완전 제거).

마지막 수정: Gemini 4 Neon (High) · 2026-12-07
