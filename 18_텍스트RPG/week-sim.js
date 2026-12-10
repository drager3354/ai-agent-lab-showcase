// 일주일 시뮬: node week-sim.js [사람수=40] — 하루 3번(08·13·20시) 10~20분 직접 지켜보고, 사이엔 꺼 둔다(catchUp, 최대 8시간).
// 보는 것: 주인 1~4를 며칠째에 처음 잡나(목표 1일차·1~2일차·3~4일차·6~8일차), 죽음·새 생 횟수, 하루 끝 레벨.
// 손 안 대는 자동 플레이어: 각인은 3개 중 무작위·조우는 안전한 쪽·피의 맹세는 거절·장비 고르기는 새 장비(ui.js 자동 4초 선택과 같음), 받아치기·필살은 안 씀
// 죽으면 영혼 조각을 가장 싼 강화부터 다 쓰고(SOUL=0이면 안 씀) 유품은 레벨 높은 것 · 새 몸은 후보 0번 · 장비는 자동장착 · 사냥터는 앞 주인을 잡으면 다음으로
const G = require('./web/game.js');
const N = +process.argv[2] || 40, DAY = 86400, SESS = [8, 13, 20].map(h => h * 3600), GR = G.GROUNDS.map(g => g.id);
const rnd = (a, b) => a + Math.random() * (b - a);
function player() {
  const s = G.fresh(); s.stopOn = true; s.stopAt = 0.3; G.setName(s, '시험'); G.chooseRace(s, 'human'); G.startRun(s);
  const R = { first: {}, lives: 1, deaths: 0, dayLv: [], t: 0 };
  const idle = () => { // 선택 창이 뜨는 때(싸움 사이)만 고른다
    if (s.pend || s.after) return;
    while (s.encounters && s.encounters.length) { const safe = G.encounterChoices(s, s.encounters[0]).find(c => !c.risk && !c.dis); if (safe) G.resolveEncounter(s, safe.k); else G.skipEncounter(s); }
    for (let n = 0; s.runeQueue > 0 && n < 8; n++) { const p = G.openRuneDraft(s); if (!p.length) break; G.pickRune(s, p[Math.floor(Math.random() * p.length)].id); }
    if (s.oathOffer) G.declineOath(s);
    for (let n = 0; G.gearOffer(s) && n < 8; n++) G.pickGear(s, true); // 장비 고르기 창: 4초 지나면 새 장비(점수 높은 쪽)
  };
  const soul = () => { if (process.env.SOUL === '0') return; for (;;) { const u = G.UPG.map(u => u.id).sort((a, b) => s.upg[a] - s.upg[b])[0]; if (!G.buy(s, u)) return; } };
  const newLife = () => { soul(); if (s.bodyPicks && s.bodyPicks.length) G.chooseBody(s, 0);
    if (s.heirs && s.heirs.length) { const h = s.heirs; G.takeHeir(s, h.indexOf(h.reduce((a, b) => (b.lv > a.lv ? b : a)))); }
    if (!s.name) G.setName(s, '시험'); G.startRun(s); };
  const next = () => { const i = GR.findIndex(id => !s.bossDown[id]); return GR[i < 0 ? GR.length - 1 : i]; }; // 아직 못 잡은 가장 앞 주인의 사냥터
  const go = () => { if (!s.ground) G.pickGround(s, next()); else if (s.ground !== next() && !s.queued) G.moveGround(s, next()); }; // 싸움 중이면 '끝나면 이동'으로 예약된다
  const noteBoss = () => GR.forEach((id, i) => { if (s.bossDown[id] && R.first[i] === undefined) R.first[i] = R.t / DAY; });
  const tickOnce = () => { const d = s.deaths; G.tick(s); let n = 0; while (s.pend && n++ < 12) G.tick(s); R.t += G.TICK;
    if (s.deaths > d) { R.deaths++; R.lives++; newLife(); go(); } else { if (s.after) G.autoEquip(s); idle(); noteBoss(); go(); } };
  for (let day = 0; day < 7; day++) {
    SESS.forEach((at, k) => {
      const start = day * DAY + at;
      if (R.t < start) { if (R.t > 0 && s.ground) { G.catchUp(s, start - R.t); idle(); noteBoss(); } R.t = start; } // 첫 접속 전엔 꺼 둘 게 없다
      G.autoEquip(s); go(); const end = R.t + rnd(600, 1200);
      while (R.t < end) tickOnce();
      G.autoEquip(s);
    });
    R.dayLv.push(s.L); if (process.env.DBG) console.log("day", day, "ground", s.ground, "L", s.L, "ex", JSON.stringify(s.ex), "bossDown", JSON.stringify(s.bossDown), "wait", JSON.stringify(s.bossWait));
  }
  R.upg = Object.values(s.upg).reduce((a, b) => a + b, 0); R.runes = (s.runes || []).length; R.heir = s.heirs ? s.heirs.length : 0;
  return R;
}
const A = Array.from({ length: N }, player), med = a => { a = a.filter(x => x !== undefined).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }, f = x => x === null ? '-' : x.toFixed(1);
console.log(`일주일 시뮬 ${N}명 (일차는 0부터: 0.5 = 첫날 낮)`);
GR.forEach((id, i) => { const t = A.map(r => r.first[i]), got = t.filter(x => x !== undefined); console.log(`주인${i + 1}(${G.gOf(id).name}) 잡음 ${got.length}/${N} · 중앙 ${f(med(t))}일 (빠른 쪽 ${f(Math.min(...got, Infinity) === Infinity ? null : Math.min(...got))}~느린 쪽 ${f(got.length ? Math.max(...got) : null)})`); });
console.log(`새 생(죽음) 평균 ${(A.reduce((a, r) => a + r.deaths, 0) / N).toFixed(1)}회 · 하루 끝 레벨 중앙 ${[0, 1, 2, 3, 4, 5, 6].map(d => med(A.map(r => r.dayLv[d]))).join(' → ')}`);
console.log(`(점검) 7일째 끝 영혼 강화 합 중앙 ${med(A.map(r => r.upg))} · 지금 생 각인 수 중앙 ${med(A.map(r => r.runes))}`);
