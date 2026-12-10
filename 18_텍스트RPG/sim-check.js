// 규칙 점검: node sim-check.js — 자동(+물러나기) 기준으로 사냥터별 생존·물러남·레벨 속도 확인
// 시간: 한 교환(내 차례 tick + 적 차례 tick) = TICK초. 장비는 안 낀 맨몸, 죽으면 같은 레벨 새 캐릭터로 다시(죽음 횟수를 세려고)
const G = require('./web/game.js');
const RATE = G.RARE.rate, MIN = 10, N = 60; // 한 칸당 N번 돌려 평균
let FREEZE = false; // 레벨 고정: 경험치를 아주 음수로 둬 레벨 업(회복)이 안 일어나게(새 Lv1 시험만 레벨이 오른다)
const mk = (L, gr, stopOn) => { const s = G.fresh();  s.stopOn = stopOn; s.stopAt = 0.3; G.startRun(s); G.pickGround(s, gr.id); s.L = L; s.hp = G.maxHp(s); if (FREEZE) s.exp = -1e9; return s; };
function run(L, gr, stopOn, minutes = MIN) {
  let s = mk(L, gr, stopOn), deaths = 0, back = 0, inn = 0, fled = 0, t = 0, kills = 0, gold = 0, lv = L, lvs = L;
  while (t < minutes * 60) {
    const q = s.logSeq, d = s.deaths, k = G.totalKills(s), L0 = s.L;
    G.tick(s); let g = 0; while (s.pend && g++ < 12) G.tick(s); t += G.TICK; // 한 교환
    const n = Math.min(s.log.length, s.logSeq - q), ls = s.log.slice(-n);
    back += ls.filter(l => l.includes('모닥불로 물러난다') || l.includes('마을로 물러난다')).length; inn += ls.filter(l => l.includes('모닥불 앞에서 푹 쉬었다') || l.includes('여관에서')).length; fled += ls.filter(l => l.includes('도망쳐')).length;
    kills += G.totalKills(s) - k; lv = Math.max(lv, s.L);
    if (s.deaths > d) { deaths++; gold += 0; s = mk(L, gr, stopOn); }
  }
  return { deaths, back, inn, fled, kills: kills / minutes, gold: s.gold, lv, nodie: deaths === 0 ? 1 : 0 };
}
const avg = (L, gr, stopOn, minutes) => { const a = Array.from({ length: N }, () => run(L, gr, stopOn, minutes)), m = k => a.reduce((x, r) => x + r[k], 0) / N; return { deaths: m('deaths'), back: m('back'), inn: m('inn'), fled: m('fled'), kills: m('kills'), gold: m('gold'), lv: m('lv'), nodie: m('nodie') }; };
const f = (x, d = 1) => x.toFixed(d), row = r => `죽음 ${f(r.deaths)} · 물러남 ${f(r.back)}(여관 ${f(r.inn)}) · 도망 ${f(r.fled)} · 분당 처치 ${f(r.kills)} · 끝 골드 ${f(r.gold, 0)} · 끝 Lv ${f(r.lv)} · 안 죽은 비율 ${f(r.nodie * 100, 0)}%`;
// (a) 새 Lv1(강화 0·장비 없음·자동·물러남 30%)이 슬라임 주인을 처음 만나기까지(분)와 첫 만남 결과(이김·물러남·죽음)
{ const R = Array.from({ length: 100 }, () => { const s = G.fresh(); s.stopOn = true; s.stopAt = 0.3; G.startRun(s); G.pickGround(s, 'slime'); let t = 0, tb = null, out = null;
    while (t < 2400 && !s.deaths && !out) { const d = s.deaths; G.tick(s); let g = 0; while (s.pend && g++ < 12) G.tick(s); t += G.TICK; if (s.rare && s.rare.boss && tb === null) tb = t / 60;
      if (tb !== null) out = s.deaths > d ? '죽음' : s.bossDown.slime ? '이김' : s.rare && s.rare.boss ? null : '물러남'; }
    return { tb, out }; }), ok = R.filter(r => r.tb !== null), tm = ok.map(r => r.tb).sort((x, y) => x - y), pc = k => f(ok.filter(r => r.out === k).length / ok.length * 100, 0) + '%';
  console.log(`(a) 새 Lv1 첫 슬라임 주인: 만난 ${ok.length}/100 · 도달 중앙 ${f(tm[tm.length >> 1])}분(${f(tm[0])}~${f(tm[tm.length - 1])}) · 첫 만남 이김 ${pc('이김')} · 물러남 ${pc('물러남')} · 죽음 ${pc('죽음')}`); }
