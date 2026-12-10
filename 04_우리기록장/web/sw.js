// 설치형 앱(홈 화면 아이콘)으로 인식되게 하는 서비스 워커 — 저장(캐시)은 안 하고 모든 요청을 그대로 통과시킴 (07 web/sw.js와 같은 뼈대)
// + 새 글 알림(2026-10-24): 구글 서버(src/Push.gs)가 Firebase로 보낸 알림을 받아 폰 위에 띄우고, 누르면 기록장을 엶
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () { /* 통과 */ });

self.addEventListener('push', function (e) {
  var p = {};
  try { p = e.data ? e.data.json() : {}; } catch (err) { p = { data: { body: e.data ? e.data.text() : '' } }; }
  var d = p.data || p.notification || {};                     // Push.gs는 data 칸에 title·body·url을 담아 보냄
  e.waitUntil(self.registration.showNotification(d.title || '우리 기록장', {
    body: d.body || '새 글이 올라왔어요',
    icon: '/icon-v4-192.png',
    badge: '/icon-v4-192.png',
    tag: 'woori-' + Date.now(),
    data: { url: d.url || '/?app=1' }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/?app=1';
  var go = (/[?&]go=([^&]+)/.exec(url) || [])[1];
  // 앱이 이미 떠 있으면 openWindow는 그 창을 앞으로만 올리고 ?go를 버림(12-08 "알림 눌러도 그 날짜로 안 감") → 떠 있는 창에 직접 전함
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    var win = list.filter(function (c) { return /\/app\.html/.test(c.url); })[0];
    if (!win) return self.clients.openWindow(url);             // 설치한 앱이면 앱 창으로 열리고, 시작 주소(?app=1)가 바로 기록장으로 넘김
    if (go) win.postMessage({ wooriGo: decodeURIComponent(go) });
    return win.focus();
  }));
});
