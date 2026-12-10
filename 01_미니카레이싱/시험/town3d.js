// 살아 움직이는 3D 미니어처 동네 허브 디오라마 (부품 가게 · 공원 8자 트랙 주행 · 경기장 · 뽈뽈 걷는 3D 캐릭터)
import * as THREE from 'three';
import { makeMiniCar, makeStudioEnv, disposeObj } from './car3d.js?v=1';

function canvasTex(w, h, draw, repX = 1, repY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── 귀여운 3D 치비 장난감 캐릭터 (머리·모자·몸통·팔다리 애니메이션) ──
function makeChibiPerson(cfg) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skin || '#f9d5b5', roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirt || '#3b82f6', roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pants || '#334155', roughness: 0.7 });
  const hatMat = new THREE.MeshStandardMaterial({ color: cfg.hat || '#ef4444', roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 });

  // 다리 2개 (피벗 상단)
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.22, 6, 8);
  const legL = new THREE.Group(); legL.position.set(-0.13, 0.34, 0);
  const lMesh = new THREE.Mesh(legGeo, pantsMat); lMesh.position.y = -0.15; lMesh.castShadow = true; legL.add(lMesh);
  const legR = new THREE.Group(); legR.position.set(0.13, 0.34, 0);
  const rMesh = new THREE.Mesh(legGeo, pantsMat); rMesh.position.y = -0.15; rMesh.castShadow = true; legR.add(rMesh);
  g.add(legL, legR);

  // 상체 그룹 (걸을 때 뽈뽈 통통 튐)
  const body = new THREE.Group();
  body.position.y = 0.34;
  g.add(body);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.52, 12), shirtMat);
  torso.position.y = 0.26; torso.castShadow = true; body.add(torso);

  // 팔 2개
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.22, 6, 8);
  const armL = new THREE.Group(); armL.position.set(-0.29, 0.44, 0);
  const aLm = new THREE.Mesh(armGeo, shirtMat); aLm.position.y = -0.14; aLm.castShadow = true; armL.add(aLm);
  const armR = new THREE.Group(); armR.position.set(0.29, 0.44, 0);
  const aRm = new THREE.Mesh(armGeo, shirtMat); aRm.position.y = -0.14; aRm.castShadow = true; armR.add(aRm);
  body.add(armL, armR);

  // 둥근 머리 + 눈 2개 + 모자/헤어
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 14), skinMat);
  head.position.y = 0.78; head.castShadow = true; body.add(head);

  for (const ex of [-0.095, 0.095]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), darkMat);
    eye.position.set(ex, 0.80, 0.255);
    body.add(eye);
  }

  if (cfg.cap) {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.305, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
    crown.position.y = 0.80; crown.castShadow = true; body.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 12, 1, false, -0.7, 1.4), hatMat);
    brim.position.set(0, 0.85, 0.16); body.add(brim);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.305, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hatMat);
    hair.position.set(0, 0.81, -0.02); hair.castShadow = true; body.add(hair);
  }

  g.userData = { legL, legR, armL, armR, body };
  return g;
}

function animatePerson(p, t, mode = 'walk', phase = 0) {
  const { legL, legR, armL, armR, body } = p.userData;
  const s = Math.sin(t * 7.5 + phase);
  if (mode === 'walk') {
    legL.rotation.x = s * 0.65;
    legR.rotation.x = -s * 0.65;
    armL.rotation.x = -s * 0.55;
    armR.rotation.x = s * 0.55;
    body.position.y = 0.34 + Math.abs(s) * 0.07;
    body.rotation.z = s * 0.06;
  } else if (mode === 'cheer') {
    const c = Math.abs(Math.sin(t * 5.2 + phase));
    legL.rotation.x = 0; legR.rotation.x = 0;
    armL.rotation.x = -2.3 - c * 0.45;
    armR.rotation.x = -2.3 - c * 0.45;
    armL.rotation.z = 0.25; armR.rotation.z = -0.25;
    body.position.y = 0.34 + c * 0.12;
    body.rotation.z = Math.sin(t * 3 + phase) * 0.05;
  } else {
    legL.rotation.x = 0; legR.rotation.x = 0;
    armL.rotation.x = 0; armR.rotation.x = 0;
    body.position.y = 0.34 + Math.sin(t * 2.5 + phase) * 0.02;
    body.rotation.z = 0;
  }
}

// ── 귀여운 마을 강아지/고양이 ──
function makePet(col = '#f59e0b', earCol = '#b45309') {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 });
  const em = new THREE.MeshStandardMaterial({ color: earCol, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.26, 6, 10).rotateX(Math.PI / 2), m);
  body.position.y = 0.22; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), m);
  head.position.set(0, 0.33, 0.22); head.castShadow = true; g.add(head);
  for (const sx of [-0.09, 0.09]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 6), em);
    ear.position.set(sx, 0.48, 0.21); g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), dark);
    eye.position.set(sx * 0.65, 0.35, 0.36); g.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 6), em);
  tail.position.set(0, 0.31, -0.24); tail.rotation.x = -0.65; g.add(tail);
  g.userData.tail = tail;
  return g;
}

