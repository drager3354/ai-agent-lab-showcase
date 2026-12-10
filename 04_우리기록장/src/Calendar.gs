/**
 * 폰 구글 달력 연동 (2026-11-30). 사용자: "12월 14일 과외를 폰 달력이랑 앱에 두 번 적기 불편".
 * 봄이와만 공유하는 구글 달력 "우리 기록장"을 하나 만들어 앱 약속과 양쪽으로 맞춤(비공개, 폰에서 끄면 그 폰에서만 안 보임).
 * ① 준비: 주인이 앱을 열면 ensureSharedCalendar_가 달력 만들기 + 봄이에게 쓰기 권한 공유(메일 안 감) + 1분 예약(syncCalendar).
 *    누구든 앱을 열면 subscribeSharedCalendar_가 그 사람 달력 목록에 "우리 기록장"을 한 번 넣음
 * ② 앱 → 폰: 약속을 저장·삭제하면 표시(CAL_DIRTY)만 켬(저장이 느려지지 않게) → 1분 안에 syncCalendar가 달력을 고침.
 *    한 시간마다 한 번은 표시 없이도 전체를 견줘 맞춤(시트를 직접 고친 경우·실패한 것 다시)
 * ③ 폰 → 앱: syncCalendar가 1분마다 바뀐 일정만(syncToken) 받아 약속에 반영. 폰에서 새로 넣은 일정은 새 약속으로,
 *    폰에서 지운 일정은 약속도 지움 — 단 다녀온 기록(완료·일기·소감)이 있으면 약속은 남기고 연결만 끊음(달력ID '-', 다시 안 올림)
 * ③-1 기간(12-01 사용자: "2~3일 약속이 달력에 따로따로 들어감"): 시간 없는 기간 약속(같은 묶음ID·날짜 이어짐·내용 같음)은
 *    일정 하나(여러 날 막대)로 올리고, 그 약속 줄들이 모두 같은 달력ID를 가짐. 폰에서 막대를 늘리고 줄이면 약속 줄을 더하고 지움.
 *    폰에서 바꾼 게 반영되면 알림 한 번 — 누가 고쳤는지 구글이 안 알려 줘서 둘 다에게(12-01 사용자 결정)
 * ③-2 빠지던 정보 맞추기(12-01 사용자: "오가며 씹히는 정보 싱크 맞추자" → 추천 셋 "알아서"):
 *    ㉮ 하루를 넘는 시간 일정(금 19시~일 12시): 묶음ID 'SPAN_' 약속 줄 — 첫날 시작시간, 가운데 종일, 마지막 날 00:00~끝시간
 *       (자정 정각에 끝나면 마지막 날 종일). 달력엔 일정 하나
 *    ㉯ 폰 반복 일정: 오늘~90일 뒤 회차마다 약속 한 줄(묶음ID 'CAL_'+원본ID, 달력ID = 회차ID). 회차끼리는 안 합침.
 *       회차는 숨은 표시가 없어서 앱에서 지운 회차는 CAL_GONE에 적어 두고 밀기가 지움(묶음째 지우면 반복 전체).
 *       시간이 지나 창에 새로 들어온 회차는 밀기(한 시간마다)가 조용히 가져옴
 *    ㉰ 다녀온(완료) 약속은 폰에서 회색(colorId 8). 받기는 색을 안 봄
 *    ㉱ 폰 제목은 "농구[지니]"(calSummary_, 좁은 달력 칸에 "지니…"만 보이던 것). 폰에서 "지니 농구"로 적어도 앱엔 제목 "농구"·누구 지니
 *    그대로 둔 것: 알림 시간·색·초대·첨부(폰에만 있고 앱이 안 건드림), 사진·일기(달력에 안 감)
 * ④ 연결: 시트 '일정'의 달력ID 칸 + 일정 쪽 숨은 표시(extendedProperties.private.planId = 첫날 약속)
 * ⑤ 확인: 앱 주소 끝에 ?debug=cal → 마지막 맞추기 결과(CAL_LAST)
 * 달력 API는 잠금 밖에서 부르고 시트 쓰기만 withLock_ 안에서(두 사람 저장을 오래 막지 않게).
 * 우리가 고친 일정이 다음 받기에 "바뀜"으로 돌아오는 것(메아리)은 CAL_ECHO(일정ID → updated)로 알아보고 건너뜀 —
 * 안 그러면 그사이 앱에서 고친 내용을 옛 값으로 되돌림
 */
var CAL_ = {
  NAME: '우리 기록장', ID: 'CAL_ID', TOKEN: 'CAL_SYNC_TOKEN', DIRTY: 'CAL_DIRTY', PUSHED: 'CAL_PUSHED',
  SHARED: 'CAL_SHARED', LAST: 'CAL_LAST', ECHO: 'CAL_ECHO', SUB: 'CAL_SUB', GONE: 'CAL_GONE', MAX_OPS: 40, ECHO_MAX: 100,
  DAYS: 90, DONE_COLOR: '8', WHO: { '지니': '지니', '보미': '보미', '봄이': '보미', '우리': '우리' }
};

/** 약속을 저장·삭제한 뒤 부름. 달력은 1분 예약이 맞춤(저장은 기다리지 않음) */
function markCalendarDirty_() {
  try { setProp_(CAL_.DIRTY, '1'); } catch (err) { /* 못 켜도 한 시간 안에 전체 맞추기가 잡음 */ }
}

/** Backup.gs ensureBackupTrigger_가 "주인이 열었다"를 확인한 뒤 부름: 달력 만들기·공유·1분 예약. 실패해도 화면엔 영향 없음 */
function ensureSharedCalendar_(ownerEmail) {
  try {
    var id = getProp_(CAL_.ID);
    if (!id) {
      id = withLock_(function () {
        var made = getProp_(CAL_.ID);
        if (made) return made;
        var cal = Calendar.Calendars.insert({ summary: CAL_.NAME, timeZone: CONFIG.TIMEZONE });
        setProp_(CAL_.ID, cal.id);
        setProp_(CAL_.SHARED, '[]');
        setProp_(CAL_.DIRTY, '1');
        return cal.id;
      });
    }
    var shared = JSON.parse(getProp_(CAL_.SHARED) || '[]');
    getUsers_().forEach(function (u) {
      var e = String(u.email || '').toLowerCase();
      if (!e || e === ownerEmail || shared.indexOf(e) > -1) return;
      Calendar.Acl.insert({ role: 'writer', scope: { type: 'user', value: e } }, id, { sendNotifications: false });
      shared.push(e);
      setProp_(CAL_.SHARED, JSON.stringify(shared));
    });
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'syncCalendar'; });
    if (!has) ScriptApp.newTrigger('syncCalendar').timeBased().everyMinutes(1).create();
  } catch (err) { console.log('달력 준비 실패(다음에 열 때 다시): ' + err.message); }
}

