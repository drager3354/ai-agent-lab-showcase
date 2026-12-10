// 4WD 포켓 서킷 — 2D 전면 전환 통합 SPA (타이틀 · 로딩 · 로비 · 2D 레이어 차고 · 2D 캔버스 5서킷 레이스)
import { drawGarageCar2D, drawRaceCar2D } from './car2d.js?v=1';
import { createTrack2DRenderer } from './track2d.js?v=1';

const $ = id => document.getElementById(id);
const SIM = window.SIM;
const PARTS = window.PARTS;
const TRACKS = window.TRACKS;
const SFX = window.SFX;

const ARENA_ABOUT = [
  '동네 꼬마들이 처음 실력을 겨루는 아담한 취미방 서킷이에요',
  '막 대회를 시작한 새내기 레이서들이 실력을 겨루는 무대예요',
  '골목 고수들이 자존심을 걸고 맞붙는 인기 취미방이에요',
  '시민 체육관에 펼쳐진 공식 미니 서킷, 구경꾼이 가득해요',
  '지역 최강자를 가리는 중급 챔피언십 무대예요',
  '각 지역 챔피언들이 모여 실력을 겨루는 전국 대회예요',
  '프로 돔 스타디움에서 열리는 국제 그랑프리예요',
  '최고의 미니카 프로들이 겨루는 최종 결승 무대예요'
];

const START_SAVE = {
  money: 10000,
  wins: 0,
  badges: 0,
  tierWins: 0,
  car: '0'.repeat(13),
  wear: Array(13).fill(0),
  map: 0,
  paid: 0,
  best: {},
  owned: null
};

function defaultOwned(carCode) {
  const own = {};
  for (const k of PARTS.KINDS) own[k] = [0];
  const b = PARTS.codeToBuild(carCode);
  for (const s of PARTS.SEAT) {
    if (!own[s.k].includes(b[s.key])) own[s.k].push(b[s.key]);
  }
  return own;
}

function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SIM.SAVE));
    if (raw && raw.money >= 0 && raw.wins >= 0 && /^[0-9a-z]{13}$/.test(raw.car)) {
      const wear = Array.isArray(raw.wear) && raw.wear.length === 13 && raw.wear.every(x => typeof x === 'number' && x >= 0 && x <= 1)
        ? raw.wear : Array(13).fill(0);
      const badges = Number.isInteger(raw.badges) && raw.badges >= 0 && raw.badges <= SIM.TIERS ? raw.badges : 0;
      const map = Number.isInteger(raw.map) && raw.map >= 0 && raw.map < SIM.MAPS.length ? raw.map : 0;
      const owned = raw.owned && typeof raw.owned === 'object' ? raw.owned : defaultOwned(raw.car);
      for (const k of PARTS.KINDS) {
        if (!Array.isArray(owned[k]) || !owned[k].includes(0)) owned[k] = [0, ...(Array.isArray(owned[k]) ? owned[k] : [])];
      }
      return {
        money: Math.round(raw.money),
        wins: raw.wins,
        badges,
        tierWins: Number.isInteger(raw.tierWins) && raw.tierWins >= 0 ? raw.tierWins : 0,
        car: raw.car,
        wear,
        map,
        paid: raw.paid === 1 ? 1 : 0,
        best: raw.best && typeof raw.best === 'object' ? raw.best : {},
        owned
      };
    }
  } catch {}
  return { ...START_SAVE, wear: Array(13).fill(0), best: {}, owned: defaultOwned(START_SAVE.car) };
}

let SAVE = loadSave();
function persist() {
  localStorage.setItem(SIM.SAVE, JSON.stringify(SAVE));
  updateTopbar();
}

let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// ── Hex 색상 유틸 (Three.js 대체) ──
function hexToRgb(hex) {
  const n = parseInt((hex || '#3b82f6').replace('#', ''), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}
function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return { h, s, l };
}

// ── 공용 상단바 + 음량 ──
function updateTopbar() {
  $('tb-money').textContent = SAVE.money.toLocaleString();
  $('tb-wins').textContent = SAVE.wins;
  $('tb-badges').textContent = `${SAVE.badges} / ${SIM.TIERS}`;
}

{
  const volSl = $('vol-slider'), volIco = $('vol-ico');
  const volPop = $('vol-pop'), gearBtn = $('btn-settings');
  const syncVol = v => { volSl.value = v; volIco.src = `img/ui/${v > 0 ? 'spk_on' : 'spk_off'}.png`; };
  syncVol(SFX.getVol());
  volSl.oninput = () => { SFX.setVol(+volSl.value); syncVol(+volSl.value); };
  gearBtn.onclick = e => {
    e.stopPropagation();
    SFX.click();
    volPop.hidden = !volPop.hidden;
  };
  document.addEventListener('click', e => {
    if (!volPop.hidden && !volPop.contains(e.target) && e.target !== gearBtn) volPop.hidden = true;
  });
}

// ── 화면 전환 관리자 ──
let activeView = 'title';
let loadingTimer = 0;

function closeModal() {
  $('modal-layer').hidden = true;
  $('modal-layer').innerHTML = '';
}

function showView(name) {
  closeModal();
  clearTimeout(loadingTimer);
  if (activeView === 'race' && name !== 'race') stopRace();
  if (activeView === 'garage' && name !== 'garage') stopGarageLoop();
  activeView = name;
  $('app').dataset.view = name;
  $('view-title').hidden = name !== 'title';
  $('view-loading').hidden = name !== 'loading';
  $('view-lobby').hidden = name !== 'lobby';
  $('view-garage').hidden = name !== 'garage';
  $('view-race').hidden = name !== 'race';
  $('topbar').hidden = name === 'title' || name === 'loading';
  $('tb-back').hidden = name === 'lobby' || name === 'title' || name === 'loading';
  $('tb-screen').hidden = name === 'lobby';
  $('tb-screen').textContent = name === 'garage' ? '차고 · 부품샵' : name === 'race' ? '서킷 레이스' : '로비';
  updateTopbar();
}

$('tb-back').onclick = () => {
  SFX.click();
  if (activeView === 'race') {
    if (!raceState?.ended && !confirm('경주를 중단하고 로비로 돌아갈까요?')) return;
    stopRace();
  }
  renderLobby();
  showView('lobby');
};

$('btn-to-title').onclick = () => {
  SFX.click();
  if (activeView === 'race' && !raceState?.ended && !confirm('경주를 중단하고 타이틀로 돌아갈까요?')) return;
  if (activeView === 'race') stopRace();
  renderTitle();
  showView('title');
};

// ── 부품 아이콘 이미지 적용 ──
function applyPartIcon(im, kind, opt) {
  const info = PARTS.ICO[kind]?.[opt];
  if (!info) return;
  const one = (kind === '타이어' || kind === '롤러') ? '_1' : '';
  const src = `img/parts/${info.f}${one}.png`;
  const col = PARTS.SLOTS[kind][opt].col;
  if (kind === '차체 위' && window.RECOLOR) {
    window.RECOLOR.apply(im, src, col, 'none');
  } else {
    im.src = src;
    if (info.orig) { im.style.filter = 'none'; return; }
    const [ih, il, ic] = PARTS.ISTAT[info.f] || [210, 0.45, 0.3];
    const hsl = hexToHsl(col);
    const ch = (1 - Math.abs(2 * hsl.l - 1)) * hsl.s;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)).toFixed(2);
    im.style.filter = (ic < 0.1
      ? `sepia(1) hue-rotate(${Math.round(hsl.h * 360 - 38)}deg) saturate(${clamp(ch / 0.1, 0.25, 1.45)})`
      : `hue-rotate(${Math.round(hsl.h * 360 - ih)}deg) saturate(${clamp(ch / ic, 0.25, 1.18)})`)
      + ` brightness(${clamp(hsl.l / il, 0.78, 1.18)})`;
  }
}