// ── 랜드마크 ① 부품 가게 · 차고 ──
function buildShopBuilding() {
  const grp = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#fdfaf0', roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#3b6ea5', roughness: 0.42, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#27394f', roughness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#a5d8ff', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.72, clearcoat: 0.9 });

  // 바닥 석재 데크
  const pad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 5.2), new THREE.MeshStandardMaterial({ color: '#d6cfc0', roughness: 0.85 }));
  pad.position.y = 0.09; pad.receiveShadow = true; grp.add(pad);

  // 본관 벽체
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.1, 4.0), wallMat);
  body.position.set(0, 1.72, -0.2); body.castShadow = true; body.receiveShadow = true; grp.add(body);

  // 슬레이트 블루 평지붕 + 옥상 장식턱
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.45, 4.4), roofMat);
  roof.position.set(0, 3.45, -0.2); roof.castShadow = true; grp.add(roof);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.35), roofMat);
  parapet.position.set(0, 4.05, 1.65); parapet.castShadow = true; grp.add(parapet);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.68),
    new THREE.MeshStandardMaterial({
      map: canvasTex(256, 64, (x, w, h) => {
        x.fillStyle = '#fdfaf2'; x.fillRect(0, 0, w, h);
        x.strokeStyle = '#27394f'; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, h - 8);
        x.fillStyle = '#2563eb'; x.font = '900 28px system-ui, sans-serif';
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText('PARTS SHOP', w / 2, h / 2 + 1);
      }),
      roughness: 0.4
    })
  );
  signFace.position.set(0, 4.05, 1.84);
  grp.add(signFace);

  // 파랑·흰색 줄무늬 어닝(차양)
  const awningTex = canvasTex(128, 32, (x, w, h) => {
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? '#f8fafc' : '#2563eb';
      x.fillRect(i * 16, 0, 16, h);
    }
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 1.25), new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.6 }));
  awning.position.set(0, 2.58, 2.28); awning.rotation.x = 0.28; awning.castShadow = true; grp.add(awning);

  // 쇼윈도 + 내부 회전 미니카 전시!
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.65, 0.16), trimMat);
  frame.position.set(0.85, 1.25, 1.82); grp.add(frame);
  const winBack = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.45, 0.1), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 }));
  winBack.position.set(0.85, 1.25, 1.76); grp.add(winBack);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.44), glassMat);
  glass.position.set(0.85, 1.25, 1.92); grp.add(glass);

  // 쇼윈도 앞 진열대 + 실제 회전 미니카 모형!
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.32, 20), new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 }));
  ped.position.set(0.85, 0.34, 2.55); ped.castShadow = true; grp.add(ped);
  const showCar = makeMiniCar({ bodyCol: '#ffcc1f', stripeCol: '#1e2733', shell: 0, wing: 40 }, false);
  showCar.scale.setScalar(0.82);
  showCar.position.set(0.85, 0.50, 2.55);
  grp.add(showCar);

  // 출입문
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.0, 0.16), new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45 }));
  door.position.set(-1.75, 1.18, 1.82); grp.add(door);
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.05), glassMat);
  doorGlass.position.set(-1.75, 1.48, 1.91); grp.add(doorGlass);

  // 빨간 공구함 + 타이어 더미
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.72), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38, metalness: 0.25 }));
  chest.position.set(-2.95, 0.65, 1.55); chest.castShadow = true; grp.add(chest);
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
  for (let i = 0; i < 3; i++) {
    const tr = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 16).rotateX(Math.PI / 2), tireMat);
    tr.position.set(3.0, 0.28 + i * 0.22, 1.45); tr.castShadow = true; grp.add(tr);
  }

  grp.userData.showCar = showCar;
  return grp;
}

