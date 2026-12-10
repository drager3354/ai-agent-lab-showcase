/**
 * 진입점 + 화면(Index.html)에서 google.script.run으로 부르는 api_ 함수들.
 * 모든 api_ 함수는 맨 처음 requireUser_()로 "등록된 두 사람"인지부터 확인한다.
 */

function doGet(e) {
  var email = activeEmail_();
  var user = findUser_(email);
  if (!user) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif;padding:32px;line-height:1.6">' +
      '이 앱은 등록된 두 사람만 쓸 수 있어요.<br>지금 로그인한 계정: <b>' +
      escapeHtml_(email || '(알 수 없음)') + '</b></div>'
    ).setTitle('우리 기록장').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  // 💡 첫 화면을 보낼 때 홈 + 이번 달 캘린더 + 약속 목록 데이터를 한 번에 같이 담아 보냄
  //    → 화면이 뜬 뒤 서버에 다시 묻는 왕복(각 1~2초)이 사라지고, 캘린더·약속 탭도 누르자마자 바로 뜸
  var pushOn = false;
  if (e && e.parameter && e.parameter.fcm) {                // 알림 켜기 페이지(web/alarm.html)에서 토큰을 들고 돌아옴(Push.gs)
    try { pushOn = savePushToken_(user, e.parameter.fcm) || 'same'; } catch (err) { console.log('알림 토큰 저장 실패: ' + err.message); }
  }  var boot = null;
  try {
    var all = loadAll_();                                     // 시트는 한 번만 읽고 세 화면에 나눠 씀
    var ym = todayText_().slice(0, 7);
    boot = { ym: ym, home: buildHome_(user, copy_(all)), month: buildMonth_(ym, copy_(all)), plans: buildPlans_(copy_(all)) };
    var cover = boot.home.coverPhotoId;
    if (cover) boot.home.coverThumb = photoDataUrls_([cover], '썸네일파일ID')[cover] || '';
    boot.pushOn = pushOn;
    var goTo = e && e.parameter && String(e.parameter.go || '');   // 알림을 누르고 들어오면 그 화면으로(Push.gs, 앱이 openGo로 엶)
    if (/^(day:\d{4}-\d\d-\d\d|list:(wish|upcoming))$/.test(goTo)) boot.go = goTo;
  } catch (err) { boot = null; /* 실패하면 화면이 평소처럼 따로 불러옴 */ }
  ensureBackupTrigger_();                                   // 주인이 열면 주간 백업 예약(Backup.gs)
  /* 여는 사람 폰 달력 목록에 "우리 기록장" 넣기 + ?debug=cal 맞추기 상태(Calendar.gs) */
  subscribeSharedCalendar_();
  if (e && e.parameter && e.parameter.debug === 'cal') return ContentService.createTextOutput(calendarStatus_(String(e.parameter.m || '')));
  var t = HtmlService.createTemplateFromFile('Index');
  t.bootJson = bootJson_(boot, BOOT_MAX_);
  // 진단용(2026-10-16): 주소 끝에 ?debug=check → 서버가 실제로 보내는 화면의 코드를 문법 검사해서 OK/실패만 글자로 보여줌,
  //                     ?debug=full → 보내는 화면 전체를 글자로 보여줌 (구글이 주석을 지우다가 코드를 망가뜨린 사고 때 만듦, 등록된 두 사람만 열림)
  if (e && e.parameter && (e.parameter.debug === 'check' || e.parameter.debug === 'full')) {
    var served = fitPage_(t, boot).getContent();
    if (e.parameter.debug === 'full') return ContentService.createTextOutput(served);
    var report = [];
    served.replace(/<script(?![^>]*application.json)[^>]*>([^]*?)<[/]script>/g, function (m, code) {
      try { new Function(code); report.push('OK  (' + code.length + '자)'); }
      catch (err) { report.push('문법 오류: ' + err.message); }
      return m;
    });
    return ContentService.createTextOutput('스크립트 ' + report.length + '개 검사' + String.fromCharCode(10) + report.join(String.fromCharCode(10)));
  }
  /* ALLOWALL: 배너 없는 입구 web/full.html이 iframe으로 열 수 있게. 아이콘: 구글 주소로 바로 열어도 탭에 GAS 대신 우리 아이콘 */
  return fitPage_(t, boot)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .setFaviconUrl('https://woori-gilokjang.web.app/icon-v4-round-192.png')
    .setTitle('우리 기록장')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Index.html 안에 다른 html 파일 내용을 끼워 넣기 (미리 만들어 둔 CSS: Styles.html) */
function include_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/* ───────────── 접근 확인 ───────────── */

function activeEmail_() {
  return String(Session.getActiveUser().getEmail() || '').toLowerCase();
}

function getUsers_() {
  try { return JSON.parse(getProp_(CONFIG.PROPS.USERS) || '[]'); } catch (err) { return []; }
}

function findUser_(email) {
  if (!email) return null;
  return getUsers_().filter(function (u) { return String(u.email).toLowerCase() === email; })[0] || null;
}

function requireUser_() {
  var email = activeEmail_();
  var user = findUser_(email);
  if (!user) throw new Error('이 앱을 쓸 수 있는 계정이 아니에요: ' + (email || '로그인 정보 없음'));
  return user;
}

function escapeHtml_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/* ───────────── 공용 도우미 ───────────── */

/** 두 사람이 동시에 저장해도 행이 꼬이지 않게 한 번에 한 명씩 */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function requireDate_(s, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) throw new Error((label || '날짜') + ' 형식이 올바르지 않아요 (예: 2026-10-16)');
  /* 11-31·2-30 같은 없는 날도 막음 — 챗봇은 AI가 오타 날짜를 그대로 돌려줄 수 있음(12-01 리뷰) */
  var real = new Date(s + 'T00:00:00Z');
  if (isNaN(real) || real.toISOString().slice(0, 10) !== String(s)) throw new Error((label || '날짜') + '가 달력에 없는 날이에요 (' + s + ')');
  return String(s);
}

function clean_(s, maxLen) {
  return String(s === null || s === undefined ? '' : s).trim().slice(0, maxLen || 500);
}

function toPlan_(r) {
  return {
    id: r['일정ID'], date: r['날짜'], time: r['시간'], title: r['제목'], place: r['장소'],
    memo: r['메모'], status: r['상태'] || '예정', author: r['작성자'], createdAt: r['등록일시'],
    who: r['누구'] || guessWho_(r['제목']),   // 칸이 빈 옛 약속은 제목으로 짐작
    groupId: r['묶음ID'] || '',               // 반복·기간으로 한꺼번에 만든 약속끼리 같은 값
    endTime: r['끝시간'] || ''                // 시작~끝 시간의 끝 (시작 시간이 있을 때만)
  };
}
function toDiary_(r) {
  return {
    id: r['일기ID'], date: r['날짜'], title: r['제목'], content: r['내용'], planId: r['연결일정ID'],
    author: r['작성자'], createdAt: r['등록일시'], updatedAt: r['수정일시']
  };
}
function toPhoto_(r) {
  return {
    id: r['사진ID'], date: r['날짜'], diaryId: r['일기ID'], caption: r['설명'],
    uploader: r['올린사람'], createdAt: r['등록일시']
  };
}

