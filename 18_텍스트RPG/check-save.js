// 저장·핵심 전투 규칙 점검: node check-save.js
const assert = require('assert');
const G = require('./web/game.js');

const old = G.fresh();
old.name = '시험'; old.rp = 7; old.kills = { slime: 3 }; old.graves = [{ n: 1 }];
old.bag = { weapon: { slot: 'weapon', grade: 1, name: '옛 검', style: '전사', lv: 1, stats: { atk: 3 } } };
delete old.upg.exp; delete old.flags; delete old.deathsBy;
const s = G.revive(JSON.parse(JSON.stringify(old)));

assert.strictEqual(s.name, '시험');
assert.strictEqual(s.rp, 7);
assert.strictEqual(s.kills.slime, 3);
assert.strictEqual(s.kills.goblin, 0, '안쪽 빈 칸(새 사냥터 처치 수)도 채운다');
assert.strictEqual(s.upg.exp, 0);
assert.deepStrictEqual(s.flags, {});
assert.strictEqual(s.deathsBy.lava, 0);
assert.strictEqual(s.graves.length, 1, '배열은 덮어쓰지 않는다');
assert.strictEqual(s.rare, null);
assert.strictEqual(s.loot.length, 1, '옛 bag 장비는 loot로 이관된다');
assert.strictEqual(s.bag, undefined, '이관 후 불필요한 bag 키는 제거된다');

// 결정적 전투 검증용 헬퍼 (Math.random을 잠시 0.5로 고정 후 복원)
function withFixedRand(fn) {
  const orig = Math.random;
  Math.random = () => 0.5;
  try { fn(); } finally { Math.random = orig; }
}

