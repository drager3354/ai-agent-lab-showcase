/**
 * Config — 04.프로젝트(우리 기록장) 전용 DB.
 * 스프레드시트 ID / 사진 폴더 ID는 Setup.gs의 setupDatabase()를 한 번 실행하면
 * "스크립트 속성"(이 프로젝트 전용 메모장 같은 곳)에 자동 저장되고, 여기서 꺼내 쓴다.
 */
var CONFIG = {
  TIMEZONE: 'Asia/Seoul',
  SHEETS: {
    PLANS: '일정',
    DIARY: '일기',
    PHOTOS: '사진',
    SETTINGS: '설정',
    NOTES: '소감',
    ANNIV: '기념일',
    CLOSET: '옷장',
    OUTFITS: '착장'
  },
  // 하고싶음 = 날짜 없이 적어두는 "하고 싶은 것"(투두리스트) → 날짜 정하면 예정 → 다녀오면 완료
  PLAN_STATUS: ['하고싶음', '예정', '완료', '취소'],
  PLAN_WHO: ['지니', '보미', '우리'],   // 누구 일정인지 — 달력 색이 갈림(지니 하늘색·보미 연보라·우리 핑크)
  NOTE_MAX: 100, // 한 줄 소감 글자 수
  PROPS: {
    SPREADSHEET_ID: 'SPREADSHEET_ID',
    PHOTO_FOLDER_ID: 'PHOTO_FOLDER_ID',
    USERS: 'USERS' // [{email, name}] — 이 앱을 쓸 수 있는 사람 목록
  },
  MAX_PHOTO_BYTES: 5 * 1024 * 1024 // 줄여서 올리니 보통 0.5MB 이하. 혹시 모를 큰 파일 방어선
};

/** 시트별 컬럼(머리글) 정의 — setupDatabase()가 이대로 시트를 만든다. */
var TABLE_DEFS = {
  '일정': ['일정ID', '날짜', '시간', '제목', '장소', '메모', '상태', '작성자', '등록일시', '수정일시', '누구', '묶음ID', '끝시간', '달력ID'],
  '일기': ['일기ID', '날짜', '제목', '내용', '연결일정ID', '작성자', '등록일시', '수정일시'],
  '사진': ['사진ID', '날짜', '일기ID', '원본파일ID', '썸네일파일ID', '설명', '올린사람', '등록일시'],
  '설정': ['항목', '값'],
  '소감': ['소감ID', '일정ID', '작성자', '내용', '등록일시', '수정일시'],          // 다녀온 약속에 각자 한 줄
  '기념일': ['기념일ID', '이름', '날짜', '매년반복', '작성자', '등록일시', '축하'],  // 생일 등 직접 등록 (매년반복·축하: Y/N, 축하=그날 팝업)
  '옷장': ['옷ID', '이름', '종류', '색상', '세부', '재질', '작성자', '등록일시'],
  '착장': ['착장ID', '날짜', '상의ID', '하의ID', '아우터ID', '신발ID', '메모', '선택자', '등록일시']
};

function getProp_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

// 한 번 요청 안에서 스프레드시트를 여러 번 열면 느려서(시트 4개 읽을 때 4번 열었음), 처음 연 걸 재사용
var SS_ = null;
function getSpreadsheet_() {
  if (SS_) return SS_;
  var id = getProp_(CONFIG.PROPS.SPREADSHEET_ID);
  if (!id) throw new Error('DB가 아직 없습니다. Setup.gs의 setupDatabase()를 먼저 실행하세요.');
  SS_ = SpreadsheetApp.openById(id);
  return SS_;
}

var ENSURED_ = {};   // 이번 실행에서 머리글 확인을 마친 시트 (같은 요청 안에서 반복 확인하지 않게)
function getSheet_(sheetName, skipEnsure) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet && TABLE_DEFS[sheetName]) sheet = createTableSheet_(ss, sheetName);   // 새 기능으로 생긴 시트는 처음 쓸 때 자동 생성
  if (!sheet) throw new Error('시트를 찾을 수 없습니다: ' + sheetName);
  if (TABLE_DEFS[sheetName] && !skipEnsure && !ENSURED_[sheetName]) { ensureTableColumns_(sheet, sheetName); ENSURED_[sheetName] = true; }
  return sheet;
}