// ── 벡터 서킷 SVG 생성 ──
const SEG_HEX = { 직진: '#60a5fa', 코너: '#fbbf24', 오르막: '#34d399', 내리막: '#10b981', 고리: '#a78bfa', 모래: '#f59e0b' };
function buildCircuitSVG(trackKey) {
  const tr = TRACKS.compileTrack(trackKey);
  const mm = tr.minimapData(180);
  const { minX, minZ, w, h } = mm.bounds;
  const vw = 320, vh = 170;
  const sc = Math.min((vw - 24) / w, (vh - 24) / h);
  const ox = (vw - w * sc) / 2, oz = (vh - h * sc) / 2;
  const px = p => (ox + (p.x - minX) * sc).toFixed(1);
  const py = p => (oz + (p.z - minZ) * sc).toFixed(1);

  let segs = '';
  for (let i = 0; i < mm.pts.length - 1; i++) {
    const a = mm.pts[i], b = mm.pts[i + 1];
    const col = SEG_HEX[a.type] || '#60a5fa';
    segs += `<line x1="${px(a)}" y1="${py(a)}" x2="${px(b)}" y2="${py(b)}" stroke="${col}" stroke-width="5.5" stroke-linecap="round"/>`;
  }
  const st = { x: tr.start[0], z: tr.start[1] };
  return `<svg class="map-preview-svg" viewBox="0 0 ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg">
    <path d="M ${mm.pts.map(p => `${px(p)},${py(p)}`).join(' L ')} Z" fill="none" stroke="rgba(15,23,42,0.85)" stroke-width="10" stroke-linejoin="round"/>
    ${segs}
    <circle cx="${px(st)}" cy="${py(st)}" r="6" fill="#ffffff" stroke="#ef4444" stroke-width="3"/>
  </svg>`;
}

// ════════════════════════════════════════════════════════════════
// 0. 타이틀 화면
// ════════════════════════════════════════════════════════════════
function renderTitle() {
  const hasSave = !!localStorage.getItem(SIM.SAVE);
  $('btn-title-continue').textContent = hasSave ? '이어하기' : '게임 시작';
  $('title-save-info').textContent = hasSave
    ? `보유 ${SAVE.money.toLocaleString()}원 · ${SAVE.wins}승 · 챔피언 뱃지 ${SAVE.badges}/${SIM.TIERS}`
    : '첫 레이스를 시작할 준비가 되었습니다';
}

$('btn-title-continue').onclick = () => { SFX.click(); renderLobby(); showView('lobby'); };
$('btn-title-new').onclick = () => {
  SFX.click();
  if (localStorage.getItem(SIM.SAVE) && !confirm('기존 기록을 초기화하고 처음부터 시작할까요?')) return;
  localStorage.removeItem(SIM.SAVE);
  SAVE = loadSave();
  persist();
  renderLobby();
  showView('lobby');
};
$('btn-title-garage').onclick = () => { SFX.click(); openGarage({ mode: 'shop' }); };

// ════════════════════════════════════════════════════════════════
// 1. 메인 로비 (흐린 공방 + 왼쪽 내 차 정보 + 오른쪽 위계 카드)
// ════════════════════════════════════════════════════════════════
function renderLobby() {
  const myBuild = PARTS.codeToBuild(SAVE.car);
  const myOpt = PARTS.build3DOpt(myBuild);
  const metrics = PARTS.metricsOf(myBuild, SIM);
  const bodyName = PARTS.SLOTS['차체 위'][myBuild['차체 위']]?.n || '기본 차체';

  $('lobby-car-info').innerHTML = `
    <div class="lobby-car-swatch" style="background:${myOpt.bodyCol}"></div>
    <div>
      <div style="font-size:13.5px;font-weight:800;color:#fff">${bodyName}</div>
      <div style="font-size:12px;color:var(--muted);margin-top:2px">예상 최고 ${metrics.kmh}km/h · 총 중량 ${metrics.weight}g</div>
    </div>
    <button class="btn btn-sm" id="lobby-quick-tune">정비</button>`;
  $('lobby-quick-tune').onclick = () => { SFX.click(); openGarage({ mode: 'shop' }); };

  const topIdx = SIM.arenaRival(SAVE.badges, SAVE.tierWins);
  const R = SIM.RIVALS[topIdx];
  const M = SIM.MAPS[SAVE.map] || SIM.MAPS[0];
  const trDef = TRACKS.DEFS[M.key];

  $('lobby-cards').innerHTML = `
    <button class="lobby-card featured" id="lc-arena">
      <div>
        <div class="lc-kicker">01 // 대회 도전</div>
        <div class="lc-title">${R.arena}</div>
        <div class="lc-sub">다음 상대: <b>${R.name}</b> · ${trDef.shortName}</div>
        <span class="lc-pill">상금 +${R.prize.toLocaleString()}원${R.champ && SAVE.badges < SIM.TIERS ? ' · 뱃지 도전' : ''}</span>
      </div>
      <div style="pointer-events:none">${buildCircuitSVG(M.key)}</div>
    </button>

    <div class="lobby-sub-row">
      <button class="lobby-card" id="lc-garage">
        <div class="lc-kicker">02 // 차고 · 부품샵</div>
        <div class="lc-title">차고 조립</div>
        <div class="lc-sub">부품 구매 · 2D 분해 점검</div>
      </button>
      <button class="lobby-card" id="lc-park">
        <div class="lc-kicker">03 // 자유 주행</div>
        <div class="lc-title">공원 자유 대결</div>
        <div class="lc-sub">5대 서킷 연습 · 상금 벌기</div>
      </button>
    </div>

    <div class="lobby-quick-row">
      <button class="lobby-mini-btn" id="lq-badges">뱃지 도감 (${SAVE.badges}/${SIM.TIERS})</button>
      <button class="lobby-mini-btn" id="lq-records">서킷 최고 기록</button>
      <button class="lobby-mini-btn" id="lq-reset">기록 초기화</button>
    </div>`;

  $('lc-arena').onclick = () => { SFX.click(); openArenaLobby(); };
  $('lc-garage').onclick = () => { SFX.click(); openGarage({ mode: 'shop' }); };
  $('lc-park').onclick = () => { SFX.click(); openParkModal(); };
  $('lq-badges').onclick = () => { SFX.click(); openBadgesModal(); };
  $('lq-records').onclick = () => { SFX.click(); openRecordsModal(); };
  $('lq-reset').onclick = () => {
    SFX.click();
    if (!confirm('돈·승수·뱃지·부품을 모두 처음 상태로 되돌릴까요?')) return;
    localStorage.removeItem(SIM.SAVE);
    SAVE = loadSave();
    persist();
    renderLobby();
    toast('처음 상태로 초기화했어요');
  };
}

