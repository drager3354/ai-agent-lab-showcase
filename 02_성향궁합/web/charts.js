/* 결맵(GyeolMap) 정밀 SVG 차트 렌더러 & 고해상도 PNG 결과 카드 생성기 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GyeolCharts = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var AXES = ['D', 'I', 'S', 'C'];
  var AXIS_KR = { D: '주도(D)', I: '사교(I)', S: '안정(S)', C: '신중(C)' };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function segToY(seg, padTop, plotH) {
    /* seg 7 -> top, seg 1 -> bottom */
    return padTop + ((7 - seg) / 6) * plotH;
  }

  /* 1. 개별 풀사이즈 프로파일 차트 (세련된 에디토리얼 스타일: 정렬된 Y축 + 은은한 그라데이션 + 깔끔한 단색 점) */
  function renderSingleProfileChart(seg, color, tintBg, uid) {
    var w = 336, h = 186;
    var padL = 30, padR = 22, padT = 18, padB = 32;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var xs = AXES.map(function (_, i) { return padL + (plotW / 3) * i; });
    var bottomY = padT + plotH;
    var gid = 'grad_' + (uid || 'g');

    var pts = AXES.map(function (ax, i) {
      return { ax: ax, v: seg[ax], x: xs[i], y: segToY(seg[ax], padT, plotH) };
    });

    var parts = [];
    parts.push('<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.16"/>' +
      '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.01"/>' +
      '</linearGradient></defs>');

    for (var lv = 1; lv <= 7; lv++) {
      var y = segToY(lv, padT, plotH);
      var isMid = lv === 4;
      parts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + (isMid ? '#E05A47' : '#EDF2F7') + '" stroke-width="' + (isMid ? '1.3' : '1') + '"' + (isMid ? ' stroke-dasharray="4 3"' : '') + '/>');
      parts.push('<text x="20" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" font-weight="' + (isMid ? '800' : '500') + '" fill="' + (isMid ? '#E05A47' : '#94A3B8') + '">' + lv + '</text>');
    }

    var area = 'M ' + pts[0].x.toFixed(1) + ',' + bottomY.toFixed(1) + ' ' +
      pts.map(function (p) { return 'L ' + p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') +
      ' L ' + pts[3].x.toFixed(1) + ',' + bottomY.toFixed(1) + ' Z';
    parts.push('<path d="' + area + '" fill="url(#' + gid + ')"/>');

    var poly = pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
    parts.push('<polyline fill="none" stroke="' + color + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="' + poly + '"/>');

    pts.forEach(function (p) {
      parts.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.8" fill="' + color + '" stroke="#FFFFFF" stroke-width="2.2"/>');
      parts.push('<text x="' + p.x.toFixed(1) + '" y="' + (h - 9) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">' + AXIS_KR[p.ax] + '</text>');
    });

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="overlay-svg" role="img" aria-label="프로파일 그래프">' + parts.join('') + '</svg>';
  }

  /* 2. 공적(I) ↔ 사적(II) 자아 오버레이 차트 (스카이 블루 + 인디고, 정렬된 Y축, 절제된 변화 표기) */
  function renderShiftChart(g1, g2) {
    var w = 336, h = 204;
    var padL = 30, padR = 22, padT = 24, padB = 32;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var xs = AXES.map(function (_, i) { return padL + (plotW / 3) * i; });

    var parts = [];
    for (var lv = 1; lv <= 7; lv++) {
      var y = segToY(lv, padT, plotH);
      var isMid = lv === 4;
      parts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + (isMid ? '#E05A47' : '#EDF2F7') + '" stroke-width="' + (isMid ? '1.3' : '1') + '"' + (isMid ? ' stroke-dasharray="4 3"' : '') + '/>');
      parts.push('<text x="20" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" font-weight="' + (isMid ? '800' : '500') + '" fill="' + (isMid ? '#E05A47' : '#94A3B8') + '">' + lv + '</text>');
    }

    /* 축별 변화 보조선 */
    AXES.forEach(function (ax, i) {
      var y1 = segToY(g1[ax], padT, plotH);
      var y2 = segToY(g2[ax], padT, plotH);
      var delta = g2[ax] - g1[ax];
      if (delta !== 0) {
        var topY = Math.min(y1, y2);
        var barH = Math.abs(y2 - y1);
        parts.push('<rect x="' + (xs[i] - 3.5).toFixed(1) + '" y="' + topY.toFixed(1) + '" width="7" height="' + barH.toFixed(1) + '" rx="3.5" fill="' + (delta > 0 ? '#E0E7FF' : '#E0F2FE') + '"/>');
      }
    });

    /* 공적(점선 스카이 블루) & 사적(실선 인디고) */
    var poly1 = AXES.map(function (ax, i) { return xs[i].toFixed(1) + ',' + segToY(g1[ax], padT, plotH).toFixed(1); }).join(' ');
    parts.push('<polyline fill="none" stroke="#0284C7" stroke-width="2.2" stroke-dasharray="5 3.5" stroke-linejoin="round" points="' + poly1 + '"/>');

    var poly2 = AXES.map(function (ax, i) { return xs[i].toFixed(1) + ',' + segToY(g2[ax], padT, plotH).toFixed(1); }).join(' ');
    parts.push('<polyline fill="none" stroke="#6366F1" stroke-width="2.4" stroke-linejoin="round" points="' + poly2 + '"/>');

    AXES.forEach(function (ax, i) {
      var x = xs[i];
      var y1 = segToY(g1[ax], padT, plotH);
      var y2 = segToY(g2[ax], padT, plotH);
      var delta = g2[ax] - g1[ax];
      parts.push('<circle cx="' + x.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="4.4" fill="#FFFFFF" stroke="#0284C7" stroke-width="2.2"/>');
      parts.push('<circle cx="' + x.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="4.4" fill="#6366F1" stroke="#FFFFFF" stroke-width="1.8"/>');
      if (delta !== 0) {
        var labelY = Math.min(y1, y2) - 10;
        if (labelY < 11) labelY = Math.max(y1, y2) + 16;
        var sign = delta > 0 ? '+' + delta : String(delta);
        var txtCol = delta > 0 ? '#4F46E5' : '#0284C7';
        parts.push('<text x="' + x.toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + txtCol + '">' + sign + '</text>');
      }
      parts.push('<text x="' + x.toFixed(1) + '" y="' + (h - 9) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">' + AXIS_KR[ax] + '</text>');
    });

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="overlay-svg" role="img" aria-label="공적 사적 자아 이동 차트">' + parts.join('') + '</svg>';
  }

  /* 3. 최대 4인 그룹 중첩 & 격차 맵 SVG 차트 */
  function renderGroupChart(members, mode, callouts) {
    var segKey = mode === 'g1' ? 'seg_g1' : mode === 'g2' ? 'seg_g2' : 'seg_g3';
    var w = 340, h = 232;
    var padL = 32, padR = 24, padT = 24, padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var xs = AXES.map(function (_, i) { return padL + (plotW / 3) * i; });

    var parts = [];
    for (var lv = 1; lv <= 7; lv++) {
      var y = segToY(lv, padT, plotH);
      var isMid = lv === 4;
      parts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + (isMid ? '#E05A47' : '#E2E8F0') + '" stroke-width="' + (isMid ? '1.4' : '1') + '"' + (isMid ? ' stroke-dasharray="4 3"' : '') + '/>');
      parts.push('<text x="22" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" font-weight="' + (isMid ? '700' : '400') + '" fill="' + (isMid ? '#E05A47' : '#94A3B8') + '">' + lv + '</text>');
    }

    var dashes = ['', '5 3', '2 2.5', '8 3 2 3'];
    members.forEach(function (m, idx) {
      var seg = m[segKey] || m.seg_g3;
      var col = m.member_color || '#0284C7';
      var dash = dashes[idx % dashes.length];
      var poly = AXES.map(function (ax, i) { return xs[i].toFixed(1) + ',' + segToY(seg[ax], padT, plotH).toFixed(1); }).join(' ');
      parts.push('<polyline fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' points="' + poly + '"/>');
    });

    /* 마커: 겹침 시 미세 오프셋으로 모든 참여자 점 식별 가능하게 */
    members.forEach(function (m, idx) {
      var seg = m[segKey] || m.seg_g3;
      var col = m.member_color || '#0284C7';
      var dx = (idx - (members.length - 1) / 2) * 2.2;
      AXES.forEach(function (ax, i) {
        var cx = xs[i] + dx;
        var cy = segToY(seg[ax], padT, plotH);
        if (idx % 2 === 0) {
          parts.push('<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4.5" fill="#FFFFFF" stroke="' + col + '" stroke-width="2.3"/>');
        } else {
          parts.push('<rect x="' + (cx - 3.8).toFixed(1) + '" y="' + (cy - 3.8).toFixed(1) + '" width="7.6" height="7.6" rx="1.4" fill="' + col + '"/>');
        }
      });
    });

    /* 자동 콜아웃 배지 (전 탭 지원 · 직관 한글 표기 · 2개 이상 시 겹침 방지) */
    if (Array.isArray(callouts) && callouts.length > 0) {
      var placed = [];
      callouts.slice(0, 3).forEach(function (co) {
        var axIdx = AXES.indexOf(co.axis);
        if (axIdx < 0) return;
        var cx = xs[axIdx];
        var cy = segToY(co.y, padT, plotH);
        var boxW = Math.min(134, co.label.length * 7.8 + 16);
        var bx = Math.max(padL, Math.min(w - padR - boxW, cx - boxW / 2));
        var by = co.y >= 6 ? cy - 22 : co.y <= 2 ? cy + 8 : cy - 9;
        for (var pi = 0; pi < placed.length; pi++) {
          var prev = placed[pi];
          var overlapX = !(bx + boxW + 4 < prev.bx || bx > prev.bx + prev.bw + 4);
          var overlapY = Math.abs(by - prev.by) < 19;
          if (overlapX && overlapY) {
            by = by > padT + plotH / 2 ? by - 21 : by + 21;
          }
        }
        by = Math.max(4, Math.min(h - 42, by));
        placed.push({ bx: bx, bw: boxW, by: by });
        var fill = co.tone === 'gap' ? '#FFFBEB' : co.tone === 'low' ? '#FFF1F2' : '#EFF6FF';
        var stroke = co.tone === 'gap' ? '#F59E0B' : co.tone === 'low' ? '#FDA4AF' : '#93C5FD';
        var txtCol = co.tone === 'gap' ? '#B45309' : co.tone === 'low' ? '#BE123C' : '#1D4ED8';
        parts.push('<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + boxW.toFixed(1) + '" height="17" rx="8.5" fill="' + fill + '" stroke="' + stroke + '" stroke-width="0.9"/>');
        parts.push('<text x="' + (bx + boxW / 2).toFixed(1) + '" y="' + (by + 11.5).toFixed(1) + '" text-anchor="middle" font-size="8.6" font-weight="700" fill="' + txtCol + '">' + esc(co.label) + '</text>');
      });
    }

    AXES.forEach(function (ax, i) {
      parts.push('<text x="' + xs[i].toFixed(1) + '" y="' + (h - 10) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">' + AXIS_KR[ax] + '</text>');
    });

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="overlay-svg" role="img" aria-label="그룹 중첩 프로파일 차트">' + parts.join('') + '</svg>';
  }

  /* 4. 내 결과 리포트 PNG 이미지 생성 (1080x1420 고해상도 캔버스) */
  function exportResultCardPng(record, profile) {
    var W = 1080, H = 1420;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    /* 배경 */
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    /* 상단 네이비 바 */
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, W, 14);

    /* 브랜드 + 날짜 */
    ctx.fillStyle = '#1E293B';
    ctx.font = '800 34px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillText('DISC 테스트', 64, 92);

    var rar = record.rarity;
    var topPillTxt = rar
      ? (rar.isRare ? (rar.badge + ' · 상위 ' + rar.pct + '%') : rar.ratioText)
      : ('통합 코드 · ' + record.code);
    ctx.fillStyle = (rar && rar.isRare) ? '#EEF2FF' : '#E0F2FE';
    roundRect(ctx, W - 384, 52, 320, 54, 27);
    ctx.fill();
    ctx.fillStyle = (rar && rar.isRare) ? '#4338CA' : '#0369A1';
    ctx.font = '700 22px Pretendard, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(topPillTxt, W - 224, 87);
    ctx.textAlign = 'left';

    /* 히어로 카드 */
    drawCard(ctx, 64, 134, W - 128, 300, 28);
    ctx.fillStyle = '#0284C7';
    ctx.font = '700 23px Pretendard, "Malgun Gothic", sans-serif';
    var heroMeta = record.nickname + '님의 DISC 리포트' + (rar ? ('  ·  ' + rar.ratioText) : ('  ·  코드 ' + record.code));
    ctx.fillText(heroMeta, 108, 198);

    ctx.fillStyle = '#1E293B';
    ctx.font = '800 54px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillText(profile.name + ' (' + record.primary_type + ')', 108, 272);

    ctx.fillStyle = '#475569';
    ctx.font = '500 26px Pretendard, "Malgun Gothic", sans-serif';
    wrapText(ctx, profile.tagline, 108, 332, W - 216, 38);

    /* 4축 배지 (웹 화면과 통일된 화이트·슬레이트 + 강점 스카이 블루 강조) */
    var axNames = { D: '주도 D', I: '사교 I', S: '안정 S', C: '신중 C' };
    AXES.forEach(function (ax, idx) {
      var bx = 108 + idx * 220;
      var val = record.seg_g3[ax];
      var isHigh = val >= 5;
      ctx.fillStyle = isHigh ? '#F0F9FF' : '#F8FAFC';
      roundRect(ctx, bx, 362, 200, 52, 14);
      ctx.fill();
      ctx.strokeStyle = isHigh ? '#7DD3FC' : '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = isHigh ? '#0284C7' : '#475569';
      ctx.font = '700 24px Pretendard, "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(axNames[ax] + ' · ' + val + '/7', bx + 100, 397);
    });
    ctx.textAlign = 'left';

    /* 공적↔사적 오버레이 차트 카드 */
    drawCard(ctx, 64, 462, W - 128, 490, 28);
    ctx.fillStyle = '#1E293B';
    ctx.font = '700 32px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillText('공적 자아(점선) ↔ 사적 자아(실선) 프로파일', 108, 524);

    var cx0 = 156, cy0 = 576, cw = W - 312, ch = 290;
    for (var lv = 1; lv <= 7; lv++) {
      var ly = cy0 + ((7 - lv) / 6) * ch;
      ctx.beginPath();
      ctx.setLineDash(lv === 4 ? [10, 8] : []);
      ctx.strokeStyle = lv === 4 ? '#E05A47' : '#E2E8F0';
      ctx.lineWidth = lv === 4 ? 3 : 1.5;
      ctx.moveTo(cx0, ly);
      ctx.lineTo(cx0 + cw, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = lv === 4 ? '#E05A47' : '#94A3B8';
      ctx.font = '700 22px Pretendard, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(lv), cx0 - 18, ly + 7);
    }
    ctx.textAlign = 'center';
    var xs = AXES.map(function (_, i) { return cx0 + (cw / 3) * i; });

    /* 공적 선 */
    ctx.beginPath();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 5;
    AXES.forEach(function (ax, i) {
      var y = cy0 + ((7 - record.seg_g1[ax]) / 6) * ch;
      if (i === 0) ctx.moveTo(xs[i], y); else ctx.lineTo(xs[i], y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    /* 사적 선 */
    ctx.beginPath();
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 5;
    AXES.forEach(function (ax, i) {
      var y = cy0 + ((7 - record.seg_g2[ax]) / 6) * ch;
      if (i === 0) ctx.moveTo(xs[i], y); else ctx.lineTo(xs[i], y);
    });
    ctx.stroke();

    AXES.forEach(function (ax, i) {
      var y1 = cy0 + ((7 - record.seg_g1[ax]) / 6) * ch;
      var y2 = cy0 + ((7 - record.seg_g2[ax]) / 6) * ch;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(xs[i], y1, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#6366F1';
      ctx.beginPath();
      ctx.arc(xs[i], y2, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.font = '700 26px Pretendard, "Malgun Gothic", sans-serif';
      ctx.fillText(AXIS_KR[ax], xs[i], cy0 + ch + 46);
    });
    ctx.textAlign = 'left';

    /* 핵심 강점 & 성장 과제 카드 */
    drawCard(ctx, 64, 980, W - 128, 340, 28);
    ctx.fillStyle = '#0284C7';
    ctx.font = '700 26px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillText('핵심 강점', 108, 1040);
    ctx.fillStyle = '#334155';
    ctx.font = '500 25px Pretendard, "Malgun Gothic", sans-serif';
    wrapText(ctx, profile.strengths, 108, 1082, W - 216, 36);

    ctx.fillStyle = '#D97706';
    ctx.font = '700 26px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillText('에너지 소모 지수 · ' + record.stress_gap_score + ' (' + record.stress_level + ')', 108, 1196);
    ctx.fillStyle = '#334155';
    ctx.font = '500 25px Pretendard, "Malgun Gothic", sans-serif';
    wrapText(ctx, profile.growthTip, 108, 1238, W - 216, 36);

    /* 하단 고지 */
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px Pretendard, "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DISC 테스트 · 4축 행동 이론 기반 자체 제작 (재미·참고용)', W / 2, H - 36);

    return canvas.toDataURL('image/png');
  }

  /* 4-B. 궁합 리포트 세로 1장 긴 PNG 이미지 생성 (1080px 폭 · 내용 기반 자동 높이) */
  function exportGroupCardPng(group, analysis, activePair, modeKey) {
    var W = 1080;
    var PAD = 56;
    var CW = W - PAD * 2;
    var IX = PAD + 40;
    var IW = CW - 80;
    var FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
    var members = group.members || [];
    var segKey = modeKey === 'g1' ? 'seg_g1' : modeKey === 'g2' ? 'seg_g2' : 'seg_g3';
    var modeLabel = modeKey === 'g1' ? '공적 자아' : modeKey === 'g2' ? '사적 자아' : '통합 유형';
    var callouts = (analysis.chartCalloutsByMode && analysis.chartCalloutsByMode[modeKey]) || analysis.chartCallouts || [];

    /* 1단계: 임시 캔버스로 각 블록 줄바꿈·높이 정확 측정 */
    var mCanvas = document.createElement('canvas');
    var mCtx = mCanvas.getContext('2d');

    mCtx.font = '500 24px ' + FONT;
    var summaryLines = activePair.summary ? getWrappedLines(mCtx, activePair.summary, IW - 48) : [];
    var summaryBoxH = summaryLines.length ? (summaryLines.length * 36 + 44) : 0;
    var heroH = 196 + (summaryBoxH ? summaryBoxH + 22 : 0);

    var chartCardH = 490;

    mCtx.font = '500 23px ' + FONT;
    var rowLayouts = (activePair.rows || []).map(function (row) {
      var lines = getWrappedLines(mCtx, row.text, IW - 48);
      var h = 76 + lines.length * 35 + 20;
      return { row: row, lines: lines, h: h };
    });
    var rowsCardH = 92 + rowLayouts.reduce(function (acc, x) { return acc + x.h + 16; }, 0) + 18;

    mCtx.font = '500 22px ' + FONT;
    var guideLayouts = (activePair.guides || []).map(function (gd) {
      var doLines = getWrappedLines(mCtx, '권장(Do)  ' + gd.doText, IW - 64);
      var dontLines = getWrappedLines(mCtx, "지양(Don't)  " + gd.dontText, IW - 64);
      var doH = doLines.length * 33 + 32;
      var dontH = dontLines.length * 33 + 32;
      var h = 66 + doH + 12 + dontH + 22;
      return { gd: gd, doLines: doLines, dontLines: dontLines, doH: doH, dontH: dontH, h: h };
    });
    var guidesCardH = 92 + guideLayouts.reduce(function (acc, x) { return acc + x.h + 18; }, 0) + 18;

    var H = 128 + heroH + 26 + chartCardH + 26 + rowsCardH + 26 + guidesCardH + 92;

    /* 2단계: 실제 렌더링 */
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#F4F7FB';
    ctx.fillRect(0, 0, W, H);

    /* 상단 그라데이션 바 */
    var topGrad = ctx.createLinearGradient(0, 0, W, 0);
    topGrad.addColorStop(0, '#0284C7');
    topGrad.addColorStop(1, '#6366F1');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, 14);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 32px ' + FONT;
    ctx.fillText('DISC 테스트', PAD, 82);

    ctx.fillStyle = '#E0F2FE';
    roundRect(ctx, W - PAD - 240, 44, 240, 50, 25);
    ctx.fill();
    ctx.fillStyle = '#0369A1';
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('성향 궁합 · ' + members.length + '명', W - PAD - 120, 77);
    ctx.textAlign = 'left';

    var curY = 128;

    /* 카드 1: 히어로 + 점수 + 희귀도 + 관계 핵심 총평 */
    drawCard(ctx, PAD, curY, CW, heroH, 28);
    ctx.fillStyle = '#0284C7';
    ctx.font = '700 22px ' + FONT;
    ctx.fillText(group.title || '성향 궁합 리포트', IX, curY + 52);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 44px ' + FONT;
    ctx.fillText(activePair.a.nickname + ' (' + activePair.a.primary_type + ') × ' + activePair.b.nickname + ' (' + activePair.b.primary_type + ')', IX, curY + 114);

    ctx.fillStyle = '#475569';
    ctx.font = '600 21px ' + FONT;
    var gapInfoTxt = activePair.gapSummary || ((AXIS_KR[activePair.bigGapAxis] || activePair.bigGapAxis) + ' 차이');
    ctx.fillText(activePair.chemTag + '  ·  ' + gapInfoTxt, IX, curY + 156);

    /* 우측 점수 배지 */
    ctx.fillStyle = '#EFF6FF';
    roundRect(ctx, W - PAD - 216, curY + 42, 176, 110, 22);
    ctx.fill();
    ctx.strokeStyle = '#BFDBFE';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0284C7';
    ctx.font = '800 54px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(activePair.score + '점', W - PAD - 128, curY + 114);
    ctx.textAlign = 'left';

    if (summaryLines.length) {
      var sBoxY = curY + 188;
      ctx.fillStyle = '#F8FAFC';
      roundRect(ctx, IX, sBoxY, IW, summaryBoxH, 18);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.font = '500 24px ' + FONT;
      drawWrappedLines(ctx, summaryLines, IX + 24, sBoxY + 42, 36);
    }
    curY += heroH + 26;

    /* 카드 2: 중첩 프로파일 그래프 */
    drawCard(ctx, PAD, curY, CW, chartCardH, 28);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 30px ' + FONT;
    ctx.fillText(members.length + '인 중첩 프로파일 (' + modeLabel + ')', IX, curY + 58);

    /* 범례 */
    var lx = W - PAD - 40;
    ctx.textAlign = 'right';
    ctx.font = '700 21px ' + FONT;
    for (var mi = members.length - 1; mi >= 0; mi--) {
      var mm = members[mi];
      var mCol = mm.member_color || ['#0284C7', '#6366F1', '#0D9488', '#D97706'][mi % 4];
      var mTxt = mm.nickname + '(' + mm.primary_type + ')';
      var tw = ctx.measureText(mTxt).width;
      ctx.fillStyle = mCol;
      ctx.fillText(mTxt, lx, curY + 56);
      ctx.strokeStyle = mCol;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.setLineDash(mi % 2 === 1 ? [8, 5] : []);
      ctx.moveTo(lx - tw - 34, curY + 49);
      ctx.lineTo(lx - tw - 10, curY + 49);
      ctx.stroke();
      ctx.setLineDash([]);
      lx -= (tw + 56);
    }
    ctx.textAlign = 'left';

    var gx0 = IX + 58;
    var gy0 = curY + 112;
    var gw = IW - 96;
    var gh = 290;
    var xs = AXES.map(function (_, i) { return gx0 + (gw / 3) * i; });

    for (var lv = 1; lv <= 7; lv++) {
      var ly = gy0 + ((7 - lv) / 6) * gh;
      ctx.beginPath();
      ctx.setLineDash(lv === 4 ? [10, 7] : []);
      ctx.strokeStyle = lv === 4 ? '#E05A47' : '#E2E8F0';
      ctx.lineWidth = lv === 4 ? 2.8 : 1.5;
      ctx.moveTo(gx0, ly);
      ctx.lineTo(gx0 + gw, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = lv === 4 ? '#E05A47' : '#94A3B8';
      ctx.font = (lv === 4 ? '800' : '600') + ' 22px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(String(lv), gx0 - 20, ly + 8);
    }

    members.forEach(function (m, idx) {
      var col = m.member_color || ['#0284C7', '#6366F1', '#0D9488', '#D97706'][idx % 4];
      var seg = m[segKey] || m.seg_g3;
      ctx.beginPath();
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.setLineDash(idx % 2 === 1 ? [12, 8] : []);
      AXES.forEach(function (ax, i) {
        var py = gy0 + ((7 - seg[ax]) / 6) * gh;
        if (i === 0) ctx.moveTo(xs[i], py); else ctx.lineTo(xs[i], py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      AXES.forEach(function (ax, i) {
        var py = gy0 + ((7 - seg[ax]) / 6) * gh;
        ctx.fillStyle = idx % 2 === 1 ? col : '#FFFFFF';
        ctx.strokeStyle = idx % 2 === 1 ? '#FFFFFF' : col;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(xs[i], py, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    });

    /* 콜아웃 배지 (최대 2개) */
    ctx.textAlign = 'center';
    callouts.slice(0, 2).forEach(function (co) {
      var axIdx = AXES.indexOf(co.axis);
      if (axIdx < 0) return;
      var cx = xs[axIdx];
      var cy = gy0 + ((7 - co.y) / 6) * gh;
      ctx.font = '700 20px ' + FONT;
      var bw = Math.max(150, ctx.measureText(co.label).width + 36);
      var bx = Math.max(gx0, Math.min(gx0 + gw - bw, cx - bw / 2));
      var by = co.y >= 6 ? cy - 48 : co.y <= 2 ? cy + 16 : cy - 19;
      ctx.fillStyle = co.tone === 'gap' ? '#FFFBEB' : co.tone === 'low' ? '#FFF1F2' : '#EFF6FF';
      roundRect(ctx, bx, by, bw, 38, 19);
      ctx.fill();
      ctx.strokeStyle = co.tone === 'gap' ? '#F59E0B' : co.tone === 'low' ? '#FDA4AF' : '#93C5FD';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = co.tone === 'gap' ? '#B45309' : co.tone === 'low' ? '#BE123C' : '#1D4ED8';
      ctx.fillText(co.label, bx + bw / 2, by + 26);
    });

    ctx.fillStyle = '#334155';
    ctx.font = '700 25px ' + FONT;
    AXES.forEach(function (ax, i) {
      ctx.fillText(AXIS_KR[ax], xs[i], gy0 + gh + 48);
    });
    ctx.textAlign = 'left';
    curY += chartCardH + 26;

    /* 카드 3: 핵심 궁합 역동 */
    drawCard(ctx, PAD, curY, CW, rowsCardH, 28);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 30px ' + FONT;
    ctx.fillText('핵심 궁합 분석', IX, curY + 58);

    var ry = curY + 86;
    rowLayouts.forEach(function (rl) {
      ctx.fillStyle = '#F8FAFC';
      roundRect(ctx, IX, ry, IW, rl.h, 18);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '800 25px ' + FONT;
      ctx.fillText(rl.row.label, IX + 24, ry + 42);

      if (rl.row.evidence) {
        ctx.fillStyle = '#64748B';
        ctx.font = '600 20px ' + FONT;
        ctx.textAlign = 'right';
        ctx.fillText(rl.row.evidence, IX + IW - 24, ry + 41);
        ctx.textAlign = 'left';
      }

      ctx.fillStyle = '#334155';
      ctx.font = '500 23px ' + FONT;
      drawWrappedLines(ctx, rl.lines, IX + 24, ry + 80, 35);
      ry += rl.h + 16;
    });
    curY += rowsCardH + 26;

    /* 카드 4: 실전 소통 처방전 */
    drawCard(ctx, PAD, curY, CW, guidesCardH, 28);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 30px ' + FONT;
    ctx.fillText("실전 소통 처방전 (Do / Don't)", IX, curY + 58);

    var gy = curY + 86;
    guideLayouts.forEach(function (gl) {
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, IX, gy, IW, gl.h, 18);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '800 24px ' + FONT;
      ctx.fillText(gl.gd.title, IX + 22, gy + 42);

      if (gl.gd.typePair) {
        ctx.fillStyle = '#F1F5F9';
        roundRect(ctx, IX + IW - 160, gy + 16, 138, 34, 17);
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.font = '700 19px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText(gl.gd.typePair, IX + IW - 91, gy + 40);
        ctx.textAlign = 'left';
      }

      var doY = gy + 62;
      ctx.fillStyle = '#ECFDF5';
      roundRect(ctx, IX + 18, doY, IW - 36, gl.doH, 14);
      ctx.fill();
      ctx.fillStyle = '#065F46';
      ctx.font = '500 22px ' + FONT;
      drawWrappedLines(ctx, gl.doLines, IX + 34, doY + 34, 33);

      var dontY = doY + gl.doH + 12;
      ctx.fillStyle = '#FFF1F2';
      roundRect(ctx, IX + 18, dontY, IW - 36, gl.dontH, 14);
      ctx.fill();
      ctx.fillStyle = '#9F1239';
      ctx.font = '500 22px ' + FONT;
      drawWrappedLines(ctx, gl.dontLines, IX + 34, dontY + 34, 33);

      gy += gl.h + 18;
    });

    /* 하단 푸터 */
    ctx.fillStyle = '#64748B';
    ctx.font = '600 21px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('dragonia-disc-2611.web.app  ·  DISC 테스트 (4축 행동 이론 기반 재미·참고용)', W / 2, H - 36);

    return canvas.toDataURL('image/png');
  }

  /* 5. 메인 랜딩용 예시 결과 미리보기 SVG (최신 변화 비교 차트와 디자인 통일) */
  function renderLandingPreview() {
    var w = 324, h = 160;
    var padL = 26, padR = 20, padT = 22, padB = 26;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var xs = AXES.map(function (_, i) { return padL + (plotW / 3) * i; });
    var pub = { D: 6, I: 6, S: 1, C: 4 };
    var pri = { D: 6, I: 4, S: 1, C: 5 };

    var p = [];
    for (var lv = 1; lv <= 7; lv++) {
      var y = segToY(lv, padT, plotH);
      var mid = lv === 4;
      p.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + (mid ? '#E05A47' : '#EDF2F7') + '" stroke-width="' + (mid ? '1.3' : '0.9') + '"' + (mid ? ' stroke-dasharray="4 3"' : '') + '/>');
      if (lv === 7 || lv === 4 || lv === 1) {
        p.push('<text x="18" y="' + (y + 3.2).toFixed(1) + '" text-anchor="end" font-size="9.5" font-weight="' + (mid ? '800' : '500') + '" fill="' + (mid ? '#E05A47' : '#94A3B8') + '">' + lv + '</text>');
      }
    }

    /* 변화 구간 소프트 기둥 (결과 페이지 renderShiftChart와 통일) */
    AXES.forEach(function (ax, i) {
      var y1 = segToY(pub[ax], padT, plotH);
      var y2 = segToY(pri[ax], padT, plotH);
      var delta = pri[ax] - pub[ax];
      if (delta !== 0) {
        p.push('<rect x="' + (xs[i] - 3.2).toFixed(1) + '" y="' + Math.min(y1, y2).toFixed(1) + '" width="6.4" height="' + Math.abs(y2 - y1).toFixed(1) + '" rx="3.2" fill="' + (delta > 0 ? '#E0E7FF' : '#E0F2FE') + '"/>');
      }
    });

    var polyPub = AXES.map(function (ax, i) { return xs[i].toFixed(1) + ',' + segToY(pub[ax], padT, plotH).toFixed(1); }).join(' ');
    var polyPri = AXES.map(function (ax, i) { return xs[i].toFixed(1) + ',' + segToY(pri[ax], padT, plotH).toFixed(1); }).join(' ');
    p.push('<polyline fill="none" stroke="#0284C7" stroke-width="2.1" stroke-dasharray="5 3.2" stroke-linejoin="round" points="' + polyPub + '"/>');
    p.push('<polyline fill="none" stroke="#6366F1" stroke-width="2.3" stroke-linejoin="round" points="' + polyPri + '"/>');

    AXES.forEach(function (ax, i) {
      var y1 = segToY(pub[ax], padT, plotH);
      var y2 = segToY(pri[ax], padT, plotH);
      var delta = pri[ax] - pub[ax];
      p.push('<circle cx="' + xs[i].toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="4.1" fill="#FFFFFF" stroke="#0284C7" stroke-width="2.1"/>');
      p.push('<circle cx="' + xs[i].toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="4.1" fill="#6366F1" stroke="#FFFFFF" stroke-width="1.6"/>');
      if (delta !== 0) {
        var labelY = Math.min(y1, y2) - 9;
        var sign = delta > 0 ? '+' + delta : String(delta);
        var txtCol = delta > 0 ? '#4F46E5' : '#0284C7';
        p.push('<text x="' + xs[i].toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="800" fill="' + txtCol + '">' + sign + '</text>');
      }
      p.push('<text x="' + xs[i].toFixed(1) + '" y="' + (h - 7) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">' + AXIS_KR[ax] + '</text>');
    });

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="overlay-svg" role="img" aria-label="밖에서의 나와 진짜 나 예시 그래프">' + p.join('') + '</svg>';
  }

  function drawCard(ctx, x, y, w, h, r) {
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function getWrappedLines(ctx, text, maxW) {
    var words = String(text || '').split(' ');
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawWrappedLines(ctx, lines, x, y, lineH) {
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x, y + i * lineH);
    }
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    drawWrappedLines(ctx, getWrappedLines(ctx, text, maxW), x, y, lineH);
  }

  return {
    renderSingleProfileChart: renderSingleProfileChart,
    renderShiftChart: renderShiftChart,
    renderGroupChart: renderGroupChart,
    renderLandingPreview: renderLandingPreview,
    exportResultCardPng: exportResultCardPng,
    exportGroupCardPng: exportGroupCardPng
  };
}));