withFixedRand(() => {
  // 1) 비율 방어: 방어가 적 공격보다 훨씬 높아도 1뎀 고정되지 않고, 방어가 높을수록 피해는 줄어든다
  const mkFight = defBonus => {
    const t = G.fresh(); G.startRun(t); t.name = '방어'; t.race = 'human'; t.L = 10;
    if (defBonus) t.equip.body = { slot: 'body', grade: 4, name: '판금 갑옷', style: '전사', lv: 1, stats: { def: defBonus } };
    t.hp = G.maxHp(t); t.ground = 'goblin'; t.foe = { n: '고블린', role: 'base', cls: 'melee', hp: 100, max: 100, atk: 20, exp: 10, lv: 5 };
    t.mhp = 100; t.pack = []; t.mv = 'club'; t.intent = 'normal';
    t.pend = { act: G.ACTIONS.attack, taken: 1, manual: false };
    G.enemyTurn(t);
    return t.ev.took;
  };
  const dLow = mkFight(0), dHigh = mkFight(40);
  assert.ok(dHigh > 1, '방어가 높아도 비율 방어로 1뎀 고정 방지 (' + dHigh + ')');
  assert.ok(dHigh < dLow, '방어가 높을수록 받는 피해는 줄어야 한다 (' + dHigh + ' < ' + dLow + ')');

  // 2) MAX_RUNES = 4 상한 치환 및 구 6각인 세이브 호환
  const r = G.fresh(); G.startRun(r); r.name = '각인'; r.race = 'human';
  r.runes = ['bloodlust', 'ember_edge', 'heavy_coat', 'iron_will'];
  const rp0 = r.rp, bl0 = r.bless;
  assert.strictEqual(G.grantRuneDraft(r, '테스트'), false, '4칸이 차면 각인 드래프트 대신 응축 보상');
  assert.strictEqual(r.rp, rp0 + 1);
  assert.strictEqual(r.bless, bl0 + 6);
  assert.strictEqual(r.runeQueue, 0);
  const leg = G.revive(Object.assign(G.fresh(), { runes: ['bloodlust', 'ember_edge', 'heavy_coat', 'iron_will', 'thorns', 'greed_eye'], runeQueue: 1 }));
  assert.strictEqual(leg.runes.length, 6, '구 6각인 세이브는 삭제하지 않고 보존');
  assert.deepStrictEqual(G.openRuneDraft(leg), [], '상한 이상이면 새 드래프트는 열리지 않는다');

  // 3) 즉각 패링 카운터: 보스 34% 상한, 50% 이하 2페이즈 heavy 예고, rare 반환, 빗나감 막기 전환
  const c = G.fresh(); G.startRun(c); c.name = '패링'; c.race = 'human'; c.L = 30;
  c.equip.weapon = { slot: 'weapon', grade: 4, name: '전사의 명검', style: '전사', lv: 1, stats: { atk: 200 } };
  c.hp = G.maxHp(c); c.ground = 'slime';
  c.rare = { name: '슬라임 대장', hp: 200, max: 200, atk: 12, exp: 25, boss: true, gid: 'slime', lv: 5, sc: 1 };
  c.mhp = 120; c.intent = 'heavy'; c.mv = 'heavy';
  assert.strictEqual(G.counterReady(c), true);
  const hit = G.counter(c, 0.5);
  assert.strictEqual(hit.res, 'perfect');
  assert.strictEqual(hit.rare, true, '보스/변이 여부가 반환되어야 한다');
  assert.ok(hit.dmg <= Math.round(200 * 0.34), '보스 한 방 34% 상한 (' + hit.dmg + ')');
  assert.strictEqual(c.rare.p2, true, '체력 50% 이하 진입 시 2페이즈 광폭화');
  assert.strictEqual(c.intent, 'heavy', '2페이즈 돌입 직후 강한 일격 예고');
  const miss = G.counter(c, 0.0);
  assert.strictEqual(miss.res, 'miss');
  assert.strictEqual(c.counterStreak, 0);
  assert.strictEqual(c.pend && c.pend.act, G.ACTIONS.guard, '빗나가면 일반 막기로 전환');

  // 4) 3태세 스탯·속도 분리 + 전리품 가격 일치 + 레벨업 공격 로그 일치 + 비독 상태이상 ev.sickName
  const st = G.fresh(); G.startRun(st); st.name = '태세'; st.race = 'human'; st.hp = G.maxHp(st);
  st.stance = 'bal'; const aBal = G.atkOf(st), tBal = G.playerT(st), crBal = G.critOf(st);
  st.stance = 'atk'; const aAtk = G.atkOf(st), tAtk = G.playerT(st), crAtk = G.critOf(st);
  st.stance = 'def'; const aDef = G.atkOf(st), tDef = G.playerT(st);
  assert.ok(aAtk > aBal && aBal > aDef, '공격력 순서: 돌격 > 균형 > 신중');
  assert.ok(tAtk < tBal && tBal < tDef, '공격 주기 순서: 돌격 < 균형 < 신중');
  assert.ok(Math.abs((crAtk - crBal) - 0.08) < 1e-9, '돌격 치명타 +8%p');

  st.trait = 'thrifty'; st.runes = ['greed_eye']; st.mats = { '슬라임의 점액': 10 };
  const previewGold = G.matsValue(st);
  assert.strictEqual(previewGold, 54, '알뜰함(+30%)+도굴꾼(+50%)=1.8배 반영');
  assert.strictEqual(G.sellMats(st), true);
  assert.strictEqual(st.gold, previewGold, '표시 금액과 실제 판매 금액 일치');

  // L=2→3: floor(1.5*3)-floor(1.5*2)=4-3=1 (구버전 2.2였으면 6-4=2가 나와 실패해야 함)
  const lv = G.fresh(); G.startRun(lv); lv.name = '레벨'; lv.race = 'human'; lv.L = 2; lv.hp = G.maxHp(lv);
  const atk2 = G.atkOf(lv);
  lv.ground = 'slime'; lv.foe = { n: '슬라임', role: 'base', cls: 'melee', hp: 1, max: 20, atk: 5, exp: G.need(lv) + 1, lv: 1 }; lv.mhp = 1;
  lv.exp = 0; lv.manual = true;
  G.act(lv, 'attack');
  assert.strictEqual(lv.L, 3);
  const lvLine = lv.log.find(x => x.startsWith('최대 체력 +'));
  assert.ok(lvLine && lvLine.includes('공격 +1'), 'Lv.2→3 공격 증가(+1.5 누적 floor 4-3=1) 일치: ' + lvLine);
  assert.strictEqual(Math.round((G.atkOf(lv) - atk2) * 10) / 10, 1.5);

  const sk = G.fresh(); G.startRun(sk); sk.name = '화상'; sk.race = 'human'; sk.hp = G.maxHp(sk);
  sk.ground = 'lava'; sk.foe = { n: '용암 거인', role: 'base', cls: 'melee', hp: 100, max: 100, atk: 10, exp: 10, lv: 1 }; sk.mhp = 100;
  sk.mv = 'rest'; sk.intent = 'rest'; sk.sick = { name: '화상', ico: '🔥', atk: 0.8, pct: 0.03, t: 1 };
  sk.pend = { act: G.ACTIONS.attack, taken: 1, manual: false };
  G.enemyTurn(sk);
  assert.strictEqual(sk.sick, null, '마지막 틱 후 병 해제');
  assert.strictEqual(sk.ev.sickName, '화상', '마지막 틱에서도 상태이상 이름 보존');

  // 5) 공유 필살 게이지(적 연타·공짜 보호막 폐기 → 100% 시 필살 일격 / 긴급 방벽 택1)
  assert.strictEqual(G.sparkTap, undefined, '적 연타 sparkTap은 제거되었다');
  assert.strictEqual(G.SHIELD_CD, undefined, '10초 공짜 보호막 쿨타임은 제거되었다');
  const pg = G.fresh(); G.startRun(pg); pg.name = '필살'; pg.race = 'human'; pg.L = 5; pg.hp = G.maxHp(pg);
  pg.ground = 'goblin'; pg.foe = { n: '고블린', role: 'base', cls: 'melee', hp: 200, max: 200, atk: 10, exp: 10, lv: 5 }; pg.mhp = 200; pg.mv = 'club'; pg.intent = 'normal';
  pg.ember = 99;
  assert.strictEqual(G.emberBurst(pg), null, '게이지 100% 미만이면 필살 일격 불가');
  assert.strictEqual(G.tacticalShield(pg), null, '게이지 100% 미만이면 긴급 방벽 불가');
  pg.ember = 0;
  G.tick(pg); // 자동 공격 (+12%)
  assert.strictEqual(pg.ember, 12, '자동 공격 명중 시 +12%');
  G.tick(pg); // 적 턴 대응 (+10%)
  assert.strictEqual(pg.ember, 22, '적 공격 대응 시 +10%');
  pg.intent = 'heavy'; pg.mv = 'heavy'; pg.pend = null;
  G.counter(pg, 0.5); // 받아치기 성공 (+35%)
  assert.strictEqual(pg.ember, 57, '받아치기 성공 시 +35%');
  pg.ember = 100;
  const sh = G.tacticalShield(pg);
  assert.ok(sh && sh.shield > 0 && pg.ember === 0, '긴급 방벽 사용 시 게이지 100% 전부 소모');
  assert.strictEqual(G.emberBurst(pg), null, '방벽을 쓰면 필살 일격은 함께 쓸 수 없다(택1)');
  pg.ember = 100;
  const br = G.emberBurst(pg);
  assert.ok(br && br.dmg > 0 && pg.ember === 0, '필살 일격 사용 시 게이지 100% 전부 소모');
  assert.strictEqual(G.tacticalShield(pg), null, '필살 일격을 쓰면 긴급 방벽은 함께 쓸 수 없다(택1)');
});