/** doGet에서 부름: 여는 사람의 달력 목록에 "우리 기록장"을 한 번 넣음. 그 사람이 목록에서 빼면 다시 안 넣음(CAL_SUB 기억) */
function subscribeSharedCalendar_() {
  try {
    var id = getProp_(CAL_.ID), up = PropertiesService.getUserProperties();
    if (!id || up.getProperty(CAL_.SUB) === id) return;
    try { Calendar.CalendarList.get(id); } catch (e) { Calendar.CalendarList.insert({ id: id }); }
    up.setProperty(CAL_.SUB, id);
  } catch (err) { console.log('달력 구독 실패(주인이 아직 공유 전이면 다음에 열 때 다시): ' + err.message); }
}

/** ?debug=cal 화면용 상태 글자 */
function calendarStatus_(month) {
  var last = null, pushed = Number(getProp_(CAL_.PUSHED) || 0);
  try { last = JSON.parse(getProp_(CAL_.LAST) || 'null'); } catch (e) { last = getProp_(CAL_.LAST); }
  /* &m=2026-08 → 그 달 약속이 앱(FS)·시트·폰 달력 중 어디서 빠졌나 (12-08 "8~9월 약속이 폰에 안 보임") — 읽기만 함 */
  /* &m=lost → 앱(FS)에 없는 약속 흔적: 최근 3일 폰 달력에서 지워진 일정 + 시트·최신 백업 시트에만 있는 약속 (12-08, 읽기만) */
  if (month === 'lost') {
    var lost = {}, fsIds = {};
    var row = function (r) { return [r['날짜'], r['시간'], r['끝날'] || '', r['제목'], r['상태'], r['일정ID'], r['등록일시']].join(' | '); };
    try { fsList_('plans').forEach(function (p) { fsIds[p.id] = true; }); } catch (e) { lost.err = 'FS 읽기 실패: ' + e.message; return JSON.stringify(lost, null, 1); }
    try {
      lost.phoneDeleted = calList_(getProp_(CAL_.ID), { showDeleted: true, singleEvents: true, updatedMin: new Date(Date.now() - 3 * 864e5).toISOString() }).items
        .filter(function (ev) { return ev.status === 'cancelled'; })
        .map(function (ev) { return ((ev.start && (ev.start.date || ev.start.dateTime)) || '?') + ' | ' + (ev.summary || '(제목 안 남음)') + ' | ' + ev.updated + ' | ' + ev.id; });
    } catch (e) { lost.phoneDeleted = '읽기 실패: ' + e.message; }
    try { lost.sheetOnly = sheetToObjects_(CONFIG.SHEETS.PLANS).filter(function (r) { return !fsIds[r['일정ID']]; }).map(row); } catch (e) { lost.sheetOnly = '읽기 실패: ' + e.message; }
    try {
      var db = DriveApp.getFileById(getProp_(CONFIG.PROPS.SPREADSHEET_ID)), par = db.getParents().next().getFoldersByName('백업').next();
      var files = [], it = par.getFiles();
      while (it.hasNext()) { var f = it.next(); if (f.getMimeType() === MimeType.GOOGLE_SHEETS) files.push(f); }
      files.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
      var sh = SpreadsheetApp.openById(files[0].getId()).getSheetByName(CONFIG.SHEETS.PLANS), v = sh.getDataRange().getDisplayValues(), h = v.shift();
      lost.backup = files[0].getName();
      lost.backupOnly = v.map(function (a) { var o = {}; h.forEach(function (k, i) { o[k] = a[i]; }); return o; })
        .filter(function (r) { return r['일정ID'] && !fsIds[r['일정ID']]; }).map(row);
    } catch (e) { lost.backupOnly = '읽기 실패: ' + e.message; }
    return JSON.stringify(lost, null, 1);
  }
  if (/^\d{4}-\d\d$/.test(month)) {
    var line = function (p) { return [p.date || p['날짜'], p.title || p['제목'], p.status || p['상태'], 'cal:' + (p.calendarId || p['달력ID'] || '없음')].join(' | '); };
    var inM = function (d) { return String(d || '').slice(0, 7) === month; };
    var out = { month: month };
    try { out.app = fsList_('plans').filter(function (p) { return inM(p.date); }).map(line); } catch (e) { out.app = '읽기 실패: ' + e.message; }
    try { out.sheet = sheetToObjects_(CONFIG.SHEETS.PLANS).filter(function (r) { return inM(r['날짜']); }).map(line); } catch (e) { out.sheet = '읽기 실패: ' + e.message; }
    try {
      var end = calAddDays_(month + '-28', 5).slice(0, 7) + '-01';
      out.phone = calList_(getProp_(CAL_.ID), { singleEvents: true, timeMin: month + '-01T00:00:00+09:00', timeMax: end + 'T00:00:00+09:00' }).items
        .map(function (ev) { return ((ev.start && (ev.start.date || ev.start.dateTime)) || '') + ' | ' + ev.summary; });
    } catch (e) { out.phone = '읽기 실패: ' + e.message; }
    try { out.sync = fsGet_('meta', 'sync'); } catch (e) { out.sync = '읽기 실패: ' + e.message; }
    return JSON.stringify(out, null, 1);
  }
  return JSON.stringify({
    calendar: !!getProp_(CAL_.ID), dirty: !!getProp_(CAL_.DIRTY),
    pushedAt: pushed ? Utilities.formatDate(new Date(pushed), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : '',
    myTrigger: ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'syncCalendar'; }),
    mySubscribed: PropertiesService.getUserProperties().getProperty(CAL_.SUB) === getProp_(CAL_.ID), last: last
  }, null, 1);
}

/** 1분마다(주인 계정 트리거): 폰 → 앱 받기, 표시가 켜졌거나 한 시간 지났으면 앱 → 폰 맞추기. 오류는 CAL_LAST에 남기고 던지지 않음(트리거 실패 메일 방지) */
function syncCalendar() {
  var calId = getProp_(CAL_.ID);
  if (!calId) return;
  var lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return;
  var res = {}, echo = {}, echoText = getProp_(CAL_.ECHO) || '{}';
  try { echo = JSON.parse(echoText); } catch (e) { echo = {}; }
  try {
    if (typeof fsSyncCalendarPre_ === 'function') fsSyncCalendarPre_();
    res.pull = pullCalendar_(calId, echo);
    if (getProp_(CAL_.DIRTY) || Date.now() - Number(getProp_(CAL_.PUSHED) || 0) > 3600e3) {
      setProp_(CAL_.DIRTY, '');
      try { res.push = pushCalendar_(calId, echo); } catch (err) { setProp_(CAL_.DIRTY, '1'); throw err; }
      if (res.push.more) setProp_(CAL_.DIRTY, '1');
      setProp_(CAL_.PUSHED, String(Date.now()));
    }
    if (typeof fsSyncCalendarPost_ === 'function') fsSyncCalendarPost_(res);
  } catch (err) {
    res.err = String(err && err.message || err).slice(0, 300);
    console.log('달력 맞추기 실패: ' + res.err);
  } finally {
    try {
      var keys = Object.keys(echo);
      keys.slice(0, Math.max(0, keys.length - CAL_.ECHO_MAX)).forEach(function (k) { delete echo[k]; });
      if (JSON.stringify(echo) !== echoText) setProp_(CAL_.ECHO, JSON.stringify(echo));
    } catch (e) { /* 메아리 기억을 못 남겨도 다음 받기가 같은 값이라 대부분 그대로 */ }
    lock.releaseLock();
  }
  if (res.err || (res.pull && res.pull.n) || res.push) { res.at = nowText_(); setProp_(CAL_.LAST, JSON.stringify(res)); }
}

