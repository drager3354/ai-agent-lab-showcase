/**
 * 파이어베이스(woori-diary-2612) 뒤쪽 연동 일꾼 (2026-12-03).
 * 화면은 파이어베이스에서 직접 돌고, 주인 계정으로 도는 1분/주간 트리거가
 * ① 새 글 푸시 알림(push_queue → FCM) ② 폰 구글 달력 양방향(plans ↔ Calendar) ③ 주간 JSON 백업을 처리한다.
 */
var FS_PROJECT_ = 'woori-diary-2612';
var FS_BASE_ = 'https://firestore.googleapis.com/v1/projects/' + FS_PROJECT_ + '/databases/(default)/documents';

function fsHeaders_() {
  return { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
}

function fsVal_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return (v % 1 === 0) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsVal_) } };
  var f = {};
  Object.keys(v).forEach(function (k) { if (v[k] !== undefined) f[k] = fsVal_(v[k]); });
  return { mapValue: { fields: f } };
}

function fsDecodeVal_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsDecodeVal_);
  if ('mapValue' in v) return fsDecodeFields_(v.mapValue.fields || {});
  return null;
}

function fsDecodeFields_(fields) {
  var o = {};
  Object.keys(fields || {}).forEach(function (k) { o[k] = fsDecodeVal_(fields[k]); });
  return o;
}

function fsGet_(col, id) {
  var res = UrlFetchApp.fetch(FS_BASE_ + '/' + col + '/' + encodeURIComponent(id), {
    method: 'get', headers: fsHeaders_(), muteHttpExceptions: true
  });
  if (res.getResponseCode() === 404) return null;
  if (res.getResponseCode() !== 200) throw new Error('FS get ' + col + '/' + id + ': ' + res.getResponseCode());
  var doc = JSON.parse(res.getContentText());
  var obj = fsDecodeFields_(doc.fields);
  obj.id = id;
  return obj;
}

