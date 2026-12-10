/**
 * 처음 한 번만 실행하는 준비 함수들 (Apps Script 편집기에서 함수 선택 → ▶ 실행)
 *
 * 1) setupDatabase() — 드라이브에 폴더 + 스프레드시트(DB) + 사진 폴더를 만들고,
 *                      그 ID를 스크립트 속성에 저장. 실행한 사람(나)을 사용자 목록에 등록.
 * 2) registerUsers()  — 아래 SETUP_USERS에 적힌 사람들을 "이 앱을 쓸 수 있는 사람"으로 등록하고,
 *                      DB/사진 폴더를 그 사람과 공유 (봄이 이메일 받은 뒤 실행)
 */

// 앱을 쓸 사람 목록 — 이메일과 화면에 보일 이름. 봄이 이메일 받으면 여기 채우고 registerUsers() 실행
var SETUP_USERS = [
  // { email: 'hera1667@gmail.com', name: '이름' },
  // { email: '봄이이메일@gmail.com', name: '봄이' }
];

function setupDatabase() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(CONFIG.PROPS.SPREADSHEET_ID)) {
    // 실수로 두 번 실행해서 DB가 두 개 생기는 걸 막기
    throw new Error('이미 DB가 있습니다: https://docs.google.com/spreadsheets/d/' +
      props.getProperty(CONFIG.PROPS.SPREADSHEET_ID) + ' (새로 만들려면 스크립트 속성을 먼저 지우세요)');
  }

  // 1) 드라이브에 프로젝트 폴더 + 그 안에 사진 폴더
  var folder = DriveApp.createFolder('04.프로젝트_기록장_DB');
  var photoFolder = folder.createFolder('사진');

  // 2) 스프레드시트 만들고 프로젝트 폴더 안으로 옮기기
  var ss = SpreadsheetApp.create('기록장_DB');
  DriveApp.getFileById(ss.getId()).moveTo(folder);

  // 3) 시트(탭) 만들기 — 기본 "시트1"은 첫 번째 테이블 이름으로 바꿔서 재사용
  Object.keys(TABLE_DEFS).forEach(function (sheetName, i) {
    var sheet = i === 0 ? ss.getSheets()[0].setName(sheetName) : ss.insertSheet(sheetName);
    var headers = TABLE_DEFS[sheetName];
    // 모든 칸을 텍스트 서식으로 — "2026-10-16"이 날짜로, "14:00"이 1899년 시간으로 자동 변환되는 것 방지
    sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).setNumberFormat('@');
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  });

  // 4) 기본 설정값
  var settings = ss.getSheetByName(CONFIG.SHEETS.SETTINGS);
  settings.getRange(2, 1, 2, 2).setValues([['처음만난날', ''], ['커버사진ID', '']]);

  // 5) ID 저장 + 실행한 사람(나)을 첫 사용자로 등록
  var me = Session.getEffectiveUser().getEmail();
  props.setProperty(CONFIG.PROPS.SPREADSHEET_ID, ss.getId());
  props.setProperty(CONFIG.PROPS.PHOTO_FOLDER_ID, photoFolder.getId());
  props.setProperty(CONFIG.PROPS.USERS, JSON.stringify([{ email: me, name: '나' }]));

  Logger.log('폴더: ' + folder.getUrl());
  Logger.log('스프레드시트: ' + ss.getUrl());
  Logger.log('등록된 사용자: ' + me);
}

/**
 * 이미 만들어진 드라이브 폴더·스프레드시트·이 스크립트 프로젝트의 이름과
 * 설정 시트의 항목 이름을 지금 이름 규칙으로 맞춘다. (한 번만 실행, 여러 번 실행해도 안전)
 */
function renameToCurrentNames() {
  var ssFile = DriveApp.getFileById(getProp_(CONFIG.PROPS.SPREADSHEET_ID));
  ssFile.setName('기록장_DB');
  var parents = getPhotoFolder_().getParents();
  if (parents.hasNext()) parents.next().setName('04.프로젝트_기록장_DB');
  try { DriveApp.getFileById(ScriptApp.getScriptId()).setName('04.프로젝트 기록장'); } catch (err) { Logger.log('스크립트 이름은 직접 바꿔주세요: ' + err); }

  // 설정 시트: 예전 이름의 날짜 항목(…날짜)이 있으면 '처음만난날'로 이름만 바꿈 (값은 그대로)
  // 이미 '처음만난날'이 따로 생겨 있으면(설정 화면에서 먼저 저장한 경우) 예전 항목 행은 지움
  var rows = sheetToObjects_(CONFIG.SHEETS.SETTINGS);
  var hasNew = rows.some(function (r) { return r['항목'] === '처음만난날'; });
  var oldDate = rows.filter(function (r) { return /날짜$/.test(r['항목']); })[0];
  if (oldDate && !hasNew) updateById_(CONFIG.SHEETS.SETTINGS, '항목', oldDate['항목'], { '항목': '처음만난날' });
  if (oldDate && hasNew) deleteById_(CONFIG.SHEETS.SETTINGS, '항목', oldDate['항목']);
  Logger.log('이름 정리 완료');
}

