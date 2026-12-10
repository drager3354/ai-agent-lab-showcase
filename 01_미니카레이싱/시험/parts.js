// 미니카 부품 카탈로그·능력치 계산·3D 매핑 단일 원본 (브라우저 + Node 공용)
(function (root) {
  const RACE = ['P', 'V', 'G', 'w', 'drag', 'gs', 'rs', 'stab', 'mu', 'drain', 'wear', 'wing'];
  const SLOTS = {
    '차체 위': [
      { n: '두꺼운 플라스틱 상부', col: '#ffcc1f', pr: 2000, w: 170, dur: 80, drag: 16 },
      { n: '얇은 플라스틱 상부', col: '#2f7cf6', pr: 2000, w: 100, dur: 60, drag: 28 },
      { n: '카본 보강 상부', col: '#f5f5f5', pr: 6500, w: 80, dur: 45, drag: 8 },
      { n: '대형 상부', col: '#3aa655', big: 1, pr: 5500, w: 180, dur: 85, drag: 22 },
      { n: '강철 상부', col: '#7d8590', pr: 8000, w: 250, dur: 110, drag: 18 }
    ],
    '차체 아래': [
      { n: '두꺼운 플라스틱 하부', pr: 2000, w: 180, dur: 70, drag: 18 },
      { n: '얇은 플라스틱 하부', pr: 2000, w: 110, dur: 55, drag: 30 },
      { n: '유선형 하부', col: '#4aa8ff', pr: 6000, w: 150, dur: 55, drag: 8 },
      { n: '강철 하부', col: '#b8c0cc', pr: 7500, w: 300, dur: 110, drag: 14 },
      { n: '카본 보강 하부', col: '#1c1f26', pr: 9000, w: 90, dur: 40, drag: 7 }
    ],
    '모터': [
      { n: '기본 모터', pr: 3000, w: 200, dur: 70, top: 200, acc: 1200, pow: 40 },
      { n: '토크 모터', pr: 3600, w: 230, dur: 70, top: 160, acc: 1800, pow: 50 },
      { n: '고회전 모터', pr: 4200, w: 200, dur: 65, top: 280, acc: 950, pow: 55 },
      { n: '절전 모터', col: '#3b9b82', pr: 6000, w: 180, dur: 85, top: 215, acc: 1150, pow: 28 },
      { n: '강력 토크 모터', col: '#66549e', pr: 9000, w: 260, dur: 65, top: 190, acc: 2000, pow: 65 },
      { n: '질주 모터', col: '#b84b76', pr: 11000, w: 210, dur: 55, top: 300, acc: 1000, pow: 75 }
    ],
    '기어': [
      { n: '중간 기어', pr: 2000, w: 20, dur: 75, ratio: [3, 5], smooth: 80, tip: '어느 코스나 무난한 만능 기어' },
      { n: '빠른 기어', pr: 3000, w: 20, dur: 65, ratio: [3, 4], smooth: 85, tip: '최고 속도↑ 가속↓ (직선 유리)' },
      { n: '안정 기어', pr: 3000, w: 22, dur: 90, ratio: [1, 2], smooth: 75, tip: '출발·오르막·고리 강함' },
      { n: '등반 기어', col: '#4b82b5', pr: 6500, w: 22, dur: 50, ratio: [2, 5], smooth: 90, tip: '오르막·고리 특화 (최고속 낮음)' },
      { n: '질주 기어', col: '#c44d42', pr: 9000, w: 20, dur: 35, ratio: [5, 6], smooth: 100, tip: '극한 최고속, 대신 잘 닳음' }
    ],
    '전지': [
      { n: '건전지', pr: 1000, w: 200, dur: 50 },
      { n: '니켈수소 전지', pr: 4000, w: 250, dur: 82 },
      { n: '고용량 충전지', col: '#3b72b8', pr: 6000, w: 320, dur: 90 },
      { n: '경량 전지', col: '#cfa93e', pr: 2500, w: 120, dur: 30 }
    ],
    '타이어': [
      { n: '플라스틱 타이어', pr: 800, w: 50, dur: 70, grip: 60 },
      { n: '대경 타이어', big: 1, pr: 2500, w: 80, dur: 85, grip: 85, stab: 10 },
      { n: '고무 소경 타이어', pr: 3000, w: 60, dur: 80, grip: 90 },
      { n: '스펀지 타이어', col: '#c9483e', pr: 3500, w: 55, dur: 40, grip: 100 },
      { n: '경질 타이어', col: '#5a5f6a', pr: 2000, w: 45, dur: 100, grip: 45 },
      { n: '저마찰 경량 타이어', col: '#dce2ea', pr: 3000, w: 30, dur: 60, grip: 65 }
    ],
    '롤러': [
      { n: '플라스틱 롤러', pr: 500, w: 20, dur: 60, stab: 50, smooth: 50 },
      { n: '매끈 롤러', col: '#d9ad3b', pr: 1500, w: 20, dur: 40, stab: 30, smooth: 85 },
      { n: '고무링 롤러', col: '#3c8f58', pr: 2500, w: 30, dur: 100, stab: 90, smooth: 42 },
      { n: '알루미늄 롤러', col: '#9ea8b6', pr: 6000, w: 30, dur: 85, stab: 80, smooth: 70 },
      { n: '알루미늄 베어링 롤러', col: '#c44d42', pr: 6500, w: 15, dur: 35, stab: 55, smooth: 100 },
      { n: '대경 고무링 롤러', col: '#6d5aa6', pr: 7500, w: 45, dur: 90, stab: 95, smooth: 55 }
    ]
  };

  const R_UP = 0.08, R_DOWN = 0.15, R_PR = 0.35, R_TOP = 0.6;
  const ORIG = Object.fromEntries(Object.entries(SLOTS).map(([k, v]) => [k, v.slice()]));
  const gen = (kind, s, o) => {
    const A = ORIG[kind];
    const best = f => Math.max(...A.map(x => x[f] || 0));
    const low = f => Math.min(...A.map(x => x[f]).filter(v => v));
    const r = { pr: Math.round(best('pr') * (1 + R_PR) ** s / 100) * 100, dur: Math.round(best('dur') * (1 + R_UP) ** s) };
    if (best('top')) r.top = Math.round(best('top') * R_TOP * (1 + R_UP) ** (s / 2));
    for (const f of ['acc', 'grip', 'smooth', ...(kind === '롤러' ? ['stab'] : [])]) {
      if (best(f)) r[f] = Math.min(f === 'smooth' ? 100 : 1e9, Math.round(best(f) * (1 + R_UP) ** s));
    }
    for (const f of ['w', 'drag']) if (isFinite(low(f))) r[f] = Math.round(low(f) * (1 - R_DOWN) ** s);
    for (const f in o.x || {}) if (r[f]) r[f] = Math.round(r[f] * o.x[f]);
    SLOTS[kind].push({ ...r, ...o });
  };
  const vari = (kind, i, o, x) => {
    const p = ORIG[kind][i], r = { ...p, ...o };
    for (const f in x) r[f] = Math.round(p[f] * x[f]);
    SLOTS[kind].push(r);
  };

  const HOLE = { w: 0.82, drag: 1.12, dur: 0.75 }, FRP = { w: 0.7, drag: 0.55, dur: 0.9 };
  vari('차체 위', 0, { n: '두꺼운 구멍 상부', pr: 3500, col: '#e9ecef' }, HOLE);
  vari('차체 위', 1, { n: '얇은 구멍 상부', pr: 3500, col: '#c9d1da' }, HOLE);
  vari('차체 위', 0, { n: 'FRP 보강 두꺼운 상부', pr: 6800, col: '#7fd1a8' }, FRP);
  vari('차체 위', 1, { n: 'FRP 보강 얇은 상부', pr: 6800, col: '#5fb98d' }, { w: 0.85, drag: 0.6, dur: 0.9 });
  vari('차체 아래', 0, { n: '두꺼운 구멍 하부', pr: 3500, col: '#e9ecef' }, HOLE);
  vari('차체 아래', 1, { n: '얇은 구멍 하부', pr: 3500, col: '#c9d1da' }, HOLE);
  vari('차체 아래', 0, { n: 'FRP 보강 두꺼운 하부', pr: 6800, col: '#7fd1a8' }, FRP);
  vari('차체 아래', 1, { n: 'FRP 보강 얇은 하부', pr: 7100, col: '#5fb98d' }, { w: 0.85, drag: 0.6, dur: 0.9 });

  gen('차체 위', 2, { n: '티타늄 상부', col: '#9fb0c8', x: { w: 1.35 } });
  gen('차체 위', 3, { n: '미스릴 상부', col: '#7cf3ff' });
  gen('차체 아래', 2, { n: '티타늄 하부', col: '#9fb0c8', x: { w: 1.35 } });
  gen('차체 아래', 3, { n: '미스릴 하부', col: '#7cf3ff' });
  gen('모터', 2, { n: '수작업 감은 초토크 모터', col: '#c96e28', pow: 85 });
  gen('모터', 3, { n: '플라즈마 모터', col: '#7d5aa8', pow: 60 });
  gen('기어', 1, { n: '황동 기어', col: '#c4963c', ratio: [5, 9], w: 30, tip: '빠르고 잘 안 닳음 (조금 무거움)' });
  gen('기어', 2, { n: '카본 강화 기어', col: '#3b4250', ratio: [2, 3], tip: '최고 속도↑↑, 가볍고 매끈' });
  gen('기어', 3, { n: '괴물 기어', col: '#b53b44', ratio: [7, 10], tip: '최고 속도 최상, 초내구' });
  gen('전지', 1, { n: '경량 리튬 전지', col: '#6fa34f' });
  gen('전지', 2, { n: '고출력 리튬 전지', col: '#488fb8' });
  gen('전지', 3, { n: '초전도 전지', col: '#7d6bb0' });
  gen('전지', 4, { n: '핵 전지', col: '#5c9c4a' });
  gen('타이어', 2, { n: '카본 슬릭 타이어', col: '#2b303c' });
  gen('타이어', 3, { n: '젤 타이어', col: '#5b9eb0' });
  gen('롤러', 2, { n: '세라믹 베어링 롤러', col: '#d8ccb4' });
  gen('롤러', 3, { n: '자석 부상 롤러', col: '#a35a8a' });

  gen('차체 위', 1, { n: '두랄루민 상부', col: '#d6dde6' });
  gen('차체 위', 2.5, { n: '그래핀 상부', col: '#3b3f4a' });
  gen('차체 위', 3.5, { n: '별빛 합금 상부', col: '#ffe27a' });
  gen('차체 아래', 0.5, { n: '두랄루민 하부', col: '#c2cbd6' });
  gen('차체 아래', 1.3, { n: '마그네슘 하부', col: '#a8bfa9' });
  gen('차체 아래', 2.5, { n: '그래핀 하부', col: '#3b404c' });
  gen('모터', 0.7, { n: '튜닝 토크 모터', col: '#cc922c', pow: 70 });
  gen('모터', 1.3, { n: '레이스 토크 모터', col: '#c4523a', pow: 78 });
  gen('기어', 0.5, { n: '강철 기어', col: '#8f9aa8', ratio: [5, 8], tip: '중간보다 빠르고 튼튼' });
  gen('기어', 2.5, { n: '티타늄 기어', col: '#8ca0b8', ratio: [9, 13], tip: '빠르고 가벼운 고속 기어' });
  gen('전지', 3.5, { n: '양자 전지', col: '#a8749e' });
  gen('전지', 4.5, { n: '반물질 전지', col: '#cdd4e2' });
  gen('타이어', 4, { n: '하이그립 타이어', col: '#5c4334' });
  gen('타이어', 4.5, { n: '나노 고무 타이어', col: '#4e63a8' });
  gen('타이어', 5, { n: '흡착 타이어', col: '#3d9663' });
  gen('타이어', 5.5, { n: '진공 흡착 타이어', col: '#328f85' });
  gen('타이어', 6, { n: '반중력 타이어', col: '#b8c2d6' });
  gen('롤러', 1, { n: '티타늄 롤러', col: '#94a4b8' });
  gen('롤러', 2.5, { n: '카본 베어링 롤러', col: '#363c48' });
  gen('롤러', 3.6, { n: '공기 부상 롤러', col: '#8eb8cc' });

  vari('차체 위', 0, { n: '윙 달린 두꺼운 상부', pr: 4500, col: '#ff5a4e', wing: 40 }, { drag: 1.25 });
  vari('차체 위', 1, { n: '윙 달린 얇은 상부', pr: 4500, col: '#ff8a3d', wing: 40 }, { drag: 1.25 });
  vari('차체 위', 2, { n: '카본 대형 윙 상부', pr: 9000, col: '#2b2f38', wing: 80 }, { drag: 1.5 });
  for (const o of SLOTS['차체 위']) o.wing ??= 0;

  const OPTCOL = {
    '차체 아래': ['#5a6272', '#9aa6b8', '#33373f'],
    '모터': ['#d9822b', '#c4493e', '#3b72b8'],
    '기어': ['#d9ad3b', '#4d9c66', '#4b82b5'],
    '전지': ['#3c9c62', '#c4493e'],
    '타이어': ['#2a2a2a', '#2a2a2a', '#8a3b2a'],
    '롤러': ['#f3f4f6', '#9ea8b6']
  };
  for (const k of Object.keys(SLOTS)) {
    SLOTS[k].forEach((o, i) => { if (!o.col) o.col = OPTCOL[k]?.[i] || '#7c8696'; });
  }

  const KINDS = Object.keys(SLOTS);
  const TABS = ['차체 위', '차체 아래', '모터', '기어', '전지', '타이어', '롤러'];
  const SHORT_NAME = { '차체 위': '상부', '차체 아래': '하부', '모터': '모터', '기어': '기어', '전지': '전지', '타이어': '타이어', '롤러': '롤러' };
  const QUAD_LABELS = ['앞좌', '뒤좌', '앞우', '뒤우'];
  const N = { '타이어': 4, '롤러': 4 };
  const SEAT = KINDS.flatMap(k => N[k] ? [...Array(N[k])].map((_, i) => ({ k, key: k + i, i })) : [{ k, key: k }]);
  const D0 = SEAT.reduce((a, t) => a + SLOTS[t.k][0].dur, 0);
  const ZERO = { w: 0, dur: 0, drag: 0, top: 0, acc: 0, pow: 0, ratio: [0, 1], smooth: 0, grip: 0, stab: 0, wing: 0 };

  // 아이콘·3D 원형 매핑
  const ICONS = {
    '차체 위': { top_00_basic: [0, 2, 4, 7, 12], top_01_carbon_wing: [16], top_02_slim: [1, 8, 11], top_03_large: [3], top_04_hole: [5, 6], top_05_wing: [14, 15], top_06_star_alloy: [13, 9, 10] },
    '차체 아래': { bot_00_basic: [0, 1, 11, 12], bot_01_aero: [2], bot_02_hole: [5, 6, 8], bot_03_frp_carbon: [4, 7, 13], bot_04_titanium: [9, 3, 10] },
    '모터': { mot_00_basic: [0], mot_01_highspeed: [2, 5], mot_02_torque: [1, 8, 9], mot_03_eco: [3], mot_04_super_torque: [6, 4], mot_05_plasma: [7] },
    '기어': { gear_00_mid: [0, 8], gear_01_fast: [1], gear_02_climb: [3, 2], gear_03_carbon: [6], gear_04_metal: [5, 4], gear_05_titanium: [9, 7] },
    '전지': { bat_00_dry: [0, 3], bat_01_nimh: [1, 2], bat_02_lithium: [4, 5], bat_03_supercond: [6, 7], bat_04_quantum: [8, 9] },
    '타이어': { tire_00_rubber: [2, 0, 4, 5, 9], tire_01_large: [1], tire_02_sponge: [3, 7, 8, 10], tire_03_antigrav: [12, 6, 11] },
    '롤러': { roll_00_alu_ring: [3, 1, 2, 4, 5, 9], roll_01_plastic: [0, 6], roll_02_maglev: [7, 8, 10] }
  };
  const ISTAT = {
    bat_00_dry: [138, 0.41, 0.45], bat_01_nimh: [152, 0.43, 0.3], bat_02_lithium: [352, 0.3, 0.25], bat_03_supercond: [182, 0.34, 0.23], bat_04_quantum: [238, 0.43, 0.33],
    bot_00_basic: [222, 0.21, 0.1], bot_01_aero: [208, 0.52, 0.63], bot_02_hole: [222, 0.46, 0.08], bot_03_frp_carbon: [228, 0.18, 0.09], bot_04_titanium: [278, 0.5, 0.05],
    gear_00_mid: [52, 0.46, 0.52], gear_01_fast: [352, 0.31, 0.34], gear_02_climb: [158, 0.37, 0.25], gear_03_carbon: [222, 0.19, 0.07], gear_04_metal: [38, 0.44, 0.28], gear_05_titanium: [208, 0.37, 0.3],
    mot_00_basic: [198, 0.6, 0.07], mot_01_highspeed: [348, 0.31, 0.34], mot_02_torque: [138, 0.34, 0.23], mot_03_eco: [208, 0.62, 0.24], mot_04_super_torque: [18, 0.3, 0.37], mot_05_plasma: [268, 0.22, 0.2],
    roll_00_alu_ring: [218, 0.55, 0.16], roll_01_plastic: [48, 0.64, 0.35], roll_02_maglev: [182, 0.57, 0.18],
    tire_00_rubber: [48, 0.27, 0.29], tire_01_large: [222, 0.4, 0.11], tire_02_sponge: [352, 0.47, 0.24], tire_03_antigrav: [222, 0.21, 0.17],
    top_00_basic: [218, 0.48, 0.55], top_01_carbon_wing: [218, 0.48, 0.55], top_02_slim: [218, 0.48, 0.55], top_03_large: [218, 0.48, 0.55], top_04_hole: [218, 0.48, 0.55], top_05_wing: [218, 0.48, 0.55], top_06_star_alloy: [218, 0.48, 0.55]
  };
  const ICO = {};
  for (const k in ICONS) for (const [f, ps] of Object.entries(ICONS[k])) ps.forEach((i, n) => { (ICO[k] ??= {})[i] = { f, orig: k !== '차체 위' && !n }; });

  const MY_SHELL = [0, 2, 0, 3, 0, 4, 4, 0, 2, 6, 6, 2, 0, 6, 5, 5, 1];
  const BOT_KIND = [0, 0, 1, 4, 3, 2, 2, 3, 2, 4, 4, 0, 0, 3];
  const TIRE_KIND = [0, 1, 0, 2, 0, 0, 3, 2, 2, 0, 2, 3, 3];
  const ROLL_KIND = [1, 0, 0, 0, 0, 0, 1, 2, 2, 0, 2];

  function codeToBuild(code) {
    const s = /^[0-9a-z]{13}$/.test(code) ? code : '0'.repeat(13);
    const o = {};
    SEAT.forEach((t, idx) => {
      const v = parseInt(s[idx], 36);
      o[t.key] = v >= 0 && v < SLOTS[t.k].length ? v : 0;
    });
    return o;
  }

  function buildToCode(o) {
    return SEAT.map(t => {
      const v = o[t.key];
      return (v >= 0 && v < SLOTS[t.k].length ? v : 0).toString(36);
    }).join('');
  }

  function statOf(o) {
    if (SEAT.every(t => o[t.key] < 0)) {
      return { w: 0, drag: 0, top: 0, accel: 0, roller: 0, torque: 0, grip: 0, drain: 0, wear: 0, P: 0, V: 0, G: 0, gs: 0, rs: 0, stab: 0, mu: 0, wing: 0 };
    }
    const p = SEAT.map(t => o[t.key] < 0 ? ZERO : SLOTS[t.k][o[t.key]]);
    const at = k => p[SEAT.findIndex(t => t.k === k)];
    const avg = (k, f) => SEAT.reduce((a, t, i) => a + (t.k === k ? p[i][f] : 0), 0) / N[k];
    const m = at('모터'), g = at('기어').ratio, r = g[0] / g[1] - 0.6, body = at('차체 아래');
    const s = { w: p.reduce((a, q) => a + q.w, 0), drag: at('차체 위').drag + body.drag };
    s.top = 0.5 + (m.top - 200) / 250 + r - (s.drag - 34) / 90;
    s.accel = 0.5 + (m.acc - 1200) / 4000 - r;
    s.torque = 0.5 + (m.acc - 1200) / 2000 - r * 0.7;
    if (!m.acc || !g[0]) s.top = s.accel = s.torque = 0;
    s.drain = (m.pow / 40) * (50 / (at('전지').dur || 50)) / 2;
    s.wear = D0 / (p.reduce((a, q) => a + q.dur, 0) || D0) / 2;
    s.roller = 0.5 + (avg('롤러', 'stab') - 50) / 100;
    s.grip = 0.5 + (avg('타이어', 'grip') - 60) / 100;
    const tq = SEAT.reduce((a, t, i) => a + (t.k === '타이어' ? (p[i].tq || 0) : 0), 0) / N['타이어'];
    const ts = SEAT.reduce((a, t, i) => a + (t.k === '타이어' ? (p[i].stab || 0) : 0), 0) / N['타이어'];
    if (s.torque) s.torque += tq / 100;
    s.roller += ts / 100;
    s.P = m.acc; s.V = m.top; s.G = g[0] / g[1];
    s.gs = at('기어').smooth; s.rs = avg('롤러', 'smooth');
    s.stab = avg('롤러', 'stab') + ts; s.mu = avg('타이어', 'grip');
    s.wing = at('차체 위').wing || 0;
    for (const k of ['top', 'accel', 'roller', 'torque', 'grip', 'drain', 'wear']) s[k] = Math.min(1, Math.max(0, s[k]));
    return s;
  }

  function raceStatOf(o) {
    const s = statOf(o);
    return Object.fromEntries(RACE.map(k => [k, s[k]]));
  }

  function durOf(o) {
    return SEAT.map(s => s.k === '전지' || o[s.key] < 0 ? 0 : SLOTS[s.k][o[s.key]].dur);
  }

  function buildCost(o) {
    return SEAT.reduce((a, t) => a + (o[t.key] >= 0 ? SLOTS[t.k][o[t.key]].pr : 0), 0);
  }

  function repairCost(o, wear) {
    if (!Array.isArray(wear)) return 0;
    return SEAT.reduce((a, t, i) => {
      if (t.k === '전지' || !wear[i] || wear[i] <= 0.005 || o[t.key] < 0) return a;
      return a + Math.ceil(SLOTS[t.k][o[t.key]].pr * wear[i] * 0.1 / 10) * 10;
    }, 0);
  }

  // 차체·타이어 호환성 검사: 대경 타이어는 대형 상부에만
  function canEquip(o, kind, opt) {
    const item = SLOTS[kind][opt];
    if (kind === '타이어' && item.big) {
      const top = SLOTS['차체 위'][o['차체 위']];
      if (!top?.big) return { ok: false, reason: '대경 타이어는 대형 상부 차체에만 장착할 수 있어요' };
    }
    if (kind === '차체 위' && !item.big) {
      const hasBigTire = [0, 1, 2, 3].some(i => SLOTS['타이어'][o['타이어' + i]]?.big);
      if (hasBigTire) return { ok: false, reason: '대경 타이어가 끼워져 있어 대형 상부만 쓸 수 있어요' };
    }
    return { ok: true };
  }

  // 직관적인 한국어 특징 태그 (상점 카드 표시용)
  function tagsOf(kind, opt) {
    const p = SLOTS[kind][opt];
    const tags = [];
    if (kind === '차체 위' || kind === '차체 아래') {
      if (p.w <= 90) tags.push(['초경량', 'good']);
      else if (p.w <= 130) tags.push(['가벼움', 'good']);
      else if (p.w >= 220) tags.push(['무거움·안정', 'info']);
      if (p.drag <= 10) tags.push(['에어로↓저항', 'good']);
      else if (p.drag >= 26) tags.push(['저항↑', 'warn']);
      if (p.wing >= 70) tags.push(['강력 윙 +80', 'accent']);
      else if (p.wing > 0) tags.push(['윙 다운포스 +' + p.wing, 'accent']);
      if (p.big) tags.push(['대경 타이어 호환', 'accent']);
    } else if (kind === '모터') {
      if (p.top >= 260) tags.push(['초고속형', 'accent']);
      if (p.acc >= 1800) tags.push(['강력 토크', 'good']);
      if (p.pow <= 35) tags.push(['절전·오래감', 'good']);
      else if (p.pow >= 70) tags.push(['고전력 소모', 'warn']);
      if (!tags.length) tags.push(['밸런스형', 'info']);
    } else if (kind === '기어') {
      const ratio = p.ratio[0] / p.ratio[1];
      tags.push([`기어비 ${p.ratio[0]}:${p.ratio[1]}`, 'info']);
      if (ratio >= 0.66) tags.push(['최고속 특화', 'accent']);
      else if (ratio <= 0.5) tags.push(['오르막·가속', 'good']);
      else tags.push(['밸런스', 'info']);
      if (p.smooth >= 95) tags.push(['초저마찰', 'good']);
    } else if (kind === '전지') {
      if (p.dur >= 120) tags.push(['초대용량', 'accent']);
      else if (p.dur >= 80) tags.push(['대용량', 'good']);
      if (p.w <= 120) tags.push(['초경량', 'good']);
      else if (p.w >= 280) tags.push(['무거움', 'warn']);
      if (!tags.length) tags.push(['표준 전지', 'info']);
    } else if (kind === '타이어') {
      if (p.big) tags.push(['대형(전용상부)', 'accent']);
      if (p.grip >= 95) tags.push(['초고접지·모래강함', 'good']);
      else if (p.grip >= 80) tags.push(['높은 접지력', 'good']);
      else if (p.grip <= 50) tags.push(['하드·고내구', 'info']);
      if (p.w <= 35) tags.push(['초경량', 'good']);
      if (p.dur <= 45) tags.push(['잘 닳음', 'warn']);
    } else if (kind === '롤러') {
      if (p.stab >= 90) tags.push(['이탈 방지 최상', 'accent']);
      else if (p.stab >= 75) tags.push(['높은 안정성', 'good']);
      else if (p.stab <= 35) tags.push(['안정성 낮음', 'warn']);
      if (p.smooth >= 90) tags.push(['코너 감속 최소', 'good']);
      else if (p.smooth >= 75) tags.push(['매끈한 코너', 'good']);
    }
    return tags.slice(0, 3);
  }

  // 플레이어가 한눈에 이해하는 5대 실전 성능 지표 (SIM.profile 기반)
  function metricsOf(o, sim) {
    const s = statOf(o);
    const prof = sim ? sim.profile(raceStatOf(o)) : { top: 6.5, t90: 4.5, hill: 3.5, corner: 5.5 };
    const kmh = Math.round(prof.top * 3.6);
    const clamp = v => Math.max(4, Math.min(100, Math.round(v)));
    const accelScore = prof.t90 ? clamp((7.5 - prof.t90) / 5.5 * 100) : 10;
    const hillScore = clamp(prof.hill / 7.2 * 100);
    const cornerScore = clamp((prof.corner - 3.0) / 5.5 * 100);
    const staminaScore = clamp((1 - (s.drain * 0.65 + s.wear * 0.35)) * 115);
    return {
      kmh,
      weight: Math.round(s.w),
      bars: [
        { key: 'speed', label: '최고 속도', val: clamp((prof.top - 2.4) / 7.6 * 100), text: kmh + ' km/h' },
        { key: 'accel', label: '가속력', val: accelScore, text: accelScore + '' },
        { key: 'hill', label: '등판·고리', val: hillScore, text: prof.hill > 0.2 ? hillScore + '' : '등판 불가!' },
        { key: 'corner', label: '코너 안정', val: cornerScore, text: cornerScore + '' },
        { key: 'stamina', label: '지속·내구', val: staminaScore, text: staminaScore + '' }
      ]
    };
  }

  // 3D 미니카 생성 옵션(car3d.js 입력) — 단일 소스
  function build3DOpt(o) {
    const u = o['차체 위'] ?? 0;
    const b = o['차체 아래'] ?? 0;
    const m = o['모터'] ?? 0;
    const g = o['기어'] ?? 0;
    const bat = o['전지'] ?? 0;
    const tires = [0, 1, 2, 3].map(i => {
      const t = o['타이어' + i] ?? 0;
      return { col: SLOTS['타이어'][t].col, big: !!SLOTS['타이어'][t].big, kind: TIRE_KIND[t] || 0 };
    });
    const rollers = [0, 1, 2, 3].map(i => {
      const r = o['롤러' + i] ?? 0;
      return { col: SLOTS['롤러'][r].col, kind: ROLL_KIND[r] ?? 1 };
    });
    const sh0 = MY_SHELL[u] ?? 0;
    const bodyCol = SLOTS['차체 위'][u].col;
    const darkBody = bodyCol === '#2b2f38' || bodyCol === '#3b3f4a';
    return {
      bodyCol,
      stripeCol: darkBody ? '#ff5a4e' : '#1e2733',
      shell: sh0 === 3 && !tires.some(t => t.big) ? 7 : sh0,
      wing: SLOTS['차체 위'][u].wing || 0,
      hole: u === 5 || u === 6,
      bigBody: u === 3 || u === 16,
      bot: { col: SLOTS['차체 아래'][b].col, kind: BOT_KIND[b] || 0 },
      motorCol: SLOTS['모터'][m].col,
      gearCol: SLOTS['기어'][g].col,
      batCol: SLOTS['전지'][bat].col,
      tires,
      rollers
    };
  }

  // 예산 경기장·차고용 원클릭 스마트 추천 세팅
  function smartPreset(budget, badges, mapKey, sim) {
    const allow = (k, i) => badges == null || sim.needBadges(SLOTS[k][i].pr) <= badges;
    const best = (k, scoreFn, maxPr) => {
      let bestI = 0, bestS = -1e9;
      SLOTS[k].forEach((p, i) => {
        if (!allow(k, i) || p.pr > maxPr) return;
        const sc = scoreFn(p, i);
        if (sc > bestS) { bestS = sc; bestI = i; }
      });
      return bestI;
    };
    const isSpeed = mapKey === 'flat';
    const isClimb = mapKey === 'hill' || mapKey === 'ring';
    const isTech = mapKey === 'tech';

    const build = codeToBuild('0000000000000');
    const scoreOf = {
      '모터': p => isSpeed ? p.top * 4.5 + p.acc * 0.2 - p.pow * 1.2 : isClimb ? p.acc * 1.6 + p.top * 1.2 - p.w * 1.5 : p.acc * 0.9 + p.top * 2.5 - p.pow,
      '기어': p => {
        const r = p.ratio[0] / p.ratio[1];
        return isSpeed ? r * 320 + p.smooth : isClimb ? (1 - r) * 200 + p.smooth * 1.4 : p.smooth * 1.4 - Math.abs(r - 0.62) * 180;
      },
      '차체 위': p => (p.big ? -400 : 0) + (isSpeed ? -p.drag * 5 + (p.wing || 0) * 1.5 - p.w * 0.2 : isClimb ? -p.w * 1.8 - p.drag * 1.5 : -p.w - p.drag * 2 + (p.wing || 0) * 1.4),
      '차체 아래': p => isSpeed ? -p.drag * 5 - p.w * 0.2 : -p.w * 1.6 - p.drag * 2,
      '전지': p => isClimb ? -p.w * 1.4 + p.dur * 1.8 : p.dur * 2.2 - p.w * 0.5,
      '타이어': p => (p.big ? -500 : 0) + (isTech ? p.grip * 3 - p.w : isClimb ? p.grip * 2 - p.w * 1.4 : p.grip * 1.4 - p.w * 1.2),
      '롤러': p => isTech ? p.stab * 2.5 + p.smooth : isSpeed ? p.stab * 1.8 + p.smooth * 1.6 : p.smooth * 2 + p.stab * 1.2
    };

    // 중요도 순으로 남은 예산 안에서 업그레이드
    const order = ['모터', '기어', '차체 위', '차체 아래', '타이어', '롤러', '전지'];
    for (const k of order) {
      const mult = N[k] || 1;
      const curPr = SLOTS[k][0].pr * mult;
      const rem = budget - buildCost(build) + curPr;
      const pick = best(k, scoreOf[k], Math.floor(rem / mult));
      if (N[k]) { for (let i = 0; i < 4; i++) build[k + i] = pick; }
      else build[k] = pick;
    }
    return build;
  }

  const PARTS = {
    RACE, SLOTS, OPTCOL, KINDS, TABS, SHORT_NAME, QUAD_LABELS, N, SEAT, ICONS, ISTAT, ICO,
    MY_SHELL, BOT_KIND, TIRE_KIND, ROLL_KIND,
    codeToBuild, buildToCode, statOf, raceStatOf, durOf, buildCost, repairCost,
    canEquip, tagsOf, metricsOf, build3DOpt, smartPreset
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = PARTS;
  else root.PARTS = PARTS;
})(typeof globalThis !== 'undefined' ? globalThis : window);
