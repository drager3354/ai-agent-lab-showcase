// 구글 서버가 가공한 화면 코드의 문법을 로그인 없이 AI가 직접 검사하는 도구 (04 전용, 2026-10-22)
// 왜: 04 본체(/dev·/exec)는 구글 계정으로 본인 확인을 해서 AI가 못 연다. 2026-10-22에 그림 base64를 한 줄 31만 자로 넣었다가
//     구글 서버가 가공하다 코드를 망가뜨려(문법 오류, 빈 화면) 사용자가 점검 주소를 열어 줘야 했다 → 같은 화면 파일을
//     "점검용 작은 프로젝트"(tools/staging: 로그인 없이 열림, 시트·드라이브 권한 없음, 일기·사진 못 읽음)에 올려 같은 가공 결과를 본다.
// 사용(04 폴더에서): node tools/served-check.js     (ship.config.json 의 check 에 들어 있어 ship.js 가 push 전에 자동 실행 — 실패하면 본체에 안 올림)
// 하는 일: ① dist/Index.html·Styles.html(올릴 압축본) 을 tools/staging/ 으로 복사 ② 점검용 프로젝트에 push + 배포 갱신 ③ 주소를 열어 "OK" 두 줄인지 확인
//         ④ 본체 .clasp.json 이 안 바뀌었는지 확인(clasp 가 상위 설정 파일을 덮어쓴 사고가 있었음 → 바뀌었으면 되돌리고 실패 처리)
// ⚠ 배포할 때마다 점검용 프로젝트의 버전이 하나씩 늘어난다(제한이 있을 수 있음, 미확인).
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const stg = path.join(__dirname, 'staging');
const rootClasp = path.join(root, '.clasp.json');
const depFile = path.join(stg, 'deployment.json');
const rootId = () => JSON.parse(fs.readFileSync(rootClasp, 'utf8')).scriptId;
const before = rootId();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clasp = args => spawnSync('npx', ['--yes', '@google/clasp', '-P', JSON.stringify(stg)].concat(args), { cwd: root, encoding: 'utf8', shell: true, timeout: 240000 });
const fail = msg => { console.log('❌ 화면 가공 점검 실패: ' + msg); process.exit(1); };

