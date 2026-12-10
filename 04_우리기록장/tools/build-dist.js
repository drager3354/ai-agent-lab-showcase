// 구글에 올릴 파일(dist/)을 src/ 에서 만드는 도구 (04 전용, 2026-10-22)
// 왜: 구글 서버가 화면(Index.html + Styles.html)을 약 160,000자에서 잘라 버린다(실측: 점검용 프로젝트에 크기를 바꿔 올려 봄 —
//     160,109자에서 항상 끊겨 `Invalid or unexpected token`). 읽기 쉬운 원본은 src/ 에 두고, 올릴 때만 자바스크립트를 압축해 절반쯤으로 줄인다.
// 사용(04 폴더에서): node tools/build-dist.js      (ship.config.json 의 buildCss 에 들어 있어 ship.js 가 올리기 전에 자동 실행. clasp 는 .clasp.json 의 rootDir=dist 를 올림)
// 하는 일: ① src/ 의 모든 파일을 dist/ 로 복사 ② Index.html 의 인라인 <script> 를 terser 로 압축(전역 함수 이름은 안 바꿈 → onclick="…" 안 깨짐)
//         ③ 압축본은 구글에 안 넣고 web/app/app-<해시>.js 로 빼서 <script src> 로 부름(11-25, 화면 크기 한계 제거) → Firebase 에 먼저 올려야 함  ④ 크기 보고
// ⚠ dist/ 는 만들어지는 파일이라 git 에 안 올림. 코드를 고칠 때는 항상 src/ 를 고칠 것.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), src = path.join(root, 'src'), dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.readdirSync(src).forEach(f => { if (fs.statSync(path.join(src, f)).isFile()) fs.copyFileSync(path.join(src, f), path.join(dist, f)); });

const idxPath = path.join(dist, 'Index.html');
let html = fs.readFileSync(idxPath, 'utf8');
const before = html.length;
const tmp = path.join(root, 'dist', '_tmp.js');
let n = 0;
const appDir = path.join(root, 'web', 'app'), APP_BASE = 'https://woori-gilokjang.web.app/app/', appFiles = [];
const hash = s => require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 10);
const CLOSET_OLD = 'woori-gilokjang.web.app/closet/closet-v1.js', closetCode = fs.readFileSync(path.join(root, 'closet', 'closet.js'), 'utf8');
html = html.replace(/(<script(?![^>]*(?:application\/json|src=))[^>]*>)([^]*?)(<[/]script>)/g, (m, open, code, close) => {
  if (code.trim().length < 400) return m;                          // 아주 짧은 것(부팅 데이터 등)은 그대로
  if (code.includes('<?')) return m;                                // 서버 템플릿 태그가 든 스크립트는 건드리지 않음
  fs.writeFileSync(tmp, code);
  const r = spawnSync('npx', ['--yes', 'terser', JSON.stringify(tmp), '--compress', '--mangle', '--format', 'comments=false'], { cwd: root, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 || !r.stdout.trim()) { console.log('❌ 압축 실패:', (r.stderr || '').slice(0, 400)); process.exit(1); }
  /* 옷 코드도 해시 이름으로 바꿔 넣음(11-25 리뷰): 고정 이름이면 테스트 올리기(ship)의 Firebase 배포만으로 정식 앱 옷 화면이 바뀜.
     원본은 closet/closet.js(web/ 밖), src의 CLOSET_JS 주소(closet-v1.js)는 미리보기·check.js용 고정본 */
  const closetName = 'closet-' + hash(closetCode) + '.js';
  const out = r.stdout.trim().split(CLOSET_OLD).join(APP_BASE.replace('https://', '') + closetName);
  if (out === r.stdout.trim()) { console.log('❌ 압축본에서 옷 코드 주소(' + CLOSET_OLD + ')를 못 찾음 — src/Index.html CLOSET_JS 확인'); process.exit(1); }
  fs.mkdirSync(appDir, { recursive: true });
  fs.writeFileSync(path.join(appDir, closetName), closetCode);
  n++;
  /* 압축한 화면 코드는 구글에 넣지 않고 Firebase 파일(web/app/app-<내용 해시>.js)로 뺀다(2026-11-25).
     구글은 화면을 약 160,109자에서 자르는데 이 코드가 화면의 대부분이라, 빼면 기능을 계속 늘려도 한계에 안 걸림.
     이름에 내용 해시를 넣어 고칠 때마다 새 파일이 생기고, 옛 정식 버전이 부르는 옛 파일도 그대로 남아 있게 함.
     shortcut: 옛 app-*.js는 지우지 않고 쌓임(한 개 약 9만 자), 너무 많아지면 정식이 안 쓰는 것만 손으로 지울 것 */
  const name = 'app-' + hash(out) + '.js';
  fs.writeFileSync(path.join(appDir, name), out);
  appFiles.push(name);
  return '<script src="' + APP_BASE + name + '" onerror="document.body.style.padding=\'24px\';document.body.textContent=\'화면을 받지 못했어요. 인터넷을 확인하고 앱을 다시 열어 주세요\'"></script>';
});
if (appFiles.length !== 1) { console.log('❌ Firebase로 뺄 화면 코드가 ' + appFiles.length + '개(1개여야 함) — Index.html 스크립트 구조를 확인'); process.exit(1); }
fs.rmSync(tmp, { force: true });
// ⑤ 스크립트 밖(화면 틀·<style>)의 주석과 줄 앞 들여쓰기 지우기 — 2026-10-24 기념일 파티 기능을 넣으며 145,000자 게이트에 걸려 추가(약 2천 자 절약)
//    스크립트 안은 terser가 이미 처리했으므로 건드리지 않고, 구글 템플릿(<? ?>)도 그대로 둠
html = html.split(/(<script[^]*?<[/]script>)/).map(part => {
  if (part.startsWith('<script')) return part;
  return part.replace(/<!--(?!\s*\[)[^]*?-->/g, '')
    .replace(/(<style[^>]*>)([^]*?)(<[/]style>)/g, (m, o, css, c) => o + css.replace(/[/][*][^]*?[*][/]/g, '') + c)
    .replace(/\n[ \t]+/g, '\n').replace(/\n{2,}/g, '\n');
}).join('');
fs.writeFileSync(idxPath, html);
const styles = fs.existsSync(path.join(dist, 'Styles.html')) ? fs.readFileSync(path.join(dist, 'Styles.html'), 'utf8').length : 0;
console.log('dist 만들기 완료: Index.html ' + before + '자 → ' + html.length + '자 (화면 코드는 web/app/' + appFiles[0] + ', Firebase에 올려야 동작) + Styles.html ' + styles + '자 = 합계 ' + (html.length + styles) + '자 (구글 한계 약 160,000자)');