/** 기존 DB에 새 기능의 머리글이 없으면, 기존 위치를 건드리지 않고 오른쪽에 추가한다. */
function ensureTableColumns_(sheet, sheetName) {
  var expected = TABLE_DEFS[sheetName];
  var last = sheet.getLastColumn();
  var current = last ? sheet.getRange(1, 1, 1, last).getValues()[0].map(String) : [];
  var missing = expected.filter(function (h) { return current.indexOf(h) < 0; });
  if (!missing.length) return;
  var start = Math.max(last + 1, 1);
  var end = start + missing.length - 1;
  if (end > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), end - sheet.getMaxColumns());
  sheet.getRange(1, start, 1, missing.length).setValues([missing]).setFontWeight('bold');
  sheet.getRange(1, start, sheet.getMaxRows(), missing.length).setNumberFormat('@');
}

/** TABLE_DEFS대로 시트를 만들고 머리글 채우기 (모든 칸 텍스트 서식) */
function createTableSheet_(ss, sheetName) {
  var sheet;
  try { sheet = ss.insertSheet(sheetName); }
  catch (err) { return ss.getSheetByName(sheetName); }   // 두 사람이 동시에 만들려 한 경우: 이미 생긴 걸 사용
  var headers = TABLE_DEFS[sheetName];
  sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).setNumberFormat('@');
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

function getPhotoFolder_() {
  var id = getProp_(CONFIG.PROPS.PHOTO_FOLDER_ID);
  if (!id) throw new Error('사진 폴더가 아직 없습니다. setupDatabase()를 먼저 실행하세요.');
  return DriveApp.getFolderById(id);
}

/** 지금 시각 / 오늘 날짜를 한국 시간 기준 글자로 */
function nowText_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}
function todayText_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/** 겹치지 않는 ID 만들기 (예: PLAN_3f9a1c2b) */
function newId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

/**
 * 시트의 헤더 행을 기준으로 각 행을 객체로 변환한다 (01/02번과 같은 방식).
 * 모든 칸을 "텍스트 서식"으로 만들어두지만, 누가 시트에 직접 입력해서 날짜로 바뀐 칸이 있어도
 * 글자로 되돌려서 화면이 안 깨지게 한다.
 */
