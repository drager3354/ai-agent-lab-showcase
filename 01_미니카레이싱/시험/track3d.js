// 3D 몰드 플라스틱 2레인 미니카 트랙 + 4종 미니어처 디오라마 무대 생성기
// 2D 거대 인물·상표 문구 완전 제거 — 실제 1:32 미니카 포켓 서킷 스케일
import * as THREE from 'three';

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

function checkerTex(cols = 20, rows = 2) {
  return canvasTex(cols * 16, rows * 16, x => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      x.fillStyle = (i + j) % 2 ? '#f8fafc' : '#1e293b';
      x.fillRect(i * 16, j * 16, 16, 16);
    }
  });
}

function gantryBannerTex(title, bg, accent) {
  return canvasTex(512, 96, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.fillStyle = accent; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10);
    // 좌우 체크 띠
    for (const sx of [14, w - 70]) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        x.fillStyle = (i + j) % 2 ? '#f8fafc' : '#1e293b';
        x.fillRect(sx + i * 14, 20 + j * 14, 14, 14);
      }
    }
    x.fillStyle = '#f8fafc';
    x.font = '800 36px system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(title, w / 2, h / 2 + 2);
  });
}

const RAIL_COLORS = {
  직진: ['#3b82f6', '#60a5fa'],
  코너: ['#f59e0b', '#fbbf24'],
  오르막: ['#10b981', '#34d399'],
  내리막: ['#10b981', '#34d399'],
  고리: ['#8b5cf6', '#a78bfa'],
  모래: ['#d97706', '#f59e0b']
};