// ── 랜드마크 ② 공원 자유 대결 광장 (실시간 3D 8자 트랙 + 달리는 미니카 2대 + 오리 연못) ──
function buildParkPlaza(TRACKS) {
  const grp = new THREE.Group();
  const parkTrack = TRACKS.compileTrack('park');

  // 공원 잔디 광장 받침
  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.16, 10.6),
    new THREE.MeshStandardMaterial({ color: '#78b853', roughness: 0.88 })
  );
  lawn.position.set(0, 0.08, 0); lawn.receiveShadow = true; grp.add(lawn);

  // 흰색 낮은 공원 울타리 (입구 쪽 트여 있음)
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const addFence = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), fenceMat);
    rail.position.set((x1 + x2) / 2, 0.62, (z1 + z2) / 2); rail.rotation.y = ang; rail.castShadow = true; grp.add(rail);
    const steps = Math.max(2, Math.round(len / 1.8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.8, 0.15), fenceMat);
      post.position.set(x1 + (x2 - x1) * t, 0.4, z1 + (z2 - z1) * t); post.castShadow = true; grp.add(post);
    }
  };
  addFence(-7.1, -5.2, 7.1, -5.2);
  addFence(-7.1, -5.2, -7.1, 5.2);
  addFence(-7.1, 5.2, 1.4, 5.2);
  addFence(7.1, -5.2, 7.1, 1.2);

  // ── 실시간 미니 8자 트랙 압출 (공원 잔디 좌측에 깔끔히 배치 — 연못과 0% 겹침) ──
  const scale = 0.27;
  const bb = parkTrack.bbox;
  const trackGrp = new THREE.Group();
  const PROF = [[-1.08, -0.06], [-1.08, 0.3], [-0.96, 0.3], [-0.96, 0], [-0.05, 0], [-0.05, 0.28], [0.05, 0.28], [0.05, 0], [0.96, 0], [0.96, 0.3], [1.08, 0.3], [1.08, -0.06]];
  const pos = [], col = [];
  const N = 160, n = PROF.length;
  const P = (F, r) => [F.x + F.lx * r[0], F.y + r[1], F.z + F.lz * r[0]];
  const wallCol = new THREE.Color('#f1f5f9'), sideCol = new THREE.Color('#475569'), bedCol = new THREE.Color('#64748b'), sandCol = new THREE.Color('#e2c17c');
  let A = parkTrack.sampleFrame(0, 0);
  for (let i = 1; i <= N; i++) {
    const B = parkTrack.sampleFrame(0, (i / N) * parkTrack.CL);
    const isSand = A.type === '모래';
    for (let k = 0; k < n; k++) {
      const c = (k === 3 || k === 7) ? (isSand ? sandCol : bedCol) : (k === 0 || k === 10 || k === 11) ? sideCol : wallCol;
      const a = P(A, PROF[k]), b = P(A, PROF[(k + 1) % n]), e = P(B, PROF[(k + 1) % n]), dd = P(B, PROF[k]);
      pos.push(...a, ...b, ...e, ...a, ...e, ...dd);
      for (let j = 0; j < 6; j++) col.push(c.r, c.g, c.b);
    }
    A = B;
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  tGeo.computeVertexNormals();
  const tMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }));
  tMesh.castShadow = true; tMesh.receiveShadow = true;
  trackGrp.add(tMesh);

  // 고가 다리 기둥
  const legMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4, metalness: 0.5 });
  for (let d = 2; d < parkTrack.CL; d += 6) {
    const F = parkTrack.sampleFrame(0, d);
    if (F.y > 0.55) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, F.y, 8), legMat);
      leg.position.set(F.x, F.y / 2, F.z);
      trackGrp.add(leg);
    }
  }

  // 트랙 위를 실제로 쌩쌩 달리는 미니카 2대! (멀리서도 또렷하게 1.5배 강조)
  const carA = makeMiniCar({ bodyCol: '#3b82f6', stripeCol: '#ffffff', shell: 0 }, false);
  const carB = makeMiniCar({ bodyCol: '#ef4444', stripeCol: '#fde047', shell: 5, wing: 40 }, false);
  carA.scale.setScalar(1.45);
  carB.scale.setScalar(1.45);
  trackGrp.add(carA, carB);

  trackGrp.scale.setScalar(scale);
  trackGrp.rotation.y = Math.PI / 2;
  // 중심 정렬: 광장 좌측~중앙에 배치(오른쪽 연못과 넉넉히 분리)
  trackGrp.position.set(-2.2 - bb.cz * scale, 0.18, 0.2 + bb.cx * scale);
  grp.add(trackGrp);

  // ── 반짝이는 연못 + 둥실둥실 노란 오리 2마리 (우하단 코너, 트랙과 무간섭) ──
  const pondX = 4.6, pondZ = 2.6;
  const pond = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.85, 0.08, 24),
    new THREE.MeshPhysicalMaterial({ color: '#38bdf8', roughness: 0.12, metalness: 0.08, clearcoat: 1.0 })
  );
  pond.scale.set(1.15, 1, 0.88);
  pond.position.set(pondX, 0.16, pondZ);
  grp.add(pond);
  const rimStoneMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 2) * 0.08, 0), rimStoneMat);
    st.scale.set(1.2, 0.5, 1);
    st.position.set(pondX + Math.cos(a) * 1.98, 0.2, pondZ + Math.sin(a) * 1.52);
    grp.add(st);
  }
  const duckMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.5 });
  const ducks = [0, 1].map(() => {
    const d = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), duckMat); b.scale.set(1, 0.78, 1.3); d.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), duckMat); h.position.set(0, 0.18, 0.17); d.add(h);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 6).rotateX(Math.PI / 2), beakMat); bk.position.set(0, 0.16, 0.31); d.add(bk);
    grp.add(d);
    return d;
  });

  // 피트 천막 2개 + 벤치
  const makeTent = (x, z, col) => {
    const t = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.35 });
    for (const sx of [-0.95, 0.95]) for (const sz of [-0.95, 0.95]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), poleMat);
      pole.position.set(sx, 0.85, sz); t.add(pole);
    }
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.72, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }));
    top.position.y = 2.02; top.castShadow = true; t.add(top);
    t.position.set(x, 0.16, z);
    grp.add(t);
  };
  makeTent(4.7, -3.1, '#38bdf8');
  makeTent(-5.4, 3.3, '#ef4444');

  // 공원 벤치
  const benchMat = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.8 });
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.68), benchMat);
  bench.position.set(-4.8, 0.42, -3.8); bench.castShadow = true; grp.add(bench);

  grp.userData = { parkTrack, carA, carB, ducks, pondCenter: [pondX, pondZ] };
  return grp;
}