function sheetToObjects_(sheetName) {
  var sheet = getSheet_(sheetName, true);
  var values = sheet.getDataRange().getValues();   // 한 번에 전부 읽기
  // 머리글 확인은 읽은 값으로 직접(시트 호출 2번 절약) — 새 칸이 모자랄 때만 보충하고 다시 읽음
  var def = TABLE_DEFS[sheetName];
  if (def && !ENSURED_[sheetName]) {
    var head = (values[0] || []).map(String);
    if (def.some(function (h) { return head.indexOf(h) < 0; })) { ensureTableColumns_(sheet, sheetName); values = sheet.getDataRange().getValues(); }
    ENSURED_[sheetName] = true;
  }
  if (values.length < 2) return [];
  var headers = values[0];
  var rows = values.slice(1);

  return rows
    .map(function (row, idx) {
      var obj = { _row: idx + 2 };
      headers.forEach(function (h, i) {
        if (!h) return;
        var val = row[i];
        if (val instanceof Date) {
          var fmt = h === '시간' ? 'HH:mm' : (/일시$/.test(h) ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
          val = Utilities.formatDate(val, CONFIG.TIMEZONE, fmt);
        }
        obj[h] = val === null || val === undefined ? '' : String(val);
      });
      obj._empty = !row.some(function (cell) { return cell !== '' && cell !== null; });
      return obj;
    })
    .filter(function (obj) { return !obj._empty; })
    .map(function (obj) { delete obj._empty; return obj; });
}

/**
 * 화면을 그리려고 읽을 때만 쓰는 "잠깐 기억해 둔" 읽기 (2026-10-29, 사용자: 실시간 연동 불필요, 껐다 켜면 보이면 됨).
 * 구글 스크립트 캐시에 시트별로 10분 기억. 앱으로 쓰면(append/update/delete) 바로 비워서 쓴 사람·상대 모두 다음 열 때 새 값이 보임.
 * 시트를 구글시트에서 직접 고치면 최대 10분 늦게 보임. 100KB를 넘으면 기억을 못 해서 그냥 매번 읽음(결과는 같음).
 * ⚠ 쓰기 직전 확인(중복 검사·삭제 전 연결 확인 등)은 이걸 쓰지 말고 sheetToObjects_로 직접 읽을 것
 */
var TABLE_CACHE_SEC_ = 600;
function tableCacheKey_(sheetName) { return 'tbl_' + sheetName; }
function dropTableCache_(sheetName) {
  if (sheetName === CONFIG.SHEETS.SETTINGS) SETTINGS_CACHE_ = null;
  try { CacheService.getScriptCache().remove(tableCacheKey_(sheetName)); } catch (err) { /* 못 비워도 최대 10분 뒤 새로고침 */ }
}
function sheetToObjectsCached_(sheetName) {
  var cache = null, key = tableCacheKey_(sheetName);
  try {
    cache = CacheService.getScriptCache();
    var hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  } catch (err) { cache = null; }
  var rows = sheetToObjects_(sheetName);
  try { if (cache) cache.put(key, JSON.stringify(rows), TABLE_CACHE_SEC_); } catch (err) { /* 너무 크면 기억 못 함 */ }
  return rows;
}

/** 헤더 이름 → 칸 번호(1부터) 매핑. 위치가 아니라 이름으로 매칭하기 위함 (CLAUDE.md 규칙) */
function headerMap_(sheet) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var map = {};
  headers.forEach(function (h, i) { if (h) map[h] = i + 1; });
  return { headers: headers, map: map };
}

/**
 * 사용자가 적은 글이 = + - @ 로 시작하면 구글 시트가 수식으로 실행해 버린다 (예: =IMPORTDATA(...)로 시트 내용을 밖으로 보낼 수 있음).
 * 칸에 텍스트 서식(@)을 걸어도 프로그램이 값을 써 넣을 때는 소용없다는 것을 05번 진짜 구글 환경 자가 점검에서 확인함(2026-10-16).
 * 앞에 공백을 하나 붙이면 수식으로 읽히지 않고 화면에서는 보이지 않는다. 글자가 아닌 값(숫자 등)은 그대로.
 */
function safeText_(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@]/.test(v) ? ' ' + v : v;
}

/** 객체 하나를 시트 맨 아래 새 행으로 추가 (헤더 이름 기준, 텍스트 서식 고정) */
function appendObject_(sheetName, obj) {
  dropTableCache_(sheetName);
  var sheet = getSheet_(sheetName);
  var hm = headerMap_(sheet);
  var row = hm.headers.map(function (h) { return obj[h] !== undefined ? safeText_(obj[h]) : ''; });
  var target = sheet.getLastRow() + 1;
  // 시트 기본 크기(1000행)를 넘으면 칸이 없어서 에러 → 모자라면 100행씩 늘림
  if (target > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  var range = sheet.getRange(target, 1, 1, row.length);
  range.setNumberFormat('@'); // 날짜/시간이 구글시트 자동변환으로 바뀌지 않게
  range.setValues([row]);
  dropTableCache_(sheetName);
}

/** 객체 여러 개를 한 번에 맨 아래에 추가 (반복 약속용 — 한 줄씩 쓰면 느림). 기존 칸은 건드리지 않고 새 행만 씀 */
function appendObjects_(sheetName, objs) {
  if (!objs.length) return;
  dropTableCache_(sheetName);
  var sheet = getSheet_(sheetName);
  var hm = headerMap_(sheet);
  var rows = objs.map(function (obj) {
    return hm.headers.map(function (h) { return obj[h] !== undefined ? safeText_(obj[h]) : ''; });
  });
  var target = sheet.getLastRow() + 1;
  var last = target + rows.length - 1;
  if (last > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), last - sheet.getMaxRows() + 100);
  var range = sheet.getRange(target, 1, rows.length, rows[0].length);
  range.setNumberFormat('@');
  range.setValues(rows);
  dropTableCache_(sheetName);
}

