// 미니카 경주 규칙 초안(시험 장면용). 브라우저·node 공용. 숫자는 전부 임시값.
// 힘 모델(사용자 11-13: 현실 규칙에 기반한, 말이 되는 게임): 틱마다 미는 힘(모터÷기어, 속도가 붙으면 줄고 타이어 마찰이 상한) − 막는 힘(구름·바람·경사·롤러 벽 마찰)으로 속도를 바꿈.
// 모든 구간에 같은 식. 구간이 다른 건 반지름 r·기울기 slope·바닥(모래)·고리(loop)뿐
const TRACK = (typeof window !== "undefined" && window.TRACK_OVERRIDE) || [ // 3D 시험은 트랙 모양에 맞춘 구간표를 먼저 넣음 // len = 구간 길이(m), r = 코너 반지름(m), slope = 기울기(높이÷길이, 내리막은 −)
  { type: '직진', len: 40 },
  { type: '코너', len: 25, r: 1.65 },
  { type: '오르막', len: 20, slope: 0.15 },
];
// 모래 구간(type '모래'): 바닥이 미끄러워 타이어 마찰 상한이 낮아지고 구름 저항이 커짐 → 마찰 좋은 타이어가 덜 느려짐
// 구간에 lens:[안쪽 줄, 바깥 줄]·rads:[안쪽, 바깥]이 있으면 줄마다 길이·반지름이 다름(코너는 안쪽이 짧고 급함)
const segLen = (g, lane) => g.lens ? g.lens[lane] : g.len, segR = (g, lane) => g.rads ? g.rads[lane] : g.r;
const laneLen = lane => TRACK.reduce((s, g) => s + segLen(g, lane), 0);
const TRACK_LEN = laneLen(0);
// 원작 방식: 정해진 시간 동안 많이 돈 차가 이김. 전반이 끝나면 전지 교체 + 안쪽·바깥 줄 교대(안쪽이 짧아 유리하니까) 후 출발선에서 다시 출발
const RACE_TIME = (typeof window !== "undefined" && window.RACE_TIME) || 60;
// 날아감=옛 전복(11-16 사용자: 빠르면 뒤집히기보다 차체가 떠서 코스 밖으로 날아가는 게 현실적). 내부 이름은 flip 그대로. (임시값): 속도가 버티는 한계를 넘는 만큼 기울기 tilt가 쌓임(흔들림 = 전조), 한계 아래로 내려오면 초당 RECOVER씩 빨리 풀려 다시 자리 잡음(사용자 11-11: 한 번 들려도 레일로 돌아올 수 있어야). 1이 되면 뒤집혀 FLIP_TIME초 서 있다 다시 달림
// 경주 중 개입은 없음(사용자 11-11): 흔들림은 "이 트랙엔 안정성이 모자라다"는 신호 → 정비·다음 조립에서 고침
// 버티는 한계(m/s) = √(버티는 힘 × 반지름). 버티는 힘 = HOLD0 + HOLD_STAB×롤러 안정성 + HOLD_W×무게비 → 코너가 급할수록·차가 가볍고 롤러가 약할수록 낮음. 직선도 롤러가 벽에 부딪히니 같은 식에 큰 반지름(RS)을 넣음 → 아주 빠를 때만 뒤집힘
// 원작은 틱마다 확률로 전복. 우리는 쌓이는 기울기(미리 흔들려 알려 줌)가 가득 찬 뒤에도 넘친 속도에 비례한 확률로만 뒤집힘(사용자 11-13: 안정성 부족하다고 100% 뒤집히면 안 됨)
// 닳음: 달리는 동안 wear(0~1)가 쌓이고(기본 부품 초당 1%, 부품 내구가 낮으면 더 빨리) 속도가 최대 WEAR_CUT(40%)까지 줆. 자리(13곳)마다 따로 쌓이고, 정비에서 새로 산 자리만 0(setSeats)
const WEAR_CUT = 0.4, WEAR_RATE = 0.02;
// 자리별 닳음(setSeats로 c.seatRate를 주면): 내구가 낮은 부품 자리가 더 빨리 닳고, 차 전체 wear = 끼운 자리 평균
const meanWear = c => { const on = c.seats.filter((_, i) => c.seatRate[i] > 0); return on.length ? on.reduce((a, b) => a + b, 0) / on.length : 0; };
function setSeats(c, dur, fresh) { // dur = 자리별 내구(0 = 빈 자리·전지), fresh = 새로 바꾼 자리
  const on = dur.filter(d => d > 0), inv = on.reduce((a, d) => a + 1 / d, 0) / (on.length || 1);   // 자리 빠르기 평균이 정확히 1 → 차 전체 닳는 속도는 wear 능력치 그대로
  c.seatRate = dur.map(d => d > 0 ? 1 / d / inv : 0);
  c.seats = (c.seats || dur.map(() => c.wear)).map((w, i) => fresh && fresh[i] ? 0 : w);
  c.wear = meanWear(c);
}
const slowOf = c => 1 - Math.min(1, 0.4 + c.battery * 1.2) * (1 - WEAR_CUT * c.wear); // 전지·닳음 때문에 줄어든 속도 비율(0 = 멀쩡). 화면의 이름 색도 이걸로
// 차 값(부품 값 그대로, construct.html statOf가 만듦): P 모터 추진력·V 모터 극속·G 기어비·w 총무게·drag 바람 저항·gs 기어 윤활·rs 롤러 윤활·stab 롤러 안정성·mu 타이어 마찰·drain 전지 닳는 빠르기(0~1)·wear 닳는 빠르기(0~1)·wing 윙 다운포스(0~100). 안 준 값은 기본 차(BASE)
const BASE = { P: 1200, V: 200, G: 0.6, w: 1050, drag: 34, gs: 80, rs: 50, stab: 50, mu: 60, drain: 0.5, wear: 0.5, wing: 0 };
const stat = (c, k) => c.stat[k] ?? BASE[k];
// 계수(전부 임시값, 잠금·예산 안의 모든 조립을 3개 맵에서 돌려 맞춤). 속도 m/s, 가속 m/s²
const GRAV = 9.8, K_V = 0.06, K_P = 0.00304;   // 무부하 속도 = K_V×극속×기어비(기본 차 7.2), 모터가 미는 힘 = K_P×추진력÷기어비÷무게(기본 차 출발 때 약 5.2, 그중 타이어가 바닥에 전하는 건 약 2.8)
const K_MU = 0.65, ROLL = 0.4, K_AIR = 0.0007, K_WALL = 0.15, K_SCRUB = 0.12, RS = 4, DOWN_G = 0.4;   // DOWN_G: 내리막 중력 배수(고리 제외), 11-16 "내리막 너무 빠름". K_SCRUB 0.12: 코너에서 눈에 띄게 감속, HOLD ×0.8: 감속 뒤 전복 빈도 유지   // 타이어가 바닥에 전할 수 있는 힘의 한계 = 마찰×K_MU×g(오르막에선 더 작음), 구름 저항, 바람, 롤러 벽 마찰, 코너 타이어 끌림(뒷바퀴가 같이 돌아 마찰이 높으면 손해), 직선의 흔들림 반지름(m)
const SAND_MU = 0.6, SAND_ROLL = 0.6, LOOP_G = 0.55, BOOST_V = 7.0, BOOST_TOP = 9.4;   // 모래 바닥 마찰 배율·추가 구름 저항, 고리 중력 배율(게임용으로 줄임), 부스트 표시 속도. 모래 저항은 가장 미끄러운 타이어(마찰 45)에 가장 안 나가는 조립(고속 모터·초고속 기어·무거운 차)도 모래에서 다시 출발할 수 있는 크기(sim.test.js가 점검)
const FLIP_TIME = 3, RECOVER = 2, STRAIGHT_RECOVER = 2, TILT = 4, DRAIN = 0.017, FLIP_P = 0.4, FORM = 0.04, HOLD0 = 0, HOLD_STAB = 0.176, HOLD_W = 6.4, HOLD_WING = 0.176, WING_DRAG = 0.15;   // 윙(다운포스, 0~100, 안 주면 0): 한계 속도를 올리는 대신 바람 저항이 늚(11-16 사용자: 빠르면 차체가 뜨니 윙이 있어야)
const WHY = { roller: '다운포스 부족(롤러·윙)', light: '차체가 너무 가벼움' };
// 지금 자리의 [가속도, 무부하 속도]. slope = 기울기(sin). 빠를수록 모터 힘이 줄고(무부하 속도에서 0, 넘으면 모터가 오히려 붙잡음), 모터 힘은 타이어를 거치며 일부를 잃음(마찰이 낮을수록·세게 밀수록·오르막일수록 더 잃음)
function force(c, seg, slope) {
  const m = Math.max(stat(c, 'w'), 100) / 1000, pw = (1 - slowOf(c)) * (c.form ?? 1), G = stat(c, 'G'), v = c.speed, v2 = v * v, sand = seg.type === '모래', r = segR(seg, c.lane), mu = stat(c, 'mu') / 100;
  const v0 = K_V * stat(c, 'V') * G * pw, grip = mu * K_MU * (sand ? SAND_MU : 1) * GRAV * Math.sqrt(Math.max(0, 1 - slope * slope));
  const push = v0 > 0 ? K_P * stat(c, 'P') / G * (0.5 + stat(c, 'gs') / 200) * pw * (1 - v / v0) / m : 0;   // 모터가 바퀴에 주는 힘
  const drive = push > 0 ? grip * (1 - Math.exp(-push / grip)) : Math.max(-grip, push);   // 세게 밀수록 타이어가 미끄러져 힘을 잃음(살살 밀면 거의 그대로, 한계에 가까우면 헛돎). 마찰이 높을수록 덜 잃음
  const wall = Math.max(0, 1 - stat(c, 'rs') / 100) * K_WALL * v2 / (r || RS) + (r ? K_SCRUB * mu * v2 / r : 0);
  return [drive - ROLL - (sand ? SAND_ROLL : 0) - K_AIR * (stat(c, 'drag') + WING_DRAG * stat(c, 'wing')) * v2 / m - GRAV * slope * (slope < 0 && !seg.loop ? DOWN_G : 1) - wall, v0];
}
// 반환 [넘친 속도, 원인]. 보통 무게였으면 버텼을 때만 가벼움 탓. 고리 안에서는 레일이 감싸 안 뒤집힘
function over(c, seg) {
  if (seg.loop || seg.type === '직진' || seg.type === '모래') return [0];   // 직선엔 반지름이 없어 기본값으로 계산하면 계속 기움 → 직선에선 쌓지 않고 풀림(11-16)
  const r = segR(seg, c.lane) || RS, h = HOLD0 + HOLD_STAB * stat(c, 'stab') + HOLD_WING * stat(c, 'wing'), o = c.speed - Math.sqrt((h + HOLD_W * stat(c, 'w') / BASE.w) * r);
  return [o, o > 0 && c.speed <= Math.sqrt((h + HOLD_W) * r) ? 'light' : 'roller'];
}
// 차마다 씨앗이 정해진 난수(같은 조건이면 같은 결과 → 점검 가능). 뒤집힘 확률: 버티는 속도 대비 넘친 비율(o/한계) × FLIP_P 가 초당 확률(11-13 사용자: 최고 25·안정성 23 차가 코너마다 뒤집히면 안 됨 → 살짝 넘치면 드물게, 많이 넘치면 거의 바로)
const rnd = c => { c.rs = (c.rs + 0x6D2B79F5) >>> 0; let t = Math.imul(c.rs ^ c.rs >>> 15, 1 | c.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const progress = c => c.lap + (c.carry || 0) + c.u / laneLen(c.lane);   // carry = 전반에 달리던 중이던 바퀴 비율(.56)
const lapsOf = c => Math.floor(progress(c));
const ranking = cars => [...cars].sort((a, b) => progress(b) - progress(a));

// 부품 → 차 값 계산은 construct.html statOf, 여기선 값을 받음(안 준 값은 BASE)
// lane 0 = 안쪽, 1 = 바깥. u = 이번 바퀴에서 간 거리(m), pos = 총 거리(옛 시험 화면용)
// 컨디션: 바퀴마다(전반 시작·바퀴 돌 때) 모터 힘이 ±FORM만큼 달라짐 — 같은 차도 매 바퀴 기록이 조금씩 다름
const newForm = c => 1 + (rnd(c) - 0.5) * 2 * FORM;
// seed 없으면 이름에서(점검은 늘 같은 결과), 경주 화면은 매 판 무작위 씨앗을 넘김
function makeCar(name, stat, lane = 0, seed) { const c = { rs: seed ?? [...name].reduce((a, ch) => Math.imul(a ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0, name, stat, lane, lap: 0, u: 0, pos: 0, speed: 0, battery: 1, wear: 0, boost: false, done: null }; c.form = newForm(c); return c; }

// 경기장 8곳(티어 1~8, 어린이 → 프로), 곳마다 상대 2명: 일반(짝수 번호) + 챔피언(홀수). 그 경기장에서 CHAMP_AT승 하면 챔피언 도전, 챔피언을 이기면 뱃지 1개 → 다음 티어 부품이 열림. 뱃지 8개(프로 챔피언)가 최종 목표, 그 뒤엔 프로 챔피언과 계속 겨룸
// 상대 능력은 맵과 무관(맵은 한 판마다 무작위). 0번 lo → 15번 hi를 값마다 같은 비율로 주르륵(stat = lo·(hi/lo)^(번호/15)), 일반 상대만 반 칸 아래(번호−0.5) → 같은 경기장 챔피언이 1.5칸 셈(11-15 사용자: 챔피언이 일반보다 확실히 세게, 일반을 약하게 해도 됨). 1칸 내리면 앞 경기장 챔피언과 같아져 stage.test.js 번호 순서 점검이 깨짐. 세기는 stage.test.js가 점검(그 티어 부품·예산으로 챔피언을 세 맵 다 이김, 기본 차는 1번부터 짐)
// budget = 그 경기장이 주는 조립 예산(티어마다 1.25배), prize = 이기면 상금(일반 ≈ 예산/8, 챔피언 2배), lose = 지면 상금. 돈은 임시값
const TIER_COUNT = 8, CHAMP_AT = [1, 2, 2, 2, 2, 2, 2, 2];   // CHAMP_AT[티어] = 챔피언 도전까지 그 경기장 승수 → 누적 2·5·8…23승에 뱃지. 승수는 여기 한 곳에서 바꿈
const KINDS = ['직선형', '코너형', '균형형'], KIND_TIP = { 직선형: '직선이 빠르고 코너가 약해요', 코너형: '코너에 강하고 직선이 느려요', 균형형: '고르게 달려요' }, RIVAL_TILT = { 직선형: { P: 1.06, drag: 0.9, stab: 0.9, mu: 1.08 }, 코너형: { P: 1.05, drag: 1.1, stab: 0.99, rs: 1.1, mu: 0.96 }, 균형형: {} };
const RIVALS = (() => {
  const lo = { P: 1400, V: 200, G: 0.55, w: 1050, drag: 34, gs: 80, rs: 60, stab: 55, mu: 60 }, hi = { P: 2300, V: 200, G: 0.8, w: 520, drag: 11, gs: 100, rs: 100, stab: 110, mu: 110 };
  const arenas = ['어린이 경기장', '새싹 경기장', '골목 경기장', '시민 경기장', '지역 경기장', '전국 경기장', '국제 경기장', '프로 경기장'];
  const names = ['참새', '다람쥐', '토끼', '여우', '늑대', '매', '표범', '독수리', '검은별', '은빛별', '회오리', '폭풍', '천둥', '해일', '유성', '태양'];
  // car = 상대 차 [몸체, 줄무늬] 색 = 초상(img/rival-번호.jpg) 헬멧 색. 몸체 노랑(내 차)·파랑(retro 바닥)은 피함. 초상 동물: 검은별 흑표범, 은빛별 백호, 회오리 레서판다, 폭풍 곰, 천둥 황소, 해일 해달, 유성 치타, 태양 사자
  const cars = [['#9a6a3e', '#f3e2c0'], ['#b8662a', '#fff1d6'], ['#ff8fb1', '#ffffff'], ['#f26b1d', '#ffffff'], ['#8a94a3', '#2b3a6b'], ['#8a5a2b', '#ffd23f'], ['#f0e0b0', '#2b2b2b'], ['#5a3a22', '#ffffff'],
    ['#1f1f24', '#ffcc1f'], ['#c9ced6', '#d9772b'], ['#3fb6c0', '#ffffff'], ['#4a4f5c', '#5fd3ff'], ['#9a7fd6', '#ffe14d'], ['#eef3f8', '#4a8fd8'], ['#d0302c', '#ff9d1f'], ['#ff8a1f', '#ffd23f']];
  // shell = 완성차 그림 번호(img/cars/car_0~7.png). 경기장 티어(뱃지 잠금)에 맞춰 배정: 0·2·4·5(뱃지0), 3·7(대형, 뱃지1+), 1(카본대형윙, 뱃지2+), 6(티타늄·별빛계열, 뱃지4+)
  const shells = [0, 4, 2, 5, 7, 1, 2, 5, 0, 6, 4, 3, 1, 6, 1, 6];
  return names.map((name, i) => { const tier = i >> 1, champ = i % 2 === 1, budget = Math.round(40 * 1.25 ** tier) * 1000;
    const kind = KINDS[i % 3], tilt = RIVAL_TILT[kind];   // 번호가 3씩 돌며 직선형·코너형·균형형, 같은 번호 값에서 몇 값만 ±(한쪽이 세지면 다른 쪽이 약해짐)
    return { arena: arenas[tier], tier, champ, name, kind, tip: KIND_TIP[kind], car: cars[i], shell: shells[i], stat: Object.fromEntries(Object.keys(lo).map(k => [k, lo[k] * (hi[k] / lo[k]) ** ((champ ? i : i - 0.5) / (names.length - 1)) * (tilt[k] || 1)])), prize: Math.round(budget / 8 / 500) * 500 * (champ ? 2 : 1), lose: 0, budget }; });
})();
const ENTRY_FEE = 1000;   // 경기장 입장료(경기 전 소개 화면에서 참가를 누를 때 동네 저장 SIM.SAVE에서 빼고 paid=1, 경기장에서 돌아오면 동네가 paid=0). 이름을 SIM.ENTRY와 다르게: 페이지가 같은 이름을 const로 또 만들면 브라우저가 그 페이지 스크립트를 통째로 멈춤(11-15 town.html)
// 공원 연습장 상대 3명(경기장 총 승수로 센 아이가 나옴, rivalOf). 기본 차(BASE)가 셋 다 이길 만큼 약함(sim.test.js가 점검). 임시값. stat은 BASE에서 다른 값만 적음
const KIDS = [{ name: '하늘이', stat: { P: 900, V: 170 }, prize: 2500, lose: 500 }, { name: '보리', stat: { P: 1000, V: 175, stab: 40 }, prize: 2500, lose: 500 }, { name: '다온이', stat: { P: 1000, V: 185 }, prize: 2500, lose: 500 }];
// 부품 잠금: 부품 값(pr)이 경계를 하나 넘을 때마다 뱃지 1개 더 필요(5000 이하 0개 … 21000 넘으면 7개). 경계는 티어마다 그 예산으로 챔피언을 이기는 조립을 돌려 찾아 잰 값(stage.test.js가 점검)
// 기본 맵 3개(t-m4.html ?map=key). 경기장 맵은 동네가 한 판마다 무작위로 뽑아 저장·주소로 넘김(상대 세기와 따로)
const MAPS = [{ key: 'flat', name: '하이웨이' }, { key: 'hill', name: '마운틴' }, { key: 'ring', name: '더블루프' }, { key: 'tech', name: '사막테크' }];
const rivalOf = w => Math.min(Math.floor(w / 2), KIDS.length - 1);   // 공원 아이: 경기장에서 이길수록 센 아이
const PR_EDGE = [5000, 7000, 9000, 12000, 15000, 18000, 21000], badgesFor = pr => PR_EDGE.filter(e => pr > e).length;
// 지금 경기장 상대 번호: 뱃지 수 = 지금 티어, 그 경기장 승수가 CHAMP_AT에 닿으면 챔피언. 뱃지 8개 뒤엔 프로 챔피언
const arenaRivalOf = (badges, tierWins) => badges >= TIER_COUNT ? 2 * TIER_COUNT - 1 : 2 * badges + (tierWins >= CHAMP_AT[badges] ? 1 : 0);

const segmentAt = (u, lane = 0) => segStart(u, lane)[0];

// 고리(구간에 loop:true): 앞 절반은 가파른 오르막·뒤 절반은 내리막(기울기 = LOOP_G×sin). 오르막(고리 포함)에서 힘이 달려 멈추면 뒤로 굴러 내려가 밑에서 재도전 — 원작 명세 4절 "못 넘으면". 출발선 바로 앞 고리(도움닫기 RUNUP m 미만)는 한 번 봐줌
const RUNUP = 6, ROLL_ACC = 4, ROLL_MAX = 2.5, ROLL_FRIC = 4;
function segStart(u, lane) { let p = u % laneLen(lane), s = u - p; for (const g of TRACK) { if (p < segLen(g, lane)) return [g, s]; p -= segLen(g, lane); s += segLen(g, lane); } return [TRACK[TRACK.length - 1], s]; }

// 위치만 봐도 알 수 있는 중계: 선두 교체(막판엔 "역전")·접전. 상태는 cars 배열에 붙임(cars.lead). 간격 LEAD_GAP바퀴 넘게 벌어져야 선두가 바뀐 것으로 쳐서 나란히 달릴 때 문장이 깜빡이지 않고, 같은 종류 문장은 OT_GAP초 이상 띄움. 문장은 목록마다 돌려 씀(list.n, 경주가 바뀌어도 이어서)
// shortcut: 조사(가·와)는 차 이름이 전부 모음으로 끝난다고 보고 고정(호·이·리), 이름이 받침으로 끝나면 고치기
const LEAD_GAP = 0.02, OT_GAP = 4, CLOSE_GAP = 0.05, CLOSE_EVERY = 12, LAST = 10;
const OVERTAKE = [w => `${w.name}가 추월! 선두 교체`, w => `${w.name}가 앞으로 치고 나감`, w => `선두가 바뀜! ${w.name}`];
const REVERSE = [w => `막판 역전! ${w.name}가 앞서 나감`, w => `${w.name}, 끝나기 직전에 뒤집음!`];
const CLOSE = [(a, b) => `${a.name}와 ${b.name} 나란히! 접전`, () => '간격이 거의 없음, 누가 이길지 몰라', (a, b) => `${b.name}가 바짝 붙음`];
function commentary(cars, t, say) {
  if (cars.length < 2 || cars.some(c => c.done !== null)) return;
  const [top, second] = ranking(cars), gap = progress(top) - progress(second), pick = list => list[(list.n = (list.n || 0) + 1) % list.length];
  if (gap > LEAD_GAP && top !== cars.lead) {
    if (cars.lead && t - (cars.otT ?? -OT_GAP) >= OT_GAP) { say.push((t >= RACE_TIME - LAST ? pick(REVERSE) : pick(OVERTAKE))(top)); cars.otT = t; }
    cars.lead = top;
  } else if (gap < CLOSE_GAP && t > 10 && cars.every(c => c.speed > 1 && !(c.flip > 0)) && t - (cars.otT ?? -OT_GAP) >= OT_GAP && t - (cars.closeT ?? -CLOSE_EVERY) >= CLOSE_EVERY) {
    say.push(pick(CLOSE)(top, second)); cars.closeT = t;
  }
}

// dt초만큼 진행. 반환: 이번에 새로 생긴 중계 문장들
function step(cars, t, dt) {
  const say = [];
  if (t >= RACE_TIME / 2 && t - dt < RACE_TIME / 2) { say.push('전반 끝! 전지 교체, 안쪽·바깥 줄 교대');
    for (const c of cars) { c.battery = 1; c.carry = (c.carry || 0) + c.u / laneLen(c.lane); c.lane = 1 - c.lane; c.u = 0; c.speed = 0; c.tilt = 0; c.flip = 0; } } // 간 거리(1.56바퀴)는 그대로 쌓고, 차만 출발선으로 돌아가 거기서부터 이어 달림
  for (const c of cars) {
    if (c.done !== null) continue;
    if (c.stop > 0) { c.stop -= dt; c.speed = 0; continue; } // 서 있는 시간(정비 뒤 패널티·출발 버튼 누르기 전). 그동안 전지는 안 닳음
    if (c.flip > 0) { c.flip -= dt; c.speed = 0; if (c.flip <= 0) { c.tilt = 0; say.push(`${c.name} 다시 달림`); } continue; }
    if (c.roll) { // 못 넘고 뒤로 굴러 내려가는 중(전복 안 함): 고리 오르막에선 중력으로 굴러 빨라지고, 평지에 내려오면 마찰로 서서히 멈춤
      const on = c.u > c.rollS;
      c.speed = on ? Math.max(-ROLL_MAX, c.speed - ROLL_ACC * dt) : Math.min(0, c.speed + ROLL_FRIC * dt);
      c.u = Math.max(0, c.u + c.speed * dt); c.pos += c.speed * dt; c.boost = false; c.bt = 0;
      if (!on && c.speed === 0 || c.u === 0) { c.roll = false; c.speed = 0; c.lpStart = undefined; }
      continue;
    }
    if (c.speed < 0.3) c.run = 0; // 서 있다 출발했으면 도움닫기 거리(run)부터 다시 — 출발선 바로 앞 고리에서 속도가 없다고 밀리지 않게
    const [seg, segS] = segStart(c.u, c.lane), fr = (c.u - segS) / segLen(seg, c.lane);
    if (seg.loop) {
      if (c.lpStart !== segS) { c.lpStart = segS; c.lpFree = (c.run || 0) < RUNUP && !c.rolled; }
      if (fr > 0.5) c.rolled = false; // 꼭대기를 넘으면 밀림 이력 끝
    } else c.lpStart = undefined;
    const slope = seg.loop ? (c.lpFree ? 0 : LOOP_G * Math.sin(2 * Math.PI * fr)) : seg.slope || 0, [a, v0] = force(c, seg, slope);
    if (slope > 0 && c.speed <= 0.3 && a < 0) { c.roll = true; c.rolled = true; c.rollS = segS; c.boost = false; c.bt = 0; say.push(`${c.name} ${seg.loop ? '고리를' : '오르막을'} 못 넘고 뒤로 밀림!`); continue; }
    c.speed = Math.max(0, c.speed + a * dt);
    // 부스트: 직선에서 BOOST_V보다 빠르면 한 번 터지고 쉬어야 다시 터짐(빠를수록 길게·자주, 중간 티어부터). 원작처럼 불꽃·소리뿐이고 속도는 안 바뀜(빠른 차라는 표시)
    c.bt = Math.max(0, (c.bt || 0) - dt); c.bcd = Math.max(0, (c.bcd || 0) - dt);
    if (c.bt <= 0 && c.bcd <= 0 && seg.type === '직진' && c.speed >= BOOST_V) { const f = Math.min(1, (c.speed - BOOST_V) / (BOOST_TOP - BOOST_V)); c.bt = 1 + 0.8 * f; c.bcd = c.bt + 4.5 - 3.5 * f;   // 7.0에서 1초 터지고 4.5초 쉼 → 9.4 근처에선 1.8초 터지고 1초 쉼(거의 계속)
    say.push(`${c.name}, ${seg.type}에서 부스트!`); }
    c.boost = c.bt > 0;
    const [o, why] = over(c, seg), was = c.tilt || 0;
    if (o > 0) c.why = WHY[why]; // 화면·중계가 쓰는 "왜 흔들리나"
    c.tilt = Math.min(1, Math.max(0, was + (o > 0 ? o * TILT : -RECOVER * (seg.type === '직진' ? STRAIGHT_RECOVER : 1)) * dt));   // 1에서 멈춤: 뒤집힘은 아래 확률로만
    // wob = 흔들림을 알린 상태. 완전히 내려앉아야(0) 풀림 → 같은 흔들림을 여러 번 중계하지 않음
    if (c.tilt >= 0.5 && !c.wob) { c.wob = true; say.push(`${c.name} 흔들림! ${c.why}`); }
    if (c.wob && c.tilt === 0) { c.wob = false; say.push(`${c.name} 다시 자리 잡음`); }
    if (c.tilt >= 1 && rnd(c) < Math.min(1, (o / (c.speed - o)) * FLIP_P * dt)) { c.wob = false; c.flip = FLIP_TIME; c.speed = 0; c.boost = false; c.bt = 0; say.push(`${c.name} 코스 밖으로 날아감! ${c.why}`); continue; }
    c.pos += c.speed * dt; c.u += c.speed * dt; c.run = (c.run || 0) + c.speed * dt;
    if (c.u >= laneLen(c.lane)) { c.u -= laneLen(c.lane); c.lap++; c.form = newForm(c); say.push(`${c.name} ${c.lap}바퀴`); }
    const wr = dt * WEAR_RATE * stat(c, 'wear');
    if (c.seatRate) { c.seats = c.seats.map((w, i) => Math.min(1, w + wr * c.seatRate[i])); c.wear = meanWear(c); } else c.wear = Math.min(1, c.wear + wr);
    c.battery = Math.max(0, c.battery - dt * DRAIN * stat(c, 'drain') * (0.7 + 0.8 * (v0 > 0 ? Math.min(1, Math.max(0, 1 - c.speed / v0)) : 0))); // 모터가 힘들게 돌수록(무부하 속도보다 한참 느릴수록) 전지를 더 먹음
  }
  commentary(cars, t, say);
  if (t >= RACE_TIME && cars[0].done === null) {
    for (const c of cars) c.done = t;
    const [w, l] = ranking(cars);
    say.push(lapsOf(w) === lapsOf(l) ? `시간 끝! 같은 ${lapsOf(w)}바퀴, 조금 더 간 ${w.name} 승` : `시간 끝! ${w.name} ${lapsOf(w)}바퀴로 승`);
  }
  return say;
}

// 사람이 '뒤로' 버튼으로 막힌 차를 조금씩 뒤로 빼 도움닫기 자리를 만듦(원작 방식). 누를 때마다 d칸, 필요한 만큼 여러 번
function pullBack(c, d = 1.5) {
  if (c.flip > 0 || c.stop > 0) return;
  const [g, gs] = segStart(c.u, c.lane), hill = g.loop && c.u > gs; // 고리 오르막 위·굴러 내려오는 중에도 당길 수 있음(속도는 그대로, 위치만 트랙 따라 뒤로)
  if (c.roll && c.u < d) { c.pos -= c.u; c.u = 0; return; } // 굴러 내려오는 중엔 출발선 뒤로 넘기지 않음(넘기면 rollS 기준이 틀어져 한 바퀴 통째로 굴러감)
  c.u -= d; c.pos -= d; if (c.u < 0) { c.u += laneLen(c.lane); c.lap--; } // 출발선 뒤로도 당길 수 있음(바퀴 하나 전 끝자락으로)
  if (!hill && !c.roll) { c.speed = 0; c.run = 0; c.lpStart = undefined; c.boost = false; c.bt = 0; } // 평지에선 멈춰 세움
}

function runRace(cars, dt = 0.05) {
  const log = [];
  let t = 0;
  while (cars.some(c => c.done === null)) { t += dt; for (const s of step(cars, t, dt)) log.push(s); }
  return log;
}

// TEST 성능표(경주와 같은 force·over, 새 차). top 직선 최고 · t90 그 90%까지 s · hill 기울기 .15 속도(0 = 못 오름) · corner 반지름 2m 코너 버팀 속도. 속도 m/s
function profile(stat) {
  const c = { ...makeCar('시험', stat), form: 1 }, dt = 0.05, run = (seg, slope, v, T) => { c.speed = v; let t = 0; for (; t < T; t += dt) { const [a] = force(c, seg, slope); c.speed = Math.max(0, c.speed + a * dt); if (slope > 0 && c.speed <= 0.3 && a < 0) return { v: 0 }; if (Math.abs(a) < 1e-4) break; } return { v: c.speed }; };
  const flat = { type: '직진', len: 40 }, ring = { type: '코너', len: 25, r: 2 }, top = run(flat, 0, 0, 60).v;
  let t90 = null; c.speed = 0; for (let t = 0; t < 60; t += dt) { const [a] = force(c, flat, 0); c.speed += a * dt; if (c.speed >= 0.9 * top) { t90 = t + dt; break; } }
  c.speed = 1; const corner = 1 - over(c, ring)[0];
  return { top, t90, hill: run({ type: '오르막', len: 20, slope: 0.15 }, 0.15, top, 30).v, corner };
}
function setTrack(segs) {
  TRACK.splice(0, TRACK.length, ...segs);
}
const SIM = { profile, BASE, RIVALS, ENTRY: ENTRY_FEE, SAVE: 'minicar01-town2', MAPS, KIDS, TIERS: TIER_COUNT, CHALLENGE: CHAMP_AT, arenaRival: arenaRivalOf, needBadges: badgesFor, rivalAt: rivalOf, pullBack, FLIP_TIME, WHY, over, TRACK, TRACK_LEN, RACE_TIME, segLen, laneLen, lapsOf, progress, ranking, makeCar, segmentAt, force, step, runRace, setSeats, setTrack, slowOf };
if (typeof module !== 'undefined') module.exports = SIM; else window.SIM = SIM;

// node sim.js → 자체 점검(sim.test.js)
if (typeof require !== 'undefined' && require.main === module) require('./sim.test.js');
