// 경주 화면 4개 무대(공원 · 초급 야외 · 중급 실내 · 고급 야간 프로 돔) 16비트 툰 3D 환경 생성기
// arena-bg-1~3.png · town-map.jpg와 컨셉·팔레트·소품을 통일하고, 트랙 바운딩 박스에 맞춰 자동 배치
import * as THREE from 'three';

function makeCanvasTex(w, h, draw, repX = 1, repY = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function checkerTex(c1, c2, seam, speck, rep = 24) {
  return makeCanvasTex(32, 32, (x, s) => {
    x.fillStyle = c1; x.fillRect(0, 0, s, s);
    x.fillStyle = c2; x.fillRect(0, 0, s / 2, s / 2); x.fillRect(s / 2, s / 2, s / 2, s / 2);
    x.fillStyle = seam; x.fillRect(0, 0, s, 1); x.fillRect(0, 0, 1, s); x.fillRect(0, s / 2, s, 1); x.fillRect(s / 2, 0, 1, s);
    if (speck) { x.fillStyle = speck; for (const [px, py] of [[4, 5], [13, 11], [21, 6], [27, 13], [6, 22], [18, 25], [25, 28]]) x.fillRect(px, py, 2, 2); }
  }, rep, rep);
}

function brickTex(c1, c2, mortar, repX, repY) {
  return makeCanvasTex(32, 32, (x, s) => {
    x.fillStyle = mortar; x.fillRect(0, 0, s, s);
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * 8;
      for (let k = -1; k < 3; k++) {
        x.fillStyle = (r + k) % 2 ? c1 : c2;
        x.fillRect(k * 16 + off + 1, r * 8 + 1, 14, 6);
      }
    }
  }, repX, repY);
}

function flagTex(cols = ['#f8f1dc', '#1d1f26']) {
  return makeCanvasTex(32, 24, (x) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      x.fillStyle = cols[(i + j) % 2]; x.fillRect(i * 8, j * 8, 8, 8);
    }
  });
}

function awningTex() {
  return makeCanvasTex(64, 16, (x) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f8f1dc' : '#d63e32'; x.fillRect(i * 8, 0, 8, 16); }
  });
}

function boardTex(isDome) {
  return makeCanvasTex(128, 64, (x, w, h) => {
    x.fillStyle = isDome ? '#142038' : '#1b2638'; x.fillRect(0, 0, w, h);
    x.strokeStyle = isDome ? '#54b8ff' : '#f2b738'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
    x.strokeStyle = '#6ce2ff'; x.lineWidth = 5;
    x.beginPath(); x.roundRect(22, 18, 84, 28, 14); x.stroke();
    x.strokeStyle = '#ffd24a'; x.lineWidth = 2;
    x.beginPath(); x.roundRect(26, 22, 76, 20, 10); x.stroke();
    for (let i = 0; i < 4; i++) { x.fillStyle = i < 3 ? '#5dff7a' : '#ffd24a'; x.fillRect(42 + i * 12, 8, 6, 4); }
  });
}

function lightBankTex() {
  return makeCanvasTex(64, 32, (x, w, h) => {
    x.fillStyle = '#242b38'; x.fillRect(0, 0, w, h);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) {
      x.fillStyle = '#fff9cc'; x.fillRect(4 + c * 15, 4 + r * 13, 11, 9);
      x.fillStyle = '#ffffff'; x.fillRect(6 + c * 15, 6 + r * 13, 7, 5);
    }
  });
}

function windowTex() {
  return makeCanvasTex(64, 40, (x, w, h) => {
    x.fillStyle = '#5c4636'; x.fillRect(0, 0, w, h);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 2; r++) {
      x.fillStyle = '#fff1c4'; x.fillRect(4 + c * 20, 4 + r * 17, 16, 13);
    }
  });
}

function signTex(text, bg, fg, accent, checkerEnds = false) {
  return makeCanvasTex(192, 40, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = accent; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
    if (checkerEnds) {
      for (const sx of [6, w - 30]) {
        for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) {
          x.fillStyle = (c + r) % 2 ? '#f8f1dc' : '#1b1d24';
          x.fillRect(sx + c * 8, 8 + r * 8, 8, 8);
        }
      }
    }
    x.fillStyle = '#140f0c';
    x.font = 'bold 20px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w / 2 + 2, h / 2 + 2);
    x.fillStyle = fg;
    x.fillText(text, w / 2, h / 2);
  });
}

function chevronTex(bg, arrow, border) {
  return makeCanvasTex(96, 36, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = border; x.lineWidth = 3; x.strokeRect(1.5, 1.5, w - 3, h - 3);
    x.fillStyle = arrow;
    for (let i = 0; i < 3; i++) {
      const ox = 12 + i * 26;
      x.beginPath();
      x.moveTo(ox, 7); x.lineTo(ox + 12, 7); x.lineTo(ox + 21, 18); x.lineTo(ox + 12, 29);
      x.lineTo(ox, 29); x.lineTo(ox + 9, 18); x.closePath(); x.fill();
    }
  });
}

function gridDecalTex() {
  return makeCanvasTex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    // 1P / 2P 출발 그리드 브래킷 (상단 = -Z 출발 자리, 앞선은 출발선 직전)
    x.fillStyle = 'rgba(248, 241, 220, 0.92)';
    for (const cx of [31, 97]) {
      x.fillRect(cx - 18, 48, 36, 5);
      x.fillRect(cx - 18, 22, 5, 28);
      x.fillRect(cx + 13, 22, 5, 28);
    }
    // 출발선 앞(+Z = 하단) 전진 방향 화살표
    x.fillStyle = 'rgba(255, 222, 92, 0.9)';
    for (const cx of [31, 97]) {
      for (const y of [86, 104]) {
        x.beginPath();
        x.moveTo(cx - 12, y); x.lineTo(cx, y + 11); x.lineTo(cx + 12, y);
        x.lineTo(cx + 7, y); x.lineTo(cx, y + 6); x.lineTo(cx - 7, y);
        x.closePath(); x.fill();
      }
    }
  });
}