(async () => {
  if (!fs.existsSync(path.join(root, 'dist', 'Index.html'))) fail('dist/ 가 없어요. node tools/build-dist.js 를 먼저 실행하세요(ship.js 는 자동으로 함)');
  /* 화면 코드는 Firebase 파일이라(11-25 build-dist) 그 파일이 올라가 있고 내 파일과 같은지 먼저 확인 — 없으면 앱이 빈 화면 */
  const appUrl = (fs.readFileSync(path.join(root, 'dist', 'Index.html'), 'utf8').match(/<script src="([^"]+[/]app[/]app-[^"]+)"/) || [])[1];
  if (!appUrl) fail('dist/Index.html 에 Firebase 화면 코드 주소(<script src=".../app/app-….js">)가 없어요');
  const ar = await fetch(appUrl), atext = ar.ok ? await ar.text() : '';
  if (atext !== fs.readFileSync(path.join(root, 'web', 'app', appUrl.split('/').pop()), 'utf8')) fail('Firebase 화면 코드가 없거나 내 파일과 달라요(' + ar.status + ') — npx firebase-tools@latest deploy --only hosting --project hebron-shop');
  console.log('   Firebase 화면 코드 확인: ' + appUrl.split('/').pop() + ' (' + atext.length + '자, 캐시 ' + ar.headers.get('cache-control') + ')');
  /* 옷 코드(build-dist가 해시 이름으로 바꿔 넣음)도 올라가 있는지 — 없으면 옷 탭만 안 열림 */
  const closetName = (atext.match(/closet-[0-9a-f]{10}\.js/) || [])[0];
  if (!closetName) fail('화면 코드에 옷 코드 주소(app/closet-<해시>.js)가 없어요 — build-dist.js 확인');
  const cr = await fetch(appUrl.replace(/[^/]+$/, closetName));
  if (!cr.ok || await cr.text() !== fs.readFileSync(path.join(root, 'web', 'app', closetName), 'utf8')) fail('Firebase 옷 코드 ' + closetName + '가 없거나 내 파일과 달라요(' + cr.status + ')');
  fs.copyFileSync(path.join(root, 'dist', 'Index.html'), path.join(stg, 'Index.html'));   // 실제로 올라가는 압축본으로 검사
  fs.copyFileSync(path.join(root, 'dist', 'Styles.html'), path.join(stg, 'Styles.html'));
  const p = clasp(['push', '--force']);
  if (rootId() !== before) { spawnSync('git', ['checkout', '--', '.clasp.json'], { cwd: root }); fail('clasp 가 본체 .clasp.json 을 바꿔서 되돌렸어요. 점검용은 올라가지 않았을 수 있음'); }
  if (p.status !== 0) fail('점검용 push 실패: ' + (p.stdout + p.stderr).slice(-300));
  let dep = fs.existsSync(depFile) ? JSON.parse(fs.readFileSync(depFile, 'utf8')).deploymentId : null;
  const d = clasp(dep ? ['deploy', '-i', dep, '-d', JSON.stringify('점검 ' + new Date().toISOString().slice(0, 16))] : ['deploy', '-d', JSON.stringify('점검용 첫 배포')]);
  if (rootId() !== before) { spawnSync('git', ['checkout', '--', '.clasp.json'], { cwd: root }); fail('clasp 가 본체 .clasp.json 을 바꿔서 되돌렸어요'); }
  const out = d.stdout + d.stderr;
  if (!dep) {
    const m = out.match(/(AKfy[A-Za-z0-9_-]{20,})/);
    if (!m) fail('배포 ID 를 못 찾음: ' + out.slice(-300));
    dep = m[1]; fs.writeFileSync(depFile, JSON.stringify({ deploymentId: dep }, null, 2) + '\n');
    console.log('점검용 배포 ID 저장:', dep.slice(0, 12) + '…');
  } else if (d.status !== 0) fail('점검용 배포 갱신 실패: ' + out.slice(-300));
  const url = 'https://script.google.com/macros/s/' + dep + '/exec';
  let text = '';
  for (let i = 0; i < 6; i++) {
    try { const r = await fetch(url + '?t=' + Date.now(), { redirect: 'follow' }); text = await r.text(); if (r.ok && text.includes('스크립트')) break; } catch (e) { text = String(e); }
    await sleep(3000);
  }
  if (!text.includes('스크립트')) fail('점검용 주소가 검사 결과를 안 줌(처음이면 구글 로그인·권한 안내가 뜬 것일 수 있음): ' + text.slice(0, 200).replace(/\s+/g, ' '));
  console.log(text.trim().split(String.fromCharCode(10)).map(l => '   ' + l).join(String.fromCharCode(10)));
  const lines = text.split(String.fromCharCode(10)).filter(l => /^(OK|문법 오류)/.test(l.trim()));
  if (text.includes('문법 오류') || lines.length < 2 || lines.some(l => !l.startsWith('OK'))) fail('구글이 가공한 화면 코드에 문법 오류가 있어요');
  const served = +((text.match(/서버가 보낸 화면 (\d+)자/) || [])[1] || 0);
  if (!served) fail('서버가 보낸 화면 크기를 못 읽음');
  if (served > 154000) fail('화면이 ' + served + '자 — 구글 서버는 약 160,000자에서 화면을 잘라 빈 화면이 됨(2026-10-22 실측). 일기 데이터(부팅 정보)가 붙을 몫으로 약 6,000자는 남겨야 해요(넘치면 Code.gs fitPage_가 데이터를 빼서 막지만 첫 화면이 느려짐). 코드를 줄이거나 자바스크립트를 분리하세요');
  console.log('   (구글 한계 약 160,000자 대비 ' + Math.round(served / 1600) + '%)');
  console.log('✅ 구글이 가공한 화면 코드 문법 OK (점검용 주소, 로그인 없이 AI가 직접 확인)');
})().catch(e => fail(String(e)));