function registerUsers() {
  if (!SETUP_USERS.length) throw new Error('Setup.gs 맨 위 SETUP_USERS에 이메일/이름을 먼저 적어주세요.');

  // 이미 등록된 사람은 앱 설정에서 직접 바꾼 이름을 그대로 유지 (새로 등록하는 사람만 여기 이름 사용)
  var existing = {};
  getUsers_().forEach(function (u) { existing[String(u.email).toLowerCase()] = u.name; });
  var users = SETUP_USERS.map(function (u) {
    if (!u.email || !u.name) throw new Error('이메일과 이름을 둘 다 적어주세요: ' + JSON.stringify(u));
    var email = String(u.email).trim().toLowerCase();
    return { email: email, name: existing[email] || String(u.name).trim() };
  });

  // 주인(나)이 목록에서 빠지면 나도 앱에 못 들어가게 되니 막기
  var me = Session.getEffectiveUser().getEmail().toLowerCase();
  if (!users.some(function (u) { return u.email === me; })) {
    throw new Error('SETUP_USERS에 본인 이메일(' + me + ')도 꼭 넣어주세요.');
  }

  // DB와 사진 폴더를 각 사용자와 공유 (편집 권한) — 이 앱은 "접속한 사람 권한"으로 돌아가서 필요함
  // DriveApp.addEditor()는 상대에게 "공유했습니다" 알림 메일을 자동으로 보내서, Drive 고급 서비스로 알림 없이 공유
  var targets = [getProp_(CONFIG.PROPS.SPREADSHEET_ID), getProp_(CONFIG.PROPS.PHOTO_FOLDER_ID)];
  users.forEach(function (u) {
    if (u.email === me) return; // 주인은 이미 권한 있음
    targets.forEach(function (fileId) {
      Drive.Permissions.create({ role: 'writer', type: 'user', emailAddress: u.email }, fileId, { sendNotificationEmail: false });
    });
  });

  PropertiesService.getScriptProperties().setProperty(CONFIG.PROPS.USERS, JSON.stringify(users));
  Logger.log('등록 완료: ' + users.map(function (u) { return u.name + '(' + u.email + ')'; }).join(', '));
}

/**
 * 11~12월 일정 한 번에 넣기 (2026-10-28, 주인(지니) 계정으로 편집기에서 실행)
 * 1) previewNovDecPlans() — 시트에 아무것도 안 쓰고 "몇 개 넣고 몇 개 건너뛰는지"만 로그에 보여 줌 (먼저 이것부터)
 * 2) addNovDecPlans()     — 실제로 넣음. 기존 약속은 읽기만 하고 고치지 않음(덧붙이기만), 알림은 보미에게 요약 1번만.
 *    같은 날 같은 제목이 이미 있으면 건너뛰므로 두 번 실행해도 겹치지 않음.
 *    보미와 같이 하는 일정(skipOthers)은 그날 보미가 쓴 약속이 하나라도 있으면 제목이 달라도 건너뜀(보미가 이미 적은 것으로 봄)
 */
var NOVDEC_PLANS_ = [
  { title: '양꼬치 사자모임', who: '우리', skipOthers: true, from: '2026-11-01' },
  { title: '과외', time: '17:30', memo: '시간 변경될 수 있음', who: '지니', from: '2026-11-02', to: '2026-12-31', weekdays: [1, 5] },
  { title: '수업', time: '19:55', place: '이공관 304호', end: '22:10', memo: 'AI융합응용연구 1', who: '지니', from: '2026-11-05', to: '2026-12-17', weekdays: [4] },
  { title: '치과 (사랑니 왼쪽 아래 발치)', time: '14:00', memo: '14~15시', who: '지니', from: '2026-11-10' },
  { title: '보미·친구들과 이천', who: '보미', skipOthers: true, from: '2026-11-15' },
  { title: '교회 연합 모임', who: '지니', from: '2026-11-22' },
  { title: '사자 독서모임', who: '우리', skipOthers: true, from: '2026-11-29' },
  { title: '과외', memo: '수학 시험 전날 · 날짜 미정(대략 둘째 주 수요일)', who: '지니', from: '2026-12-09' },
  { title: '지니 아빠 생일', who: '지니', from: '2026-12-22' }   // 기념일이 아니라 달력 약속으로(사용자 정정 10-28)
];

function previewNovDecPlans() { novDecRun_(true); }
function addNovDecPlans() { novDecRun_(false); }

function novDecRun_(dryRun) {
  var me = requireUser_(), total = [], report = [];
  NOVDEC_PLANS_.forEach(function (it) {
    var dates = it.to ? expandDates_(it.from, 'weekly', it.weekdays, it.to) : [it.from];
    var fields = { '시간': it.time || '', '끝시간': it.end || '', '제목': it.title, '장소': it.place || '', '메모': it.memo || '', '상태': '예정', '누구': it.who };
    var r = withLock_(function () { return addPlanRows_(fields, dates, me.name, { skipOthers: !!it.skipOthers, dryRun: dryRun }); });
    total = total.concat(r.added);
    report.push(it.title + ': 넣음 ' + r.added.length + '개' + (r.skipped.length ? ' / 건너뜀 ' + r.skipped.length + '개(' + r.skipped.join(',') + ')' : ''));
  });
  if (!dryRun && total.length) {
    notifyOthers_(me, nameGa_(me.name) + ' 11~12월 일정을 넣었어요', '새 약속 ' + total.length + '개 · 달력에서 확인해 보세요', '');
  }
  var out = (dryRun ? '[미리보기: 아무것도 안 씀] ' : '[실제로 넣음] ') + '약속 합계 ' + total.length + '개\n' + report.join('\n');
  Logger.log(out);
  return out;
}
