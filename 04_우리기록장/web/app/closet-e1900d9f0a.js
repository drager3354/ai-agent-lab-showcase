/* 지니 옷입히기 화면 코드 원본 — 고치는 곳은 여기(2026-11-25부터). 처음 옷 탭을 누를 때 Index.html의 loadCloset()이 불러와 closetOpen()을 부름.
   화면의 전역 도우미($, esc, icon, S, run, skel …)를 그대로 씀. GENIE·ensureGenieCss는 얼굴 아이콘(CHAR)도 써서 Index.html에 남김.
   배포: tools/build-dist.js가 이 파일을 web/app/closet-<내용 해시>.js로 복사하고 화면 코드 속 CLOSET_JS 주소를 그 이름으로 바꿈 → ship이 Firebase에 올림.
   해시 이름이라 테스트로 올려도 정식 앱 옷 화면은 안 바뀜. web/closet/closet-v1.js는 정식 @24·@25가 부르는 고정본(고치지·지우지 말 것) */
const CLOSET_TYPES = ['상의', '하의', '아우터', '신발'];
const CLOSET_DETAILS = {
  상의: ['반팔', '긴팔', '후드티', '남방'],
  하의: ['긴바지', '반바지'],
  아우터: ['바람막이', '자켓', '니트', '코트'],
  신발: ['운동화', '구두', '샌들', '부츠', '슬리퍼']
};
const CLOSET_MATERIALS = ['얇은 소재', '면', '데님', '니트', '울'];   // 아우터에만 있음
const OLD_DETAIL = { '얇은 아우터': '바람막이', '패딩': '자켓', '치마': '반바지' };   // 예전에 저장된 옷은 가장 비슷한 모양으로 보여줌
function clothingDetails(type) { return CLOSET_DETAILS[type] || []; }
function clothingMaterials(type) { return type === '아우터' ? CLOSET_MATERIALS : []; }
const CLOSET_COLORS = ['검정', '흰색', '회색', '네이비', '베이지', '갈색', '파랑', '하늘색', '초록', '카키', '빨강', '노랑', '보라'];
const CLOSET_COLOR_HEX = {
  검정: '#394247', 흰색: '#fffaf2', 회색: '#9aa6aa', 네이비: '#364f72', 베이지: '#d9bd91', 갈색: '#98684d',
  파랑: '#5b8fc7', 하늘색: '#9ed8e5', 초록: '#79a979', 카키: '#9b9a70', 빨강: '#d96c68', 노랑: '#e7c866', 보라: '#9a7bb5'
};
function closetColor(name) { return CLOSET_COLOR_HEX[name] || '#aab8b7'; }
function addDays_(date, days) { const p = ymd(date), d = new Date(p.y, p.m - 1, p.d + days); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function tomorrowDate() { return addDays_(S.today, 1); }
function outfitField(type) { return ({상의: 'topId', 하의: 'bottomId', 아우터: 'outerId', 신발: 'shoesId'})[type]; }
function blankOutfit(date) { return { id: '', date, topId: '', bottomId: '', outerId: '', shoesId: '', note: '', author: '' }; }
function savedOutfit(date) { return (S.closet && S.closet.outfits || []).filter(o => o.date === date)[0] || null; }
function draftFromSaved(date) {
  const o = savedOutfit(date); return o ? {...o} : blankOutfit(date);
}
function closetOpen() {
  return loadWithCache({
    key: 'closet', token: 'closet', fetch: () => run('api_getCloset'),
    skeleton: () => { $('view-closet').innerHTML = `<div class="flex flex-col gap-5">${skel('h-[330px] rounded-3xl')}${skel('h-20')}${skelRows(3)}</div>`; },
    error: e => { $('view-closet').innerHTML = errorHtml(e, 'loadCloset'); },
    render: data => {
      S.closet = data || {clothes: [], outfits: []};
      /* 고르던 착장(다른 날짜 포함)은 유지, 지난 날짜가 된 것만 내일로 새로(11-25 감사) */
      if (!S.outfitDraft || S.outfitDraft.date < tomorrowDate()) S.outfitDraft = draftFromSaved(tomorrowDate());
      $('view-closet').innerHTML = renderCloset(S.closet);
    }
  });
}
function clothingById(data) { const out = {}; (data.clothes || []).forEach(c => { out[c.id] = c; }); return out; }

/* 지니 몸 + 옷 레이어 (그림은 코덱스가 만든 PNG를 줄여 위 GENIE 블록에 넣음 — tools/build-genie.py. 몸 위에 신발 → 하의 → 상의 → 아우터 순서로 겹침.
   옷 색 = 흰 옷 그림 위에 같은 모양으로 오린 색 막을 곱하기(multiply)로 올림 → 그림의 선·주름이 그대로 살아 있음. 재질 무늬는 같은 막 위의 CSS 그라디언트) */
const PART_IDS = {
  상의: { 반팔: 'top_tee', 긴팔: 'top_longsleeve', 후드티: 'top_hoodie', 남방: 'top_shirt' },
  하의: { 긴바지: 'bottom_long', 반바지: 'bottom_short' },
  아우터: { 바람막이: 'outer_windbreaker', 자켓: 'outer_jacket', 니트: 'outer_knit', 코트: 'outer_coat' },
  신발: { 운동화: 'shoes_sneakers', 구두: 'shoes_loafers', 샌들: 'shoes_sandals', 부츠: 'shoes_boots', 슬리퍼: 'shoes_slippers' }
};
const TEX_ID = { '얇은 소재': 'thin', 면: 'cotton', 데님: 'denim', 니트: 'knit', 울: 'wool' };
function partId(item) {
  const map = PART_IDS[item && item.type]; if (!map) return '';
  return map[OLD_DETAIL[item.detail] || item.detail] || map[Object.keys(map)[0]];
}
function texOf(item) { return item && item.type === '아우터' ? TEX_ID[item.material] || '' : ''; }
function genieLayer(item) {
  const id = partId(item); if (!id) return '';
  const tex = texOf(item);
  return `<div class="gl gb gu-${id}"></div><div class="gl gm gu-${id}${tex ? ' gx-' + tex : ''}" style="background-color:${closetColor(item.color)};mix-blend-mode:multiply"></div>`;
}
function genieSvg(items, cls = 'w-full') {   // 이름은 예전 그대로(SVG 아님): 지니 전신 = 몸 + 신발 → 하의 → 상의 → 아우터
  return `<div class="relative ${cls}" style="aspect-ratio:2/3" role="img" aria-label="지니"><div class="gl" style="isolation:isolate"><div class="gl gb gu-base${items.shoes && partId(items.shoes) ? ' gh gh-' + partId(items.shoes) : ''}"></div>${[items.shoes, items.bottom, items.top, items.outer].map(genieLayer).join('')}${items.outer || !GENIE.css.includes('gu-paws{') ? '' : '<div class="gl gb gu-paws"></div>'}</div></div>`;
}
function genieThumb(item, cls = 'w-full h-full') {   // 옷 한 벌만 정사각형으로 잘라 보여줌(자르는 영역은 빌드가 종류별로 계산)
  const c = GENIE.crop[item && item.type]; if (!c) return '';
  const [x, y, side] = c;
  return `<div class="relative overflow-hidden ${cls}" aria-hidden="true"><div style="position:absolute;isolation:isolate;width:${GENIE.w / side * 100}%;height:${GENIE.h / side * 100}%;left:${-x / side * 100}%;top:${-y / side * 100}%">${genieLayer(item)}</div></div>`;
}

function dressAvatarHtml(data) {
  const byId = clothingById(data), d = S.outfitDraft || blankOutfit(tomorrowDate());
  const top = byId[d.topId], bottom = byId[d.bottomId], outer = byId[d.outerId], shoes = byId[d.shoesId];
  return `<div class="rounded-3xl p-4 shadow-card border border-line/80" style="background:linear-gradient(180deg,#EEEAE1 0%,#F9F7F3 100%)">
    <div class="flex items-center justify-between gap-2">
      <span class="inline-flex items-center gap-1.5 text-small font-semibold text-ink">${icon('calendar_today', 'text-[17px] text-primary')}${fmtKDate(d.date)}</span>
    </div>
    <div class="mx-auto my-3" style="width:264px">${genieSvg({ shoes, bottom, top, outer })}</div>
    <div class="grid grid-cols-4 gap-2">${outfitSlot('상의', top)}${outfitSlot('하의', bottom)}${outfitSlot('아우터', outer)}${outfitSlot('신발', shoes)}</div>
  </div>`;
}
function outfitSlot(type, item) {
  return `<div ${item ? `onclick="clearSlot('${type}')" role="button" aria-label="${type} 벗기기"` : ''} class="rounded-xl bg-white/90 p-2 text-center min-w-0 ${item ? 'cursor-pointer active:opacity-70 border border-line/70' : ''}" style="${item ? '' : 'border:1px dashed #CBC4B8'}"><span class="block text-[10px] text-faint">${type}</span><span class="flex h-10 items-center justify-center">${item ? genieThumb(item, 'w-10 h-10') : icon(type === '신발' ? 'footprint' : 'checkroom', 'text-[20px] text-faint')}</span><span class="block text-[10px] text-muted truncate mt-0.5">${item ? esc(item.name) : '고르기'}</span></div>`;
}
function renderCloset(data) {
  const clothes = data.clothes || [], d = S.outfitDraft || blankOutfit(tomorrowDate());
  const tabs = `<div class="grid grid-cols-5 gap-1 p-1 rounded-xl bg-primary-soft mb-3">
    ${[['all', '전체'], ...CLOSET_TYPES.map(t => [t, t])].map(([key, label]) => `<button onclick="setClosetFilter('${key}')" class="h-9 rounded-lg text-tiny ${S.closetFilter === key ? 'bg-white text-primary font-bold shadow-card' : 'text-muted'}">${label}</button>`).join('')}
  </div>`;
  const visible = S.closetFilter === 'all' ? clothes : clothes.filter(c => c.type === S.closetFilter);
  return `<div class="flex flex-col gap-5 pb-4">
    <section>${dressAvatarHtml(data)}</section>
    <section class="rounded-2xl bg-white shadow-card p-4">
      <div class="flex items-center justify-between gap-2 mb-2"><div><h2 class="text-title text-ink">내일 입을 옷</h2><p class="text-small text-muted mt-0.5">봄이가 지니를 골라 입혀줘요</p></div>${icon('checkroom', 'text-[28px] text-primary')}</div>
      <input id="outfitDate" type="date" value="${esc(d.date)}" onchange="changeOutfitDate(this.value)" class="${INPUT} mb-3">
      <button id="outfitSave" onclick="saveOutfit()" class="${BTN_PRIMARY} w-full">${icon('bookmark', 'text-[19px]')}이 착장 저장</button>
      ${d.note ? `<p class="text-small text-muted mt-3 rounded-xl bg-soft p-3">${esc(d.note)}</p>` : ''}
    </section>
    ${savedOutfitsHtml(data)}
    <section>
      <div class="flex items-center justify-between mb-3"><h2 class="text-title text-ink">지니 옷장 <span class="text-small text-muted font-normal">${clothes.length}벌</span></h2><button onclick="openClothingForm()" class="${BTN_SOFT}">${icon('add', 'text-[17px]')}옷 추가</button></div>
      ${tabs}
      ${visible.length ? `<div class="grid grid-cols-2 gap-3">${visible.map(clothingCard).join('')}</div>` : emptyBox('checkroom', clothes.length ? '이 종류의 옷이 없어요' : '아직 지니 옷이 없어요', clothes.length ? '다른 종류를 눌러보거나 옷을 추가해보세요' : '상의부터 하나씩 기록해볼까요?', `<button onclick="openClothingForm()" class="${BTN_SOFT} mt-4">옷 하나 추가</button>`)}
    </section>
  </div>`;
}
function savedOutfitsHtml(data) {
  const byId = clothingById(data), list = (data.outfits || []).slice(0, 12);
  if (!list.length) return '';
  return `<section><h2 class="text-title text-ink mb-3">저장한 착장 <span class="text-small text-muted font-normal">${(data.outfits || []).length}개</span></h2>
    <div class="flex gap-3 overflow-x-auto pb-1">${list.map(o => `<button onclick="changeOutfitDate('${esc(o.date)}');window.scrollTo(0,0)" class="shrink-0 w-[92px] rounded-2xl bg-white shadow-card p-2 text-center active:bg-soft"><span class="block text-tiny font-semibold text-ink mb-1">${fmtKDate(o.date)}</span>${genieSvg({ shoes: byId[o.shoesId], bottom: byId[o.bottomId], top: byId[o.topId], outer: byId[o.outerId] })}</button>`).join('')}</div>
  </section>`;
}
function clothingCard(c) {
  const field = outfitField(c.type), selected = S.outfitDraft && S.outfitDraft[field] === c.id;
  const chips = [OLD_DETAIL[c.detail] || c.detail || c.type, c.type === '아우터' && TEX_ID[c.material] ? c.material : ''].filter(Boolean);
  return `<div class="relative rounded-2xl bg-white shadow-card overflow-hidden ${selected ? 'ring-2 ring-primary' : ''}">
    <button onclick="chooseClothing('${c.id}')" class="w-full text-left p-3 active:bg-soft"><div class="aspect-square rounded-xl flex items-center justify-center bg-soft p-1">${genieThumb(c, 'w-full h-full')}</div><p class="text-body font-semibold text-ink truncate mt-2 pr-5">${esc(c.name)}</p><p class="text-small text-muted flex items-center gap-1.5"><span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${closetColor(c.color)};border:1px solid #c7d0d0"></span>${esc(c.color)}</p><div class="flex flex-wrap gap-1 mt-1.5">${chips.map(t => `<span class="inline-block px-2 py-0.5 rounded-full bg-primary-soft text-primary text-[11px]">${esc(t)}</span>`).join('')}</div></button>
    <button onclick="removeClothing('${c.id}', event, this)" aria-label="${esc(c.name)} 지우기" class="absolute top-2 right-2 min-w-8 h-8 rounded-full bg-white/80 text-faint flex items-center justify-center active:text-danger">${icon('close', 'text-[17px]')}</button>
    ${selected ? `<span class="absolute top-2 left-2 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center">${icon('check', 'text-[15px]')}</span>` : ''}
  </div>`;
}
function setClosetFilter(filter) { S.closetFilter = filter; $('view-closet').innerHTML = renderCloset(S.closet); }
function chooseClothing(id) {
  const c = (S.closet && S.closet.clothes || []).filter(x => x.id === id)[0]; if (!c) return;
  if (!S.outfitDraft) S.outfitDraft = blankOutfit(tomorrowDate());
  const f = outfitField(c.type);
  S.outfitDraft[f] = S.outfitDraft[f] === c.id ? '' : c.id;   // 입고 있는 옷을 한 번 더 누르면 벗김
  $('view-closet').innerHTML = renderCloset(S.closet);
}
function clearSlot(type) {   // 위쪽 칸(상의·하의·아우터·신발)을 누르면 그 옷을 벗김
  if (!S.outfitDraft) return;
  S.outfitDraft[outfitField(type)] = '';
  $('view-closet').innerHTML = renderCloset(S.closet);
}
function changeOutfitDate(date) {
  if (!date) return;
  S.outfitDraft = draftFromSaved(date);
  $('view-closet').innerHTML = renderCloset(S.closet);
}
async function saveOutfit() {
  const d = S.outfitDraft || blankOutfit(tomorrowDate());
  try { await withBusy('outfitSave', '저장 중…', () => run('api_saveOutfit', d)); toast('지니 착장을 저장했어요'); refreshCurrent(); }
  catch (e) { toast(e.message, true); }
}
function openClothingForm() {
  openSheet('옷 추가', `<div class="flex flex-col gap-4">
    <div class="flex flex-col items-center gap-1.5">
      <div id="clothPreview" class="w-[120px] h-[120px] rounded-2xl bg-soft shadow-card flex items-center justify-center p-2"></div>
      <span class="text-[11px] font-semibold text-primary">미리보기</span><span id="clothPreviewSub" class="block text-tiny text-muted truncate max-w-full"></span>
    </div>
    ${field('옷 이름', `<input id="f_clothName" maxlength="40" class="${INPUT_W}" placeholder="예: 베이지 바람막이">`)}
    <input id="f_clothType" type="hidden" value="상의"><input id="f_clothDetail" type="hidden" value="반팔"><input id="f_clothMaterial" type="hidden" value=""><input id="f_clothColor" type="hidden" value="네이비">
    <div><label class="block text-body font-semibold text-ink mb-1.5">종류</label><div id="clothTypes" class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-primary-soft"></div></div>
    <div><label class="block text-body font-semibold text-ink mb-1.5">세부</label><div id="clothDetails" class="flex flex-wrap gap-2"></div></div>
    <div id="clothMaterialWrap" class="hidden"><label class="block text-body font-semibold text-ink mb-1.5">재질</label><div id="clothMaterials" class="flex flex-wrap gap-2"></div></div>
    <div><div class="flex items-center justify-between mb-2"><label class="text-body font-semibold text-ink">색상</label><span id="clothColorLabel" class="text-tiny font-semibold text-primary"></span></div><div id="clothColors" class="flex flex-wrap gap-3"></div></div>
    ${ERR_P}<button id="f_clothSave" onclick="saveClothing()" class="${BTN_PRIMARY}">${icon('add_circle', 'text-[20px]')}저장</button>
    <button type="button" onclick="closeSheet()" class="h-11 text-body font-semibold text-muted active:opacity-70">취소</button>
  </div>`);
  renderClothingTypes(); renderClothingDetails(); renderClothingMaterials(); renderClothingColors(); refreshClothingPreview();
}
function selectClothingType(type) {
  $('f_clothType').value = type; $('f_clothDetail').value = clothingDetails(type)[0] || '';
  $('f_clothMaterial').value = clothingMaterials(type)[0] || '';
  renderClothingTypes(); renderClothingDetails(); renderClothingMaterials(); refreshClothingPreview();
}
function selectClothingDetail(detail) { $('f_clothDetail').value = detail; renderClothingDetails(); refreshClothingPreview(); }
function selectClothingMaterial(material) { $('f_clothMaterial').value = material; renderClothingMaterials(); refreshClothingPreview(); }
function selectClothingColor(color) { $('f_clothColor').value = color; renderClothingColors(); refreshClothingPreview(); }
function renderClothingTypes() {
  const box = $('clothTypes'); if (!box) return; const selected = val('f_clothType');
  box.innerHTML = CLOSET_TYPES.map(t => `<button type="button" onclick="selectClothingType('${t}')" class="h-10 rounded-lg text-small font-semibold flex items-center justify-center transition-all ${selected === t ? 'bg-primary text-white shadow-card' : 'text-muted'}">${t}</button>`).join('');
}
function chipHtml(label, selected, onclick) {
  return `<button type="button" onclick="${onclick}('${label}')" class="h-10 px-4 rounded-full text-small transition-colors ${selected ? 'bg-primary-soft text-primary font-bold ring-1 ring-primary' : 'bg-soft text-muted'}">${label}</button>`;
}
function renderClothingDetails() {
  const box = $('clothDetails'); if (!box) return; const type = val('f_clothType'), selected = val('f_clothDetail');
  box.innerHTML = clothingDetails(type).map(d => chipHtml(d, selected === d, 'selectClothingDetail')).join('');
}
function renderClothingMaterials() {
  const box = $('clothMaterials'), wrap = $('clothMaterialWrap'); if (!box || !wrap) return;
  const list = clothingMaterials(val('f_clothType')), selected = val('f_clothMaterial');
  wrap.classList.toggle('hidden', !list.length);
  box.innerHTML = list.map(m => chipHtml(m, selected === m, 'selectClothingMaterial')).join('');
}
function renderClothingColors() {
  const box = $('clothColors'); if (!box) return; const selected = val('f_clothColor');
  box.innerHTML = CLOSET_COLORS.map(c => `<button type="button" aria-label="${esc(c)}" onclick="selectClothingColor('${c}')" class="w-8 h-8 rounded-full shadow-card flex items-center justify-center transition-transform ${selected === c ? 'ring-2 ring-primary ring-offset-2 scale-110' : ''}" style="background:${closetColor(c)};border:1px solid ${c === '흰색' ? '#c7d0d0' : 'transparent'}">${selected === c ? icon('check', c === '흰색' ? 'text-[15px] text-ink' : 'text-[15px] text-white') : ''}</button>`).join('');
}
function refreshClothingPreview() {
  const type = val('f_clothType'), detail = val('f_clothDetail'), color = val('f_clothColor'), material = val('f_clothMaterial');
  if ($('clothPreview')) $('clothPreview').innerHTML = genieThumb({ type, detail, color, material }, 'w-full h-full');
  if ($('clothPreviewSub')) $('clothPreviewSub').textContent = [type, detail, material, color].filter(Boolean).join(' · ');
  if ($('clothColorLabel')) $('clothColorLabel').textContent = color;
}
async function saveClothing() {
  const form = { name: val('f_clothName').trim(), type: val('f_clothType'), detail: val('f_clothDetail'), material: val('f_clothMaterial'), color: val('f_clothColor') };
  if (!form.name) return showErr('옷 이름을 적어주세요.');
  try { await withBusy('f_clothSave', '저장 중…', () => run('api_saveClothing', form)); closeSheet(); toast('옷장에 넣었어요'); refreshCurrent(); }
  catch (e) { showErr(e.message); }
}
async function removeClothing(id, e, btn) {
  if (e) e.stopPropagation();
  const c = (S.closet && S.closet.clothes || []).filter(x => x.id === id)[0];
  if (!c || (btn && !confirmTwice(btn, '<span class="text-tiny font-bold text-danger px-2 whitespace-nowrap">지울까요?</span>'))) return;   // confirm() 창은 구글 화면 안에서 막혀 아무 일도 안 일어남 → 버튼을 두 번 눌러 확인
  try { await run('api_deleteClothing', id); if (S.outfitDraft) { const f = outfitField(c.type); if (S.outfitDraft[f] === id) S.outfitDraft[f] = ''; } toast('옷장에서 지웠어요'); refreshCurrent(); }
  catch (err) { toast(err.message, true); }
}
