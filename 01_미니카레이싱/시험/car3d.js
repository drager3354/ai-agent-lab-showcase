// 3D 미니카 PBR 모형 빌더 (차고 턴테이블 + 분해 보기 + 레이스 공용)
// Glossy ABS 플라스틱·아노다이징 알루미늄 롤러·내부 모터/기어/전지·8종 바디 실루엣
import * as THREE from 'three';

const texCache = new Map();

// 절차적 스튜디오 반사 환경맵 (외부 HDR 없이 플라스틱·메탈 광택 구현)
export function makeStudioEnv(renderer) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, '#fffdf8');
  g.addColorStop(0.28, '#dce9f8');
  g.addColorStop(0.49, '#f2eee4');
  g.addColorStop(0.52, '#cfc6b8');
  g.addColorStop(1.0, '#6e685f');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 128);
  // 오버헤드 소프트박스 하이라이트 2개
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.fillRect(28, 12, 74, 22);
  x.fillRect(154, 16, 68, 18);
  x.fillStyle = 'rgba(255,244,218,0.75)';
  x.fillRect(96, 44, 60, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

function wheelSideTex(tireCol, rimCol, kind) {
  const key = `ws|${tireCol}|${rimCol}|${kind}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const outer = kind === 2 ? '#7b8490' : kind === 3 ? '#242b3a' : tireCol;
  x.fillStyle = outer;
  x.fillRect(0, 0, 128, 128);
  // 타이어 사이드월 음영
  const rg = x.createRadialGradient(64, 64, 38, 64, 64, 64);
  rg.addColorStop(0, 'rgba(0,0,0,0.35)');
  rg.addColorStop(0.45, 'rgba(255,255,255,0.08)');
  rg.addColorStop(1, 'rgba(0,0,0,0.45)');
  x.fillStyle = rg;
  x.beginPath(); x.arc(64, 64, 64, 0, Math.PI * 2); x.fill();

  const rRim = kind === 1 ? 39 : 43;
  if (kind === 2) {
    // 스펀지 딥림
    x.fillStyle = tireCol;
    x.beginPath(); x.arc(64, 64, rRim, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.32)'; x.lineWidth = 6;
    x.beginPath(); x.arc(64, 64, rRim - 6, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.32)';
    x.beginPath(); x.arc(64, 64, 14, 0, Math.PI * 2); x.fill();
  } else if (kind === 3) {
    // 반중력/슬릭 네온 링 휠
    x.fillStyle = '#141a26';
    x.beginPath(); x.arc(64, 64, rRim, 0, Math.PI * 2); x.fill();
    x.strokeStyle = tireCol === '#2b303c' ? '#58e3eb' : tireCol;
    x.lineWidth = 7;
    x.beginPath(); x.arc(64, 64, rRim - 4, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#60718d'; x.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      x.beginPath(); x.moveTo(64, 64);
      x.lineTo(64 + Math.cos(a) * (rRim - 8), 64 + Math.sin(a) * (rRim - 8));
      x.stroke();
    }
  } else {
    // 5-스포크 스포츠 휠
    x.fillStyle = '#1c2028';
    x.beginPath(); x.arc(64, 64, rRim, 0, Math.PI * 2); x.fill();
    x.strokeStyle = rimCol; x.lineWidth = 6.5;
    x.beginPath(); x.arc(64, 64, rRim - 3.5, 0, Math.PI * 2); x.stroke();
    x.lineCap = 'round'; x.lineWidth = 8.5;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      x.beginPath(); x.moveTo(64, 64);
      x.lineTo(64 + Math.cos(a) * (rRim - 5), 64 + Math.sin(a) * (rRim - 5));
      x.stroke();
    }
  }
  x.fillStyle = '#38404d';
  x.beginPath(); x.arc(64, 64, 9, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#cfd7e3';
  x.beginPath(); x.arc(64, 64, 4, 0, Math.PI * 2); x.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

function treadTex(tireCol, kind) {
  const key = `tr|${tireCol}|${kind}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = kind === 2 ? '#7f8894' : kind === 3 ? '#242b3a' : tireCol;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = kind === 2 ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.32)';
  if (kind === 1) {
    for (let y = 0; y < 64; y += 12) { x.fillRect(2, y, 26, 6); x.fillRect(36, y + 6, 26, 6); }
  } else if (kind === 2) {
    for (let y = 0; y < 64; y += 6) for (let px = (y % 12 ? 3 : 0); px < 64; px += 8) x.fillRect(px, y, 3, 3);
  } else {
    for (let y = 0; y < 64; y += 16) x.fillRect(4, y, 56, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

function rollerTopTex(col, kind) {
  const key = `rl|${col}|${kind}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = col;
  x.fillRect(0, 0, 64, 64);
  if (kind === 0 || kind === 2) {
    x.fillStyle = '#d3dce8';
    x.beginPath(); x.arc(32, 32, 24, 0, Math.PI * 2); x.fill();
    x.strokeStyle = kind === 2 ? '#4be9f0' : col;
    x.lineWidth = 7;
    x.beginPath(); x.arc(32, 32, 27, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#252c38';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      x.beginPath(); x.arc(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, 4.2, 0, Math.PI * 2); x.fill();
    }
  }
  x.fillStyle = '#d9a441';
  x.beginPath(); x.arc(32, 32, 6, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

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

function archFender(len, h, w, front = true) {
  const s = new THREE.Shape(), hl = len / 2;
  if (front) {
    s.moveTo(hl, 0);
    s.quadraticCurveTo(hl * 0.72, h * 0.94, 0, h);
    s.quadraticCurveTo(-hl * 0.75, h * 0.96, -hl, h * 0.25);
    s.lineTo(-hl, 0);
  } else {
    s.moveTo(hl, 0);
    s.lineTo(hl, h * 0.3);
    s.quadraticCurveTo(hl * 0.65, h, -hl * 0.1, h);
    s.quadraticCurveTo(-hl * 0.85, h * 0.88, -hl, 0.02);
    s.lineTo(-hl, 0);
  }
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 10 })
    .rotateY(-Math.PI / 2).translate(w / 2, 0, 0);
}

function cogGeo(r, teeth = 12, thick = 0.04) {
  const sh = new THREE.Shape(), step = (Math.PI * 2) / teeth, ri = r * 0.78;
  for (let i = 0; i < teeth; i++) {
    for (const [k, rr] of [[0, ri], [0.18, r], [0.46, r], [0.64, ri]]) {
      const a = (i + k) * step;
      const px = rr * Math.cos(a), py = rr * Math.sin(a);
      i || k ? sh.lineTo(px, py) : sh.moveTo(px, py);
    }
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  return g;
}

export function makeMiniCar(opt = {}, champ = false) {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const wheels = [];
  const gears = [];
  g.add(bodyGroup);

  const bodyCol = opt.bodyCol || '#ffcc1f';
  const stripeCol = opt.stripeCol || '#1e2733';
  const sh = opt.shell ?? 0;
  const wing = opt.wing || 0;
  const isTruck = sh === 3 || sh === 7;
  const isOpen = sh === 2 || sh === 5;
  const isCyber = sh === 6;
  const botKind = opt.bot?.kind ?? 0;
  const botCol = opt.bot?.col || '#485161';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyCol, roughness: 0.24, metalness: isCyber ? 0.35 : 0.08,
    clearcoat: 0.82, clearcoatRoughness: 0.14
  });
  const chasMat = new THREE.MeshStandardMaterial({
    color: botCol, roughness: botKind === 4 ? 0.3 : 0.55, metalness: botKind === 4 ? 0.65 : 0.12
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#222731', roughness: 0.55, metalness: 0.15 });
  const silverMat = new THREE.MeshStandardMaterial({ color: '#d0d8e4', roughness: 0.26, metalness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#e2b24a', roughness: 0.28, metalness: 0.82 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#1b2b42', roughness: 0.12, metalness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.08
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: champ ? '#f7c52b' : stripeCol, roughness: 0.32, metalness: champ ? 0.72 : 0.18
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#f7fbff', emissive: '#dff4ff', emissiveIntensity: 0.65, roughness: 0.2
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ff4238', emissive: '#ff2b22', emissiveIntensity: 0.55, roughness: 0.3
  });

  const add = (geo, mat, x, y, z, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ── 1) 하부 섀시 & 범퍼 ──
  add(new THREE.BoxGeometry(0.46, 0.055, 1.04), chasMat, 0, 0.095, 0);
  add(new THREE.BoxGeometry(0.62, 0.036, 0.26), chasMat, 0, 0.095, 0.02);
  // 앞뒤 FRP 범퍼 스테이
  const frontW = botKind === 3 ? 0.88 : 0.82;
  const frontGeo = botKind === 1
    ? wedge(0.68, 0.86, 0.044, 0.034, 0.17)
    : new THREE.BoxGeometry(frontW, 0.042, 0.13);
  add(frontGeo, botKind === 3 ? darkMat : chasMat, 0, 0.105, 0.55);
  add(new THREE.BoxGeometry(botKind === 3 ? 0.84 : 0.78, 0.04, 0.12), botKind === 3 ? darkMat : chasMat, 0, 0.105, -0.53);
  if (botKind === 2) {
    // 경량화 타공 섀시 구멍
    for (const sx of [-0.14, 0.14]) for (const sz of [-0.22, 0.18]) {
      add(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10), darkMat, sx, 0.095, sz);
    }
  }
  if (botKind === 4) {
    // 티타늄/강철 언더바
    add(new THREE.BoxGeometry(0.64, 0.025, 0.04), silverMat, 0, 0.13, 0.55);
    add(new THREE.BoxGeometry(0.60, 0.025, 0.04), silverMat, 0, 0.13, -0.53);
  }
  // 스틸 차축 2개
  const axGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.74, 10);
  axGeo.rotateZ(Math.PI / 2);
  add(axGeo, silverMat, 0, 0.14, 0.36);
  add(axGeo, silverMat, 0, 0.14, -0.36);

  // ── 2) 내부 기계 부품 (분해 보기에서 선명하게 보임!) ──
  // 트윈 AA 건전지
  const batMat = new THREE.MeshStandardMaterial({ color: opt.batCol || '#3c9c62', roughness: 0.38, metalness: 0.15 });
  const bCyl = new THREE.CylinderGeometry(0.056, 0.056, 0.36, 16);
  bCyl.rotateX(Math.PI / 2);
  const bCap = new THREE.CylinderGeometry(0.057, 0.057, 0.07, 16);
  bCap.rotateX(Math.PI / 2);
  const bTip = new THREE.CylinderGeometry(0.024, 0.024, 0.39, 12);
  bTip.rotateX(Math.PI / 2);
  for (const sx of [-0.072, 0.072]) {
    add(bCyl, batMat, sx, 0.165, 0.08);
    add(bCap, darkMat, sx, 0.165, 0.21);
    add(bTip, silverMat, sx, 0.165, 0.08);
  }
  // 후방 미니4WD 모터
  const motMat = new THREE.MeshStandardMaterial({ color: opt.motorCol || '#d9822b', roughness: 0.35, metalness: 0.25 });
  const mCan = new THREE.CylinderGeometry(0.092, 0.092, 0.24, 18);
  mCan.rotateZ(Math.PI / 2);
  add(mCan, silverMat, -0.02, 0.19, -0.30);
  const mEnd = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 18);
  mEnd.rotateZ(Math.PI / 2);
  add(mEnd, motMat, 0.11, 0.19, -0.30);
  const mPin = new THREE.CylinderGeometry(0.024, 0.024, 0.07, 10);
  mPin.rotateZ(Math.PI / 2);
  add(mPin, brassMat, -0.16, 0.19, -0.30);
  // 기어 트레인 & 프로펠러 샤프트
  const gearMat = new THREE.MeshStandardMaterial({ color: opt.gearCol || '#d9ad3b', roughness: 0.36, metalness: 0.3 });
  const shaft = new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8);
  shaft.rotateX(Math.PI / 2);
  add(shaft, silverMat, -0.17, 0.165, 0.0);
  const g1 = add(cogGeo(0.085, 14, 0.036), gearMat, -0.17, 0.185, -0.27);
  g1.rotation.y = Math.PI / 2;
  gears.push(g1);
  const g2 = add(cogGeo(0.055, 10, 0.032), gearMat, -0.17, 0.165, 0.35);
  g2.rotation.y = Math.PI / 2;
  gears.push(g2);

  // ── 3) 바디 쉘 (bodyGroup: 분해 보기 시 부드럽게 들어올림) ──
  if (isTruck) {
    add(wedge(0.50, 0.44, 0.18, 0.14, 0.88), bodyMat, 0, 0.18, 0.02, bodyGroup);
    add(wedge(0.42, 0.36, 0.14, 0.09, 0.24), bodyMat, 0, 0.18, 0.50, bodyGroup);
    add(new THREE.BoxGeometry(0.32, 0.07, 0.05), darkMat, 0, 0.22, 0.61, bodyGroup);
    add(wedge(0.42, 0.34, 0.19, 0.17, 0.40), bodyMat, 0, 0.35, -0.04, bodyGroup);
    add(wedge(0.34, 0.28, 0.11, 0.09, 0.14), glassMat, 0, 0.38, 0.14, bodyGroup);
    for (const sx of [-0.14, 0.14]) {
      add(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12).rotateX(Math.PI / 2), glowMat, sx, 0.56, 0.05, bodyGroup);
      add(new THREE.BoxGeometry(0.08, 0.055, 0.03), glowMat, sx * 1.15, 0.25, 0.61, bodyGroup);
    }
    const trF = archFender(0.42, 0.15, 0.15, true);
    for (const sx of [-0.29, 0.29]) {
      add(trF, accentMat, sx, 0.19, 0.34, bodyGroup);
      add(trF, accentMat, sx, 0.19, -0.34, bodyGroup);
    }
    add(new THREE.BoxGeometry(0.50, 0.038, 0.14), accentMat, 0, 0.46, -0.44, bodyGroup);
  } else if (isOpen) {
    // 슬림 포뮬러 / 윙 에어로
    add(wedge(0.34, 0.16, 0.16, 0.07, 0.62), bodyMat, 0, 0.17, 0.24, bodyGroup);
    add(wedge(0.32, 0.12, 0.07, 0.045, 0.20), accentMat, 0, 0.14, 0.57, bodyGroup);
    add(new THREE.BoxGeometry(0.56, 0.028, 0.11), bodyMat, 0, 0.155, 0.54, bodyGroup);
    add(wedge(0.44, 0.36, 0.15, 0.13, 0.52), bodyMat, 0, 0.17, -0.18, bodyGroup);
    for (const sx of [-0.23, 0.23]) {
      add(wedge(0.14, 0.11, 0.11, 0.08, 0.42), silverMat, sx, 0.165, -0.02, bodyGroup);
    }
    add(wedge(0.24, 0.18, 0.12, 0.05, 0.38), glassMat, 0, 0.31, -0.04, bodyGroup);
    add(new THREE.BoxGeometry(0.032, 0.14, 0.32), bodyMat, 0, 0.37, -0.28, bodyGroup);
    if (sh === 5 || wing > 0) {
      add(new THREE.BoxGeometry(0.68, 0.034, 0.16), bodyMat, 0, 0.45, -0.44, bodyGroup);
      for (const sx of [-0.33, 0.33]) add(new THREE.BoxGeometry(0.032, 0.12, 0.20), accentMat, sx, 0.43, -0.44, bodyGroup);
      for (const sx of [-0.14, 0.14]) add(new THREE.BoxGeometry(0.03, 0.16, 0.07), darkMat, sx, 0.36, -0.43, bodyGroup);
    } else {
      add(new THREE.BoxGeometry(0.58, 0.032, 0.15), accentMat, 0, 0.40, -0.44, bodyGroup);
      for (const sx of [-0.28, 0.28]) add(new THREE.BoxGeometry(0.03, 0.11, 0.18), bodyMat, sx, 0.38, -0.44, bodyGroup);
    }
  } else if (isCyber) {
    // 별빛 에어로 사이버
    add(wedge(0.56, 0.24, 0.17, 0.07, 0.88), bodyMat, 0, 0.16, 0.14, bodyGroup);
    add(wedge(0.60, 0.52, 0.17, 0.15, 0.38), bodyMat, 0, 0.16, -0.30, bodyGroup);
    const cyberAccent = new THREE.MeshStandardMaterial({ color: '#4ee6f5', emissive: '#1db5c9', emissiveIntensity: 0.45, roughness: 0.2 });
    for (const sx of [-0.25, 0.25]) {
      add(wedge(0.14, 0.11, 0.13, 0.06, 0.48), bodyMat, sx, 0.17, 0.22, bodyGroup);
      add(new THREE.BoxGeometry(0.03, 0.04, 0.56), cyberAccent, sx * 1.15, 0.23, 0.0, bodyGroup);
      const fin = add(new THREE.BoxGeometry(0.034, 0.17, 0.28), bodyMat, sx * 0.96, 0.39, -0.37, bodyGroup);
      fin.rotation.z = sx > 0 ? -0.24 : 0.24;
    }
    add(wedge(0.30, 0.22, 0.12, 0.045, 0.44), glassMat, 0, 0.32, 0.0, bodyGroup);
    add(new THREE.BoxGeometry(0.62, 0.032, 0.14), cyberAccent, 0, 0.43, -0.45, bodyGroup);
  } else {
    // 0 세이버 · 1 카본 GT윙 · 4 타공 경량
    add(wedge(0.52, 0.28, 0.16, 0.075, 0.72), bodyMat, 0, 0.165, 0.18, bodyGroup);
    add(wedge(0.54, 0.48, 0.17, 0.16, 0.40), bodyMat, 0, 0.165, -0.26, bodyGroup);
    const fFend = archFender(0.42, 0.15, 0.15, true);
    const rFend = archFender(0.46, 0.17, 0.17, false);
    for (const sx of [-0.27, 0.27]) {
      add(fFend, bodyMat, sx, 0.165, 0.32, bodyGroup);
      add(rFend, bodyMat, sx * 1.03, 0.165, -0.28, bodyGroup);
    }
    // 캐노피
    add(wedge(0.28, 0.22, 0.115, 0.055, 0.36), glassMat, 0, 0.315, 0.04, bodyGroup);
    add(wedge(0.30, 0.26, 0.09, 0.115, 0.22), bodyMat, 0, 0.315, -0.23, bodyGroup);
    // 레이싱 스트라이프
    for (const sx of [-0.07, 0.07]) {
      add(new THREE.BoxGeometry(0.044, 0.014, 0.44), accentMat, sx, 0.275, 0.34, bodyGroup);
    }
    // 헤드라이트 + 테일램프
    for (const sx of [-0.17, 0.17]) {
      add(new THREE.BoxGeometry(0.085, 0.035, 0.03), glowMat, sx, 0.22, 0.53, bodyGroup);
      add(new THREE.BoxGeometry(0.095, 0.036, 0.025), tailMat, sx, 0.23, -0.46, bodyGroup);
    }
    if (sh === 4 || opt.hole) {
      for (const sx of [-0.14, 0.14]) for (const sz of [0.22, 0.36]) {
        add(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 10), darkMat, sx, 0.27, sz, bodyGroup);
      }
    }
    // 리어 윙
    if (sh === 1 || wing >= 70) {
      const gtMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.32, metalness: 0.35 });
      const epMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3 });
      for (const sx of [-0.15, 0.15]) add(new THREE.BoxGeometry(0.032, 0.22, 0.07), darkMat, sx, 0.39, -0.41, bodyGroup);
      add(new THREE.BoxGeometry(0.74, 0.032, 0.16), gtMat, 0, 0.50, -0.43, bodyGroup);
      add(new THREE.BoxGeometry(0.68, 0.024, 0.11), gtMat, 0, 0.44, -0.40, bodyGroup);
      for (const sx of [-0.36, 0.36]) add(new THREE.BoxGeometry(0.03, 0.15, 0.21), epMat, sx, 0.47, -0.43, bodyGroup);
    } else if (wing > 0) {
      for (const sx of [-0.16, 0.16]) add(new THREE.BoxGeometry(0.03, 0.15, 0.06), darkMat, sx, 0.37, -0.42, bodyGroup);
      add(new THREE.BoxGeometry(0.68, 0.034, 0.15), bodyMat, 0, 0.44, -0.43, bodyGroup);
      for (const sx of [-0.33, 0.33]) add(new THREE.BoxGeometry(0.03, 0.11, 0.19), accentMat, sx, 0.43, -0.43, bodyGroup);
    } else {
      for (const sx of [-0.17, 0.17]) add(new THREE.BoxGeometry(0.03, 0.11, 0.06), darkMat, sx, 0.34, -0.40, bodyGroup);
      add(new THREE.BoxGeometry(0.62, 0.032, 0.14), bodyMat, 0, 0.40, -0.42, bodyGroup);
      for (const sx of [-0.30, 0.30]) add(new THREE.BoxGeometry(0.028, 0.09, 0.16), accentMat, sx, 0.39, -0.42, bodyGroup);
    }
  }

  if (champ) {
    // 챔피언 골드 테두리·넘버 크라운 액센트
    add(new THREE.BoxGeometry(0.18, 0.02, 0.14), brassMat, 0, 0.34, 0.30, bodyGroup);
  }

  // ── 4) 바퀴 4개 (좌앞/좌뒤/우앞/우뒤 — SEAT 순서와 일치: 0앞좌 1뒤좌 2앞우 3뒤우) ──
  const seatPos = [
    [-0.36, 0.36],
    [-0.36, -0.36],
    [0.36, 0.36],
    [0.36, -0.36]
  ];
  const tires = opt.tires || [0, 1, 2, 3].map(() => ({ col: '#24272e', big: false, kind: 0 }));
  tires.forEach((ti, idx) => {
    const [wx, wz] = seatPos[idx];
    const r = ti.big ? 0.175 : 0.142;
    const w = ti.big ? 0.125 : 0.105;
    const rimCol = champ ? '#f7c52b' : (ti.kind === 1 ? '#e2e8f0' : '#f1f5f9');
    const sideMat = new THREE.MeshStandardMaterial({ map: wheelSideTex(ti.col, rimCol, ti.kind), roughness: 0.45, metalness: 0.25 });
    const trMat = new THREE.MeshStandardMaterial({ map: treadTex(ti.col, ti.kind), roughness: 0.88, metalness: 0.05 });
    const wg = new THREE.CylinderGeometry(r, r, w, 24);
    wg.rotateZ(Math.PI / 2);
    const wm = new THREE.Mesh(wg, [trMat, sideMat, sideMat]);
    wm.position.set(wx, r, wz);
    wm.castShadow = true;
    wm.receiveShadow = true;
    g.add(wm);
    wheels.push(wm);
  });

  // ── 5) 가이드 롤러 4개 (0앞좌 1뒤좌 2앞우 3뒤우) ──
  const rollPos = [
    [-0.41, 0.56],
    [-0.40, -0.53],
    [0.41, 0.56],
    [0.40, -0.53]
  ];
  const rollers = opt.rollers || [0, 1, 2, 3].map(() => ({ col: '#d9e0ea', kind: 1 }));
  rollers.forEach((rl, idx) => {
    const [rx, rz] = rollPos[idx];
    const rRad = rl.kind === 2 ? 0.088 : 0.08;
    const topMat = new THREE.MeshStandardMaterial({
      map: rollerTopTex(rl.col, rl.kind),
      roughness: rl.kind === 1 ? 0.45 : 0.22,
      metalness: rl.kind === 1 ? 0.1 : 0.75,
      emissive: rl.kind === 2 ? '#1ec8d6' : '#000000',
      emissiveIntensity: rl.kind === 2 ? 0.35 : 0
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: rl.kind === 2 ? '#59e8ec' : rl.col,
      roughness: 0.32, metalness: rl.kind === 1 ? 0.1 : 0.65
    });
    const rg = new THREE.CylinderGeometry(rRad, rRad, 0.044, 20);
    const rm = new THREE.Mesh(rg, [edgeMat, topMat, topMat]);
    rm.position.set(rx, 0.145, rz);
    rm.castShadow = true;
    g.add(rm);
    // 황동 나사 머리
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 8), brassMat, rx, 0.15, rz);
  });

  // 컨트롤 API
  g.userData.bodyGroup = bodyGroup;
  g.userData.wheels = wheels;
  g.userData.gears = gears;
  g.userData.rollerPts = rollPos;
  g.userData.setExploded = t => {
    const k = Math.max(0, Math.min(1, t));
    bodyGroup.position.y = k * 0.56;
    bodyGroup.rotation.x = -k * 0.12;
  };
  g.userData.spinWheels = da => {
    for (const w of wheels) w.rotation.x += da;
    for (const gr of gears) gr.rotation.x += da * 2.2;
  };
  return g;
}

export function disposeObj(root) {
  if (!root) return;
  root.traverse(m => {
    m.geometry?.dispose?.();
    if (Array.isArray(m.material)) m.material.forEach(x => x.dispose?.());
    else m.material?.dispose?.();
  });
}
