// 픽셀 동네 지도(town-bg.webp) 메인 허브 — 원화 톤 그대로 유지, 가로 100% 보호 프레이밍 + 잔잔한 연못 물결·클릭 랜드마크
const IMG_W = 1920, IMG_H = 1072;

export function createTown25D({ canvas, onSelect, onHover }) {
  const ctx = canvas.getContext('2d');

  const bgImg = new Image();
  let bgReady = false;
  bgImg.onload = () => { bgReady = true; };
  bgImg.src = 'img/town-bg.webp?v=2';

  let hoveredId = null;

  // 1920×1072 이미지 좌표 기준 3대 클릭 랜드마크 & 핀 앵커
  const LANDMARKS = [
    {
      id: 'shop',
      hit: { x0: 410, y0: 10, x1: 825, y1: 365 },
      glow: { cx: 615, cy: 235, rx: 195, ry: 115 },
      anchorX: 625, anchorY: 362
    },
    {
      id: 'park',
      hit: { x0: 190, y0: 515, x1: 1065, y1: 935 },
      glow: { cx: 620, cy: 730, rx: 410, ry: 175 },
      anchorX: 590, anchorY: 642
    },
    {
      id: 'arena',
      hit: { x0: 1410, y0: 275, x1: 1915, y1: 780 },
      glow: { cx: 1680, cy: 520, rx: 235, ry: 165 },
      anchorX: 1660, anchorY: 325
    }
  ];

  // 뷰포트 ↔ 1920×1072 이미지 좌표 변환 (가로 100% 보호 → 오른쪽 경기장 절대 안 잘림)
  let view = { w: 1200, h: 660, dpr: 1, scale: 0.62, ox: 0, oy: 0 };
  function resize() {
    const wrap = canvas.parentElement;
    const w = Math.max(320, wrap.clientWidth);
    const h = Math.max(240, wrap.clientHeight);
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const sx = w / IMG_W;
    const sy = h / IMG_H;
    const sc = Math.min(sx, sy * 1.06);
    view = { w, h, dpr, scale: sc, ox: (w - IMG_W * sc) / 2, oy: (h - IMG_H * sc) / 2 };
  }

  const worldToScreen = (wx, wy) => ({ x: view.ox + wx * view.scale, y: view.oy + wy * view.scale });
  const screenToWorld = (sx, sy) => ({ x: (sx - view.ox) / view.scale, y: (sy - view.oy) / view.scale });

  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const pt = screenToWorld(clientX - rect.left, clientY - rect.top);
    for (const lm of LANDMARKS) {
      const h = lm.hit;
      if (pt.x >= h.x0 && pt.x <= h.x1 && pt.y >= h.y0 && pt.y <= h.y1) return lm.id;
    }
    return null;
  }

  let boundEvents = false;
  function bindEvents() {
    if (boundEvents) return;
    boundEvents = true;
    canvas.addEventListener('pointermove', e => {
      const id = hitTest(e.clientX, e.clientY);
      if (id !== hoveredId) {
        hoveredId = id;
        canvas.style.cursor = id ? 'pointer' : 'default';
        onHover?.(id);
      }
    });
    canvas.addEventListener('pointerleave', () => {
      if (hoveredId !== null) {
        hoveredId = null;
        canvas.style.cursor = 'default';
        onHover?.(null);
      }
    });
    canvas.addEventListener('click', e => {
      const id = hitTest(e.clientX, e.clientY);
      if (id) onSelect?.(id);
    });
  }

  let raf = 0, lastNow = null, elapsed = 0, onFrameCb = null;

  function renderFrame(dt) {
    elapsed += dt;
    const { w, h, dpr, scale, ox, oy } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#253228';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    if (bgReady) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bgImg, 0, 0, IMG_W, IMG_H);
      if (oy > 2) {
        ctx.strokeStyle = '#1d2720';
        ctx.lineWidth = 6;
        ctx.strokeRect(0, 0, IMG_W, IMG_H);
      }
    }

    // 연못 오리 주변 잔잔한 물결 & 트로피 은은한 반짝임
    ctx.save();
    for (const [dx, dy, ph] of [[958, 895, 0], [1060, 858, 1.8]]) {
      const k = (elapsed * 0.5 + ph) % 1;
      ctx.strokeStyle = `rgba(218, 240, 255, ${(1 - k) * 0.38})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(dx, dy + 8, 16 + k * 24, 7 + k * 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const gleam = Math.max(0, Math.sin(elapsed * 2.4)) ** 6;
    if (gleam > 0.05) {
      ctx.fillStyle = `rgba(255, 250, 200, ${gleam * 0.8})`;
      ctx.beginPath();
      ctx.arc(1716, 742, 4 + gleam * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 호버 중인 랜드마크 은은한 강조 링
    if (hoveredId) {
      const lm = LANDMARKS.find(x => x.id === hoveredId);
      if (lm) {
        const g = lm.glow;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.0);
        ctx.save();
        ctx.fillStyle = `rgba(253, 224, 71, ${0.10 + pulse * 0.06})`;
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.72 + pulse * 0.22})`;
        ctx.lineWidth = 5;
        ctx.setLineDash([16, 10]);
        ctx.lineDashOffset = -elapsed * 32;
        ctx.beginPath();
        ctx.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();

    if (onFrameCb) {
      const anchors = {};
      for (const lm of LANDMARKS) {
        const pt = worldToScreen(lm.anchorX, lm.anchorY);
        anchors[lm.id] = {
          x: Math.round(Math.max(96, Math.min(w - 96, pt.x))),
          y: Math.round(Math.max(76, Math.min(h - 68, pt.y)))
        };
      }
      onFrameCb(anchors);
    }
  }

  return {
    start(onFrame) {
      onFrameCb = onFrame || null;
      bindEvents();
      resize();
      if (raf) return;
      lastNow = null;
      const tick = now => {
        raf = requestAnimationFrame(tick);
        const dt = lastNow == null ? 0.016 : Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
        lastNow = now;
        renderFrame(dt);
      };
      raf = requestAnimationFrame(tick);
    },
    stop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    },
    resize,
    setBadges() {},
    setMyCar() {},
    setHover(id) { hoveredId = id; },
    dispose() { this.stop(); }
  };
}
