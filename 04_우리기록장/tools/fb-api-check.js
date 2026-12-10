#!/usr/bin/env node
'use strict';
// web/fb-api.js 단위 테스트 — 모든 api_* 함수 25종이 Code.gs와 동일하게 동작·검증하는지 확인
const assert = require('assert');
const path = require('path');
const fb = require(path.join(__dirname, '..', 'web', 'fb-api.js'));

function makeMemStore() {
  const cols = {};
  const clone = v => JSON.parse(JSON.stringify(v));
  return {
    _cols: cols,
    async list(col) { return Object.values(cols[col] || {}).map(clone); },
    async get(col, id) { return cols[col] && cols[col][id] ? clone(cols[col][id]) : null; },
    async set(col, id, data, merge) {
      cols[col] = cols[col] || {};
      cols[col][id] = merge && cols[col][id] ? Object.assign({}, cols[col][id], clone(data)) : clone(data);
    },
    async del(col, id) { if (cols[col]) delete cols[col][id]; }
  };
}

async function main() {
  const store = makeMemStore();
  await store.set('meta', 'config', {
    users: [{ email: 'jin@test.com', name: '지니' }, { email: 'bomi@test.com', name: '봄이' }],
    startDate: '2024-01-23',
    coverPhotoId: ''
  });
  const me = { email: 'jin@test.com', name: '지니' };
  const api = fb.createApi(store, () => me);

  // 1. 홈 기본 조회
  const home0 = await api.api_getHome();
  assert.strictEqual(home0.me.name, '지니');
  assert.deepStrictEqual(home0.users, ['지니', '봄이']);
  assert.strictEqual(home0.startDate, '2024-01-23');

  // 2. 약속 추가 + 유효성 검사 (없는 날짜·역전 시간 차단)
  await assert.rejects(() => api.api_savePlan({ title: '' }), /무엇을 하는지/);
  await assert.rejects(() => api.api_savePlan({ title: '테스트', date: '2026-02-30' }), /달력에 없는 날/);
  await assert.rejects(() => api.api_savePlan({ title: '테스트', date: '2026-12-10', time: '15:00', endTime: '14:00' }), /시작 시간보다 뒤/);

  const p1 = await api.api_savePlan({ title: '강남 저녁', date: '2026-12-10', time: '18:00', endTime: '20:00', place: '강남역', who: '우리' });
  assert(p1.id.startsWith('PLAN_'));

  // 3. 반복 약속 + 중복 건너뛰기 + 묶음 삭제(완료 보존)
  const rep = await api.api_savePlan({ title: '과외', date: '2026-12-10', repeat: 'daily', endDate: '2026-12-12', who: '지니' });
  assert.strictEqual(rep.count, 3);
  const repDup = await api.api_savePlan({ title: '과외', date: '2026-12-10', repeat: 'daily', endDate: '2026-12-12', who: '지니' });
  assert.strictEqual(repDup.count, 0);
  assert.strictEqual(repDup.skipped, 3);

  const month = await api.api_getMonth('2026-12');
  assert.strictEqual(month.plans.length, 4);
  const firstRep = month.plans.find(x => x.title === '과외' && x.date === '2026-12-10');
  const secondRep = month.plans.find(x => x.title === '과외' && x.date === '2026-12-11');
  await api.api_recordVisit({ planId: secondRep.id, note: '잘 끝남', content: '열심히 했음', withDiary: true });
  const delGrp = await api.api_deletePlan(firstRep.id, 'group');
  assert.strictEqual(delGrp.deleted, 2);
  assert.strictEqual(delGrp.kept, 1);

  // 4. 하고 싶은 것 → 날짜 없이 바로 다녀왔어요 기록
  const wish = await api.api_savePlan({ title: '제주도 가기', who: '우리' });
  const allPlans = await api.api_getPlans();
  assert.strictEqual(allPlans.find(x => x.id === wish.id).status, '하고싶음');
  const visitWish = await api.api_recordVisit({ planId: wish.id, date: '2026-12-02', note: '최고!', withDiary: false });
  assert.strictEqual(visitWish.diaryId, '');
  const dayWish = await api.api_getDay('2026-12-02');
  assert.strictEqual(dayWish.plans[0].status, '완료');
  assert.strictEqual(dayWish.plans[0].notes[0].text, '최고!');

  // 5. 일기 저장·삭제 시 약속 완료/되돌림 & 사진 연결 해제
  const d1 = await api.api_saveDiary({ date: '2026-12-10', title: '맛있었다', content: '파스타', planId: p1.id });
  assert.strictEqual((await store.get('plans', p1.id)).status, '완료');
  const dummyImg = 'data:image/jpeg;base64,' + Buffer.from('test-img').toString('base64');
  const ph1 = await api.api_uploadPhoto({ date: '2026-12-10', diaryId: d1.id, full: dummyImg, thumb: dummyImg });
  assert.strictEqual(await api.api_getPhoto(ph1.id), dummyImg);
  assert.strictEqual((await api.api_getThumbs([ph1.id]))[ph1.id], dummyImg);
  await api.api_deleteDiary(d1.id);
  assert.strictEqual((await store.get('plans', p1.id)).status, '예정');
  assert.strictEqual((await store.get('photos', ph1.id)).diaryId, '');

  // 6. 대표 사진 업로드·교체(이전 대표 전용 자동 삭제)·삭제
  const cov1 = await api.api_uploadCover({ full: dummyImg, thumb: dummyImg });
  assert.strictEqual((await store.get('meta', 'config')).coverPhotoId, cov1.id);
  const cov2 = await api.api_uploadCover({ full: dummyImg, thumb: dummyImg });
  assert.strictEqual((await store.get('meta', 'config')).coverPhotoId, cov2.id);
  assert.strictEqual(await store.get('photos', cov1.id), null);
  await api.api_deletePhoto(cov2.id);
  assert.strictEqual((await store.get('meta', 'config')).coverPhotoId, '');

  // 7. 한 줄 소감 수정·삭제
  await api.api_saveNote(p1.id, '좋았어요');
  await api.api_saveNote(p1.id, '진짜 좋았어요');
  assert.strictEqual((await api.api_getDay('2026-12-10')).plans[0].notes.length, 1);
  await api.api_saveNote(p1.id, '');
  assert.strictEqual((await api.api_getDay('2026-12-10')).plans[0].notes.length, 0);

  // 8. 기념일 CRUD
  const an = await api.api_saveAnniv({ name: '생일', date: '2026-05-05', yearly: true, celebrate: true });
  assert.strictEqual((await api.api_getHome()).annivs.length, 1);
  await api.api_deleteAnniv(an.id);
  assert.strictEqual((await api.api_getHome()).annivs.length, 0);

  // 9. 옷장·착장 검증 & 사용 중인 옷 삭제 차단
  await assert.rejects(() => api.api_saveClothing({ name: '코트', type: '아우터', color: '#000', detail: '코트', material: '' }), /재질/);
  const cTop = await api.api_saveClothing({ name: '흰 티', type: '상의', color: '#fff', detail: '반팔' });
  await api.api_saveOutfit({ date: '2026-12-10', topId: cTop.id, note: '깔끔' });
  await assert.rejects(() => api.api_deleteClothing(cTop.id), /사용 중인 옷/);
  const closet = await api.api_getCloset();
  assert.strictEqual(closet.clothes.length, 1);
  assert.strictEqual(closet.outfits.length, 1);

  // 10. 이름 변경 연쇄 반영 + 중복 차단
  await assert.rejects(() => api.api_setMyName('봄이'), /이미 쓰는 이름/);
  await api.api_setMyName('진');
  assert.strictEqual((await store.get('plans', p1.id)).author, '진');
  assert.strictEqual((await store.get('photos', ph1.id)).uploader, '진');

  // 11. 설정 저장
  await api.api_saveSettings({ startDate: '2024-01-24' });
  assert.strictEqual((await api.api_getHome()).startDate, '2024-01-24');

  // 12. 알림 큐 생성 확인
  const pushQ = await store.list('push_queue');
  assert(pushQ.length >= 3, '알림 큐에 새 글 알림이 쌓여야 함');

  // 13. AI 말로 약속 넣기 (fetch 모킹)
  await store.set('meta', 'ai', { geminiKey: 'fake-key' });
  const origFetch = global.fetch;
  global.fetch = async () => ({
    status: 200,
    text: async () => JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ title: '영화', date: '2026-12-20', time: '9:30', endTime: '11:30', place: '강남', memo: '', who: '지니', reply: '' }) }] } }]
    })
  });
  try {
    const aiRes = await api.api_aiFillPlan('20일 9시 반 봄이랑 영화 강남');
    assert.strictEqual(aiRes.title, '영화');
    assert.strictEqual(aiRes.time, '09:30');
    assert.strictEqual(aiRes.who, '우리');
  } finally {
    global.fetch = origFetch;
  }

  // 14. 사진·대표사진 알림 & 연속 업로드 중복 방지
  const beforePhotoQ = (await store.list('push_queue')).length;
  await api.api_uploadPhoto({ date: '2026-12-15', caption: '첫 사진', full: dummyImg, thumb: dummyImg });
  await api.api_uploadPhoto({ date: '2026-12-15', caption: '둘째 사진', full: dummyImg, thumb: dummyImg });
  const afterPhotoQ = await store.list('push_queue');
  assert.strictEqual(afterPhotoQ.length, beforePhotoQ + 1, '같은 날 연속 사진 업로드는 알림 1회만');
  const photoNotif = afterPhotoQ.find(q => q.go === 'day:2026-12-15');
  assert(photoNotif && /새 사진을 올렸어요/.test(photoNotif.title) && photoNotif.body === '12/15 · 첫 사진');
  assert(afterPhotoQ.some(q => /대표 사진을 바꿨어요/.test(q.title)), '대표 사진 변경 알림 포함');

  // 15. 일기 연결 없는 날 사진도 우리/완료 약속 카드에 표시 (개인 일정엔 미부착)
  const ourDay = await api.api_savePlan({ title: '공연', date: '2026-12-16', who: '우리' });
  const myDay = await api.api_savePlan({ title: '치과', date: '2026-12-16', who: '지니' });
  const loosePh = await api.api_uploadPhoto({ date: '2026-12-16', full: dummyImg, thumb: dummyImg });
  const plans15 = await api.api_getPlans();
  assert.strictEqual(plans15.find(x => x.id === ourDay.id).photoId, loosePh.id, '우리 약속은 그날 사진 연결');
  assert.strictEqual(plans15.find(x => x.id === myDay.id).photoId, '', '개인 약속엔 그날 사진 미연결');

  console.log('✅ fb-api-check 통과 (15개 시나리오, 모든 api_* 검증 OK)');
}

main().catch(err => { console.error('❌ fb-api-check 실패:', err); process.exit(1); });