/** 달력 일정 목록을 쪽마다 모아 {items, nextSyncToken}. masterId가 있으면 그 반복 일정의 회차들 */
function calList_(calId, params, masterId) {
  var items = [], pageToken = null, res;
  do {
    var p = { maxResults: 2500 };
    Object.keys(params).forEach(function (k) { p[k] = params[k]; });
    if (pageToken) p.pageToken = pageToken;
    res = masterId ? Calendar.Events.instances(calId, masterId, p) : Calendar.Events.list(calId, p);
    items = items.concat(res.items || []);
    pageToken = res.nextPageToken;
  } while (pageToken);
  return { items: items, nextSyncToken: res.nextSyncToken };
}

/** 폰 → 앱: 지난번 뒤로 바뀐 일정만 받아 약속에 반영. 새로 가져온 게 있으면 표시를 켜서 같은 실행의 밀기가 숨은 표시(planId)를 붙임 */
function pullCalendar_(calId, echo) {
  var token = getProp_(CAL_.TOKEN), got;
  try { got = calList_(calId, token ? { syncToken: token, showDeleted: true } : { showDeleted: true }); }
  catch (err) {
    /* 오래돼 만료된 표(410)면 처음부터 다시 받기 */
    if (!token || !/410|sync token|full sync/i.test(String(err.message))) throw err;
    got = calList_(calId, { showDeleted: true });
  }
  var win = calWindow_(), gone = calGone_(), items = [], series = {};
  got.items.forEach(function (ev) {
    if (ev.updated && echo[ev.id] === ev.updated) return;
    /* 앱에서 지워 폰에서 지울 차례인 회차를 그사이 폰에서 고침 → 다시 가져오지 않음(밀기가 곧 지움) */
    if (ev.status !== 'cancelled' && (gone.indexOf(ev.id) > -1 || gone.indexOf(ev.recurringEventId) > -1)) return;
    if (!ev.recurrence || ev.status === 'cancelled') items.push(ev);
    /* 반복 원본이 새로 생기거나 바뀜 → 창 안 회차들로 */
    else calExpand_(calId, ev, win, gone, items, series);
  });
  var out = { n: 0, made: 0 };
  if (items.length || Object.keys(series).length) out = withLock_(function () { return applyEventsToPlans_(items, series); });
  got.items.forEach(function (ev) { delete echo[ev.id]; });
  if (out.made) setProp_(CAL_.DIRTY, '1');
  if (got.nextSyncToken && got.nextSyncToken !== token) setProp_(CAL_.TOKEN, got.nextSyncToken);
  calNotify_(out.news);
  return { n: out.n, made: out.made };
}

/**
 * 받은 일정들을 약속 시트에 반영(withLock_ 안에서). 하나가 실패해도 나머지는 계속.
 * 일정 하나에 약속 여러 줄이 이어질 수 있음(기간 약속). series: 펼친 반복 {원본ID: {ids: 회차ID들, from, to}} — 창 안인데 빠진 회차의 약속은 지움
 * 반환 {n: 바뀐 약속 수, made: 새 약속 수, news: 알림 거리}
 */