/** 날짜+시간 오름차순 (시간 없는 일정은 그날 맨 앞 — 종일·시간 미정이 먼저 보이게) */
function byDateTimeAsc_(a, b) {
  var ka = a.date + ' ' + (a.time || '');
  var kb = b.date + ' ' + (b.time || '');
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}
/** 날짜 내림차순, 같은 날이면 늦게 등록한 게 먼저 */
function byDateDesc_(a, b) {
  var ka = a.date + ' ' + (a.createdAt || '');
  var kb = b.date + ' ' + (b.createdAt || '');
  return ka < kb ? 1 : ka > kb ? -1 : 0;
}

function loadAll_() {
  return {
    plans: sheetToObjectsCached_(CONFIG.SHEETS.PLANS).map(toPlan_),
    diaries: sheetToObjectsCached_(CONFIG.SHEETS.DIARY).map(toDiary_),
    photos: sheetToObjectsCached_(CONFIG.SHEETS.PHOTOS).map(toPhoto_)
  };
}

/** 약속별 한 줄 소감 {일정ID: [{id, author, text}]} */
function notesByPlan_() {
  var out = {};
  sheetToObjectsCached_(CONFIG.SHEETS.NOTES).forEach(function (r) {
    (out[r['일정ID']] = out[r['일정ID']] || []).push({ id: r['소감ID'], author: r['작성자'], text: r['내용'] });
  });
  return out;
}
function attachNotes_(plans) {
  var notes = notesByPlan_();
  plans.forEach(function (p) { p.notes = notes[p.id] || []; });
  return plans;
}

/** 직접 등록한 기념일·생일 목록 (100일·1년 같은 자동 기념일은 화면에서 처음만난날로 계산) */
function annivList_() {
  return sheetToObjects_(CONFIG.SHEETS.ANNIV).map(function (r) {
    return { id: r['기념일ID'], name: r['이름'], date: r['날짜'], yearly: r['매년반복'] !== 'N',
      celebrate: r['축하'] ? r['축하'] === 'Y' : /생일/.test(r['이름']) };   // 축하 칸이 빈 옛 기념일은 생일만 켬
  });
}

/** 'yyyy-MM-dd' 날짜 계산 (한국 시간 기준). 없는 날(예: 3/31의 한 달 전 = 2/31)은 null */
function shiftDate_(s, years, months, days) {
  var p = s.split('-').map(Number);
  var d = new Date(p[0] + years, p[1] - 1 + months, p[2] + days);
  if (!days && d.getDate() !== p[2]) return null;
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/* ───────────── 메인(홈) ───────────── */

/**
 * 첫 화면에 같이 담는 데이터(부팅 데이터)의 글자 수 1차 제한 (2026-10-28).
 * 실제로 들어갈 자리는 화면 코드 크기에 따라 달라서(11-23: 코드 148,811자 → 약 11,300자) 마지막 맞춤은 fitPage_가 함.
 * 넘치면 대표 사진(썸네일, 약 16,000자라 이것만으로 한도 초과 — 폰에 기억돼 있어 빼도 손해 적음) → 약속 목록(62줄에 약 14,800자) → 이번 달 순으로 빼고 보냄.
 * (10-29 실측: 예전엔 사진이 먼저 안 빠져서 사진이 있으면 홈만 남고 달력·목록은 탭 누를 때 서버에 따로 물었음)
 * 뺀 것은 앱이 평소처럼 서버에서 따로 불러옴(takeBoot가 없는 칸은 건너뜀)
 */
/* 11-25: 화면 코드를 Firebase로 빼서 화면이 약 3.9만 자 → 1차 제한을 크게 올림(사진·약속 목록도 첫 화면에 담김). 넘침은 fitPage_가 계속 막음 */
var BOOT_MAX_ = 100000;
function bootJson_(boot, max) {
  var text = function () { return JSON.stringify(boot).replace(/</g, '\\u003c'); };   // </script> 같은 글자가 들어가도 안 깨지게
  var out = text();
  if (boot && out.length > max && boot.home) { delete boot.home.coverThumb; out = text(); }
  if (boot && out.length > max) { delete boot.plans; out = text(); }
  if (boot && out.length > max) { delete boot.month; out = text(); }
  if (out.length > max) out = 'null';
  return out;
}

/* 구글은 화면(코드 + 부팅 데이터)을 약 160,109자에서 잘라 빈 화면을 만듦(10-22 실측) → 만든 화면 길이를 재서 넘치면 데이터를 하나 더 빼고 다시 만듦(11-23).
   boot는 bootJson_이 이미 뺀 상태 그대로라(같은 객체) 부를 때마다 다음 것이 빠짐 → 많아야 네 번(사진·약속 목록·이번 달·전부) */
var PAGE_MAX_ = 159500;
function fitPage_(t, boot) {
  var page = t.evaluate();
  while (page.getContent().length > PAGE_MAX_ && t.bootJson !== 'null') {
    t.bootJson = bootJson_(boot, t.bootJson.length - 1);
    page = t.evaluate();
  }
  return page;
}

function api_getHome() {
  return buildHome_(requireUser_(), loadAll_());
}

/** 화면별 계산이 서로의 데이터를 건드리지 않게 깊은 복사 (한 번 읽은 시트 데이터를 여러 화면에 나눠 쓸 때) */
function copy_(o) { return JSON.parse(JSON.stringify(o)); }

function buildHome_(me, all) {
  var today = todayText_();
  var settings = getSettings_();

  var linkedPlan = {};
  all.diaries.forEach(function (d) { if (d.planId) linkedPlan[d.planId] = true; });

  var upcoming = all.plans
    .filter(function (p) { return p.status === '예정' && p.date >= today; })
    .sort(byDateTimeAsc_).slice(0, 3);

  // 💡 날짜는 지났는데 아직 '예정'이고 일기도 없는 '우리' 약속 최대 2개만 → "다녀온 약속 기록하기"
  var needDiary = all.plans
    .filter(function (p) { return p.who === '우리' && p.status === '예정' && p.date < today && !linkedPlan[p.id]; })
    .sort(byDateDesc_).slice(0, 2);

  var recent = all.diaries.sort(byDateDesc_).slice(0, 4).map(function (d) {
    var first = all.photos.filter(function (ph) { return ph.diaryId === d.id; })[0];
    d.photoId = first ? first.id : '';
    return d;
  });

  // 💡 그때 오늘: 1주·1달·1년 전 같은 날에 남긴 기록이 있으면 다시 보여주기
  var memories = [];
  [['1주 전 오늘', shiftDate_(today, 0, 0, -7)], ['1달 전 오늘', shiftDate_(today, 0, -1, 0)], ['1년 전 오늘', shiftDate_(today, -1, 0, 0)]].forEach(function (pair) {
    var d = pair[1];
    if (!d) return;
    var diary = all.diaries.filter(function (x) { return x.date === d; })[0];
    var plan = all.plans.filter(function (x) { return x.date === d && x.status === '완료'; })[0];
    if (!diary && !plan) return;
    var photo = all.photos.filter(function (ph) { return ph.date === d; })[0];
    memories.push({
      label: pair[0], date: d, photoId: photo ? photo.id : '',
      title: (diary && (diary.title || String(diary.content).slice(0, 30))) || plan.title
    });
  });

  return {
    me: { name: me.name, email: me.email },
    users: getUsers_().map(function (u) { return u.name; }),
    today: today,
    startDate: settings['처음만난날'] || '',
    coverPhotoId: settings['커버사진ID'] || '',
    upcoming: upcoming,
    needDiary: needDiary,
    recent: recent,
    memories: memories,
    annivs: annivList_(),
    wishCount: all.plans.filter(function (p) { return p.status === '하고싶음'; }).length,
    counts: { plans: all.plans.length, diaries: all.diaries.length, photos: all.photos.length },
    push: pushStatus_(me)                                  // 설정 "알림" 칸(Push.gs)
  };
}

/* ───────────── 캘린더 / 하루 상세 ───────────── */

/** ym = '2026-10' → 그달의 일정·일기·사진 목록 (사진은 정보만, 이미지는 api_getThumbs로 따로) */
function api_getMonth(ym) {
  requireUser_();
  if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) throw new Error('월 형식이 올바르지 않아요 (예: 2026-10)');
  return buildMonth_(ym, loadAll_());
}