function openBadgesModal() {
  const layer = $('modal-layer');
  layer.hidden = false;
  layer.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>챔피언 뱃지 도감 (${SAVE.badges} / ${SIM.TIERS})</h2>
        <button class="btn btn-sm" id="bm-close">닫기</button>
      </div>
      <div class="modal-body">
        <div class="badges-grid">
          ${Array.from({ length: SIM.TIERS }, (_, i) => {
            const got = i < SAVE.badges;
            const champ = SIM.RIVALS[i * 2 + 1];
            return `<div class="badge-tile ${got ? '' : 'locked'}">
              <img src="img/ui/badge${i + 1}.png" alt="">
              <b>${champ.arena}</b>
              <span style="font-size:11px;color:var(--muted)">${got ? '획득 완료' : `${champ.name} 격파`}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
  $('bm-close').onclick = () => { SFX.click(); closeModal(); };
}
$('town-badges').onclick = () => { SFX.click(); openBadgesModal(); };

function openRecordsModal() {
  const layer = $('modal-layer');
  layer.hidden = false;
  layer.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>5대 서킷 최고 랩 기록</h2>
        <button class="btn btn-sm" id="rm-close">닫기</button>
      </div>
      <div class="modal-body">
        ${TRACKS.LIST.map(k => {
          const tr = TRACKS.DEFS[k];
          const b = SAVE.best?.[k];
          return `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:6px;background:rgba(255,255,255,0.03);border:1px solid var(--gold-line)">
            <div><b>${tr.name}</b><div style="font-size:11.5px;color:var(--muted)">${tr.tagline}</div></div>
            <b class="num" style="color:${b ? 'var(--gold-bright)' : 'var(--muted)'}">${b ? `${b.toFixed(2)}초` : '미주행'}</b>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  $('rm-close').onclick = () => { SFX.click(); closeModal(); };
}

// ════════════════════════════════════════════════════════════════
// 2. 경기장 로비 & 공원 자유 대결 모달
// ════════════════════════════════════════════════════════════════
function openArenaLobby(pickNormal = false) {
  const topIdx = SIM.arenaRival(SAVE.badges, SAVE.tierWins);
  const canPick = topIdx % 2 === 1;
  const rIdx = canPick && pickNormal ? topIdx - 1 : topIdx;
  const R = SIM.RIVALS[rIdx];
  const M = SIM.MAPS[SAVE.map] || SIM.MAPS[0];
  const trDef = TRACKS.DEFS[M.key];
  const bestLap = SAVE.best?.[M.key];

  const layer = $('modal-layer');
  layer.hidden = false;
  layer.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <h2><img src="img/ui/badge${R.tier + 1}.png" alt="" style="width:26px;height:26px">${R.arena}</h2>
        ${canPick ? `<div class="tab-pills">
          <button class="tab-pill ${rIdx !== topIdx ? 'on' : ''}" id="lb-norm">일반 경기</button>
          <button class="tab-pill ${rIdx === topIdx ? 'on' : ''}" id="lb-champ">챔피언 도전</button>
        </div>` : ''}
      </div>
      <div class="modal-body">
        <div class="lobby-grid">
          <div class="map-preview-box">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:15px">${trDef.name}</strong>
              <span style="font-size:12px;color:var(--gold-bright)">${bestLap ? `최고 랩 ${bestLap.toFixed(2)}초` : '기록 없음'}</span>
            </div>
            ${buildCircuitSVG(M.key)}
            <div style="font-size:12px;color:var(--muted);line-height:1.4">${trDef.tip}</div>
            <div class="map-legend">
              <span><i style="background:#60a5fa"></i>직진</span>
              <span><i style="background:#fbbf24"></i>코너</span>
              <span><i style="background:#34d399"></i>언덕</span>
              <span><i style="background:#a78bfa"></i>360° 고리</span>
              <span><i style="background:#f59e0b"></i>모래</span>
            </div>
          </div>
          <div class="rival-box">
            <div class="rival-top">
              <img class="rival-pic" src="img/rival-${rIdx}.jpg" alt="${R.name}">
              <div>
                <div style="font-size:12px;font-weight:700;color:var(--gold)">${R.champ ? '챔피언' : '도전 상대'} · ${'★'.repeat(R.tier + 1)}${'☆'.repeat(SIM.TIERS - R.tier - 1)}</div>
                <div style="font-size:19px;font-weight:800;margin-top:1px">${R.name}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:3px"><b>${R.kind}</b> · ${R.tip}</div>
              </div>
            </div>
            <canvas id="lobby-car-cv" width="320" height="120" style="width:100%;height:120px;border-radius:6px;background:#14161a;border:1px solid var(--gold-line)"></canvas>
            <div style="font-size:12px;color:var(--muted)">${ARENA_ABOUT[R.tier]}</div>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;background:rgba(255,255,255,0.03);border:1px solid var(--gold-line);padding:10px 14px;border-radius:6px;font-size:13px">
          <span>조립 예산: <b class="num">${R.budget.toLocaleString()}원</b></span>
          <span>·</span>
          <span>입장료: <b>${SAVE.paid ? '납부 완료' : `${SIM.ENTRY.toLocaleString()}원`}</b></span>
          <span>·</span>
          <span>우승 상금: <b style="color:var(--green)">+${R.prize.toLocaleString()}원</b>${R.champ && SAVE.badges < SIM.TIERS ? ' + <b>챔피언 뱃지</b>' : ''}</span>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" id="lb-cancel">닫기</button>
        <button class="btn btn-primary btn-lg" id="lb-go">참가하고 미니카 조립하기 →</button>
      </div>
    </div>`;

  if ($('lb-norm')) $('lb-norm').onclick = () => { SFX.click(); openArenaLobby(true); };
  if ($('lb-champ')) $('lb-champ').onclick = () => { SFX.click(); openArenaLobby(false); };
  $('lb-cancel').onclick = () => { SFX.click(); closeModal(); };
  $('lb-go').onclick = () => {
    SFX.click();
    if (!SAVE.paid && SAVE.money >= SIM.ENTRY) {
      SAVE.money -= SIM.ENTRY;
      SAVE.paid = 1;
      persist();
    }
    closeModal();
    openGarage({ mode: 'arena', rivalIdx: rIdx, mapKey: M.key, budget: R.budget });
  };

  // 상대 차량 2D 프리뷰
  const cv = $('lobby-car-cv');
  if (cv) {
    const ctx = cv.getContext('2d');
    const rc = R.car || ['#ef4444', '#ffffff'];
    drawGarageCar2D(ctx, cv.width, cv.height, { bodyCol: rc[0], stripeCol: rc[1], shell: R.shell ?? 0 }, 0, 0);
  }
}

let parkOppPick = 0;
let parkMapPick = 'park';

function openParkModal() {
  const opps = [
    ...SIM.KIDS.map((k, i) => ({
      id: 'kid-' + i, name: k.name, tag: `공원 연습 ${i + 1}단계`,
      prize: k.prize, lose: k.lose, stat: k.stat,
      car: ['#ef4444', '#ffffff'], shell: i % 3, champ: false
    })),
    ...SIM.RIVALS.filter(r => r.champ && r.tier < SAVE.badges).map(r => ({
      id: 'champ-' + r.tier, name: `${r.name} (챔피언)`, tag: `${r.arena} 복습`,
      prize: Math.round(r.prize * 0.6), lose: 500, stat: r.stat,
      car: r.car, shell: r.shell, champ: true
    }))
  ];
  if (parkOppPick >= opps.length) parkOppPick = 0;
  const opp = opps[parkOppPick];
  const trDef = TRACKS.DEFS[parkMapPick];

  const layer = $('modal-layer');
  layer.hidden = false;
  layer.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>공원 자유 대결 광장</h2>
        <span style="font-size:12px;color:var(--muted)">내 차고의 커스텀 미니카로 자유롭게 달리고 상금을 얻어요</span>
      </div>
      <div class="modal-body">
        <div>
          <div style="font-size:13px;font-weight:800;margin-bottom:6px">1. 연습 상대 선택</div>
          <div class="park-selector-grid" id="pk-opps">
            ${opps.map((o, idx) => `<button class="pick-card ${idx === parkOppPick ? 'on' : ''}" data-i="${idx}">
              <b>${o.name}</b>
              <small>${o.tag} · 승 +${o.prize.toLocaleString()} / 패 +${o.lose}</small>
            </button>`).join('')}
          </div>
        </div>
        <div>
          <div style="font-size:13px;font-weight:800;margin-bottom:6px">2. 달릴 서킷 선택 (5종)</div>
          <div class="park-circuit-grid" id="pk-maps">
            ${TRACKS.LIST.map(k => `<button class="pick-card ${k === parkMapPick ? 'on' : ''}" data-k="${k}">
              <b>${TRACKS.DEFS[k].shortName}</b>
              <small>${SAVE.best?.[k] ? `최고 ${SAVE.best[k].toFixed(2)}초` : '미주행'}</small>
            </button>`).join('')}
          </div>
        </div>
        <div class="map-preview-box" style="flex-direction:row;align-items:center;gap:14px">
          <div style="width:240px;flex:none">${buildCircuitSVG(parkMapPick)}</div>
          <div style="flex:1">
            <div style="font-size:15px;font-weight:800">${trDef.name}</div>
            <div style="font-size:12.5px;color:var(--muted);margin-top:4px;line-height:1.45">${trDef.tagline}</div>
            <div style="font-size:12px;color:var(--gold-bright);margin-top:6px">${trDef.tip}</div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn" id="pk-cancel">닫기</button>
        <div style="display:flex;gap:8px">
          <button class="btn" id="pk-tune">내 차 먼저 세팅하기</button>
          <button class="btn btn-primary btn-lg" id="pk-go">바로 레이스 출발! →</button>
        </div>
      </div>
    </div>`;

  $('pk-opps').onclick = e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    SFX.click(); parkOppPick = +b.dataset.i; openParkModal();
  };
  $('pk-maps').onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    SFX.click(); parkMapPick = b.dataset.k; openParkModal();
  };
  $('pk-cancel').onclick = () => { SFX.click(); closeModal(); };
  $('pk-tune').onclick = () => { SFX.click(); closeModal(); openGarage({ mode: 'shop' }); };
  $('pk-go').onclick = () => {
    SFX.click();
    closeModal();
    enterRaceWithLoading({
      mode: 'park',
      mapKey: parkMapPick,
      myBuild: PARTS.codeToBuild(SAVE.car),
      wear: SAVE.wear.slice(),
      rival: opp
    });
  };
}

// ════════════════════════════════════════════════════════════════
// 3. 2D 레이어 차고 & 부품샵
// ════════════════════════════════════════════════════════════════
let garage = null;
let gRaf = 0;

function stopGarageLoop() {
  if (gRaf) { cancelAnimationFrame(gRaf); gRaf = 0; }
}

function buildTo2DOpt(b) {
  const o3 = PARTS.build3DOpt(b);
  return {
    ...o3,
    botCol: PARTS.SLOTS['차체 아래'][b['차체 아래']]?.col || '#2b303a',
    motCol: PARTS.SLOTS['모터'][b['모터']]?.col || '#9ca3af',
    gearCol: PARTS.SLOTS['기어'][b['기어']]?.col || '#60a5fa',
    batCol: PARTS.SLOTS['전지'][b['전지']]?.col || '#d9a441',
    tireCols: [0, 1, 2, 3].map(i => PARTS.SLOTS['타이어'][b['타이어' + i]]?.col || '#1f2937'),
    rollerCols: [0, 1, 2, 3].map(i => PARTS.SLOTS['롤러'][b['롤러' + i]]?.col || '#d9b675')
  };
}

function startGarageLoop() {
  stopGarageLoop();
  const cv = $('garage-canvas');
  let last = performance.now();
  const tick = now => {
    gRaf = requestAnimationFrame(tick);
    if (!garage || activeView !== 'garage') return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const wrap = cv.parentElement;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(320, wrap.clientWidth);
    const h = Math.max(220, wrap.clientHeight);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }

    const internalTab = ['차체 아래', '모터', '기어', '전지'].includes(garage.tab);
    const targetExp = (garage.exploded || internalTab) ? 1 : 0;
    garage.explodeCur += (targetExp - garage.explodeCur) * Math.min(1, dt * 8);
    if (garage.dyno) garage.wheelPhase += dt * 11;

    const ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    const opt = buildTo2DOpt(garage.hoverBuild || garage.build);
    drawGarageCar2D(ctx, w, h, opt, garage.explodeCur, garage.wheelPhase);
    ctx.restore();
  };
  gRaf = requestAnimationFrame(tick);
}

