// 서버 점검(2026-12-01 감사 뒤) — 알림 보내기(다시 시도·죽은 폰 빼기·준비 실패 때 줄 유지·[테스트] 거르기),
// 여러 줄 한 번에 지우기, 이름 바꾸기 순서를 가짜 구글로 실행
// 사용: node tools/server-check.js   (ship.config.json의 check에 들어 있음)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({});
['Code.gs', 'Data.gs', 'Push.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx));
const C = ctx, J = x => JSON.parse(JSON.stringify(x));
const props = {};
let codes = {}, tokenFails = false, sent = [];
Object.assign(ctx, {
  getProp_: k => props[k] || null, setProp_: (k, v) => { props[k] = v; }, withLock_: f => f(), nowText_: () => 'now',
  activeEmail_: () => 'someone@x', getUsers_: () => [{ email: 'A@x', name: '지니' }, { email: 'b@x', name: '보미' }],
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
  ScriptApp: { getOAuthToken: () => { if (tokenFails) throw new Error('auth'); return 'tok'; } },
  UrlFetchApp: { fetch: (url, o) => { const t = JSON.parse(o.payload).message.token; sent.push(t); const c = codes[t] || 200;
    return { getResponseCode: () => c, getContentText: () => (c === 404 ? 'UNREGISTERED' : 'x') }; } }
});
const queue = () => JSON.parse(props.PUSH_QUEUE || '[]');

// 1) 상대에게만 줄 세움, [테스트] 글은 안 보냄
C.notifyOthers_({ email: 'a@x' }, '새 약속', '12/05 농구');
C.notifyOthers_({ email: 'a@x' }, '새 약속', '12/05 [테스트] 약속');
assert.deepStrictEqual(queue().map(m => [m.emails, m.body]), [[['b@x'], '12/05 농구']]);

// 2) 보내기: 성공·죽은 폰(404)은 목록에서 빼기·구글 오류(500)는 한 번만 더
props.PUSH_TOKENS = JSON.stringify({ 'b@x': ['ok1', 'dead1', 'busy1'] });
codes = { dead1: 404, busy1: 500 };
C.sendPushQueue();
assert.deepStrictEqual(sent, ['ok1', 'dead1', 'busy1']);
assert.deepStrictEqual(JSON.parse(props.PUSH_TOKENS), { 'b@x': ['ok1', 'busy1'] });
assert.deepStrictEqual(queue().map(m => m.retried), [true], '구글 오류는 다시 줄에');
assert.deepStrictEqual((({ ok, fail }) => [ok, fail])(JSON.parse(props.PUSH_LAST)), [1, 2]);
sent = [];
C.sendPushQueue();
assert.deepStrictEqual(queue(), [], '두 번째 실패면 버림(끝없이 다시 보내지 않게)');

// 3) 보낼 준비(허가증)에서 오류가 나도 줄은 그대로 → 다음 예약 때 보냄
C.notifyOthers_({ email: 'a@x' }, '새 일기', '오늘');
tokenFails = true;
assert.throws(() => C.sendPushQueue());
assert.strictEqual(queue().length, 1);
tokenFails = false; codes = {};
C.sendPushQueue();
assert.strictEqual(queue().length, 0);

// 4) 여러 줄 한 번에 지우기: ID 칸 한 번 읽기, 아래부터, 이어진 줄은 묶어서, 없는 ID는 건너뜀
let rows = ['헤더', 'a', 'b', 'c', 'd', 'e', 'f'], reads = 0, cuts = [];
const fakeSheet = {
  getLastRow: () => rows.length,
  getRange: (r, c, n) => ({ getValues: () => { reads++; return rows.slice(r - 1, r - 1 + n).map(v => [v]); } }),
  deleteRows: (start, n) => { cuts.push([start, n]); rows.splice(start - 1, n); }
};
Object.assign(ctx, { getSheet_: () => fakeSheet, headerMap_: () => ({ map: { ID: 1 } }), dropTableCache_: () => {} });
C.deleteByIds_('일정', 'ID', ['b', 'c', 'f', 'zz', 'c']);
assert.deepStrictEqual(rows, ['헤더', 'a', 'd', 'e']);
assert.deepStrictEqual([reads, cuts], [1, [[7, 1], [3, 2]]]);
C.deleteByIds_('일정', 'ID', []);
assert.strictEqual(reads, 1, '지울 게 없으면 시트를 안 읽음');

// 5) 이름 바꾸기: 시트를 바꾸다 실패하면 이름 목록은 옛 이름 → 다시 누르면 남은 시트까지 마저 바꿈
let users = [{ email: 'a@x', name: '지니' }], done = [], failAt = 4;
Object.assign(ctx, {
  CONFIG: { SHEETS: { PLANS: 1, DIARY: 2, PHOTOS: 3, NOTES: 4, ANNIV: 5, CLOSET: 6, OUTFITS: 7 }, PROPS: { USERS: 'USERS' } },
  requireUser_: () => ({ email: 'a@x', name: users[0].name }), getUsers_: () => J(users), clean_: s => String(s).trim(),
  PropertiesService: { getScriptProperties: () => ({ setProperty: (k, v) => { users = JSON.parse(v); } }) },
  renameInColumn_: (sheet, header, from, to) => { if (sheet === failAt) { failAt = 0; throw new Error('잠깐 오류'); } done.push(sheet + from + to); }
});
assert.throws(() => C.api_setMyName('진'));
assert.strictEqual(users[0].name, '지니', '실패하면 이름 목록은 그대로');
C.api_setMyName('진');
assert.strictEqual(users[0].name, '진');
assert.ok([1, 2, 3, 4, 5, 6, 7].every(n => done.includes(n + '지니진')), JSON.stringify(done));
console.log('server ok');