/** ID 컬럼 값이 id인 행을 찾아 patch에 있는 칸만 수정. 못 찾으면 에러 */
function updateById_(sheetName, idHeader, id, patch) {
  dropTableCache_(sheetName);
  var sheet = getSheet_(sheetName);
  var hm = headerMap_(sheet);
  var rowNum = findRowById_(sheet, hm, idHeader, id);
  Object.keys(patch).forEach(function (h) {
    if (!hm.map[h]) return; // 시트에 없는 컬럼은 무시
    var cell = sheet.getRange(rowNum, hm.map[h]);
    cell.setNumberFormat('@');
    cell.setValue(safeText_(patch[h]));
  });
  dropTableCache_(sheetName);
}

function deleteById_(sheetName, idHeader, id) {
  dropTableCache_(sheetName);
  var sheet = getSheet_(sheetName);
  var hm = headerMap_(sheet);
  sheet.deleteRow(findRowById_(sheet, hm, idHeader, id));
  dropTableCache_(sheetName);
}

/**
 * 여러 줄을 ID로 한 번에 지움: ID 칸을 한 번만 읽고 아래 줄부터, 이어진 줄은 묶어서(12-01 점검: 묶음 지우기가 줄마다 시트를 읽음).
 * 이미 없는 ID는 건너뜀(지우려던 게 없으니 목적은 이룸)
 */
function deleteByIds_(sheetName, idHeader, ids) {
  if (!ids.length) return;
  dropTableCache_(sheetName);
  var sheet = getSheet_(sheetName), col = headerMap_(sheet).map[idHeader], lastRow = sheet.getLastRow(), want = {}, rows = [];
  if (!col) throw new Error('컬럼이 없습니다: ' + idHeader);
  ids.forEach(function (id) { want[String(id)] = true; });
  if (lastRow >= 2) sheet.getRange(2, col, lastRow - 1, 1).getValues().forEach(function (v, i) { if (want[String(v[0])]) rows.push(i + 2); });
  for (var i = rows.length - 1; i >= 0; i--) {
    var end = rows[i];
    while (i > 0 && rows[i - 1] === rows[i] - 1) i--;
    sheet.deleteRows(rows[i], end - rows[i] + 1);
  }
  dropTableCache_(sheetName);
}

function findRowById_(sheet, hm, idHeader, id) {
  var col = hm.map[idHeader];
  if (!col) throw new Error('컬럼이 없습니다: ' + idHeader);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error('데이터를 찾을 수 없습니다: ' + id);
  var ids = sheet.getRange(2, col, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  throw new Error('데이터를 찾을 수 없습니다: ' + id);
}

/** 설정 시트(항목/값)를 {항목: 값} 객체로 */
var SETTINGS_CACHE_ = null;   // 이번 실행 안에서만 기억(첫 화면이 홈·달력·목록을 만들며 설정을 세 번 읽던 것). 설정 시트를 쓰면 비움
function getSettings_() {
  if (!SETTINGS_CACHE_) {
    SETTINGS_CACHE_ = {};
    sheetToObjectsCached_(CONFIG.SHEETS.SETTINGS).forEach(function (r) { SETTINGS_CACHE_[r['항목']] = r['값']; });
  }
  var out = {};
  Object.keys(SETTINGS_CACHE_).forEach(function (k) { out[k] = SETTINGS_CACHE_[k]; });
  return out;
}

function setSetting_(key, value) {
  var rows = sheetToObjects_(CONFIG.SHEETS.SETTINGS);
  var exists = rows.some(function (r) { return r['항목'] === key; });
  if (exists) updateById_(CONFIG.SHEETS.SETTINGS, '항목', key, { '값': value });
  else appendObject_(CONFIG.SHEETS.SETTINGS, { '항목': key, '값': value });
}
