/**
 * 배포 전 빠른 핵심 점검 — 편집기에서 selfTest 선택 → ▶ 실행.
 *
 * 실제 드라이브 사진 파일과 대표 사진은 건드리지 않는다. 일정·일기·하고 싶은 것·다녀온 기록·소감·기념일의
 * 핵심 흐름만 확인해, 평소 배포 전에는 이 함수만 실행한다.
 * 사진/대표 사진까지 실제 파일로 확인해야 할 때만 fullTest를 따로 실행한다.
 */
function selfTest() {
  var date = todayText_();
  var log = function (msg) { Logger.log('✔ ' + msg); };
  var assert = function (cond, msg) { if (!cond) throw new Error('✘ 실패: ' + msg); log(msg); };

  // 이전에 중간에 멈춰 남은 테스트 행을 먼저, 이번 테스트 행을 끝에 정리한다.
  cleanupTestLeftovers_();
  try {
    var plan = api_savePlan({ date: date, time: '14:00', title: '[테스트] 약속', place: '테스트 장소' });
    assert(plan.id, '일정 추가');

    var diary = api_saveDiary({ date: date, title: '[테스트] 일기', content: '내용', planId: plan.id });
    var all = loadAll_();
    var savedPlan = all.plans.filter(function (p) { return p.id === plan.id; })[0];
    assert(savedPlan && savedPlan.date === date && savedPlan.time === '14:00' && savedPlan.status === '완료', '일정 날짜·시간 저장 + 일기 연결 완료');
    assert(all.diaries.some(function (d) { return d.id === diary.id && d.planId === plan.id; }), '일기 추가');

    var wish = api_savePlan({ title: '[테스트] 하고 싶은 것' });
    api_savePlan({ id: wish.id, title: '[테스트] 하고 싶은 것', date: date, status: '하고싶음' });
    var visit = api_recordVisit({ planId: wish.id, note: '맛있었다', withDiary: true });
    var plans = buildPlans_(loadAll_());
    var doneWish = plans.filter(function (p) { return p.id === wish.id; })[0];
    assert(doneWish && doneWish.status === '완료' && doneWish.notes.length === 1 && doneWish.notes[0].text === '맛있었다' && visit.diaryId, '하고 싶은 것 → 예정 → 다녀온 기록 + 한 줄 소감');

    var anniv = api_saveAnniv({ name: '[테스트] 생일', date: date, yearly: true });
    assert(anniv.id && annivList_().some(function (a) { return a.id === anniv.id && a.yearly; }), '기념일 등록');
    api_deleteAnniv(anniv.id);
    assert(!annivList_().some(function (a) { return a.id === anniv.id; }), '기념일 삭제');

    var boot = buildHome_(requireUser_(), loadAll_());
    assert(boot && boot.me && Array.isArray(boot.upcoming), '첫 화면 데이터 만들기');
    Logger.log('🎉 빠른 핵심 점검 통과');
  } finally {
    cleanupTestLeftovers_();
  }
}
/**
 * 사진·대표 사진 전체 점검 — 편집기에서 fullTest 선택 → ▶ 실행 → 실행 로그 확인
 * 일정 → 일기(일정 연결) → 사진 업로드 → 조회 → 삭제까지 한 바퀴 돌고, 만든 건 전부 지운다.
 * (setupDatabase()를 먼저 실행해둔 상태여야 함)
 */
