// 다크 판타지 목판화/철제 각인풍 벡터 아이콘 (둥글고 귀여운 이모지 대신 날카로운 고딕 선화 + 바랜 황동/핏빛 톤)
(function () {
  const ICONS = {
    // 무기·전투
    "⚔": "<path d=\"M4 4L16 16M20 4L8 16M13 19L19 13M11 19L5 13M16 16L20 20M8 16L4 20\" />",
    "🗡": "<path d=\"M19 3L9 13L7 11L4 14L6 16L3 19L5 21L8 18L10 20L13 17L11 15L21 5Z\" />",
    "🏹": "<path d=\"M5 19L19 5M14 5H19V10M4 11L13 20M5 12C8 9 12 10 14 14\" />",
    "👊": "<path d=\"M6 12V7H9V11M9 6V4H12V11M12 5V4H15V11M15 7V6H18V14L15 20H8L5 15V11H8\" />",
    // 방어·보호막·가시·태세
    "🛡": "<path d=\"M12 2L20 5V12L12 22L4 12V5Z\" /><path d=\"M12 2V22M4 9H20\" />",
    "🛑": "<path d=\"M12 2L20 5V12L12 22L4 12V5Z\" /><path d=\"M9 7L12 11L15 7M9 14L12 18L15 14\" />",
    "⚖": "<path d=\"M12 3V21M6 21H18M4 7H20M4 7L2 14H8L6 7M20 7L16 14H22L18 7\" />",
    // 불씨·번개·폭발·별빛
    "🔥": "<path d=\"M12 2L15 8L19 6L17 13L20 15L15 21H9L4 15L7 13L5 7L9 9Z\" /><path d=\"M12 12L14 16L12 19L10 16Z\" />",
    "☄": "<path d=\"M19 3L11 11M14 3L9 8M21 8L15 14\" /><polygon points=\"9,11 13,13 11,19 5,17\" />",
    "⚡": "<polygon points=\"13,2 4,13 11,13 9,22 20,10 13,10\" />",
    "💥": "<path d=\"M12 2L14 8L20 5L16 11L22 14L15 15L17 21L12 17L7 21L9 15L2 14L8 11L4 5L10 8Z\" />",
    "✨": "<polygon points=\"12,2 14,10 22,12 14,14 12,22 10,14 2,12 10,10\" />",
    "🌟": "<polygon points=\"12,2 14.5,9.5 22,12 14.5,14.5 12,22 9.5,14.5 2,12 9.5,9.5\" /><path d=\"M5 5L8 8M19 5L16 8M5 19L8 16M19 19L16 16\" />",
    // 죽음·경고·피·저주·독
    "☠": "<polygon points=\"7,4 17,4 20,9 18,16 15,16 15,20 9,20 9,16 6,16 4,9\" /><path d=\"M8 10H10V12H8ZM14 10H16V12H14ZM11 15L12 13L13 15M11 20V17M13 20V17\" />",
    "💀": "<polygon points=\"7,4 17,4 20,9 18,16 15,16 15,20 9,20 9,16 6,16 4,9\" /><path d=\"M8 10H10V12H8ZM14 10H16V12H14ZM11 15L12 13L13 15M11 20V17M13 20V17\" />",
    "🪦": "<path d=\"M5 21V9L12 3L19 9V21M3 21H21M12 8V16M9 11H15\" />",
    "⚠": "<polygon points=\"12,3 22,20 2,20\" /><path d=\"M12 9V14M12 17V18\" />",
    "❗": "<path d=\"M12 3L21 12L12 21L3 12Z\" /><path d=\"M12 8V13M12 16V17\" />",
    "🩸": "<polygon points=\"12,2 18,13 15,20 9,20 6,13\" /><path d=\"M12 7V15\" />",
    "💢": "<path d=\"M4 4L10 10M20 4L14 10M4 20L10 14M20 20L14 14M12 3V7M12 17V21M3 12H7M17 12H21\" />",
    "🧪": "<path d=\"M9 3H15M10 3V9L4 20H20L14 9V3M7 15H17\" />",
    "☣": "<path d=\"M9 3H15M10 3V9L4 20H20L14 9V3M7 15H17\" />",
    "🦠": "<polygon points=\"12,4 18,8 18,16 12,20 6,16 6,8\" /><path d=\"M12 1V4M12 20V23M2 12H6M18 12H22\" />",
    "🔮": "<polygon points=\"12,2 20,9 12,22 4,9\" /><path d=\"M4 9H20M12 2L8 9L12 22L16 9Z\" />",
    // 회복·샘·약초·바람·상태이상
    "🍀": "<path d=\"M12 3V21M7 8L12 3L17 8M5 13H19M8 17L12 21L16 17\" />",
    "💚": "<path d=\"M9 3H15V9H21V15H15V21H9V15H3V9H9Z\" />",
    "💧": "<polygon points=\"12,2 18,13 15,20 9,20 6,13\" />",
    "💨": "<path d=\"M3 9H16L19 6M2 14H19L21 16M5 19H14\" />",
    "🌀": "<path d=\"M3 9H16L19 6M2 14H19L21 16M5 19H14\" />",
    "😮‍💨": "<path d=\"M3 9H16L19 6M2 14H19L21 16M5 19H14\" />",
    "😮": "<path d=\"M3 9H16L19 6M2 14H19L21 16M5 19H14\" />",
    "😵": "<polygon points=\"12,3 21,12 12,21 3,12\" /><path d=\"M9 9L15 15M15 9L9 15\" />",
    "🙈": "<path d=\"M2 12L7 7H17L22 12L17 17H7Z\" /><path d=\"M4 4L20 20\" />",
    "👁": "<path d=\"M2 12L7 7H17L22 12L17 17H7Z\" /><polygon points=\"12,9 15,12 12,15 9,12\" />",
    // 장비·전리품·골드·탐험·거점·UI
    "🎁": "<path d=\"M3 9H21V20H3Z\" /><path d=\"M4 9L6 5H18L20 9M9 9V20M15 9V20M11 13H13V16H11Z\" />",
    "🎒": "<path d=\"M5 8H19V21H5Z\" /><path d=\"M8 8V4H16V8M5 13H19M11 13V16H13V13\" />",
    "💰": "<polygon points=\"12,3 20,8 20,16 12,21 4,16 4,8\" /><path d=\"M12 7V17M9 10H15M9 14H15\" />",
    "📜": "<path d=\"M6 3H19V17H16V21H5V7H6Z\" /><path d=\"M9 8H16M9 12H15M5 17H16\" />",
    "🏆": "<path d=\"M5 3H19V10L12 15L5 10Z\" /><path d=\"M5 6H2V10L5 11M19 6H22V10L19 11M12 15V21M8 21H16\" />",
    "🧭": "<polygon points=\"12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9\" /><path d=\"M12 2V22M2 12H22\" />",
    "📍": "<polygon points=\"12,2 17,9 12,22 7,9\" /><path d=\"M12 7V11\" />",
    "🕯": "<path d=\"M9 11H15V21H9Z\" /><polygon points=\"12,2 15,7 12,10 9,7\" /><path d=\"M6 21H18\" />",
    "📖": "<path d=\"M3 4H11L12 6L13 4H21V19H13L12 21L11 19H3Z\" /><path d=\"M12 6V21\" />",
    "🏪": "<path d=\"M3 8L5 4H19L21 8V20H3Z\" /><path d=\"M3 8H21M9 20V13H15V20\" />",
    "🛏": "<path d=\"M2 19V10H22V19M5 10V6H12V10M2 16H22\" />",
    "🛌": "<path d=\"M3 20L12 4L21 20M2 20H22M9 20L12 14L15 20\" />",
    "⛪": "<path d=\"M12 2V9M9 5H15M5 21V10L12 6L19 10V21M10 21V15H14V21\" />",
    "⚙": "<polygon points=\"12,3 15,5 19,5 19,9 21,12 19,15 19,19 15,19 12,21 9,19 5,19 5,15 3,12 5,9 5,5 9,5\" /><polygon points=\"12,8 16,12 12,16 8,12\" />",
    "🔊": "<path d=\"M3 9H7L13 4V20L7 15H3Z\" /><path d=\"M17 8L19 12L17 16M20 5L22 12L20 19\" />",
    "🔇": "<path d=\"M3 9H7L13 4V20L7 15H3Z\" /><path d=\"M16 9L22 15M22 9L16 15\" />",
    "🪤": "<path d=\"M3 16L6 8L9 14L12 8L15 14L18 8L21 16M3 18H21\" />",
    "🔒": "<path d=\"M5 11H19V21H5Z\" /><path d=\"M8 11V6L12 3L16 6V11\" />",
    "🔓": "<path d=\"M5 11H19V21H5Z\" /><path d=\"M8 11V6L12 3L16 6\" />",
    "⬆": "<path d=\"M12 20V4M6 10L12 4L18 10\" />",
    "✔": "<path d=\"M4 12L9 17L20 6\" />",
    "✓": "<path d=\"M4 12L9 17L20 6\" />",
    "🎲": "<polygon points=\"12,2 21,7 21,17 12,22 3,17 3,7\" /><path d=\"M12 2V12M21 7L12 12L3 7M12 12V22\" />",
    "🏁": "<path d=\"M5 21V3M5 4H19L16 9L19 14H5\" />",
    "🏃": "<path d=\"M4 18L11 11L9 6L15 4M11 11L17 14L15 20M6 12H10\" />",
    "❔": "<polygon points=\"12,2 22,12 12,22 2,12\" /><path d=\"M10 9L12 7L14 9L12 12V14M12 17V18\" />",
    "💤": "<path d=\"M4 6H11L4 13H11M13 11H20L13 18H20\" />",
    "🪨": "<polygon points=\"12,2 20,8 18,20 6,20 4,9\" /><path d=\"M12 2L10 12L18 20\" />",
    "🫧": "<polygon points=\"8,10 13,13 11,19 5,18 4,13\" /><polygon points=\"17,5 20,8 18,11 15,9\" />",
    // 폴백 몬스터 이모지까지 전부 목판화 각인으로 치환
    "🟢": "<polygon points=\"12,4 19,11 17,19 7,19 5,11\" />",
    "👺": "<polygon points=\"12,3 20,9 17,20 7,20 4,9\" /><path d=\"M8 10L11 12M16 10L13 12\" />",
    "👾": "<polygon points=\"12,3 20,9 17,20 7,20 4,9\" />",
    "👿": "<polygon points=\"4,4 9,8 15,8 20,4 18,19 12,22 6,19\" /><path d=\"M8 12L11 14M16 12L13 14\" />",
  };
  // 바랜 황동·핏빛·무쇠·이끼 톤 (원색 캔디 느낌 제거, 다크 판타지 수묵 분위기에 통일)
  const TINT = {
    "🔥": "ic-fire", "☄": "ic-fire", "💥": "ic-fire",
    "⚡": "ic-spark", "✨": "ic-gold", "🔮": "ic-soul",
    "🩸": "ic-blood", "💢": "ic-blood", "⚠": "ic-blood", "❗": "ic-blood", "☠": "ic-blood", "💀": "ic-blood",
    "🛡": "ic-def", "🛑": "ic-def", "💧": "ic-def",
    "🧪": "ic-pois", "☣": "ic-pois", "🦠": "ic-pois", "🍀": "ic-heal", "💚": "ic-heal",
    "💰": "ic-gold", "🏆": "ic-gold", "🌟": "ic-gold", "🎁": "ic-gold", "📍": "ic-gold", "🕯": "ic-gold", "🎲": "ic-gold", "⚖": "ic-gold", "⚔": "ic-gold",
  };
  const KEYS = Object.keys(ICONS).sort((a, b) => b.length - a.length);
  const RE = new RegExp('(' + KEYS.join('|') + ')️?', 'g');
  const svg = k => {
    const i = document.createElement('i');
    i.className = 'ic' + (TINT[k] ? ' ' + TINT[k] : '');
    i.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="square" stroke-linejoin="miter">' + ICONS[k] + '</svg>';
    return i;
  };
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, TITLE: 1 };
  function walk(root) {
    if (root.nodeType === 3) return fix(root);
    if (root.nodeType !== 1 || SKIP[root.tagName] || root.id === 'eico' || (root.classList && root.classList.contains('pi'))) return;
    for (const c of Array.from(root.childNodes)) walk(c);
  }
  function fix(n) {
    const p = n.parentNode; if (!p || SKIP[p.tagName] || p.id === 'eico' || (p.classList && p.classList.contains('pi'))) return;
    const t = n.nodeValue; RE.lastIndex = 0; if (!RE.test(t)) return; RE.lastIndex = 0;
    const f = document.createDocumentFragment(); let last = 0, m;
    while ((m = RE.exec(t))) {
      if (m.index > last) f.appendChild(document.createTextNode(t.slice(last, m.index)));
      f.appendChild(svg(m[1]));
      last = m.index + m[0].length;
    }
    if (last < t.length) f.appendChild(document.createTextNode(t.slice(last)));
    p.replaceChild(f, n);
  }
  let busy = false;
  const ob = new MutationObserver(ms => { if (busy) return; busy = true; try { for (const m of ms) { if (m.type === 'characterData') walk(m.target); else m.addedNodes.forEach(walk); } } finally { busy = false; } });
  const start = () => { walk(document.body); ob.observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.IconMap = ICONS;
})();
