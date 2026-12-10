/**
 * 새 글 알림 (2026-10-24). 상대가 새 약속·일기·다녀온 기록·한 줄 소감을 올리면 상대 폰에 "우리 기록장" 알림이 뜬다.
 * ① 알림 켜기: 폰이 woori-gilokjang.web.app/alarm.html 에서 알림을 허용하면 Firebase가 그 폰의 "알림 주소(토큰)"를 줌
 *    → 그 페이지가 이 앱 주소 ?fcm=토큰 으로 돌아옴 → doGet이 로그인한 사람 밑에 토큰 저장(스크립트 속성 PUSH_TOKENS)
 * ② 보내기: 04는 "여는 사람 권한"으로 돌아서 봄이가 저장할 땐 Firebase에 보낼 권한이 없음
 *    → 저장 때는 PUSH_QUEUE에 줄만 세우고, 주인(지니) 계정으로 1분마다 도는 sendPushQueue가 Firebase(FCM)로 보냄(최대 1분 늦음).
 *      주인이 쓴 글은 그 자리에서 바로 보냄. 열쇠 파일 없이 주인 로그인 권한(firebase.messaging)으로 보냄
 *    → 주인이 앱을 열면 ensurePushTrigger_가 1분 예약을 걸어 둠(Backup.gs의 ensureBackupTrigger_가 부름)
 * ③ 확인: 앱 설정 "알림" 칸에 기기 수와 마지막 보내기 결과(PUSH_LAST)가 보임
 * 기념일은 알림 안 보냄(깜짝 축하가 들킬 수 있어서). 고치기·지우기·사진도 안 보냄
 */
var PUSH_ = {
  PROJECT: 'hebron-shop',               // Firebase 프로젝트(woori-gilokjang 사이트가 들어 있는 곳)
  TOKENS: 'PUSH_TOKENS', QUEUE: 'PUSH_QUEUE', LAST: 'PUSH_LAST', OWNER: 'PUSH_OWNER',
  MAX_PER_USER: 5                        // 한 사람당 기억할 폰·브라우저 수
};

function pushTokens_() {
  try { return JSON.parse(getProp_(PUSH_.TOKENS) || '{}'); } catch (e) { return {}; }
}

function setProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
}

/** doGet에서 ?fcm=토큰 으로 들어오면 부름. 새 토큰이면 저장 + "알림이 켜졌어요" 시험 알림을 줄 세움 → true */
function savePushToken_(user, token) {
  token = String(token || '').trim();
  if (!/^[\w:-]{20,400}$/.test(token)) return false;
  var email = String(user.email).toLowerCase();
  var isNew = withLock_(function () {
    var all = pushTokens_();
    if ((all[email] || []).indexOf(token) > -1) return false;
    // 같은 폰이 다른 사람 밑에 있으면 빼기(폰 하나를 둘이 번갈아 쓴 경우 엉뚱한 사람에게 가지 않게)
    Object.keys(all).forEach(function (k) { all[k] = (all[k] || []).filter(function (t) { return t !== token; }); });
    all[email] = [token].concat(all[email] || []).slice(0, PUSH_.MAX_PER_USER);
    setProp_(PUSH_.TOKENS, JSON.stringify(all));
    return true;
  });
  if (isNew) queuePush_({ tokens: [token], title: '알림이 켜졌어요', body: '이제 새 글이 올라오면 여기로 알려 드릴게요.' });
  return isNew;
}

/** 저장 함수들이 부름: 나를 뺀 사람들에게 보낼 알림을 줄 세움. 실패해도 저장에는 영향 없음
 *  go: 알림을 누르면 열 화면('day:2026-10-26' 그날 화면 / 'list:wish' 하고 싶은 것 목록), 없으면 홈 */
function notifyOthers_(me, title, body, go) {
  try {
    var mine = String(me.email).toLowerCase();
    var others = getUsers_().map(function (u) { return String(u.email).toLowerCase(); })
      .filter(function (e) { return e && e !== mine; });
    if (others.length) queuePush_({ emails: others, title: title, body: body, go: go || '' });
  } catch (err) { console.log('알림 줄 세우기 실패: ' + err.message); }
}

/** 이름 뒤 조사: 받침 있으면 '이가'(진이가), 없으면 '가'(보미가) */
function nameGa_(name) {
  name = String(name || '');
  var code = name.charCodeAt(name.length - 1);
  var hasEnd = code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 > 0;
  return name + (hasEnd ? '이가' : '가');
}

function queuePush_(msg) {
  /* 자가 점검(Test.gs)의 [테스트] 글은 상대 폰에 안 보냄(12-01 점검: 점검 때마다 가짜 알림이 감). 달력도 [테스트]는 안 올림 */
  if (/\[테스트\]/.test(String(msg.title || '') + String(msg.body || ''))) return;
  msg.at = nowText_();
  withLock_(function () {
    var q = [];
    try { q = JSON.parse(getProp_(PUSH_.QUEUE) || '[]'); } catch (e) { q = []; }
    q.push(msg);
    setProp_(PUSH_.QUEUE, JSON.stringify(q.slice(-30)));      // 혹시 못 보내고 쌓여도 30개까지만
  });
  // 주인이 쓴 글(또는 주인이 켠 알림)은 기다리지 않고 바로 보냄
  if (String(getProp_(PUSH_.OWNER) || '') === activeEmail_()) {
    try { sendPushQueue(); } catch (err) { console.log('바로 보내기 실패(1분 예약이 다시 시도): ' + err.message); }
  }
}

