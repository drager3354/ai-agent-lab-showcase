// 규칙(sim.js) 자체 점검. 사용: node sim.js (sim.js 끝에서 이 파일을 불러옴) 또는 node sim.test.js
const assert = require('assert');
const { TRACK, laneLen, lapsOf, progress, makeCar, step, runRace, setSeats, pullBack, RACE_TIME, RIVALS, KIDS, TIERS, CHALLENGE, arenaRival } = require('./sim.js');
const a = makeCar('번개호', { P: 1000, V: 280 }); // 빠른 차
const b = makeCar('참새', { P: 1800, V: 180, G: 0.48 }, 1); // 힘 센 차
const log = runRace([a, b]);
console.log(log.join('\n'));
assert(a.done === b.done && Math.abs(a.done - RACE_TIME) < 0.1, '시간이 다 되면 같이 끝남');
assert(lapsOf(a) >= 2 && lapsOf(b) >= 2, '60초면 여러 바퀴');
assert(log.some(s => s.includes('전반 끝')), '전반 끝에 전지 교체');
{ const x = makeCar('재출발', a.stat); let t = 0; while (t + 0.05 < RACE_TIME / 2) step([x], t += 0.05, 0.05);
  const before = progress(x); step([x], t += 0.05, 0.05);
  assert(Math.abs(progress(x) - before) < 0.02 && x.u < 1, '후반은 간 거리 그대로, 차는 출발선에서'); }
assert(a.lane === 1 && b.lane === 0, '반 시간에 줄 교대');
// 안쪽 줄이 짧으면 같은 차라도 안쪽이 더 빨리 한 바퀴
TRACK.push({ type: '코너', len: 10, lens: [8, 12], rads: [1.2, 2] });
const inn = makeCar('안', a.stat, 0), out = makeCar('밖', a.stat, 1);
for (let t = 0.05; t < 20; t += 0.05) step([inn, out], t, 0.05);
assert(progress(inn) > progress(out), '안쪽 줄이 유리');
TRACK.pop();
assert(log.at(-1).startsWith('시간 끝!'), '마지막 줄은 결과');
assert(!log.some(s => s.includes('오르막에서 부스트')), '부스트는 직진에서만(오르막 부스트 없음)');
{ const boosts = stat => runRace([makeCar('시험차', stat, 0, 1), makeCar('상대', { P: 900, V: 170 }, 1, 2)]).filter(s => s.startsWith('시험차, 직진에서 부스트')).length;
  assert(boosts(a.stat) === 0 && boosts({ P: 2400, V: 400 }) >= 3, '부스트는 중간 티어 이상(속도 7.0 넘는 차)부터, 느린 차는 안 터짐'); }
const full = makeCar('새전지', a.stat), weak = makeCar('빈전지', a.stat); weak.battery = 0.1;
for (let t = 0.05; t < 10; t += 0.05) step([full, weak], t, 0.05);
assert(full.pos > weak.pos, '전지가 적으면 느림');
{ const hi = makeCar('빨리닳음', { ...a.stat, drain: 1 }), lo = makeCar('천천히닳음', { ...a.stat, drain: 0.25 }), mid = makeCar('보통닳음', a.stat);
  for (let t = 0.05; t < 10; t += 0.05) step([hi, lo, mid], t, 0.05);
  assert(hi.battery < mid.battery && mid.battery < lo.battery, '소비전력이 크고 전지 내구가 낮을수록 전지가 빨리 닳음'); }
{ const tough = makeCar('튼튼', { ...a.stat, wear: 0.25 }), frail = makeCar('약함', { ...a.stat, wear: 1 }), base = makeCar('기본닳음', a.stat);
  for (let t = 0.05; t < 20; t += 0.05) step([tough, frail, base], t, 0.05);
  assert(tough.wear < base.wear && base.wear < frail.wear && Math.abs(frail.wear / base.wear - 2) < 0.05, '내구가 낮을수록 빨리 닳음(내구 절반이면 2배, 전복 중엔 안 닳아서 절댓값은 안 봄)');
  assert(frail.pos < base.pos && base.pos < tough.pos, '많이 닳은 차는 느림'); }
{ const c = makeCar('자리별', a.stat); setSeats(c, [70, 35, 0]);
  for (let t = 0.05; t < 10; t += 0.05) step([c], t, 0.05);
  assert(Math.abs(c.seats[1] - 2 * c.seats[0]) < 1e-9 && c.seats[2] === 0 && Math.abs(c.wear - (c.seats[0] + c.seats[1]) / 2) < 1e-9, '내구 절반 자리는 두 배로 닳고 빈 자리는 안 닳음');
  { const d = makeCar('평균', a.stat); setSeats(d, [85, 55, 60, 0]); assert(Math.abs(d.seatRate.reduce((x, y) => x + y, 0) / 3 - 1) < 1e-9, '자리 빠르기 평균이 1이 아님(차 전체가 능력치보다 빨리 닳음)'); }
  const w1 = c.seats[1]; setSeats(c, [70, 70, 0], [false, true, false]);
  assert(c.seats[1] === 0 && c.seats[0] > 0 && w1 > 0, '정비로 바꾼 자리만 새것'); }