function buildMonth_(ym, all) {
  var inMonth = function (x) { return String(x.date).indexOf(ym) === 0; };
  return {
    plans: all.plans.filter(inMonth).sort(byDateTimeAsc_),
    diaries: all.diaries.filter(inMonth),
    photos: all.photos.filter(inMonth),
    annivs: annivList_(),
    startDate: getSettings_()['처음만난날'] || ''
  };
}

function api_getDay(date) {
  requireUser_();
  requireDate_(date);
  var all = loadAll_();
  var onDay = function (x) { return x.date === date; };
  var photos = all.photos.filter(onDay);
  var diaries = all.diaries.filter(onDay).sort(byDateDesc_).map(function (d) {
    d.photos = photos.filter(function (ph) { return ph.diaryId === d.id; });
    return d;
  });
  var diaryIds = {};
  diaries.forEach(function (d) { diaryIds[d.id] = true; });
  return {
    date: date,
    plans: attachNotes_(all.plans.filter(onDay).sort(byDateTimeAsc_)),
    diaries: diaries,
    // 일기에 안 묶인 사진(일기 삭제 등으로 떨어져 나온 것)도 그날 화면에 보여줌
    loosePhotos: photos.filter(function (ph) { return !ph.diaryId || !diaryIds[ph.diaryId]; }),
    annivs: annivList_(),
    startDate: getSettings_()['처음만난날'] || ''
  };
}

/* ───────────── 약속 일정 ───────────── */

function api_getPlans() {
  requireUser_();
  return buildPlans_(loadAll_());
}

function buildPlans_(all) {
  var diaryByPlan = {};
  all.diaries.forEach(function (d) { if (d.planId) diaryByPlan[d.planId] = d.id; });
  // 목록 카드에 띄울 "그 일기(또는 그날)의 첫 사진"
  var firstPhotoByDiary = {};
  var firstLooseByDate = {};
  var firstPhotoByDate = {};
  all.photos.forEach(function (ph) {
    if (ph.diaryId && !firstPhotoByDiary[ph.diaryId]) firstPhotoByDiary[ph.diaryId] = ph.id;
    if (ph.date && !ph.diaryId && !firstLooseByDate[ph.date]) firstLooseByDate[ph.date] = ph.id;
    if (ph.date && !firstPhotoByDate[ph.date]) firstPhotoByDate[ph.date] = ph.id;
  });
  return attachNotes_(all.plans.map(function (p) {
    p.diaryId = diaryByPlan[p.id] || '';
    var canFallbackDate = p.date && (p.who === '우리' || p.status === '완료');
    p.photoId = (p.diaryId && firstPhotoByDiary[p.diaryId]) ||
      (canFallbackDate ? (firstLooseByDate[p.date] || firstPhotoByDate[p.date] || '') : '');
    return p;
  })).sort(byDateTimeAsc_);
}

/**
 * form: {id?, date, time, title, place, memo, status} — id 있으면 수정, 없으면 새로 추가
 * 💡 날짜가 없으면 "하고 싶은 것"(하고싶음), 하고 싶은 것에 날짜를 넣으면 자동으로 "예정" 약속이 됨
 */
/** '누구' 칸이 빈 옛 약속: 제목이 "지니…"면 지니, "보미…/봄이…"면 보미, 아니면 우리(같이 하는 약속) */
function guessWho_(title) {
  title = String(title || '').trim();
  if (/^지니/.test(title)) return '지니';
  if (/^(보미|봄이)/.test(title)) return '보미';
  return '우리';
}

/**
 * 반복·기간으로 약속이 생길 날짜 목록 (2026-10-28). start 'yyyy-MM-dd'.
 * repeat: 'daily' = start부터 endDate까지 매일(기간), 'weekly' = 그 사이 고른 요일만(weekdays 0=일 … 6=토). 그 밖이면 start 하루만
 * 한 번에 최대 REPEAT_MAX_개, 끝나는 날은 시작일에서 REPEAT_SPAN_일 안
 */
var REPEAT_MAX_ = 120, REPEAT_SPAN_ = 400;
function expandDates_(start, repeat, weekdays, endDate) {
  if (repeat !== 'daily' && repeat !== 'weekly') return [start];
  requireDate_(endDate, '끝나는 날');
  if (endDate < start) throw new Error('끝나는 날은 시작 날짜보다 뒤여야 해요.');
  var days = {}, any = false;
  (weekdays || []).forEach(function (w) { w = Number(w); if (w >= 0 && w <= 6) { days[w] = true; any = true; } });
  if (repeat === 'weekly' && !any) throw new Error('반복할 요일을 골라 주세요.');
  var p = start.split('-').map(Number), t0 = Date.UTC(p[0], p[1] - 1, p[2]);
  var limit = new Date(t0 + REPEAT_SPAN_ * 86400000).toISOString().slice(0, 10);
  if (endDate > limit) throw new Error('반복은 최대 약 1년까지만 돼요. 끝나는 날을 앞당겨 주세요.');
  var out = [];
  for (var i = 0; i <= REPEAT_SPAN_; i++) {
    var d = new Date(t0 + i * 86400000), s = d.toISOString().slice(0, 10);
    if (s > endDate) break;
    if (repeat === 'daily' || days[d.getUTCDay()]) out.push(s);
    if (out.length > REPEAT_MAX_) throw new Error('한 번에 ' + REPEAT_MAX_ + '개까지만 만들 수 있어요. 기간을 나눠 주세요.');
  }
  if (!out.length) throw new Error('고른 기간에 해당하는 날이 없어요.');
  return out;
}

/**
 * 같은 약속을 날짜마다 한 줄씩 시트 맨 아래에 덧붙임. 기존 줄은 읽기만 하고 절대 고치거나 지우지 않음(2026-10-28).
 * 건너뜀: 그날 같은 제목이 이미 있으면, opts.skipOthers면 그날 "다른 사람이 쓴" 약속이 하나라도 있으면(보미와 같이 하는 일정)
 * 반환 {ids, added:[날짜], skipped:[날짜]}. 호출한 쪽이 withLock_ 안에서 부를 것
 */