// (b) 꺼 둔 동안 진행 8시간(catchUp): 걸린 ms·죽음·처치·레벨·마을 다녀온 횟수
for (const [L, id] of [[10, 'goblin'], [5, 'goblin']]) { const s = G.fresh(); s.name = '시험'; s.race = 'human'; G.startRun(s); G.pickGround(s, id); s.L = L; s.hp = G.maxHp(s); const t0 = Date.now(), r = G.catchUp(s, G.OFFLINE_CAP), ms = Date.now() - t0;
  console.log(`(b) catchUp 8시간 Lv${L} ${G.gOf(id).name}: ${ms}ms · 죽음 ${s.deaths} · 처치 ${r.kills} · Lv ${r.lv0}→${r.lv1} · 마을 ${r.back}번 · 장비 ${r.gear} · 탐험 ${r.ex0}→${r.ex1}% · 주인 대기 ${r.boss ? '예' : '아니오'}`); }
console.log('(c) 기존 표');
for (const [label, rate] of [['변이 켬', RATE]]) {
  G.RARE.rate = rate; console.log('== ' + label + ' (RARE.rate=' + rate + ', ' + MIN + '분 × ' + N + '회 평균, 위험하면 물러남 켬 30%) ==');
  const sl = G.GROUNDS[0]; FREEZE = false; console.log(`새 Lv1 슬라임 평원(레벨 오름): ${row(avg(1, sl, true))}`); FREEZE = true;
  for (const gr of G.GROUNDS) for (const d of [0, 3]) { const L = Math.max(1, gr.rec - d); if (d && L === gr.rec) continue; console.log(`${gr.name} Lv${L}(추천${d ? '-' + d : ''}): ${row(avg(L, gr, true))}`); }
}
G.RARE.rate = 0; FREEZE = true;
console.log('== 물러남 끔(죽을 때까지) 비교, 변이 끔 ==');
for (const gr of G.GROUNDS.slice(1)) console.log(`${gr.name} Lv${gr.rec}: ${row(avg(gr.rec, gr, false))}`);
// 사냥터별로 "몇 레벨이면 10분 안 죽고 버티나"(물러남 켠 채, 죽음 0인 비율이 80% 넘는 첫 레벨, 변이 끔)
for (const gr of G.GROUNDS.slice(1)) { let ok = null; for (let L = 1; L <= 80 && ok === null; L++) if (avg(L, gr, true).nodie >= 0.8) ok = L; console.log(`${gr.name}: 레벨 ${ok}부터 죽음 없이 10분(추천 ${gr.rec})`); }
G.RARE.rate = RATE; FREEZE = false;
// 첫 죽음 경제: 슬라임 Lv1 새 캐릭터가 죽을 때 받는 영혼 조각과 첫 강화 값
{ const a = Array.from({ length: N }, () => { const s = G.fresh(); s.stopOn = false; G.startRun(s); G.pickGround(s, 'slime'); let t = 0; while (!s.deaths && t++ < 5000) G.tick(s); return { L: s.lastDeath && s.lastDeath.L, rp: s.rp }; }), m = k => a.reduce((x, r) => x + r[k], 0) / N; console.log(`첫 죽음(물러남 끔, ${N}회 평균): Lv.${f(m('L'))} 조각 ${f(m('rp'))}(최소 ${Math.min(...a.map(r => r.rp))}) / 첫 강화 비용 ${G.upgCost(0)}, 조각 1개로 첫 강화 가능 ${a.every(r => r.rp >= G.upgCost(0)) ? '예' : '아니오'}`); }
// 직접 vs 자동: 슬라임 평원에서 같은 5분(300초), 물러남 끔
function trial(manual) {
  const s = G.fresh(); s.stopOn = false; G.startRun(s); G.pickGround(s, 'slime'); G.setManual(s, manual);
  if (manual) for (let sec = 0; sec < 300 && !s.deaths; sec += G.ENEMY_T) { if (s.after) G.onward(s); G.act(s, 'attack'); do G.enemyTurn(s); while (s.pend); }
  else for (let t = 0; t < 300 / G.TICK && !s.deaths; t++) { G.tick(s); while (s.pend) G.tick(s); }
  return `Lv.${s.L} 처치 ${G.totalKills(s)}`;
}
console.log('5분 슬라임 평원 — 자동:', trial(false), '/ 직접(초당 1번 단순 공격):', trial(true));
