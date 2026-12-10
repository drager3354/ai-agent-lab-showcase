// 끄는 법: 브라우저 개발자도구 > Application > Service Workers > Unregister (또는 이 파일을 self.registration.unregister()만 하는 코드로 교체)
const CACHE = 'jaetbul-v34'; // 캐시를 통째로 버리려면 숫자를 올린다
const CORE = ['./', 'index.html', 'style.css', 'ui.js', 'game.js', 'icons.js', 'audio.js', 'share.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(hit => hit || caches.match('index.html')))
  );
});