function addPlanRows_(fields, dates, authorName, opts) {
  opts = opts || {};
  var byDate = {};
  sheetToObjects_(CONFIG.SHEETS.PLANS).forEach(function (r) { (byDate[r['날짜']] = byDate[r['날짜']] || []).push(r); });
  var norm = function (x) { return String(x || '').replace(/\s+/g, '').toLowerCase(); };
  var gid = dates.length > 1 ? newId_('GRP') : '';
  var rows = [], added = [], skipped = [], now = nowText_();
  dates.forEach(function (d) {
    var same = byDate[d] || [];
    var dup = same.some(function (r) {
      return norm(r['제목']) === norm(fields['제목']) || (opts.skipOthers && String(r['작성자']) !== String(authorName));
    });
    if (dup) { skipped.push(d); return; }
    var row = {};
    Object.keys(fields).forEach(function (k) { row[k] = fields[k]; });
    row['일정ID'] = newId_('PLAN'); row['날짜'] = d; row['작성자'] = authorName; row['등록일시'] = now; row['묶음ID'] = gid;
    rows.push(row); added.push(d);
  });
  if (!opts.dryRun) appendObjects_(CONFIG.SHEETS.PLANS, rows);   // dryRun: 시트에 안 쓰고 건너뛸 날·넣을 날만 계산
  return { ids: rows.map(function (r) { return r['일정ID']; }), added: added, skipped: skipped };
}

/** 반복 약속을 만든 뒤 상대에게 가는 알림은 "새 약속 N개" 한 번만 (약속마다 보내면 알림 폭탄) */
function notifyAddedPlans_(me, title, added) {
  if (!added.length) return;
  var short = function (d) { return d.slice(5).replace('-', '/'); };
  var range = added.length > 1 ? short(added[0]) + ' ~ ' + short(added[added.length - 1]) + ' · ' : short(added[0]) + ' · ';
  notifyOthers_(me, nameGa_(me.name) + (added.length > 1 ? ' 새 약속 ' + added.length + '개를 잡았어요' : ' 새 약속을 잡았어요'),
    range + title, 'day:' + added[0]);
}

function api_savePlan(form) {
  var me = requireUser_();
  form = form || {};
  var date = form.date ? requireDate_(form.date) : '';
  var title = clean_(form.title, 100);
  if (!title) throw new Error('무엇을 하는지 적어주세요.');
  var time = clean_(form.time, 5);
  if (time && !/^\d{2}:\d{2}$/.test(time)) throw new Error('시간 형식이 올바르지 않아요 (예: 14:00)');
  var endTime = time ? clean_(form.endTime, 5) : '';
  if (endTime && (!/^\d{2}:\d{2}$/.test(endTime) || endTime <= time)) throw new Error('끝나는 시간은 시작 시간보다 뒤여야 해요.');
  var status = form.status || (date ? '예정' : '하고싶음');
  if (CONFIG.PLAN_STATUS.indexOf(status) < 0) throw new Error('상태는 ' + CONFIG.PLAN_STATUS.join('/') + ' 중 하나여야 해요.');
  if (!date && status !== '취소') status = '하고싶음';
  if (date && status === '하고싶음') status = '예정';
  var who = form.who || '우리';
  if (CONFIG.PLAN_WHO.indexOf(who) < 0) throw new Error('누구 일정인지는 ' + CONFIG.PLAN_WHO.join('/') + ' 중 하나여야 해요.');

  var fields = {
    '날짜': date, '시간': time, '끝시간': endTime, '제목': title,
    '장소': clean_(form.place, 200), '메모': clean_(form.memo, 2000), '상태': status, '누구': who
  };

  if (!form.id && date && (form.repeat === 'daily' || form.repeat === 'weekly')) {     // 반복·기간: 날짜마다 한 줄 + 알림은 한 번
    var dates = expandDates_(date, form.repeat, form.weekdays, form.endDate);
    var made = withLock_(function () { return addPlanRows_(fields, dates, me.name); });
    markCalendarDirty_();
    notifyAddedPlans_(me, title, made.added);
    return { id: made.ids[0] || '', count: made.added.length, skipped: made.skipped.length };
  }

  var res = withLock_(function () {
    if (form.id) {
      fields['수정일시'] = nowText_();
      updateById_(CONFIG.SHEETS.PLANS, '일정ID', form.id, fields);
      return { id: form.id };
    }
    var id = newId_('PLAN');
    fields['일정ID'] = id;
    fields['작성자'] = me.name;
    fields['등록일시'] = nowText_();
    appendObject_(CONFIG.SHEETS.PLANS, fields);
    return { id: id, isNew: true };
  });
  markCalendarDirty_();
  if (res.isNew) notifyOthers_(me, nameGa_(me.name) + (date ? ' 새 약속을 잡았어요' : ' 하고 싶은 걸 적었어요'),
    (date ? date.slice(5).replace('-', '/') + ' · ' : '') + title, date ? 'day:' + date : 'list:wish');
  return { id: res.id };
}

/** scope 'group'이면 같은 묶음ID 약속을 다 지움. 다녀옴 기록(완료·연결된 일기)이 있는 날은 남김(누른 그 약속은 항상 지움) */
function api_deletePlan(id, scope) {
  requireUser_();
  if (!id) throw new Error('삭제할 일정이 없어요.');
  var res = withLock_(function () {
    var ids = [id], kept = 0;
    if (scope === 'group') {
      var plans = sheetToObjects_(CONFIG.SHEETS.PLANS);
      var me = plans.filter(function (r) { return r['일정ID'] === id; })[0];
      if (me && me['묶음ID']) {
        var linked = {};
        sheetToObjects_(CONFIG.SHEETS.DIARY).forEach(function (r) { if (r['연결일정ID']) linked[r['연결일정ID']] = true; });
        ids = [];
        plans.forEach(function (r) {
          if (r['묶음ID'] !== me['묶음ID']) return;
          if (r['일정ID'] === id || (r['상태'] !== '완료' && !linked[r['일정ID']])) ids.push(r['일정ID']); else kept++;
        });
      }
    }
    calNoteGone_(ids, scope === 'group');
    deletePlanRows_(ids);
    return { ok: true, deleted: ids.length, kept: kept };
  });
  markCalendarDirty_();
  return res;
}

/** 약속 줄들을 지움(withLock_ 안에서). 폰 달력에서 지운 일정도 이걸로 지움(Calendar.gs) */
function deletePlanRows_(ids) {
  var gone = {};
  ids.forEach(function (x) { gone[x] = true; });
  deleteByIds_(CONFIG.SHEETS.PLANS, '일정ID', ids);
  // 이 일정에 연결돼 있던 일기는 지우지 않고 연결만 끊음 (추억은 남기기)
  sheetToObjects_(CONFIG.SHEETS.DIARY).forEach(function (r) {
    if (gone[r['연결일정ID']]) updateById_(CONFIG.SHEETS.DIARY, '일기ID', r['일기ID'], { '연결일정ID': '' });
  });
  // 한 줄 소감은 약속에 붙은 것이라 같이 지움
  deleteByIds_(CONFIG.SHEETS.NOTES, '소감ID', sheetToObjects_(CONFIG.SHEETS.NOTES)
    .filter(function (r) { return gone[r['일정ID']]; }).map(function (r) { return r['소감ID']; }));
}

