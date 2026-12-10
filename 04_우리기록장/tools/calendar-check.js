// 폰 달력 연동 점검 — Calendar.gs의 순수 함수(약속 ↔ 일정 변환, 앱 → 폰 할 일 목록)를 예시로 실행 (2026-11-30)
// 핵심: 보낸 그대로 돌아온 일정은 "고칠 것 없음"이어야 함(아니면 양쪽이 서로 계속 고침)
// 사용: node tools/calendar-check.js   (ship.config.json의 check에 들어 있음)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({});
['Code.gs', 'Calendar.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx));   // 맨 위엔 선언뿐
const C = ctx, J = x => JSON.parse(JSON.stringify(x));   // vm 안 객체는 비교 전에 평범한 객체로
const plan = o => Object.assign({ 일정ID: 'P1', 날짜: '2026-12-14', 시간: '', 끝시간: '', 제목: '과외', 장소: '', 메모: '', 상태: '예정', 누구: '우리', 달력ID: '' }, o);
const diff = (e, r) => J(C.calDiff_(e, r));
const changes = (e, r) => J(C.calChanges_(C.eventToPlanFields_(e, r), r));

// 1) 약속 → 일정 모양
let ev = J(C.planToEvent_(plan({ 누구: '지니' })));
assert.deepStrictEqual(ev, { summary: '과외[지니]', location: '', description: '', start: { date: '2026-12-14' }, end: { date: '2026-12-15' } });
ev = J(C.planToEvent_(plan({ 제목: '지니 생일', 누구: '지니', 시간: '23:30' })));
assert.strictEqual(ev.summary, '생일[지니]', '이름으로 시작하는 제목은 이름을 떼서 뒤에');
assert.strictEqual(J(C.planToEvent_(plan({ 제목: '봄이 생일', 누구: '보미' }))).summary, '생일[보미]');
assert.strictEqual(J(C.planToEvent_(plan({ 제목: '봄이네 집들이', 누구: '보미' }))).summary, '봄이네 집들이[보미]');
assert.strictEqual(J(C.planToEvent_(plan({}))).summary, '과외', '우리 약속은 그대로');
assert.strictEqual(ev.start.dateTime, '2026-12-14T23:30:00+09:00');
assert.strictEqual(ev.end.dateTime, '2026-12-15T00:30:00+09:00', '끝시간 없으면 1시간(자정 넘김)');
assert.strictEqual(J(C.planToEvent_(plan({ 시간: '14:00', 끝시간: '13:00' }))).end.dateTime, '2026-12-14T15:00:00+09:00', '잘못된 끝시간은 무시');

// 2) 보낸 그대로 돌아오면 고칠 것 없음
[plan({}), plan({ 누구: '지니' }), plan({ 누구: '보미', 제목: '봄이 친구 약속' }), plan({ 시간: '14:00' }),
  plan({ 시간: '14:00', 끝시간: '16:30', 장소: '강남', 메모: '교재\n챙기기' }), plan({ 시간: '23:30' }),
  plan({ 제목: ' =수식처럼', 메모: ' -메모' }), plan({ 누구: '', 제목: '지니 미용실' }), plan({ 시간: '14:00', 끝시간: '13:00' })]
  .forEach(r => {
    const e = Object.assign({ id: 'E1' }, C.planToEvent_(r));
    assert.deepStrictEqual(diff(e, r), {}, JSON.stringify(r));
    assert.deepStrictEqual(changes(e, r), {}, JSON.stringify(r));
  });

// 3) 폰에서 고친 일정 → 약속 칸(HTML 메모·UTC 시각), 반영한 뒤엔 다시 고칠 것 없음
let r = plan({ 누구: '지니', 시간: '14:00' });
let e = Object.assign({ id: 'E1' }, C.planToEvent_(r), { summary: '지니 영어 과외', description: '<b>교재</b><br>챙기기 &amp; 숙제',
  start: { dateTime: '2026-12-15T06:00:00Z' }, end: { dateTime: '2026-12-15T08:00:00Z' } });
const ch = changes(e, r);
assert.deepStrictEqual(ch, { 제목: '영어 과외', 메모: '교재\n챙기기 & 숙제', 날짜: '2026-12-15', 시간: '15:00', 끝시간: '17:00' });
assert.deepStrictEqual(diff(e, Object.assign({}, r, ch)), { summary: '영어 과외[지니]' }, '반영한 뒤엔 폰 제목만 새 모양으로');
// 1시간짜리(끝시간 빈칸) 약속을 폰에서 2시간으로 늘림 → 끝시간만 생김
r = plan({ 시간: '14:00' });
e = Object.assign({ id: 'E1' }, C.planToEvent_(r), { end: { dateTime: '2026-12-14T16:00:00+09:00' } });
assert.deepStrictEqual(changes(e, r), { 끝시간: '16:00' });
// 폰에서 제목만 이름 없이 고침 → 누구는 그대로(지니), 제목만 바뀜
r = plan({ 누구: '지니' });
e = Object.assign({ id: 'E1' }, C.planToEvent_(r), { summary: '영어 과외' });
assert.deepStrictEqual(changes(e, r), { 제목: '영어 과외' });
// 폰에서 다른 사람 이름으로 고치면 그 사람으로
assert.deepStrictEqual(changes(Object.assign({}, e, { summary: '봄이 영어 과외' }), r), { 제목: '영어 과외', 누구: '보미' });
assert.deepStrictEqual(changes(Object.assign({}, e, { summary: '영어 과외 [봄이]' }), r), { 제목: '영어 과외', 누구: '보미' });
// 옛 모양("지니 과외")으로 올라가 있던 일정 → 제목만 새 모양으로 한 번 고침, 앱 약속은 그대로
assert.deepStrictEqual(diff(Object.assign({}, e, { summary: '지니 과외' }), r), { summary: '과외[지니]' });
assert.deepStrictEqual(changes(Object.assign({}, e, { summary: '지니 과외' }), r), {});
// 폰에서 새로 만든 일정
assert.deepStrictEqual(J(C.eventToPlanFields_({ id: 'E9', summary: '봄이 치과', start: { dateTime: '2026-12-20T10:00:00+09:00' }, end: { dateTime: '2026-12-20T11:00:00+09:00' } }, null)),
  { 제목: '치과', 누구: '보미', 장소: '', 메모: '', 날짜: '2026-12-20', 시간: '10:00', 끝시간: '11:00', 끝날: '' });

// 4) 여러 날 종일 일정 ↔ 기간 대표(첫날 약속 + 끝날): 같으면 고칠 것 없음, 제목만 바꾸면 제목만, 하루짜리 약속이면 기간을 줄임
e = { id: 'E1', summary: '과외', start: { date: '2026-12-14' }, end: { date: '2026-12-17' } };
assert.deepStrictEqual(J(C.planToEvent_(plan({ 끝날: '2026-12-16' }))).end, { date: '2026-12-17' });
assert.deepStrictEqual(diff(e, plan({ 끝날: '2026-12-16' })), {});
assert.deepStrictEqual(diff(e, plan({ 끝날: '2026-12-16', 제목: '수학 과외' })), { summary: '수학 과외' });
assert.deepStrictEqual(diff(e, plan({})), { start: { date: '2026-12-14', dateTime: null }, end: { date: '2026-12-15', dateTime: null } });
// 종일 → 시간 약속: 반대쪽 칸을 null로
assert.deepStrictEqual(diff(e, plan({ 시간: '10:00' })), {
  start: { dateTime: '2026-12-14T10:00:00+09:00', timeZone: 'Asia/Seoul', date: null },
  end: { dateTime: '2026-12-14T11:00:00+09:00', timeZone: 'Asia/Seoul', date: null } });

// 5) 앱 → 폰 할 일 목록
const P = (id, o) => plan(Object.assign({ 일정ID: id }, o || {}));
const E = (id, row, pid) => Object.assign({ id }, C.planToEvent_(row), pid ? { extendedProperties: { private: { planId: pid } } } : {});
const rows = [
  P('new'),                                        // 새 약속 → insert
  P('same', { 달력ID: 'e-same' }),                 // 같음 → 없음
  P('edit', { 달력ID: 'e-edit', 제목: '바뀜' }),   // 앱에서 고침 → 다른 칸만 patch
  P('cancel', { 달력ID: 'e-cancel', 상태: '취소' }), // 취소 → delete + 달력ID 비움
  P('cut', { 달력ID: '-' }),                       // 폰에서 지워 연결 끊음 → 없음
  P('test', { 제목: '[테스트] 약속' }),            // 자가 점검 약속 → 없음
  P('wish', { 날짜: '', 상태: '하고싶음' }),       // 날짜 없음 → 없음
  P('lost'),                                       // 만든 뒤 시트에 연결을 못 적음 → link
  P('imported', { 달력ID: 'e-imp' })               // 폰에서 가져온 일정(표시 없음) → 표시만 patch
];
const evs = [
  E('e-same', rows[1], 'same'), E('e-edit', P('edit'), 'edit'), E('e-cancel', rows[3], 'cancel'),
  E('e-lost', rows[7], 'lost'), E('e-imp', rows[8]),
  E('e-gone', P('gone'), 'gone'),                  // 앱에서 지운 약속의 일정 → delete
  E('e-phone', P('x', { 제목: '폰에서 새로' })),   // 아직 안 가져온 폰 일정 → 안 건드림
  E('e-dup', rows[1], 'same')                      // 표시는 있는데 그 약속은 다른 일정과 연결(폰에서 복제?) → 안 건드림
];
const briefOf = ops => J(ops).map(o => [o.op, (o.planIds || []).join(','), o.eventId || '', Object.keys(o.body || {}).join('+')].join(':'));
assert.deepStrictEqual(briefOf(C.calPushPlan_(rows, evs)), [
  'insert:new::summary+location+description+start+end+extendedProperties',
  'patch::e-edit:summary',
  'link:lost:e-lost:',
  'patch::e-imp:extendedProperties',
  'delete:cancel:e-cancel:',
  'delete::e-gone:'
]);

// 6) 달력에 올릴 약속 고르기 · HTML 메모
assert.strictEqual(C.calWanted_(P('a', { 상태: '완료' })), true);
assert.strictEqual(C.calWanted_(P('a', { 시간: '9:00' })), false, '시간 형식이 이상하면 안 올림');
assert.strictEqual(C.calPlainText_('a<br>b<div>c</div>&lt;3 &amp; d'), 'a\nbc\n<3 & d');
// 7) 기간 약속 왕복(12-01): 가짜 시트·가짜 달력으로 받기(applyEventsToPlans_)·밀기(calPushPlan_)를 돌려 보고, 맞춘 뒤엔 할 일이 없어야 함
const COLS = ['일정ID', '날짜', '시간', '제목', '장소', '메모', '상태', '작성자', '등록일시', '수정일시', '누구', '묶음ID', '끝시간', '달력ID'];
let sheet = [], cal = {}, seq = 0, notes = [], pushed = [];
const row = o => { const r = {}; COLS.forEach(k => { r[k] = ''; }); return Object.assign(r, { 상태: '예정', 누구: '우리' }, o); };
Object.assign(ctx, {
  CONFIG: { SHEETS: { PLANS: '일정', DIARY: '일기', NOTES: '소감' } },
  sheetToObjects_: n => n === '일정' ? sheet.map(r => Object.assign({}, r)) : n === '소감' ? notes : [],
  updateById_: (n, k, id, patch) => { const r = sheet.find(x => x.일정ID === id); Object.keys(patch).forEach(h => { if (COLS.includes(h)) r[h] = patch[h]; }); },
  deletePlanRows_: ids => { sheet = sheet.filter(r => !ids.includes(r.일정ID)); },
  appendObjects_: (n, objs) => objs.forEach(o => { const r = row(); COLS.forEach(k => { if (o[k] !== undefined) r[k] = o[k]; }); sheet.push(r); }),
  newId_: p => p + '_' + (++seq), nowText_: () => 'now', findUser_: () => null,
  getUsers_: () => [{ email: 'A@x' }, { email: 'b@x' }], queuePush_: m => pushed.push(m)
});
const pull = evs => J(C.applyEventsToPlans_(J(evs)));
/* 밀기 할 일을 가짜 달력에 적용(실제처럼 연결 먼저, 지우기 나중) */
const push = () => {
  const ops = J(C.calPushPlan_(sheet.map(r => Object.assign({}, r)), J(Object.values(cal)))), links = [];
  ops.forEach(op => {
    let to = op.eventId || '';
    if (op.op === 'insert') { to = 'ev' + (++seq); cal[to] = Object.assign({ id: to }, op.body); }
    else if (op.op === 'patch') Object.assign(cal[op.eventId], op.body);
    (op.planIds || []).forEach(id => links.push([id, op.op === 'delete' ? '' : to]));
  });
  links.forEach(([id, to]) => C.updateById_('일정', '일정ID', id, { 달력ID: to }));
  ops.filter(o => o.op === 'delete').forEach(o => { delete cal[o.eventId]; });
  return briefOf(ops);
};
const days = () => sheet.filter(r => r.묶음ID === 'G1').map(r => r.날짜).sort();
const trip = d => row({ 일정ID: 'T' + d, 날짜: '2026-12-' + d, 제목: '여행', 묶음ID: 'G1', 달력ID: 'old' + d });

// 7-1) 전에 날마다 따로 올린 3일 여행 → 첫날 일정을 3일로 늘리고 나머지 둘은 지움, 세 줄 모두 첫날 일정에 연결
sheet = ['24', '25', '26'].map(trip);
sheet.forEach(r => { cal[r.달력ID] = Object.assign({ id: r.달력ID }, J(C.planToEvent_(r)), { extendedProperties: { private: { planId: r.일정ID } } }); });
assert.deepStrictEqual(push(), ['patch:T25,T26:old24:start+end', 'delete::old25:', 'delete::old26:']);
assert.deepStrictEqual(Object.keys(cal), ['old24']);
assert.deepStrictEqual(cal.old24.end, { date: '2026-12-27', dateTime: null });
assert.ok(sheet.every(r => r.달력ID === 'old24'));
assert.deepStrictEqual(push(), [], '합친 뒤엔 할 일 없음');

// 7-2) 폰에서 하루 늘림(24~27) → 27일 약속 한 줄 더(같은 묶음), 알림 거리 '바뀜'
cal.old24.end = { date: '2026-12-28' };
let res = pull([cal.old24]);
assert.deepStrictEqual(days(), ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
assert.deepStrictEqual(res.news, [{ kind: '바뀜', title: '여행', date: '2026-12-24', end: '2026-12-27' }]);
assert.deepStrictEqual(push(), []);
// 7-3) 폰에서 하루 뒤로 밂(25~28) → 24일 약속이 28일로 옮겨감(줄 수 그대로)
Object.assign(cal.old24, { start: { date: '2026-12-25' }, end: { date: '2026-12-29' } });
pull([cal.old24]);
assert.deepStrictEqual(days(), ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
assert.deepStrictEqual(push(), []);
// 7-4) 26일은 다녀옴(완료), 폰에서 25일 하루로 줄임 → 26일은 연결만 끊고('-') 남기고, 27·28일은 지움
sheet.find(r => r.날짜 === '2026-12-26').상태 = '완료';
cal.old24.end = { date: '2026-12-26' };
pull([cal.old24]);
assert.deepStrictEqual(sheet.filter(r => r.묶음ID === 'G1').map(r => r.날짜 + r.달력ID).sort(), ['2026-12-25old24', '2026-12-26-']);
assert.deepStrictEqual(push(), ['patch::old24:extendedProperties'], '표시된 약속(28일)이 지워졌으니 남은 첫날로 표시만 옮김');
assert.deepStrictEqual(push(), []);

// 7-5) 폰에서 새로 넣은 이틀짜리 → 두 줄 + 같은 새 묶음, 밀기는 숨은 표시만 붙임
cal.p1 = { id: 'p1', summary: '봄이 학회', start: { date: '2026-12-10' }, end: { date: '2026-12-12' } };
res = pull([cal.p1]);
const conf = sheet.filter(r => r.달력ID === 'p1');
assert.deepStrictEqual(conf.map(r => r.날짜 + r.누구), ['2026-12-10보미', '2026-12-11보미']);
assert.ok(conf[0].묶음ID && conf[0].묶음ID === conf[1].묶음ID);
assert.deepStrictEqual(res.news, [{ kind: '새로', title: '학회', date: '2026-12-10', end: '2026-12-11' }]);
assert.deepStrictEqual(push(), ['patch::p1:summary+extendedProperties'], '폰에서 적은 "봄이 학회" → "학회[보미]"');
assert.deepStrictEqual(push(), []);
// 7-6) 폰에서 지움 → 두 줄 다 지움, 알림 '지움'
res = pull([{ id: 'p1', status: 'cancelled' }]);
assert.strictEqual(sheet.filter(r => r.달력ID === 'p1').length, 0);
assert.deepStrictEqual(res.news, [{ kind: '지움', title: '학회', date: '2026-12-10', end: '2026-12-11' }]);
delete cal.p1;

// 7-7) 시간 있는 다녀온 약속을 폰에서 다른 날로 옮김 → 연결 끊지 않고 날짜·시간만 바뀜(전과 같음)
sheet.push(row({ 일정ID: 'S1', 날짜: '2026-12-05', 시간: '14:00', 제목: '과외', 상태: '완료' }));
push();
const sId = sheet.find(r => r.일정ID === 'S1').달력ID;
Object.assign(cal[sId], { start: { dateTime: '2026-12-06T15:00:00+09:00' }, end: { dateTime: '2026-12-06T16:00:00+09:00' } });
pull([cal[sId]]);
assert.deepStrictEqual((r => [r.날짜, r.시간, r.달력ID])(sheet.find(r => r.일정ID === 'S1')), ['2026-12-06', '15:00', sId]);
assert.deepStrictEqual(push(), []);

// 7-8) 앱에서 3일 여행 중 가운데 날만 취소 → 첫날 일정은 하루로 줄이고 셋째 날은 새 일정, 취소한 날은 연결만 비움
sheet = ['24', '25', '26'].map(d => row({ 일정ID: 'U' + d, 날짜: '2026-12-' + d, 제목: '캠프', 묶음ID: 'G2' })); cal = {};
push();
assert.strictEqual(Object.keys(cal).length, 1);
sheet[1].상태 = '취소';
assert.deepStrictEqual(push().map(x => x.split(':').slice(0, 2).join(':')), ['patch:', 'insert:U26', 'link:U25']);
assert.deepStrictEqual(sheet.map(r => !!r.달력ID), [true, false, true]);
assert.strictEqual(Object.keys(cal).length, 2);
assert.deepStrictEqual(push(), []);

// 7-9) 하루짜리 약속을 폰에서 이틀로 늘림 → 두 줄이 같은 새 묶음(그래야 밀기가 한 일정으로 봄)
sheet.push(row({ 일정ID: 'X1', 날짜: '2026-12-15', 제목: '집들이' }));
push();
const xId = sheet.find(r => r.일정ID === 'X1').달력ID;
cal[xId].end = { date: '2026-12-17' };
pull([cal[xId]]);
const xs = sheet.filter(r => r.달력ID === xId);
assert.ok(xs.length === 2 && xs[0].묶음ID && xs[0].묶음ID === xs[1].묶음ID, JSON.stringify(xs));
assert.deepStrictEqual(push(), []);
// 7-10) 줄일 때 남는 날이 모자라면 기록 있는 약속을 먼저 옮김
assert.deepStrictEqual(J(C.calFitDays_([P('a', { 날짜: '2026-12-10' }), P('b', { 날짜: '2026-12-11', 상태: '완료' })], ['2026-12-12'], {})),
  { date: { b: '2026-12-12' }, drop: ['a'], cut: [], add: [] });

// 7-11) 알림 글: 둘 다에게, 여러 날은 ~, 넷째부터는 '외 N개'
C.calNotify_([{ kind: '바뀜', title: '여행', date: '2026-12-24', end: '2026-12-27' }, { kind: '새로', title: '치과', date: '2026-12-05', end: '' },
  { kind: '지움', title: 'a', date: '2026-12-01', end: '' }, { kind: '지움', title: 'b', date: '2026-12-02', end: '' }]);
assert.deepStrictEqual(J(pushed), [{ emails: ['a@x', 'b@x'], title: '폰 달력에서 약속이 바뀌었어요',
  body: '12/24~12/27 여행 (바뀜) · 12/05 치과 (새로) · 12/01 a (지움) 외 1개', go: 'day:2026-12-24' }]);

// 8) 빠지던 정보 맞추기(12-01)
const pick = id => sheet.filter(r => r.달력ID === id).sort((a, b) => a.날짜 < b.날짜 ? -1 : 1).map(r => [r.날짜, r.시간, r.끝시간]);
// 8-1) 다녀온 약속은 회색(colorId 8), 아니게 되면 색 비움, 폰에서 고른 다른 색은 그대로, 기간은 모든 날 완료일 때만
assert.strictEqual(J(C.planToEvent_(plan({ 상태: '완료' }))).colorId, '8');
e = Object.assign({ id: 'E1' }, C.planToEvent_(plan({})));
assert.deepStrictEqual(diff(e, plan({ 상태: '완료' })), { colorId: '8' });
assert.deepStrictEqual(diff(Object.assign({}, e, { colorId: '8' }), plan({})), { colorId: null });
assert.deepStrictEqual(diff(Object.assign({}, e, { colorId: '5' }), plan({})), {});
assert.strictEqual(C.calRep_([P('a', { 상태: '완료' }), P('b', { 날짜: '2026-12-15' })]).상태, '예정');
sheet = ['24', '25'].map(d => row({ 일정ID: 'V' + d, 날짜: '2026-12-' + d, 제목: '여행', 묶음ID: 'GRP_v' })); cal = {};
push();
sheet[0].상태 = '완료';
assert.deepStrictEqual(push(), [], '하루만 완료면 그대로');
sheet[1].상태 = '완료';
const vId = sheet[0].달력ID;
assert.deepStrictEqual(push(), ['patch::' + vId + ':colorId']);
assert.deepStrictEqual(push(), []);
sheet[1].상태 = '예정';
assert.deepStrictEqual(push(), ['patch::' + vId + ':colorId']);
assert.strictEqual(cal[vId].colorId, null);

// 8-2) 하루를 넘는 시간 일정: 첫날 시작, 가운데 종일, 마지막 날 00:00~끝. 묶음ID SPAN_, 달력엔 일정 하나
sheet = []; cal = {};
cal.q1 = { id: 'q1', summary: '캠핑', start: { dateTime: '2026-12-11T19:00:00+09:00' }, end: { dateTime: '2026-12-13T12:00:00+09:00' } };
res = pull([cal.q1]);
assert.deepStrictEqual(pick('q1'), [['2026-12-11', '19:00', ''], ['2026-12-12', '', ''], ['2026-12-13', '00:00', '12:00']]);
assert.ok(/^SPAN_/.test(sheet[0].묶음ID) && sheet.every(r => r.묶음ID === sheet[0].묶음ID));
assert.deepStrictEqual(res.news, [{ kind: '새로', title: '캠핑', date: '2026-12-11', end: '2026-12-13' }]);
assert.deepStrictEqual(push(), ['patch::q1:extendedProperties']);
assert.deepStrictEqual(push(), []);
// 폰에서 다음 날 10시까지로 줄임 → 마지막 날 줄 지우고 둘째 날이 00:00~10:00
cal.q1.end = { dateTime: '2026-12-12T10:00:00+09:00' };
pull([cal.q1]);
assert.deepStrictEqual(pick('q1'), [['2026-12-11', '19:00', ''], ['2026-12-12', '00:00', '10:00']]);
assert.deepStrictEqual(push(), []);
// 자정 정각에 끝남(금 19시~일 0시) → 토요일은 종일, 달력 끝은 그대로
cal.q1.end = { dateTime: '2026-12-13T00:00:00+09:00' };
pull([cal.q1]);
assert.deepStrictEqual(pick('q1'), [['2026-12-11', '19:00', ''], ['2026-12-12', '', '']]);
assert.deepStrictEqual(push(), []);
// 다음 날 자정에 끝나는 저녁 일정은 하루짜리(끝시간 없음), 서로 안 고침
assert.deepStrictEqual(J(C.eventToPlanFields_({ summary: 'a', start: { dateTime: '2026-12-11T19:00:00+09:00' }, end: { dateTime: '2026-12-12T00:00:00+09:00' } }, null)).끝날, '');
// 앱의 밤 약속을 폰에서 새벽 2시까지로 늘림 → 두 줄 + SPAN 묶음, 앱에서 끝시간을 3시로 고치면 달력 끝만 고침
sheet.push(row({ 일정ID: 'N1', 날짜: '2026-12-20', 시간: '23:00', 제목: '영화' }));
push();
const nId = sheet.find(r => r.일정ID === 'N1').달력ID;
cal[nId].end = { dateTime: '2026-12-21T02:00:00+09:00' };
pull([cal[nId]]);
assert.deepStrictEqual(pick(nId), [['2026-12-20', '23:00', ''], ['2026-12-21', '00:00', '02:00']]);
assert.ok(/^SPAN_/.test(sheet.find(r => r.일정ID === 'N1').묶음ID));
assert.deepStrictEqual(push(), []);
sheet.find(r => r.달력ID === nId && r.날짜 === '2026-12-21').끝시간 = '03:00';
assert.deepStrictEqual(push(), ['patch::' + nId + ':start+end']);
assert.strictEqual(cal[nId].end.dateTime, '2026-12-21T03:00:00+09:00');
assert.deepStrictEqual(push(), []);
// 앱 반복 묶음 "매일 19시"는 합치지 않음(날마다 일정)
['24', '25', '26'].forEach(d => sheet.push(row({ 일정ID: 'D' + d, 날짜: '2026-12-' + d, 시간: '19:00', 제목: '수업', 묶음ID: 'GRP_d' })));
assert.deepStrictEqual(push().map(x => x.split(':')[0]), ['insert', 'insert', 'insert']);
// 앱 기간 묶음에서 첫날만 시간을 넣음(14시 + 다음 날 종일) → 합치지 않음(SPAN 묶음만 시간 기간)
['27', '28'].forEach((d, i) => sheet.push(row({ 일정ID: 'G' + d, 날짜: '2026-12-' + d, 시간: i ? '' : '14:00', 제목: '모임', 묶음ID: 'GRP_g' })));
assert.deepStrictEqual(push().map(x => x.split(':')[0]), ['insert', 'insert']);
// 폰에서 새로 만든 23:30~00:30 → 두 줄, 다시 맞춰도 서로 안 고침(1시간 규칙은 하루짜리에만)
cal.q2 = { id: 'q2', summary: '통화', start: { dateTime: '2026-12-29T23:30:00+09:00' }, end: { dateTime: '2026-12-30T00:30:00+09:00' } };
pull([cal.q2]);
assert.deepStrictEqual(pick('q2'), [['2026-12-29', '23:30', ''], ['2026-12-30', '00:00', '00:30']]);
assert.deepStrictEqual(push(), ['patch::q2:extendedProperties']);
assert.deepStrictEqual(push(), []);

// 8-3) 폰 반복 일정: 회차마다 약속 한 줄(묶음 CAL_원본), 회차끼리 안 합침, 회차엔 숨은 표시 안 붙임
sheet = []; cal = {};
const inst = (m, d, o) => Object.assign({ id: m + '_' + d.replace(/-/g, ''), recurringEventId: m, summary: '요가',
  start: { dateTime: d + 'T10:00:00+09:00' }, end: { dateTime: d + 'T11:00:00+09:00' } }, o || {});
const expand = (m, list) => { list.forEach(x => { cal[x.id] = x; }); return J(C.applyEventsToPlans_(J(list), { [m]: { ids: list.map(x => x.id), from: '2026-12-01', to: '2027-03-01' } })); };
res = expand('m1', ['2026-12-03', '2026-12-10', '2026-12-17'].map(d => inst('m1', d)));
assert.deepStrictEqual(sheet.map(r => [r.날짜, r.시간, r.끝시간, r.묶음ID, r.달력ID]), [
  ['2026-12-03', '10:00', '11:00', 'CAL_m1', 'm1_20261203'], ['2026-12-10', '10:00', '11:00', 'CAL_m1', 'm1_20261210'], ['2026-12-17', '10:00', '11:00', 'CAL_m1', 'm1_20261217']]);
assert.deepStrictEqual(res.news, [{ kind: '반복 새로', title: '요가', date: '2026-12-03', end: '' }], '반복은 알림 한 번');
assert.deepStrictEqual(push(), []);
// 매일 종일 반복도 회차마다(기간 하나로 합치지 않음)
expand('m2', ['2026-12-05', '2026-12-06', '2026-12-07'].map(d => inst('m2', d, { summary: '운동', start: { date: d }, end: { date: C.calAddDays_(d, 1) } })));
assert.strictEqual(sheet.filter(r => r.묶음ID === 'CAL_m2').length, 3);
assert.deepStrictEqual(push(), []);
// 폰에서 한 회차만 옮김 → 그 약속만, 알림 '반복 바뀜'
Object.assign(cal.m1_20261210, { start: { dateTime: '2026-12-11T10:00:00+09:00' }, end: { dateTime: '2026-12-11T11:00:00+09:00' } });
res = pull([cal.m1_20261210]);
assert.deepStrictEqual(pick('m1_20261210'), [['2026-12-11', '10:00', '11:00']]);
assert.deepStrictEqual(res.news.map(x => x.kind), ['반복 바뀜']);
assert.deepStrictEqual(push(), []);
// 앱에서 한 회차 제목을 고침 → 그 회차만 patch, 다녀옴 → 그 회차만 회색
sheet.find(r => r.달력ID === 'm1_20261203').제목 = '요가 수업';
sheet.find(r => r.달력ID === 'm1_20261217').상태 = '완료';
assert.deepStrictEqual(push(), ['patch::m1_20261203:summary', 'patch::m1_20261217:colorId']);
// 앱에서 회차를 취소 → 폰 회차 지움, 다시 예정으로 되살리면 → 한 번짜리 일정으로 새로 올림
const kRow = sheet.find(r => r.달력ID === 'm2_20261206');
kRow.상태 = '취소';
assert.deepStrictEqual(push(), ['delete:' + kRow.일정ID + ':m2_20261206:']);
kRow.상태 = '예정';
assert.deepStrictEqual(push().map(x => x.split(':').slice(0, 2).join(':')), ['insert:' + kRow.일정ID]);
assert.deepStrictEqual(push(), []);
// 폰에서 회차 하나 지움 → 그 약속만 지움
res = pull([{ id: 'm1_20261210', recurringEventId: 'm1', status: 'cancelled' }]);
delete cal.m1_20261210;
assert.ok(!sheet.some(r => r.달력ID === 'm1_20261210'));
// 다시 펼쳤더니 12-03 회차가 빠짐(폰에서 반복 규칙을 바꿈) → 창 안의 빠진 회차 약속은 지움, 창 밖·다녀온 회차는 그대로
sheet.push(row({ 일정ID: 'OLD', 날짜: '2026-11-26', 묶음ID: 'CAL_m1', 달력ID: 'm1_20261126', 제목: '요가' }));
delete cal.m1_20261203;
res = expand('m1', [cal.m1_20261217]);
assert.deepStrictEqual(sheet.filter(r => r.묶음ID === 'CAL_m1').map(r => r.달력ID).sort(), ['m1_20261126', 'm1_20261217']);
assert.deepStrictEqual(res.news.map(x => x.kind), ['반복 지움']);
// 창 밖 지난 회차 약속은 목록에 없어도 새로 만들지 않음
assert.deepStrictEqual(push(), []);
// 반복 전체를 폰에서 지움 → 다녀온 회차는 연결만 끊고('-') 남김, 나머지는 지움
res = pull([{ id: 'm1', status: 'cancelled' }]);
assert.deepStrictEqual(sheet.filter(r => r.묶음ID === 'CAL_m1').map(r => [r.상태, r.달력ID]), [['완료', '-']]);
pull([{ id: 'm1', status: 'cancelled' }]);
assert.deepStrictEqual(sheet.filter(r => r.묶음ID === 'CAL_m1').map(r => [r.상태, r.달력ID]), [['완료', '-']], "끊긴 줄('-')은 다시 안 건드림(''가 되면 도로 올라감)");
delete cal.m1_20261217;
assert.deepStrictEqual(push(), []);
// 한 번짜리 약속을 폰에서 반복으로 바꿈 → 원본에 이어진 옛 약속은 정리하고 회차 약속으로(옛 숨은 표시를 물려받은 회차는 안 지움)
sheet.push(row({ 일정ID: 'O1', 날짜: '2026-12-08', 제목: '산책', 달력ID: 'm5' }));
res = expand('m5', [inst('m5', '2026-12-08', { summary: '산책', extendedProperties: { private: { planId: 'O1' } } })]);
assert.ok(!sheet.some(r => r.일정ID === 'O1') && sheet.some(r => r.달력ID === 'm5_20261208'));
assert.deepStrictEqual(res.news.map(x => x.kind), ['반복 새로']);
assert.deepStrictEqual(push(), []);
// 옛 표시를 물려받았는데 그 약속이 이미 없는 회차 → 가져오고, 밀기가 지우지 않음
expand('m7', [inst('m7', '2026-12-09', { summary: '독서', extendedProperties: { private: { planId: 'GONE1' } } })]);
assert.ok(sheet.some(r => r.달력ID === 'm7_20261209'));
cal.m7_20261216 = inst('m7', '2026-12-16', { summary: '독서', extendedProperties: { private: { planId: 'GONE1' } } });
assert.deepStrictEqual(push(), []);

// 8-4) 진짜 흐름(pullCalendar_·pushCalendar_)을 가짜 구글 달력으로: 펼치기, 창에 새로 들어온 회차 가져오기, 앱에서 지운 회차·반복 전체 지우기
const props = {}, removed = [];
let store = {}, feed = [];
const inWin = (ev, p) => { const d = C.eventToPlanFields_(ev, null).날짜 + 'T00:00:00+09:00'; return d >= p.timeMin.slice(0, 10) && d < p.timeMax; };
Object.assign(ctx, {
  getProp_: k => props[k] || null, setProp_: (k, v) => { props[k] = v; }, withLock_: f => f(),
  calWindow_: () => ({ from: '2026-12-01', to: '2027-03-01', timeMin: '2026-12-01T00:00:00+09:00', timeMax: '2027-03-02T00:00:00+09:00' }),
  Calendar: { Events: {
    list: (id, p) => ({ items: p.showDeleted ? J(feed) : J(Object.values(store).filter(ev => p.singleEvents ? !ev.recurrence && (!ev.recurringEventId || inWin(ev, p)) : !ev.recurringEventId)) }),
    instances: (id, m, p) => ({ items: J(Object.values(store).filter(ev => ev.recurringEventId === m && inWin(ev, p))) }),
    insert: b => { const ev = Object.assign({ id: 'n' + (++seq), updated: 'u' }, b); store[ev.id] = ev; return ev; },
    patch: (b, id, eid) => Object.assign(store[eid], b, { updated: 'u' + (++seq) }),
    remove: (id, eid) => { removed.push(eid); Object.keys(store).forEach(k => { if (k === eid || store[k].recurringEventId === eid) delete store[k]; }); }
  } }
});
sheet = []; pushed.length = 0;
store.m6 = { id: 'm6', summary: '피아노', recurrence: ['RRULE:FREQ=WEEKLY'], start: { date: '2026-12-02' }, end: { date: '2026-12-03' } };
const put = x => { store[x.id] = x; };
['2026-12-02', '2026-12-09'].forEach(d => put(inst('m6', d, { summary: '피아노' })));
feed = [store.m6];
assert.deepStrictEqual(J(C.pullCalendar_('cal', {})), { n: 2, made: 2 });
assert.strictEqual(sheet.filter(r => r.묶음ID === 'CAL_m6').length, 2);
assert.strictEqual(pushed[0].body, '12/02 피아노 (반복 새로)');
// 시간이 지나 창에 새 회차가 들어옴 → 밀기가 조용히 가져옴, 창 밖(3월 넘어) 회차는 안 가져옴
put(inst('m6', '2026-12-16', { summary: '피아노' }));
put(inst('m6', '2027-04-01', { summary: '피아노' }));
put(inst('m6', '2026-11-25', { summary: '피아노' }));
C.pushCalendar_('cal', {});
assert.deepStrictEqual(sheet.filter(r => r.묶음ID === 'CAL_m6').map(r => r.날짜).sort(), ['2026-12-02', '2026-12-09', '2026-12-16']);
assert.strictEqual(pushed.length, 1, '조용히');
// 앱에서 회차 하나 지움 → 폰 회차도 지움, 지운 뒤 목록 비움
const one = sheet.find(r => r.날짜 === '2026-12-09');
C.calNoteGone_([one.일정ID], false); C.deletePlanRows_([one.일정ID]);
assert.deepStrictEqual(JSON.parse(props.CAL_GONE), ['m6_20261209']);
// 밀기 전에 폰에서 그 회차를 고쳐도 다시 가져오지 않음
feed = [Object.assign({}, store.m6_20261209, { summary: '피아노 레슨', updated: 'z' })];
C.pullCalendar_('cal', {});
assert.strictEqual(sheet.filter(r => r.묶음ID === 'CAL_m6').length, 2);
C.pushCalendar_('cal', {});
assert.ok(!store.m6_20261209 && removed.includes('m6_20261209') && props.CAL_GONE === '[]');
assert.strictEqual(sheet.filter(r => r.묶음ID === 'CAL_m6').length, 2, '지운 회차를 도로 가져오지 않음');
// 앱에서 묶음째 지움 → 반복 원본째 지움
// (앱 삭제 함수가 지우기 전에 적는지까지: 묶음째 지움)
ctx.requireUser_ = () => ({ name: '지니' });
C.api_deletePlan(sheet.find(r => r.묶음ID === 'CAL_m6').일정ID, 'group');
assert.strictEqual(sheet.filter(r => r.묶음ID === 'CAL_m6').length, 0);
assert.deepStrictEqual(JSON.parse(props.CAL_GONE), ['m6']);
C.pushCalendar_('cal', {});
assert.ok(!store.m6 && removed.includes('m6') && props.CAL_GONE === '[]');
// 12-01 전에 한 줄로만 받은 하루 넘는 시간 일정 → 밀기 때 다시 받아 펼침(1시간으로 줄이지 않음)
store.L = { id: 'L', summary: '캠프', start: { dateTime: '2026-12-12T19:00:00+09:00' }, end: { dateTime: '2026-12-13T10:00:00+09:00' }, extendedProperties: { private: { planId: 'L1' } } };
sheet.push(row({ 일정ID: 'L1', 날짜: '2026-12-12', 시간: '19:00', 제목: '캠프', 달력ID: 'L' }));
// 12-01 전에 폰에서 반복으로 바꾼 한 번짜리(약속이 원본에 이어짐) → 회차 약속으로 정리, 한 번짜리 일정을 새로 만들지 않음
store.m8 = { id: 'm8', summary: '수영', recurrence: ['RRULE:FREQ=WEEKLY'], start: { dateTime: '2026-12-05T10:00:00+09:00' }, end: { dateTime: '2026-12-05T11:00:00+09:00' } };
put(inst('m8', '2026-12-05', { summary: '수영' }));
sheet.push(row({ 일정ID: 'K1', 날짜: '2026-12-05', 시간: '10:00', 제목: '수영', 달력ID: 'm8' }));
C.pushCalendar_('cal', {});
assert.deepStrictEqual(pick('L'), [['2026-12-12', '19:00', ''], ['2026-12-13', '00:00', '10:00']]);
assert.strictEqual(store.L.end.dateTime, '2026-12-13T10:00:00+09:00');
assert.ok(!sheet.some(r => r.일정ID === 'K1') && sheet.some(r => r.달력ID === 'm8_20261205'));
assert.deepStrictEqual(Object.keys(store).filter(k => /^n/.test(k)), [], '새로 만든 일정 없음');
// 앱에서 펼친 시간 기간의 둘째 날을 지움 → 다시 펼치지 않고 달력을 하루(1시간)로 줄임
C.deletePlanRows_([sheet.find(r => r.달력ID === 'L' && r.날짜 === '2026-12-13').일정ID]);
C.pushCalendar_('cal', {});
assert.deepStrictEqual(pick('L'), [['2026-12-12', '19:00', '']]);
assert.strictEqual(store.L.end.dateTime, '2026-12-12T20:00:00+09:00');
// 같은 회차가 한 번에 두 번 와도 약속은 한 줄
sheet = [];
C.applyEventsToPlans_(J([inst('m9', '2026-12-07'), inst('m9', '2026-12-07')]));
assert.strictEqual(sheet.length, 1);
// 앱(FS) ↔ 시트 맞추기 — 12-08 사고: 폰에서 받아 시트에만 있던 약속을 "앱에서 지움"으로 보고 지움
{
  const B = vm.createContext({ console, CONFIG: { SHEETS: { PLANS: '일정' } } });
  ['Code.gs', 'Calendar.gs', 'FirestoreBridge.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), B));
  let fsDb, sh, props;
  const row = id => ({ 일정ID: id, 날짜: '2027-08-01', 시간: '', 끝시간: '', 제목: id, 장소: '', 메모: '', 상태: '예정', 누구: '우리', 묶음ID: '', 달력ID: 'E' + id });
  Object.assign(B, {
    fsGet_: () => ({ calDirty: true }), fsList_: () => Object.values(fsDb).map(p => Object.assign({}, p)),
    fsSet_: (c, id, p) => { if (c === 'plans') fsDb[id] = Object.assign(fsDb[id] || {}, p); }, fsDel_: (c, id) => { delete fsDb[id]; },
    sheetToObjects_: () => sh.map(r => Object.assign({}, r)), withLock_: f => f(),
    deleteByIds_: (s, k, ids) => { sh = sh.filter(r => ids.indexOf(r.일정ID) < 0); },
    updateById_: () => {}, appendObjects_: (s, rs) => { sh = sh.concat(rs); },
    getProp_: k => props[k] || null, setProp_: (k, v) => { props[k] = v; }, nowText_: () => 'now'
  });
  const ids = () => Object.keys(fsDb).sort().join();
  // 처음(기억 없음): 시트에만 있는 약속은 FS로 올림(지우지 않음)
  fsDb = { A: B.fsPlanOf_(row('A')) }; sh = [row('A'), row('PHONE')]; props = {};
  B.fsSyncCalendarPre_();
  assert.strictEqual(ids(), 'A,PHONE', '폰에서 받은 약속이 살아남아야');
  assert.strictEqual(sh.length, 2);
  // 앱에서 지운 약속(전에 양쪽에 있었음)은 시트에서도 지움
  delete fsDb.A; B.fsSyncCalendarPre_();
  assert.deepStrictEqual(sh.map(r => r.일정ID), ['PHONE'], '앱에서 지운 건 시트에서도');
  // 앱에서 막 만든 약속(시트에 아직 없음)은 사후 맞추기가 지우지 않음
  fsDb.NEW = B.fsPlanOf_(row('NEW')); B.fsSyncCalendarPost_({ push: 1 });
  assert.ok(fsDb.NEW, '앱에서 막 만든 건 남아야');
  // 폰에서 지운 약속(전에 양쪽에 있었음)은 FS에서도 지움 — 사전 맞추기가 안 돈 실행이어도
  sh = []; B.fsSyncCalendarPost_({ pull: { n: 1 } });
  assert.ok(!fsDb.PHONE, '폰에서 지운 건 앱에서도');
  // 시트 잠금 실패: 앱에서 막 만든 약속이 사후 맞추기에 지워지면 안 되고, 다음 실행에 다시 맞춤
  let dirty = null; const lock0 = B.withLock_, set0 = B.fsSet_;
  B.fsSet_ = (c, id, p) => { if (c === 'meta') dirty = p.calDirty; else set0(c, id, p); };
  fsDb = { K: B.fsPlanOf_(row('K')) }; sh = [row('K')]; props = {}; B.fsSyncCalendarPost_({ push: 1 });
  fsDb.X = B.fsPlanOf_(row('X')); B.withLock_ = () => { throw new Error('lock'); };
  B.fsSyncCalendarPre_(); B.withLock_ = lock0;
  assert.strictEqual(dirty, true, '실패하면 다시 맞출 표시');
  B.fsSyncCalendarPost_({ push: 1 });
  assert.ok(fsDb.X, '잠금 실패 뒤에도 앱에서 만든 건 남아야');
  B.fsSet_ = set0;
  // 알림 서버가 계속 500이면 5번째에 대기 목록에서 버림(끝없이 1분마다 다시 보내지 않음)
  {
    let q = { Q: { id: 'Q', tokens: ['T'], title: 't' } }, sent = 0;
    const list0 = B.fsList_, set1 = B.fsSet_, del1 = B.fsDel_;
    Object.assign(B, {
      PUSH_: { PROJECT: 'p' }, ScriptApp: { getOAuthToken: () => 'x' },
      UrlFetchApp: { fetch: () => { sent++; return { getResponseCode: () => 500, getContentText: () => 'err' }; } },
      fsList_: () => Object.values(q).map(m => Object.assign({}, m)),
      fsSet_: (c, id, p) => { if (c === 'push_queue') Object.assign(q[id], p); },
      fsDel_: (c, id) => { if (c === 'push_queue') delete q[id]; }
    });
    for (let i = 0; i < 4; i++) B.fsSendPushQueue_();
    assert.ok(q.Q && q.Q.tries === 4, '4번까지는 다시 보낼 대기');
    B.fsSendPushQueue_();
    assert.ok(!q.Q && sent === 5, '5번째 실패하면 버림');
    Object.assign(B, { fsList_: list0, fsSet_: set1, fsDel_: del1 });
  }
  console.log('fs bridge ok');
}
console.log('calendar ok');
