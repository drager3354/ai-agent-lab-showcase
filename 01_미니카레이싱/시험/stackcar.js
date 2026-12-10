// 2D 슬라이스 적층(Sprite Stacking) 원거리 미니카 엔진 — 동네 2.5D 서킷 전용
// 수평 2D 픽셀 단면 20층을 쌓아 멀리서 360° 회전해도 입체로 보이는 미니카 표현

const W = 48, H = 64, CX = 24, CZ = 32; // 각 2D 슬라이스 해상도 (가로 48 × 세로 64 픽셀)
const LAYER_COUNT = 20;

function shadeHex(hex, factor) {
  const s = (hex || '#ffcc1f').replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(s.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(s.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(s.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

// 알파 경계에 1px 16비트 다크브라운 외곽선(#211714) 자동 부여 → 진짜 도트 아트 느낌의 핵심
function applyPixelOutline(canvas, outlineCol = [33, 23, 20, 255]) {
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const copy = new Uint8ClampedArray(d);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      if (copy[i + 3] > 128) continue;
      const n = copy[((y - 1) * W + x) * 4 + 3] > 128
        || copy[((y + 1) * W + x) * 4 + 3] > 128
        || copy[(y * W + x - 1) * 4 + 3] > 128
        || copy[(y * W + x + 1) * 4 + 3] > 128;
      if (n) {
        d[i] = outlineCol[0]; d[i + 1] = outlineCol[1]; d[i + 2] = outlineCol[2]; d[i + 3] = outlineCol[3];
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// 원·둥근 사각형 픽셀 헬퍼
function fillRect(x, cx, cy, w, h, col) {
  x.fillStyle = col;
  x.fillRect(Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h));
}
function fillCirc(x, cx, cy, r, col) {
  x.fillStyle = col;
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fill();
}

// 부품 옵션(opt) → 20층 수평 2D 픽셀 슬라이스 배열 생성
export function buildCarSlices(opt = {}, champ = false) {
  const bodyCol = opt.bodyCol || '#ffcc1f';
  const stripeCol = champ ? '#facc15' : (opt.stripeCol || '#1e2733');
  const botCol = opt.bot?.col || '#4a5568';
  const botKind = opt.bot?.kind ?? 0;
  const sh = opt.shell ?? 0;
  const wing = opt.wing || 0;
  const isTruck = sh === 3 || sh === 7;
  const isOpen = sh === 2 || sh === 5;
  const isCyber = sh === 6;
  const motCol = opt.motorCol || '#d9822b';
  const gearCol = opt.gearCol || '#d9ad3b';
  const batCol = opt.batCol || '#3c9c62';
  const tires = opt.tires || [0, 1, 2, 3].map(() => ({ col: '#24272e', big: false, kind: 0 }));
  const rollers = opt.rollers || [0, 1, 2, 3].map(() => ({ col: '#d9e0ea', kind: 1 }));

  const layers = [];
  // 각 층의 소속 그룹('chassis' | 'inner' | 'body') — 분해 보기(Explode)에서 층별 분리
  const groups = [];

  // 앞쪽은 -Y(위쪽, y 작을수록 앞), 뒤쪽은 +Y(아래쪽)
  const wheelCoords = [
    [CX - 14, CZ - 13], // 앞좌
    [CX - 14, CZ + 13], // 뒤좌
    [CX + 14, CZ - 13], // 앞우
    [CX + 14, CZ + 13]  // 뒤우
  ];
  const rollCoords = [
    [CX - 16, CZ - 23], // 앞좌
    [CX - 15, CZ + 22], // 뒤좌
    [CX + 16, CZ - 23], // 앞우
    [CX + 15, CZ + 22]  // 뒤우
  ];

  for (let L = 0; L < LAYER_COUNT; L++) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;

    // ── 층 0~7: 바퀴 4개 (원형 단면 → 수평 슬라이스로 자르면 중간층이 가장 길어짐) ──
    const wheelLayer = L <= 8;
    if (wheelLayer) {
      tires.forEach((ti, idx) => {
        const maxR = ti.big ? 4.4 : 3.5;
        const cyL = ti.big ? 4.2 : 3.4;
        const dy = Math.abs(L - cyL);
        if (dy > maxR) return;
        const halfLen = Math.sqrt(Math.max(0, maxR * maxR - dy * dy)) * 1.95;
        const [wx, wy] = wheelCoords[idx];
        const wThick = ti.big ? 6 : 5;
        const tCol = ti.kind === 2 ? '#7b8594' : ti.kind === 3 ? '#242c3c' : ti.col;
        const shade = 0.72 + (L / (maxR * 2)) * 0.38;
        fillRect(x, wx, wy, wThick, halfLen * 2, shadeHex(tCol, shade));
        // 바깥쪽 휠 림 하이라이트 (중앙 높이 근처)
        if (dy < maxR * 0.62) {
          const rimCol = champ ? '#fde047' : ti.kind === 2 ? ti.col : ti.kind === 3 ? '#58e3eb' : '#e2e8f0';
          const sideX = idx < 2 ? wx - wThick / 2 + 1 : wx + wThick / 2 - 1;
          fillRect(x, sideX, wy, 2, halfLen * 1.15, rimCol);
        }
      });
    }

    // ── 층 2~4: 하부 섀시, 차축, 앞뒤 FRP 범퍼, 4가이드 롤러 ──
    if (L >= 2 && L <= 4) {
      const s = 0.78 + (L - 2) * 0.1;
      // 중앙 섀시 판
      fillRect(x, CX, CZ, 18, 42, shadeHex(botCol, s));
      fillRect(x, CX, CZ, 24, 14, shadeHex(botCol, s * 0.95));
      // 앞뒤 범퍼 스테이
      const fw = botKind === 3 ? 34 : 32;
      fillRect(x, CX, CZ - 22, fw, 6, shadeHex(botKind === 3 ? '#232833' : botCol, s));
      fillRect(x, CX, CZ + 21, 30, 5, shadeHex(botKind === 3 ? '#232833' : botCol, s));
      // 스틸 차축
      if (L === 3) {
        fillRect(x, CX, CZ - 13, 28, 2, '#d8e0eb');
        fillRect(x, CX, CZ + 13, 28, 2, '#d8e0eb');
      }
      // 경량화 타공 섀시 구멍
      if (botKind === 2) {
        x.clearRect(CX - 6, CZ - 10, 4, 5);
        x.clearRect(CX + 2, CZ - 10, 4, 5);
        x.clearRect(CX - 6, CZ + 5, 4, 5);
        x.clearRect(CX + 2, CZ + 5, 4, 5);
      }
      // 가이드 롤러 4개
      if (L === 3 || L === 4) {
        rollers.forEach((rl, idx) => {
          const [rx, ry] = rollCoords[idx];
          const rCol = rl.kind === 2 ? '#59e8ec' : rl.col;
          fillCirc(x, rx, ry, rl.kind === 2 ? 3.8 : 3.4, shadeHex(rCol, L === 4 ? 1.12 : 0.85));
          if (L === 4) {
            fillCirc(x, rx, ry, 2.0, rl.kind === 1 ? shadeHex(rCol, 1.2) : '#dbe4ef');
            fillCirc(x, rx, ry, 1.0, '#e2b24a');
          }
        });
      }
    }

    // ── 층 5~7: 내부 기계 층 (트윈 AA 건전지 + 후방 모터 + 기어 트레인 — 분해 보기 시 선명!) ──
    if (L >= 5 && L <= 7) {
      const s = 0.85 + (L - 5) * 0.1;
      // 트윈 AA 건전지
      fillRect(x, CX - 4, CZ - 2, 5, 16, shadeHex(batCol, s));
      fillRect(x, CX + 4, CZ - 2, 5, 16, shadeHex(batCol, s));
      fillRect(x, CX - 4, CZ - 8, 5, 3, '#1e293b');
      fillRect(x, CX + 4, CZ - 8, 5, 3, '#1e293b');
      if (L === 6) {
        fillRect(x, CX - 4, CZ - 11, 3, 2, '#e2e8f0');
        fillRect(x, CX + 4, CZ - 11, 3, 2, '#e2e8f0');
      }
      // 후방 모터 캔 + 컬러 엔드벨
      fillRect(x, CX - 1, CZ + 12, 11, 9, shadeHex('#cbd5e1', s));
      fillRect(x, CX + 6, CZ + 12, 4, 9, shadeHex(motCol, s));
      fillRect(x, CX - 8, CZ + 12, 3, 3, '#facc15');
      // 프로펠러 샤프트 + 기어
      fillRect(x, CX - 8, CZ - 1, 2, 26, '#e2e8f0');
      fillCirc(x, CX - 8, CZ + 10, 3.6, shadeHex(gearCol, s));
      fillCirc(x, CX - 8, CZ - 13, 2.6, shadeHex(gearCol, s));
    }

    // ── 층 7~19: 상부 바디 쉘 (8종 실루엣 + 캐노피 + 스트라이프 + 윙) ──
    if (L >= 7) {
      const t = (L - 7) / 11; // 0(하단 스커트) → 1(캐노피/윙 꼭대기)
      const shBright = 0.82 + t * 0.34;
      const bMain = shadeHex(bodyCol, shBright);
      const bHi = shadeHex(bodyCol, Math.min(1.32, shBright + 0.18));

      if (isTruck) {
        // 3·7 오프로드 몬스터 / 트럭
        if (L <= 12) {
          fillRect(x, CX, CZ + 1, 22, 42, bMain);
          // 볼록한 4륜 휀더
          for (const [wx, wy] of wheelCoords) fillRect(x, wx, wy, 7, 13, shadeHex(stripeCol, shBright));
          if (L === 9) {
            fillRect(x, CX - 6, CZ - 20, 4, 2, '#fef08a');
            fillRect(x, CX + 6, CZ - 20, 4, 2, '#fef08a');
          }
        }
        if (L >= 11 && L <= 16) {
          const cw = 18 - (L - 11) * 1.1;
          fillRect(x, CX, CZ + 2, cw, 18 - (L - 11), bMain);
          if (L <= 14) fillRect(x, CX, CZ - 6, cw - 3, 4, '#253852');
        }
        if (L === 17) {
          fillRect(x, CX - 5, CZ - 4, 3, 3, '#fef9c3');
          fillRect(x, CX + 5, CZ - 4, 3, 3, '#fef9c3');
          fillRect(x, CX, CZ + 18, 22, 6, shadeHex(stripeCol, 1.1));
        }
      } else if (isOpen) {
        // 2 슬림 포뮬러 / 5 윙 에어로
        if (L <= 11) {
          const nw = 10 - (L - 7) * 1.2;
          fillRect(x, CX, CZ - 10, nw, 24, bMain);
          fillRect(x, CX, CZ - 21, 22, 5, L === 8 ? bHi : bMain); // F1 프런트 윙
          fillRect(x, CX, CZ + 8, 20 - (L - 7), 22, bMain);
          // 사이드포드 실버 투톤
          if (L <= 9) {
            fillRect(x, CX - 10, CZ + 4, 5, 16, '#cbd5e1');
            fillRect(x, CX + 10, CZ + 4, 5, 16, '#cbd5e1');
          }
        }
        if (L >= 11 && L <= 14) {
          fillRect(x, CX, CZ + 2, 11 - (L - 11) * 1.5, 16 - (L - 11) * 2, '#1e304a');
          fillRect(x, CX, CZ + 14, 3, 12, bHi); // 샤크핀
        }
        if (L >= 14 && L <= 17) {
          // 리어 윙 기둥 + 날개
          if (L < 16) { fillRect(x, CX - 6, CZ + 19, 2, 4, '#1e293b'); fillRect(x, CX + 6, CZ + 19, 2, 4, '#1e293b'); }
          if (L === 16 || (L === 17 && (sh === 5 || wing > 0))) {
            fillRect(x, CX, CZ + 19, sh === 5 || wing > 0 ? 28 : 24, 6, L === 17 ? bHi : shadeHex(stripeCol, 1.1));
            fillRect(x, CX - 13, CZ + 19, 3, 8, stripeCol);
            fillRect(x, CX + 13, CZ + 19, 3, 8, stripeCol);
          }
        }
      } else if (isCyber) {
        // 6 별빛 에어로 사이버
        if (L <= 12) {
          const wRear = 25 - (L - 7) * 1.4;
          const wFront = 14 - (L - 7) * 1.4;
          fillRect(x, CX, CZ + 8, wRear, 22, bMain);
          fillRect(x, CX, CZ - 8, wFront, 22, bMain);
          fillRect(x, CX, CZ - 19, Math.max(6, wFront - 4), 8, bHi);
          if (L === 9 || L === 10) {
            fillRect(x, CX - 11, CZ + 2, 2, 22, '#5eead4');
            fillRect(x, CX + 11, CZ + 2, 2, 22, '#5eead4');
          }
        }
        if (L >= 11 && L <= 15) {
          fillRect(x, CX, CZ + 1, 13 - (L - 11) * 1.8, 18 - (L - 11) * 2, '#172a46');
          if (L === 13) fillRect(x, CX - 2, CZ - 3, 4, 6, '#7dd3fc');
        }
        if (L >= 13 && L <= 17) {
          fillRect(x, CX - 10, CZ + 16, 3, 10, bHi);
          fillRect(x, CX + 10, CZ + 16, 3, 10, bHi);
          if (L === 16) fillRect(x, CX, CZ + 19, 24, 5, '#5eead4');
        }
      } else {
        // 0 세이버 · 1 카본 GT윙 · 4 타공 경량
        if (L <= 11) {
          const shrink = (L - 7) * 1.3;
          fillRect(x, CX, CZ + 4, 24 - shrink, 30 - shrink, bMain);
          fillRect(x, CX, CZ - 12, 16 - shrink * 0.9, 18 - shrink, bMain);
          // 둥근 4륜 아치 휀더
          if (L <= 10) {
            const fw = 7 - (L - 7) * 0.6;
            for (const [wx, wy] of wheelCoords) fillRect(x, wx, wy, fw, 14 - (L - 7), L === 10 ? bHi : bMain);
          }
          // 노즈 레이싱 스트라이프 2줄
          if (L === 10 || L === 11) {
            fillRect(x, CX - 3, CZ - 12, 2, 16, stripeCol);
            fillRect(x, CX + 3, CZ - 12, 2, 16, stripeCol);
          }
          // 헤드라이트 & 테일램프
          if (L === 9) {
            fillRect(x, CX - 6, CZ - 20, 4, 2, '#fef9c3');
            fillRect(x, CX + 6, CZ - 20, 4, 2, '#fef9c3');
            fillRect(x, CX - 7, CZ + 19, 5, 2, '#ef4444');
            fillRect(x, CX + 7, CZ + 19, 5, 2, '#ef4444');
          }
          // 4 타공 경량 구멍
          if ((sh === 4 || opt.hole) && L >= 9) {
            x.clearRect(CX - 7, CZ - 13, 3, 4);
            x.clearRect(CX + 4, CZ - 13, 3, 4);
          }
        }
        // 캐노피 (층 11~14)
        if (L >= 11 && L <= 14) {
          const cw = 13 - (L - 11) * 1.8;
          const cl = 17 - (L - 11) * 2.2;
          fillRect(x, CX, CZ + 1, cw, cl, '#1d2e47');
          if (L === 12 || L === 13) fillRect(x, CX - 2, CZ - 2, Math.max(2, cw * 0.45), 4, '#93c5fd'); // 유리 광택
          fillRect(x, CX, CZ + 11, cw, 6, bMain);
        }
        // 리어 윙 (일반 / 윙 / 카본 대형 GT 2단 윙)
        const isGT = sh === 1 || wing >= 70;
        const wingTop = isGT ? 18 : wing > 0 ? 16 : 15;
        if (L >= 12 && L < wingTop) {
          fillRect(x, CX - 6, CZ + 18, 2, 3, '#1e293b');
          fillRect(x, CX + 6, CZ + 18, 2, 3, '#1e293b');
        }
        if (L === wingTop || (isGT && L === wingTop - 2)) {
          const ww = isGT ? 32 : wing > 0 ? 28 : 25;
          const wc = isGT ? '#1e2430' : bHi;
          fillRect(x, CX, CZ + 19, ww, 6, wc);
          const ep = isGT ? '#ef4444' : stripeCol;
          fillRect(x, CX - ww / 2 + 1, CZ + 19, 3, 9, ep);
          fillRect(x, CX + ww / 2 - 1, CZ + 19, 3, 9, ep);
        }
        if (champ && L === 12) fillRect(x, CX, CZ - 10, 6, 4, '#fde047');
      }
    }

    // 원거리 적층에서 중간층마다 검은 줄(아코디언 줄무늬)이 생기지 않도록
    // 하부 기준층(바퀴·섀시)과 바디 하단·최상단 윙에만 얇은 외곽선을 넣고 나머지는 부드러운 입체 음영으로 처리
    if (L === 0 || L === 2 || L === 7 || L >= 15) {
      applyPixelOutline(cv, L === 2 || L === 7 ? [34, 24, 18, 255] : [34, 24, 18, 170]);
    }
    layers.push(cv);
    groups.push(L <= 4 ? 'chassis' : L <= 6 ? 'inner' : 'body');
  }

  return { layers, groups, W, H };
}

// ── 2D 캔버스용 원거리 스프라이트 스태킹 렌더러 (동네 공원 서킷 주행 전용) ──
export function drawStackedCar2D(ctx, stack, cx, cy, angleRad, scale = 0.62, opts = {}) {
  const stepPx = (opts.stepPx ?? 0.68) * scale;
  const tilt = opts.tilt ?? 0.62;
  const spin = opts.wheelSpin || 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 바닥 접지 그림자
  ctx.save();
  ctx.translate(cx, cy + 2.5 * scale);
  ctx.scale(1, tilt);
  ctx.rotate(angleRad);
  ctx.fillStyle = 'rgba(20, 16, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 17 * scale, 25 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 20층 수평 2D 슬라이스를 아래에서 위로 적층
  for (let i = 0; i < stack.layers.length; i++) {
    const y = cy - i * stepPx;
    const jitter = spin && i <= 3 ? Math.sin(spin * 2 + i) * 0.18 * scale : 0;

    ctx.save();
    ctx.translate(cx, y + jitter);
    ctx.scale(1, tilt);
    ctx.rotate(angleRad);
    ctx.drawImage(
      stack.layers[i],
      -(stack.W * scale) / 2,
      -(stack.H * scale) / 2,
      stack.W * scale,
      stack.H * scale
    );
    ctx.restore();
  }
  ctx.restore();
}