/* ───────────── 일기 ───────────── */

/** form: {id?, date, title, content, planId?} — planId가 있으면 그 일정을 '완료'로 바꿈 */
function api_saveDiary(form) {
  var me = requireUser_();
  form = form || {};
  var date = requireDate_(form.date);
  var title = clean_(form.title, 100);
  var content = clean_(form.content, 20000);
  if (!title && !content) throw new Error('제목이나 내용 중 하나는 적어주세요.');
  var planId = clean_(form.planId, 50);

  var res = withLock_(function () {
    if (planId) {
      // 연결할 일정이 실제로 있는지 확인 + 상태를 '완료'로
      updateById_(CONFIG.SHEETS.PLANS, '일정ID', planId, { '상태': '완료', '수정일시': nowText_() });
    }
    var fields = { '날짜': date, '제목': title, '내용': content, '연결일정ID': planId };
    if (form.id) {
      var before = sheetToObjects_(CONFIG.SHEETS.DIARY).filter(function (r) { return r['일기ID'] === form.id; })[0];
      fields['수정일시'] = nowText_();
      updateById_(CONFIG.SHEETS.DIARY, '일기ID', form.id, fields);
      // 연결 약속을 바꾸거나 뺐으면, 예전 약속은 다시 '예정'으로
      if (before && before['연결일정ID'] && before['연결일정ID'] !== planId) revertPlanIfUnlinked_(before['연결일정ID']);
      return { id: form.id };
    }
    var id = newId_('DIARY');
    fields['일기ID'] = id;
    fields['작성자'] = me.name;
    fields['등록일시'] = nowText_();
    appendObject_(CONFIG.SHEETS.DIARY, fields);
    return { id: id, isNew: true };
  });
  /* 약속이 완료·예정으로 바뀌었을 수 있음 → 폰 달력 색(회색) */
  markCalendarDirty_();
  if (res.isNew) {
    try { CacheService.getScriptCache().put('dp_' + res.id, '1', 60); } catch (e) {}
    notifyOthers_(me, nameGa_(me.name) + ' 새 일기를 남겼어요', title || content.slice(0, 40), 'day:' + date);
  }
  return { id: res.id };
}

/**
 * 일기와 연결이 끊긴 약속이 '완료'면 다시 '예정'으로 → 날짜가 지났으면 "다녀왔어? 일기 쓰기"에 다시 뜸.
 * 다른 일기가 아직 그 약속에 붙어 있으면 그대로 둠 (lock 안에서 호출)
 */
function revertPlanIfUnlinked_(planId) {
  var stillLinked = sheetToObjects_(CONFIG.SHEETS.DIARY).some(function (r) { return r['연결일정ID'] === planId; });
  if (stillLinked) return;
  // 한 줄 소감이 남아 있으면 "다녀온" 기록이 있는 것 → 그대로 완료
  if (sheetToObjects_(CONFIG.SHEETS.NOTES).some(function (r) { return r['일정ID'] === planId; })) return;
  var plan = sheetToObjects_(CONFIG.SHEETS.PLANS).filter(function (r) { return r['일정ID'] === planId; })[0];
  if (plan && plan['상태'] === '완료') updateById_(CONFIG.SHEETS.PLANS, '일정ID', planId, { '상태': '예정', '수정일시': nowText_() });
}

function api_deleteDiary(id) {
  requireUser_();
  if (!id) throw new Error('삭제할 일기가 없어요.');
  return withLock_(function () {
    var before = sheetToObjects_(CONFIG.SHEETS.DIARY).filter(function (r) { return r['일기ID'] === id; })[0];
    deleteById_(CONFIG.SHEETS.DIARY, '일기ID', id);
    if (before && before['연결일정ID']) { revertPlanIfUnlinked_(before['연결일정ID']); markCalendarDirty_(); }
    // 사진은 지우지 않고 일기 연결만 끊음 → 그날 화면에 "사진"으로 남아있음 (실수로 일기 지워도 사진은 보존)
    sheetToObjects_(CONFIG.SHEETS.PHOTOS).forEach(function (r) {
      if (r['일기ID'] === id) updateById_(CONFIG.SHEETS.PHOTOS, '사진ID', r['사진ID'], { '일기ID': '' });
    });
    return { ok: true };
  });
}

/* ───────────── 다녀온 기록 · 한 줄 소감 ───────────── */

/**
 * 💡 "다녀왔어요" 한 번에: 약속을 완료로 + 내 한 줄 소감 + (사진·긴 글이 있으면) 그 약속의 일기
 * form: {planId, note, content, withDiary} → {diaryId} (사진은 화면이 이 diaryId로 이어서 올림)
 * 감정 점수·기분 같은 건 일부러 없음 (계획서 9장: 같이 보는 기록이라 부담·다툼 우려)
 */
function api_recordVisit(form) {
  var me = requireUser_();
  form = form || {};
  var planId = clean_(form.planId, 50);
  var note = clean_(form.note, CONFIG.NOTE_MAX);
  var content = clean_(form.content, 20000);
  var res = withLock_(function () {
    var plan = sheetToObjects_(CONFIG.SHEETS.PLANS).filter(function (r) { return r['일정ID'] === planId; })[0];
    if (!plan) throw new Error('약속을 찾을 수 없어요.');
    var visitDate = plan['날짜'] || (form.date ? requireDate_(form.date, '다녀온 날짜') : '');
    if (!visitDate) throw new Error('다녀온 날짜를 골라주세요.');
    var patch = { '상태': '완료', '수정일시': nowText_() };
    if (!plan['날짜']) patch['날짜'] = visitDate;
    updateById_(CONFIG.SHEETS.PLANS, '일정ID', planId, patch);
    if (note) upsertNote_(planId, me.name, note);

    var diaryId = '';
    if (form.withDiary || content) {
      var existing = sheetToObjects_(CONFIG.SHEETS.DIARY).filter(function (r) { return r['연결일정ID'] === planId; })[0];
      if (existing) {
        diaryId = existing['일기ID'];          // 이미 이 약속의 일기가 있으면 거기에 사진을 더함
        if (content) {
          var merged = existing['내용'] ? existing['내용'] + '\n\n' + content : content;
          updateById_(CONFIG.SHEETS.DIARY, '일기ID', diaryId, { '내용': merged.slice(0, 20000), '수정일시': nowText_() });
        }
      } else {
        diaryId = newId_('DIARY');
        appendObject_(CONFIG.SHEETS.DIARY, {
          '일기ID': diaryId, '날짜': visitDate, '제목': plan['제목'], '내용': content,
          '연결일정ID': planId, '작성자': me.name, '등록일시': nowText_()
        });
      }
    }
    return { diaryId: diaryId, planTitle: plan['제목'], planDate: visitDate };
  });
  markCalendarDirty_();
  // 다녀온 기록은 소감·글·사진 중 무엇이든 새로 남긴 것이라 한 번 알림 (사진은 이어서 따로 올라가므로 여기서 묶어서 알림)
  if (note || content || form.withDiary) {
    if (res.diaryId) { try { CacheService.getScriptCache().put('dp_' + res.diaryId, '1', 60); } catch (e) {} }
    notifyOthers_(me, nameGa_(me.name) + ' 다녀온 기록을 남겼어요', res.planTitle + (note ? ' · ' + note : ''), 'day:' + res.planDate);
  }
  return { diaryId: res.diaryId };
}

