#!/usr/bin/env node
'use strict';
// src/Index.html + src/Styles.html + web/fb-api.js → 독립 파이어베이스 웹앱 web/app.html 생성 (2026-12-03)
// GAS를 전혀 거치지 않고 Firebase Hosting + Auth + Firestore로 직접 동작하는 화면을 만든다.
// 사용(04 폴더에서): node tools/build-web.js
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');

execFileSync(process.execPath, [path.join(__dirname, 'build-css.js')], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, [path.join(__dirname, 'build-dist.js')], { cwd: root, stdio: 'inherit' });

const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
const appDir = path.join(root, 'web', 'app');
fs.mkdirSync(appDir, { recursive: true });

/* Styles.html 안의 <style>...</style> 내용을 캐시 가능한 css 파일로 빼기 */
const stylesRaw = fs.readFileSync(path.join(root, 'src', 'Styles.html'), 'utf8');
const cssOnly = stylesRaw.replace(/^\s*<style[^>]*>/i, '').replace(/<\/style>\s*$/i, '');
const cssName = 'styles-' + hash(cssOnly) + '.css';
fs.writeFileSync(path.join(appDir, cssName), cssOnly, 'utf8');

const fbApiCode = fs.readFileSync(path.join(root, 'web', 'fb-api.js'), 'utf8');
const fbApiHash = hash(fbApiCode);

const FB_CONFIG = {
  apiKey: 'AIzaSyCyi4dCV148BD4U9FfQENARNBVI-qsyB9M',
  authDomain: 'woori-diary-2612.firebaseapp.com',
  projectId: 'woori-diary-2612',
  storageBucket: 'woori-diary-2612.firebasestorage.app',
  messagingSenderId: '132742032674',
  appId: '1:132742032674:web:bb2bc120728d802decc97b'
};

let html = fs.readFileSync(path.join(root, 'dist', 'Index.html'), 'utf8');
html = html.replace(/<base\s+target="_top"\s*>/i, '');
html = html.replace("<?!= include_('Styles'); ?>", () => `<link rel="stylesheet" href="/app/${cssName}">`);
html = html.replace('<?!= bootJson ?>', 'null');
html = html.replace(/window\.top\.postMessage\('woori-ready'[^;]*;/, '');
html = html.replace(/https:\/\/woori-gilokjang\.web\.app\/app\//g, '/app/');

const headMeta = [
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="theme-color" content="#FFFBFD">',
  '<meta name="robots" content="noindex, nofollow">',
  '<title>우리 기록장</title>',
  '<link rel="manifest" href="/app.webmanifest">',
  '<link rel="icon" href="/icon-v4-round-192.png">',
  '<link rel="apple-touch-icon" href="/icon-v4-round-192.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="우리 기록장">'
].join('\n  ');

html = html.replace('<meta charset="utf-8">', () => '<meta charset="utf-8">\n  ' + headMeta);

/* 로그인 게이트(최초 방문·로그아웃 시만 표시; 이미 로그인된 폰은 캐시된 홈을 바로 띄우고 뒤에서 인증·동기화)
   Tailwind가 스캔하지 않는 web/app.html 전용 UI라 인라인 스타일로 독립시켜 누락 방지 */
const authGateHtml = `
  <div id="fbAuthGate" style="position:fixed;inset:0;z-index:200;background:#FFFBFD;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center">
    <div style="width:100%;max-width:320px;border-radius:28px;background:#fff;border:1px solid #F4E4EC;box-shadow:0 8px 30px rgba(227,93,133,0.12);padding:28px 24px;display:flex;flex-direction:column;align-items:center;gap:16px">
      <img src="/icon-v4-round-192.png" alt="우리 기록장" style="width:80px;height:80px;border-radius:20px;box-shadow:0 4px 12px rgba(227,93,133,0.12)">
      <div>
        <h2 style="margin:0;font-size:20px;font-weight:800;color:#261E24;letter-spacing:-0.02em">우리 기록장</h2>
        <p id="fbAuthMsg" style="margin:8px 0 0;font-size:13.5px;color:#7C6573;line-height:1.55">우리 기록장을 여는 중…</p>
      </div>
      <button id="fbLoginBtn" class="hidden" style="width:100%;height:48px;border:0;border-radius:16px;background:#E35D85;color:#fff;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(227,93,133,0.22)">Google 계정으로 로그인</button>
      <button id="fbLogoutBtn" class="hidden" style="width:100%;height:44px;border:0;border-radius:16px;background:#FFF0F5;color:#C9466E;font-size:14px;font-weight:700;cursor:pointer">다른 계정으로 로그인</button>
    </div>
  </div>
  <style>#fbAuthGate.hidden,#fbLoginBtn.hidden,#fbLogoutBtn.hidden{display:none!important}</style>
  <script>try{if(localStorage.getItem('rb_home'))document.getElementById('fbAuthGate').classList.add('hidden');}catch(e){}</script>
`;

const FB_CONFIG_JS = `{ apiKey: '${FB_CONFIG.apiKey}', authDomain: '${FB_CONFIG.authDomain}', projectId: '${FB_CONFIG.projectId}', storageBucket: '${FB_CONFIG.storageBucket}', messagingSenderId: '${FB_CONFIG.messagingSenderId}', appId: '${FB_CONFIG.appId}' }`;

const fbScripts = [
  '<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>',
  '<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>',
  '<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"></script>',
  `<script src="/fb-api.js?v=${fbApiHash}"></script>`,
  `<script>WooriFb.initBrowser(${FB_CONFIG_JS});</script>`
].join('\n');

html = html.replace(/<body([^>]*)>/i, (m, attrs) => `<body${attrs}>${authGateHtml}`);
html = html.replace('<script type="application/json" id="bootData">', () => fbScripts + '\n<script type="application/json" id="bootData">');

const outPath = path.join(root, 'web', 'app.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`✅ 독립 파이어베이스 앱 생성: web/app.html (${html.length}자) + web/app/${cssName}`);