function fullTest() {
  var date = todayText_();
  var log = function (msg) { Logger.log('✔ ' + msg); };
  var assert = function (cond, msg) { if (!cond) throw new Error('✘ 실패: ' + msg); log(msg); };

  // 지난번에 중간에 멈춘 점검이 남긴 [테스트] 데이터부터 정리 + 진짜 대표 사진은 점검 중에 절대 안 지우게 보호
  cleanupTestLeftovers_();
  var origCover = getSettings_()['커버사진ID'] || '';
  PROTECT_COVER_ = origCover;

  // 1×1 크기 아주 작은 테스트용 이미지
  var tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

  var plan = api_savePlan({ date: date, time: '14:00', title: '[테스트] 약속', place: '테스트 장소', memo: '' });
  assert(plan.id, '일정 추가');

  var planRow = api_getPlans().filter(function (p) { return p.id === plan.id; })[0];
  assert(planRow && planRow.time === '14:00' && planRow.date === date, '일정 날짜/시간이 글자 그대로 저장됨 (자동 변환 없음)');

  var diary = api_saveDiary({ date: date, title: '[테스트] 일기', content: '내용', planId: plan.id });
  assert(diary.id, '일기 추가 (일정 연결)');
  planRow = api_getPlans().filter(function (p) { return p.id === plan.id; })[0];
  assert(planRow.status === '완료' && planRow.diaryId === diary.id, '일기 쓰면 일정이 완료로 바뀜');

  var photo = api_uploadPhoto({ date: date, diaryId: diary.id, caption: '테스트', full: tinyPng, thumb: tinyPng });
  assert(photo.id, '사진 업로드');

  var month = api_getMonth(date.slice(0, 7));
  assert(month.plans.length >= 1 && month.photos.length >= 1, '월 조회에 일정/사진 포함');

  var day = api_getDay(date);
  var d = day.diaries.filter(function (x) { return x.id === diary.id; })[0];
  assert(d && d.photos.length === 1, '하루 조회에 일기 + 사진 묶여서 나옴');

  var thumbs = api_getThumbs([photo.id]);
  assert(String(thumbs[photo.id] || '').indexOf('data:image/') === 0, '썸네일 꺼내오기');
  assert(api_getPhoto(photo.id).indexOf('data:image/') === 0, '큰 사진 꺼내오기');
  assert(Object.keys(api_getThumbs(['없는ID'])).length === 0, '없는 사진 요청은 빈 결과 (에러 안 남)');

  api_saveSettings({ coverPhotoId: photo.id });
  assert(api_getHome().coverPhotoId === photo.id, '대표 사진 설정');

  // 홈에서 바로 대표 사진 올리기 — 캘린더엔 안 섞이고, 바꾸면 예전 대표 전용 사진은 정리돼야 함
  var c1 = api_uploadCover({ full: tinyPng, thumb: tinyPng });
  assert(api_getHome().coverPhotoId === c1.id, '대표 사진 바로 올리기');
  assert(!api_getMonth(date.slice(0, 7)).photos.some(function (p) { return p.id === c1.id; }), '대표 전용 사진은 캘린더에 안 보임');
  var c2 = api_uploadCover({ full: tinyPng, thumb: tinyPng });
  var photoIds = sheetToObjects_(CONFIG.SHEETS.PHOTOS).map(function (r) { return r['사진ID']; });
  assert(api_getHome().coverPhotoId === c2.id && photoIds.indexOf(c1.id) < 0, '대표 사진 바꾸면 예전 대표 전용 사진은 정리됨');
  api_deletePhoto(c2.id);
  var c3 = api_uploadCover({ full: tinyPng, thumb: tinyPng });
  api_saveSettings({ coverPhotoId: photo.id });            // 사진 크게 보기의 "대표 사진으로"와 같은 경로
  assert(!sheetToObjects_(CONFIG.SHEETS.PHOTOS).some(function (r) { return r['사진ID'] === c3.id; }), '다른 사진을 대표로 정하면 예전 대표 전용 사진은 정리됨');
  var c4 = api_uploadCover({ full: tinyPng, thumb: tinyPng });
  api_saveSettings({ coverPhotoId: '' });                  // "대표 사진 내리기"
  assert(!sheetToObjects_(CONFIG.SHEETS.PHOTOS).some(function (r) { return r['사진ID'] === c4.id; }), '대표 사진을 내리면 대표 전용 사진은 정리됨');
  api_saveSettings({ coverPhotoId: photo.id });

  // 일기의 연결 약속을 바꾸면 예전 약속은 다시 '예정'으로
  var plan2 = api_savePlan({ date: date, title: '[테스트] 약속2' });
  api_saveDiary({ id: diary.id, date: date, title: '[테스트] 일기', content: '내용', planId: plan2.id });
  var ps = api_getPlans();
  var p1 = ps.filter(function (p) { return p.id === plan.id; })[0];
  var p2 = ps.filter(function (p) { return p.id === plan2.id; })[0];
  assert(p1.status === '예정' && p2.status === '완료', '일기의 연결 약속을 바꾸면 예전 약속은 예정으로 돌아감');
  api_deletePlan(plan2.id);

  var boot = buildHome_(requireUser_(), loadAll_());
  assert(boot && boot.me && boot.coverPhotoId === photo.id, '첫 화면에 같이 보낼 홈 데이터 만들기');

  // v2: 하고 싶은 것(날짜 없음) → 날짜 넣으면 예정 → 다녀온 기록(완료 + 한 줄 소감 + 일기)
  var findPlan = function (id) { return api_getPlans().filter(function (p) { return p.id === id; })[0]; };
  var wish = api_savePlan({ title: '[테스트] 하고 싶은 것' });
  var w = findPlan(wish.id);
  assert(w.status === '하고싶음' && !w.date, '날짜 없이 저장하면 "하고 싶은 것"');
  api_savePlan({ id: wish.id, title: '[테스트] 하고 싶은 것', date: date, status: '하고싶음' });
  w = findPlan(wish.id);
  assert(w.status === '예정' && w.date === date, '하고 싶은 것에 날짜를 넣으면 예정 약속이 됨');
  var rv = api_recordVisit({ planId: wish.id, note: '맛있었다', withDiary: true });
  w = findPlan(wish.id);
  assert(w.status === '완료' && w.notes.length === 1 && w.notes[0].text === '맛있었다' && rv.diaryId, '다녀온 기록: 완료 + 한 줄 소감 + 일기');
  api_saveNote(wish.id, '다시 가자');
  w = findPlan(wish.id);
  assert(w.notes.length === 1 && w.notes[0].text === '다시 가자', '소감은 한 사람당 하나 (고치면 바뀜)');
  api_saveNote(wish.id, '');
  assert(findPlan(wish.id).notes.length === 0, '소감 지우기');
  api_deleteDiary(rv.diaryId);
  api_deletePlan(wish.id);

  // 반복·기간 약속 (2026-10-28): 날짜마다 한 줄 + 같은 묶음ID, 중복은 건너뜀, 묶음 삭제는 다녀온 날을 남김
  var end6 = shiftDate_(date, 0, 0, 6);
  assert(expandDates_('2026-11-02', 'weekly', [1, 5], '2026-12-31').length === 17, '반복 날짜 펼치기: 월·금 11/02~12/31 = 17개');
  assert(expandDates_('2026-11-05', 'daily', [], '2026-11-07').join() === '2026-11-05,2026-11-06,2026-11-07', '반복 날짜 펼치기: 기간(매일)');
  var tooMany = false; try { expandDates_('2026-01-01', 'daily', [], '2026-12-31'); } catch (e) { tooMany = true; }
  assert(tooMany, '반복이 120개를 넘으면 거절');
  var rp = api_savePlan({ date: date, title: '[테스트] 반복', repeat: 'daily', endDate: end6 });
  assert(rp.count === 7 && rp.skipped === 0, '기간 약속: 7일치가 한 번에 저장됨');
  var grp = api_getPlans().filter(function (p) { return p.title === '[테스트] 반복'; });
  assert(grp.length === 7 && grp[0].groupId && grp.every(function (p) { return p.groupId === grp[0].groupId; }), '반복 약속은 같은 묶음ID');
  var rp2 = api_savePlan({ date: date, title: '[테스트] 반복', repeat: 'daily', endDate: shiftDate_(date, 0, 0, 8) });
  assert(rp2.count === 2 && rp2.skipped === 7, '이미 있는 날은 건너뛰고 새 날만 저장');
  api_recordVisit({ planId: grp[0].id, note: '다녀옴', withDiary: false });
  var del = api_deletePlan(grp[1].id, 'group');
  var left = api_getPlans().filter(function (p) { return p.title === '[테스트] 반복'; });
  assert(del.kept === 1 && left.length === 3 && left.some(function (p) { return p.id === grp[0].id; }), '묶음 전부 삭제: 다녀온 약속은 남기고 그 묶음의 나머지만 지움(다른 묶음 2개는 그대로)');
  var other = api_savePlan({ date: date, title: '[테스트] 단독' });
  api_deletePlan(grp[0].id, 'group');
  assert(api_getPlans().some(function (p) { return p.id === other.id; }) && api_getPlans().filter(function (p) { return p.title === '[테스트] 반복'; }).length === 2, '묶음 삭제가 다른 묶음·단독 약속을 안 건드림');
  var rest = api_getPlans().filter(function (p) { return p.title === '[테스트] 반복'; });
  api_deletePlan(rest[0].id, 'group');
  api_deletePlan(other.id);

  // 기념일 등록/삭제
  var an = api_saveAnniv({ name: '[테스트] 생일', date: date, yearly: true });
  assert(api_getHome().annivs.some(function (a) { return a.id === an.id && a.yearly; }), '기념일 등록');
  api_deleteAnniv(an.id);
  assert(!api_getHome().annivs.some(function (a) { return a.id === an.id; }), '기념일 삭제');

  // 그때 오늘: 1주 전 같은 날 기록이 홈에 다시 뜸
  var weekAgo = shiftDate_(date, 0, 0, -7);
  var old = api_saveDiary({ date: weekAgo, title: '[테스트] 지난주' });
  assert(buildHome_(requireUser_(), loadAll_()).memories.some(function (m) { return m.label === '1주 전 오늘' && m.date === weekAgo; }), '그때 오늘 (1주 전 기록)');
  api_deleteDiary(old.id);

  // 정리 — 일기 삭제 시 사진은 남고, 사진 삭제 시 대표사진 설정도 비워져야 함
  api_deleteDiary(diary.id);
  day = api_getDay(date);
  assert(day.loosePhotos.some(function (p) { return p.id === photo.id; }), '일기 지워도 사진은 그날에 남음');
  api_deletePhoto(photo.id);
  assert(api_getHome().coverPhotoId === '', '사진 지우면 대표 사진 설정도 비워짐');
  api_deletePlan(plan.id);
  assert(!api_getPlans().some(function (p) { return p.id === plan.id; }), '일정 삭제');

  setSetting_('커버사진ID', origCover);              // 원래 대표 사진으로 되돌리기
  PROTECT_COVER_ = '';
  Logger.log('🎉 전체 통과');
}

