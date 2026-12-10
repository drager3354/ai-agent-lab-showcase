// 화면 점검 도구 — Index.html의 화면 그리는 함수들을 예시 데이터로 전부 실행해서 오류가 없는지 확인
// 사용법: 04_개인_우리기록장 폴더에서  node tools/check.js   (오류 없으면 각 화면 "ok"가 찍힘)
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'Index.html'), 'utf8');
const NL = String.fromCharCode(10);
let js = (html.match(/<script>([\s\S]*?)<\/script>/g) || []).map(s => s.replace(/^<script>|<\/script>$/g, '')).join(NL)
  .replace('<?!= bootJson ?>', 'null');
const closetSrc = fs.readFileSync(path.join(__dirname, '..', 'closet', 'closet.js'), 'utf8');
// 인라인 Lucide SVG 아이콘(ICONS)에 없는 이름 검사 (Index.html·closet.js 공통)
const iconBlock = (html.match(/const ICONS = \{([\s\S]*?)\};/) || [])[1] || '';
const iconSet = [...iconBlock.matchAll(/^\s*([a-z_]+)\s*:/gm)].map(m => m[1]);
const usedIcons = [...new Set(((html + NL + closetSrc).match(/icon\('[a-z_]+'/g) || []).map(m => m.slice(6, -1)))];
const noIcon = usedIcons.filter(n => iconSet.indexOf(n) < 0);
if (noIcon.length) { console.error('❌ ICONS 목록에 없는 아이콘 이름: ' + noIcon.join(', ') + ' — Index.html ICONS에 추가하거나 있는 이름으로'); process.exit(1); }
js = js.slice(0, js.lastIndexOf("go('home');"));   // 맨 끝의 "앱 시작" 한 줄만 빼고 실행
/* 옷 입히기 코드는 Firebase에서 따로 불러오는 파일(11-23) → 화면 코드 뒤에 이어 붙여 같이 시험 */
js += NL + closetSrc;
// 가짜 화면 요소 (브라우저 흉내)
const els = {};
function el(id) { return els[id] || (els[id] = { id, innerHTML: '', textContent: '', value: '', firstChild: { textContent: '' }, classList: { toggle(){}, add(){}, remove(){}, contains(){ return true; } }, addEventListener(){}, setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){}, querySelector(){ return el('q'); } }); }
global.document = { getElementById: el, querySelectorAll: () => [], addEventListener(){}, documentElement: { style: {} }, body: { style: {}, contains: () => true, classList: { toggle(){} } } };
global.window = { scrollTo(){}, top: { postMessage(){} } }; global.localStorage = { getItem: () => null, setItem(){}, removeItem(){} };
global.google = { script: { run: {}, history: { push(){}, setChangeHandler(){} } } };
global.history = { back(){} }; global.URL = { createObjectURL: () => 'blob:x', revokeObjectURL(){} };
eval(js + `
S.today = '2026-10-16'; S.startDate = '2024-01-22'; S.me = { name: '진', email: 'a@b' }; S.users = ['진', '봄이'];
S.annivs = [{ id: 'A1', name: '봄이 생일', date: '2000-11-25', yearly: true }, { id: 'A2', name: '첫 여행', date: '2026-10-30', yearly: false }];
const plan = (o) => Object.assign({ id: 'P' + Math.random(), date: '2026-10-19', time: '14:00', title: '망원 한강 피크닉', place: '망원한강공원', memo: '돗자리', status: '예정', author: '진', createdAt: '2026-10-10 10:00:00', notes: [] }, o);
const h = { me: S.me, users: S.users, today: S.today, startDate: S.startDate, coverPhotoId: '', annivs: S.annivs, wishCount: 2,
  upcoming: [plan({}), plan({ date: '2026-10-24', time: '', place: '' })],
  needDiary: [plan({ date: '2026-10-14', title: '성수 카페' })],
  recent: [{ id: 'D1', date: '2026-10-12', title: '전시', content: '', author: '봄이', photoId: 'X1', createdAt: '2026-10-12 21:00:00' }, { id: 'D2', date: '2026-10-09', title: '', content: '노을 보며 따릉이', author: '진', photoId: '' }],
  memories: [{ label: '1년 전 오늘', date: '2025-10-16', title: '남산', photoId: '' }], counts: { plans: 3, diaries: 2, photos: 1 } };
let out = renderHome(h); console.log('home ok', out.length);
h.coverPhotoId = 'C1'; out = renderHome(h); console.log('home(cover) ok', out.length);
S.me.name = '나'; renderHome(h); S.me.name = '진';
S.ym = '2026-10';
const m = { plans: [plan({}), plan({ id: 'SPAN1', date: '2026-10-22', title: '지니 강의', groupId: 'G1', who: '지니' }), plan({ id: 'SPAN2', date: '2026-10-23', title: '지니 강의', groupId: 'G1', who: '지니' }), plan({ date: '2026-10-05', status: '완료' }), plan({ date: '2026-10-07', status: '취소' })], diaries: [{ id: 'D1', date: '2026-10-12' }], photos: [{ id: 'X1', date: '2026-10-03' }], annivs: S.annivs, startDate: S.startDate };
S.calMonthData = m;
out = renderCalendar(m); console.log('calendar ok', out.length, out.includes('만난 지 1000일') ? '(1000일 포함)' : '');
if (!out.includes('cal-start') || !out.includes('cal-end') || !out.includes('calDayPanel')) throw new Error('달력 연결 막대 또는 선택 날짜 패널이 안 그려짐');
selectCalDay('2026-10-22'); if (!els.calDayPanel.innerHTML.includes('지니 강의')) throw new Error('달력 날짜 선택 미리보기가 안 바뀜');
const day = { date: '2026-10-16', plans: [plan({ date: '2026-10-16', status: '완료', notes: [{ author: '진', text: '맛있었다' }, { author: '봄이', text: '또 가자' }] }), plan({ date: '2026-10-16', status: '예정', time: '' })],
  diaries: [{ id: 'D3', date: '2026-10-16', title: '번개', content: '좋았다 정말', author: '봄이', planId: '', createdAt: '2026-10-16 22:20:00', photos: [{ id: 'X2' }, { id: 'X3' }] }], loosePhotos: [{ id: 'X4' }], annivs: S.annivs, startDate: S.startDate };
out = renderDay(day); console.log('day ok', out.length);
console.log('day(empty) ok', renderDay({ date: '2026-10-20', plans: [], diaries: [], loosePhotos: [] }).length);
S.plans = [plan({ status: '하고싶음', date: '' }), plan({}), plan({ date: '2026-10-10', status: '완료', notes: [{ author: '봄이', text: '좋았어' }], photoId: 'X1' }), plan({ date: '2026-10-12' }), plan({ date: '2025-10-01', status: '취소' })];
const sp = listSplit(); console.log('split', sp.wish.length, sp.upcoming.length, sp.past.length);
console.log('wish ok', wishCard(sp.wish[0]).length, 'up ok', upcomingCard(sp.upcoming[0]).length, 'past ok', sp.past.map(pastCard).join('').length);
registerPlans(S.plans);
openRecordVisit(sp.past[1].id); console.log('record sheet ok', els.sheetBody.innerHTML.length);
openAnnivManager(); console.log('anniv sheet ok', els.sheetBody.innerHTML.length);
openPlanForm({ status: '하고싶음' }); console.log('wish form ok', els.sheetTitle.textContent);
openPlanFormById(sp.wish[0].id, true); console.log('set-date form ok', els.sheetTitle.textContent);
openSettings(); console.log('settings ok', els.sheetBody.innerHTML.length);
S.closet = { clothes: [{ id: 'C1', name: '파란 셔츠', type: '상의', color: '파랑', detail: '긴팔' }, { id: 'C2', name: '검정 바지', type: '하의', color: '검정', detail: '치마' }, { id: 'C3', name: '흰 운동화', type: '신발', color: '흰색', detail: '부츠' }, { id: 'C4', name: '베이지 코트', type: '아우터', color: '베이지', detail: '코트', material: '울' }, { id: 'C5', name: '옛 패딩', type: '아우터', color: '검정', detail: '패딩', material: '패딩' }], outfits: [] }; S.outfitDraft = blankOutfit('2026-10-17'); S.outfitDraft.topId = 'C1'; S.outfitDraft.bottomId = 'C2'; S.outfitDraft.outerId = 'C4'; S.outfitDraft.shoesId = 'C3'; const avatar = dressAvatarHtml(S.closet); const closetHtml = renderCloset(S.closet); if (!avatar.includes('gu-base') || !avatar.includes('gu-top_longsleeve')) throw new Error('지니 몸/옷 레이어가 안 그려짐'); if ((avatar.match(/mix-blend-mode:multiply/g) || []).length !== 8) throw new Error('입은 옷 4벌(무대 4 + 슬롯 썸네일 4)의 색 막이 안 올라감: ' + (avatar.match(/mix-blend-mode:multiply/g) || []).length); if (!avatar.includes('gx-wool')) throw new Error('울 재질 무늬가 안 붙음'); if (!avatar.includes('gu-bottom_short')) throw new Error('예전 치마 옷이 반바지 모양으로 안 보임'); S.outfitDraft.outerId = 'C5'; const oldAvatar = dressAvatarHtml(S.closet); if (!oldAvatar.includes('gu-outer_jacket')) throw new Error('예전 패딩 옷이 자켓 모양으로 안 보임'); S.outfitDraft.outerId = 'C4'; for (const t of Object.keys(PART_IDS)) for (const d of Object.keys(PART_IDS[t])) { const id = PART_IDS[t][d]; if (!GENIE.ids.includes(id)) throw new Error('옷 그림이 빌드에 없음: ' + id); if (!genieThumb({ type: t, detail: d, color: '파랑' }).includes('gu-' + id)) throw new Error('카드 그림이 안 그려짐: ' + id); } for (const t of ['상의', '하의', '아우터', '신발']) if (!GENIE.crop[t]) throw new Error('카드 잘라보기 영역이 없음: ' + t); S.outfitDraft.outerId = 'C4'; chooseClothing('C4'); if (S.outfitDraft.outerId !== '') throw new Error('입은 옷을 한 번 더 눌러도 안 벗겨짐'); chooseClothing('C4'); if (S.outfitDraft.outerId !== 'C4') throw new Error('벗은 옷을 다시 누르면 입혀져야 함'); clearSlot('아우터'); if (S.outfitDraft.outerId !== '') throw new Error('위쪽 칸을 눌러도 안 벗겨짐'); S.outfitDraft.outerId = 'C4'; console.log('closet ok', closetHtml.length, avatar.length, 'cards', (closetHtml.match(/removeClothing/g) || []).length);
openQuickActions(); openDiaryForm({ date: '2026-10-16' }); openNoteForm(sp.past[0].id); console.log('other sheets ok');
console.log('ampmTime', ampmTime('19:00'), ampmTime('09:05'), ampmTime('12:30'), ampmTime('00:10'));
if (typeof closetOpen !== 'function' || typeof loadCloset !== 'function' || !CLOSET_JS.endsWith('/closet/closet-v1.js')) throw new Error('옷장 불러오기(화면의 loadCloset ↔ web/closet/closet-v1.js의 closetOpen) 연결이 안 맞음'); console.log('closet loader ok');
`);
