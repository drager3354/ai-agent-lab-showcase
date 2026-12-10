// 말로 약속 넣기 실제 시험 — 서버(Ai.gs)와 똑같은 요청을 진짜 제미나이에 보내 칸이 맞게 나오는지 본다 (2026-12-01)
// 키: src/Secret.gs(git 밖)의 GEMINI_KEY_. 무료 사용량을 쓰므로 ship 점검엔 안 넣음. 사용: node tools/ai-live-check.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const ctx = vm.createContext({});
vm.runInContext(src('Ai.gs') + '\n' + src('Secret.gs'), ctx);
const today = '2026-12-01 화요일';
// [보낼 글, 기대(일부 칸만)]
const cases = [
  ['14일 오후 3시 지니 과외 강남, 교재 챙기기', { date: '2026-12-14', time: '15:00', who: '지니', place: '강남' }],
  ['토요일 저녁 7시 봄이랑 영화', { date: '2026-12-05', time: '19:00', who: '우리' }],
  ['내일 점심 12시반 봄이 치과', { date: '2026-12-02', time: '12:30', who: '보미' }],
  ['다음 주 월요일 오전 10시부터 12시까지 지니 미용실', { date: '2026-12-07', time: '10:00', endTime: '12:00', who: '지니' }],
  ['크리스마스에 같이 홍대 가기', { date: '2026-12-25', who: '우리', place: '홍대' }],
  ['안녕', { date: '' }, true]
];
(async () => {
  let bad = 0;
  for (const [text, want, wantReply] of cases) {
    const body = JSON.stringify(ctx.aiPayload_(today, text));   // 서버와 같은 요청
    let r, j, model;
    for (model of ctx.AI_MODELS_) {   // 서버와 같은 순서·같은 503 넘기기
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': ctx.GEMINI_KEY_ }, body });
      if (r.status !== 503) break;
      await new Promise(ok => setTimeout(ok, 1000));
    }
    j = await r.json();
    if (r.status !== 200) { bad++; console.log('❌', text, '→', r.status, (j.error || {}).message); continue; }
    const f = JSON.parse(JSON.stringify(ctx.aiPlanFields_(JSON.parse(j.candidates[0].content.parts.map(p => p.text || '').join('')), text)));
    const miss = Object.keys(want).filter(k => f[k] !== want[k]).concat(wantReply && !f.reply ? ['reply'] : []);
    if (miss.length) bad++;
    console.log(miss.length ? '❌' : '✅', text, '→', [f.title, f.date, f.time, f.endTime, f.who, f.place, f.memo].join(' | '), f.reply ? '답: ' + f.reply : '', miss.length ? '(틀림: ' + miss.join(',') + ')' : '', `[${model}]`);
  }
  console.log(bad ? `틀림 ${bad}개` : '모두 맞음');
  process.exit(bad ? 1 : 0);
})();