/** 내 한 줄 소감 쓰기/고치기 (빈 글이면 지우기). 약속 하나에 한 사람당 하나 */
function api_saveNote(planId, text) {
  var me = requireUser_();
  planId = clean_(planId, 50);
  text = clean_(text, CONFIG.NOTE_MAX);
  var res = withLock_(function () {
    var plan = sheetToObjects_(CONFIG.SHEETS.PLANS).filter(function (r) { return r['일정ID'] === planId; })[0];
    if (!plan) throw new Error('약속을 찾을 수 없어요.');
    if (text) return { ok: true, isNew: upsertNote_(planId, me.name, text), planTitle: plan['제목'], planDate: plan['날짜'] };
    var mine = sheetToObjects_(CONFIG.SHEETS.NOTES).filter(function (r) { return r['일정ID'] === planId && r['작성자'] === me.name; })[0];
    if (mine) deleteById_(CONFIG.SHEETS.NOTES, '소감ID', mine['소감ID']);
    return { ok: true };
  });
  if (res.isNew) notifyOthers_(me, nameGa_(me.name) + ' 한 줄 소감을 남겼어요', res.planTitle + ' · ' + text, res.planDate ? 'day:' + res.planDate : '');
  return { ok: true };
}

function upsertNote_(planId, author, text) {
  var mine = sheetToObjects_(CONFIG.SHEETS.NOTES).filter(function (r) { return r['일정ID'] === planId && r['작성자'] === author; })[0];
  if (mine) { updateById_(CONFIG.SHEETS.NOTES, '소감ID', mine['소감ID'], { '내용': text, '수정일시': nowText_() }); return false; }
  appendObject_(CONFIG.SHEETS.NOTES, { '소감ID': newId_('NOTE'), '일정ID': planId, '작성자': author, '내용': text, '등록일시': nowText_() });
  return true;                                             // 새로 쓴 소감 → 알림 보냄
}

/* ───────────── 기념일 · 생일 ───────────── */

/** form: {id?, name, date, yearly} — 생일처럼 매년 반복하는 날 직접 등록 */
function api_saveAnniv(form) {
  var me = requireUser_();
  form = form || {};
  var name = clean_(form.name, 30);
  if (!name) throw new Error('이름을 적어주세요 (예: 봄이 생일).');
  var date = requireDate_(form.date);
  var fields = { '이름': name, '날짜': date, '매년반복': form.yearly === false ? 'N' : 'Y', '축하': form.celebrate ? 'Y' : 'N' };
  return withLock_(function () {
    if (form.id) { updateById_(CONFIG.SHEETS.ANNIV, '기념일ID', form.id, fields); return { id: form.id }; }
    var id = newId_('ANNIV');
    fields['기념일ID'] = id; fields['작성자'] = me.name; fields['등록일시'] = nowText_();
    appendObject_(CONFIG.SHEETS.ANNIV, fields);
    return { id: id };
  });
}

function api_deleteAnniv(id) {
  requireUser_();
  return withLock_(function () { deleteById_(CONFIG.SHEETS.ANNIV, '기념일ID', id); return { ok: true }; });
}

/* ───────────── 사진 ───────────── */

/** "data:image/jpeg;base64,...." 글자를 파일 덩어리(Blob)로 */
function dataUrlToBlob_(dataUrl, name) {
  var m = /^data:(image\/[a-zA-Z+.-]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('사진 데이터 형식이 올바르지 않아요.');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > CONFIG.MAX_PHOTO_BYTES) throw new Error('사진이 너무 커요 (5MB 이하만).');
  return Utilities.newBlob(bytes, m[1], name);
}

/**
 * form: {date, diaryId?, caption?, full, thumb}
 *  full/thumb = 화면(브라우저)에서 미리 줄여 만든 사진 2장 (원본용 ~1600px, 썸네일용 ~400px)
 */
function api_uploadPhoto(form) {
  var me = requireUser_();
  form = form || {};
  var date = requireDate_(form.date);
  var diaryId = clean_(form.diaryId, 50);
  if (diaryId) {
    var exists = sheetToObjects_(CONFIG.SHEETS.DIARY).some(function (r) { return r['일기ID'] === diaryId; });
    if (!exists) throw new Error('연결할 일기를 찾을 수 없어요.');
  }

  var id = newId_('PHOTO');
  var files = createPhotoFiles_(form, id, date);
  var photo = {
    '사진ID': id, '날짜': date, '일기ID': diaryId, '원본파일ID': files.fullId,
    '썸네일파일ID': files.thumbId, '설명': clean_(form.caption, 200),
    '올린사람': me.name, '등록일시': nowText_()
  };
  withLock_(function () { appendObject_(CONFIG.SHEETS.PHOTOS, photo); });
  try {
    var sc = CacheService.getScriptCache();
    var skip = (diaryId && sc.get('dp_' + diaryId)) || sc.get('pp_' + date);
    if (!skip) {
      sc.put('pp_' + date, '1', 60);
      var pBody = date.slice(5).replace('-', '/') + (photo['설명'] ? ' · ' + photo['설명'] : '');
      notifyOthers_(me, nameGa_(me.name) + ' 새 사진을 올렸어요', pBody, 'day:' + date);
    }
  } catch (e) {}
  return toPhoto_(photo);
}

/**
 * 💡 홈 맨 위 사진을 눌러서 바로 대표 사진 올리기 (사진 올리기 → 하루 기록 → 크게 보기 → 대표 사진으로, 4단계를 1단계로)
 * 대표 사진 전용 사진은 날짜를 비워서 캘린더/하루 기록에는 안 섞이게 함.
 * 예전 대표 사진도 "대표 전용"이었으면 바꿀 때 정리(휴지통) — 기록에 쓰인 사진이면 그대로 둠
 */
function api_uploadCover(form) {
  var me = requireUser_();
  form = form || {};
  var id = newId_('PHOTO');
  var files = createPhotoFiles_(form, id, 'cover');
  var photo = {
    '사진ID': id, '날짜': '', '일기ID': '', '원본파일ID': files.fullId, '썸네일파일ID': files.thumbId,
    '설명': '대표 사진', '올린사람': me.name, '등록일시': nowText_()
  };
  withLock_(function () {
    appendObject_(CONFIG.SHEETS.PHOTOS, photo);
    replaceCover_(id);
  });
  notifyOthers_(me, nameGa_(me.name) + ' 대표 사진을 바꿨어요', '홈 화면 대표 사진', '');
  return toPhoto_(photo);
}

/**
 * 대표 사진 설정을 바꾸고(빈 값이면 내리기), 예전 대표 사진이 "대표 전용"(날짜 없음)이었으면 정리.
 * 대표 전용 사진은 화면 어디에도 안 보여서, 여기서 안 지우면 영영 못 지우고 쌓임 (lock 안에서 호출)
 */
