// 레벨업까지 몇 마리 잡아야 하나(10-28 사용자: 1레벨에 4마리인데 안 오른다) — node sim-lv.js
const G = require('./web/game.js'); const s = G.fresh(); s.stopOn = false; s.manual = false; G.startRun(s);
const gr = G.GROUNDS[0]; s.ground = gr.id; s.mhp = gr.hp;
let lv = s.L, k = 0, row = [];
for (let t = 0; t < 3600 && s.L < 8 && !s.deaths; t++) { const k0 = G.totalKills(s); G.tick(s); k += G.totalKills(s) - k0; if (s.L !== lv) { row.push('L' + lv + '→' + s.L + ' ' + k + '마리 · ' + t + '초'); lv = s.L; k = 0; } }
console.log(row.join('\n') || '레벨 안 오름', '| L' + s.L, 'exp', Math.round(s.exp), 'deaths', s.deaths);