function openGarage(cfg) {
  showView('garage');
  const isArena = cfg.mode === 'arena';
  const initBuild = isArena
    ? PARTS.smartPreset(cfg.budget, SAVE.badges, cfg.mapKey, SIM)
    : PARTS.codeToBuild(SAVE.car);

  garage = {
    mode: cfg.mode,
    rivalIdx: cfg.rivalIdx ?? 0,
    mapKey: cfg.mapKey || 'park',
    budget: cfg.budget || 0,
    build: { ...initBuild },
    tab: '차체 위',
    quadTarget: 'all',
    hoverBuild: null,
    exploded: false,
    explodeCur: 0,
    dyno: false,
    wheelPhase: 0
  };

  renderGarageUI();
  startGarageLoop();
}

function applyPartToBuild(baseBuild, kind, opt, quadTarget) {
  const next = { ...baseBuild };
  if (PARTS.N[kind]) {
    if (quadTarget === 'all') { for (let i = 0; i < 4; i++) next[kind + i] = opt; }
    else next[kind + quadTarget] = opt;
  } else {
    next[kind] = opt;
  }
  return next;
}

function renderGarageMetrics() {
  const cur = PARTS.metricsOf(garage.build, SIM);
  const hov = garage.hoverBuild ? PARTS.metricsOf(garage.hoverBuild, SIM) : null;
  const dw = hov ? hov.weight - cur.weight : 0;
  $('metrics-card').innerHTML = `
    <div class="metrics-head">
      <span>실전 성능 분석</span>
      <span class="num">총 중량 <b>${cur.weight}g</b>${dw ? ` <span class="${dw < 0 ? 'up' : 'dn'}">(${dw > 0 ? '+' : ''}${dw}g)</span>` : ''}</span>
    </div>
    ${cur.bars.map((b, idx) => {
      const hb = hov ? hov.bars[idx] : null;
      const diff = hb ? hb.val - b.val : 0;
      const posW = diff > 0 ? diff : 0;
      const negW = diff < 0 ? -diff : 0;
      const baseW = diff < 0 ? hb.val : b.val;
      const dTxt = hb && b.key === 'speed' && hov.kmh !== cur.kmh
        ? ` <span class="${hov.kmh > cur.kmh ? 'up' : 'dn'}">${hov.kmh > cur.kmh ? '+' : ''}${hov.kmh - cur.kmh}</span>`
        : diff ? ` <span class="${diff > 0 ? 'up' : 'dn'}">${diff > 0 ? '+' : ''}${diff}</span>` : '';
      return `<div class="m-row">
        <span>${b.label}</span>
        <div class="m-track">
          <div class="m-fill" style="width:${baseW}%"></div>
          ${posW ? `<div class="m-delta-pos" style="left:${b.val}%;width:${posW}%"></div>` : ''}
          ${negW ? `<div class="m-delta-neg" style="left:${hb.val}%;width:${negW}%"></div>` : ''}
        </div>
        <div class="m-val">${b.text}${dTxt}</div>
      </div>`;
    }).join('')}`;
}

