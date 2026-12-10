// 출시 전 검사: 원작 샘플이 빌드에 남았는지. 통과해야 배포. 사용: node 시험/release-check.js
const fs = require('fs'), path = require('path'), d = __dirname;
const bad = [];
if (fs.existsSync(path.join(d, 'snd')) && fs.readdirSync(path.join(d, 'snd')).length) bad.push('시험/snd/ 에 원작 소리 파일이 남아 있음');
if (/fetch\(\s*['"]snd\//.test(fs.readFileSync(path.join(d, 'sfx.js'), 'utf8'))) bad.push('sfx.js 가 snd/ 샘플을 불러옴');
if (fs.existsSync(path.join(d, '..', '원작'))) bad.push('원작/ 캡처 폴더가 같은 저장소에 있음(빌드에서 제외하는지 확인)');
console.log(bad.length ? '출시 불가:\n- ' + bad.join('\n- ') : '통과');
process.exit(bad.length ? 1 : 0);
