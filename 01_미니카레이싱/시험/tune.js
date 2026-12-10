// 미니카 코너·내리막 균형 실측(게임 파일 안 고침): node 시험/tune.js 시험 [패치.json|-] [info] — 패치는 [["찾을 글","바꿀 글"],...]
const fs = require('fs'), D = process.argv[2] + '/', PATCH = process.argv[3] && process.argv[3] !== '-' ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : [], INFO = process.argv[4] === 'info';
const html = fs.readFileSync(D + 't-m4.html', 'utf8'), at = html.indexOf('const RETRO=');
let simSrc = fs.readFileSync(D + 'sim.js', 'utf8');
for (const [a, b] of PATCH) { if (!simSrc.includes(a)) throw new Error('패치 못 찾음: ' + a); simSrc = simSrc.replace(a, b); }
const src = fs.readFileSync(D + 'construct.html', 'utf8'), { SLOTS, SEAT, statOf, RACE } = new Function(src.slice(src.indexOf('const RACE=['), src.indexOf('const $=id=>')) + '; return {SLOTS,SEAT,statOf,RACE};')();
const simOn = map => { const w = {}, m = { exports: {} };
  new Function('location', 'window', 'document', html.slice(at, html.indexOf('</script>', at)) + ';window.TRACK=[PIECES,START];')({ search: '?retro&map=' + map }, w, { documentElement: { classList: { add() {} } } });
  new Function('module', 'require', 'window', simSrc)(m, require, w); return m.exports; };
const kinds = ['차체 위', '차체 아래', '모터', '기어', '전지', '타이어', '롤러'];
const onOf = b => { const o = Object.fromEntries(kinds.map((k, i) => [k, b[i]])), on = {}; for (const t of SEAT) on[t.key] = o[t.k]; return on; };
const statB = b => { const s = statOf(onOf(b)); return Object.fromEntries(RACE.map(q => [q, s[q]])); };
const st = fs.readFileSync(D + 'stage.test.js', 'utf8'), RECIPE = new Function(st.slice(st.indexOf('const RECIPE'), st.indexOf('const maps')) + 'return RECIPE;')();
const maps = ['flat', 'hill', 'ring'], avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN, N = 8;
const keyOf = g => g.loop ? '고리' : g.slope < 0 ? '내림' : g.slope > 0 ? '오름' : g.type;
function race(S, sa, sb, k, rec) {
  const a = S.makeCar('나', { ...sa, wear: 0 }, 0, k * 7919), b = S.makeCar('상대', { ...sb, wear: 0 }, 1, k * 104729 + 17), cars = [a, b];
  let t = 0, lead = null, last = 0, fl = 0;
  while (cars.some(c => c.done === null)) { t += 0.05; for (const s of S.step(cars, t, 0.05)) if (s.includes('날아감')) fl++;
    if (rec) cars.forEach((c, i) => { if (c.speed > 0.5 && t > 5) { const kk = keyOf(S.segmentAt(c.u, c.lane)); (rec[i][kk] = rec[i][kk] || []).push(c.speed); } });
    const l = S.ranking(cars)[0]; if (t > 1 && l !== lead) { lead = l; last = t; } }
  return { gap: S.progress(a) - S.progress(b), last, fl, laps: S.progress(a) };
}
const pct = (r, k) => r[k] ? Math.round(avg(r[k]) / avg(r['직진']) * 100) : '-';
if (INFO) { const S = simOn('flat'); console.log('롤러별 rs', SLOTS['롤러'].map((o, i) => statB([0,0,0,0,0,0,i]).rs.toFixed(0)).join(' '), '| 타이어별 mu', SLOTS['타이어'].map((o, i) => statB([0,0,0,0,0,i,0]).mu.toFixed(0)).join(' '), '| RECIPE rs', RECIPE.map(t => maps.map(m => statB(t[m]).rs.toFixed(0)).join('/')).join(' '), '| 상대 rs', S.RIVALS.map(R => R.stat.rs.toFixed(0)).join(' ')); return;  console.log('롤러 rs', SLOTS['롤러'].map(o => o.n + ':' + (o.rs ?? '-')).join(' '));
  console.log('타이어 mu', SLOTS['타이어'].map(o => o.n + ':' + (o.mu ?? '-')).join(' ')); }
for (const mp of maps) {
  const S = simOn(mp), T = S.TRACK || [];
  if (INFO) { const R = (typeof T[0] === 'object') ? T : []; }
  const segs = []; for (let u = 0, L = S.laneLen(0); u < L; ) { const g = S.segmentAt(u + 0.001, 0); segs.push(g); let p = 0; for (const h of segs) p += h.lens ? h.lens[0] : h.len; u = p; if (segs.length > 60) break; }
  if (INFO) console.log(`\n${mp} 구간: ` + segs.map(g => keyOf(g)[0] + (g.rads ? g.rads.map(x => x.toFixed(1)).join('/') : (g.len || 0).toFixed(0)) + (g.slope ? '@' + g.slope : '')).join(' ') + ` | 한 바퀴 ${S.laneLen(0).toFixed(0)}/${S.laneLen(1).toFixed(0)}m`);
  const lines = [];
  for (const [label, sa, r] of [['기본v1일반', statB([0,0,0,0,0,0,0]), 0], ['3티어v챔', statB(RECIPE[2][mp]), 5], ['8티어v프로', statB(RECIPE[7][mp]), 15]]) {
    const rec = [{}, {}], res = []; for (let k = 1; k <= N; k++) res.push(race(S, sa, S.RIVALS[r].stat, k, rec));
    lines.push(`${label} 승${res.filter(x => x.gap > 0).length} 차${avg(res.map(x => x.gap)).toFixed(2)} 바${avg(res.map(x => x.laps)).toFixed(1)} 교${avg(res.map(x => x.last)).toFixed(0)} 날${res.reduce((a, x) => a + x.fl, 0)} 코${pct(rec[0],'코너')}/${pct(rec[1],'코너')} 내${pct(rec[0],'내림')}/${pct(rec[1],'내림')} 고${pct(rec[0],'고리')}`); }
  // 이웃 상대끼리(r vs r+1) 8판: 약한 쪽(r)이 이긴 쌍 = 코스 궁합으로 뒤집힌 것
  const up = []; for (let r = 0; r < 15; r++) { let w = 0; for (let k = 1; k <= N; k++) w += race(S, S.RIVALS[r].stat, S.RIVALS[r + 1].stat, k).gap > 0; if (w > N / 2) up.push(r + '>' + (r + 1) + `(${S.RIVALS[r].kind[0]}${S.RIVALS[r + 1].kind[0]})`); }
  // 같은 티어 직선형(6) vs 코너형(7) 맞대결 구간 비율
  const rk = [{}, {}], kr = []; for (let k = 1; k <= N; k++) kr.push(race(S, S.RIVALS[6].stat, S.RIVALS[7].stat, k, rk));
  console.log(`${mp}| ` + lines.join(' | ') + ` | 뒤${up.length} 6v7 ${avg(kr.map(x => x.gap)).toFixed(2)} 코${pct(rk[0],'코너')}/${pct(rk[1],'코너')}`);
}