// ── 랜드마크 ③ 챔피언십 경기장 (티어/뱃지 진행에 따라 외관 진화!) ──
function buildStadium(badges = 0) {
  const grp = new THREE.Group();
  const isPro = badges >= 6;
  const isMid = badges >= 3 && badges < 6;
  const roofCol = isPro ? '#1e293b' : isMid ? '#2563eb' : '#d63e32';
  const accentCol = isPro ? '#38bdf8' : isMid ? '#facc15' : '#f59e0b';

  // 앞마당 타일 광장
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 5.8, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: '#e6d8be', roughness: 0.82 })
  );
  plaza.position.y = 0.08; plaza.receiveShadow = true; grp.add(plaza);

  // 원형 스타디움 외벽
  const wallMat = new THREE.MeshStandardMaterial({ color: isPro ? '#334155' : '#f8f3e8', roughness: 0.55 });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.3, 2.35, 28), wallMat);
  outer.position.set(0, 1.32, -0.35); outer.castShadow = true; outer.receiveShadow = true; grp.add(outer);

  // 내부 초록/다크 트랙 링(경기장 위쪽 개방감)
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 2.4, 24), new THREE.MeshStandardMaterial({ color: isPro ? '#0f172a' : '#2d7a47', roughness: 0.7 }));
  pit.position.set(0, 1.33, -0.35); grp.add(pit);

  // 도넛형 지붕 (Torus로 입체 돔 지붕!)
  const roof = new THREE.Mesh(
    new THREE.TorusGeometry(3.45, 0.92, 14, 32).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.38, metalness: isPro ? 0.45 : 0.1 })
  );
  roof.scale.set(1, 0.72, 1);
  roof.position.set(0, 2.68, -0.35); roof.castShadow = true; grp.add(roof);

  if (isPro) {
    const neon = new THREE.Mesh(
      new THREE.TorusGeometry(4.25, 0.09, 8, 32).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.2 })
    );
    neon.position.set(0, 2.65, -0.35); grp.add(neon);
  }

  // 체크무늬 정문 아치
  const archTex = canvasTex(128, 32, (x, w, h) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? '#f8fafc' : '#1e293b';
      x.fillRect(i * 16, j * 16, 16, 16);
    }
  });
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.32, 10, 18, Math.PI),
    new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.4 })
  );
  arch.position.set(0, 0.65, 3.65); arch.castShadow = true; grp.add(arch);
  const archHole = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 1.2, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
  archHole.position.set(0, 0.65, 3.35); grp.add(archHole);

  // 펄럭이는 체커 깃발 2개
  const flagTex = canvasTex(64, 48, (x) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      x.fillStyle = (i + j) % 2 ? '#f8fafc' : '#1e293b';
      x.fillRect(i * 16, j * 16, 16, 16);
    }
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.3 });
  const flags = [];
  for (const fx of [-2.4, 2.4]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), poleMat);
    pole.position.set(fx, 1.8, 3.9); pole.castShadow = true; grp.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.76, 6, 1), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.5 }));
    fl.position.set(fx + 0.58, 3.18, 3.9);
    grp.add(fl);
    flags.push(fl);
  }

  // 황금 트로피 받침대
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.22, metalness: 0.85 });
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.55, 16), new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.45 }));
  tBase.position.set(3.4, 0.42, 2.6); tBase.castShadow = true; grp.add(tBase);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.16, 0.55, 14), goldMat);
  cup.position.set(3.4, 0.98, 2.6); cup.castShadow = true; grp.add(cup);

  grp.userData = { flags, cup, badges };
  return grp;
}