// 결정적 난수 (매번 같은 깔끔한 배치)
function mkRng(seed = 1337) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function buildVenue({ scene, sun, hemi, path, CL, dotRamp, theme, start }) {
  const G = new THREE.Group();
  const rng = mkRng(theme === 'park' ? 101 : theme === 'outdoor' ? 202 : theme === 'indoor' ? 303 : 404);
  const mats = new Map();
  const M = (col, flat = false) => {
    const k = col + (flat ? '_f' : '_t');
    if (!mats.has(k)) mats.set(k, flat ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshToonMaterial({ color: col, gradientMap: dotRamp }));
    return mats.get(k);
  };
  const add = (geo, mat, x, y, z, shadow = true, parent = G) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    if (shadow) m.castShadow = true;
    parent.add(m); return m;
  };

  // 트랙 샘플링 & 바운딩 박스 계산
  const pts = [];
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let d = 0; d < CL; d += 0.7) {
    const p = path(0, d); pts.push([p.x, p.z]);
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const bw = maxX - minX, bd = maxZ - minZ;
  const clear = (x, z, r = 2.4) => {
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i][0] - x, dz = pts[i][1] - z;
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  };

  // ── 2D 전신 캐릭터 빌보드 스프라이트 (img/staff/staff_0~7.png) ──
  // 0 주인공 · 1 출발심판 · 2 정비사점원 · 3 꼬마레이서 · 4 학생레이서 · 5 프로레이서 · 6 진행스태프 · 7 카메라맨
  const texLoader = new THREE.TextureLoader();
  const staffMats = new Map();
  const shadowGeo = new THREE.CircleGeometry(0.32, 12);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#14100d', transparent: true, opacity: 0.34, depthWrite: false });
  const placedStaff = [];
  const staffSprite = (id, x, z, flipX = false, sc = 1.56) => {
    // 다른 스프라이트와 겹침 방지
    if (placedStaff.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 0.85 * 0.85)) return null;
    placedStaff.push([x, z]);
    const key = `${id}_${flipX ? 1 : 0}`;
    if (!staffMats.has(key)) {
      const tex = texLoader.load(`img/staff/staff_${id}.png`, (t) => {
        if (flipX) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; t.needsUpdate = true; }
      }, undefined, () => {});
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      staffMats.set(key, new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.45 }));
    }
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.032, z); sh.scale.set(1.15, 0.82, 1); G.add(sh);
    const sp = new THREE.Sprite(staffMats.get(key));
    sp.center.set(0.5, 9 / 256);   // 256px 기준 발바닥 하단 여백 9px 실측 정렬
    sp.position.set(x, 0.03, z);
    sp.scale.set(sc, sc, 1);
    G.add(sp);
    return sp;
  };

  // 공통 소품 빌더
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.9, 6);
  const leafLoGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const leafHiGeo = new THREE.DodecahedronGeometry(0.7, 0);
  const bushGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const tree = (x, z, sc = 1) => {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(sc);
    add(trunkGeo, M('#6b4428'), 0, 0.45, 0, true, t);
    add(leafLoGeo, M('#3f8a36'), 0, 1.35, 0, true, t);
    add(leafHiGeo, M('#63b548'), 0.12, 1.95, -0.08, true, t);
    G.add(t);
  };
  const bush = (x, z, sc = 1) => {
    const m = add(bushGeo, M(rng() > 0.5 ? '#4ca33d' : '#65b84b'), x, 0.35 * sc, z, true);
    m.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
  };
  const hedge = (x, z, w, d) => {
    add(new THREE.BoxGeometry(w, 0.72, d), M('#428f36'), x, 0.36, z);
    add(new THREE.BoxGeometry(w - 0.12, 0.16, d - 0.12), M('#68ba4c'), x, 0.76, z, false);
  };
  const woodFence = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
    const f = new THREE.Group(); f.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); f.rotation.y = ang;
    const n = Math.max(2, Math.floor(len / 0.65));
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.14, 0.68, 0.14), M('#8f5e38'), 0, 0.34, -len / 2 + i * (len / n), true, f);
    add(new THREE.BoxGeometry(0.08, 0.1, len), M('#a87346'), 0, 0.5, 0, false, f);
    add(new THREE.BoxGeometry(0.08, 0.1, len), M('#a87346'), 0, 0.22, 0, false, f);
    G.add(f);
  };
  const metalFence = (x, z, rotY = 0, len = 2.0) => {
    const f = new THREE.Group(); f.position.set(x, 0, z); f.rotation.y = rotY;
    const mat = M('#b8c2d0');
    add(new THREE.BoxGeometry(len, 0.08, 0.08), mat, 0, 0.72, 0, true, f);
    add(new THREE.BoxGeometry(len, 0.08, 0.08), mat, 0, 0.22, 0, false, f);
    for (let i = 0; i <= 4; i++) add(new THREE.BoxGeometry(0.07, 0.76, 0.07), mat, -len / 2 + i * (len / 4), 0.38, 0, true, f);
    G.add(f);
  };
  const barrier = (x, z, rotY = 0) => {
    const f = new THREE.Group(); f.position.set(x, 0, z); f.rotation.y = rotY;
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.62, 0.56, 0.36), M(i % 2 ? '#f4efe0' : '#d13d32'), -0.93 + i * 0.62, 0.28, 0, true, f);
    G.add(f);
  };
  const tent = (x, z, col) => {
    const t = new THREE.Group(); t.position.set(x, 0, z);
    const pole = M('#d4dce6');
    for (const sx of [-0.95, 0.95]) for (const sz of [-0.95, 0.95]) add(new THREE.BoxGeometry(0.1, 1.35, 0.1), pole, sx, 0.675, sz, true, t);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.78, 4), M(col));
    roof.position.y = 1.72; roof.rotation.y = Math.PI / 4; roof.castShadow = true; t.add(roof);
    add(new THREE.BoxGeometry(1.4, 0.08, 0.75), M('#c99558'), 0, 0.62, 0, true, t);
    add(new THREE.BoxGeometry(0.45, 0.22, 0.3), M('#d44234'), -0.35, 0.77, 0, true, t); // 테이블 위 공구상자
    add(new THREE.BoxGeometry(0.28, 0.14, 0.22), M('#3b78c9'), 0.32, 0.73, 0.06, false, t); // 배터리 케이스
    G.add(t);
  };
  const flagMat = new THREE.MeshLambertMaterial({ map: flagTex(), side: THREE.DoubleSide });
  const checkerFlag = (x, z, h = 3.2) => {
    const f = new THREE.Group(); f.position.set(x, 0, z);
    add(new THREE.CylinderGeometry(0.06, 0.07, h, 6), M('#c8d0dc'), 0, h / 2, 0, true, f);
    add(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 8), M('#586272'), 0, 0.08, 0, true, f);
    add(new THREE.BoxGeometry(1.3, 0.88, 0.05), flagMat, 0.66, h - 0.52, 0, true, f);
    G.add(f);
  };
  // 원거리 2층 관중석 전용 단순 도형 관중
  const SHIRTS = ['#d94a3d', '#3a78c9', '#3ca35a', '#e6a02c', '#8b5cc4', '#e87fa2', '#44a8b8', '#f0ece0'];
  const HAIRS = ['#2b221e', '#5c3c24', '#8c5a32', '#262936', '#a8743a'];
  const standPerson = (x, z, y = 0, rotY = 0, parent = G) => {
    const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = rotY;
    const sh = SHIRTS[Math.floor(rng() * SHIRTS.length)];
    const hr = HAIRS[Math.floor(rng() * HAIRS.length)];
    add(new THREE.BoxGeometry(0.32, 0.36, 0.22), M('#2f384d'), 0, 0.18, 0, true, p);
    add(new THREE.BoxGeometry(0.38, 0.42, 0.26), M(sh), 0, 0.56, 0, true, p);
    add(new THREE.BoxGeometry(0.32, 0.32, 0.3), M('#f5c093'), 0, 0.93, 0, true, p);
    add(new THREE.BoxGeometry(0.34, 0.14, 0.32), M(hr), 0, 1.07, 0, false, p);
    parent.add(p);
  };
  const bench = (x, z, rotY = 0) => {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = rotY;
    add(new THREE.BoxGeometry(1.6, 0.1, 0.52), M('#b8743c'), 0, 0.36, 0, true, b);
    add(new THREE.BoxGeometry(1.6, 0.36, 0.08), M('#9e5f2c'), 0, 0.6, -0.22, true, b);
    for (const sx of [-0.62, 0.62]) add(new THREE.BoxGeometry(0.1, 0.36, 0.46), M('#3b322c'), sx, 0.18, 0, true, b);
    G.add(b);
  };
  const crate = (x, z, blueBox = false) => {
    if (blueBox) {
      add(new THREE.BoxGeometry(0.95, 0.52, 0.58), M('#3d6c9e'), x, 0.26, z);
      add(new THREE.BoxGeometry(0.98, 0.12, 0.6), M('#5d92c9'), x, 0.54, z, false);
    } else {
      add(new THREE.BoxGeometry(0.75, 0.64, 0.75), M('#c99458'), x, 0.32, z);
      add(new THREE.BoxGeometry(0.77, 0.06, 0.16), M('#9c6b36'), x, 0.65, z, false);
    }
  };
  // 신규 2단계 소품: 라바콘 · 타이어 스택 · 2단 빨간 공구카트 · 코너 화살표 보드 · 스폰서 A보드 · 시상대 · 조명타워 · 화단
  const coneGeo = new THREE.ConeGeometry(0.17, 0.44, 8);
  const coneStripeGeo = new THREE.CylinderGeometry(0.095, 0.125, 0.11, 8);
  const cone = (x, z) => {
    const c = new THREE.Group(); c.position.set(x, 0, z);
    add(new THREE.BoxGeometry(0.4, 0.05, 0.4), M('#e05626'), 0, 0.025, 0, true, c);
    add(coneGeo, M('#f06428'), 0, 0.24, 0, true, c);
    add(coneStripeGeo, M('#f8f1dc'), 0, 0.23, 0, false, c);
    G.add(c);
  };
  const tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10);
  const tireHoleGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.17, 8);
  const tireStack = (x, z, tiers = 2, accent = '#e04234') => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    for (let i = 0; i < tiers; i++) {
      const col = i === tiers - 1 && tiers > 1 ? accent : '#252830';
      add(tireGeo, M(col), 0, 0.08 + i * 0.16, 0, true, g);
      add(tireHoleGeo, M('#13151a'), 0, 0.085 + i * 0.16, 0, false, g);
    }
    G.add(g);
  };
  const toolCart = (x, z, rotY = 0) => {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rotY;
    add(new THREE.BoxGeometry(0.86, 0.62, 0.48), M('#cf3a2c'), 0, 0.41, 0, true, c);
    for (const dy of [0.24, 0.42, 0.58]) add(new THREE.BoxGeometry(0.76, 0.04, 0.5), M('#f0e6d2'), 0, dy, 0, false, c); // 서랍 손잡이
    add(new THREE.BoxGeometry(0.9, 0.06, 0.52), M('#2b303c'), 0, 0.74, 0, false, c); // 상단 고무매트
    add(new THREE.BoxGeometry(0.06, 0.14, 0.44), M('#d0d8e4'), 0.47, 0.74, 0, false, c); // 밀대 손잡이
    for (const sx of [-0.34, 0.34]) for (const sz of [-0.18, 0.18]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 8), M('#1f222a'), sx, 0.07, sz, false, c);
    G.add(c);
  };
  const sponsorBoard = (x, z, rotY, text, bg, fg, accent) => {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = rotY;
    const face = new THREE.MeshLambertMaterial({ map: signTex(text, bg, fg, accent, false) });
    const body = M('#2b303c');
    add(new THREE.BoxGeometry(2.3, 0.62, 0.12), [body, body, body, body, face, face], 0, 0.36, 0, true, b);
    for (const sx of [-0.95, 0.95]) add(new THREE.BoxGeometry(0.1, 0.14, 0.38), M('#4b5466'), sx, 0.07, 0, false, b);
    G.add(b);
  };
  const chevronBoard = (x, z, rotY, bg = '#1e283b', arrow = '#ffd23f', border = '#f8f1dc') => {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = rotY;
    const face = new THREE.MeshBasicMaterial({ map: chevronTex(bg, arrow, border) });
    const body = M('#283040');
    add(new THREE.BoxGeometry(1.7, 0.62, 0.1), [body, body, body, body, face, face], 0, 0.68, 0, true, b);
    for (const sx of [-0.62, 0.62]) add(new THREE.BoxGeometry(0.08, 0.42, 0.08), M('#9ba6b8'), sx, 0.21, 0, true, b);
    G.add(b);
  };
  const podium = (x, z, rotY = 0) => {
    const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = rotY;
    add(new THREE.BoxGeometry(0.75, 0.72, 0.72), M('#f4efe0'), 0, 0.36, 0, true, p);     // 1st
    add(new THREE.BoxGeometry(0.7, 0.48, 0.68), M('#d8e0eb'), -0.74, 0.24, 0, true, p); // 2nd
    add(new THREE.BoxGeometry(0.7, 0.34, 0.68), M('#d8a878'), 0.74, 0.17, 0, true, p);  // 3rd
    add(new THREE.BoxGeometry(0.76, 0.08, 0.74), M('#e04638'), 0, 0.74, 0, false, p);
    // 황금 우승 트로피
    add(new THREE.CylinderGeometry(0.14, 0.1, 0.22, 8), M('#ffd23f'), 0, 0.96, 0, true, p);
    add(new THREE.CylinderGeometry(0.05, 0.12, 0.12, 8), M('#d99a1e'), 0, 0.82, 0, false, p);
    G.add(p);
  };
  const lightTower = (x, z, rotY = 0) => {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = rotY;
    const mat = M('#526078');
    add(new THREE.BoxGeometry(0.56, 0.32, 0.56), M('#2a3447'), 0, 0.16, 0, true, t);
    for (const sx of [-0.14, 0.14]) for (const sz of [-0.14, 0.14]) add(new THREE.BoxGeometry(0.07, 4.4, 0.07), mat, sx, 2.35, sz, true, t);
    for (let y = 0.9; y <= 4.1; y += 0.8) add(new THREE.BoxGeometry(0.34, 0.06, 0.34), mat, 0, y, 0, false, t);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.26), [mat, mat, mat, mat, new THREE.MeshBasicMaterial({ map: lightBankTex() }), mat]);
    head.position.set(0, 4.6, 0.12); head.rotation.x = 0.35; t.add(head);
    G.add(t);
  };
  const flowerBed = (x, z, w = 2.2) => {
    const f = new THREE.Group(); f.position.set(x, 0, z);
    add(new THREE.BoxGeometry(w, 0.24, 0.72), M('#8f5e38'), 0, 0.12, 0, true, f);
    add(new THREE.BoxGeometry(w - 0.16, 0.1, 0.56), M('#4b8c3b'), 0, 0.24, 0, false, f);
    const cols = ['#ffe052', '#ff6e7f', '#ffffff', '#6ec4ff'];
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.16, 0.14, 0.16), M(cols[i % cols.length]), -w / 2 + 0.28 + i * ((w - 0.56) / 5), 0.34, (i % 2 ? 0.12 : -0.12), false, f);
    G.add(f);
  };
  const floorLine = (x, z, w, d, col, y = 0.025) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); G.add(m); return m;
  };
  const floorRect = (x, z, w, d, t, col, y = 0.026) => {
    floorLine(x, z - d / 2, w + t, t, col, y);
    floorLine(x, z + d / 2, w + t, t, col, y);
    floorLine(x - w / 2, z, t, d, col, y);
    floorLine(x + w / 2, z, t, d, col, y);
  };
  const pennantLine = (x1, y1, z1, x2, y2, z2, n = 14) => {
    const COLS = ['#d94236', '#f2b738', '#3878c9', '#f8f1dc'];
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const tri = new THREE.ConeGeometry(0.32, 0.58, 3);
    for (let i = 1; i < n; i++) {
      const f = i / n, sag = Math.sin(f * Math.PI) * 0.45;
      const m = new THREE.Mesh(tri, M(COLS[i % COLS.length]));
      m.position.set(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f - sag, z1 + (z2 - z1) * f);
      m.rotation.set(Math.PI, ang, 0);
      G.add(m);
    }
  };

  // 바닥 크기(트랙 감싸는 광장/코트)
  const padX = Math.max(4.5, bw * 0.18), padZ = Math.max(4.5, bd * 0.18);
  const pW = bw + padX * 2, pD = bd + padZ * 2;
  const xL = cx - pW / 2, xR = cx + pW / 2, zT = cz - pD / 2, zB = cz + pD / 2;

  // ── 출발 트러스 아치 + 3구 카운트다운 신호등 + 트랙 출발 그리드 ──
  const bulbMats = [];
  if (start) {
    const [sx, sz] = start;
    const gz = sz + 0.8;
    // 트랙 표면 1P/2P 그리드 + 전진 화살표 데칼
    const gridMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.04, 2.04),
      new THREE.MeshBasicMaterial({ map: gridDecalTex(), transparent: true, depthWrite: false })
    );
    gridMesh.rotation.x = -Math.PI / 2;
    gridMesh.position.set(sx, 0.074, sz + 0.72);
    G.add(gridMesh);

    const cfg = {
      park:    { post: '#8f5e38', brace: '#4e9640', base: '#5a432d', title: 'PARK GP',   bg: '#2c5934', fg: '#fff4c4', ac: '#f2b738', glow: null },
      outdoor: { post: '#cf3a2c', brace: '#f4efe0', base: '#3d4554', title: 'MINI 4WD',  bg: '#b82e24', fg: '#ffffff', ac: '#f8f1dc', glow: null },
      indoor:  { post: '#6c809c', brace: '#cfd9e6', base: '#364152', title: 'INDOOR GP', bg: '#224a82', fg: '#fff5cf', ac: '#f2b738', glow: null },
      dome:    { post: '#2a344a', brace: '#4cb8ff', base: '#182030', title: 'PRO DOME',  bg: '#142038', fg: '#78dcff', ac: '#f2b738', glow: '#4cb8ff' }
    }[theme] || { post: '#cf3a2c', brace: '#f4efe0', base: '#3d4554', title: 'START', bg: '#1e2736', fg: '#fff', ac: '#f2b738', glow: null };

    const gate = new THREE.Group(); gate.position.set(sx, 0, gz);
    // 양쪽 트러스 기둥 (2본 포스트 + 가로 브레이싱 + 받침대)
    for (const px of [-1.42, 1.42]) {
      add(new THREE.BoxGeometry(0.42, 0.24, 0.42), M(cfg.base), px, 0.12, 0, true, gate);
      for (const dz of [-0.11, 0.11]) add(new THREE.BoxGeometry(0.1, 2.24, 0.1), M(cfg.post), px, 1.24, dz, true, gate);
      for (let y = 0.45; y <= 2.1; y += 0.4) add(new THREE.BoxGeometry(0.14, 0.06, 0.3), M(cfg.brace), px, y, 0, false, gate);
      if (cfg.glow) add(new THREE.BoxGeometry(0.05, 1.9, 0.05), M(cfg.glow, true), px + (px < 0 ? 0.08 : -0.08), 1.2, 0.14, false, gate);
    }
    // 상단 트러스 횡보 + 타이틀 배너 간판
    add(new THREE.BoxGeometry(3.26, 0.12, 0.34), M(cfg.post), 0, 2.34, 0, true, gate);
    add(new THREE.BoxGeometry(3.12, 0.08, 0.3), M(cfg.brace), 0, 1.92, 0, true, gate);
    const bFace = new THREE.MeshBasicMaterial({ map: signTex(cfg.title, cfg.bg, cfg.fg, cfg.ac, true) });
    const bSide = M(cfg.base);
    add(new THREE.BoxGeometry(3.04, 0.46, 0.18), [bSide, bSide, bSide, bSide, bFace, bFace], 0, 2.16, 0.04, true, gate);
    // 야외·공원 아치 상단 미니 체커 깃발 장식
    if (theme === 'outdoor' || theme === 'park') {
      for (const px of [-1.42, 1.42]) {
        add(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6), M('#d8dee8'), px, 2.66, 0, false, gate);
        add(new THREE.BoxGeometry(0.42, 0.28, 0.03), flagMat, px + (px < 0 ? -0.22 : 0.22), 2.84, 0, false, gate);
      }
    }
    // 3구 카운트다운 신호등 (아치 전면 +Z 중앙 하단, 카메라 정면 방향)
    add(new THREE.BoxGeometry(1.16, 0.36, 0.2), M('#1b202b'), 0, 1.74, 0.12, true, gate);
    add(new THREE.BoxGeometry(1.22, 0.06, 0.28), M('#3b4456'), 0, 1.93, 0.16, false, gate); // 차광 후드
    const lensGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12);
    const bezelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12);
    for (let i = 0; i < 3; i++) {
      const bx = -0.34 + i * 0.34;
      const bez = new THREE.Mesh(bezelGeo, M('#525d73'));
      bez.rotation.x = Math.PI / 2; bez.position.set(bx, 1.74, 0.21); gate.add(bez);
      const lm = new THREE.MeshBasicMaterial({ color: '#331818' });
      bulbMats.push(lm);
      const ln = new THREE.Mesh(lensGeo, lm);
      ln.rotation.x = Math.PI / 2; ln.position.set(bx, 1.74, 0.225); gate.add(ln);
    }
    G.add(gate);
  }
  const setLights = (wait, go, shotmap = false) => {
    if (bulbMats.length < 3) return;
    const cols = shotmap
      ? ['#ff3b30', '#ffd23f', '#45ff6b']
      : go > 0
        ? ['#45ff6b', '#45ff6b', '#45ff6b']
        : wait > 0
          ? [wait <= 5 ? '#ff3b30' : '#2d1616', wait <= 3.1 ? '#ff3b30' : '#2d1616', wait <= 1.55 ? '#ff3b30' : '#2d1616']
          : ['#1b2b20', '#1b2b20', '#3be05e'];
    for (let i = 0; i < 3; i++) bulbMats[i].color.set(cols[i]);
  };
  setLights(5, 0, false);

  if (theme === 'park') {
    // ── 공원 연습장 (town-map.jpg 1:1) ──
    scene.background = new THREE.Color('#77b342');
    hemi.color.set('#ffffff'); hemi.groundColor.set('#6d9c48'); hemi.intensity = 1.6;
    sun.color.set('#fff5dc'); sun.intensity = 2.15;

    const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshLambertMaterial({ map: checkerTex('#8bc44f', '#7eb844', '#6ea638', '#a3d668', 36) }));
    grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; G.add(grass);

    // 크림 돌길 십자 외곽 산책로
    const pathMat = new THREE.MeshLambertMaterial({ map: brickTex('#f0e0b8', '#e3cfa2', '#c8b284', 18, 3) });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(pW + 18, 3.4), pathMat);
    p1.rotation.x = -Math.PI / 2; p1.position.set(cx, 0.015, zT - 2.6); p1.receiveShadow = true; G.add(p1);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, pD + 18), pathMat);
    p2.rotation.x = -Math.PI / 2; p2.position.set(xL - 2.6, 0.015, cz); p2.receiveShadow = true; G.add(p2);

    // 생울타리 + 화단 + 벤치 (출발선 주변 인물 자리 비움)
    hedge(cx - pW * 0.25, zT - 0.6, pW * 0.36, 0.9);
    hedge(cx + pW * 0.24, zT - 0.6, pW * 0.34, 0.9);
    hedge(xL - 0.6, cz, 0.9, pD * 0.56);
    if (clear(cx, zT - 0.5, 2.0)) flowerBed(cx, zT - 0.5, 2.4);
    const farStart = (x, z) => !start || Math.hypot(x - start[0], z - start[1]) > 5.0;
    for (const bx of [cx - 4.5, cx + 1.5, cx + 7.5]) if (clear(bx, zT + 0.5, 2.2) && farStart(bx, zT + 0.5)) bench(bx, zT + 0.5, 0);
    for (const bz of [cz - 4, cz + 3]) if (clear(xL + 0.7, bz, 2.2) && farStart(xL + 0.7, bz)) bench(xL + 0.7, bz, Math.PI / 2);

    // 작은 연못 + 노란 오리 2마리
    const pondSpots = [[xR + 2.6, cz + 1.5], [cx, cz], [xL - 5.6, zB - 1]];
    for (const [px, pz] of pondSpots) {
      if (clear(px, pz, 3.2)) {
        const pond = new THREE.Mesh(new THREE.CircleGeometry(2.3, 18), new THREE.MeshBasicMaterial({ color: '#5fb6e8' }));
        pond.rotation.x = -Math.PI / 2; pond.position.set(px, 0.025, pz); G.add(pond);
        const rim = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.55, 18), new THREE.MeshBasicMaterial({ color: '#6b9454' }));
        rim.rotation.x = -Math.PI / 2; rim.position.set(px, 0.022, pz); G.add(rim);
        for (const [ox, oz] of [[-0.6, -0.3], [0.7, 0.4]]) {
          add(new THREE.BoxGeometry(0.45, 0.26, 0.34), M('#ffd23f'), px + ox, 0.14, pz + oz);
          add(new THREE.BoxGeometry(0.24, 0.24, 0.24), M('#ffd23f'), px + ox + 0.16, 0.32, pz + oz);
          add(new THREE.BoxGeometry(0.14, 0.08, 0.12), M('#e86c1f'), px + ox + 0.32, 0.3, pz + oz, false);
        }
        break;
      }
    }

    // 공원 안내 보드 + 나무·덤불 + 트랙 옆 2D 전신 인물
    if (clear(xL + 2.4, zT + 1.2, 2.2)) sponsorBoard(xL + 2.4, zT + 1.2, 0, 'PARK TRACK', '#4f8c3d', '#fff4c4', '#f2b738');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tx = cx + Math.cos(a) * (pW / 2 + 5.5 + (i % 3) * 1.4);
      const tz = cz + Math.sin(a) * (pD / 2 + 5.5 + ((i + 1) % 3) * 1.4);
      if (tx + tz < cx + cz + (pW + pD) * 0.28) tree(tx, tz, 0.95 + rng() * 0.35);
      else bush(tx, tz, 0.9 + rng() * 0.3);
    }
    const parkFolks = [
      [3, cx - 3.0, zT + 1.4, false],
      [3, cx + 3.2, zT + 1.4, true],
      [7, xR + 1.4, zT + 2.6, true],
    ];
    for (const [id, px, pz, fl] of parkFolks) if (clear(px, pz, 2.0)) staffSprite(id, px, pz, fl);
  } else if (theme === 'outdoor') {
    // ── 초급 야외 경기장 앞마당 (arena-bg-1.png 1:1, 12-05 새 그림 색: 올리브 잔디·베이지 돌바닥·빨간 지붕 경기장·노란 천막) ──
    scene.background = new THREE.Color('#8fae4c');
    hemi.color.set('#ffffff'); hemi.groundColor.set('#8f7b5e'); hemi.intensity = 1.62;
    sun.color.set('#fff1cf'); sun.intensity = 2.25;

    const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshLambertMaterial({ map: checkerTex('#9cc152', '#8db347', '#789d3c', '#b2d46c', 34) }));
    grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; G.add(grass);

    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(pW + 5, pD + 5), new THREE.MeshLambertMaterial({ map: brickTex('#dbab7a', '#cc9c6d', '#9c7650', Math.round((pW + 5) * 0.8), Math.round((pD + 5) * 0.8)) }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(cx, 0.014, cz); plaza.receiveShadow = true; G.add(plaza);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(pW + 0.6, pD + 0.6), new THREE.MeshLambertMaterial({ map: checkerTex('#edd28c', '#e2c379', '#bfa05c', '#f7e4ad', Math.round(pW * 0.45)) }));
    court.rotation.x = -Math.PI / 2; court.position.set(cx, 0.022, cz); court.receiveShadow = true; G.add(court);
    floorRect(cx, cz, pW - 0.6, pD - 0.6, 0.22, '#faf2dc', 0.026);

    // 뒤쪽 경기장 입구(회색 외벽 + 빨간 지붕 + 돌 아치)
    const archZ = zT - 3.6;
    const wall = new THREE.Group(); wall.position.set(cx, 0, archZ);
    add(new THREE.BoxGeometry(pW * 0.86, 2.4, 2.2), M('#6f6b60'), 0, 1.2, -1.1, true, wall);
    add(new THREE.BoxGeometry(pW * 0.88, 0.65, 2.5), M('#c03229'), 0, 2.65, -1.1, true, wall);
    add(new THREE.BoxGeometry(pW * 0.78, 0.8, 2.8), M('#a72532'), 0, 3.25, -2.0, true, wall);
    add(new THREE.BoxGeometry(4.4, 2.7, 0.9), M('#d8d2c4'), 0, 1.35, 0.15, true, wall);
    add(new THREE.BoxGeometry(3.2, 1.8, 0.96), M('#2b211d'), 0, 0.9, 0.18, false, wall);
    const awn = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 1.5), new THREE.MeshLambertMaterial({ map: awningTex() }));
    awn.position.set(0, 2.15, 0.9); awn.rotation.x = 0.32; awn.castShadow = true; wall.add(awn);
    G.add(wall);

    checkerFlag(cx - 3.4, archZ + 0.8, 3.6);
    checkerFlag(cx + 3.4, archZ + 0.8, 3.6);
    checkerFlag(xL - 2.2, zT - 2.2, 3.2);
    checkerFlag(xR + 2.2, zT - 2.2, 3.2);

    // 노란 캐노피 천막 + 피트 공구카트 + 정비사 점원
    const tx0 = xL - 1.6;
    if (clear(tx0, cz - 3.4, 2.2)) tent(tx0, cz - 3.4, '#f0b835');
    if (clear(tx0, cz - 0.6, 2.2)) tent(tx0, cz - 0.6, '#f0b835');
    if (clear(tx0, cz + 2.2, 2.2)) tent(tx0, cz + 2.2, '#f0b835');
    if (clear(tx0 + 1.55, cz - 0.6, 1.8)) toolCart(tx0 + 1.55, cz - 0.6, Math.PI / 2);
    if (clear(tx0 + 1.5, cz + 0.6, 1.8)) staffSprite(2, tx0 + 1.5, cz + 0.6, false);

    // 스폰서 보드 + 코너 화살표 + 타이어 스택
    if (clear(cx - 4.2, zT - 1.2, 2.0)) sponsorBoard(cx - 4.2, zT - 1.2, 0, 'STREET CUP', '#d63e32', '#fff7d6', '#f8f1dc');
    if (clear(cx + 4.2, zT - 1.2, 2.0)) sponsorBoard(cx + 4.2, zT - 1.2, 0, 'DRAGONIA', '#264d8c', '#fff7d6', '#f2b738');
    if (clear(xR + 1.3, zT - 0.6, 1.8)) chevronBoard(xR + 1.3, zT - 0.6, -Math.PI / 4, '#243044', '#ffd23f', '#f8f1dc');
    for (const [tx, tz] of [[xL + 0.9, zT - 0.9], [xR - 0.9, zT - 0.9], [xR - 1.2, zB - 1.0]]) {
      if (clear(tx, tz, 1.8)) tireStack(tx, tz, 2, '#d63e32');
    }

    woodFence(xL - 3.2, zT - 2.6, xL - 3.2, zB + 2.6);
    woodFence(xR + 3.2, zT - 2.6, xR + 3.2, zB + 2.6);
    woodFence(xL - 3.2, zB + 2.8, xR + 3.2, zB + 2.8);

    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const tx = cx + side * (pW / 2 + 5.2 + (i % 3) * 1.1);
      const tz = zT - 2 + (i / 14) * (pD + 6);
      if (tx + tz < cx + cz + (pW + pD) * 0.3) tree(tx, tz, 0.95 + rng() * 0.3);
      else bush(tx, tz, 0.95);
    }
    const outFolks = [
      [3, cx - 1.5, zT - 1.0, false],
      [3, cx + 1.8, zT - 1.0, true],
      [6, xL + 1.2, cz + 3.8, false],
      [7, xR + 1.2, cz - 1.0, true],
      [3, cx - 2.2, zB + 1.2, false],
    ];
    for (const [id, px, pz, fl] of outFolks) if (clear(px, pz, 2.2) && (!start || Math.hypot(px - start[0], pz - start[1]) > 4.5)) staffSprite(id, px, pz, fl);
  } else if (theme === 'indoor') {
    // ── 중급 실내 체육관 경기장 (arena-bg-2.png 1:1) ──
    scene.background = new THREE.Color('#6f6860');
    hemi.color.set('#fff8eb'); hemi.groundColor.set('#8f7a62'); hemi.intensity = 1.65;
    sun.color.set('#ffe7c2'); sun.intensity = 2.05;

    const hall = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshLambertMaterial({ map: checkerTex('#9fa4ab', '#9298a0', '#777c85', null, 28) }));
    hall.rotation.x = -Math.PI / 2; hall.receiveShadow = true; G.add(hall);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(pW + 2.4, pD + 2.4), new THREE.MeshLambertMaterial({ map: checkerTex('#e8c996', '#deb982', '#c49d64', null, 14) }));
    court.rotation.x = -Math.PI / 2; court.position.set(cx, 0.016, cz); court.receiveShadow = true; G.add(court);
    // 체육관 마루 코트 라인
    floorRect(cx, cz, pW + 0.8, pD + 0.8, 0.2, '#f8f1dc', 0.023);
    floorLine(cx, cz, 0.18, pD + 0.8, '#f8f1dc', 0.023);

    const winMat = new THREE.MeshBasicMaterial({ map: windowTex() });
    const makeStand = (len, isZWall) => {
      const st = new THREE.Group();
      add(new THREE.BoxGeometry(len, 5.2, 0.6), M('#d9c4a3'), 0, 2.6, -2.6, false, st);
      add(new THREE.BoxGeometry(len, 1.5, 2.5), M('#5f7982'), 0, 0.75, -1.2, true, st);
      for (let r = 0; r < 3; r++) {
        const sy = 1.65 + r * 0.55, sz = -0.55 - r * 0.65;
        add(new THREE.BoxGeometry(len - 0.6, 0.45, 0.65), M(r % 2 ? '#c4b8a6' : '#b2a695'), 0, sy, sz, true, st);
        const cnt = Math.floor(len / 1.35);
        for (let k = 0; k < cnt; k++) {
          if (rng() > 0.22) standPerson(-len / 2 + 1.0 + k * 1.32 + (rng() - 0.5) * 0.2, sz, sy + 0.22, 0, st);
        }
      }
      add(new THREE.BoxGeometry(len, 0.12, 0.12), M('#d0d6de'), 0, 2.1, -0.05, false, st);
      const wn = Math.max(2, Math.floor(len / 6));
      for (let i = 0; i < wn; i++) add(new THREE.BoxGeometry(3.6, 1.8, 0.1), winMat, -len / 2 + (i + 0.5) * (len / wn), 4.0, -2.28, false, st);
      if (isZWall) st.position.set(cx, 0, zT - 3.6);
      else { st.position.set(xL - 3.6, 0, cz); st.rotation.y = Math.PI / 2; }
      G.add(st);
    };
    makeStand(pW + 6, true);
    makeStand(pD + 6, false);

    pennantLine(xL - 2.6, 2.4, zT - 3.3, xR + 2.6, 2.4, zT - 3.3, 18);
    pennantLine(xL - 3.3, 2.4, zT - 2.6, xL - 3.3, 2.4, zB + 2.6, 16);

    for (let i = 0; i < 4; i++) {
      const bx = xL + 2 + i * (pW / 4);
      if (clear(bx, zT - 1.3, 2.0)) barrier(bx, zT - 1.3, 0);
      if (clear(bx, zB + 1.6, 2.0)) metalFence(bx, zB + 1.6, 0, 2.2);
    }
    for (let i = 0; i < 3; i++) {
      const bz = zT + 2.5 + i * (pD / 3.2);
      if (clear(xR + 1.6, bz, 2.0)) metalFence(xR + 1.6, bz, Math.PI / 2, 2.2);
    }
    // 실내 피트 소품 + 스폰서·코너 보드 + 타이어 스택
    if (clear(cx, zT - 1.7, 2.0)) sponsorBoard(cx, zT - 1.7, 0, 'INDOOR GP', '#264d8c', '#fff4c4', '#f2b738');
    if (clear(xL - 1.4, cz - 2.0, 2.0)) sponsorBoard(xL - 1.4, cz - 2.0, Math.PI / 2, 'PIT ZONE', '#c94332', '#fff7e0', '#f8f1dc');
    if (clear(xR + 1.5, zT - 0.8, 1.8)) chevronBoard(xR + 1.5, zT - 0.8, -Math.PI / 4, '#243554', '#ffd23f', '#f8f1dc');
    if (clear(xL - 1.5, zT - 1.4, 1.8)) tireStack(xL - 1.5, zT - 1.4, 3, '#f0e6d2');
    if (clear(xR + 2.4, zT - 1.5, 1.9)) toolCart(xR + 2.4, zT - 1.5, -Math.PI / 4);
    if (clear(xR + 2.2, zT - 0.2, 1.9)) staffSprite(2, xR + 2.2, zT - 0.2, true);
    for (const [bx, bz, bl] of [[xR + 3.4, zT - 0.8, true], [xL - 1.8, zB + 2.4, false], [xR + 2.6, zB + 2.2, true]]) {
      if (clear(bx, bz, 2.0)) crate(bx, bz, bl);
    }
    const inFolks = [
      [4, cx - 3.6, zB + 2.3, false],
      [4, cx + 2.8, zB + 2.3, true],
      [7, xR + 2.1, cz + 1.6, true],
      [4, xL - 1.8, cz + 3.4, false],
    ];
    for (const [id, px, pz, fl] of inFolks) if (clear(px, pz, 2.3)) staffSprite(id, px, pz, fl);
  } else {
    // ── 고급 야간 프로 돔 (arena-bg-3.png 1:1) ──
    scene.background = new THREE.Color('#131926');
    hemi.color.set('#b8d4ff'); hemi.groundColor.set('#222a3d'); hemi.intensity = 1.45;
    sun.color.set('#fff3d4'); sun.intensity = 2.2;

    const slate = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshLambertMaterial({ map: checkerTex('#1f283b', '#27334a', '#151c2a', '#394a69', 32) }));
    slate.rotation.x = -Math.PI / 2; slate.receiveShadow = true; G.add(slate);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(pW + 2.6, pD + 2.6), new THREE.MeshLambertMaterial({ map: checkerTex('#b8a484', '#ad9978', '#8f7c5e', null, 14) }));
    court.rotation.x = -Math.PI / 2; court.position.set(cx, 0.016, cz); court.receiveShadow = true; G.add(court);
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(pW + 3.4, pD + 3.4), new THREE.MeshBasicMaterial({ color: '#3b5882' }));
    rim.rotation.x = -Math.PI / 2; rim.position.set(cx, 0.011, cz); G.add(rim);
    // 프로 돔 바닥 네온 테두리 라인
    floorRect(cx, cz, pW + 1.4, pD + 1.4, 0.18, '#54b8ff', 0.023);
    floorRect(cx, cz, pW + 0.6, pD + 0.6, 0.1, '#f2b738', 0.024);

    const ledMat = new THREE.MeshBasicMaterial({ map: boardTex(true) });
    const lbMat = new THREE.MeshBasicMaterial({ map: lightBankTex() });
    const makeDomeWall = (len, isZWall) => {
      const st = new THREE.Group();
      add(new THREE.BoxGeometry(len, 5.8, 0.6), M('#1b2438'), 0, 2.9, -2.7, false, st);
      add(new THREE.BoxGeometry(len, 1.5, 2.5), M('#2a364f'), 0, 0.75, -1.2, true, st);
      for (let r = 0; r < 3; r++) {
        const sy = 1.65 + r * 0.55, sz = -0.55 - r * 0.65;
        add(new THREE.BoxGeometry(len - 0.6, 0.45, 0.65), M(r % 2 ? '#3b4863' : '#2e3a52'), 0, sy, sz, true, st);
        const cnt = Math.floor(len / 1.3);
        for (let k = 0; k < cnt; k++) {
          if (rng() > 0.18) standPerson(-len / 2 + 0.9 + k * 1.28, sz, sy + 0.22, 0, st);
        }
      }
      add(new THREE.BoxGeometry(5.6, 2.6, 0.2), ledMat, 0, 4.4, -2.32, false, st);
      for (const lx of [-len * 0.34, 0, len * 0.34]) {
        add(new THREE.BoxGeometry(2.4, 1.15, 0.22), lbMat, lx, 5.75, -2.1, false, st);
        const coneBeam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.4, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4c2', transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
        coneBeam.position.set(lx, 3.0, -0.5); coneBeam.rotation.x = 0.25; st.add(coneBeam);
      }
      if (isZWall) st.position.set(cx, 0, zT - 3.8);
      else { st.position.set(xL - 3.8, 0, cz); st.rotation.y = Math.PI / 2; }
      G.add(st);
    };
    makeDomeWall(pW + 6.4, true);
    makeDomeWall(pD + 6.4, false);

    // 뒤쪽 코너 프로 트러스 조명 타워 + 우승 시상대(1-2-3 + 황금 트로피)
    lightTower(xL - 1.4, zT - 2.4, Math.PI / 4);
    lightTower(xR + 1.4, zT - 2.4, -Math.PI / 4);
    const hasPodium = clear(cx, zT - 1.7, 2.0);
    if (hasPodium) podium(cx, zT - 1.7, 0);

    pennantLine(xL - 2.6, 2.4, zT - 3.4, xR + 2.6, 2.4, zT - 3.4, 18);
    for (let i = 0; i < 4; i++) {
      const bx = xL + 2 + i * (pW / 4);
      if (clear(bx, zT - 1.3, 2.0) && (!hasPodium || Math.abs(bx - cx) > 2.4)) barrier(bx, zT - 1.3, 0);
      if (clear(bx, zB + 1.6, 2.0)) metalFence(bx, zB + 1.6, 0, 2.2);
    }
    for (let i = 0; i < 3; i++) {
      const bz = zT + 2.5 + i * (pD / 3.2);
      if (clear(xR + 1.6, bz, 2.0)) metalFence(xR + 1.6, bz, Math.PI / 2, 2.2);
    }
    // 프로 돔 보드 · 발광 코너 화살표 · 툴카트 · 타이어 스택
    if (clear(xL - 1.5, cz - 1.8, 2.0)) sponsorBoard(xL - 1.5, cz - 1.8, Math.PI / 2, 'PRO DOME', '#152442', '#78dcff', '#f2b738');
    if (clear(xR + 1.5, zT - 0.8, 1.8)) chevronBoard(xR + 1.5, zT - 0.8, -Math.PI / 4, '#152038', '#54d8ff', '#f2b738');
    if (clear(xR + 2.5, zT - 1.5, 1.9)) toolCart(xR + 2.5, zT - 1.5, -Math.PI / 4);
    if (clear(xR + 2.3, zT - 0.2, 1.9)) staffSprite(2, xR + 2.3, zT - 0.2, true);
    for (const [tx, tz] of [[xL - 1.4, zT - 1.1], [xR + 1.5, zB + 0.9]]) if (clear(tx, tz, 1.7)) tireStack(tx, tz, 3, '#4cb8ff');
    for (const [bx, bz, bl] of [[xR + 3.5, zT - 0.6, false], [xR + 2.6, zB + 2.2, true]]) {
      if (clear(bx, bz, 2.0)) crate(bx, bz, bl);
    }
    const domeFolks = [
      [5, cx - 3.6, zB + 2.3, false],
      [5, cx + 2.8, zB + 2.3, true],
      [7, xR + 2.1, cz + 1.6, true],
      [5, xL - 1.5, cz + 2.1, false],
    ];
    for (const [id, px, pz, fl] of domeFolks) if (clear(px, pz, 1.9)) staffSprite(id, px, pz, fl);
  }

  // ── 출발선 옆 심판대 · 전신 스태프 · 피트 소품 (클로즈업 시작·주행 화면 핵심 포인트) ──
  const marshalDesk = (x, z, rotY = 0, pro = false) => {
    const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = rotY;
    add(new THREE.BoxGeometry(1.02, 0.72, 0.58), M(pro ? '#2e3c56' : '#a87444'), 0, 0.36, 0, true, d);
    add(new THREE.BoxGeometry(1.06, 0.08, 0.62), M(pro ? '#4cb8ff' : '#c99458'), 0, 0.74, 0, false, d);
    add(new THREE.BoxGeometry(0.42, 0.06, 0.3), M('#3b4250'), -0.18, 0.79, 0.04, false, d);
    add(new THREE.BoxGeometry(0.42, 0.28, 0.05), M(pro ? '#66ff9e' : '#56b4e8'), -0.18, 0.93, -0.1, false, d);
    if (pro) add(new THREE.BoxGeometry(0.32, 0.24, 0.05), M('#54b8ff'), 0.26, 0.91, -0.08, false, d); // 프로 듀얼 모니터
    G.add(d);
  };
  if (start) {
    const [sx, sz] = start;
    // 출발선 뒤쪽(-x 우선, 카메라에서 트랙 안 가림)에 심판·주인공·심판대·진행스태프·라바콘 배치
    for (const side of [-1, 1]) {
      const mx = sx + side * 2.15, mz = sz + 0.85;
      if (clear(mx, mz, 1.65)) {
        const faceIn = side > 0;
        // 출발 게이트 바로 옆: 출발 심판(체커기) + 그 왼쪽 아래(#say 바 안 가리는 자리)에 주인공 레이서
        staffSprite(1, mx, mz, faceIn);
        const hox = (theme === 'indoor' || theme === 'dome') ? 1.55 : 1.35;
        const hoz = (theme === 'indoor' || theme === 'dome') ? 1.35 : 1.5;
        if (clear(mx + side * hox, sz + hoz, 1.65)) staffSprite(0, mx + side * hox, sz + hoz, faceIn);
        // 출발선 양옆 안전 라바콘
        if (clear(sx + side * 1.55, sz - 0.2, 1.35)) cone(sx + side * 1.55, sz - 0.2);
        if (clear(sx + side * 1.55, sz + 2.0, 1.35)) cone(sx + side * 1.55, sz + 2.0);
        if (theme === 'indoor' || theme === 'dome') {
          if (clear(mx + side * 0.4, mz + 1.5, 1.7)) {
            marshalDesk(mx + side * 0.4, mz + 1.5, side < 0 ? Math.PI / 2 : -Math.PI / 2, theme === 'dome');
            staffSprite(6, mx + side * 1.15, mz + 1.65, faceIn);
          }
          if (clear(mx + side * 0.2, mz + 3.1, 1.7)) metalFence(mx + side * 0.2, mz + 3.1, Math.PI / 2, 1.8);
          if (clear(mx + side * 1.9, mz + 2.75, 1.7)) crate(mx + side * 1.9, mz + 2.75, theme === 'dome');
        } else if (theme === 'outdoor') {
          if (clear(mx + side * 0.25, mz + 2.15, 1.7)) staffSprite(3, mx + side * 0.25, mz + 2.15, faceIn);
          if (clear(mx + side * 1.85, mz + 2.55, 1.7)) crate(mx + side * 1.85, mz + 2.55, true);
        } else {
          if (clear(mx + side * 0.25, mz + 2.15, 1.7)) staffSprite(2, mx + side * 0.25, mz + 2.15, faceIn);
          if (clear(mx + side * 1.85, mz + 2.55, 1.7)) crate(mx + side * 1.85, mz + 2.55, true);
        }
        break;
      }
    }
    // 출발선 반대쪽 코너 취재 구역에 카메라맨 (#zoom 미니맵 모서리와 안 겹치게 위쪽으로 배치)
    if (clear(sx + 2.55, sz + 0.05, 1.75)) staffSprite(7, sx + 2.55, sz + 0.05, true);
  }

  // 트랙 안쪽 넓은 빈 공간(인필드) 디테일
  const infieldSpots = [[cx, cz], [cx - 3.5, cz - 2.5], [cx + 3.5, cz + 2.5], [cx - 3.5, cz + 2.5], [cx + 3.5, cz - 2.5]];
  if (theme === 'indoor' || theme === 'dome') {
    const ringCol = theme === 'dome' ? '#4d9ee8' : '#cf7832';
    const r1 = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.2, 24), new THREE.MeshBasicMaterial({ color: ringCol }));
    r1.rotation.x = -Math.PI / 2; r1.position.set(cx, 0.024, cz); G.add(r1);
    const r2 = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.4, 24), new THREE.MeshBasicMaterial({ color: theme === 'dome' ? '#f2b738' : '#b85c22' }));
    r2.rotation.x = -Math.PI / 2; r2.position.set(cx, 0.024, cz); G.add(r2);
    const r3 = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.5, 6), new THREE.MeshBasicMaterial({ color: theme === 'dome' ? '#78dcff' : '#f2b738' }));
    r3.rotation.x = -Math.PI / 2; r3.position.set(cx, 0.025, cz); G.add(r3);
    const racerId = theme === 'dome' ? 5 : 4;
    let placed = 0;
    for (const [ix, iz] of infieldSpots.slice(1)) {
      if (clear(ix, iz, 2.5)) {
        if (placed === 0) toolCart(ix, iz, 0.4);
        else crate(ix, iz, theme === 'dome');
        if (clear(ix + 1.05, iz + 0.35, 2.2)) staffSprite(placed === 0 ? 2 : placed === 1 ? racerId : 7, ix + 1.05, iz + 0.35, placed % 2 === 1);
        placed++;
      }
    }
  } else if (theme === 'outdoor') {
    let placed = 0;
    for (const [ix, iz] of infieldSpots) {
      if (clear(ix, iz, 2.8)) {
        if (ix === cx && iz === cz) {
          const r1 = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.55, 20), new THREE.MeshBasicMaterial({ color: '#c48645' }));
          r1.rotation.x = -Math.PI / 2; r1.position.set(cx, 0.026, cz); G.add(r1);
          crate(cx - 0.7, cz, true);
          staffSprite(6, cx + 0.65, cz + 0.15, true);
        } else if (clear(ix, iz, 2.6) && placed < 2) {
          staffSprite(placed === 0 ? 3 : 7, ix, iz, placed === 1);
          placed++;
        }
      }
    }
  } else {
    for (const [ix, iz] of infieldSpots) {
      if (clear(ix, iz, 2.6)) {
        bush(ix, iz, 0.72);
        add(new THREE.BoxGeometry(0.18, 0.14, 0.18), M(rng() > 0.5 ? '#ffe052' : '#ff7b8a'), ix + 0.25, 0.46, iz + 0.1, false);
      }
    }
  }

  G.userData.setLights = setLights;
  scene.add(G);
  return G;
}