function applyEventsToPlans_(items, series) {
  var P = CONFIG.SHEETS.PLANS, all = sheetToObjects_(P), byCal = {}, byId = {}, kept = null, done = {}, said = {}, seen = {};
  all.forEach(function (r) { if (r['달력ID']) (byCal[r['달력ID']] = byCal[r['달력ID']] || []).push(r); byId[r['일정ID']] = r; });
  var keptIds = function () { return kept || (kept = calKeptPlans_()); };
  var now = nowText_(), add = [], drop = [], news = [], n = 0;
  /* 반복 회차는 원본마다 종류별 알림 한 번 */
  var tell = function (m, kind, title, first, last) {
    if (m && said[kind + m]) return;
    if (m) said[kind + m] = true;
    news.push(calNews_(m ? '반복 ' + kind : kind, title, first, last));
  };
  /* 폰에서 지움: 기록 없는 약속은 같이 지우고, 기록이 있으면 연결만 끊음('-'). 앱에서 이미 뺀 약속(취소 등)이면 연결만 비움. 반환: 알림용 대표 */
  var remove = function (rs) {
    rs = rs.filter(function (r) { return !done[r['일정ID']] && (done[r['일정ID']] = true); }).sort(calByDate_);
    rs.forEach(function (r) {
      if (calWanted_(r) && r['상태'] !== '완료' && !keptIds()[r['일정ID']]) drop.push(r['일정ID']);
      else updateById_(P, '일정ID', r['일정ID'], { '달력ID': calWanted_(r) ? '-' : '' });
      n++;
    });
    var gone = rs.filter(calWanted_);
    return gone.length ? calRep_(gone) : null;
  };
  /* 반복 묶음의 연결된 약속('-'·빈칸은 이미 끊김 — 다시 건드리면 '-'가 ''로 바뀌어 도로 올라감) */
  var ofSeries = function (m) { return all.filter(function (r) { return r['묶음ID'] === 'CAL_' + m && r['달력ID'] && r['달력ID'] !== '-'; }); };
  items.forEach(function (ev) {
    /* 같은 회차가 두 번 올 수 있음(바뀐 회차 + 원본 펼치기) → 한 번만(안 그러면 새 약속이 두 줄) */
    if (seen[ev.id]) return;
    seen[ev.id] = true;
    try {
      var rs = (byCal[ev.id] || []).slice().sort(calByDate_);
      if (ev.status === 'cancelled') {
        /* 반복 원본을 지웠으면 그 반복의 약속 전부 */
        var g = remove(rs.concat(ofSeries(ev.id)));
        if (g) tell(ev.recurringEventId, '지움', g['제목'], g['날짜'], g['끝날']);
        return;
      }
      if (!ev.start || !(ev.start.date || ev.start.dateTime)) return;
      /* 반복 원본은 pullCalendar_가 회차로 펼쳐 넘김(펼치기 실패한 원본만 여기 옴) */
      if (ev.recurrence) return;
      var f = eventToPlanFields_(ev, null), pid = calPlanIdOf_(ev), me = byId[pid];
      /* 너무 긴 일정(120일 넘게)은 expandDates_가 막음 → 아래 catch가 건너뜀 */
      var days = calDays_(f);
      if (!rs.length && me && (!me['달력ID'] || me['달력ID'] === '-')) {
        /* 시트에 연결을 못 적은 일정·폰 휴지통에서 되살린 일정: 표시된 약속 + 그 기간 안 같은 묶음의 연결 없는 약속 */
        rs = all.filter(function (r) {
          return r === me || (me['묶음ID'] && r['묶음ID'] === me['묶음ID'] && (!r['달력ID'] || r['달력ID'] === '-') && days.indexOf(r['날짜']) > -1);
        }).sort(calByDate_);
      }
      /* 표시는 있는데 약속이 없음 = 앱에서 지운 약속 → 밀기 쪽이 일정을 지움 */
      else if (!rs.length && pid && !me) return;
      var live = rs.filter(calLive_);
      /* 앱에서 뺀 약속(취소 등)의 일정 → 밀기 쪽이 지움 */
      if (rs.length && !live.length) return;
      if (!live.length) {
        /* 폰에서 새로 넣은 일정 → 새 약속(여러 날이면 날마다 한 줄 + 같은 묶음ID, 반복 회차는 원본 묶음) */
        var who = findUser_(String(ev.creator && ev.creator.email || '').toLowerCase());
        var gid0 = ev.recurringEventId ? 'CAL_' + ev.recurringEventId : days.length > 1 ? newId_(f['시간'] ? 'SPAN' : 'GRP') : '';
        days.forEach(function (d) { add.push(calNewRow_(f, d, who ? who.name : '달력', ev.id, gid0, now)); });
        tell(ev.recurringEventId, '새로', f['제목'], days[0], days[days.length - 1]);
        return;
      }
      var rep = calRep_(live), ch = calChanges_(f = eventToPlanFields_(ev, rep), rep), base = {};
      days = calDays_(f);
      ['제목', '누구', '장소', '메모'].forEach(function (k) { if (k in ch) base[k] = f[k]; });
      var timeCh = '날짜' in ch || '끝날' in ch || '시간' in ch || '끝시간' in ch;
      var fit = '날짜' in ch || '끝날' in ch ? calFitDays_(live, days, keptIds()) : { date: {}, drop: [], cut: [], add: [] };
      var gid = live[0]['묶음ID'];
      /* 하루를 넘는 시간 일정이 된 앱 약속은 SPAN 묶음으로(그래야 밀기가 한 일정으로 봄) */
      if (days.length > 1 && f['시간'] && !calTimedGroup_(gid)) gid = newId_('SPAN');
      else if (!gid && fit.add.length) gid = newId_('GRP');
      var changed = Object.keys(ch).length > 0;
      live.forEach(function (r) {
        var id = r['일정ID'], patch = {};
        if (fit.drop.indexOf(id) > -1) { drop.push(id); return; }
        if (fit.cut.indexOf(id) > -1) { updateById_(P, '일정ID', id, { '달력ID': '-' }); return; }
        Object.keys(base).forEach(function (k) { patch[k] = base[k]; });
        if (fit.date[id]) patch['날짜'] = fit.date[id];
        /* 시간은 그날 자리(첫날·가운데·마지막 날)에 맞춰 줄마다 */
        if (timeCh) {
          var t = calDayTimes_(f, fit.date[id] || r['날짜']);
          ['시간', '끝시간'].forEach(function (k) { if (String(r[k] || '') !== t[k]) patch[k] = t[k]; });
        }
        if (r['달력ID'] !== ev.id) patch['달력ID'] = ev.id;
        if (gid && r['묶음ID'] !== gid) patch['묶음ID'] = gid;
        if (changed) patch['수정일시'] = now;
        if (Object.keys(patch).length) updateById_(P, '일정ID', id, patch);
      });
      fit.add.forEach(function (d) { add.push(calNewRow_(f, d, live[0]['작성자'], ev.id, gid, now)); });
      live.forEach(function (r) { done[r['일정ID']] = true; });
      if (changed) { n += live.length; tell(ev.recurringEventId, '바뀜', f['제목'], days[0], days[days.length - 1]); }
    } catch (err) { console.log('일정 하나 반영 실패: ' + ev.id + ' ' + err.message); }
  });
  /* 펼친 반복: 원본에 직접 이어진 약속(한 번짜리를 폰에서 반복으로 바꿈)은 회차 약속으로 바뀌니 정리, 창 안인데 빠진 회차의 약속은 지움 */
  Object.keys(series || {}).forEach(function (m) {
    var s = series[m];
    remove((byCal[m] || []).slice());
    var g = remove(ofSeries(m).filter(function (r) { return s.ids.indexOf(r['달력ID']) < 0 && r['날짜'] >= s.from && r['날짜'] <= s.to; }));
    if (g) tell(m, '지움', g['제목'], g['날짜'], g['끝날']);
  });
  if (drop.length) deletePlanRows_(drop);
  if (add.length) appendObjects_(P, add);
  return { n: n + add.length, made: add.length, news: news };
}

function calNewRow_(f, d, author, evId, gid, now) {
  var t = calDayTimes_(f, d);
  return { '일정ID': newId_('PLAN'), '날짜': d, '시간': t['시간'], '끝시간': t['끝시간'], '제목': f['제목'], '장소': f['장소'], '메모': f['메모'],
    '누구': f['누구'], '상태': '예정', '작성자': author, '등록일시': now, '달력ID': evId, '묶음ID': gid };
}

/** 일정이 걸친 날들(eventToPlanFields_ 결과) */
function calDays_(f) { return f['끝날'] ? expandDates_(f['날짜'], 'daily', null, f['끝날']) : [f['날짜']]; }

/** 하루를 넘는 시간 일정을 날마다 펼칠 때 그날 줄의 시간·끝시간: 첫날 시작~, 가운데 종일, 마지막 날 00:00~끝(자정 끝이면 종일) */
function calDayTimes_(f, d) {
  if (!f['끝날'] || !f['시간']) return { '시간': f['시간'], '끝시간': f['끝시간'] };
  if (d === f['날짜']) return { '시간': f['시간'], '끝시간': '' };
  if (d === f['끝날'] && f['끝시간']) return { '시간': '00:00', '끝시간': f['끝시간'] };
  return { '시간': '', '끝시간': '' };
}

function calNews_(kind, title, first, last) { return { kind: kind, title: title, date: first, end: last > first ? last : '' }; }

/** 폰 달력에서 바꾼 게 반영되면 알림 한 번(여러 개면 묶어서). 누가 고쳤는지 모르니 둘 다에게 */
function calNotify_(news) {
  if (!news || !news.length) return;
  try {
    var md = function (d) { return d.slice(5).replace('-', '/'); };
    var body = news.slice(0, 3).map(function (x) { return md(x.date) + (x.end ? '~' + md(x.end) : '') + ' ' + x.title + ' (' + x.kind + ')'; }).join(' · ');
    if (news.length > 3) body += ' 외 ' + (news.length - 3) + '개';
    var emails = getUsers_().map(function (u) { return String(u.email || '').toLowerCase(); }).filter(Boolean);
    if (emails.length) queuePush_({ emails: emails, title: '폰 달력에서 약속이 바뀌었어요', body: body, go: 'day:' + news[0].date });
  } catch (err) { console.log('달력 알림 실패: ' + err.message); }
}

