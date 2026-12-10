/**
 * DB 자동 백업 (2026-10-23). 실제 기록이 들어 있어서 일주일에 한 번 사본을 만들어 둠.
 * 주인이 앱을 열면 ensureBackupTrigger_가 자동 예약(매주 월 새벽). 안 되면 편집기에서 installBackupTrigger() 실행.
 * 지금 바로 한 번 만들려면 backupDb()를 실행. 사본은 DB 파일과 같은 폴더의 "백업" 폴더에 생기고 최근 8개만 남김.
 * (04는 로그인 앱이라 AI가 웹 주소로 못 부름 → 웹 주소 대신 시간 트리거가 주인 계정으로 실행)
 */
var BACKUP_KEEP_ = 8;

function backupDb() {
  var id = getProp_(CONFIG.PROPS.SPREADSHEET_ID);
  if (!id) throw new Error('백업할 DB가 아직 없어요.');
  var file = DriveApp.getFileById(id);
  var parents = file.getParents();
  var base = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  var sub = base.getFoldersByName('백업');
  var folder = sub.hasNext() ? sub.next() : base.createFolder('백업');
  var name = file.getName() + '_백업_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd_HHmm');
  var copy = file.makeCopy(name, folder);
  var fsErr = typeof fsBackupJson_ === 'function' ? fsBackupJson_(folder) : '';
  if (typeof fsBackupPhotos_ === 'function') fsErr += fsBackupPhotos_(base);
  // 오래된 사본 지우기(이름에 날짜가 있어 이름순 = 날짜순)
  var names = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf('_백업_') > -1 && f.getName().indexOf('Firestore_백업_') < 0) names.push(f); }
  names.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
  for (var i = BACKUP_KEEP_; i < names.length; i++) names[i].setTrashed(true);
  var result = '백업 완료: ' + name + ' (보관 ' + Math.min(names.length, BACKUP_KEEP_) + '개) ' + copy.getUrl();
  console.log(result);
  /* 시트 사본은 이미 남겼고, 파이어베이스 쪽이 실패했으면 트리거를 실패로 끝내 구글 실패 메일이 오게 함(12-07 조용히 빠짐) */
  if (fsErr) {
    /* 주인이 메일을 잘 안 봄(12-08) → 주인 폰에도 기록장 알림. FS 자체가 막혔으면 이건 못 가고 메일만 감 */
    try {
      var qid = 'BACKUPFAIL_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd');
      fsSet_('push_queue', qid, { id: qid, emails: [Session.getEffectiveUser().getEmail()], title: '우리 기록장 백업 실패', body: String(fsErr).slice(0, 120) });
    } catch (e) { console.log('백업 실패 알림 못 보냄: ' + e.message); }
    throw new Error(fsErr);
  }
  return result;
}

function installBackupTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backupDb') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupDb').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).create();
  console.log('매주 월요일 새벽 4시 백업 예약 완료');
}

/** 앱을 열 때마다 불림: DB 주인이 열었고 예약이 없으면 자동으로 예약(편집기 실행 불필요). 실패해도 화면엔 영향 없음 */
function ensureBackupTrigger_() {
  /* 6시간에 한 번만(12-01 점검): 전엔 앱을 열 때마다 드라이브 주인 확인 + 트리거 목록 조회를 하고 나서야 화면을 보냄 */
  var cache = CacheService.getUserCache();
  if (cache.get('setupChecked')) return;
  try {
    var me = String(Session.getActiveUser().getEmail() || '').toLowerCase();
    var owner = DriveApp.getFileById(getProp_(CONFIG.PROPS.SPREADSHEET_ID)).getOwner();
    if (!me || !owner || String(owner.getEmail()).toLowerCase() !== me) { cache.put('setupChecked', '1', 21600); return; }
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'backupDb'; });
    if (!has) installBackupTrigger();
    ensurePushTrigger_(me);                                 // 새 글 알림 1분 예약(Push.gs)
    /* 폰 달력 "우리 기록장" 만들기·공유·1분 맞추기 예약(Calendar.gs) */
    ensureSharedCalendar_(me);
    cache.put('setupChecked', '1', 21600);                  // 실패하면 안 적어서 다음에 열 때 다시
  } catch (err) { /* 권한이 아직 없으면 조용히 넘어감 */ }
}
