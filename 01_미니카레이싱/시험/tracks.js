// 미니카 5대 서킷 설계 및 3D 프레임·2D 미니맵 좌표 계산 (브라우저 + Node 공용)
(function (root) {
  const PI = Math.PI;
  const U = 0.55;      // 트랙 1칸 = 0.55m
  const R = 3;         // 기본 코너 반지름(칸)
  const LO = 0.52;     // 가운데 벽 기준 레인 중심 오프셋
  const BASE = 0.08;   // 트랙 기본 바닥 높이
  const HH = 1.45;     // 기본 고가 다리 높이

  const S = (type, len, h) => ({ type, len, h });
  const C = (type, ang, turn = 1, r = R, h) => ({ type, r, ang, turn, h });
  const Q = (turn = 1, r = R) => C('코너', PI / 2, turn, r);
  const LOOP = (rl = 2.9, k = 0.65, w = -2.2) => {
    const f = t => rl * Math.sin(t) + k * t;
    const N = 400, tab = [0];
    for (let i = 1; i <= N; i++) {
      const t = (i / N) * 2 * PI, t0 = ((i - 1) / N) * 2 * PI;
      tab.push(tab[i - 1] + Math.hypot(f(t) - f(t0), rl * (Math.cos(t0) - Math.cos(t))));
    }
    return { type: '고리', loop: { rl, k, w, tab, f }, len: tab[N] };
  };

  // 5개 닫힌 서킷 (전부 출발점·방향·높이 0으로 정확히 닫힘 — 테스트가 1e-6 미만 검증)
  const CIRCUIT_DEFS = {
    park: {
      key: 'park',
      name: '공원 8자 서킷',
      shortName: '공원 8자',
      tagline: '입체 고가 다리와 모래 구간이 어우러진 클래식 8자 코스',
      tip: '직선·코너·모래·언덕이 골고루 있어 내 차 테스트에 딱 맞아요',
      theme: 'park',
      hasLoop: false,
      start: [-9.5, 3.0],
      pieces: [
        S('직진', 12), Q(-1), S('직진', 4), Q(-1), S('직진', 3.5),
        S('오르막', 9, HH), S('직진', 5), S('내리막', 9, 0), S('직진', 3),
        Q(1), S('직진', 4), Q(1), S('직진', 1.25), S('모래', 9), S('직진', 1.25),
        Q(1), S('직진', 14), Q(-1)
      ]
    },
    flat: {
      key: 'flat',
      name: '하이웨이 스피드웨이',
      shortName: '평지 고속',
      tagline: '긴 직선과 고속 코너가 이어지는 초고속 스피드 코스',
      tip: '고속 모터·빠른 기어·저저항 에어로 차체 + 윙 다운포스가 유리해요',
      theme: 'shop',
      hasLoop: false,
      start: [11, -10],
      pieces: [
        S('직진', 20), C('코너', PI, 1), S('직진', 12), C('코너', PI, -1),
        S('직진', 12), Q(1), S('직진', 4), Q(1), S('직진', 20), Q(1), S('직진', 16), Q(1)
      ]
    },
    hill: {
      key: 'hill',
      name: '마운틴 업다운 서킷',
      shortName: '언덕 산길',
      tagline: '가파른 오르막과 연속 물결 점프, 급경사 내리막 코스',
      tip: '토크 모터·등반/안정 기어·가벼운 차체로 오르막 속도를 지키세요',
      theme: 'gym',
      hasLoop: false,
      start: [10, -11],
      pieces: [
        S('직진', 2), S('오르막', 18, 4.8), S('직진', 2), Q(1),
        S('오르막', 12, 7.6), S('직진', 2), Q(1),
        S('내리막', 7, 3.2), S('오르막', 13, 6.0), S('직진', 2), Q(1),
        S('내리막', 9, 0), S('직진', 5), Q(1)
      ]
    },
    ring: {
      key: 'ring',
      name: '더블 루프 아크',
      shortName: '360° 고리',
      tagline: '코너 탈출 직후 360° 수직 아크릴 고리 2개를 돌파하는 코스',
      tip: '가벼운 차체·가속력·기어 윤활이 높으면 고리에서 밀리지 않아요',
      theme: 'dome',
      hasLoop: true,
      start: [7, -1],
      pieces: [
        S('직진', 3), Q(1), S('직진', 1), LOOP(2.9, 0.636619772368, -2.1),
        S('직진', 3), Q(1), S('직진', 6), Q(1),
        S('직진', 1), LOOP(2.9, 0.636619772368, -2.1),
        S('직진', 3), Q(1), S('직진', 3)
      ]
    },
    tech: {
      key: 'tech',
      name: '사막 테크니컬 서킷',
      shortName: '모래·지그재그',
      tagline: '연속 S자 지그재그와 긴 모래 구간, 점프 브릿지가 있는 기술 코스',
      tip: '고접지 타이어(고무·스펀지)와 높은 롤러 안정성·윤활이 핵심이에요',
      theme: 'gym',
      hasLoop: false,
      start: [11, -11],
      pieces: [
        S('직진', 6), C('코너', PI / 2, 1, 2.4), S('직진', 2), C('코너', PI / 2, -1, 2.4),
        S('직진', 4), C('코너', PI / 2, 1, 2.4), S('모래', 12), Q(1, 2.4),
        S('직진', 4), S('오르막', 6, 2.2), S('내리막', 6, 0),
        C('코너', PI / 2, 1, 2.4), S('직진', 10), C('코너', PI / 2, 1, 2.4), S('직진', 8),
        C('코너', PI / 2, -1, 2.4), S('직진', 6.8), C('코너', PI / 2, 1, 2.4), S('직진', 2),
        C('코너', PI / 2, 1, 2.4), S('직진', 12.8), C('코너', PI / 2, 1, 2.4)
      ]
    }
  };

  // 수학적으로 정확히 닫히는 사막 테크니컬 서킷 검증 후 깔끔한 폐곡선으로 보정
  // 시작 (0,0) 방향 (0,+1) 기준:
  // 직진 6 -> R90(r=2.5) -> 모래 10 -> R90(r=2.5) -> 직진 4 -> L90(r=2.5) -> 직진 4 -> R90(r=2.5) -> 오르막 5(2.0) -> 내리막 5(0) -> R90(r=2.5) -> 모래 10 -> 직진 9 -> R90(r=2.5) -> 직진 13
  // 계산 확인:
  // x 변화: R90(+2.5) + 모래10(+10) + R90(+2.5) + L90(+2.5) + 직진4(+4) + R90(+2.5) -> 총 +24
  // 돌아오는 x: R90(-2.5) + 모래10(-10) + 직진9(-9) + R90(-2.5) -> 총 -24 (합 0!)
  // z 변화: 직진6(+6) + R90(+2.5) + R90(-2.5) + 직진4(-4) + L90(-2.5) + R90(-2.5) + 오르막5(-5) + 내리막5(-5) + R90(-2.5) + R90(+2.5) + 직진13(+13) -> +6-4-2.5-2.5-10+13 = 0!
  CIRCUIT_DEFS.tech.start = [11, -7];
  CIRCUIT_DEFS.tech.pieces = [
    S('직진', 6), Q(1), S('직진', 10), Q(1),
    S('직진', 4), Q(-1), S('직진', 4), Q(1),
    S('오르막', 5, 2.2), S('내리막', 5, 0), Q(1),
    S('모래', 10), S('직진', 10), Q(1), S('직진', 14)
  ];

  const sm = t => t * t * (3 - 2 * t);

  function evalPiece(p, u) {
    if (p.loop) {
      const L = p.loop, T = L.tab;
      const target = u * p.len;
      let lo = 0, hi = T.length - 1;
      while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (T[mid] < target) lo = mid; else hi = mid; }
      const q = (target - T[lo]) / ((T[hi] - T[lo]) || 1);
      const t = ((lo + q) / (T.length - 1)) * 2 * PI;
      const fw = L.f(t);
      const lat = L.w * ((t - Math.sin(t)) / (2 * PI) - 0.4 * Math.sin(t) ** 3);
      const dy = L.rl * Math.sin(t);
      const df = L.rl * Math.cos(t) + L.k;
      return {
        x: p.x + p.dx * fw + p.dz * lat,
        z: p.z + p.dz * fw - p.dx * lat,
        dx: p.dx, dz: p.dz,
        ly: L.rl * (1 - Math.cos(t)),
        phi: Math.atan2(dy, df)
      };
    }
    if (!p.r) return { x: p.x + p.dx * p.len * u, z: p.z + p.dz * p.len * u, dx: p.dx, dz: p.dz };
    const a = p.ang * u, c = Math.cos(a), s = Math.sin(a);
    const sx = -p.dz * p.turn, sz = p.dx * p.turn;
    return {
      x: p.x + p.r * (p.dx * s + sx * (1 - c)),
      z: p.z + p.r * (p.dz * s + sz * (1 - c)),
      dx: p.dx * c + sx * s,
      dz: p.dz * c + sz * s
    };
  }

  function compileTrack(key) {
    const def = CIRCUIT_DEFS[key] || CIRCUIT_DEFS.flat;
    const pieces = def.pieces.map(p => ({ ...p }));
    let x = def.start[0], z = def.start[1], dx = 0, dz = 1, h = 0;
    for (const p of pieces) {
      p.x = x; p.z = z; p.dx = dx; p.dz = dz; p.h0 = h;
      p.cl = p.r ? p.r * p.ang : p.len;
      const e = evalPiece(p, 1);
      x = e.x; z = e.z; dx = e.dx; dz = e.dz;
      h = p.h1 = p.h ?? h;
    }
    const closeErr = Math.hypot(x - def.start[0], z - def.start[1]);
    const dirErr = Math.hypot(dx - 0, dz - 1);
    const hErr = Math.abs(h);
    const closed = closeErr < 1e-5 && dirErr < 1e-5 && hErr < 1e-5;

    const plen = (p, off) => p.r ? (p.r + p.turn * off) * p.ang : p.len;
    const CL = pieces.reduce((s, p) => s + p.cl, 0);

    function samplePath(off, d) {
      const L = pieces.reduce((s, p) => s + plen(p, off), 0);
      d = ((d % L) + L) % L;
      let i = 0;
      while (i < pieces.length - 1 && d >= plen(pieces[i], off)) d -= plen(pieces[i++], off);
      const p = pieces[i], u = Math.min(1, d / plen(p, off)), e = evalPiece(p, u);
      return {
        x: e.x + e.dz * off,
        z: e.z - e.dx * off,
        y: BASE + p.h0 + (e.ly ?? (p.h1 - p.h0) * sm(u)),
        type: p.type,
        turn: p.turn || 0,
        phi: e.phi,
        hx: e.dx, hz: e.dz
      };
    }

    function sampleFrame(off, d) {
      const a = samplePath(off, d);
      if (a.phi !== undefined) {
        const cp = Math.cos(a.phi), sp = Math.sin(a.phi);
        return {
          ...a,
          dx: a.hx * cp, dy: sp, dz: a.hz * cp,
          lx: a.hz, lz: -a.hx,
          ux: -sp * a.hx, uy: cp, uz: -sp * a.hz,
          slope: 0, inLoop: true
        };
      }
      const b = samplePath(off, d + 0.04);
      const vx = b.x - a.x, vz = b.z - a.z, n = Math.hypot(vx, vz) || 1;
      const fx = vx / n, fz = vz / n;
      return {
        ...a,
        dx: fx, dy: (b.y - a.y) / n, dz: fz,
        lx: fz, lz: -fx,
        ux: 0, uy: 1, uz: 0,
        slope: (b.y - a.y) / n, inLoop: false
      };
    }

    function simSegments() {
      let hh = 0;
      return pieces.map(p => {
        const h0 = hh; hh = p.h ?? hh;
        const slope = (hh - h0) / (p.r ? p.r * p.ang : p.len);
        return p.r
          ? { type: p.type, lens: [-1, 1].map(o => (p.r + p.turn * o * LO) * p.ang * U), rads: [-1, 1].map(o => (p.r + p.turn * o * LO) * U), slope }
          : { type: p.type, len: p.len * U, slope, loop: !!p.loop };
      });
    }

    // 2D 벡터 미니맵 및 경기장 로비 브리핑 SVG용 데이터
    function minimapData(steps = 220) {
      const pts = [];
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      for (let i = 0; i <= steps; i++) {
        const q = samplePath(0, (i / steps) * CL);
        pts.push({ x: q.x, z: q.z, y: q.y, type: q.type });
        if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
        if (q.z < minZ) minZ = q.z; if (q.z > maxZ) maxZ = q.z;
      }
      const pad = 2.6;
      minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
      const w = maxX - minX, h = maxZ - minZ;
      return { pts, bounds: { minX, maxX, minZ, maxZ, w, h, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 }, start: def.start };
    }

    // 바운딩 박스 계산 (3D 디오라마·카메라 배치용)
    const bbox = (() => {
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, maxY = 0;
      for (let d = 0; d < CL; d += 0.5) {
        const q = samplePath(0, d);
        if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
        if (q.z < minZ) minZ = q.z; if (q.z > maxZ) maxZ = q.z;
        if (q.y > maxY) maxY = q.y;
      }
      return { minX, maxX, minZ, maxZ, maxY, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, spanX: maxX - minX, spanZ: maxZ - minZ };
    })();

    return { ...def, pieces, CL, U, LO, BASE, closed, closeErr, samplePath, sampleFrame, simSegments, minimapData, bbox };
  }

  const TRACKS = {
    U, R, LO, BASE, HH,
    LIST: ['park', 'flat', 'hill', 'ring', 'tech'],
    ARENA_KEYS: ['flat', 'hill', 'ring', 'tech'],
    DEFS: CIRCUIT_DEFS,
    compileTrack
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = TRACKS;
  else root.TRACKS = TRACKS;
})(typeof globalThis !== 'undefined' ? globalThis : window);