/** 다녀온 기록(일기·소감)이 붙은 약속 ID들 */
function calKeptPlans_() {
  var kept = {};
  sheetToObjects_(CONFIG.SHEETS.DIARY).forEach(function (d) { if (d['연결일정ID']) kept[d['연결일정ID']] = true; });
  sheetToObjects_(CONFIG.SHEETS.NOTES).forEach(function (x) { if (x['일정ID']) kept[x['일정ID']] = true; });
  return kept;
}

/** 앱 → 폰: 약속 전체와 달력 전체를 견줘 만들기·고치기·지우기(한 번에 MAX_OPS개, 남으면 more). 하나가 실패해도 나머지는 계속 */
function pushCalendar_(calId, echo) {
  var P = CONFIG.SHEETS.PLANS, win = calWindow_(), gone = calGone_(), seen = {}, evs = [], items = [], series = {};
  var rows = sheetToObjects_(P), linked = {};
  rows.forEach(function (r) { linked[r['달력ID']] = true; });
  /* 반복 원본은 빼고(회차로 다룸). 단 약속이 원본에 이어져 있으면(12-01 전에 폰에서 반복으로 바꾼 한 번짜리) 회차로 펼쳐 정리 */
  calList_(calId, {}).items.forEach(function (ev) {
    if (!ev.recurrence) { evs.push(ev); seen[ev.id] = true; }
    else if (linked[ev.id]) calExpand_(calId, ev, win, gone, items, series);
  });
  /* 30일 전~창 끝의 회차를 더함 — 회차는 펼쳐 받아야만 보임 */
  calList_(calId, { singleEvents: true, timeMin: calAddDays_(win.from, -30) + 'T00:00:00+09:00', timeMax: win.timeMax }).items.forEach(function (ev) {
    if (ev.recurringEventId && !seen[ev.id]) { seen[ev.id] = true; evs.push(ev); }
  });
  evs = evs.filter(function (ev) { return gone.indexOf(ev.id) < 0 && gone.indexOf(ev.recurringEventId) < 0; });
  /* 조용히 다시 받기(알림 없음): 창 안 회차인데 약속이 없음(시간이 지나 창에 들어옴·펼치기 실패) + calStale_ */
  evs.forEach(function (ev) {
    var d = ev.recurringEventId && !linked[ev.id] ? eventToPlanFields_(ev, null)['날짜'] : '';
    if (d && d >= win.from && d <= win.to) items.push(ev);
  });
  items = items.concat(calStale_(rows, evs));
  if (items.length || Object.keys(series).length) { withLock_(function () { applyEventsToPlans_(items, series); }); rows = sheetToObjects_(P); }
  var ops = calPushPlan_(rows, evs), todo = ops.slice(0, CAL_.MAX_OPS);
  var links = [], fail = 0, err = '';
  /* 성공하면 약속에 적을 달력ID(지우기·연결 비우기는 ''), 실패하면 null */
  var call = function (op) {
    try {
      var ev = null;
      if (op.op === 'insert') ev = Calendar.Events.insert(op.body, calId);
      else if (op.op === 'patch') ev = Calendar.Events.patch(op.body, calId, op.eventId);
      else if (op.op === 'delete') {
        try { Calendar.Events.remove(calId, op.eventId); }
        catch (e) { if (!/deleted|not found|404|410/i.test(String(e.message))) throw e; }
      }
      if (ev) echo[ev.id] = ev.updated;
      return ev ? ev.id : op.op === 'delete' ? '' : op.eventId;
    } catch (e) { fail++; err = String(e.message).slice(0, 200); return null; }
  };
  /* 지우기는 시트 연결을 다 고친 뒤에: 중간에 멈춰 약속이 지운 일정에 매달린 채 남으면 다음 받기가 "폰에서 지움"으로 보고 약속까지 지움 */
  todo.forEach(function (op) {
    var to = op.op === 'delete' ? '' : call(op);
    if (to !== null) (op.planIds || []).forEach(function (id) { links.push({ planId: id, calId: to }); });
  });
  if (links.length) withLock_(function () {
    var cur = {};
    sheetToObjects_(P).forEach(function (r) { cur[r['일정ID']] = r['달력ID']; });
    /* 그사이 지운 약속은 건너뜀 → 남은 일정은 다음 밀기가 지움 */
    links.forEach(function (l) { if (l.planId in cur && cur[l.planId] !== l.calId) updateById_(P, '일정ID', l.planId, { '달력ID': l.calId }); });
  });
  todo.forEach(function (op) { if (op.op === 'delete') call(op); });
  /* 앱에서 지운 반복 회차·반복 전체(CAL_GONE): 지운 것만 목록에서 뺌(실패는 다음에 다시) */
  if (gone.length) {
    var ok = gone.filter(function (id) { return call({ op: 'delete', eventId: id }) !== null; });
    if (ok.length) withLock_(function () { setProp_(CAL_.GONE, JSON.stringify(calGone_().filter(function (id) { return ok.indexOf(id) < 0; }))); });
  }
  return { ops: todo.length + gone.length, fail: fail, more: ops.length > CAL_.MAX_OPS, err: err };
}

/** 반복 회차를 앱에 둘 기간: 오늘 ~ DAYS일 뒤(서울 날짜). timeMin·timeMax는 API용 */
function calWindow_() {
  var from = calIso_(Date.now()).slice(0, 10), to = calAddDays_(from, CAL_.DAYS);
  return { from: from, to: to, timeMin: from + 'T00:00:00+09:00', timeMax: calAddDays_(to, 1) + 'T00:00:00+09:00' };
}
/** 반복 원본을 창 안 회차들로 펼쳐 items에 더하고 series에 적음(앱에서 지워 폰에서 지울 차례인 회차·반복은 빼고) */
function calExpand_(calId, ev, win, gone, items, series) {
  if (gone.indexOf(ev.id) > -1) return;
  try {
    var inst = calList_(calId, { timeMin: win.timeMin, timeMax: win.timeMax }, ev.id).items.filter(function (x) { return gone.indexOf(x.id) < 0; });
    Array.prototype.push.apply(items, inst);
    series[ev.id] = { ids: inst.map(function (x) { return x.id; }), from: win.from, to: win.to };
  } catch (err) { console.log('반복 일정 펼치기 실패(한 시간 맞추기가 다시): ' + ev.id + ' ' + err.message); }
}

/**
 * 12-01 전엔 하루 넘는 시간 일정을 첫날 한 줄(끝시간 없음)로만 받았음 → 그대로 두면 밀기가 1시간짜리로 줄여 버리니 다시 받아 날마다 펼침.
 * 앱 반복·기간 묶음 줄도 해당(SPAN·반복 회차 묶음은 이미 펼친 것이라 제외)
 */