// 시험 구간표로 잠깐 갈아 끼워 한 대('시험')를 달리고 끝 상태를 돌려줌. u0·v0 = 시작 위치(m)·속도, 도움닫기(run)는 충분히 한 것으로 침
function go(st, segs, T, u0 = 0, v0 = 0, name = '시험') {
  const keep = TRACK.splice(0, TRACK.length, ...segs), c = makeCar(name, st), l = []; c.u = u0; c.speed = v0; c.run = 20; let vmax = 0;
  for (let t = 0.05; t < T; t += 0.05) { l.push(...step([c], t, 0.05)); vmax = Math.max(vmax, c.speed); }
  TRACK.splice(0, TRACK.length, ...keep); return { c, l, vmax, v: c.speed, pos: c.pos, wob: l.filter(s => s.includes('흔들림')).length, flips: l.filter(s => s.includes('날아감')).length };
}
const CORNER = [{ type: '코너', len: 60, r: 1.65 }], CURVY = [{ type: '직진', len: 30 }, ...CORNER];
{ // 윤활: 롤러 윤활이 좋으면 코너에서 속도를 더 유지함
  assert(go({ rs: 90 }, CORNER, 4, 0, 5).v > go({ rs: 10 }, CORNER, 4, 0, 5).v, '롤러 윤활이 좋으면 코너에서 속도를 더 유지함'); }
{ // 고리: 힘 딸리면 중턱에서 뒤로 굴러 내려와 다시 도전, 힘 세면 그냥 통과. 다른 구간엔 영향 없음
  TRACK.splice(1, 0, { type: '오르막', len: 12, loop: true });
  const WK = { P: 600, V: 150 }, weak = makeCar('약골', WK), strong = makeCar('힘센', b.stat), lw = [], ls = []; let neg = 0;
  for (const x of [weak, strong]) { x.u = TRACK[0].len - 0.5; x.speed = 7; x.run = 20; } // 같은 속도로 고리에 들어감
  for (let t = 0.05; t < 20; t += 0.05) { lw.push(...step([weak], t, 0.05)); ls.push(...step([strong], t, 0.05)); neg = Math.min(neg, weak.speed); }
  assert(lw.some(s => s.includes('고리를 못 넘고')) && neg < 0 && !lw.some(s => s.includes('날아감')), '힘 딸리면 고리에서 뒤로 밀림(전복 없이)');
  assert(!ls.some(s => s.includes('고리를 못 넘고')) && (strong.lap > weak.lap || strong.u > weak.u), '힘센 차는 같은 속도로도 고리를 넘음');
  { const gw = makeCar('감속', WK); gw.u = TRACK[0].len - 0.5; gw.speed = 5; gw.run = 20; let drop = 0, prev = gw.speed; // 닿자마자 확 떨어지지 않고 서서히(프레임당 1 미만)
    for (let t = 0.05; t < 6 && !gw.roll; t += 0.05) { step([gw], t, 0.05); drop = Math.max(drop, prev - gw.speed); prev = gw.speed; }
    assert(gw.roll && drop < 1, '고리 닿을 때 속도는 서서히 줄어듦(프레임당 1 미만)'); }
  const st = makeCar('출발', a.stat), ls2 = []; const t0 = TRACK[0]; TRACK[0] = { ...t0, len: 0.5 }; // 출발선 0.5m 앞이 고리여도 서 있던 차는 안 밀림
  for (let t = 0.05; t < 3; t += 0.05) ls2.push(...step([st], t, 0.05));
  assert(!ls2.some(s => s.includes('고리를 못 넘고')), '출발선 바로 앞 고리에선 속도가 없어도 안 밀림'); TRACK[0] = t0;
  const rt = makeCar('재도전', WK), lr = []; rt.u = TRACK[0].len - 0.5; rt.speed = 5; rt.run = 20;
  for (let t = 0.05; t < 40; t += 0.05) { lr.push(...step([rt], t, 0.05)); }
  assert(lr.filter(s => s.includes('고리를 못 넘고')).length >= 2 && rt.lap === 0, '조건이 안 되면 도움닫기를 해도 계속 못 넘음(원작도 힘 모자라면 계속 밀림)');
  const pb = makeCar('빠꾸', a.stat); pb.u = 30; pb.speed = 5; pb.pos = 30; pullBack(pb); pullBack(pb);
  assert(Math.abs(pb.u - 27) < 1e-9 && pb.speed === 0 && Math.abs(pb.pos - 27) < 1e-9, '뒤로 버튼은 누를 때마다 조금씩 뒤로');
  { const k = TRACK[0].len, pc = makeCar('오름', a.stat, 0); pc.u = k + 2; pc.pos = pc.u; pc.speed = 3; pullBack(pc); assert(Math.abs(pc.u - (k + 0.5)) < 1e-9 && pc.speed === 3, '고리 위에서도 당겨지고 속도는 유지');
    const rl = makeCar('굴러', a.stat, 0); rl.roll = true; rl.rollS = 0.5; rl.u = 1; rl.speed = -1; pullBack(rl); for (let t = 0.05; t < 3; t += 0.05) step([rl], t, 0.05);
    assert(rl.lap === 0 && rl.u >= 0 && rl.u < 20 && !rl.roll, '굴러 내려오는 중 출발선 뒤로 뒤로를 눌러도 한 바퀴 뒤로 안 감');
    { const keep = TRACK.splice(0, TRACK.length, { type: '직진', len: 0.5 }, { type: '오르막', len: 9.8, loop: true }, { type: '직진', len: 30 }); // loop 맵 첫 고리와 같은 모양(0.5 / 9.8)
      const sp = makeCar('연타', { P: 600, V: 120 }, 0); sp.u = 0.2; sp.speed = 5; sp.run = 20; let minLap = 0, rolled = 0;
      for (let t = 0.05; t < 30; t += 0.05) { step([sp], t, 0.05); if (sp.roll) { rolled++; pullBack(sp); } minLap = Math.min(minLap, sp.lap); } // 굴러 내려오는 내내 뒤로 연타
      assert(rolled > 5 && minLap === 0, '진짜 고리 모양에서 굴러 내려오는 중 뒤로 연타해도 앞 바퀴로 안 감'); TRACK.splice(0, TRACK.length, ...keep); }
    const st = makeCar('출발', a.stat, 0); st.u = 0.5; pullBack(st); assert(Math.abs(st.u - (laneLen(0) - 1)) < 1e-9 && st.lap === -1, '출발선 뒤로도 당겨짐');
    pc.roll = true; pullBack(pc); assert(pc.roll && pc.u < k + 0.5, '굴러 내려오는 중에도 당겨짐'); }
  TRACK.splice(1, 1); }