// selfTest 실행 중 보호할 진짜 대표 사진 ID (점검이 대표 사진을 바꿔보다가 진짜 사진을 휴지통에 보내는 사고 방지 — 2026-10-16 실제 발생)
var PROTECT_COVER_ = '';
function replaceCover_(newId) {
  var prevId = getSettings_()['커버사진ID'];
  setSetting_('커버사진ID', newId || '');
  if (!prevId || prevId === newId || prevId === PROTECT_COVER_) return;
  var prev = sheetToObjects_(CONFIG.SHEETS.PHOTOS).filter(function (r) { return r['사진ID'] === prevId; })[0];
  if (prev && !prev['날짜']) {
    trashPhotoFiles_(prev);
    deleteById_(CONFIG.SHEETS.PHOTOS, '사진ID', prevId);
  }
}

/** 사진 2장(원본용·썸네일)을 드라이브에 저장하고, 썸네일은 서버 보관함(캐시)에도 넣어둠 */
function createPhotoFiles_(form, id, label) {
  var folder = getPhotoFolder_();
  var fullFile = folder.createFile(dataUrlToBlob_(form.full, label + '_' + id + '.jpg'));
  var thumbFile = folder.createFile(dataUrlToBlob_(form.thumb, label + '_' + id + '_thumb.jpg'));
  cacheThumb_(id, form.thumb);
  return { fullId: fullFile.getId(), thumbId: thumbFile.getId() };
}

/** 썸네일은 6시간 동안 서버 보관함에 — 드라이브에서 매번 꺼내는 것보다 훨씬 빠름 (한 칸 100KB 제한이라 그 이하만) */
var THUMB_CACHE_SEC = 21600;
function cacheThumb_(id, dataUrl) {
  if (!dataUrl || dataUrl.length > 95000) return;
  try { CacheService.getScriptCache().put('th_' + id, dataUrl, THUMB_CACHE_SEC); } catch (err) { /* 보관 실패해도 기능엔 지장 없음 */ }
}

/** 드라이브 파일은 "휴지통"으로 (30일 안엔 드라이브에서 복구 가능) + 서버 보관함에서도 지움 */
function trashPhotoFiles_(row) {
  [row['원본파일ID'], row['썸네일파일ID']].forEach(function (fid) {
    if (!fid) return;
    try { DriveApp.getFileById(fid).setTrashed(true); } catch (err) { /* 이미 없는 파일이면 무시 */ }
  });
  try { CacheService.getScriptCache().remove('th_' + row['사진ID']); } catch (err) { /* 무시 */ }
}

function api_deletePhoto(id) {
  requireUser_();
  var row = sheetToObjects_(CONFIG.SHEETS.PHOTOS).filter(function (r) { return r['사진ID'] === id; })[0];
  if (!row) throw new Error('사진을 찾을 수 없어요.');
  /* 시트 줄을 먼저 지우고 파일은 그 뒤에 — 잠금 대기에 실패하면 줄은 남고 사진만 깨지던 순서였음(11-25 감사) */
  withLock_(function () {
    deleteById_(CONFIG.SHEETS.PHOTOS, '사진ID', id);
    if (getSettings_()['커버사진ID'] === id) setSetting_('커버사진ID', '');
  });
  trashPhotoFiles_(row);
  return { ok: true };
}

/**
 * 사진 이미지를 "글자(data URL)"로 바꿔서 화면에 넘겨줌.
 * 사진은 드라이브에 비공개로 있어서 화면이 직접 못 가져가니, 앱이 대신 꺼내주는 방식 (계획서 7-2 결정)
 * 시트에 등록된 사진만 꺼내줌 → 이 함수로 드라이브의 다른 파일을 읽을 수 없음
 */
function photoDataUrls_(photoIds, column) {
  var out = {};
  var isThumb = column === '썸네일파일ID';
  var need = photoIds;
  // 썸네일은 서버 보관함(캐시)에 있으면 드라이브를 안 거치고 바로
  if (isThumb && photoIds.length) {
    var hits = {};
    try { hits = CacheService.getScriptCache().getAll(photoIds.map(function (id) { return 'th_' + id; })); } catch (err) { hits = {}; }
    need = photoIds.filter(function (id) {
      if (hits['th_' + id]) { out[id] = hits['th_' + id]; return false; }
      return true;
    });
  }
  if (!need.length) return out;

  var wanted = {};
  need.forEach(function (id) { wanted[id] = true; });
  var toCache = {};
  sheetToObjects_(CONFIG.SHEETS.PHOTOS).forEach(function (r) {
    if (!wanted[r['사진ID']] || !r[column]) return;
    try {
      var blob = DriveApp.getFileById(r[column]).getBlob();
      var url = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
      out[r['사진ID']] = url;
      if (isThumb && url.length <= 95000) toCache['th_' + r['사진ID']] = url;
    } catch (err) { /* 파일이 지워졌으면 건너뜀 → 화면에선 빈 칸 처리 */ }
  });
  if (Object.keys(toCache).length) {
    try { CacheService.getScriptCache().putAll(toCache, THUMB_CACHE_SEC); } catch (err) { /* 무시 */ }
  }
  return out;
}

/** 캘린더/목록용 작은 사진 여러 장 (한 번에 최대 40장) */
function api_getThumbs(photoIds) {
  requireUser_();
  return photoDataUrls_((photoIds || []).slice(0, 40), '썸네일파일ID');
}

/** 크게 보기용 사진 한 장 */
function api_getPhoto(photoId) {
  requireUser_();
  return photoDataUrls_([photoId], '원본파일ID')[photoId] || '';
}

/* ───────────── 설정 ───────────── */

/**
 * 내 표시 이름 바꾸기 (예: '나' → '진'). 각자 자기 이름만 바꿀 수 있음.
 * 지금까지 예전 이름으로 저장된 작성자/올린사람 칸도 같이 바꿔서 기록이 이어지게 함
 */
function api_setMyName(name) {
  var me = requireUser_();
  name = clean_(name, 20);
  if (!name) throw new Error('이름을 적어주세요.');
  var users = getUsers_();
  if (users.some(function (u) { return u.name === name && String(u.email).toLowerCase() !== me.email.toLowerCase(); })) {
    throw new Error('다른 사람이 이미 쓰는 이름이에요.');
  }
  if (name === me.name) return { name: name };
  return withLock_(function () {
    [[CONFIG.SHEETS.PLANS, '작성자'], [CONFIG.SHEETS.DIARY, '작성자'], [CONFIG.SHEETS.PHOTOS, '올린사람'],
     [CONFIG.SHEETS.NOTES, '작성자'], [CONFIG.SHEETS.ANNIV, '작성자'], [CONFIG.SHEETS.CLOSET, '작성자'], [CONFIG.SHEETS.OUTFITS, '선택자']].forEach(function (pair) {
      renameInColumn_(pair[0], pair[1], me.name, name);
    });
    /* 이름 목록은 시트를 다 바꾼 뒤에: 중간에 실패하면 옛 이름 그대로라 다시 누르면 남은 시트까지 마저 바꿈 */
    users.forEach(function (u) { if (String(u.email).toLowerCase() === me.email.toLowerCase()) u.name = name; });
    PropertiesService.getScriptProperties().setProperty(CONFIG.PROPS.USERS, JSON.stringify(users));
    return { name: name };
  });
}