/** 1분마다(주인 계정) + 주인이 쓸 때 바로: 줄 선 알림을 Firebase로 보냄 */
function sendPushQueue() {
  /* 파이어베이스 앱에서 줄 세운 알림 먼저 처리 */
  if (typeof fsSendPushQueue_ === 'function') fsSendPushQueue_();
  /* 보낼 준비(폰 목록·보내기 허가증)는 줄을 비우기 전에: 여기서 오류가 나면 알림은 줄에 남아 다음 예약 때 다시 */
  var all = pushTokens_(), headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PUSH_.PROJECT };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  var queue;
  try {
    try { queue = JSON.parse(getProp_(PUSH_.QUEUE) || '[]'); } catch (e) { queue = []; }
    if (!queue.length) return;
    setProp_(PUSH_.QUEUE, '[]');
  } finally { lock.releaseLock(); }

  var dead = {}, ok = 0, fail = 0, lastErr = '', retry = [];
  var url = 'https://fcm.googleapis.com/v1/projects/' + PUSH_.PROJECT + '/messages:send';
  queue.forEach(function (m) {
    var tokens = (m.tokens || []).slice();
    (m.emails || []).forEach(function (e) { tokens = tokens.concat(all[e] || []); });
    var failed = false;
    tokens.forEach(function (token) {
      var body = { message: {
        token: token,
        data: { title: String(m.title || ''), body: String(m.body || ''), url: '/?app=1' + (m.go ? '&go=' + encodeURIComponent(m.go) : '') },   // 알림 모양·누르면 열 주소는 web/sw.js
        webpush: { headers: { Urgency: 'high', TTL: '86400' } }
      } };
      var res;
      try {
        res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: headers,
          payload: JSON.stringify(body), muteHttpExceptions: true });
      } catch (err) { fail++; lastErr = String(err.message || err).slice(0, 300); failed = true; return; }   // 연결 시간 초과 등도 한 번 더(12-01 점검: 전엔 대기 알림이 다 사라짐)
      var code = res.getResponseCode(), text = res.getContentText();
      if (code === 200) { ok++; return; }
      fail++; lastErr = code + ' ' + text.slice(0, 300);
      if (code === 404 || /UNREGISTERED/.test(text)) dead[token] = true;     // 앱을 지웠거나 알림을 끈 폰
      else if (code >= 500 || code === 429) failed = true;                    // 구글 쪽 잠깐 문제 → 한 번 더
    });
    if (failed && !m.retried) { m.retried = true; retry.push(m); }
  });

  withLock_(function () {
    if (Object.keys(dead).length) {
      var fresh = pushTokens_();
      Object.keys(fresh).forEach(function (k) { fresh[k] = (fresh[k] || []).filter(function (t) { return !dead[t]; }); });
      setProp_(PUSH_.TOKENS, JSON.stringify(fresh));
    }
    if (retry.length) {
      var q = [];
      try { q = JSON.parse(getProp_(PUSH_.QUEUE) || '[]'); } catch (e) { q = []; }
      setProp_(PUSH_.QUEUE, JSON.stringify(retry.concat(q).slice(-30)));
    }
    setProp_(PUSH_.LAST, JSON.stringify({ at: nowText_(), ok: ok, fail: fail, err: lastErr }));
  });
}

/** Backup.gs ensureBackupTrigger_가 "주인이 열었다"를 확인한 뒤 부름: 주인 이메일 기억 + 1분 예약 */
function ensurePushTrigger_(ownerEmail) {
  try {
    if (getProp_(PUSH_.OWNER) !== ownerEmail) setProp_(PUSH_.OWNER, ownerEmail);
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendPushQueue'; });
    if (!has) ScriptApp.newTrigger('sendPushQueue').timeBased().everyMinutes(1).create();
  } catch (err) { /* 권한이 아직 없으면 조용히 넘어감 */ }
}

/** 설정 "나에게 시험 알림" 버튼(2026-10-26): 누른 사람의 폰들에만 보냄. 주인이면 바로 보내서 결과가 같이 옴 → 설정 알림 칸 상태 */
function api_pushTest() {
  var me = requireUser_(), email = String(me.email).toLowerCase();
  if (!(pushTokens_()[email] || []).length) throw new Error('이 계정엔 알림 받는 기기가 없어요. 먼저 "이 폰에서 알림 받기"를 눌러 주세요.');
  queuePush_({ emails: [email], title: '시험 알림', body: '누르면 오늘 날짜 화면이 열려요.', go: 'day:' + todayText_() });
  return pushStatus_(me);
}

/** 설정 화면용: 나·상대가 알림 받는 기기 수 + 마지막 보내기 결과 */
function pushStatus_(me) {
  var all = pushTokens_(), mine = String(me.email).toLowerCase(), others = 0;
  Object.keys(all).forEach(function (k) { if (k !== mine) others += (all[k] || []).length; });
  var last = null;
  try { last = JSON.parse(getProp_(PUSH_.LAST) || 'null'); } catch (e) { last = null; }
  return { mine: (all[mine] || []).length, others: others, last: last };
}