function calStale_(rows, evs) {
  var by = {};
  rows.forEach(function (r) { if (calWanted_(r)) (by[r['달력ID']] = by[r['달력ID']] || []).push(r); });
  return evs.filter(function (ev) {
    var rs = by[ev.id], r = rs && rs.length === 1 && rs[0];
    return !!r && !!r['시간'] && !calEnd_(r) && !calTimedGroup_(r['묶음ID']) && !!(ev.start && ev.start.dateTime) && !!eventToPlanFields_(ev, r)['끝날'];
  });
}
function calGone_() { try { return JSON.parse(getProp_(CAL_.GONE) || '[]'); } catch (e) { return []; } }
function calSeries_(r) { return /^CAL_/.test(String(r['묶음ID'] || '')); }
/** 시간 기간으로 합칠 수 있는 묶음(폰에서 받은 하루 넘는 시간 일정 SPAN·반복 회차 CAL). 앱 반복 묶음(GRP)은 아님 */
function calTimedGroup_(gid) { return /^(SPAN|CAL)_/.test(String(gid || '')); }

/**
 * 앱에서 약속을 지우기 직전(api_deletePlan, withLock_ 안): 반복 회차 약속이면 폰 회차도 지우도록 CAL_GONE에 적음.
 * 회차는 숨은 표시가 없어 밀기가 "앱에서 지움"을 스스로 모름. whole(묶음째 지움)이면 반복 원본째
 */
function calNoteGone_(ids, whole) {
  var gone = calGone_(), n = gone.length;
  sheetToObjects_(CONFIG.SHEETS.PLANS).forEach(function (r) {
    if (ids.indexOf(r['일정ID']) < 0 || !calSeries_(r) || !r['달력ID'] || r['달력ID'] === '-') return;
    var id = whole ? r['묶음ID'].slice(4) : r['달력ID'];
    if (gone.indexOf(id) < 0) gone.push(id);
  });
  if (gone.length > n) setProp_(CAL_.GONE, JSON.stringify(gone));
}

/* ───────────── 아래는 순수 함수(tools/calendar-check.js가 Node로 시험) ───────────── */

/**
 * 앱 → 폰에 할 일 목록(묶음마다 일정 하나, calUnits_). insert: 올릴 묶음인데 일정이 없음 / patch: 내용이 다름(다른 칸만)
 * link: 시트 연결만 고침(API 호출 없음, eventId ''면 연결 비움) / delete: 뺀 약속·지운 약속·합쳐지기 전 날마다 올린 일정
 * planIds가 있는 op는 끝난 뒤 그 약속들의 달력ID를 적음
 */
function calPushPlan_(rows, evs) {
  var evById = {}, byId = {}, used = {}, orphan = {}, claimed = {}, del = {}, ops = [];
  evs.forEach(function (ev) { evById[ev.id] = ev; });
  rows.forEach(function (r) { byId[r['일정ID']] = r; if (evById[r['달력ID']]) used[r['달력ID']] = true; });
  evs.forEach(function (ev) { var pid = calPlanIdOf_(ev); if (pid && !used[ev.id] && !orphan[pid]) orphan[pid] = ev; });
  /* 반복 회차 약속인데 회차가 목록에 없음(창 밖 지난 회차·폰에서 지움) → 새로 만들지 않음(지움은 받기가 처리).
     연결이 빈칸(앱에서 취소했다 되살림 — 폰 회차는 이미 지움)이면 한 번짜리 일정으로 새로 올림.
     shortcut: 이 약속은 묶음이 그대로 CAL_라 폰에서 반복 전체를 고치면(펼치기) 빠진 회차로 보고 지워짐, 자주 생기면 올릴 때 묶음ID를 비우기 */
  calUnits_(rows.filter(function (r) { return !calSeries_(r) || !r['달력ID'] || evById[r['달력ID']]; })).forEach(function (u) {
    var id = u.rows[0]['일정ID'], ev = null, body;
    /* 이 묶음의 일정: 약속에 연결된 것(앞날 먼저, 다른 묶음이 이미 쓰면 건너뜀) → 시트에 연결을 못 적은 표시 달린 것 → 없으면 새로 */
    u.rows.forEach(function (r) { var e = evById[r['달력ID']]; if (!ev && e && !claimed[e.id]) ev = e; });
    u.rows.forEach(function (r) { if (!ev && orphan[r['일정ID']]) ev = orphan[r['일정ID']]; });
    var relink = u.rows.filter(function (r) { return !ev || r['달력ID'] !== ev.id; }).map(function (r) { return r['일정ID']; });
    if (!ev) {
      body = planToEvent_(u.rep);
      body.extendedProperties = { private: { planId: id } };
      ops.push({ op: 'insert', planIds: relink, body: body });
      return;
    }
    claimed[ev.id] = true;
    body = calDiff_(ev, u.rep);
    /* 폰에서 만든 일정을 가져온 뒤엔 숨은 표시가 없음 → 여기서 붙임(묶음 안 어느 약속이든 표시돼 있으면 그대로).
       반복 회차엔 안 붙임(붙이면 회차마다 예외 일정이 됨) */
    if (!ev.recurringEventId && u.rows.every(function (r) { return r['일정ID'] !== calPlanIdOf_(ev); })) body.extendedProperties = { private: { planId: id } };
    if (Object.keys(body).length) ops.push({ op: 'patch', eventId: ev.id, planIds: relink, body: body });
    else if (relink.length) ops.push({ op: 'link', eventId: ev.id, planIds: relink });
  });
  /* 묶음이 안 쓰는 연결된 일정: 뺀 약속 것이면 지우고 연결 비움, 올릴 약속 것이면 합쳐지기 전 날마다 올린 일정이라 지움(연결은 위 묶음이 고침).
     다른 묶음이 쓰는 일정에 뺀 약속이 매달려 있으면 연결만 비움 */
  rows.forEach(function (r) {
    var e = evById[r['달력ID']], keep = calWanted_(r);
    if (!e || (keep && claimed[e.id])) return;
    if (claimed[e.id]) { ops.push({ op: 'link', eventId: '', planIds: [r['일정ID']] }); return; }
    del[e.id] = del[e.id] || [];
    if (!keep) del[e.id].push(r['일정ID']);
  });
  /* 연결 안 된 표시 달린 일정: 약속이 없거나 뺀 약속이면 지움. 약속이 다른 일정과 이어져 있으면(폰에서 복제?) 다음 받기가 새 약속으로 가져가게 둠 */
  evs.forEach(function (ev) {
    var pid = calPlanIdOf_(ev);
    if (pid && !used[ev.id] && !claimed[ev.id] && (!byId[pid] || !calWanted_(byId[pid]))) del[ev.id] = del[ev.id] || [];
  });
  Object.keys(del).forEach(function (eid) { ops.push({ op: 'delete', eventId: eid, planIds: del[eid] }); });
  return ops;
}