export function buildTrackGroup(track, theme = 'park') {
  const grp = new THREE.Group();
  const isDome = theme === 'dome';

  // ── 1) 몰드 플라스틱 2레인 트랙 본체 압출 ──
  const PROF = [
    [-1.12, -0.08], [-1.12, 0.32], [-1.02, 0.32], [-1.02, 0.0],
    [-0.045, 0.0], [-0.045, 0.30], [0.045, 0.30], [0.045, 0.0],
    [1.02, 0.0], [1.02, 0.32], [1.12, 0.32], [1.12, -0.08]
  ];
  const baseSide = new THREE.Color(isDome ? '#334155' : '#475569');
  const innerWall = new THREE.Color('#cbd5e1');
  const centerTop = new THREE.Color('#f1f5f9');
  const underCol = new THREE.Color('#334155');
  const bedA = new THREE.Color(isDome ? '#3f4a5c' : '#586578');
  const bedB = new THREE.Color(isDome ? '#465366' : '#616f84');
  const sandA = new THREE.Color('#d8b878');
  const sandB = new THREE.Color('#e2c68c');

  const pos = [], col = [];
  const N = Math.ceil(track.CL / 0.14);
  const n = PROF.length;
  const P = (F, r) => [
    F.x + F.lx * r[0] + F.ux * r[1],
    F.y + F.uy * r[1],
    F.z + F.lz * r[0] + F.uz * r[1]
  ];

  let A = track.sampleFrame(0, 0);
  for (let i = 1; i <= N; i++) {
    const dMid = ((i - 0.5) / N) * track.CL;
    const B = track.sampleFrame(0, (i / N) * track.CL);
    const segType = A.type;
    const joint = Math.floor(dMid / 1.4) % 2;
    const railPair = RAIL_COLORS[segType] || RAIL_COLORS.직진;
    const railCol = new THREE.Color(joint ? '#f8fafc' : railPair[0]);
    const bedCol = segType === '모래' ? (joint ? sandA : sandB) : (joint ? bedA : bedB);

    for (let k = 0; k < n; k++) {
      let c;
      if (k === 3 || k === 7) c = bedCol;
      else if (k === 1 || k === 9) c = railCol;
      else if (k === 5) c = centerTop;
      else if (k === 0 || k === 10) c = baseSide;
      else if (k === 11) c = underCol;
      else c = innerWall;

      const a = P(A, PROF[k]), b = P(A, PROF[(k + 1) % n]);
      const e = P(B, PROF[(k + 1) % n]), dd = P(B, PROF[k]);
      pos.push(...a, ...b, ...e, ...a, ...e, ...dd);
      for (let j = 0; j < 6; j++) col.push(c.r, c.g, c.b);
    }
    A = B;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const trackMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.42, metalness: 0.06, side: THREE.DoubleSide
  });
  const trackMesh = new THREE.Mesh(geo, trackMat);
  trackMesh.castShadow = true;
  trackMesh.receiveShadow = true;
  grp.add(trackMesh);

  // ── 2) 360° 고리 구간 반투명 아크릴 가드 덮개 ──
  if (track.hasLoop) {
    const aPos = [];
    const aProf = [[-1.13, 0.30], [-1.13, 0.72], [1.13, 0.72], [1.13, 0.30]];
    for (let i = 1; i <= N; i++) {
      const f0 = track.sampleFrame(0, ((i - 1) / N) * track.CL);
      if (!f0.inLoop) continue;
      const f1 = track.sampleFrame(0, (i / N) * track.CL);
      for (let k = 0; k < 3; k++) {
        if (k === 1) continue; // 양옆 아크릴 가드만 세워 시야 확보
        const a = P(f0, aProf[k]), b = P(f0, aProf[k + 1]);
        const e = P(f1, aProf[k + 1]), dd = P(f1, aProf[k]);
        aPos.push(...a, ...b, ...e, ...a, ...e, ...dd);
      }
    }
    if (aPos.length) {
      const aGeo = new THREE.BufferGeometry();
      aGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
      aGeo.computeVertexNormals();
      const aMat = new THREE.MeshPhysicalMaterial({
        color: '#c4b5fd', transparent: true, opacity: 0.36,
        roughness: 0.12, metalness: 0.05, side: THREE.DoubleSide, depthWrite: false
      });
      grp.add(new THREE.Mesh(aGeo, aMat));
    }
  }

  // ── 3) 고가 트랙 스틸 교각 (트레슬 받침대) ──
  const lowPts = [];
  for (let d = 0; d < track.CL; d += 0.6) {
    const q = track.samplePath(0, d);
    if (q.y < track.BASE + 0.12) lowPts.push(q);
  }
  const legMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.55 });
  const footMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });
  const legGeo = new THREE.CylinderGeometry(0.085, 0.095, 1, 10);
  const footGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.08, 10);
  const barGeo = new THREE.BoxGeometry(1.75, 0.09, 0.14);

  for (let d = 1.6; d < track.CL; d += 4.2) {
    const F = track.sampleFrame(0, d);
    const h = F.y - 0.08;
    if (F.inLoop || h < 0.35) continue;
    if (lowPts.some(q => Math.hypot(q.x - F.x, q.z - F.z) < 1.9)) continue;

    const ang = Math.atan2(F.dx, F.dz);
    const brace = new THREE.Mesh(barGeo, legMat);
    brace.position.set(F.x, h - 0.05, F.z);
    brace.rotation.y = ang;
    brace.castShadow = true;
    grp.add(brace);

    for (const sd of [-0.82, 0.82]) {
      const px = F.x + F.lx * sd, pz = F.z + F.lz * sd;
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.scale.y = h;
      leg.position.set(px, h / 2, pz);
      leg.castShadow = true;
      grp.add(leg);
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(px, 0.04, pz);
      grp.add(foot);
    }
  }

  // ── 4) 출발선 & 3구 카운트다운 스타트 갠트리 (상표 문구 ZERO) ──
  const [sx, sz] = track.start;
  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.04, 0.24),
    new THREE.MeshStandardMaterial({ map: checkerTex(18, 2), roughness: 0.5 })
  );
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.set(sx, track.BASE + 0.008, sz + 0.72);
  grp.add(lineMesh);

  // 슬림 메탈릭 스타트 갠트리
  const gantry = new THREE.Group();
  gantry.position.set(sx, 0, sz + 0.72);
  const frameMat = new THREE.MeshStandardMaterial({ color: isDome ? '#1e293b' : '#334155', roughness: 0.35, metalness: 0.65 });
  const accentCol = theme === 'park' ? '#10b981' : theme === 'shop' ? '#f59e0b' : theme === 'gym' ? '#3b82f6' : '#38bdf8';
  const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.35, metalness: 0.25 });

  for (const px of [-1.32, 1.32]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.25, 0.16), frameMat);
    post.position.set(px, 1.125, 0);
    post.castShadow = true;
    gantry.add(post);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.36), accentMat);
    base.position.set(px, 0.07, 0);
    gantry.add(base);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.48, 0.22), frameMat);
  beam.position.set(0, 2.15, 0);
  beam.castShadow = true;
  gantry.add(beam);

  const bannerTitle = theme === 'dome' ? 'GRAND PRIX' : 'START / FINISH';
  const bannerMat = new THREE.MeshStandardMaterial({
    map: gantryBannerTex(bannerTitle, '#1e293b', accentCol),
    roughness: 0.35
  });
  for (const [fz, ry] of [[0.115, 0], [-0.115, Math.PI]]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.74, 0.42), bannerMat);
    face.position.set(0, 2.15, fz);
    face.rotation.y = ry;
    gantry.add(face);
  }

  // 3구 카운트다운 LED 신호등
  const pod = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.26, 0.16), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }));
  pod.position.set(0, 1.76, 0);
  gantry.add(pod);
  const bulbs = [];
  for (let i = 0; i < 3; i++) {
    const bm = new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#000000', emissiveIntensity: 0, roughness: 0.25 });
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.19, 14).rotateX(Math.PI / 2), bm);
    bulb.position.set((i - 1) * 0.34, 1.76, 0);
    gantry.add(bulb);
    bulbs.push(bm);
  }
  grp.add(gantry);

  grp.userData.setLights = (wait, go) => {
    const lit = go > 0 ? 3 : wait > 0 ? Math.max(0, 4 - Math.ceil(wait)) : 0;
    const isGo = go > 0;
    bulbs.forEach((m, i) => {
      if (isGo) { m.color.set('#22c55e'); m.emissive.set('#22c55e'); m.emissiveIntensity = 1.6; }
      else if (i < lit) { m.color.set('#ef4444'); m.emissive.set('#ef4444'); m.emissiveIntensity = 1.4; }
      else { m.color.set('#1e293b'); m.emissive.set('#000000'); m.emissiveIntensity = 0; }
    });
  };

  return grp;
}