function renderGarageUI() {
  if (!garage) return;
  const isArena = garage.mode === 'arena';
  const cost = PARTS.buildCost(garage.build);
  const overBudget = isArena && cost > garage.budget;

  if (isArena) {
    const R = SIM.RIVALS[garage.rivalIdx];
    const tr = TRACKS.DEFS[garage.mapKey];
    const pct = Math.min(100, Math.round((cost / garage.budget) * 100));
    $('garage-context').innerHTML = `
      <div>
        <b>${R.arena} · ${R.name}전</b> (${tr.shortName})<br>
        <span style="font-size:11.5px;color:var(--muted)">${tr.tip}</span>
      </div>
      <div class="budget-bar-wrap">
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800">
          <span>예산 사용</span>
          <span class="num" style="color:${overBudget ? 'var(--red)' : 'var(--ink)'}">${cost.toLocaleString()} / ${garage.budget.toLocaleString()}원</span>
        </div>
        <div class="budget-bar"><i class="${overBudget ? 'over' : ''}" style="width:${pct}%"></i></div>
      </div>`;
  } else {
    const fixCost = PARTS.repairCost(garage.build, SAVE.wear);
    const maxWear = Math.round(100 * Math.max(...SAVE.wear));
    $('garage-context').innerHTML = `
      <div>
        <b>내 차고 · 부품 가게</b><br>
        <span style="font-size:11.5px;color:var(--muted)">구매한 부품은 영구 보유되어 언제든 무료 교체할 수 있어요</span>
      </div>
      <div style="text-align:right;font-size:12px;font-weight:700">
        최대 마모: <b style="color:${maxWear >= 30 ? 'var(--red)' : 'var(--green)'}">${maxWear}%</b>${fixCost ? ` (수리 ${fixCost.toLocaleString()}원)` : ''}
      </div>`;
  }

  $('slot-strip').innerHTML = PARTS.TABS.map(k => {
    const opt = PARTS.N[k] ? garage.build[k + 0] : garage.build[k];
    const col = PARTS.SLOTS[k][opt]?.col || '#64748b';
    return `<button class="slot-chip ${k === garage.tab ? 'on' : ''}" data-k="${k}">
      <span class="sc-dot" style="background:${col}"></span>
      <span class="sc-label">${PARTS.SHORT_NAME[k]}</span>
    </button>`;
  }).join('');

  $('cat-tabs').innerHTML = PARTS.TABS.map(k =>
    `<button class="cat-tab ${k === garage.tab ? 'on' : ''}" data-k="${k}">${PARTS.SHORT_NAME[k]}</button>`
  ).join('');

  $('btn-preset').hidden = !isArena;
  const fixCost = !isArena ? PARTS.repairCost(garage.build, SAVE.wear) : 0;
  $('btn-repair').hidden = isArena || fixCost <= 0;
  if (!isArena && fixCost > 0) {
    $('btn-repair').textContent = `전체 수리 (${fixCost.toLocaleString()}원)`;
    $('btn-repair').disabled = SAVE.money < fixCost;
  }

  const isQuad = !!PARTS.N[garage.tab];
  $('quad-bar').hidden = !isQuad;
  if (isQuad) {
    const curLabel = garage.quadTarget === 'all' ? '4개 한꺼번에 장착' : `${PARTS.QUAD_LABELS[garage.quadTarget]} 개별 장착`;
    $('quad-bar').innerHTML = `
      <span>장착 방식:</span>
      <button class="quad-btn ${garage.quadTarget === 'all' ? 'on' : ''}" data-q="all">4개 일괄</button>
      ${PARTS.QUAD_LABELS.map((lb, i) => `<button class="quad-btn ${garage.quadTarget === i ? 'on' : ''}" data-q="${i}">${lb}</button>`).join('')}
      <span style="margin-left:auto;color:var(--muted);font-size:11px">${curLabel}</span>`;
  }

  const k = garage.tab;
  const list = PARTS.SLOTS[k].map((p, i) => ({ p, i })).sort((a, b) => a.p.pr - b.p.pr);
  const grid = $('parts-grid');
  grid.innerHTML = '';

  for (const { p, i } of list) {
    const reqBadges = SIM.needBadges(p.pr);
    const isLocked = reqBadges > SAVE.badges;
    const isOwned = isArena ? true : SAVE.owned[k].includes(i);
    const isEquipped = isQuad
      ? (garage.quadTarget === 'all' ? [0, 1, 2, 3].every(q => garage.build[k + q] === i) : garage.build[k + garage.quadTarget] === i)
      : garage.build[k] === i;
    const priceLabel = isLocked
      ? `🔒 뱃지 ${reqBadges}개 필요`
      : isArena
        ? `${(p.pr * (isQuad && garage.quadTarget === 'all' ? 4 : 1)).toLocaleString()}원${isQuad && garage.quadTarget === 'all' ? ' (×4)' : ''}`
        : isOwned
          ? '보유중 · 무료 교체'
          : `${p.pr.toLocaleString()}원 구매`;

    const card = document.createElement('button');
    card.className = 'part-card' + (isEquipped ? ' equipped' : '') + (isLocked ? ' locked' : '');
    const tags = PARTS.tagsOf(k, i);
    card.innerHTML = `
      ${isEquipped ? '<span class="eq-pill">장착중</span>' : ''}
      <div class="part-top">
        <div class="part-ico-box"><img alt="${p.n}"></div>
        <div class="part-meta">
          <div class="part-name">${p.n}</div>
          <div class="part-price ${isLocked ? 'lock' : !isArena && isOwned ? 'owned' : ''}">${priceLabel}</div>
        </div>
      </div>
      <div class="part-tags">${tags.map(([t, cls]) => `<span class="ptag ${cls}">${t}</span>`).join('')}</div>`;
    applyPartIcon(card.querySelector('img'), k, i);

    if (!isLocked) {
      card.onmouseenter = () => {
        const chk = PARTS.canEquip(garage.build, k, i);
        if (!chk.ok) return;
        garage.hoverBuild = applyPartToBuild(garage.build, k, i, garage.quadTarget);
        renderGarageMetrics();
      };
      card.onmouseleave = () => {
        if (!garage.hoverBuild) return;
        garage.hoverBuild = null;
        renderGarageMetrics();
      };
      card.onclick = () => {
        const chk = PARTS.canEquip(garage.build, k, i);
        if (!chk.ok) {
          $('garage-warn').textContent = chk.reason;
          $('garage-warn').hidden = false;
          setTimeout(() => { $('garage-warn').hidden = true; }, 2600);
          return;
        }
        if (!isArena && !isOwned) {
          if (SAVE.money < p.pr) { toast(`돈이 모자라요! (${p.pr.toLocaleString()}원 필요)`); return; }
          SAVE.money -= p.pr;
          SAVE.owned[k].push(i);
          persist();
          toast(`${p.n} 구매 완료!`);
        }
        SFX.equip();
        garage.build = applyPartToBuild(garage.build, k, i, garage.quadTarget);
        garage.hoverBuild = null;
        if (!isArena) {
          SAVE.car = PARTS.buildToCode(garage.build);
          persist();
        }
        renderGarageUI();
      };
    }
    grid.append(card);
  }

  $('btn-explode').textContent = garage.exploded ? '조립 보기' : '분해 보기';
  $('btn-dyno').textContent = garage.dyno ? '회전 멈춤' : '바퀴 회전';
  $('garage-foot-info').textContent = overBudget
    ? `예산을 ${(cost - garage.budget).toLocaleString()}원 초과했어요! 부품을 조금 낮춰 주세요`
    : isArena ? `남은 예산 ${(garage.budget - cost).toLocaleString()}원 — 세팅이 끝나면 출발하세요!`
      : '모든 변경은 자동 저장됩니다';
  $('btn-garage-go').disabled = overBudget;
  $('btn-garage-go').textContent = isArena ? '레이스 출발! →' : '저장하고 로비로';
  $('btn-garage-cancel').hidden = !isArena;

  renderGarageMetrics();
}

$('slot-strip').onclick = $('cat-tabs').onclick = e => {
  const b = e.target.closest('[data-k]');
  if (!b || !garage) return;
  SFX.click(); garage.tab = b.dataset.k; garage.quadTarget = 'all'; garage.hoverBuild = null;
  renderGarageUI();
};
$('quad-bar').onclick = e => {
  const b = e.target.closest('[data-q]');
  if (!b || !garage) return;
  SFX.click(); garage.quadTarget = b.dataset.q === 'all' ? 'all' : +b.dataset.q;
  renderGarageUI();
};
$('btn-explode').onclick = () => { if (!garage) return; SFX.click(); garage.exploded = !garage.exploded; renderGarageUI(); };
$('btn-dyno').onclick = () => { if (!garage) return; SFX.click(); garage.dyno = !garage.dyno; renderGarageUI(); };
$('btn-preset').onclick = () => {
  if (!garage) return;
  SFX.equip();
  garage.build = PARTS.smartPreset(garage.budget, SAVE.badges, garage.mapKey, SIM);
  renderGarageUI();
  toast('현재 서킷에 맞춘 추천 세팅을 적용했어요');
};
$('btn-repair').onclick = () => {
  if (!garage) return;
  const c = PARTS.repairCost(garage.build, SAVE.wear);
  if (c <= 0 || SAVE.money < c) return;
  SFX.equip();
  SAVE.money -= c;
  SAVE.wear = Array(13).fill(0);
  persist();
  renderGarageUI();
  toast('모든 부품을 새것처럼 수리했어요!');
};
$('btn-garage-cancel').onclick = () => { SFX.click(); renderLobby(); showView('lobby'); };
$('btn-garage-go').onclick = () => {
  if (!garage) return;
  SFX.click();
  if (garage.mode === 'arena') {
    const R = SIM.RIVALS[garage.rivalIdx];
    enterRaceWithLoading({
      mode: 'arena',
      mapKey: garage.mapKey,
      rivalIdx: garage.rivalIdx,
      myBuild: { ...garage.build },
      wear: Array(13).fill(0),
      rival: { ...R, stat: R.stat }
    });
  } else {
    SAVE.car = PARTS.buildToCode(garage.build);
    persist();
    renderLobby();
    showView('lobby');
  }
};

// ════════════════════════════════════════════════════════════════
// 4. 2D <canvas> 5대 서킷 레이스 + 입장 로딩 컷 + 피트인
// ════════════════════════════════════════════════════════════════
let rRaf = 0;
let raceState = null;

function enterRaceWithLoading(cfg) {
  if (cfg.instantStart) { startRace(cfg); return; }
  const trDef = TRACKS.DEFS[cfg.mapKey || 'park'];
  $('load-tag').textContent = cfg.mode === 'arena' ? `${cfg.rival.arena}` : '공원 자유 대결';
  $('load-title').textContent = `${trDef.name} · ${cfg.rival.name}전`;
  $('load-sub').textContent = trDef.tip;
  showView('loading');
  loadingTimer = setTimeout(() => startRace(cfg), 650);
}

function stopRace() {
  if (rRaf) { cancelAnimationFrame(rRaf); rRaf = 0; }
  SFX.resetRace();
  raceState = null;
}