/** [테스트]로 시작하는 약속·일기, 설명이 '테스트'인 사진을 지움 (점검이 중간에 멈춰 남은 것 청소) */
function cleanupTestLeftovers_() {
  withLock_(function () {
    var cover = getSettings_()['커버사진ID'];
    sheetToObjects_(CONFIG.SHEETS.PHOTOS).forEach(function (r) {
      if (r['설명'] !== '테스트') return;
      trashPhotoFiles_(r); deleteById_(CONFIG.SHEETS.PHOTOS, '사진ID', r['사진ID']);
      if (cover === r['사진ID']) setSetting_('커버사진ID', '');
    });
    [[CONFIG.SHEETS.DIARY, '일기ID'], [CONFIG.SHEETS.PLANS, '일정ID']].forEach(function (pair) {
      sheetToObjects_(pair[0]).forEach(function (r) {
        if (String(r['제목']).indexOf('[테스트]') === 0) deleteById_(pair[0], pair[1], r[pair[1]]);
      });
    });
    sheetToObjects_(CONFIG.SHEETS.ANNIV).forEach(function (r) {
      if (String(r['이름']).indexOf('[테스트]') === 0) deleteById_(CONFIG.SHEETS.ANNIV, '기념일ID', r['기념일ID']);
    });
  });
}