function renameInColumn_(sheetName, header, from, to) {
  var sheet = getSheet_(sheetName);
  var col = headerMap_(sheet).map[header];
  var last = sheet.getLastRow();
  if (!col || last < 2) return;
  var range = sheet.getRange(2, col, last - 1, 1);
  var vals = range.getValues();
  var changed = false;
  vals.forEach(function (row) { if (String(row[0]) === from) { row[0] = to; changed = true; } });
  if (changed) { range.setValues(vals); dropTableCache_(sheetName); }
}

/** form: {startDate?, coverPhotoId?} — 넘어온 항목만 저장 */
function api_saveSettings(form) {
  requireUser_();
  form = form || {};
  return withLock_(function () {
    if (form.startDate !== undefined) {
      if (form.startDate) requireDate_(form.startDate, '처음 만난 날');
      setSetting_('처음만난날', form.startDate || '');
    }
    if (form.coverPhotoId !== undefined) {
      if (form.coverPhotoId) {
        var ok = sheetToObjects_(CONFIG.SHEETS.PHOTOS).some(function (r) { return r['사진ID'] === form.coverPhotoId; });
        if (!ok) throw new Error('대표 사진으로 고른 사진을 찾을 수 없어요.');
      }
      replaceCover_(form.coverPhotoId || '');
    }
    return { ok: true };
  });
}

/* ───────────── 지니 옷입히기 ───────────── */
var CLOSET_MATERIALS_ = ['얇은 소재', '면', '데님', '니트', '울'];
var CLOSET_DETAILS_ = {
  '상의': ['반팔', '긴팔', '후드티', '남방'],
  '하의': ['긴바지', '반바지'],
  '아우터': ['바람막이', '자켓', '니트', '코트'],
  '신발': ['운동화', '구두', '샌들', '부츠', '슬리퍼']
};
function isAllowedClothingDetail_(type, detail) {
  return !detail || (CLOSET_DETAILS_[type] && CLOSET_DETAILS_[type].indexOf(detail) >= 0);
}
function toClothing_(r) {
  return { id: r['옷ID'], name: r['이름'], type: r['종류'], color: r['색상'], detail: r['세부'], material: r['재질'], author: r['작성자'], createdAt: r['등록일시'] };
}

function toOutfit_(r) {
  return {
    id: r['착장ID'], date: r['날짜'], topId: r['상의ID'], bottomId: r['하의ID'],
    outerId: r['아우터ID'], shoesId: r['신발ID'], note: r['메모'], author: r['선택자'], createdAt: r['등록일시']
  };
}

function api_getCloset() {
  requireUser_();
  return {
    clothes: sheetToObjects_(CONFIG.SHEETS.CLOSET).map(toClothing_),
    outfits: sheetToObjects_(CONFIG.SHEETS.OUTFITS).map(toOutfit_).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; })
  };
}

function api_saveClothing(form) {
  var me = requireUser_();
  form = form || {};
  var name = clean_(form.name, 40);
  var type = clean_(form.type, 10);
  var color = clean_(form.color, 20);
  var detail = clean_(form.detail, 20);
  var material = clean_(form.material, 20);
  var types = ['상의', '하의', '아우터', '신발'];
  if (!name) throw new Error('옷 이름을 적어주세요.');
  if (types.indexOf(type) < 0) throw new Error('옷 종류를 골라주세요.');
  if (!color) throw new Error('색상을 골라주세요.');
  if (!isAllowedClothingDetail_(type, detail)) throw new Error('옷 세부 종류가 맞지 않아요. 다시 골라주세요.');
  if (type === '아우터' && CLOSET_MATERIALS_.indexOf(material) < 0) throw new Error('아우터 재질을 골라주세요.');
  if (type !== '아우터') material = '';
  return withLock_(function () {
    var fields = { '이름': name, '종류': type, '색상': color, '세부': detail, '재질': material };
    if (form.id) {
      updateById_(CONFIG.SHEETS.CLOSET, '옷ID', form.id, fields);
      return { id: form.id };
    }
    var id = newId_('CLOTH');
    appendObject_(CONFIG.SHEETS.CLOSET, {
      '옷ID': id, '이름': name, '종류': type, '색상': color, '세부': detail, '재질': material,
      '작성자': me.name, '등록일시': nowText_()
    });
    return { id: id };
  });
}

function api_deleteClothing(id) {
  requireUser_();
  if (!id) throw new Error('지울 옷이 없어요.');
  return withLock_(function () {
    var fields = ['상의ID', '하의ID', '아우터ID', '신발ID'];
    var used = sheetToObjects_(CONFIG.SHEETS.OUTFITS).some(function (r) {
      return fields.some(function (h) { return r[h] === id; });
    });
    if (used) throw new Error('저장된 착장에 사용 중인 옷이에요. 착장을 바꾼 뒤 지워주세요.');
    deleteById_(CONFIG.SHEETS.CLOSET, '옷ID', id);
    return { ok: true };
  });
}

function api_saveOutfit(form) {
  var me = requireUser_();
  form = form || {};
  var date = requireDate_(form.date, '입을 날짜');
  var selected = {
    '상의ID': clean_(form.topId, 40),
    '하의ID': clean_(form.bottomId, 40),
    '아우터ID': clean_(form.outerId, 40),
    '신발ID': clean_(form.shoesId, 40)
  };
  var note = clean_(form.note, 200);
  var typeByField = { '상의ID': '상의', '하의ID': '하의', '아우터ID': '아우터', '신발ID': '신발' };
  if (!Object.keys(selected).some(function (h) { return selected[h]; })) throw new Error('옷을 하나 이상 골라주세요.');
  return withLock_(function () {
    var clothes = {};
    sheetToObjects_(CONFIG.SHEETS.CLOSET).forEach(function (r) { clothes[r['옷ID']] = r; });
    Object.keys(selected).forEach(function (h) {
      var id = selected[h];
      if (!id) return;
      if (!clothes[id]) throw new Error('고른 옷을 찾을 수 없어요. 옷장 화면을 새로고침해 주세요.');
      if (clothes[id]['종류'] !== typeByField[h]) throw new Error('옷 종류가 맞지 않아요. 다시 골라주세요.');
    });
    var rows = sheetToObjects_(CONFIG.SHEETS.OUTFITS);
    var old = rows.filter(function (r) { return r['날짜'] === date; })[0];
    var fields = {
      '날짜': date, '상의ID': selected['상의ID'], '하의ID': selected['하의ID'],
      '아우터ID': selected['아우터ID'], '신발ID': selected['신발ID'], '메모': note,
      '선택자': me.name, '등록일시': nowText_()
    };
    if (old) { updateById_(CONFIG.SHEETS.OUTFITS, '착장ID', old['착장ID'], fields); return { id: old['착장ID'] }; }
    var id = newId_('OUTFIT');
    fields['착장ID'] = id;
    appendObject_(CONFIG.SHEETS.OUTFITS, fields);
    return { id: id };
  });
}