// ── 배경 소품: 스타일라이즈 나무·배경 주택·구름 ──
function makeTree(s = 1, col = '#4d9232') {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.34 * s, 1.45 * s, 8), new THREE.MeshStandardMaterial({ color: '#7c5332', roughness: 0.9 }));
  tr.position.y = 0.72 * s; tr.castShadow = true; g.add(tr);
  const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18 * s, 1), new THREE.MeshStandardMaterial({ color: col, roughness: 0.82 }));
  cr.position.y = 2.05 * s; cr.castShadow = true; g.add(cr);
  return g;
}

function makeHouse(roofCol = '#d97706') {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4, 3.2), new THREE.MeshStandardMaterial({ color: '#f7efd8', roughness: 0.75 }));
  b.position.y = 1.2; b.castShadow = true; b.receiveShadow = true; g.add(b);
  const r = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.5, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.6 }));
  r.position.y = 3.1; r.castShadow = true; g.add(r);
  const winMat = new THREE.MeshStandardMaterial({ color: '#60a5fa', roughness: 0.25, metalness: 0.15 });
  for (const wx of [-0.9, 0.9]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.1), winMat);
    w.position.set(wx, 1.45, 1.62); g.add(w);
  }
  return g;
}

function makeCloud() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
  for (const [x, y, z, r] of [[0, 0, 0, 1.2], [1.1, -0.15, 0.2, 0.92], [-1.05, -0.1, -0.1, 0.88], [0.4, 0.35, -0.2, 0.78]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
    s.position.set(x, y, z); g.add(s);
  }
  return g;
}