function drawMinimap(track, mm, cars, cols) {
  const cv = $('minimap-canvas');
  const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  x.clearRect(0, 0, W, H);
  const { minX, minZ, w, h } = mm.bounds;
  const sc = Math.min((W - 18) / w, (H - 16) / h);
  const ox = (W - w * sc) / 2, oz = (H - h * sc) / 2;
  const mx = p => ox + (p.x - minX) * sc;
  const mz = p => oz + (p.z - minZ) * sc;

  x.lineWidth = 6.5; x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = 'rgba(15,23,42,0.85)';
  x.beginPath();
  mm.pts.forEach((p, i) => i ? x.lineTo(mx(p), mz(p)) : x.moveTo(mx(p), mz(p)));
  x.closePath(); x.stroke();

  x.lineWidth = 3.5;
  for (let i = 0; i < mm.pts.length - 1; i++) {
    const a = mm.pts[i], b = mm.pts[i + 1];
    x.strokeStyle = SEG_HEX[a.type] || '#60a5fa';
    x.beginPath(); x.moveTo(mx(a), mz(a)); x.lineTo(mx(b), mz(b)); x.stroke();
  }

  [1, 0].forEach(idx => {
    const c = cars[idx];
    const p = track.samplePath(c.lane ? track.LO : -track.LO, c.u / track.U);
    x.fillStyle = idx === 0 ? '#fde047' : cols[1];
    x.strokeStyle = '#0f172a';
    x.lineWidth = 2;
    x.beginPath(); x.arc(mx(p), mz(p), idx === 0 ? 5.2 : 4.4, 0, Math.PI * 2); x.fill(); x.stroke();
  });
}

function startRace(cfg) {
  showView('race');
  stopRace();

  const track = TRACKS.compileTrack(cfg.mapKey || 'park');
  const renderer = createTrack2DRenderer(track);
  SIM.setTrack(track.simSegments());

  const my3DOpt = PARTS.build3DOpt(cfg.myBuild);
  const rvCarCol = cfg.rival.car || ['#ef4444', '#ffffff'];
  const opts = [
    my3DOpt,
    { bodyCol: rvCarCol[0], stripeCol: rvCarCol[1], shell: cfg.rival.shell ?? 0 }
  ];

  const myRaceStat = PARTS.raceStatOf(cfg.myBuild);
  const isArena = cfg.mode === 'arena';
  const cars = [
    SIM.makeCar('내 차', isArena ? { ...myRaceStat, wear: 0 } : { ...myRaceStat }, 0, (Math.random() * 2 ** 32) >>> 0),
    SIM.makeCar(cfg.rival.name, isArena ? { ...cfg.rival.stat, wear: 0 } : { ...cfg.rival.stat }, 1, (Math.random() * 2 ** 32) >>> 0)
  ];
  if (!isArena) {
    cars[0].seats = cfg.wear.slice();
    SIM.setSeats(cars[0], PARTS.durOf(cfg.myBuild));
  }

  const camModes = ['전체', '방송', '추적'];
  const mm = track.minimapData(180);

  raceState = {
    cfg, track, renderer, opts, cars, mm, sparks: [],
    myBuild: { ...cfg.myBuild },
    cols: [my3DOpt.bodyCol, rvCarCol[0]],
    t: 0, wait: cfg.instantStart ? 0 : 3.2, go: 0,
    speed: 1, camIdx: cfg.camIdx ?? 0, camModes,
    camState: { x: 0, z: 0, scale: 20, ready: false },
    pit: false, ended: false, endAt: 0, shownResult: false,
    lines: [],
    rec: cars.map(() => ({ lap: 0, t0: 0, best: 0, vmax: 0, flips: 0, rolls: 0, minBat: 1 }))
  };

  $('mm-name').textContent = track.shortName;
  $('btn-cam').textContent = `시점: ${camModes[raceState.camIdx]}`;
  $('btn-fast').textContent = '2배속';
  $('race-rush').style.opacity = '0';

  const myRgb = hexToRgb(my3DOpt.bodyCol);
  const myBadgeFg = (0.299 * myRgb.r + 0.587 * myRgb.g + 0.114 * myRgb.b) < 0.48 ? '#ffffff' : '#1e2733';
  const rivalThumb = cfg.mode === 'arena'
    ? `<img class="rc-badge" src="img/rival-${cfg.rivalIdx}.jpg" alt="">`
    : `<div class="rc-badge" style="background:${rvCarCol[0]};color:#fff">R</div>`;

  $('race-cards').innerHTML = `
    <div class="racer-card" id="rcard0">
      <div class="rc-head">
        <div class="rc-badge" style="background:${my3DOpt.bodyCol};color:${myBadgeFg}">나</div>
        <div class="rc-name" id="rnm0">내 차</div>
        <div class="rc-lap num" id="rlap0">0.00바퀴</div>
      </div>
      <div>
        <div class="rc-speed-top"><span>속도</span><span class="num" id="rkm0">0 km/h</span></div>
        <div class="rc-speed-bar"><i id="rsp0" style="width:0%"></i></div>
      </div>
      <div>
        <div class="rc-bat-wrap"><span>배터리</span><span class="num" id="rbt0">⚡ 100%</span></div>
        <div class="rc-bat-bar"><i id="rbb0" style="width:100%"></i></div>
      </div>
      <div class="rc-actions">
        <button class="btn btn-blue btn-sm" id="btn-pit">Z 피트</button>
        ${track.hasLoop || cfg.mapKey === 'hill' ? '<button class="btn btn-sm" id="btn-pull">X 뒤로</button>' : ''}
      </div>
    </div>
    <div class="racer-card" id="rcard1">
      <div class="rc-head">
        ${rivalThumb}
        <div class="rc-name" id="rnm1">${cfg.rival.name}</div>
        <div class="rc-lap num" id="rlap1">0.00바퀴</div>
      </div>
      <div>
        <div class="rc-speed-top"><span>속도</span><span class="num" id="rkm1">0 km/h</span></div>
        <div class="rc-speed-bar"><i id="rsp1" style="width:0%"></i></div>
      </div>
      <div>
        <div class="rc-bat-wrap"><span>배터리</span><span class="num" id="rbt1">⚡ 100%</span></div>
        <div class="rc-bat-bar"><i id="rbb1" style="width:100%"></i></div>
      </div>
    </div>`;

  $('btn-pit').onclick = () => openPitModal();
  if ($('btn-pull')) $('btn-pull').onclick = () => { if (raceState && !raceState.pit && raceState.wait <= 0) SIM.pullBack(raceState.cars[0]); };

  const cv = $('race-canvas');
  let lastNow = null;
  const PACE = 1.28;

  const tick = now => {
    rRaf = requestAnimationFrame(tick);
    const rs = raceState;
    if (!rs) return;
    const rawDt = lastNow == null ? 0.016 : Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
    lastNow = now;
    const dt = rawDt * rs.speed;
    rs.go = Math.max(0, rs.go - rawDt);

    const done = rs.cars[0].done !== null;
    if (done && !rs.ended) { rs.ended = true; rs.endAt = now; }
    const ph = rs.ended ? (now - rs.endAt) / 1000 : -1;
    const win = SIM.ranking(rs.cars)[0] === rs.cars[0];

    if (rs.wait > 0) {
      if (!rs.pit) rs.wait -= rawDt;
      if (rs.wait <= 0) rs.go = 0.85;
    } else if (!rs.pit && !done) {
      const wasFirstHalf = rs.t < SIM.RACE_TIME / 2;
      for (let rem = dt * PACE; rem > 1e-9; rem -= 0.05) {
        const d = Math.min(0.05, rem);
        rs.t += d;
        const nw = SIM.step(rs.cars, rs.t, d);
        rs.lines.push(...nw);
        for (const s of nw) {
          rs.cars.forEach((c, idx) => {
            if (s.startsWith(c.name + ' 코스 밖으로 날아감')) rs.rec[idx].flips++;
            if (s.startsWith(c.name + ' ') && s.includes('못 넘고 뒤로 밀림')) rs.rec[idx].rolls++;
          });
        }
      }
      rs.cars.forEach((c, idx) => {
        const r = rs.rec[idx];
        r.vmax = Math.max(r.vmax, c.speed);
        r.minBat = Math.min(r.minBat, c.battery);
        if (c.lap > r.lap) {
          const lapT = rs.t - r.t0;
          r.best = r.best ? Math.min(r.best, lapT) : lapT;
          r.lap = c.lap; r.t0 = rs.t;
        }
      });
      if (wasFirstHalf && rs.t >= SIM.RACE_TIME / 2) {
        rs.wait = 3.2;
        rs.rec.forEach(r => { r.t0 = rs.t; });
      }
    }

    // 스파크 / 부스트 파티클 생성 및 HUD 갱신
    const boostFlags = [false, false];
    const flipTs = [0, 0];
    rs.cars.forEach((c, idx) => {
      const moving = rs.wait <= 0 && ph < 0 && !rs.pit && !(c.stop > 0) && !(c.flip > 0);
      const f = track.sampleFrame(c.lane ? track.LO : -track.LO, c.u / track.U);
      boostFlags[idx] = !!(c.boost && moving);
      if (c.flip > 0 && ph < 0) flipTs[idx] = 1 - c.flip / SIM.FLIP_TIME;

      if (moving && f.type === '코너' && Math.random() < 0.45 * rs.speed) {
        rs.sparks.push({ x: f.x, z: f.z, col: '#fbbf24', r: 2.2, life: 0.22, maxLife: 0.22 });
      }

      const kmh = Math.round(c.speed * 3.6);
      const spPct = Math.min(100, Math.round((c.speed / 10.5) * 100));
      $('rkm' + idx).textContent = kmh + ' km/h';
      $('rsp' + idx).style.width = spPct + '%';
      const bp = Math.round(c.battery * 100);
      $('rbt' + idx).textContent = `⚡ ${bp}%`;
      const bb = $('rbb' + idx);
      bb.style.width = bp + '%';
      bb.style.background = bp > 45 ? '#4ade80' : bp > 20 ? '#fbbf24' : '#f87171';
      $('rlap' + idx).textContent = SIM.progress(c).toFixed(2) + '바퀴';
    });

    for (let i = rs.sparks.length - 1; i >= 0; i--) {
      rs.sparks[i].life -= rawDt;
      if (rs.sparks[i].life <= 0) rs.sparks.splice(i, 1);
    }

    const me = rs.cars[0];
    $('race-rush').style.opacity = me.boost && rs.wait <= 0 && ph < 0 ? '0.6' : '0';

    const half = SIM.RACE_TIME / 2;
    const rem = Math.max(0, SIM.RACE_TIME - rs.t);
    const p2 = n => String(Math.floor(n)).padStart(2, '0');
    $('race-half').textContent = rs.t < half ? '전반' : '후반';
    $('race-time').textContent = `${Math.floor(rem / 60)}:${p2(rem % 60)}.${p2((rem * 100) % 100)}`;

    const gap = SIM.progress(rs.cars[0]) - SIM.progress(rs.cars[1]);
    $('mm-gap').textContent = (gap >= 0 ? '+' : '') + gap.toFixed(2) + '바퀴';
    $('mm-gap').style.color = gap >= 0 ? '#86efac' : '#fca5a5';

    $('race-say').textContent = rs.pit ? '피트인 정비 중 (시간 정지)'
      : me.flip > 0 && !rs.ended ? `코스 이탈! ${Math.ceil(me.flip)}초 후 복귀 — ${me.why}`
        : me.stop > 0 && !rs.ended ? `피트 정비 완료! ${Math.ceil(me.stop)}초 후 출발`
          : rs.wait > 0 ? `${rs.t < half ? '전반' : '후반'} 출발 준비 ${Math.ceil(rs.wait)}…`
            : rs.go > 0 ? 'GO!'
              : me.tilt > 0.5 && !rs.ended ? `코너 흔들림 경고! ${me.why}`
                : rs.lines.at(-1) || '';

    $('race-big').textContent = rs.ended ? (ph < 1.2 ? 'TIME UP!' : '') : rs.wait > 0 ? Math.ceil(rs.wait) : rs.go > 0 ? 'GO!' : '';

    SFX.race(rs.cars, rs.wait, rs.go, rs.wait <= 0 && !rs.pit && !rs.ended && !(me.stop > 0));
    if (rs.ended && !rs.shownResult && ph >= 1.35) {
      rs.shownResult = true;
      SFX[win ? 'win' : 'lose']();
      showRaceResult(win);
    }

    // 2D 캔버스 렌더
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(400, cv.parentElement.clientWidth);
    const h = Math.max(300, cv.parentElement.clientHeight);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    rs.renderer.render(ctx, w, h, {
      cars: rs.cars,
      opts: rs.opts,
      camMode: rs.camModes[rs.camIdx],
      camState: rs.camState,
      sparks: rs.sparks,
      boostFlags,
      flipTs
    });
    ctx.restore();

    drawMinimap(track, mm, rs.cars, rs.cols);
  };
  rRaf = requestAnimationFrame(tick);
}

