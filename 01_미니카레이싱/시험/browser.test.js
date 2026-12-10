// 화면 자동 점검 (node 시험/browser.test.js): 로컬 HTTP 서버로 index.html?auto를 열어 '점검 통과' 확인
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
if (!chrome) { console.log('browser.test: 크롬이 없어 건너뜀'); process.exit(0); }

const root = __dirname;
const mime = { '.html': 'text/html;charset=utf-8', '.js': 'application/javascript;charset=utf-8', '.css': 'text/css;charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
setTimeout(() => { srv.close(); console.error('browser.test 타임아웃'); process.exit(1); }, 25000).unref();

srv.listen(0, '127.0.0.1', () => {
  const port = srv.address().port;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mc-'));
  const p = spawn(chrome, [
    '--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl',
    '--user-data-dir=' + prof, '--virtual-time-budget=5000', '--dump-dom',
    `http://127.0.0.1:${port}/index.html?auto`
  ], { encoding: 'utf8' });
  let out = '';
  p.stdout.on('data', d => { out += d; });
  p.on('close', () => {
    fs.rmSync(prof, { recursive: true, force: true });
    srv.close();
    const title = (out.match(/<title>([^<]*)<\/title>/) || [])[1];
    if (title !== '점검 통과') {
      console.error('browser.test 실패: 제목=' + title);
      process.exit(1);
    }
    console.log('browser.test 통과: index.html ?auto');
    process.exit(0);
  });
});