const run = makeCar('달림', a.stat), held = makeCar('섬', a.stat); held.stop = 3;
for (let t = 0.05; t < 10; t += 0.05) step([run, held], t, 0.05);
assert(held.pos > 0 && held.pos < run.pos && !(held.stop > 0), '3초 서 있던 차는 덜 가지만 다시 출발함');
{ // 롤러 전복: 안정성이 낮으면 급한 코너에서 흔들림(전조) → 전복 → 다시 달림, 높으면 멀쩡
  const flipped = [...Array(20).keys()].filter(i => go({ V: 280, stab: 0 }, CURVY, 40, 0, 0, '차' + i).flips > 0), many = flipped.length, wild = go({ V: 280, stab: 0 }, CURVY, 40, 0, 0, '차' + flipped[0]), safe = go({ V: 280, stab: 90 }, CURVY, 40), w = wild.l.indexOf('차' + flipped[0] + ' 흔들림! 다운포스 부족(롤러·윙)'), f = wild.l.indexOf('차' + flipped[0] + ' 코스 밖으로 날아감! 다운포스 부족(롤러·윙)');
  assert(many >= 15, `안정성 0이면 40초 안에 대부분 뒤집혀야 함 ${many}/20`);
  assert(w >= 0 && (f < 0 || f > w), '뒤집기 전에 흔들림(전조)이 먼저');
  assert(wild.l.includes('차' + flipped[0] + ' 다시 달림') && wild.pos > 0 && wild.pos < safe.pos, '뒤집히면 시간 손해를 보고 다시 달림');
  assert(safe.wob === 0 && safe.flips === 0, '안정성이 높으면 같은 코너를 버팀'); }
{ // 안정성이 살짝 모자라면 100% 뒤집히지 않음(사용자 11-13): 같은 조건 20대 중 일부만 뒤집힘
  const n = [...Array(20).keys()].filter(i => go({ V: 280, stab: 8 }, CURVY, 20, 0, 0, '차' + i).flips > 0).length;
  assert(n > 2 && n < 18, `안정성이 살짝 모자랄 때 뒤집힌 차 ${n}/20 — 전부 뒤집히거나 전혀 안 뒤집히면 안 됨`); }