$('btn-cam').onclick = () => {
  if (!raceState) return;
  SFX.click();
  raceState.camIdx = (raceState.camIdx + 1) % raceState.camModes.length;
  $('btn-cam').textContent = `시점: ${raceState.camModes[raceState.camIdx]}`;
};
$('btn-fast').onclick = () => {
  if (!raceState) return;
  SFX.click();
  raceState.speed = raceState.speed === 1 ? 2 : 1;
  $('btn-fast').textContent = raceState.speed === 1 ? '2배속' : '1배속';
};
$('btn-quit').onclick = () => {
  if (!raceState) return;
  if (!confirm('이번 경주를 포기하고 로비로 돌아갈까요?')) return;
  stopRace(); renderLobby(); showView('lobby');
};

function openPitModal() {
  const rs = raceState;
  if (!rs || rs.pit || rs.ended) return;
  const isHalfBreak = rs.wait > 0 && rs.t >= SIM.RACE_TIME / 2;
  if (rs.wait > 0 && !isHalfBreak) return;
  rs.pit = true;
  SFX.stopEngine();

  const me = rs.cars[0];
  const batPct = Math.round(me.battery * 100);
  const layer = $('modal-layer');
  layer.hidden = false;
  layer.innerHTML = `
    <div class="modal-card pit-card">
      <div class="modal-head">
        <h2>피트인 긴급 정비</h2>
        <span style="font-size:12px;color:var(--gold-bright)">${isHalfBreak ? '전후반 교체 시간 — 정차 패널티 없음!' : '복귀 시 3초 정차 패널티'}</span>
      </div>
      <div class="modal-body">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px;border-radius:6px;background:rgba(255,255,255,0.03);border:1px solid var(--gold-line)">
          <div>
            <b>건전지 즉시 교체</b>
            <div style="font-size:12px;color:var(--muted)">현재 전지 잔량: ${batPct}% → 새 전지 100%</div>
          </div>
          <button class="btn btn-green" id="pit-bat">새 전지로 교체 (무료)</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px;border-radius:6px;background:rgba(255,255,255,0.03);border:1px solid var(--gold-line)">
          <div>
            <b>기어비 빠른 조정</b>
            <div style="font-size:12px;color:var(--muted)">코스 상황에 맞게 보유 기어로 즉석 교체</div>
          </div>
          <select id="pit-gear" style="padding:6px 10px;border-radius:6px;border:1px solid var(--gold-line);background:#181a1f;color:#fff;font-weight:700">
            ${(rs.cfg.mode === 'arena' ? PARTS.SLOTS['기어'].map((_, i) => i).filter(i => SIM.needBadges(PARTS.SLOTS['기어'][i].pr) <= SAVE.badges) : SAVE.owned['기어'])
              .map(i => `<option value="${i}" ${rs.myBuild['기어'] === i ? 'selected' : ''}>${PARTS.SLOTS['기어'][i].n} (${PARTS.SLOTS['기어'][i].ratio.join(':')})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-foot">
        <span style="font-size:12px;color:var(--muted)">정비를 마치면 바로 트랙으로 복귀합니다</span>
        <button class="btn btn-primary" id="pit-done">트랙 복귀</button>
      </div>
    </div>`;

  let replacedBat = false;
  $('pit-bat').onclick = e => {
    SFX.equip(); replacedBat = true;
    e.currentTarget.textContent = '교체 예약 완료 ✓';
    e.currentTarget.disabled = true;
  };
  $('pit-done').onclick = () => {
    SFX.click();
    const newGear = +$('pit-gear').value;
    if (replacedBat) me.battery = 1;
    if (newGear !== rs.myBuild['기어']) {
      rs.myBuild['기어'] = newGear;
      const st = PARTS.raceStatOf(rs.myBuild);
      Object.assign(me.stat, st);
      if (rs.cfg.mode === 'arena') me.stat.wear = 0;
    }
    me.flip = 0; me.tilt = 0;
    if (!isHalfBreak) me.stop = 3;
    rs.pit = false;
    closeModal();
  };
}

function showRaceResult(win) {
  const rs = raceState;
  const cfg = rs.cfg;
  const prize = win ? cfg.rival.prize : (cfg.rival.lose || 0);
  const mk = cfg.mapKey;
  const prevBest = SAVE.best?.[mk];
  const myRec = rs.rec[0];
  const isNewBest = myRec.best > 0 && (!prevBest || myRec.best < prevBest);

  let badgeEarned = false;
  let endingNow = false;
  if (isNewBest) SAVE.best[mk] = +myRec.best.toFixed(2);
  if (cfg.mode === 'arena') {
    const prevBadges = SAVE.badges;
    const isChamp = cfg.rival.champ;
    SAVE.money += prize;
    SAVE.paid = 0;
    if (win) {
      SAVE.wins += 1;
      if (isChamp && SAVE.badges < SIM.TIERS) {
        SAVE.badges += 1;
        SAVE.tierWins = 0;
        badgeEarned = true;
        if (prevBadges < SIM.TIERS && SAVE.badges === SIM.TIERS) endingNow = true;
      } else {
        SAVE.tierWins += 1;
      }
    }
    SAVE.map = Math.floor(Math.random() * SIM.MAPS.length);
  } else {
    SAVE.money += prize;
    if (rs.cars[0].seats) SAVE.wear = rs.cars[0].seats.map(w => +w.toFixed(3));
  }
  persist();

  const loseTip = !win ? (
    myRec.flips > 0 ? '코너에서 이탈했어요 → 롤러 안정성이나 윙 달린 상부(다운포스)를 높여 보세요'
      : myRec.rolls > 0 ? '언덕·고리에서 밀렸어요 → 토크 모터·안정 기어·가벼운 차체가 유리해요'
        : myRec.minBat < 0.18 ? '후반 전지가 부족했어요 → 대용량 전지·절전 모터 또는 Z 피트 교체를 써 보세요'
          : myRec.vmax < rs.rec[1].vmax - 0.25 ? '직선 최고 속도가 밀렸어요 → 고속 모터·빠른 기어·저저항 차체로 바꿔 보세요'
            : '가속과 코너 유지력이 살짝 아쉬워요 → 경량 차체나 윤활 높은 기어·롤러를 써 보세요'
  ) : '';

  const order = win ? [0, 1] : [1, 0];
  const layer = $('modal-layer');
  layer.hidden = false;
  layer.innerHTML = `
    <div class="modal-card result-card">
      <div class="modal-head">
        <h2>${win ? (endingNow ? '🏆 전국 챔피언 달성!' : '레이스 승리!') : '아쉬운 패배…'}</h2>
        ${badgeEarned ? `<span style="background:var(--gold);color:#1a1510;padding:4px 10px;border-radius:99px;font-size:12px;font-weight:800">챔피언 뱃지 획득!</span>` : ''}
      </div>
      <div class="modal-body">
        ${order.map((idx, rank) => {
          const c = rs.cars[idx], r = rs.rec[idx];
          return `<div style="display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:6px;background:rgba(255,255,255,0.03);border:1px solid ${rank === 0 ? 'var(--gold)' : 'var(--gold-line)'}">
            <div style="font-size:18px;font-weight:800;color:${rank === 0 ? 'var(--gold-bright)' : 'var(--muted)'}">${rank === 0 ? '1위' : '2위'}</div>
            <div style="flex:1">
              <div style="display:flex;justify-content:space-between;align-items:baseline">
                <strong style="font-size:16px">${c.name}${idx === 0 ? ' (나)' : ''}</strong>
                <span class="num" style="font-weight:800;color:var(--gold-bright)">${SIM.progress(c).toFixed(2)} 바퀴</span>
              </div>
              <div style="font-size:12.5px;color:var(--muted);margin-top:3px">
                최고 랩 ${r.best ? r.best.toFixed(2) + '초' + (idx === 0 && isNewBest ? ' ★신기록' : '') : '없음'}
                · 최고 ${Math.round(r.vmax * 3.6)}km/h
                ${r.flips ? ` · 이탈 ${r.flips}회` : ''}${r.rolls ? ` · 밀림 ${r.rolls}회` : ''}
              </div>
            </div>
          </div>`;
        }).join('')}
        ${prize > 0 ? `<div style="font-size:14px;font-weight:800;color:var(--green);text-align:center">상금 +${prize.toLocaleString()}원 획득!${badgeEarned ? ' (가게에 새 티어 부품이 해금되었어요!)' : ''}</div>` : ''}
        ${loseTip ? `<div style="padding:10px 14px;border-radius:6px;background:rgba(217,182,117,0.1);border:1px solid var(--gold-line);font-size:12.5px;color:var(--gold-bright)">💡 튜닝 조언: ${loseTip}</div>` : ''}
      </div>
      <div class="modal-foot">
        <button class="btn" id="res-town">로비로</button>
        <button class="btn btn-primary btn-lg" id="res-again">${cfg.mode === 'arena' && !win ? '다시 세팅하고 재도전' : '계속하기'}</button>
      </div>
    </div>`;

  $('res-town').onclick = () => { SFX.click(); stopRace(); renderLobby(); showView('lobby'); };
  $('res-again').onclick = () => {
    SFX.click();
    const prevCfg = cfg;
    stopRace();
    if (prevCfg.mode === 'arena' && !win) {
      openGarage({ mode: 'arena', rivalIdx: prevCfg.rivalIdx, mapKey: prevCfg.mapKey, budget: prevCfg.rival.budget });
    } else {
      renderLobby();
      showView('lobby');
    }
  };
}

// 단축키
addEventListener('keydown', e => {
  if (e.repeat || activeView !== 'race' || !raceState) return;
  if (e.code === 'KeyZ') openPitModal();
  if (e.code === 'KeyX' && (raceState.track.hasLoop || raceState.cfg.mapKey === 'hill') && !raceState.pit && raceState.wait <= 0) {
    SIM.pullBack(raceState.cars[0]);
  }
  if (e.code === 'KeyC') $('btn-cam').click();
});

// ── 시작 분기 & 자동 점검(?auto) / 화면 QA 쿼리(?view=...) ──
const Q = new URLSearchParams(location.search);
renderTitle();

if (Q.has('auto')) {
  const errs = [];
  const chk = (c, m) => { if (!c) errs.push(m); };
  for (const k of TRACKS.LIST) {
    const tr = TRACKS.compileTrack(k);
    chk(tr.closed, `트랙 ${k} 미닫힘`);
  }
  const pb = PARTS.smartPreset(40000, 0, 'flat', SIM);
  chk(PARTS.buildCost(pb) <= 40000, '예산 추천 세팅 초과');
  chk(PARTS.metricsOf(pb, SIM).bars.length === 5, '성능 바 5종 누락');
  chk(!!$('view-title') && !!$('view-lobby') && !!$('view-garage') && !!$('view-race'), '필수 2D 뷰 누락');
  document.title = errs.length ? '점검 실패: ' + errs.join(' / ') : '점검 통과';
} else if (Q.get('view') === 'lobby') {
  renderLobby();
  showView('lobby');
} else if (Q.get('view') === 'garage' || location.hash === '#garage') {
  openGarage({ mode: Q.get('mode') === 'arena' ? 'arena' : 'shop', budget: 40000, mapKey: Q.get('map') || 'flat', rivalIdx: 0 });
  if (Q.get('explode') === '1') { garage.exploded = true; garage.explodeCur = 1; renderGarageUI(); }
} else if (Q.get('view') === 'arena') {
  renderLobby();
  showView('lobby');
  openArenaLobby();
} else if (Q.get('view') === 'park') {
  renderLobby();
  showView('lobby');
  openParkModal();
} else if (Q.get('view') === 'race') {
  const mk = Q.get('map') || 'ring';
  const rv = SIM.RIVALS[+Q.get('rival') || 0];
  startRace({
    mode: Q.get('mode') === 'park' ? 'park' : 'arena',
    mapKey: mk,
    rivalIdx: +Q.get('rival') || 0,
    camIdx: +(Q.get('cam') || 0),
    instantStart: true,
    myBuild: PARTS.smartPreset(60000, 3, mk, SIM),
    wear: Array(13).fill(0),
    rival: { ...rv, stat: rv.stat }
  });
} else {
  showView('title');
}
