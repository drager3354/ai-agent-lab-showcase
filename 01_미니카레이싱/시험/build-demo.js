// 공개 시험판 배포 폴더(../배포_체험판/) 빌드 + 저작권/상표 검사 (node 시험/build-demo.js)
const fs = require('fs'), path = require('path');
const src = __dirname, out = path.join(src, '..', '배포_체험판');

try { fs.rmSync(out, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
catch (e) { console.error('배포_체험판/을 못 지움(' + e.code + ')'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

// 새 통합 SPA 필수 파일만 깔끔하게 복사
const CORE_FILES = [
  'index.html', 'town.html', 'construct.html',
  'ui.css', 'sim.js', 'parts.js', 'tracks.js',
  'car2d.js', 'track2d.js', 'sfx.js', 'recolor.js', 'app.js'
];
for (const f of CORE_FILES) fs.copyFileSync(path.join(src, f), path.join(out, f));

// 실제로 쓰는 이미지만 복사 (2D 배경 + 라이벌 초상 + 부품 아이콘 + UI)
const copyDir = (a, b) => {
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) {
    const p = path.join(a, e.name), q = path.join(b, e.name);
    e.isDirectory() ? copyDir(p, q) : fs.copyFileSync(p, q);
  }
};
fs.mkdirSync(path.join(out, 'img'), { recursive: true });
for (let i = 0; i < 16; i++) {
  fs.copyFileSync(path.join(src, 'img', `rival-${i}.jpg`), path.join(out, 'img', `rival-${i}.jpg`));
}
copyDir(path.join(src, 'img', '2d'), path.join(out, 'img', '2d'));
copyDir(path.join(src, 'img', 'parts'), path.join(out, 'img', 'parts'));
copyDir(path.join(src, 'img', 'ui'), path.join(out, 'img', 'ui'));

// 저작권·상표 검사
const files = fs.readdirSync(out, { recursive: true }).filter(f => fs.statSync(path.join(out, f)).isFile());
const bad = [];
for (const f of files) {
  if (/(^|[\\/])(snd|원작)([\\/]|$)|\.wav$|\.mp3$|\.ogg$/i.test(f)) bad.push('원작 소리·캡처 파일: ' + f);
  if (/\.(html|js)$/.test(f)) {
    const t = fs.readFileSync(path.join(out, f), 'utf8');
    if (/fetch\(\s*['"]snd\//.test(t) || /['"]snd\/[^'"]*\.wav/.test(t)) bad.push('snd/ 샘플 참조: ' + f);
    if (/번개돌이|MINI 4WD/.test(t)) bad.push('원작/상표 이름 감지: ' + f);
  }
}
console.log('복사한 파일 ' + files.length + '개: ' + files.filter(f => !f.startsWith('img')).join(', ') + ' + img/' + files.filter(f => f.startsWith('img')).length + '장');
console.log(bad.length ? '배포 불가:\n- ' + bad.join('\n- ') : '원작 소리·이름·상표 검사 통과');
process.exit(bad.length ? 1 : 0);