/** 앱 → 폰 묶음: 기간 약속(같은 묶음ID·날짜 이어짐·내용 같음·calJoins_)은 일정 하나, 나머지는 약속마다 하나. {rows: 날짜순, rep} */
function calUnits_(rows) {
  var units = [], open = {};
  rows.filter(calWanted_).sort(calByDate_).forEach(function (r) {
    /* 반복 회차끼리는 안 합침(한 회차가 여러 날일 때만 = 같은 달력ID) */
    var g = r['묶음ID'] && (calSeries_(r) ? 'E' + r['달력ID'] : r['묶음ID']), u = g && open[g], prev = u && u.rows[u.rows.length - 1];
    if (prev && calAddDays_(prev['날짜'], 1) === r['날짜'] && calSameText_(prev, r) && calJoins_(u.rows, r)) u.rows.push(r);
    else { u = { rows: [r] }; units.push(u); if (g) open[g] = u; }
  });
  units.forEach(function (u) { u.rep = calRep_(u.rows); });
  return units;
}
/**
 * 묶음 rows 뒤에 다음 날 약속 r을 이어 붙일까. 종일 묶음은 종일만.
 * 시간 기간(SPAN·반복 회차 묶음만 — 앱 반복 묶음 "매일 19시"를 합치지 않게): 첫날 시작(끝시간 없음) → 가운데 종일 → 마지막 날 종일 또는 00:00~끝
 */
function calJoins_(rows, r) {
  var first = rows[0], prev = rows[rows.length - 1];
  if (!first['시간']) return !r['시간'];
  if (!calTimedGroup_(first['묶음ID']) || calEnd_(first) || (prev !== first && prev['시간'])) return false;
  return !r['시간'] || (r['시간'] === '00:00' && !!calEnd_(r));
}
function calSameText_(a, b) {
  return calWho_(a) === calWho_(b) && ['제목', '장소', '메모'].every(function (k) { return String(a[k] || '') === String(b[k] || ''); });
}
/** 이어진 약속들(날짜순)을 일정 하나로 볼 때의 대표: 첫날 약속 + 끝날(여러 날일 때만) */
function calRep_(rows) {
  var rep = {}, z = rows[rows.length - 1];
  Object.keys(rows[0]).forEach(function (k) { rep[k] = rows[0][k]; });
  rep['끝날'] = z['날짜'] > rep['날짜'] ? z['날짜'] : '';
  /* 시간 기간의 끝 = 마지막 날 끝시간(마지막 날이 종일이면 그다음 날 0시 → '') */
  if (rep['끝날'] && rep['시간']) rep['끝시간'] = z['시간'] ? calEnd_(z) : '';
  /* 회색(다녀옴)은 모든 날이 완료일 때만 */
  if (rep['상태'] === '완료' && rows.some(function (r) { return r['상태'] !== '완료'; })) rep['상태'] = '예정';
  return rep;
}
function calByDate_(a, b) { return a['날짜'] < b['날짜'] ? -1 : a['날짜'] > b['날짜'] ? 1 : 0; }

/**
 * 폰에서 기간을 바꿈: 이어진 약속들(날짜순)을 새 날짜들(days)에 맞춤. 그날에 이미 있는 약속은 그대로, 남는 약속을 빈 날로 옮기고
 * (기록 있는 약속 먼저 — 남는 쪽이 지워지므로), 그래도 빈 날은 새 약속, 그래도 남는 약속은 지움(기록 있으면 연결만 끊음 '-')
 * 반환 {date: {일정ID: 새 날짜}, drop: [일정ID], cut: [일정ID], add: [날짜]}
 */
function calFitDays_(rows, days, kept) {
  var free = {}, spare = [], out = { date: {}, drop: [], cut: [], add: [] };
  var has = function (r) { return r['상태'] === '완료' || !!kept[r['일정ID']]; };
  days.forEach(function (d) { free[d] = true; });
  rows.forEach(function (r) { if (free[r['날짜']]) free[r['날짜']] = false; else spare.push(r); });
  var left = days.filter(function (d) { return free[d]; });
  spare.sort(function (a, b) { return has(b) - has(a); }).forEach(function (r) {
    if (left.length) out.date[r['일정ID']] = left.shift();
    else (has(r) ? out.cut : out.drop).push(r['일정ID']);
  });
  out.add = left;
  return out;
}

/** 달력에 올릴 약속인가: calLive_ + 폰에서 지워 연결 끊은 것('-') 제외 */
function calWanted_(r) { return calLive_(r) && r['달력ID'] !== '-'; }
/** 날짜가 있고 예정·완료, [테스트] 약속은 제외 */
function calLive_(r) {
  return calValid_(r) && ['예정', '완료', ''].indexOf(r['상태'] || '') > -1 && !/^\[테스트\]/.test(String(r['제목'] || '').trim());
}
function calValid_(r) {
  return /^\d{4}-\d\d-\d\d$/.test(r['날짜'] || '') && !isNaN(Date.parse(r['날짜'])) && /^(\d\d:\d\d)?$/.test(r['시간'] || '');
}
function calWho_(r) { return r['누구'] || guessWho_(r['제목']); }
/** 쓸 수 있는 끝시간(시작보다 늦을 때만), 아니면 '' */
function calEnd_(r) {
  var t = r['시간'] || '', e = r['끝시간'] || '';
  return t && /^\d\d:\d\d$/.test(e) && e > t ? e : '';
}
function calPlanIdOf_(ev) {
  /* 반복 회차는 원본의 표시를 물려받으니 안 봄(한 번짜리를 폰에서 반복으로 바꾼 경우 옛 약속 표시) */
  if (ev.recurringEventId) return '';
  return (ev.extendedProperties && ev.extendedProperties.private && ev.extendedProperties.private.planId) || '';
}

/** 약속 → 달력 일정. 제목은 calSummary_("농구[지니]"). 시간 없으면 종일, 끝시간 없으면 1시간 */
function planToEvent_(r) {
  var d = r['날짜'], t = r['시간'], end = calEnd_(r);
  var ev = {
    summary: calSummary_(clean_(r['제목'], 100), calWho_(r)),
    location: clean_(r['장소'], 200), description: clean_(r['메모'], 2000)
  };
  if (!t) {
    ev.start = { date: d };
    ev.end = { date: calAddDays_(r['끝날'] > d ? r['끝날'] : d, 1) };
  } else {
    /* 시간 기간 대표(calRep_)는 끝날·끝시간(빈칸이면 끝날 다음 날 0시)까지 */
    var a = Date.parse(d + 'T' + t + ':00+09:00'), z = r['끝날'] > d ? r['끝날'] : '', zt = /^\d\d:\d\d$/.test(r['끝시간'] || '') ? r['끝시간'] : '';
    var b = z ? Date.parse((zt ? z : calAddDays_(z, 1)) + 'T' + (zt || '00:00') + ':00+09:00') : end ? Date.parse(d + 'T' + end + ':00+09:00') : a + 3600e3;
    ev.start = { dateTime: calIso_(a), timeZone: 'Asia/Seoul' };
    ev.end = { dateTime: calIso_(b), timeZone: 'Asia/Seoul' };
  }
  if (r['상태'] === '완료') ev.colorId = CAL_.DONE_COLOR;
  return ev;
}

