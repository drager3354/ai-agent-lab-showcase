// 경기장 8단계·5대 서킷 균형 및 폐곡선 점검 (node 시험/stage.test.js)
const assert = require('assert');
const fs = require('fs');
const SIM = require('./sim.js');
const PARTS = require('./parts.js');
const TRACKS = require('./tracks.js');

// 1. 5대 서킷 전부 수학적으로 정확히 닫히는지 검사
for (const key of TRACKS.LIST) {
  const tr = TRACKS.compileTrack(key);
  assert(tr.closed, `${key} 서킷이 닫히지 않음 (err=${tr.closeErr})`);
  const segs = tr.simSegments();
  assert(segs.length >= 8, `${key} 구간 수 부족`);
}

const kinds = ['차체 위', '차체 아래', '모터', '기어', '전지', '타이어', '롤러'];
const onOf = build => {
  const o = Object.fromEntries(kinds.map((k, i) => [k, build[i]]));
  const on = {};
  for (const t of PARTS.SEAT) on[t.key] = o[t.k];
  return on;
};
const cost = build => PARTS.buildCost(onOf(build));

// 2. 모든 부품 색상·티어 해금(뱃지 0~7 구간) 점검
for (const k of kinds) {
  for (let t = 0; t < SIM.TIERS; t++) {
    assert(PARTS.SLOTS[k].some(o => SIM.needBadges(o.pr) === t), `${k}: ${t + 1}티어 부품 없음`);
  }
  assert(PARTS.SLOTS[k].length <= 36, `${k}: 부품 36개 초과`);
  assert(PARTS.SLOTS[k].every(o => /^#[0-9a-f]{6}$/i.test(o.col)), `${k}: 색상 누락`);
}

// 3. 4대 챔피언십 맵(flat·hill·ring·tech) × 8티어 챔피언 밸런스 점검
const N = 8;
function duel(mapKey, rivalIdx, build) {
  const tr = TRACKS.compileTrack(mapKey);
  SIM.setTrack(tr.simSegments());
  const st = PARTS.raceStatOf(onOf(build));
  const R = SIM.RIVALS[rivalIdx];
  let gap = 0, win = 0, stuck = 0;
  for (let k = 1; k <= N; k++) {
    const me = SIM.makeCar('나', { ...st, wear: 0 }, 0, k * 7919);
    const rv = SIM.makeCar(R.name, { ...R.stat, wear: 0 }, 1, k * 104729 + 17);
    const log = SIM.runRace([me, rv]);
    const g = SIM.progress(me) - SIM.progress(rv);
    gap += g / N; win += (g > 0) / N;
    stuck = Math.max(stuck, log.filter(x => x.startsWith(R.name + ' 고리')).length);
  }
  return { gap, win, stuck };
}

const RECIPE = [
  { flat: [5, 0, 1, 1, 3, 5, 1], hill: [5, 5, 1, 1, 3, 3, 1], ring: [5, 5, 1, 1, 3, 3, 1], tech: [14, 0, 1, 1, 3, 5, 1] },
  { flat: [7, 2, 2, 0, 3, 3, 1], hill: [2, 7, 1, 1, 3, 3, 1], ring: [2, 0, 2, 1, 3, 0, 4], tech: [2, 7, 2, 0, 3, 3, 1] },
  { flat: [2, 2, 4, 4, 3, 0, 4], hill: [2, 4, 4, 4, 4, 3, 1], ring: [7, 2, 4, 4, 3, 0, 4], tech: [16, 4, 4, 4, 3, 3, 1] },
  { flat: [2, 11, 4, 4, 0, 2, 4], hill: [2, 11, 4, 4, 3, 3, 4], ring: [2, 2, 4, 4, 5, 1, 4], tech: [2, 11, 4, 4, 3, 3, 4] },
  { flat: [9, 12, 8, 4, 5, 1, 4], hill: [9, 11, 4, 4, 3, 6, 4], ring: [9, 4, 4, 4, 5, 0, 8], tech: [9, 4, 4, 4, 3, 6, 4] },
  { flat: [9, 9, 8, 4, 0, 5, 6], hill: [9, 11, 9, 4, 6, 6, 4], ring: [9, 9, 5, 4, 3, 5, 6], tech: [16, 9, 9, 4, 8, 6, 4] },
  { flat: [12, 13, 5, 4, 6, 6, 6], hill: [10, 9, 6, 4, 3, 6, 6], ring: [12, 13, 6, 4, 7, 6, 8], tech: [2, 13, 6, 4, 0, 6, 6] },
  { flat: [12, 10, 7, 4, 6, 6, 7], hill: [13, 10, 7, 4, 6, 6, 6], ring: [12, 10, 7, 4, 5, 6, 7], tech: [12, 13, 7, 4, 6, 6, 7] }
];

const maps = TRACKS.ARENA_KEYS;
const BASE = [0, 0, 0, 0, 0, 0, 0];
const out = [];

for (let t = 0; t < RECIPE.length; t++) {
  for (const mp of maps) {
    const r = 2 * t + 1, R = SIM.RIVALS[r], b = RECIPE[t][mp];
    const v = duel(mp, r, b), base = duel(mp, r, BASE);
    out.push(`${R.name}@${mp} ${v.gap.toFixed(2)}(${Math.round(v.win * N)}/${N})`);
    assert(b.every((o, i) => SIM.needBadges(PARTS.SLOTS[kinds[i]][o].pr) <= t), `${mp} ${t + 1}티어 잠금 위반`);
    assert(cost(b) <= R.budget, `${mp} ${t + 1}티어 예산 초과 ${cost(b)} > ${R.budget}`);
    assert(v.win >= 0.75, `${t + 1}티어 ${mp}: 챔피언 승률 부족 (${Math.round(v.win * N)}/${N})`);
    assert(v.gap >= 0.05, `${t + 1}티어 ${mp}: 맞춤 조립 우위 부족 (${v.gap.toFixed(2)})`);
    assert(t === 0 || v.stuck === 0, `${mp} 맵에서 ${t + 1}티어 챔피언이 고리에 막힘`);
  }
}

// 4. 상대 번호 순서대로 세지는지 (4맵 평균)
const avg = SIM.RIVALS.map((_, r) => maps.reduce((s, mp) => s + duel(mp, r, BASE).gap, 0) / maps.length);
assert(avg.every((x, r) => r === 0 || x < avg[r - 1]), '상대 세기 순서 깨짐: ' + avg.map(x => x.toFixed(2)));

// 5. smartPreset이 예산 내에서 합법적인 조립을 만드는지
for (let t = 0; t < SIM.TIERS; t++) {
  const R = SIM.RIVALS[2 * t + 1];
  for (const mp of maps) {
    const pb = PARTS.smartPreset(R.budget, t, mp, SIM);
    assert(PARTS.buildCost(pb) <= R.budget, `smartPreset 예산 초과 t=${t} mp=${mp}`);
  }
}

// 6. sfx.js 필수 함수 확인
const sfx = fs.readFileSync(__dirname + '/sfx.js', 'utf8');
for (const n of ['timeup', 'win', 'lose', 'race', 'stopSong', 'click', 'equip', 'getVol', 'setVol']) {
  assert(sfx.includes(n + '(') || sfx.includes(n + ':') || sfx.includes('api.' + n + '='), `sfx.js에 ${n} 누락`);
}

console.log(`단계 점검 통과 (5서킷 폐곡선 · 8티어×4맵=${RECIPE.length * maps.length}조합 · smartPreset · SFX): ` + out.slice(0, 8).join(' · ') + ' ...');
