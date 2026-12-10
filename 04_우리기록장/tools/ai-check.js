// 말로 약속 넣기 점검 — Ai.gs의 aiPlanFields_(AI 답 → 약속 칸 정리)를 예시로 실행 (2026-12-01)
// 사용: node tools/ai-check.js   (ship.config.json의 check에 들어 있음)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'Ai.gs'), 'utf8'), ctx);   // 맨 위엔 선언뿐
const F = o => JSON.parse(JSON.stringify(ctx.aiPlanFields_(o)));

assert.deepStrictEqual(F({ title: ' 과외 ', date: '2026-12-14', time: '15:00', endTime: '17:00', place: '강남', memo: '', who: '지니' }),
  { title: '과외', date: '2026-12-14', time: '15:00', endTime: '17:00', place: '강남', memo: '', who: '지니', reply: '' });
assert.strictEqual(F({ time: '9:30' }).time, '09:30', '한 자리 시는 앞에 0');
assert.strictEqual(F({ date: '2026-12-1' }).date, '', '틀린 날짜 형식은 비움');
assert.strictEqual(F({ date: '2026-13-01' }).date, '');
assert.strictEqual(F({ time: '25:00' }).time, '');
assert.strictEqual(F({ time: '15:00', endTime: '14:00' }).endTime, '', '끝이 시작보다 앞이면 비움');
assert.strictEqual(F({ endTime: '14:00' }).endTime, '', '시작 없이 끝만은 비움');
assert.strictEqual(F({ who: '진' }).who, '우리', '정해진 이름 밖이면 우리');
const W = (who, text) => ctx.aiPlanFields_({ who }, text).who;
assert.strictEqual(W('보미', '토요일 봄이랑 영화'), '우리', '~랑은 같이');
assert.strictEqual(W('지니', '지니하고 밥'), '우리');
assert.strictEqual(W('지니', '내일 같이 카페'), '우리');
assert.strictEqual(W('보미', '내일 봄이 치과'), '보미', '혼자 일정은 AI 답 그대로');
assert.deepStrictEqual(F(null), { title: '', date: '', time: '', endTime: '', place: '', memo: '', who: '우리', reply: '' });
assert.strictEqual(F({ reply: ' 안녕하세요! ' }).reply, '안녕하세요!', '인사엔 답만');
assert.ok(ctx.aiPrompt_('2026-12-01 화요일', '14일 과외').includes('글: 14일 과외'));
// 저장 때 날짜 검사(Code.gs requireDate_): 없는 날은 막음
const C = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'Code.gs'), 'utf8'), C);
['2026-11-30', '2028-02-29'].forEach(d => assert.strictEqual(C.requireDate_(d), d));
['2026-11-31', '2026-02-29', '2026-13-01', '2026-1-5', ''].forEach(d => assert.throws(() => C.requireDate_(d), /날짜/, d));
console.log('ai ok');