// ── 4종 미니어처 디오라마 환경 (공원 / 문방구 취미방 / 체육관 / 프로 돔) ──
export function buildDiorama(scene, sun, hemi, track, theme = 'park') {
  const grp = new THREE.Group();
  const bb = track.bbox;
  const padX = Math.max(bb.spanX / 2 + 6, 16);
  const padZ = Math.max(bb.spanZ / 2 + 6, 15);

  if (theme === 'park') {
    scene.background = new THREE.Color('#bae6fd');
    scene.fog = new THREE.Fog('#bae6fd', 42, 115);
    hemi.color.set('#ffffff'); hemi.groundColor.set('#65a30d'); hemi.intensity = 1.25;
    sun.color.set('#fff7e0'); sun.intensity = 2.0; sun.position.set(18, 30, 20);

    // 풀밭 대지
    const grassTex = canvasTex(128, 128, (x, w, h) => {
      x.fillStyle = '#7cb352'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#73a949';
      for (let i = 0; i < 64; i++) x.fillRect((i * 37) % w, (i * 53) % h, 6, 6);
    }, 28, 28);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 }));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.12; grass.receiveShadow = true;
    grp.add(grass);

    // 트랙이 올라간 밝은 우드 데크 광장
    const deckTex = canvasTex(256, 256, (x, w, h) => {
      for (let i = 0; i < 8; i++) {
        x.fillStyle = i % 2 ? '#e6cba1' : '#dec093';
        x.fillRect(0, i * 32, w, 32);
        x.fillStyle = 'rgba(92,64,36,0.16)';
        x.fillRect(0, i * 32 + 31, w, 1);
      }
    }, 10, 10);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(padX * 2, 0.14, padZ * 2),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.78 })
    );
    deck.position.set(bb.cx, -0.07, bb.cz);
    deck.receiveShadow = true;
    grp.add(deck);

    // HD-2D 16비트 픽셀 나무·천막·벤치 스프라이트 배치 (롤리팝 3D 구 나무 완전 제거!)
    const texLoader = new THREE.TextureLoader();
    const hd2dSprite = (file, h, x, z) => {
      const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.4 });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(h, h, 1);
      sp.center.set(0.5, 0.04);
      sp.position.set(x, 0, z);
      const tx = texLoader.load(`img/town/${file}.png`, t => {
        if (t.image) sp.scale.set(h * (t.image.width / t.image.height), h, 1);
      });
      tx.magFilter = tx.minFilter = THREE.NearestFilter;
      tx.colorSpace = THREE.SRGBColorSpace;
      mat.map = tx;
      grp.add(sp);
      return sp;
    };
    const treeRing = [
      ['tree_oak', 6.4, -padX - 3.2, -padZ - 2.6],
      ['tree_pine', 5.6, -5, -padZ - 4.2],
      ['tree_oak', 6.2, 5.5, -padZ - 3.6],
      ['tree_pine', 5.4, padX + 3.4, -padZ - 2.4],
      ['tree_oak', 6.0, -padX - 4.0, 1.5],
      ['tree_pine', 5.4, padX + 4.2, 2.0],
      ['tree_oak', 6.0, -padX - 3.5, padZ + 3.4],
      ['tree_oak', 6.2, padX + 3.5, padZ + 3.4],
      ['tent', 4.6, -padX + 2.6, -padZ + 2.4]
    ];
    for (const [fn, h, ox, oz] of treeRing) hd2dSprite(fn, h, bb.cx + ox, bb.cz + oz);

    // 공원 외곽 낮은 흰색 목재 울타리 (트랙 데크 테두리)
    const fenceMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
    for (const s of [-1, 1]) {
      const railX = new THREE.Mesh(new THREE.BoxGeometry(padX * 2, 0.14, 0.14), fenceMat);
      railX.position.set(bb.cx, 0.72, bb.cz + s * padZ); railX.castShadow = true; grp.add(railX);
      const railZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, padZ * 2), fenceMat);
      railZ.position.set(bb.cx + s * padX, 0.72, bb.cz); railZ.castShadow = true; grp.add(railZ);
      for (let t = -padX; t <= padX; t += 4.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.18), fenceMat);
        post.position.set(bb.cx + t, 0.46, bb.cz + s * padZ); post.castShadow = true; grp.add(post);
      }
      for (let t = -padZ; t <= padZ; t += 4.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.18), fenceMat);
        post.position.set(bb.cx + s * padX, 0.46, bb.cz + t); post.castShadow = true; grp.add(post);
      }
    }

    // 공원 벤치 2개
    const benchMat = new THREE.MeshStandardMaterial({ color: '#9c6b3f', roughness: 0.8 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.5 });
    for (const bx of [-6, 6]) {
      const b = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 1.1), benchMat); seat.position.y = 0.85; seat.castShadow = true; b.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 0.16), benchMat); back.position.set(0, 1.45, -0.48); back.castShadow = true; b.add(back);
      for (const lx of [-1.7, 1.7]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.95), ironMat); leg.position.set(lx, 0.42, 0); b.add(leg);
      }
      b.position.set(bb.cx + bx, 0, bb.cz - padZ + 1.5);
      grp.add(b);
    }
  } else if (theme === 'shop') {
    // 문방구·취미방 서킷 (따뜻한 나무 마루 + 부품 진열 선반)
    scene.background = new THREE.Color('#f5efe4');
    scene.fog = new THREE.Fog('#f5efe4', 44, 110);
    hemi.color.set('#fffbf0'); hemi.groundColor.set('#c4a478'); hemi.intensity = 1.3;
    sun.color.set('#fff3d6'); sun.intensity = 1.9; sun.position.set(16, 28, 18);

    const floorTex = canvasTex(256, 256, (x, w, h) => {
      for (let i = 0; i < 8; i++) {
        x.fillStyle = `hsl(33, ${30 + (i % 3) * 4}%, ${76 + (i * 19) % 6}%)`;
        x.fillRect(0, i * 32, w, 32);
        x.fillStyle = 'rgba(110,75,40,0.14)';
        x.fillRect(0, i * 32 + 31, w, 1);
      }
    }, 24, 24);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    grp.add(floor);

    // 취미방 전용 서킷 러버 매트 (격자 텍스처로 미니카·트랙 대비 극대화)
    const matTex = canvasTex(128, 128, (x, w, h) => {
      x.fillStyle = '#334e68'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 2;
      x.strokeRect(1, 1, w - 2, h - 2);
      x.strokeStyle = 'rgba(255,255,255,0.06)';
      x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    }, 18, 18);
    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(padX * 1.9, 0.05, padZ * 1.9),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85 })
    );
    matMesh.position.set(bb.cx, 0.01, bb.cz); matMesh.receiveShadow = true;
    grp.add(matMesh);

    // 취미방 벽면 & 진열 선반 (먼 뒤쪽에 실제 스케일로)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#ede6d8', roughness: 0.9 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#8d6642', roughness: 0.78 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(padX * 2.8, 14, 0.8), wallMat);
    backWall.position.set(bb.cx, 7, bb.cz - padZ - 4);
    grp.add(backWall);

    const boxCols = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6'];
    for (let s = -2; s <= 2; s++) {
      const sh = new THREE.Group();
      for (let lv = 0; lv < 3; lv++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.4), shelfMat);
        plank.position.y = 2.2 + lv * 2.2; sh.add(plank);
        for (let b = 0; b < 3; b++) {
          const bx = new THREE.Mesh(
            new THREE.BoxGeometry(1.3, 0.85, 0.9),
            new THREE.MeshStandardMaterial({ color: boxCols[(Math.abs(s) + lv + b) % boxCols.length], roughness: 0.55 })
          );
          bx.position.set((b - 1) * 1.55, 2.72 + lv * 2.2, 0);
          sh.add(bx);
        }
      }
      sh.position.set(bb.cx + s * 6.5, 0, bb.cz - padZ - 2.6);
      grp.add(sh);
    }
  } else if (theme === 'gym') {
    // 시민 체육관 아레나 (메이플 코트 마루 + 관중 스탠드 + 깃발)
    scene.background = new THREE.Color('#dbe4ee');
    scene.fog = new THREE.Fog('#dbe4ee', 52, 125);
    hemi.color.set('#f8fafc'); hemi.groundColor.set('#d4a96a'); hemi.intensity = 1.3;
    sun.color.set('#fff9ec'); sun.intensity = 2.05; sun.position.set(14, 34, 16);

    const courtTex = canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#e0b778'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 32; i++) {
        x.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(120,76,24,0.06)';
        x.fillRect(0, i * 16, w, 16);
      }
      // 코트 페인트 존 (따뜻한 슬레이트 블루)
      x.fillStyle = 'rgba(45, 78, 122, 0.22)';
      x.fillRect(160, 24, 192, 118);
      x.fillRect(160, h - 142, 192, 118);
      x.strokeStyle = '#ffffff'; x.lineWidth = 6;
      x.strokeRect(24, 24, w - 48, h - 48);
      x.beginPath(); x.arc(w / 2, h / 2, 72, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(24, h / 2); x.lineTo(w - 24, h / 2); x.stroke();
    }, 2, 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.48, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    grp.add(floor);

    // 체육관 원거리 계단식 스탠드 (실제 미니어처 스케일감!)
    const standMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 });
    const seatMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.6 });
    for (let step = 0; step < 4; step++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(padX * 2.5, 1.1, 2.0), standMat);
      st.position.set(bb.cx, 0.55 + step * 1.1, bb.cz - padZ - 4 - step * 1.9);
      grp.add(st);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(padX * 2.4, 0.25, 0.8), seatMat);
      seat.position.set(bb.cx, 1.2 + step * 1.1, bb.cz - padZ - 3.6 - step * 1.9);
      grp.add(seat);
    }
  } else {
    // 프로 그랑프리 돔 (다크 네이비 하이테크 스타디움 + 스포트라이트)
    scene.background = new THREE.Color('#0f172a');
    scene.fog = new THREE.Fog('#0f172a', 48, 125);
    hemi.color.set('#e0f2fe'); hemi.groundColor.set('#1e293b'); hemi.intensity = 1.0;
    sun.color.set('#f8fafc'); sun.intensity = 2.4; sun.position.set(16, 36, 18);

    const domeTex = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = '#182235'; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(56,189,248,0.16)'; x.lineWidth = 2;
      x.strokeRect(1, 1, w - 2, h - 2);
      x.strokeStyle = 'rgba(148,163,184,0.08)';
      x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    }, 24, 24);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: domeTex, roughness: 0.38, metalness: 0.25 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    grp.add(floor);

    // 4코너 프로 스타디움 조명 타워
    const towerMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 });
    const lampMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#7dd3fc', emissiveIntensity: 1.8 });
    for (const [tx, tz] of [[-padX - 3, -padZ - 3], [padX + 3, -padZ - 3], [-padX - 3, padZ + 3], [padX + 3, padZ + 3]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 16, 8), towerMat);
      pole.position.set(bb.cx + tx, 8, bb.cz + tz);
      grp.add(pole);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 0.6), lampMat);
      bank.position.set(bb.cx + tx, 16, bb.cz + tz);
      bank.lookAt(bb.cx, 0, bb.cz);
      grp.add(bank);
    }

    // 빛나는 트랙 외곽 스테이지 링
    const ringMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.85 });
    const stageRim = new THREE.Mesh(new THREE.BoxGeometry(padX * 2.1, 0.14, padZ * 2.1), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 }));
    stageRim.position.set(bb.cx, -0.07, bb.cz); stageRim.receiveShadow = true;
    grp.add(stageRim);
    for (const side of [-1, 1]) {
      const stripX = new THREE.Mesh(new THREE.BoxGeometry(padX * 2.1, 0.08, 0.12), ringMat);
      stripX.position.set(bb.cx, 0.02, bb.cz + side * padZ * 1.05); grp.add(stripX);
      const stripZ = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, padZ * 2.1), ringMat);
      stripZ.position.set(bb.cx + side * padX * 1.05, 0.02, bb.cz); grp.add(stripZ);
    }
  }

  return grp;
}
