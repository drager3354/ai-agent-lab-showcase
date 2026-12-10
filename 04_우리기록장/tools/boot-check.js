// 빈 화면 방지 점검 — Code.gs의 bootJson_·fitPage_를 가짜 화면(코드 길이 + 부팅 데이터 길이)으로 실행해서
// 화면이 PAGE_MAX_를 넘지 않게 부팅 데이터를 썸네일 → 약속 목록 → 이번 달 → 전부 순서로 빼는지 확인 (2026-11-23)
// 사용: node tools/boot-check.js   (ship.config.json의 check에 들어 있음)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'Code.gs'), 'utf8'), ctx);   // 맨 위엔 선언뿐이라 실행해도 안전
const { BOOT_MAX_, PAGE_MAX_ } = vm.runInContext('({ BOOT_MAX_, PAGE_MAX_ })', ctx);
const run = (codeLen, sizes) => {   // sizes = [썸네일, 약속 목록, 이번 달, 홈 나머지] 글자 수
  const boot = { ym: '2026-11', home: { coverThumb: 'a'.repeat(sizes[0]), x: 'h'.repeat(sizes[3]) }, plans: 'p'.repeat(sizes[1]), month: 'm'.repeat(sizes[2]) };
  const t = { bootJson: '', evaluate() { const s = 'c'.repeat(codeLen) + this.bootJson; return { getContent: () => s }; } };
  t.bootJson = ctx.bootJson_(boot, BOOT_MAX_);
  const page = ctx.fitPage_(t, boot).getContent();
  return { len: page.length, keys: t.bootJson === 'null' ? [] : Object.keys(JSON.parse(t.bootJson)) };
};
// 작게 들어가면 아무것도 안 뺌
let r = run(148000, [100, 100, 100, 100]);
assert.deepStrictEqual(r.keys, ['ym', 'home', 'plans', 'month']);
// 데이터가 11,303~12,000자라 BOOT_MAX_는 통과하지만 화면이 넘치는 날 → 넘치지 않을 때까지 뺌
r = run(PAGE_MAX_ - 11000, [0, 5000, 5000, 1700]);
assert.ok(r.len <= PAGE_MAX_, '넘침 ' + r.len);
assert.ok(!r.keys.includes('plans') && r.keys.includes('month'), '약속 목록만 빠져야 함: ' + r.keys);
// 코드가 너무 커서 데이터가 하나도 못 들어가면 'null'
r = run(PAGE_MAX_ - 10, [10, 10, 10, 10]);
assert.deepStrictEqual(r.keys, []);
console.log('boot ok (PAGE_MAX_', PAGE_MAX_ + ')');