// 화면 아이콘 짝(11-23): 이모지는 web/icons.js가 고딕 선 아이콘으로 바꿔 그린다. 그림 없는 이모지는 폰 기본 이모지(둥글고 알록달록)로 떠서 조잡해 보인다
{
  const fs = require('fs'), vm = require('vm'), W = __dirname + '/web/';
  const box = { document: { body: null, addEventListener() {} }, window: {}, MutationObserver: function () {} };
  vm.runInNewContext(fs.readFileSync(W + 'icons.js', 'utf8'), box);
  const have = new Set(Object.keys(box.window.IconMap).map(k => k.replace(String.fromCharCode(0xFE0F), ''))); // 변형 선택자(눈에 안 보이는 꼬리 글자) 떼고 비교
  const LOG_ONLY = new Set(['‼']); // 기록 줄 머리 표시로만 쓴다 — ui.js가 기록 줄에선 이모지를 지운다
  const miss = [];
  for (const f of ['game.js', 'ui.js', 'index.html']) fs.readFileSync(W + f, 'utf8').split('\n').forEach((l, i) => {
    for (const e of l.match(/\p{Extended_Pictographic}/gu) || []) if (!have.has(e) && !LOG_ONLY.has(e)) miss.push(f + ':' + (i + 1) + ' ' + e);
  });
  assert.deepStrictEqual(miss, [], '그림(icons.js) 없는 이모지 — icons.js에 있는 이모지로 바꾸거나 빼기');
}

console.log('저장·전투 규칙 점검 통과');
