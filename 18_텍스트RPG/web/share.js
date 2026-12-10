// 묘비 공유 카드: Share.card(grave) → PNG Blob(1080x1350), Share.send(grave) → 'shared'|'downloaded'|'copied'|'cancelled'
// grave 칸은 game.js rebirth()의 묘비 기록과 같다. 칸이 없으면(옛 기록) 그 줄을 뺀다.
(function () {
  const W = 1080, H = 1350, URL_TXT = 'text-rpg-6cc07.web.app';
  const SERIF = '"Gowun Batang","Noto Serif KR",Georgia,serif', SANS = '"Pretendard Variable","Pretendard",system-ui,-apple-system,"Malgun Gothic",sans-serif';
  const num = v => typeof v === 'number' && isFinite(v);
  const str = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

  const cssVar = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim() || d;

  // 공백 단위로 줄바꿈(한글은 단어 중간을 끊지 않는다). 한 단어가 칸보다 길면 글자 단위로 끊고, maxLines를 넘으면 말줄임
  function wrap(ctx, text, maxW, maxLines) {
    const lines = []; let cur = '';
    const push = () => { if (cur) lines.push(cur); cur = ''; };
    for (const word of text.split(' ')) {
      if (!word) continue;
      const t = cur ? cur + ' ' + word : word;
      if (ctx.measureText(t).width <= maxW) { cur = t; continue; }
      push();
      if (ctx.measureText(word).width <= maxW) { cur = word; continue; }
      for (const ch of word) { // 긴 단어: 글자 단위
        if (cur && ctx.measureText(cur + ch).width > maxW) push();
        cur += ch;
      }
    }
    push();
    if (lines.length > maxLines) {
      lines.length = maxLines;
      let l = lines[maxLines - 1];
      while (l && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1);
      lines[maxLines - 1] = l + '…';
    }
    return lines;
  }

  const causeText = g => g.retire ? '스스로 길을 마쳤다'
    : [str(g.ground) && str(g.ground) + '에서', str(g.by) && str(g.by) + '에게', (str(g.how) ? str(g.how) + ' ' : '') + '당했다'].filter(Boolean).join(' ');

  // 글로 보낼 때도 쓴다(클립보드·공유 문구)
  function shareText(g) {
    const who = str(g.name) || '무명', race = str(g.race);
    const bits = [who + (race ? '(' + race + ')' : '') + (num(g.L) ? ' Lv.' + g.L : '') + ' — ' + causeText(g)];
    if (num(g.kills)) bits.push('처치 ' + g.kills);
    return bits.join(' · ') + '\n잿불에 묘비가 하나 늘었다. https://' + URL_TXT;
  }

  async function card(g) {
    g = g || {};
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const bg = cssVar('--bg', '#14110f'), panel = cssVar('--panel', '#201a17'), line = cssVar('--line', '#3a2f28'),
      text = cssVar('--text', '#e6dccb'), dim = cssVar('--dim', '#9a8d7c'), accent = cssVar('--accent', '#c9a45c');
    const red = '#c9705c';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const font = (px, fam, wt) => { c.font = (wt || 400) + ' ' + px + 'px ' + fam; };
    const spaced = (px, s) => { if ('letterSpacing' in c) c.letterSpacing = px + 'px'; if (s) s(); if ('letterSpacing' in c) c.letterSpacing = '0px'; };

    // 배경 + 바깥 테두리
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const glow = c.createRadialGradient(W / 2, 560, 60, W / 2, 560, 760);
    glow.addColorStop(0, 'rgba(201,164,92,.16)'); glow.addColorStop(1, 'rgba(201,164,92,0)');
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.strokeStyle = line; c.lineWidth = 3; c.strokeRect(36, 36, W - 72, H - 72);

    // 묘비(아치형)
    const L = 170, R = W - 170, T = 110, B = 1070, rad = (R - L) / 2;
    c.beginPath(); c.moveTo(L, B); c.lineTo(L, T + rad); c.arc(W / 2, T + rad, rad, Math.PI, 0); c.lineTo(R, B); c.closePath();
    c.fillStyle = panel; c.fill(); c.strokeStyle = accent; c.lineWidth = 4; c.stroke();
    c.strokeStyle = line; c.lineWidth = 2; c.beginPath(); c.moveTo(L + 22, B - 22); c.lineTo(L + 22, T + rad); c.arc(W / 2, T + rad, rad - 22, Math.PI, 0); c.lineTo(R - 22, B - 22); c.stroke();
    const maxW = R - L - 130; // 글이 들어갈 폭(안쪽 테두리와 여백)

    // 머리글 + 십자 장식
    c.strokeStyle = red; c.lineWidth = 6; c.beginPath(); c.moveTo(W / 2, 250); c.lineTo(W / 2, 330); c.moveTo(W / 2 - 24, 276); c.lineTo(W / 2 + 24, 276); c.stroke();
    font(34, SANS, 400); c.fillStyle = red;
    spaced(5, () => c.fillText(g.retire ? '길을 마치다' : '여기 잠들다', W / 2, 400));

    // 이름: 한 줄로 들어갈 때까지 줄이고, 그래도 안 되면 두 줄
    const name = str(g.name) || '무명';
    let px = 96, nameLines;
    for (; px >= 56; px -= 4) { font(px, SERIF, 700); nameLines = wrap(c, name, maxW, 2); if (nameLines.length === 1) break; }
    if (px < 56) { px = 56; font(px, SERIF, 700); nameLines = wrap(c, name, maxW, 2); }
    let y = 400 + 30 + px;
    c.fillStyle = accent;
    nameLines.forEach((l, i) => { c.fillText(l, W / 2, y + i * Math.round(px * 1.2)); });
    y += (nameLines.length - 1) * Math.round(px * 1.2);

    // 종족 · 레벨 (있는 것만)
    const sub = [str(g.race), num(g.L) ? 'Lv.' + g.L : ''].filter(Boolean).join(' · ');
    if (sub) { y += 62; font(40, SANS, 400); c.fillStyle = text; c.fillText(sub, W / 2, y); }

    // 구분선
    y += 48; c.strokeStyle = line; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 120, y); c.lineTo(W / 2 + 120, y); c.stroke();

    // 죽은 까닭: 길면 글자를 줄여 넣고, 그래도 넘치면 말줄임. 기록 칸(또는 묘비 바닥) 위까지만 쓴다
    const stats = [['처치', g.kills], ['행동', g.acts], ['도망', g.fled]].filter(s => num(s[1]) && (s[0] !== '도망' || s[1] > 0));
    const limit = stats.length ? B - 180 : B - 70;
    y += 36;
    let cs = [40, 58], cause;
    for (const sz of [[40, 58], [36, 52], [32, 46]]) {
      cs = sz; font(sz[0], SERIF, 400);
      const n = Math.max(1, Math.floor((limit - (y + 40)) / sz[1]) + 1);
      cause = wrap(c, causeText(g), maxW, 99);
      if (cause.length <= n) break;
      if (sz[0] === 32) cause = wrap(c, causeText(g), maxW, n);
    }
    c.fillStyle = text;
    cause.forEach((l, i) => c.fillText(l, W / 2, y + 40 + i * cs[1]));
    y += 40 + (cause.length - 1) * cs[1];

    // 마지막 일격: 있고 자리가 남을 때만
    if (num(g.dmg) && g.dmg > 0 && y + 56 <= limit) {
      y += 56; font(30, SANS, 400); c.fillStyle = dim;
      c.fillText(wrap(c, '마지막 일격 ' + g.dmg + (num(g.hpBefore) && g.hpBefore > 0 ? ', 체력 ' + g.hpBefore + '에서' : ''), maxW, 1)[0], W / 2, y);
    }

    // 기록 칸: 처치·행동·도망 (있는 것만, 묘비 아래쪽에 가로로)
    if (stats.length) {
      const cw = maxW / stats.length, sy = B - 110;
      stats.forEach((s, i) => {
        const cx = L + 65 + cw * (i + 0.5);
        font(52, SERIF, 700); c.fillStyle = accent; c.fillText(String(s[1]), cx, sy);
        font(26, SANS, 400); c.fillStyle = dim; spaced(3, () => c.fillText(s[0], cx, sy + 40));
      });
    }

    // 바닥
    font(64, SERIF, 700); c.fillStyle = accent; spaced(14, () => c.fillText('잿불', W / 2 + 7, 1190));
    font(28, SANS, 400); c.fillStyle = dim; c.fillText(URL_TXT, W / 2, 1245);

    return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('PNG 만들기 실패')), 'image/png'));
  }

  async function send(g) {
    const blob = await card(g), text = shareText(g);
    const file = new File([blob], 'jaetbul-grave.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; /* 그 밖의 오류는 내려받기로 */ }
    }
    try {
      const a = document.createElement('a'), u = URL.createObjectURL(blob);
      a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 10000);
      return 'downloaded';
    } catch (e) { /* 내려받기도 안 되면 글만 복사 */ }
    await navigator.clipboard.writeText(text);
    return 'copied';
  }

  window.Share = { card, send, text: shareText };
})();
