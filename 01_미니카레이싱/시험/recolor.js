// 코발트 블루 뚜껑 몸통 픽셀만 지정 색(무채색 포함)으로 치환. construct.html · arena.html 공용
// http/https에선 canvas 픽셀 치환(하부·바퀴·롤러·유리창 유지), file://(보안 제약)에선 fallback CSS 필터로 폴백
(function () {
  const raw = new Map(), urls = new Map();
  function hexToHsl(hx) {
    const s = (hx || '#2f7cf6').replace('#', '');
    const r = parseInt(s.slice(0, 2), 16) / 255, g = parseInt(s.slice(2, 4), 16) / 255, b = parseInt(s.slice(4, 6), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
    return [h, sat, l];
  }
  function h2r(p, q, t) {
    t = ((t % 1) + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  }
  function recolorData(d, hex) {
    const [th, ts, tl] = hexToHsl(hex);
    const loSpan = tl > 0.85 ? Math.max(0.34, Math.min(tl * 0.65, 0.28)) : (tl > 0.25 ? Math.min(tl * 0.65, 0.28) : tl * 0.55);
    const hiSpan = tl < 0.22 ? Math.max(0.22, (1 - tl) * 0.80) : (tl < 0.75 ? Math.min((1 - tl) * 0.80, 0.32) : (1 - tl) * 0.50);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const br = b - r, bg = b - g;
      if (br <= 38 || bg <= 12) continue;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const sat = mx ? (mx - mn) / mx : 0;
      if (sat <= 0.32) continue;
      const w = Math.min(1, (br - 38) / 28) * Math.min(1, (bg - 12) / 18) * Math.min(1, (sat - 0.32) / 0.22) * Math.min(1, Math.max(0, (g - r + 25) / 30));
      if (w <= 0) continue;
      const srcL = (mx + mn) / 510, rel = (srcL - 0.48) / 0.30;
      const newL = Math.min(0.98, Math.max(0.04, tl + rel * (rel < 0 ? loSpan : hiSpan)));
      const newS = ts * (rel > 0.4 ? Math.max(0.65, 1 - (rel - 0.4) * 0.25) : 1);
      let nr, ng, nb;
      if (newS === 0) { nr = ng = nb = newL * 255; }
      else {
        const q = newL < 0.5 ? newL * (1 + newS) : newL + newS - newL * newS, p = 2 * newL - q;
        nr = h2r(p, q, th + 1 / 3) * 255; ng = h2r(p, q, th) * 255; nb = h2r(p, q, th - 1 / 3) * 255;
      }
      d[i] = Math.round(r * (1 - w) + nr * w);
      d[i + 1] = Math.round(g * (1 - w) + ng * w);
      d[i + 2] = Math.round(b * (1 - w) + nb * w);
    }
  }
  function load(src) {
    if (!raw.has(src)) raw.set(src, new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    }));
    return raw.get(src);
  }
  function makeUrl(im, hex) {
    const cv = document.createElement('canvas');
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const cx = cv.getContext('2d');
    cx.drawImage(im, 0, 0);
    const id = cx.getImageData(0, 0, cv.width, cv.height);
    recolorData(id.data, hex);
    cx.putImageData(id, 0, 0);
    return cv.toDataURL();
  }
  const pending = new Set();
  function apply(el, src, hex, fallbackFilter) {
    const key = src + '|' + (hex || '');
    el.dataset.rcKey = key;
    if (urls.has(key)) { el.src = urls.get(key); el.style.filter = 'none'; return; }
    el.src = src;
    const job = load(src).then(im => {
      let url = urls.get(key);
      if (!url) {
        try { url = makeUrl(im, hex); urls.set(key, url); }
        catch { if (el.dataset.rcKey === key && fallbackFilter) el.style.filter = fallbackFilter; return; }
      }
      if (el.dataset.rcKey === key) { el.src = url; el.style.filter = 'none'; }
    }).catch(() => {}).finally(() => pending.delete(job));
    pending.add(job);
  }
  window.RECOLOR = { apply, recolorData, ready: () => Promise.all([...pending]) };
})();