{ // 윙(다운포스, 11-16): 같은 코너에서 윙이 있으면 안 날아가고, 대신 직선 최고 속도가 조금 떨어짐
  const fly = w => [...Array(20).keys()].filter(i => go({ V: 280, stab: 8, wing: w }, CURVY, 20, 0, 0, '차' + i).flips > 0).length, a0 = fly(0), a1 = fly(60);
  assert(a1 < a0 && a1 === 0, `윙이 있으면 날아가는 차가 줄어야 함 ${a0}→${a1}/20`);
  const top = w => go({ V: 280, stab: 90, wing: w }, [{ type: '직진', len: 200 }], 25).vmax;
  assert(top(60) < top(0) && top(60) > top(0) * 0.9, `윙은 최고 속도를 조금만 깎아야 함 ${top(0).toFixed(2)}→${top(60).toFixed(2)}`); }
{ // 모래: 타이어가 전하는 힘이 줄고 구름 저항이 커질 뿐 전복 원인은 아님 → 마찰 높은 타이어가 더 멀리 감
  const sand = [{ type: '모래', len: 60 }], slip = go({ mu: 60 }, sand, 10), stick = go({ mu: 90 }, sand, 10);
  assert(stick.pos > slip.pos && slip.flips + stick.flips === 0, '모래에서 마찰 높은 타이어가 더 멀리 감(전복은 없음)');
  const hard = go({ mu: 45, P: 950, G: 0.8, gs: 60, w: 1500 }, sand, 10); console.log('모래에서 딱딱 타이어·고속 모터·높은 기어(0.8)·무거운 차: ' + hard.pos.toFixed(2) + 'm');
  assert(hard.pos > 1, '가장 미끄러운 타이어에 약하고 무거운 차도 모래에서 출발은 함'); }
{ // 가벼움: 같은 롤러인데 차체만 가벼우면 코너에서 뒤집히고 원인이 "가벼움"으로 나옴
  const lite = go({ stab: 10, w: 100 }, CORNER, 10, 0, 3.5), mid = go({ stab: 10 }, CORNER, 10, 0, 3.5);   // 진입 3.5m/s: 코너 감속(K_SCRUB·HOLD 조정) 뒤 보통 무게 한계가 약 3.7m/s
  assert(lite.l.includes('시험 흔들림! 차체가 너무 가벼움') && lite.flips > 0, '너무 가벼우면 코너에서 뒤집힘(흔들림 원인에 가벼움이 나옴)');
  assert(mid.wob === 0 && mid.flips === 0, '보통 무게면 같은 코너를 버팀'); }
{ // 회복: 한계보다 조금 빠르게 들어가도 느려지면 금방 다시 자리 잡고, 뒤집히지 않음
  const r = go({ stab: 30 }, CORNER, 4, 0, 5.8); console.log(r.l.join(' / '));
  assert(r.wob === 1 && r.l.indexOf('시험 다시 자리 잡음') > r.l.findIndex(s => s.includes('흔들림')), '들렸다가 다시 자리 잡음');
  assert(r.flips === 0 && r.c.tilt === 0, '자리 잡은 뒤엔 기울기 0, 전복 없음'); }
{ // 경기장 8곳 × (일반, 챔피언). 세기 순서는 맵이 바뀌어도 지켜져야 해서 한 트랙으로 재지 않음 — stage.test.js가 3맵 모두 점검
  assert(RIVALS.every(r => r.car.length === 2 && r.car.every(c => /^#[0-9a-f]{6}$/.test(c))), '경기장 상대마다 차 색 [몸체, 줄무늬]가 있어야 함');
  assert(RIVALS.length === 2 * TIERS && new Set(RIVALS.map(r => r.name)).size === RIVALS.length, '경기장 상대는 티어마다 2명, 이름이 겹치면 안 됨');
  assert(RIVALS.every((r, i) => r.tier === i >> 1 && r.champ === (i % 2 === 1) && r.arena === RIVALS[2 * r.tier].arena && (i < 2 || r.budget > RIVALS[i - 2].budget && r.prize > RIVALS[i - 2].prize)), '홀수 번호만 챔피언, 같은 경기장 2명, 예산·상금은 티어마다 올라야 함');
  // 뱃지 진행: 그 경기장 승수가 CHALLENGE에 닿으면 챔피언(이기면 뱃지·승수 0), 지면 그대로. 동네(town.html apply)와 같은 규칙을 여기서 끝까지 굴림
  let b = 0, tw = 0; const at = [];
  for (let w = 1; b < TIERS; w++) { const r = arenaRival(b, tw); if (RIVALS[r].champ) { b++; tw = 0; at.push(w); } else tw++; }
  assert(at.join() === '2,5,8,11,14,17,20,23', '뱃지를 얻는 누적 승수가 2·5·8…23이 아님 ' + at);
  assert(arenaRival(TIERS, 0) === 2 * TIERS - 1 && arenaRival(TIERS, 9) === 2 * TIERS - 1, '뱃지를 다 모으면 프로 챔피언과 계속 겨룸'); }
{ // 공원 상대 3종(KIDS): 전부 기본 차(stat {})보다 느림 — 처음 차로도 이겨서 연습이 됨
  const d = KIDS.map(k => { const c = makeCar(k.name, { ...k.stat }), m = makeCar('기본', {}, 1); runRace([c, m]); return [progress(c), progress(m)]; });
  console.log('공원 상대 바퀴(상대 / 기본 차): ' + d.map(([x, y]) => x.toFixed(2) + '/' + y.toFixed(2)).join(', '));
  assert(KIDS.length === 3 && d.every(([x, y]) => x < y), '공원 상대 3명은 모두 기본 차보다 느려야 함'); }
{ // 차 값 9개가 저마다 달리기에 먹히는지: 값 하나만 바꾼 두 차를 같은 조건으로 달려 비교. [값, 낮은 값, 높은 값, 구간표, 초, 시작 속도, 재는 것, 높을 때 방향(+ 더 큼 / − 더 작음)]
  const SAND = [{ type: '모래', len: 60 }], D = [...TRACK];
  const rows = [['P', 600, 1800, D, 12, 0, 'pos', 1], ['V', 120, 280, D, 12, 0, 'pos', 1], ['G', 0.5, 1, D, 12, 0, 'pos', 1], ['w', 700, 1400, D, 12, 0, 'pos', -1], ['drag', 10, 80, D, 12, 0, 'pos', -1],
    ['gs', 20, 100, D, 12, 0, 'pos', 1], ['rs', 10, 90, CORNER, 4, 5, 'v', 1], ['mu', 60, 90, SAND, 10, 0, 'pos', 1], ['stab', 20, 90, CURVY, 15, 0, 'wob', -1]];
  for (const [k, lo, hi, segs, T, v0, m, dir] of rows) {
    const x = k === 'stab' ? { V: 280, P: 1800 } : {}, L = go({ ...x, [k]: lo }, segs, T, 0, v0)[m], H = go({ ...x, [k]: hi }, segs, T, 0, v0)[m];
    console.log(`${k} ${lo}→${hi}: ${m} ${L.toFixed(2)} → ${H.toFixed(2)}`);
    assert(dir * (H - L) > 0, `${k}이(가) 달리기에 안 먹히거나 방향이 거꾸로(${m} ${L} → ${H})`); } }
{
  const p = x => require('./sim.js').profile(x), b = p({});
  assert(p({ V: 280 }).top > b.top && p({ P: 1800 }).t90 < b.t90 && p({ P: 1800 }).hill > b.hill && p({ mu: 30 }).hill < b.hill && p({ stab: 20, w: 700 }).corner < b.corner, 'profile 숫자가 부품 값 방향과 안 맞음');
  console.log('성능표(기본 차): 최고 ' + b.top.toFixed(2) + ' 90%까지 ' + b.t90.toFixed(2) + '초 오르막 ' + b.hill.toFixed(2) + ' 코너 ' + b.corner.toFixed(2)); }
{ // 중계: 선두가 바뀌면 추월 멘트, 막판엔 역전, 4초 안엔 반복 안 함, 한 경주에서 깜빡이지 않음
  const mk = () => { const x = makeCar('번개호', a.stat), y = makeCar('참새', a.stat, 1); x.u = 10; y.u = 5; x.speed = y.speed = 5; return [x, y]; };
  const swap = (cs, t, lead) => { const [x, y] = cs; (lead === x ? y : x).u = 0; lead.u += 20; return step(cs, t, 0.05); };
  const cs = mk(); step(cs, 20, 0.05); assert(!step(cs, 20.05, 0.05).some(s => /추월|선두|역전/.test(s)), '처음 선두는 말 안 함');
  const s1 = swap(cs, 20.1, cs[1]); assert(s1.some(s => /추월|앞으로|선두/.test(s)), '선두가 바뀌면 추월 멘트: ' + s1);
  const s2 = swap(cs, 21, cs[0]); assert(!s2.some(s => /추월|앞으로|선두|역전/.test(s)), '4초 안엔 추월 멘트 반복 안 함: ' + s2);
  const s3 = swap(cs, 40, cs[1]); assert(s3.length && s3[0] !== s1[0], '같은 말 연달아 안 씀: ' + s3);
  const s4 = swap(cs, RACE_TIME - 5, cs[0]); assert(s4.some(s => /역전|뒤집/.test(s)), '막판엔 역전 멘트: ' + s4);
  const lines = runRace([makeCar('번개호', a.stat), makeCar('참새', { ...a.stat, V: 270 }, 1)]).filter(s => /추월|앞으로 치고|선두가 바뀜|역전|뒤집|나란히|접전|바짝|간격이 거의/.test(s));
  assert(lines.length <= 8, '한 경주 중계 멘트가 너무 많음(깜빡임?): ' + lines);
  console.log('중계 멘트(비슷한 두 차 한 경주): ' + (lines.join(' / ') || '없음')); }
require('./stage.test.js');
console.log('점검 통과');