function fsList_(col) {
  var out = [], pageToken = '';
  do {
    var url = FS_BASE_ + '/' + col + '?pageSize=300' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    var res = UrlFetchApp.fetch(url, { method: 'get', headers: fsHeaders_(), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('FS list ' + col + ': ' + res.getResponseCode());
    var body = JSON.parse(res.getContentText());
    (body.documents || []).forEach(function (doc) {
      var id = String(doc.name || '').split('/').pop();
      var obj = fsDecodeFields_(doc.fields);
      obj.id = id;
      out.push(obj);
    });
    pageToken = body.nextPageToken || '';
  } while (pageToken);
  return out;
}

function fsSet_(col, id, obj, mergeKeys) {
  var fields = {};
  Object.keys(obj).forEach(function (k) { if (obj[k] !== undefined) fields[k] = fsVal_(obj[k]); });
  var url = FS_BASE_ + '/' + col + '/' + encodeURIComponent(id);
  if (mergeKeys && mergeKeys.length) {
    url += '?' + mergeKeys.map(function (k) { return 'updateMask.fieldPaths=' + encodeURIComponent(k); }).join('&');
  }
  var res = UrlFetchApp.fetch(url, {
    method: 'patch', contentType: 'application/json', headers: fsHeaders_(),
    payload: JSON.stringify({ fields: fields }), muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('FS set ' + col + '/' + id + ': ' + res.getResponseCode());
}

function fsDel_(col, id) {
  var res = UrlFetchApp.fetch(FS_BASE_ + '/' + col + '/' + encodeURIComponent(id), {
    method: 'delete', headers: fsHeaders_(), muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200 && res.getResponseCode() !== 404) {
    throw new Error('FS del ' + col + '/' + id + ': ' + res.getResponseCode());
  }
}

/* ───────────── 1. 새 글 알림 (Firestore push_queue → FCM) ───────────── */

function fsSendPushQueue_() {
  try {
    var queue = fsList_('push_queue').filter(function (m) { return !m.sent; });
    if (!queue.length) return;
    var pm = fsGet_('meta', 'push_status') || { tokens: {} };
    var all = pm.tokens || {};
    var headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PUSH_.PROJECT };
    var url = 'https://fcm.googleapis.com/v1/projects/' + PUSH_.PROJECT + '/messages:send';
    var ok = 0, fail = 0, lastErr = '', dead = {};

    queue.forEach(function (m) {
      var tokens = (m.tokens || []).slice();
      (m.emails || []).forEach(function (e) { tokens = tokens.concat(all[String(e).toLowerCase()] || []); });
      var sentAny = false, retry = false;
      tokens.forEach(function (token) {
        var body = {
          message: {
            token: token,
            data: { title: String(m.title || ''), body: String(m.body || ''), url: '/?app=1' + (m.go ? '&go=' + encodeURIComponent(m.go) : '') },
            webpush: { headers: { Urgency: 'high', TTL: '86400' } }
          }
        };
        try {
          var res = UrlFetchApp.fetch(url, {
            method: 'post', contentType: 'application/json', headers: headers,
            payload: JSON.stringify(body), muteHttpExceptions: true
          });
          var code = res.getResponseCode(), txt = res.getContentText();
          if (code === 200) { ok++; sentAny = true; }
          else {
            fail++; lastErr = code + ' ' + txt.slice(0, 200);
            if (code === 404 || /UNREGISTERED/.test(txt)) dead[token] = true;
            else if (code >= 500 || code === 429) retry = true;
          }
        } catch (err) { fail++; lastErr = String(err.message || err).slice(0, 200); retry = true; }
      });
      /* 다시 보내기는 5번까지 — 알림 서버가 계속 오류면 1분마다 끝없이 보내 하루 호출 한도를 먹음(12-08 점검) */
      var tries = (Number(m.tries) || 0) + 1;
      if (!retry || sentAny || tries >= 5) fsDel_('push_queue', m.id);
      else fsSet_('push_queue', m.id, { tries: tries }, ['tries']);
    });

    if (Object.keys(dead).length) {
      Object.keys(all).forEach(function (k) { all[k] = (all[k] || []).filter(function (t) { return !dead[t]; }); });
    }
    fsSet_('meta', 'push_status', { tokens: all, last: { at: nowText_(), ok: ok, fail: fail, err: lastErr } }, ['tokens', 'last']);
  } catch (err) { console.log('FS 알림 보내기 실패: ' + err.message); }
}

/* ───────────── 2. 폰 구글 달력 양방향 (Firestore plans ↔ 시트 일정) ───────────── */

/* 시트·FS 양쪽에 다 있었던 약속 ID(지난 맞추기 기준). 한쪽에서 사라졌을 때 "지움"으로 볼지 "아직 못 넘어감"으로 볼지 가름 */
var FS_PLAN_IDS_ = 'FS_PLAN_IDS';
function fsKnownIds_() {
  var known = {};
  try { JSON.parse(getProp_(FS_PLAN_IDS_) || '[]').forEach(function (id) { known[id] = true; }); } catch (e) { /* 비면 아무것도 안 지움 */ }
  return known;
}
function fsPlanOf_(r) {
  return {
    id: r['일정ID'], date: r['날짜'] || '', time: r['시간'] || '', endTime: r['끝시간'] || '',
    title: r['제목'] || '', place: r['장소'] || '', memo: r['메모'] || '',
    status: r['상태'] || '예정', author: r['작성자'] || '', createdAt: r['등록일시'] || '',
    updatedAt: r['수정일시'] || '', who: r['누구'] || '우리', groupId: r['묶음ID'] || '',
    calendarId: r['달력ID'] || ''
  };
}

function fsSyncCalendarPre_() {
  try {
    var sync = fsGet_('meta', 'sync');
    if (!sync || !sync.calDirty) return false;
    fsSet_('meta', 'sync', { calDirty: false, syncedAt: nowText_() }, ['calDirty', 'syncedAt']);
    var fsPlans = fsList_('plans');
    var sheetRows = sheetToObjects_(CONFIG.SHEETS.PLANS);
    var sheetById = {};
    sheetRows.forEach(function (r) { sheetById[r['일정ID']] = r; });
    var fsById = {};
    fsPlans.forEach(function (p) { fsById[p.id] = p; });

    /* 시트에만 있는 약속: 전에 FS에 있던 것(앱에서 지움)만 지우고, 처음 보는 것(폰 달력에서 받아 왔는데 FS로 못 넘어간 것)은 FS로 올림.
       12-08 사고: 받기가 시트에 넣은 폰 약속을 "앱에서 지운 것"으로 보고 시트·폰 달력에서 지움.
       shortcut: 본 적 있는 ID를 스크립트 속성 한 칸에 둠(약속 수백 개까지 9KB 안), 수천 개가 되면 FS 문서로 옮기기 */
    var known = fsKnownIds_();
    sheetRows.forEach(function (r) {
      var id = r['일정ID'];
      if (!id || fsById[id] || known[id]) return;
      var p = fsPlanOf_(r);
      fsSet_('plans', id, p);
      fsPlans.push(p); fsById[id] = p;
    });

    withLock_(function () {
      var delIds = sheetRows.filter(function (r) { return !fsById[r['일정ID']]; }).map(function (r) { return r['일정ID']; });
      if (delIds.length) deleteByIds_(CONFIG.SHEETS.PLANS, '일정ID', delIds);

      var toAdd = [];
      fsPlans.forEach(function (p) {
        var cur = sheetById[p.id];
        var fields = {
          '날짜': p.date || '', '시간': p.time || '', '끝시간': p.endTime || '',
          '제목': p.title || '', '장소': p.place || '', '메모': p.memo || '',
          '상태': p.status || '예정', '누구': p.who || '우리', '묶음ID': p.groupId || ''
        };
        if (cur) {
          var changed = Object.keys(fields).some(function (k) { return String(cur[k] || '') !== String(fields[k]); });
          if (changed) updateById_(CONFIG.SHEETS.PLANS, '일정ID', p.id, fields);
        } else {
          fields['일정ID'] = p.id;
          fields['작성자'] = p.author || '';
          fields['등록일시'] = p.createdAt || nowText_();
          fields['수정일시'] = p.updatedAt || '';
          fields['달력ID'] = p.calendarId || '';
          toAdd.push(fields);
        }
      });
      if (toAdd.length) appendObjects_(CONFIG.SHEETS.PLANS, toAdd);
    });
    /* 시트를 FS와 똑같이 맞춘 뒤에만(잠금 실패로 못 맞췄는데 적으면 앱에서 막 만든 약속을 사후 맞추기가 지움) */
    setProp_(FS_PLAN_IDS_, JSON.stringify(fsPlans.map(function (p) { return p.id; })));
    setProp_(CAL_.DIRTY, '1');
    return true;
  } catch (err) {
    console.log('FS→시트 사전 동기화 실패: ' + err.message);
    /* 다음 실행에 다시(표시는 시작 때 꺼야 그사이 앱 변경 표시를 안 잃음) */
    try { fsSet_('meta', 'sync', { calDirty: true }, ['calDirty']); } catch (e) { /* 다음 앱 변경 때 다시 켜짐 */ }
    return false;
  }
}

function fsSyncCalendarPost_(res) {
  try {
    if (!res || (!((res.pull && res.pull.n)) && !res.push)) return;
    var sheetRows = sheetToObjects_(CONFIG.SHEETS.PLANS);
    var fsPlans = fsList_('plans');
    var sheetById = {};
    sheetRows.forEach(function (r) { sheetById[r['일정ID']] = r; });
    var fsById = {};
    fsPlans.forEach(function (p) { fsById[p.id] = p; });

    /* 폰 달력에서 지워진 일정은 Firestore에서도 삭제 */
    /* 전에 양쪽에 있던 약속만(앱에서 막 만든 약속은 시트에 아직 없을 뿐이라 지우면 안 됨) */
    var known = fsKnownIds_();
    fsPlans.forEach(function (p) {
      if (!sheetById[p.id] && known[p.id]) fsDel_('plans', p.id);
    });
    /* 폰 달력에서 새로 추가/수정됐거나 달력ID가 채워진 일정 반영 */
    sheetRows.forEach(function (r) {
      var id = r['일정ID'];
      var cur = fsById[id];
      var next = fsPlanOf_(r);
      if (!cur) {
        fsSet_('plans', id, next);
      } else {
        var diffKeys = Object.keys(next).filter(function (k) { return String(cur[k] || '') !== String(next[k] || ''); });
        if (diffKeys.length) fsSet_('plans', id, next, diffKeys);
      }
    });
    /* 이제 시트 약속은 전부 FS에도 있음 + 앱에서 막 만들어 시트에 아직 없는 건 빼고 */
    setProp_(FS_PLAN_IDS_, JSON.stringify(sheetRows.map(function (r) { return r['일정ID']; })));
  } catch (err) { console.log('시트→FS 사후 동기화 실패: ' + err.message); }
}

/* ───────────── 3. 주간 백업 (Firestore 전체 → 드라이브 백업/ JSON) ───────────── */

function fsBackupJson_(folder) {
  try {
    var snap = {};
    ['meta', 'plans', 'diaries', 'photos', 'notes', 'annivs', 'closet', 'outfits'].forEach(function (col) {
      snap[col] = fsList_(col);
    });
    var name = '우리기록장_Firestore_백업_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd_HHmm') + '.json';
    folder.createFile(Utilities.newBlob(JSON.stringify(snap), 'application/json', name));
    var files = [], it = folder.getFiles();
    while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf('Firestore_백업_') > -1) files.push(f); }
    files.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
    for (var i = BACKUP_KEEP_; i < files.length; i++) files[i].setTrashed(true);
  } catch (err) { console.log('FS 백업 실패: ' + err.message); return 'FS 백업 실패: ' + err.message; }
  return '';
}

/* 사진 원본은 FS에만 있음(JSON에 넣으면 50MB 한도) → DB 폴더의 "사진백업"에 아직 없는 것만 한 장씩. 앱에서 지운 사진도 지우지 않고 둠 */
function fsBackupPhotos_(base) {
  try {
    var sub = base.getFoldersByName('사진백업');
    var folder = sub.hasNext() ? sub.next() : base.createFolder('사진백업');
    var have = {}, it = folder.getFiles();
    while (it.hasNext()) have[it.next().getName()] = true;
    var start = Date.now(), saved = 0;
    fsList_('photos').forEach(function (p) {
      /* 한 번에 6분 한도 → 4분 넘으면 나머지는 다음 주에 */
      if (!p.id || have[p.id + '.jpg'] || Date.now() - start > 240000) return;
      var doc = fsGet_('photo_fulls', p.id);
      if (!doc || !doc.dataUrl) return;
      folder.createFile(dataUrlToBlob_(doc.dataUrl, p.id + '.jpg'));
      saved++;
    });
    console.log('사진 백업: 새로 ' + saved + '장');
  } catch (err) { console.log('사진 백업 실패: ' + err.message); return ' / 사진 백업 실패: ' + err.message; }
  return '';
}
