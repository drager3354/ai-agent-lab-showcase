// 가짜 서버 응답을 넣은 "미리보기" HTML을 만들어, Edge 헤드리스로 화면을 캡처해서 모양·JS 오류를 직접 확인하는 도구
// 사용법 (04_개인_우리기록장 폴더에서):
//   node tools/preview.js <만들 html 경로> [일정 제목] [대표사진 1|0]
//   예) node tools/preview.js C:/Users/drage/AppData/Local/Temp/p.html "몰랑" 0
//   그다음 (PowerShell):
//   & "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --disable-gpu --window-size=430,900 --virtual-time-budget=5000 --screenshot=C:\...\shot.png file:///C:/.../p.html
//   (글자로 확인: --dump-dom 으로 출력하면 <title>에 JS 오류 목록과 BOOT 상태가 찍힘 — "[]" 이면 오류 없음)
// ⚠ 한계: 구글 서버의 처리(주석 지우기 등)는 흉내 못 냄 → 문자열 속 // 사고는 못 잡음. 그건 tools/served-check.js(ship이 자동 실행)가 확인
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const [, , out, title = '몰랑', cover = '0'] = process.argv;
if (!out) { console.log('사용법: node tools/preview.js <만들 html 경로> [일정 제목] [대표사진 1|0]'); process.exit(1); }
let s = fs.readFileSync(process.env.INDEX_PATH || path.join(root, 'src', 'Index.html'), 'utf8');   // INDEX_PATH=dist/Index.html 이면 올리는 압축본으로 시험
const css = fs.readFileSync(path.join(root, 'src', 'Styles.html'), 'utf8');
const plan = o => Object.assign({ id: 'P' + Math.random(), date: '2026-10-19', time: '14:00', title, place: '몰랑', memo: '', status: '예정', author: '진', createdAt: '2026-10-10 10:00:00', notes: [] }, o);
const h = { me: { name: '지니', email: 'a@b' }, users: ['지니', '봄이'], today: '2026-10-16', startDate: '2024-01-23', coverPhotoId: cover === '1' ? 'C1' : '', annivs: [], wishCount: 0, upcoming: [plan({})], needDiary: [], recent: [], memories: [], counts: { plans: 1, diaries: 0, photos: 1 } };
if (cover === '1') h.coverThumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
const boot = { ym: '2026-10', home: h, month: { plans: [plan({})], diaries: [], photos: [], annivs: [], startDate: '2024-01-23' }, plans: [plan({})] };
const bj = JSON.stringify(boot).replace(/</g, '\\u003c');   // Code.gs 의 doGet 과 똑같이 < 를 막음 (</script> 사고 방지)
s = s.replace("<?!= include_('Styles'); ?>", () => css).replace('<?!= bootJson ?>', () => bj);
const stub = '<script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(e.message+" @"+e.lineno)});' +
  'window.google={script:{history:{push(){},replace(){},setChangeHandler(){}},run:{withSuccessHandler(sf){return {withFailureHandler(ff){return new Proxy({}, {get(_,k){return function(){setTimeout(function(){sf(null)},80)}}})}}}}}};</script>';
/* 구글은 doGet의 addMetaTag로 viewport를 넣음 — 없으면 폰 캡처가 980px로 그려져 PC(sm:) 모양이 찍힘(12-01 시트 위치를 잘못 봄) */
s = s.replace('<head>', () => '<head><meta name="viewport" content="width=device-width, initial-scale=1">' + stub);
s = s.replace(/<\/body>\s*<\/html>\s*$/, () => '<script>setTimeout(function(){document.title=JSON.stringify(window.__errs)+(window.BOOT?" BOOT-ok":" BOOT-null")},1500)</script></body></html>');
fs.writeFileSync(out, s);
console.log('만들었어요:', out);