// ── 동네 3D 디오라마 컨트롤러 생성 ──
export function createTown3D({ canvas, TRACKS, onSelect, onHover }) {
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true });
  ren.setPixelRatio(Math.min(2, devicePixelRatio));
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a8dcfa');
  scene.fog = new THREE.Fog('#c8e8fc', 44, 110);
  scene.environment = makeStudioEnv(ren);

  scene.add(new THREE.HemisphereLight('#ffffff', '#6ea842', 1.22));
  const sun = new THREE.DirectionalLight('#fff6e0', 2.05);
  sun.position.set(16, 28, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -20, near: 4, far: 85 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // 넓은 녹색 대지 + 돌길 도로망
  const grassTex = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#86c25b'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#7bb750';
    for (let i = 0; i < 42; i++) x.fillRect((i * 41) % w, (i * 67) % h, 8, 8);
  }, 26, 26);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const pathTex = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e7cfa4'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(138,104,64,0.22)'; x.lineWidth = 3;
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * 16;
      for (let c = -1; c < 4; c++) x.strokeRect(c * 32 + off, r * 32, 32, 32);
    }
  }, 8, 2);
  const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.85 });
  const addRoad = (x, z, w, d) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), pathMat);
    r.position.set(x, 0.04, z); r.receiveShadow = true; scene.add(r);
  };
  addRoad(0, -1.2, 34, 2.8);    // 동네를 가로지르는 메인 돌길
  addRoad(-5.5, 1.5, 2.8, 12);  // 가게 ↔ 공원 세로 도로
  addRoad(6.8, 1.5, 3.0, 11);   // 경기장 앞마당 진입로
  addRoad(3.4, -5.2, 2.2, 7.6); // 북쪽 주택가로 이어지는 골목길

  // 동네 외곽 아기자기한 꽃밭·나무 울타리 (여백을 살아있는 마을 풍경으로)
  const flCols = ['#f43f5e', '#facc15', '#38bdf8', '#fb923c', '#e879f9'];
  const flGeo = new THREE.SphereGeometry(0.16, 6, 6);
  for (const [fx, fz] of [
    [-14.5, -2.2], [-15.2, 2.8], [-12.5, 9.2], [-2.5, 11.4], [5.8, 11.2],
    [13.8, 8.2], [16.2, 1.2], [15.5, -6.5], [1.2, -5.8], [7.8, -5.5]
  ]) {
    for (let k = 0; k < 4; k++) {
      const fl = new THREE.Mesh(flGeo, new THREE.MeshStandardMaterial({ color: flCols[(Math.abs(Math.round(fx + fz)) + k) % flCols.length], roughness: 0.6 }));
      fl.position.set(fx + (k % 2) * 0.55, 0.14, fz + Math.floor(k / 2) * 0.55);
      scene.add(fl);
    }
  }

  // ── 3대 핵심 랜드마크 배치 ──
  const shop = buildShopBuilding();
  shop.position.set(-6.2, 0, -5.8);
  scene.add(shop);

  const park = buildParkPlaza(TRACKS);
  park.position.set(-5.6, 0, 5.2);
  scene.add(park);

  let stadium = buildStadium(0);
  stadium.position.set(8.6, 0, 0.5);
  scene.add(stadium);

  // 배경 마을 집 + 나무 + 구름
  const h1 = makeHouse('#d97706'); h1.position.set(3.4, 0, -8.8); scene.add(h1);
  const h2 = makeHouse('#dc2626'); h2.position.set(11.4, 0, -8.2); scene.add(h2);
  const h3 = makeHouse('#0284c7'); h3.position.set(-14.2, 0, -6.5); scene.add(h3);

  const trees = [
    [-13.5, 0.8, 1.15, '#4d9232'], [-14.0, 6.4, 1.25, '#5da83f'], [-11.8, -1.2, 0.95, '#45852c'],
    [-0.8, -8.5, 1.05, '#5da83f'], [7.4, -7.8, 1.1, '#4d9232'], [14.8, -3.5, 1.2, '#45852c'],
    [14.5, 5.2, 1.15, '#5da83f'], [3.5, 9.8, 1.1, '#4d9232'], [-11.5, 11.2, 1.0, '#45852c'], [9.5, 8.6, 1.05, '#5da83f']
  ];
  for (const [tx, tz, sc, col] of trees) {
    const tr = makeTree(sc, col); tr.position.set(tx, 0, tz); scene.add(tr);
  }

  const clouds = [];
  for (let i = 0; i < 4; i++) {
    const cl = makeCloud();
    cl.position.set(-18 + i * 13, 12 + (i % 2) * 2.5, -15 - (i % 2) * 4);
    cl.scale.setScalar(1.3 + (i % 2) * 0.4);
    scene.add(cl);
    clouds.push(cl);
  }

  // ── 뽈뽈 돌아다니는 3D 캐릭터 9명 + 강아지/고양이 2마리 ──
  const walkers = [
    { pts: [[-5.6, -1.2], [7.2, -1.2], [7.2, 4.6], [2.4, 4.6], [2.4, -1.2]], speed: 1.45, t: 0.1, cfg: { shirt: '#ef4444', hat: '#1e293b', cap: true } },
    { pts: [[6.4, -1.5], [-5.2, -1.5], [-5.2, 0.2], [1.8, 0.2]], speed: 1.25, t: 0.45, cfg: { shirt: '#f59e0b', hat: '#78350f', cap: false } },
    { pts: [[-10.2, -1.0], [-4.5, -1.0], [-4.5, -3.2], [-8.8, -3.2]], speed: 1.15, t: 0.25, cfg: { shirt: '#10b981', hat: '#2563eb', cap: true } },
    { pts: [[3.6, 6.2], [8.8, 6.2], [12.5, 4.2], [8.6, 4.2]], speed: 1.35, t: 0.7, cfg: { shirt: '#8b5cf6', hat: '#312e81', cap: false } },
    { pts: [[1.6, -1.1], [6.5, -1.1], [6.5, 6.0], [1.6, 6.0]], speed: 1.3, t: 0.85, cfg: { shirt: '#ec4899', hat: '#831843', cap: true } },
    { pts: [[-12.2, 4.5], [-12.2, -0.5], [-6.8, -0.5]], speed: 1.1, t: 0.5, cfg: { shirt: '#06b6d4', hat: '#0f172a', cap: true } }
  ].map((w, idx) => {
    const mesh = makeChibiPerson(w.cfg);
    mesh.scale.setScalar(0.95);
    scene.add(mesh);
    // 경로 총 길이 계산
    let total = 0;
    const segs = [];
    for (let i = 0; i < w.pts.length; i++) {
      const a = w.pts[i], b = w.pts[(i + 1) % w.pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push({ a, b, len }); total += len;
    }
    return { ...w, mesh, segs, total, dist: w.t * total, phase: idx * 1.4 };
  });

  // 공원 & 경기장 앞 구경하며 응원하는 3D 캐릭터 4명
  const cheerers = [
    { pos: [-7.2, 0.16, 1.3], look: [-5.8, 0.16, 4.5], cfg: { shirt: '#f97316', hat: '#1e293b', cap: true } },
    { pos: [-4.2, 0.16, 1.2], look: [-5.4, 0.16, 4.5], cfg: { shirt: '#22c55e', hat: '#713f12', cap: false } },
    { pos: [6.4, 0.16, 4.6], look: [8.6, 0.16, 3.8], cfg: { shirt: '#3b82f6', hat: '#ef4444', cap: true } },
    { pos: [10.6, 0.16, 4.8], look: [8.6, 0.16, 3.8], cfg: { shirt: '#eab308', hat: '#1e293b', cap: false } }
  ].map((ch, idx) => {
    const mesh = makeChibiPerson(ch.cfg);
    mesh.scale.setScalar(0.95);
    mesh.position.set(...ch.pos);
    mesh.lookAt(...ch.look);
    scene.add(mesh);
    return { mesh, phase: idx * 1.7 };
  });

  // 마을 강아지 & 고양이
  const pets = [
    { mesh: makePet('#f59e0b', '#b45309'), cx: -0.6, cz: -3.2, r: 1.6, sp: 0.75, ph: 0 },
    { mesh: makePet('#fb923c', '#9a3412'), cx: 2.2, cz: 7.4, r: 1.3, sp: 0.55, ph: 2.2 }
  ];
  pets.forEach(p => scene.add(p.mesh));

  // ── 클릭·호버 랜드마크 매핑 & 3D 라벨 앵커 (건물 파사드·8자 트랙을 가리지 않게 배치) ──
  const landmarks = () => [
    { id: 'shop', obj: shop, anchor: new THREE.Vector3(-6.2, 5.1, -6.8), baseY: 0 },
    { id: 'park', obj: park, anchor: new THREE.Vector3(-6.4, 0.4, 10.6), baseY: 0 },
    { id: 'arena', obj: stadium, anchor: new THREE.Vector3(8.6, 5.2, -1.4), baseY: 0 }
  ];

  // ── 창 비율 자동 대응 카메라 (정사각형·와이드·모바일 어떤 비율에서도 3대 랜드마크 잘림 0!) ──
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 180);
  const center = new THREE.Vector3(0.4, 0.4, 0.8);
  const baseDir = new THREE.Vector3(0.05, 0.90, 1.05).normalize();
  let curDist = 38;
  let camInited = false;
  let mouseX = 0, mouseY = 0;
  let hoveredId = null;

  function fitCamera(w, h) {
    const aspect = Math.max(0.65, w / Math.max(1, h));
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    const vFov = (cam.fov * Math.PI) / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // 3대 랜드마크 전체(좌 공원 -13 ~ 우 경기장 +14, 폭 27 / 깊이 20)가 모든 화면비에 여유 있게 담기게 계산
    const distH = 16.5 / Math.tan(hFov / 2);
    const distV = 12.2 / Math.tan(vFov / 2);
    curDist = Math.max(distH, distV, 32);
    if (!camInited) {
      cam.position.copy(center).addScaledVector(baseDir, curDist);
      cam.lookAt(center);
      camInited = true;
    }
  }

  function resize() {
    const wrap = canvas.parentElement;
    const w = Math.max(320, wrap.clientWidth);
    const h = Math.max(240, wrap.clientHeight);
    ren.setSize(w, h, false);
    fitCamera(w, h);
  }

  // 레이캐스트로 3D 건물 직접 호버·클릭
  const rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickLandmark(e) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    mouseX = ndc.x; mouseY = ndc.y;
    rc.setFromCamera(ndc, cam);
    const lms = landmarks();
    const hits = rc.intersectObjects(lms.map(l => l.obj), true);
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o) {
      const hit = lms.find(l => l.obj === o);
      if (hit) return hit.id;
      o = o.parent;
    }
    return null;
  }

  canvas.addEventListener('pointermove', e => {
    const id = pickLandmark(e);
    if (id !== hoveredId) {
      hoveredId = id;
      canvas.style.cursor = id ? 'pointer' : 'default';
      onHover?.(id);
    }
  });
  canvas.addEventListener('pointerleave', () => { mouseX = 0; mouseY = 0; hoveredId = null; onHover?.(null); });
  canvas.addEventListener('click', e => {
    const id = pickLandmark(e);
    if (id) onSelect?.(id);
  });

  // ── 3D → 2D 화면 좌표 투영 (간판 핀이 창 크기에 상관없이 건물 위에 정확히 붙음!) ──
  const tmpV = new THREE.Vector3();
  function getScreenAnchors() {
    const w = canvas.clientWidth || 960, h = canvas.clientHeight || 600;
    const out = {};
    for (const lm of landmarks()) {
      tmpV.copy(lm.anchor).project(cam);
      out[lm.id] = {
        x: Math.max(116, Math.min(w - 116, (tmpV.x * 0.5 + 0.5) * w)),
        y: Math.max(108, Math.min(h - 92, (-tmpV.y * 0.5 + 0.5) * h))
      };
    }
    return out;
  }

  let raf = 0, lastNow = null, elapsed = 0, parkCarU = [0, 32], onFrameCb = null;

  function stepFrame(now) {
    raf = requestAnimationFrame(stepFrame);
    const dt = lastNow == null ? 0.016 : Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;

    // 1) 마우스 시차에 따라 부드럽게 숨 쉬는 디오라마 카메라
    const targetPos = center.clone().addScaledVector(baseDir, curDist);
    targetPos.x += mouseX * 1.6;
    targetPos.y += mouseY * 0.7;
    cam.position.lerp(targetPos, Math.min(1, dt * 4));
    cam.lookAt(center);

    // 2) 가게 쇼윈도 미니카 회전
    if (shop.userData.showCar) {
      shop.userData.showCar.rotation.y = elapsed * 1.1;
      shop.userData.showCar.userData.spinWheels(dt * 8);
    }

    // 3) 공원 8자 트랙 위에서 2대 미니카가 실제로 쌩쌩 달림!
    const { parkTrack, carA, carB, ducks, pondCenter } = park.userData;
    parkCarU[0] = (parkCarU[0] + dt * 13.5) % parkTrack.CL;
    parkCarU[1] = (parkCarU[1] + dt * 12.1) % parkTrack.CL;
    [[carA, -parkTrack.LO, parkCarU[0]], [carB, parkTrack.LO, parkCarU[1]]].forEach(([car, off, d]) => {
      const F = parkTrack.sampleFrame(off, d);
      car.position.set(F.x, F.y, F.z);
      car.lookAt(F.x + F.dx, F.y + F.slope, F.z + F.dz);
      car.userData.spinWheels(dt * 34);
    });

    // 4) 오리 연못에서 노란 오리 2마리 유영
    ducks.forEach((dk, i) => {
      const a = elapsed * (0.55 - i * 0.12) + i * Math.PI;
      const rx = 0.95 - i * 0.25, rz = 0.68 - i * 0.16;
      const nx = pondCenter[0] + Math.cos(a) * rx, nz = pondCenter[1] + Math.sin(a) * rz;
      const tx = -Math.sin(a) * rx, tz = Math.cos(a) * rz;
      dk.position.set(nx, 0.25 + Math.sin(elapsed * 3.5 + i) * 0.025, nz);
      dk.rotation.y = Math.atan2(tx, tz);
    });

    // 5) 경기장 깃발 펄럭임 + 트로피 회전
    stadium.userData.flags.forEach((fl, i) => {
      fl.rotation.y = Math.sin(elapsed * 4.2 + i) * 0.28;
    });
    if (stadium.userData.cup) stadium.userData.cup.rotation.y = elapsed * 0.8;

    // 6) 마을 캐릭터 뽈뽈 산책
    for (const w of walkers) {
      w.dist = (w.dist + w.speed * dt) % w.total;
      let d = w.dist;
      let seg = w.segs[0];
      for (const s of w.segs) { if (d <= s.len) { seg = s; break; } d -= s.len; }
      const u = d / Math.max(1e-4, seg.len);
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * u;
      const z = seg.a[1] + (seg.b[1] - seg.a[1]) * u;
      w.mesh.position.set(x, 0.08, z);
      w.mesh.rotation.y = Math.atan2(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
      animatePerson(w.mesh, elapsed, 'walk', w.phase);
    }

    // 7) 공원·경기장 구경꾼 응원
    for (const ch of cheerers) animatePerson(ch.mesh, elapsed, 'cheer', ch.phase);

    // 8) 강아지·고양이 뽈뽈 순찰 + 꼬리 흔들기
    for (const pt of pets) {
      const a = elapsed * pt.sp + pt.ph;
      const x = pt.cx + Math.cos(a) * pt.r, z = pt.cz + Math.sin(a) * pt.r;
      pt.mesh.position.set(x, 0.04 + Math.abs(Math.sin(elapsed * 9 + pt.ph)) * 0.05, z);
      pt.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      pt.mesh.userData.tail.rotation.z = Math.sin(elapsed * 12 + pt.ph) * 0.45;
    }

    // 9) 호버된 랜드마크 부드럽게 살짝 떠오름
    for (const lm of landmarks()) {
      const targetY = hoveredId === lm.id ? 0.28 : 0;
      lm.obj.position.y += (targetY - lm.obj.position.y) * Math.min(1, dt * 10);
    }

    // 10) 구름 천천히 이동
    for (const cl of clouds) {
      cl.position.x += dt * 0.45;
      if (cl.position.x > 26) cl.position.x = -26;
    }

    ren.render(scene, cam);
    onFrameCb?.(getScreenAnchors());
  }

  return {
    start(onFrame) {
      onFrameCb = onFrame;
      resize();
      if (!raf) { lastNow = null; raf = requestAnimationFrame(stepFrame); }
    },
    stop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    },
    resize,
    setBadges(badges) {
      if (stadium.userData.badges === badges) return;
      const pos = stadium.position.clone();
      scene.remove(stadium);
      disposeObj(stadium);
      stadium = buildStadium(badges);
      stadium.position.copy(pos);
      scene.add(stadium);
    },
    getScreenAnchors,
    setHover(id) { hoveredId = id; }
  };
}