/**
 * 달력 일정 → 약속 칸들(제목·누구·장소·메모·날짜·시간·끝시간). r(연결된 약속)이 있으면, 우리가 보낸 값 그대로인 칸은 약속 값을 유지
 * (이름 앞머리·글자 수 자르기·서식 차이 때문에 양쪽이 서로 계속 고치는 일 방지)
 */
/**
 * 폰 달력 제목: 지니·보미 약속은 뒤에 [이름](12-01 사용자: "지니 농구"는 좁은 달력 칸에 "지니…"만 보임 → "농구[지니]").
 * 앱 제목이 "지니 생일"처럼 이름으로 시작하면 그 이름은 떼고 붙임. 우리 약속은 제목 그대로
 */
function calSummary_(title, who) {
  if (who === '우리') return title;
  var m = /^(지니|보미|봄이)\s+(.+)$/.exec(title);
  return (m && CAL_.WHO[m[1]] === who ? m[2] : title) + '[' + who + ']';
}
/** 폰에서 적은 제목 → {제목, 누구}: "농구[지니]"·"지니 농구" 모두 제목 "농구"·누구 지니. 이름이 없으면 guessWho_("봄이네 집들이"는 제목 그대로) */
function calParseSummary_(s) {
  var m = /^(.*\S)\s*\[(지니|보미|봄이|우리)\]$/.exec(s);
  if (m) return { title: m[1], who: CAL_.WHO[m[2]] || '우리' };
  m = /^(지니|보미|봄이)\s+(.+)$/.exec(s);
  if (m) return { title: m[2], who: CAL_.WHO[m[1]] };
  return { title: s, who: guessWho_(s) };
}

function eventToPlanFields_(ev, r) {
  var mine = r && calValid_(r) ? planToEvent_(r) : null, f = {}, s = ev.start || {}, e = ev.end || {};
  var summary = String(ev.summary || ''), loc = String(ev.location || ''), desc = String(ev.description || '');
  if (mine && summary === mine.summary) { f['제목'] = r['제목']; f['누구'] = calWho_(r); }
  else {
    var p = calParseSummary_(clean_(summary, 120));
    f['제목'] = clean_(p.title, 100) || '(제목 없음)';
    /* 폰에서 "농구[지니]" → "영어 과외"처럼 이름 없이 고치면 원래 누구 유지(12-01 점검: 전엔 '우리'로 바뀜) */
    f['누구'] = r && p.who === '우리' ? calWho_(r) : p.who;
  }
  f['장소'] = mine && loc === mine.location ? r['장소'] : clean_(loc, 200);
  f['메모'] = mine && desc === mine.description ? r['메모'] : clean_(calPlainText_(desc), 2000);
  if (s.date) {
    /* 여러 날 종일 일정의 끝날(달력 end.date는 다음 날이라 하루 뺌) — 약속 시트엔 칸이 없고 날마다 한 줄로 펼침 */
    var last = e.date ? calAddDays_(e.date, -1) : s.date;
    f['날짜'] = s.date; f['시간'] = ''; f['끝시간'] = ''; f['끝날'] = last > s.date ? last : '';
  } else {
    var a = Date.parse(s.dateTime), b = Date.parse(e.dateTime || ''), sa = calIso_(a), sb = isNaN(b) ? '' : calIso_(b);
    var bd = sb.slice(0, 10), bt = sb.slice(11, 16);
    f['날짜'] = sa.slice(0, 10); f['시간'] = sa.slice(11, 16); f['끝날'] = ''; f['끝시간'] = '';
    /* 끝시간 없는 약속은 1시간짜리로 보냈으니 그대로 1시간이면 계속 빈칸(자정 넘는 23:30 약속 포함) */
    if (r && !r['끝날'] && !calEnd_(r) && b - a === 3600e3) bd = '';
    if (bd === f['날짜'] && bt > f['시간']) f['끝시간'] = bt;
    else if (bd > f['날짜']) {
      /* 하루를 넘김(12-01): 끝날·끝시간. 자정 정각에 끝나면 그 전날이 마지막 날(종일), 다음 날 자정이면 끝시간 없이 하루짜리 */
      if (bt === '00:00') bd = calAddDays_(bd, -1); else f['끝시간'] = bt;
      if (bd > f['날짜']) f['끝날'] = bd;
    }
  }
  return f;
}

/** eventToPlanFields_ 결과 중 지금 약속과 다른 칸만 */
function calChanges_(f, r) {
  var end = r['끝날'] && r['시간'] ? r['끝시간'] || '' : calEnd_(r);
  var cur = { '제목': r['제목'], '누구': calWho_(r), '장소': r['장소'], '메모': r['메모'], '날짜': r['날짜'], '시간': r['시간'], '끝시간': end, '끝날': r['끝날'] || '' };
  var out = {};
  Object.keys(f).forEach(function (k) { if (clean_(f[k], 2000) !== clean_(cur[k], 2000)) out[k] = f[k]; });
  return out;
}

/** 일정을 약속(기간이면 calRep_ 대표)에 맞추려면 고칠 부분만 담은 patch 본문(같으면 {}). 폰에서만 바꾼 알림 등은 안 건드림 */
function calDiff_(ev, r) {
  var ch = calChanges_(eventToPlanFields_(ev, r), r), want = planToEvent_(r), body = {};
  /* 제목 모양만 달라도 맞춤(옛 "지니 농구"·폰에서 적은 "지니 농구" → "농구[지니]"). 보낸 뒤엔 같아서 한 번만 */
  if ('제목' in ch || '누구' in ch || ev.summary !== want.summary) body.summary = want.summary;
  if ('장소' in ch) body.location = want.location;
  if ('메모' in ch) body.description = want.description;
  if ('날짜' in ch || '시간' in ch || '끝시간' in ch || '끝날' in ch) { body.start = calSlot_(want.start); body.end = calSlot_(want.end); }
  /* 다녀온 약속은 회색, 아니게 되면 색을 비움(받기는 색을 안 봐서 서로 고치는 일 없음) */
  var gray = want.colorId === CAL_.DONE_COLOR;
  if (gray ? ev.colorId !== CAL_.DONE_COLOR : ev.colorId === CAL_.DONE_COLOR) body.colorId = gray ? CAL_.DONE_COLOR : null;
  return body;
}

/** patch용 시작·끝: 종일 ↔ 시간 일정으로 바꿀 때 반대쪽 칸을 null로 비워야 API가 받아 줌 */
function calSlot_(x) {
  return x.date ? { date: x.date, dateTime: null } : { dateTime: x.dateTime, timeZone: x.timeZone, date: null };
}

/** 폰·웹 달력이 메모를 HTML로 저장할 때가 있음 → 글자만 */
function calPlainText_(s) {
  return String(s || '').replace(/\r/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

/** 밀리초 → 서울 시각 'yyyy-MM-ddTHH:mm:ss+09:00' */
function calIso_(ms) { return new Date(ms + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00'; }
function calAddDays_(d, n) {
  var p = d.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}
