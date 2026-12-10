// 경주·차고 공용 16비트 하이비트 3D 미니카 모형
// construct.html 조립 부품(상부 7종 top_00~06 · 하부 5종 bot_00~04 · 타이어 4종 × 4자리 · 롤러 3종 × 4자리) 1:1 싱크
// shell: 0 세이버 · 1 카본GT윙 · 2 슬림포뮬러 · 3 오프로드대경 · 4 타공경량 · 5 윙달린상부 · 6 별빛에어로 · 7 오프로드일반
import * as THREE from 'three';

const ramp = new THREE.DataTexture(new Uint8Array([92, 178, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const dotRamp = ramp;

const texCache = new Map();

// 타이어 옆면(휠) 텍스처: kind 0 일반 5스포크 · 1 오프로드 대경 은백 · 2 스펀지(회색 스펀지+컬러 딥림) · 3 반중력(다크+네온링)
function wheelSideTex(tireCol, rimCol, kind) {
  const key = 'ws|' + tireCol + '|' + rimCol + '|' + kind;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const outer = kind === 2 ? '#8f98a3' : kind === 3 ? '#262d3d' : tireCol;
  x.fillStyle = outer; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#181312'; x.lineWidth = 4;
  x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.stroke();
  const rRim = kind === 1 ? 19 : 21;
  if (kind === 2) {
    // 스펀지 타이어(tire_02_sponge_1.png): 컬러 딥림 원반
    x.fillStyle = tireCol;
    x.beginPath(); x.arc(32, 32, rRim, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.38)'; x.lineWidth = 3;
    x.beginPath(); x.arc(32, 32, rRim - 3, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.28)';
    x.beginPath(); x.arc(32, 32, 7, 0, Math.PI * 2); x.fill();
  } else if (kind === 3) {
    // 반중력/슬릭 타이어(tire_03_antigrav_1.png): 다크 허브 + 컬러/시안 글로우 링 + 6스포크
    x.fillStyle = '#151c29';
    x.beginPath(); x.arc(32, 32, rRim, 0, Math.PI * 2); x.fill();
    x.strokeStyle = tireCol === '#2b303c' ? '#58e3eb' : tireCol; x.lineWidth = 4;
    x.beginPath(); x.arc(32, 32, rRim - 1.5, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#4e5d75'; x.lineWidth = 3.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * (rRim - 4), 32 + Math.sin(a) * (rRim - 4)); x.stroke();
    }
  } else {
    // 일반 / 오프로드 대경: 5-스포크 휠
    x.fillStyle = '#232024';
    x.beginPath(); x.arc(32, 32, rRim, 0, Math.PI * 2); x.fill();
    x.strokeStyle = rimCol; x.lineWidth = 3.5;
    x.beginPath(); x.arc(32, 32, rRim - 2, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = rimCol; x.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * (rRim - 3), 32 + Math.sin(a) * (rRim - 3)); x.stroke();
    }
  }
  x.fillStyle = '#30343d'; x.beginPath(); x.arc(32, 32, 4.2, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

function treadTex(tireCol, kind) {
  const key = 'tr|' + tireCol + '|' + kind;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = 32; c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = kind === 2 ? '#8b949f' : kind === 3 ? '#262d3d' : tireCol;
  x.fillRect(0, 0, 32, 32);
  x.fillStyle = kind === 2 ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.34)';
  if (kind === 1) {
    for (let y = 0; y < 32; y += 6) { x.fillRect(0, y, 14, 3); x.fillRect(18, y + 3, 14, 3); }
  } else if (kind === 2) {
    for (let y = 0; y < 32; y += 4) for (let px = (y % 8 ? 2 : 0); px < 32; px += 6) x.fillRect(px, y, 2, 2);
  } else {
    for (let y = 0; y < 32; y += 8) x.fillRect(2, y, 28, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// 롤러 윗면 텍스처: kind 0 알루미늄/고무링(5구 타공+외곽 컬러 링) · 1 플라스틱 · 2 자석/공기부상(글로우 링)
function rollerTopTex(col, kind) {
  const key = 'rl|' + col + '|' + kind;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = col; x.fillRect(0, 0, 32, 32);
  if (kind === 0 || kind === 2) {
    x.fillStyle = '#c5ceda';
    x.beginPath(); x.arc(16, 16, 12, 0, Math.PI * 2); x.fill();
    x.strokeStyle = kind === 2 ? '#59e8ec' : col; x.lineWidth = 3.5;
    x.beginPath(); x.arc(16, 16, 13.5, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#252b36';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      x.beginPath(); x.arc(16 + Math.cos(a) * 7.2, 16 + Math.sin(a) * 7.2, 2.2, 0, Math.PI * 2); x.fill();
    }
  }
  x.fillStyle = '#485060'; x.beginPath(); x.arc(16, 16, 3, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

function canopyTex() {
  if (texCache.has('canopy')) return texCache.get('canopy');
  const c = document.createElement('canvas'); c.width = 32; c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#243144'; x.fillRect(0, 0, 32, 32);
  x.fillStyle = '#485f7d'; x.fillRect(0, 4, 32, 10);
  x.fillStyle = '#92b2d4'; x.fillRect(4, 6, 13, 4);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('canopy', t);
  return t;
}

// 8정점 테이퍼 쐐기 6면체(뒤 z=-len/2 → 앞 z=+len/2)
function wedge(wB, wF, hB, hF, len, yB = 0, yF = 0) {
  const hl = len / 2, xb = wB / 2, xf = wF / 2;
  const p = [
    [-xb, yB, -hl], [xb, yB, -hl], [xb, yB + hB, -hl], [-xb, yB + hB, -hl],
    [-xf, yF, hl], [xf, yF, hl], [xf, yF + hF, hl], [-xf, yF + hF, hl]
  ];
  const pos = [];
  const q = (a, b, c, d) => { pos.push(...p[a], ...p[b], ...p[c], ...p[a], ...p[c], ...p[d]); };
  q(4, 5, 6, 7); q(1, 0, 3, 2); q(3, 7, 6, 2); q(0, 1, 5, 4); q(5, 1, 2, 6); q(0, 4, 7, 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// 둥근 아치형 유선형 펜더
function archFender(len, h, w, front = true) {
  const s = new THREE.Shape(), hl = len / 2;
  if (front) {
    s.moveTo(hl, 0);
    s.quadraticCurveTo(hl * 0.72, h * 0.92, 0, h);
    s.quadraticCurveTo(-hl * 0.75, h * 0.95, -hl, h * 0.25);
    s.lineTo(-hl, 0);
  } else {
    s.moveTo(hl, 0);
    s.lineTo(hl, h * 0.3);
    s.quadraticCurveTo(hl * 0.65, h, -hl * 0.1, h);
    s.quadraticCurveTo(-hl * 0.85, h * 0.88, -hl, 0.02);
    s.lineTo(-hl, 0);
  }
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 1, curveSegments: 6 })
    .rotateY(-Math.PI / 2).translate(w / 2, 0, 0);
}

export function makeMini(bodyCol, stripeCol, champ, wing = 0, opt = {}) {
  const g = new THREE.Group();
  const wheels = [];
  g.userData.wheels = wheels;
  const sh = opt.shell ?? (opt.bigBody ? 3 : opt.hole ? 4 : wing >= 80 ? 1 : wing > 0 ? 5 : 0);
  const isTruck = sh === 3 || sh === 7;
  const isOpen = sh === 2 || sh === 5;
  const isCyber = sh === 6;

  const outMat = new THREE.MeshBasicMaterial({ color: '#1a1412', side: THREE.BackSide });
  const M = c => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp });
  const bodyMat = M(bodyCol);
  const darkMat = M('#292e38');
  const silverMat = M('#b4becb'); // top_00 · top_02 · top_04 · top_05 공통 실버 투톤
  const glassMat = new THREE.MeshToonMaterial({ map: canopyTex(), gradientMap: ramp });
  const hiMat = M('#eef4fc');
  const accentMat = M(champ ? '#f5c518' : stripeCol || '#22262e');

  // 조립 하부(차체 아래 14종) 색·종류 반영: bot.kind 0 기본 · 1 유선형 · 2 구멍 · 3 카본/FRP · 4 티타늄/강철
  const botKind = opt.bot?.kind ?? 0;
  const botCol = opt.bot?.col || '#353b47';
  const chasMat = M(botCol);
  const bumpMat = botKind === 0 && !opt.bot ? darkMat : M(botCol);

  const _sz = new THREE.Vector3(), _ct = new THREE.Vector3();
  const add = (geo, mat, x, y, z, ol = 0, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    if (ol > 0) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      geo.boundingBox.getSize(_sz); geo.boundingBox.getCenter(_ct);
      const t = ol * 0.27;
      const sx = _sz.x > 1e-4 ? (_sz.x + 2 * t) / _sz.x : 1;
      const sy = _sz.y > 1e-4 ? (_sz.y + 2 * t) / _sz.y : 1;
      const sz = _sz.z > 1e-4 ? (_sz.z + 2 * t) / _sz.z : 1;
      const o = new THREE.Mesh(geo, outMat);
      o.scale.set(sx, sy, sz);
      o.position.set(_ct.x * (1 - sx), _ct.y * (1 - sy), _ct.z * (1 - sz));
      m.add(o);
    }
    return m;
  };

  // ── 1) 조립 하부 섀시·범퍼·사이드 가드 (bot_00~04 싱크) ──
  add(new THREE.BoxGeometry(0.54, 0.052, 1.12), chasMat, 0, 0.07, 0);
  // 사이드 가드: 유선형 하부(1)는 에어로 사이드 스커트, 카본/FRP(3)는 강화 바
  const sgW = botKind === 1 ? 0.16 : 0.12, sgL = botKind === 1 ? 0.56 : 0.44;
  for (const sx of [-0.31, 0.31]) add(new THREE.BoxGeometry(sgW, 0.045, sgL), bumpMat, sx, 0.078, -0.02, 0.04);
  // 앞 범퍼(T바) + 뒤 Y자 롤러 스테이
  const fbW = botKind === 3 ? 0.80 : 0.76, fbD = botKind === 1 ? 0.14 : 0.105;
  add(new THREE.BoxGeometry(fbW, 0.045, fbD), bumpMat, 0, 0.082, 0.63, 0.045);
  add(new THREE.BoxGeometry(0.72, 0.04, 0.095), bumpMat, 0, 0.082, -0.61, 0.045);
  for (const sx of [-0.26, 0.26]) add(new THREE.BoxGeometry(0.08, 0.04, 0.18), bumpMat, sx, 0.082, -0.52);
  if (botKind === 2) {
    // 구멍 하부(bot_02_hole): 앞 범퍼·사이드 가드 경량 타공 표현
    const bh = new THREE.CylinderGeometry(0.022, 0.022, 0.055, 8);
    for (const bx of [-0.22, 0, 0.22]) add(bh, darkMat, bx, 0.084, 0.63);
  } else if (botKind === 3) {
    // 카본/FRP 하부(bot_03_frp_carbon): 와이드 프론트 카본 보강판
    add(new THREE.BoxGeometry(0.82, 0.022, 0.06), darkMat, 0, 0.105, 0.64, 0.03);
  }

  // ── 2) 롤러 4곳 — construct.html SEAT 순서(i=0 앞좌 · 1 뒤좌 · 2 앞우 · 3 뒤우) 1:1 일치! ──
  // 3D 로컬: +z 앞 · -z 뒤 · +x 차 왼쪽 · -x 차 오른쪽
  const SEAT_POS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const rollGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.036, 12);
  const pinGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.095, 8);
  for (let i = 0; i < 4; i++) {
    const [sx, sz] = SEAT_POS[i];
    const x = sx * 0.36, z = sz > 0 ? 0.63 : -0.61;
    const rOpt = opt.rollers?.[i];
    const rc = (typeof rOpt === 'string' ? rOpt : rOpt?.col) || (sh === 3 ? '#f0be35' : '#dfe6f0');
    const rk = typeof rOpt === 'object' ? (rOpt?.kind ?? 1) : 1;
    const sideMat = M(rc);
    const topMat = new THREE.MeshToonMaterial({ map: rollerTopTex(rc, rk), gradientMap: ramp });
    const rMats = [sideMat, topMat, topMat];
    const r1 = new THREE.Mesh(rollGeo, rMats); r1.position.set(x, 0.12, z); r1.castShadow = true;
    const r1o = new THREE.Mesh(rollGeo, outMat); r1o.scale.set(1.18, 1.35, 1.18); r1.add(r1o); g.add(r1);
    add(pinGeo, M('#505868'), x, 0.12, z);
    if (sz < 0) {
      // 뒤 롤러 2단 더블 롤러
      const r2 = new THREE.Mesh(rollGeo, rMats); r2.position.set(x, 0.184, z); r2.castShadow = true;
      const r2o = new THREE.Mesh(rollGeo, outMat); r2o.scale.set(1.18, 1.35, 1.18); r2.add(r2o); g.add(r2);
    }
  }

  // ── 3) 타이어 4곳 — SEAT 순서(i=0 앞좌 · 1 뒤좌 · 2 앞우 · 3 뒤우) + 타이어 4종 원형 싱크 ──
  for (let i = 0; i < 4; i++) {
    const [sx, sz] = SEAT_POS[i];
    const x = sx * 0.34 * (isTruck ? 1.07 : isOpen ? 1.06 : 1.01);
    const z = sz * 0.34;
    const tOpt = opt.tires?.[i];
    const big = tOpt?.big || sh === 3;
    const tk = big ? 1 : (tOpt?.kind ?? 0);
    const r = big ? 0.195 : 0.148;
    const w = big ? 0.145 : tk === 2 ? 0.132 : 0.115; // 스펀지 타이어는 살짝 광폭
    const tc = tOpt?.col || '#2a2d34';
    const rim = big ? '#f0f3f7' : '#e8b323';
    const sMat = new THREE.MeshToonMaterial({ map: wheelSideTex(tc, rim, tk), gradientMap: ramp });
    const tMat = new THREE.MeshToonMaterial({ map: treadTex(tc, tk), gradientMap: ramp });
    const wGeo = new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2);
    const wMesh = new THREE.Mesh(wGeo, [tMat, sMat, sMat]);
    wMesh.position.set(x, r, z);
    wMesh.castShadow = true;
    const wOut = new THREE.Mesh(wGeo, outMat); wOut.scale.set((w + 0.022) / w, (r + 0.013) / r, (r + 0.013) / r); wMesh.add(wOut);
    g.add(wMesh);
    wheels.push(wMesh);
  }

  // ── 4) 상부 7종 (top_00~06.png 실루엣·투톤 실버/블랙 디테일 1:1 싱크) ──
  const headLights = (zPos, xOff, yPos) => {
    for (const sx of [-xOff, xOff]) {
      const hl = add(wedge(0.11, 0.065, 0.028, 0.022, 0.12), hiMat, sx, yPos, zPos, 0.04);
      hl.rotation.x = 0.24; hl.rotation.y = sx > 0 ? -0.22 : 0.22;
    }
  };

  if (isTruck) {
    // ── shell 3 / 7: top_03_large.png (대형 오프로드·몬스터) ──
    const lift = sh === 3 ? 0.045 : 0;
    const shT = new THREE.Shape();
    shT.moveTo(0.52, 0.11); shT.quadraticCurveTo(0.49, 0.22, 0.42, 0.23);
    shT.lineTo(0.19, 0.25); shT.lineTo(0.08, 0.40);
    shT.lineTo(-0.23, 0.40); shT.lineTo(-0.45, 0.25); shT.lineTo(-0.48, 0.11);
    const bGeo = new THREE.ExtrudeGeometry(shT, { depth: 0.52, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).rotateY(-Math.PI / 2).translate(0.26, lift, 0);
    add(bGeo, bodyMat, 0, 0, 0, 0.05);
    // 앞·옆 스모크 유리창
    const fw = add(new THREE.BoxGeometry(0.44, 0.145, 0.036), glassMat, 0, 0.33 + lift, 0.135); fw.rotation.x = -0.54;
    add(new THREE.BoxGeometry(0.57, 0.12, 0.26), glassMat, 0, 0.335 + lift, -0.07);
    // 보닛 중앙 묵직한 검은 후드 스쿱
    add(wedge(0.24, 0.20, 0.075, 0.042, 0.26), darkMat, 0, 0.225 + lift, 0.31, 0.05);
    // top_03_large 시그니처: 묵직한 검은 가드 범퍼 + 측면 검은 스텝 + 4륜 검은 아치 오버펜더 일체형!
    add(new THREE.BoxGeometry(0.76, 0.09, 0.13), darkMat, 0, 0.135 + lift, 0.56, 0.05);
    add(new THREE.BoxGeometry(0.20, 0.07, 0.10), darkMat, 0, 0.19 + lift, 0.53, 0.04); // 앞 범퍼 중앙 가드
    for (const sx of [-0.30, 0.30]) add(new THREE.BoxGeometry(0.10, 0.06, 0.38), darkMat, sx, 0.135 + lift, 0, 0.04); // 검은 사이드 스텝
    const fArch = archFender(0.35, 0.165, 0.14, true);
    for (const sx of [-0.31, 0.31]) for (const sz of [0.34, -0.34]) add(fArch, darkMat, sx, 0.14 + lift, sz, 0.05);
    // 대형 차체색 리어 윙
    const tw = add(new THREE.BoxGeometry(0.66, 0.048, 0.15), bodyMat, 0, 0.43 + lift, -0.45, 0.05); tw.rotation.x = -0.14;
    for (const sx of [-0.34, 0.34]) add(wedge(0.042, 0.042, 0.14, 0.09, 0.20), bodyMat, sx, 0.37 + lift, -0.45, 0.045);
    for (const sx of [-0.18, 0.18]) add(new THREE.BoxGeometry(0.05, 0.16, 0.06), bodyMat, sx, 0.32 + lift, -0.42);
  } else if (isOpen) {
    // ── shell 2 (top_02_slim) & shell 5 (top_05_wing) — 오픈휠 F1/윙 ──
    // 뾰족한 F1 센터 모노코크 노즈 + 리어 바디
    add(wedge(0.32, 0.10, 0.18, 0.06, 0.66, 0.08, 0.09), bodyMat, 0, 0, 0.29, 0.055);
    add(wedge(0.38, 0.32, 0.15, 0.18, 0.48, 0.08, 0.08), bodyMat, 0, 0, -0.26, 0.055);
    // 양옆 사선 테이퍼 사이드포드
    for (const sx of [-1, 1]) {
      const pod = add(wedge(0.24, 0.14, 0.14, 0.10, 0.44, 0.08, 0.09), sh === 5 ? silverMat : bodyMat, sx * 0.20, 0, -0.12, 0.05);
      pod.rotation.y = sx * -0.06;
      if (sh === 5) {
        // top_05_wing 시그니처: 차체색 상단 아치 + 실버 사이드 패널 투톤!
        add(archFender(0.34, 0.12, 0.14, false), bodyMat, sx * 0.22, 0.14, -0.24, 0.045);
      } else {
        // top_02_slim 시그니처: 하단 은색 스커트 라인
        add(new THREE.BoxGeometry(0.14, 0.055, 0.36), silverMat, sx * 0.22, 0.10, 0.02, 0.035);
      }
      add(new THREE.BoxGeometry(0.11, 0.075, 0.045), darkMat, sx * 0.21, 0.145, 0.11);
    }
    // 캐노피 + 루프 인테이크 (shell 5는 top_05_wing처럼 실버 루프 스쿱!)
    add(wedge(0.20, 0.11, 0.11, 0.05, 0.40, 0, 0), glassMat, 0, 0.21, 0.01, 0.045);
    add(wedge(0.16, 0.10, 0.095, 0.075, 0.24, 0, 0), sh === 5 ? silverMat : bodyMat, 0, 0.24, -0.25, 0.045);
    if (sh === 2) {
      // top_02_slim 시그니처: 은색 프론트 윙 + 양끝 차체색 윙팁 + 은색 중앙 노즈 스트라이프 + 은색 수직 샤크핀!
      add(wedge(0.76, 0.68, 0.048, 0.032, 0.13), silverMat, 0, 0.072, 0.60, 0.05);
      for (const sx of [-0.37, 0.37]) add(new THREE.BoxGeometry(0.055, 0.075, 0.14), bodyMat, sx, 0.105, 0.60, 0.045);
      add(wedge(0.15, 0.05, 0.016, 0.014, 0.48), silverMat, 0, 0.195, 0.35).rotation.x = 0.185;
      const fin = new THREE.Shape();
      fin.moveTo(0.14, 0); fin.lineTo(-0.14, 0.19); fin.lineTo(-0.19, 0.15); fin.lineTo(-0.13, 0);
      const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.042, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.021, 0, 0);
      add(finGeo, silverMat, 0, 0.24, -0.32, 0.055);
    } else {
      // top_05_wing 시그니처: 차체색 프론트 윙 + 은색 카나드 + 중앙 은색 패널이 들어간 갈매기 아치형 하이 윙!
      add(wedge(0.72, 0.64, 0.048, 0.032, 0.12), bodyMat, 0, 0.074, 0.60, 0.05);
      for (const sx of [-0.35, 0.35]) add(new THREE.BoxGeometry(0.05, 0.07, 0.13), bodyMat, sx, 0.105, 0.60, 0.045);
      for (const sx of [-0.18, 0.18]) add(wedge(0.14, 0.08, 0.035, 0.022, 0.13), silverMat, sx, 0.12, 0.42, 0.045);
      add(new THREE.BoxGeometry(0.28, 0.046, 0.19), silverMat, 0, 0.43, -0.45, 0.05); // 윙 중앙 은색 패널!
      for (const sx of [-1, 1]) {
        const mid = add(new THREE.BoxGeometry(0.12, 0.046, 0.19), bodyMat, sx * 0.19, 0.435, -0.45, 0.045);
        mid.rotation.z = sx * 0.14;
        const tip = add(new THREE.BoxGeometry(0.20, 0.046, 0.20), bodyMat, sx * 0.33, 0.475, -0.45, 0.05);
        tip.rotation.z = sx * 0.36;
        const ep = add(wedge(0.04, 0.04, 0.15, 0.10, 0.24), bodyMat, sx * 0.42, 0.445, -0.45, 0.045);
        ep.rotation.z = sx * 0.16;
      }
      for (const sx of [-0.16, 0.16]) add(new THREE.BoxGeometry(0.048, 0.22, 0.06), bodyMat, sx, 0.31, -0.42);
    }
  } else if (isCyber) {
    // ── shell 6: top_06_star_alloy.png (별빛 합금 — 분리 프론트 아치 카울 · V자 트윈 핀 + 가로 서브윙) ──
    add(wedge(0.32, 0.11, 0.19, 0.055, 0.72, 0.08, 0.08), bodyMat, 0, 0, 0.24, 0.05);
    add(wedge(0.38, 0.32, 0.16, 0.19, 0.44, 0.08, 0.08), bodyMat, 0, 0, -0.28, 0.05);
    // 앞바퀴 위를 감싸는 분리형 아치 카울(노즈 사이에 빈 틈) + 리어 아치
    const fSep = archFender(0.42, 0.15, 0.165, true);
    const rSep = archFender(0.36, 0.145, 0.165, false);
    for (const sx of [-1, 1]) {
      const fb = add(fSep, bodyMat, sx * 0.30, 0.10, 0.29, 0.05);
      fb.rotation.y = sx * -0.08;
      add(rSep, bodyMat, sx * 0.28, 0.10, -0.26, 0.05);
      add(new THREE.BoxGeometry(0.08, 0.065, 0.15), darkMat, sx * 0.29, 0.14, 0.01);
    }
    // 각진 파이터 캐노피
    add(wedge(0.24, 0.14, 0.13, 0.06, 0.44, 0, 0), glassMat, 0, 0.22, 0.02, 0.045);
    // top_06_star_alloy 시그니처: V자 트윈 테일 핀 + 바깥쪽 가로 서브윙(꼬리 안정판)!
    const vFin = new THREE.Shape();
    vFin.moveTo(0.14, 0); vFin.lineTo(-0.18, 0.27); vFin.lineTo(-0.24, 0.23); vFin.lineTo(-0.12, 0);
    const vGeo = new THREE.ExtrudeGeometry(vFin, { depth: 0.045, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.0225, 0, 0);
    for (const sx of [-1, 1]) {
      const fin = add(vGeo, bodyMat, sx * 0.22, 0.22, -0.32, 0.055);
      fin.rotation.z = sx * -0.36;
      add(wedge(0.18, 0.10, 0.034, 0.024, 0.16), bodyMat, sx * 0.32, 0.29, -0.42, 0.045); // 가로 안정판!
    }
    add(new THREE.BoxGeometry(0.38, 0.036, 0.11), accentMat, 0, 0.26, -0.45, 0.045);
    headLights(0.42, 0.28, 0.165);
  } else {
    // ── shell 0 (top_00_basic) · shell 1 (top_01_carbon_wing) · shell 4 (top_04_hole) — 풀카울 세이버 ──
    add(wedge(0.36, 0.17, 0.18, 0.065, 0.62, 0.08, 0.08), bodyMat, 0, 0, 0.26, 0.05);
    add(wedge(0.44, 0.36, 0.16, 0.18, 0.48, 0.08, 0.08), bodyMat, 0, 0, -0.25, 0.05);
    const fF = archFender(0.40, 0.155, 0.185, true);
    const rF = archFender(0.40, 0.155, 0.185, false);
    for (const sx of [-0.275, 0.275]) {
      add(fF, bodyMat, sx, 0.10, 0.31, 0.05);
      add(rF, bodyMat, sx, 0.10, -0.29, 0.05);
      add(new THREE.BoxGeometry(0.14, 0.10, 0.24), bodyMat, sx * 0.94, 0.14, 0.01, 0.04);
      add(new THREE.BoxGeometry(0.05, 0.07, 0.12), darkMat, sx * 1.09, 0.14, -0.04);
    }
    // 돔 캐노피 + 루프 인테이크
    add(new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.10, 0.24), glassMat, 0, 0.255, 0.01, 0.045);
    add(wedge(0.18, 0.14, 0.075, 0.065, 0.24, 0, 0), bodyMat, 0, 0.245, -0.24, 0.045);
    add(new THREE.BoxGeometry(0.11, 0.036, 0.035), darkMat, 0, 0.295, -0.12);
    // top_00_basic 시그니처: 노즈 정중앙 실버 V자 스트라이프 + 사이드 실버 포인트!
    if (sh === 0) {
      add(wedge(0.24, 0.075, 0.016, 0.012, 0.44), silverMat, 0, 0.19, 0.32).rotation.x = 0.215;
      for (const sx of [-0.21, 0.21]) add(new THREE.BoxGeometry(0.09, 0.016, 0.26), silverMat, sx, 0.21, -0.16);
    } else if (sh === 4) {
      // top_04_hole 시그니처: 캐노피 앞 어두운 V자 패널!
      add(wedge(0.24, 0.08, 0.016, 0.012, 0.26), darkMat, 0, 0.215, 0.23).rotation.x = 0.20;
    }
    headLights(0.43, 0.26, 0.165);

    // 타공 구멍 (top_01_carbon_wing 노즈 6구 V자 · top_04_hole 노즈+양쪽 펜더 10구)
    if (sh === 1 || sh === 4 || opt.hole) {
      const hGeo = new THREE.CylinderGeometry(0.023, 0.023, 0.026, 8);
      const pts = sh === 4
        ? [[-0.055, 0.35, 0.205], [0.055, 0.35, 0.205], [0, 0.41, 0.185], [-0.045, 0.46, 0.165], [0.045, 0.46, 0.165],
           [-0.27, 0.25, 0.25], [0.27, 0.25, 0.25], [-0.27, 0.35, 0.24], [0.27, 0.35, 0.24], [-0.27, 0.43, 0.20], [0.27, 0.43, 0.20]]
        : [[-0.065, 0.32, 0.215], [0.065, 0.32, 0.215], [0, 0.37, 0.20], [-0.05, 0.42, 0.182], [0.05, 0.42, 0.182], [0, 0.47, 0.162]];
      for (const [hx, hz, hy] of pts) add(hGeo, darkMat, hx, hy, hz);
    }

    // 리어 윙 (top_00 / top_01 / top_04 싱크)
    if (sh === 1 || wing >= 80) {
      // top_01_carbon_wing: 뒤로 젖혀진 굵은 기둥 + 카본 2단 대형 GT 윙 + 차체색 엔드플레이트
      const w1 = add(new THREE.BoxGeometry(0.84, 0.044, 0.22), darkMat, 0, 0.47, -0.47, 0.05); w1.rotation.x = -0.14;
      add(new THREE.BoxGeometry(0.82, 0.032, 0.095), M('#4b5362'), 0, 0.515, -0.52, 0.04);
      for (const sx of [-0.43, 0.43]) add(wedge(0.04, 0.04, 0.16, 0.10, 0.26), bodyMat, sx, 0.41, -0.47, 0.045);
      for (const sx of [-0.18, 0.18]) { const st = add(new THREE.BoxGeometry(0.055, 0.25, 0.065), darkMat, sx, 0.35, -0.42); st.rotation.x = -0.25; }
    } else if (sh === 4) {
      // top_04_hole: 실버 경량 리어 윙 + 어두운 그레이 엔드플레이트
      const w4 = add(new THREE.BoxGeometry(0.66, 0.042, 0.15), silverMat, 0, 0.36, -0.45, 0.05); w4.rotation.x = -0.1;
      for (const sx of [-0.34, 0.34]) add(wedge(0.038, 0.038, 0.115, 0.08, 0.19), darkMat, sx, 0.31, -0.45, 0.045);
      for (const sx of [-0.18, 0.18]) add(new THREE.BoxGeometry(0.042, 0.125, 0.05), darkMat, sx, 0.29, -0.43);
    } else {
      // top_00_basic: 차체와 밀착된 낮고 단단한 세이버 리어 윙!
      const w0 = add(new THREE.BoxGeometry(0.60, 0.044, 0.14), bodyMat, 0, 0.32, -0.43, 0.05); w0.rotation.x = -0.12;
      for (const sx of [-0.31, 0.31]) add(wedge(0.044, 0.044, 0.11, 0.075, 0.18), bodyMat, sx, 0.27, -0.43, 0.045);
      for (const sx of [-0.17, 0.17]) add(new THREE.BoxGeometry(0.05, 0.095, 0.055), bodyMat, sx, 0.26, -0.41);
    }
  }

  // ── 5) 챔피언 보스 금장 포인트 ──
  if (champ) {
    const gold = M('#f5c518');
    add(new THREE.BoxGeometry(0.78, 0.026, 0.085), gold, 0, 0.076, 0.65, 0.04);
    if (!isTruck) add(new THREE.BoxGeometry(0.032, 0.085, 0.20), gold, 0, 0.33, -0.24, 0.045);
  }

  return g;
}

export function dotLook(g) { return g; }
const K = 3, ink = new THREE.MeshBasicMaterial({ color: '#1a1410' });
export function dotCanvas(rd, cv) { rd.setPixelRatio(1); rd.setSize(Math.round(cv.clientWidth / K), Math.round(cv.clientHeight / K), false); cv.style.imageRendering = 'pixelated'; }
export function dotRender(rd, sc, cam) {
  const w = rd.domElement.width, h = rd.domElement.height; rd.autoClear = false; rd.clear(); sc.overrideMaterial = ink;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cam.setViewOffset(w, h, x, y, w, h); rd.render(sc, cam); }
  cam.clearViewOffset(); sc.overrideMaterial = null; rd.clearDepth(); rd.render(sc, cam);
}
