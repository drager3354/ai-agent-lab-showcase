/* DISC 궁합 테스트 모바일 SPA 컨트롤러
 * 흐름: 랜딩(미리보기+시작) -> 28문항 설문 -> 마무리 정보·동의(칩 UI) -> 분석 로딩(광고 자리) -> 결과/카톡 1클릭 궁합
 */
(function () {
  'use strict';

  var E = window.GyeolEngine;
  var Q = window.GyeolQuestions;
  var C = window.GyeolCharts;
  var S = window.GyeolStorage;

  var AGE_CHIPS = [
    { v: '10s', l: '10대' },
    { v: '20s', l: '20대' },
    { v: '30s', l: '30대' },
    { v: '40s', l: '40대' },
    { v: '50s_plus', l: '50대+' }
  ];

  var MBTI_PAIRS = [
    { idx: 0, a: ['E', 'E 외향'], b: ['I', 'I 내향'] },
    { idx: 1, a: ['S', 'S 현실'], b: ['N', 'N 직관'] },
    { idx: 2, a: ['T', 'T 사고'], b: ['F', 'F 감정'] },
    { idx: 3, a: ['J', 'J 계획'], b: ['P', 'P 유연'] }
  ];

  var typeStats = null; /* 유형별 실제 인원(stats/types). 오기 전엔 희귀도 칸 비움 */

  function rarityStripHtml(rar) {
    if (!rar) return '';
    return '<div class="rarity-strip tier-' + rar.tier + '">'
      + '<div class="rarity-strip-top"><span class="rarity-badge tier-' + rar.tier + '">' + esc(rar.badge) + '</span>'
      + '<strong class="rarity-ratio">' + esc(rar.ratioText) + '</strong><span class="rarity-pct">' + rar.pct + '%</span></div>'
      + '<p class="rarity-reason">' + esc(rar.note) + '</p></div>';
  }

  function fillRarityStrip() {
    var el = document.getElementById('rarityStrip');
    var r = state.currentResult;
    if (!el || !r) return;
    r.rarity = E.calcPersonalRarity(r.primary_type, typeStats);
    el.innerHTML = rarityStripHtml(r.rarity);
  }

  var state = {
    view: 'home',          /* home | survey | finishInfo | analyzing | result | group */
    pendingGroup: null,    /* 초대 링크로 들어와 합류 대기 중인 방 객체 */
    meta: { nickname: '', gender: 'M', age_group: '20s', mbtiSlots: ['', '', '', ''], consent: true },
    surveyOrder: [],
    surveyIndex: 0,
    answers: {},
    currentResult: null,
    currentGroup: null,
    groupChartMode: 'g3',
    selectedPairIdx: 0
  };

  var mainEl = document.getElementById('appMain');
  var topActionsEl = document.getElementById('topActions');
  var toastEl = document.getElementById('toast');
  var imgModalEl = document.getElementById('imagePreviewModal');
  var previewImgEl = document.getElementById('previewCardImg');
  var previewDownloadState = { dataUrl: '', filename: 'disc_report.png' };
  var toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2200);
  }

  function shareOrCopy(title, text, url, okMsg) {
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function () {
        copyText(url, okMsg);
      });
      return;
    }
    copyText(url, okMsg);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMsg || '링크를 복사했습니다. 카톡에 붙여넣기 하세요!');
      }).catch(function () { fallbackCopy(text, okMsg); });
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg || '링크를 복사했습니다.'); } catch (e) { showToast('복사 권한이 없습니다.'); }
    document.body.removeChild(ta);
  }

  function openImagePreviewModal(dataUrl, filename, titleTxt) {
    previewDownloadState.dataUrl = dataUrl;
    previewDownloadState.filename = filename;
    var titleEl = document.getElementById('imagePreviewTitle');
    if (titleEl && titleTxt) titleEl.textContent = titleTxt;
    if (previewImgEl) previewImgEl.src = dataUrl;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    if (imgModalEl) imgModalEl.hidden = false;
  }

  function closeImagePreviewModal() {
    if (imgModalEl) imgModalEl.hidden = true;
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
  }

  function dataUrlToFile(dataUrl, filename) {
    var parts = dataUrl.split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new File([arr], filename, { type: mime });
  }

  /* 모바일 OS 이미지 바로 공유 우선, 미지원(카톡 인앱·PC)이면 길게 눌러 저장·공유 모달 오픈 */
  async function shareOrSaveImage(dataUrl, filename, shareTitle) {
    try {
      if (navigator.share && navigator.canShare && typeof File !== 'undefined') {
        var file = dataUrlToFile(dataUrl, filename);
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: shareTitle });
          return;
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    openImagePreviewModal(dataUrl, filename, shareTitle);
  }

  /* ── URL 공유 토큰 직렬화 ── */
  function packResult(r) {
    return {
      sc: r.short_code, n: r.nickname, g: r.gender, a: r.age_group, m: r.mbti || '',
      g1: [r.seg_g1.D, r.seg_g1.I, r.seg_g1.S, r.seg_g1.C],
      g2: [r.seg_g2.D, r.seg_g2.I, r.seg_g2.S, r.seg_g2.C],
      g3: [r.seg_g3.D, r.seg_g3.I, r.seg_g3.S, r.seg_g3.C],
      pt: r.primary_type, sg: r.stress_gap_score
    };
  }

  function unpackResult(p) {
    var seg1 = { D: p.g1[0], I: p.g1[1], S: p.g1[2], C: p.g1[3] };
    var seg2 = { D: p.g2[0], I: p.g2[1], S: p.g2[2], C: p.g2[3] };
    var seg3 = { D: p.g3[0], I: p.g3[1], S: p.g3[2], C: p.g3[3] };
    var profile = E.PROFILES[p.pt] || E.PROFILES.BAL;
    var gap = typeof p.sg === 'number' ? p.sg : (Math.abs(seg1.D - seg2.D) + Math.abs(seg1.I - seg2.I) + Math.abs(seg1.S - seg2.S) + Math.abs(seg1.C - seg2.C));
    return {
      id: p.sc,
      short_code: p.sc,
      nickname: p.n,
      gender: p.g || 'OTHER',
      age_group: p.a || '20s',
      mbti: p.m || '',
      seg_g1: seg1,
      seg_g2: seg2,
      seg_g3: seg3,
      code: p.g3.join('-'),
      primary_type: p.pt,
      profile: profile,
      stress_gap_score: gap,
      stress_level: gap >= 8 ? '높음' : gap >= 4 ? '보통' : '안정',
      shift: E.analyzeShift(seg1, seg2, seg3)
    };
  }

  function shareBaseDir() {
    return window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
  }

  function buildResultShareUrl(r) {
    var base = shareBaseDir() + 'result.html';
    if (S.isCloudMode() && r._cloudOk !== false) return base + '#result/' + encodeURIComponent(r.short_code);
    return base + '#r=' + E.encodeSharePayload(packResult(r));
  }

  function buildGroupShareUrl(g) {
    var base = shareBaseDir() + 'invite.html';
    if (S.isCloudMode() && g._cloudOk !== false) return base + '#group/' + encodeURIComponent(g.group_code);
    var packed = {
      gc: g.group_code, t: g.title || '', rel: g.relation_type,
      ms: g.members.map(function (m) { var x = packResult(m); x.col = m.member_color; return x; })
    };
    return base + '#g=' + E.encodeSharePayload(packed);
  }

  function enrichRecord(rec) {
    /* 원점수가 저장된 응답은 문항 버전(v3/v2/v1)에 맞는 정규화 식으로 실시간 재산출 */
    if (typeof rec.d_most === 'number' && typeof rec.d_least === 'number') {
      var normVer = rec.q_ver >= 3 ? 3 : (rec.q_ver === 2 ? 2 : 1);
      var m = { D: rec.d_most, I: rec.i_most, S: rec.s_most, C: rec.c_most };
      var l = { D: rec.d_least, I: rec.i_least, S: rec.s_least, C: rec.c_least };
      var df = { D: m.D - l.D, I: m.I - l.I, S: m.S - l.S, C: m.C - l.C };
      rec.seg_g1 = { D: E.toSegmentMost(m.D, 'D', normVer), I: E.toSegmentMost(m.I, 'I', normVer), S: E.toSegmentMost(m.S, 'S', normVer), C: E.toSegmentMost(m.C, 'C', normVer) };
      rec.seg_g2 = { D: E.toSegmentLeast(l.D, 'D', normVer), I: E.toSegmentLeast(l.I, 'I', normVer), S: E.toSegmentLeast(l.S, 'S', normVer), C: E.toSegmentLeast(l.C, 'C', normVer) };
      rec.seg_g3 = { D: E.toSegmentDiff(df.D, 'D', normVer), I: E.toSegmentDiff(df.I, 'I', normVer), S: E.toSegmentDiff(df.S, 'S', normVer), C: E.toSegmentDiff(df.C, 'C', normVer) };
      rec.primary_type = E.classifyProfile(rec.seg_g3, df, m, normVer);
      rec.profile = E.PROFILES[rec.primary_type] || E.PROFILES.BAL;
      rec.code = [rec.seg_g3.D, rec.seg_g3.I, rec.seg_g3.S, rec.seg_g3.C].join('-');
      rec.stress_gap_score = Math.abs(rec.seg_g1.D - rec.seg_g2.D) + Math.abs(rec.seg_g1.I - rec.seg_g2.I) + Math.abs(rec.seg_g1.S - rec.seg_g2.S) + Math.abs(rec.seg_g1.C - rec.seg_g2.C);
      rec.stress_level = rec.stress_gap_score >= 8 ? '높음' : rec.stress_gap_score >= 4 ? '보통' : '안정';
      rec.shift = E.analyzeShift(rec.seg_g1, rec.seg_g2, rec.seg_g3, df, normVer);
      rec.rarity = E.calcPersonalRarity(rec.primary_type, typeStats);
      return rec;
    }
    if (!rec.profile) rec.profile = E.PROFILES[rec.primary_type] || E.PROFILES.BAL;
    if (!rec.code) rec.code = [rec.seg_g3.D, rec.seg_g3.I, rec.seg_g3.S, rec.seg_g3.C].join('-');
    if (!rec.shift || !rec.shift.deepPoints) rec.shift = E.analyzeShift(rec.seg_g1, rec.seg_g2, rec.seg_g3);
    rec.rarity = E.calcPersonalRarity(rec.primary_type, typeStats);
    if (!rec.stress_level || rec.stress_level.indexOf('(') >= 0) {
      rec.stress_level = rec.stress_gap_score >= 8 ? '높음' : rec.stress_gap_score >= 4 ? '보통' : '안정';
    }
    return rec;
  }

  /* ── 라우팅 ── */
  async function handleHash() {
    var hash = window.location.hash || '#home';
    if (hash.indexOf('#r=') === 0) {
      try {
        var r = unpackResult(E.decodeSharePayload(hash.slice(3)));
        state.currentResult = r;
        state.view = 'result';
        render();
        return;
      } catch (e) { showToast('공유 링크를 읽지 못했습니다.'); }
    }
    if (hash.indexOf('#g=') === 0) {
      try {
        var gp = E.decodeSharePayload(hash.slice(3));
        var groupObj = {
          group_code: gp.gc,
          title: gp.t,
          relation_type: gp.rel || 'FRIENDS',
          max_members: 4,
          members: (gp.ms || []).map(function (m, idx) {
            var u = unpackResult(m);
            u.member_color = m.col || E.MEMBER_COLORS[idx % 4];
            return u;
          })
        };
        try { await S.saveGroup(groupObj); } catch (e) { groupObj._cloudOk = false; }
        state.currentGroup = groupObj;
        state.selectedPairIdx = 0;
        /* 아직 1명뿐인 초대 링크로 들어오면 바로 합류 안내 화면 표시 */
        if (groupObj.members.length === 1) {
          state.pendingGroup = groupObj;
          state.view = 'home';
        } else {
          state.view = 'group';
        }
        render();
        return;
      } catch (e) { showToast('초대 링크를 읽지 못했습니다.'); }
    }
    if (hash.indexOf('#result/') === 0) {
      var code = decodeURIComponent(hash.slice(8)).toUpperCase();
      var found = await S.getResponseByCode(code);
      if (found) {
        state.currentResult = enrichRecord(found);
        state.view = 'result';
        render();
        return;
      }
      showToast('결과 링크를 찾을 수 없거나 만료되었어요.');
    }
    if (hash.indexOf('#group/') === 0) {
      var gcode = decodeURIComponent(hash.slice(7)).toUpperCase();
      var gfound = await S.getGroupByCode(gcode);
      if (gfound) {
        gfound.members = (gfound.members || []).map(enrichRecord);
        state.currentGroup = gfound;
        state.selectedPairIdx = 0;
        var localIds = S.listLocalResponses().map(function (x) { return x.short_code; });
        var isHostDevice = gfound.members.some(function (m) { return localIds.indexOf(m.short_code) >= 0; });
        if (gfound.members.length === 1 && !isHostDevice) {
          state.pendingGroup = gfound;
          state.view = 'home';
        } else {
          state.view = 'group';
        }
        render();
        return;
      }
      showToast('궁합 방을 찾을 수 없거나 만료되었어요.');
    }
    if (hash === '#survey') {
      startSurvey();
      return;
    }
    state.view = 'home';
    render();
  }

  function render() {
    renderTopBar();
    if (state.view === 'home') renderHome();
    else if (state.view === 'survey') renderSurvey();
    else if (state.view === 'finishInfo') renderFinishInfo();
    else if (state.view === 'analyzing') renderAnalyzing();
    else if (state.view === 'result') renderResult();
    else if (state.view === 'group') renderGroup();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function buildResultShareText(r, p) {
    var rar = r.rarity;
    if (rar && rar.isRare) {
      return r.nickname + '님의 DISC는 ' + p.name + '(' + r.primary_type + ') — ' + rar.shareLine + '이래요! 나도 해보고 궁합 보기';
    }
    return r.nickname + '님의 DISC는 ' + p.name + '(' + r.primary_type + ')! 나도 해보고 궁합 보기';
  }

  function renderTopBar() {
    if (state.view === 'result' && state.currentResult) {
      topActionsEl.innerHTML = '<button type="button" class="share-pill" id="topShareBtn">결과 공유</button>';
      document.getElementById('topShareBtn').onclick = function () {
        var r = enrichRecord(state.currentResult);
        shareOrCopy('DISC 테스트 · ' + r.nickname + '님 결과', buildResultShareText(r, r.profile), buildResultShareUrl(r), '결과 링크를 복사했습니다. 카톡에 붙여넣기 하세요!');
      };
    } else if (state.view === 'group' && state.currentGroup) {
      topActionsEl.innerHTML = '<button type="button" class="share-pill" id="topGroupShareBtn">초대 공유 · ' + state.currentGroup.members.length + '/4</button>';
      document.getElementById('topGroupShareBtn').onclick = function () {
        var g = state.currentGroup;
        var host = (g.members && g.members[0]) ? g.members[0].nickname : '친구';
        shareOrCopy('DISC 성향 궁합 초대', host + '님과 성향 그래프를 겹쳐 궁합을 확인해 보세요!', buildGroupShareUrl(g), '궁합 방 초대 링크를 복사했습니다.');
      };
    } else {
      topActionsEl.innerHTML = '';
    }
  }

  /* ── 설문 자동 임시저장 (카톡 답장 등 앱 이탈 시 응답 유실 방지) ── */
  var DRAFT_KEY = 'gyeolmap_survey_draft_v2';
  var DRAFT_TTL_MS = 12 * 60 * 60 * 1000;

  function saveDraft() {
    try {
      var payload = {
        v: Q.VERSION || 2,
        orderIds: state.surveyOrder.map(function (q) { return q.id; }),
        answers: state.answers,
        surveyIndex: state.surveyIndex,
        savedAt: Date.now()
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function loadDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || d.v !== (Q.VERSION || 2) || !Array.isArray(d.orderIds) || d.orderIds.length !== Q.QUESTIONS.length) return null;
      if (Date.now() - (d.savedAt || 0) > DRAFT_TTL_MS) { clearDraft(); return null; }
      var answered = Object.keys(d.answers || {}).filter(function (k) {
        return d.answers[k] && d.answers[k].most && d.answers[k].least;
      }).length;
      if (answered < 1 || answered >= Q.QUESTIONS.length) return null;
      d.answeredCount = answered;
      return d;
    } catch (e) { return null; }
  }

  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* 무시 */ }
  }

  function resumeSurvey(draft) {
    var qMap = {};
    Q.QUESTIONS.forEach(function (q) { qMap[q.id] = q; });
    state.surveyOrder = draft.orderIds.map(function (id) {
      var q = qMap[id];
      return { id: q.id, options: E.shuffle(q.options) };
    });
    state.answers = draft.answers || {};
    state.surveyIndex = Math.max(0, Math.min(state.surveyOrder.length - 1, draft.surveyIndex || 0));
    state.view = 'survey';
    render();
  }

  /* ── 공용 합류 헬퍼 (동시 합류 충돌 재시도 · 중복 차단 · 정원 방어) ── */
  async function joinGroupWithRecord(grp, rawRec) {
    var rec = enrichRecord(Object.assign({}, rawRec));
    var alreadyIn = false;
    for (var attempt = 0; attempt < 2; attempt++) {
      var latest = await S.getGroupByCode(grp.group_code);
      if (latest && Array.isArray(latest.members) && latest.members.length > 0) {
        grp = latest;
        grp.members = grp.members.map(enrichRecord);
      }
      if (grp.members.some(function (m) { return m.short_code === rec.short_code; })) {
        alreadyIn = true;
        break;
      }
      if (grp.members.length >= 4) {
        state.currentGroup = grp;
        state.selectedPairIdx = 0;
        state.view = 'group';
        history.replaceState(null, '', '#group/' + encodeURIComponent(grp.group_code));
        render();
        showToast('이미 4명이 모두 모여 정원이 찼어요.');
        return false;
      }
      var joined = Object.assign({}, rec, { member_color: E.MEMBER_COLORS[grp.members.length % 4] });
      grp.members.push(joined);
      try {
        await S.saveGroup(grp);
        break;
      } catch (err) {
        if (attempt === 1) grp._cloudOk = false;
      }
    }
    state.currentGroup = grp;
    state.selectedPairIdx = 0;
    state.view = 'group';
    history.replaceState(null, '', '#group/' + encodeURIComponent(grp.group_code));
    render();
    showToast(alreadyIn ? (rec.nickname + '님은 이미 이 궁합 방에 참여 중이에요.') : (rec.nickname + '님이 궁합 방에 합류했습니다!'));
    return !alreadyIn;
  }

  /* 친구의 결과 공유 링크(#result/CODE, #r=..., 또는 6자리 코드)에서 레코드 조회 */
  async function resolveFriendRecord(rawInput) {
    var txt = String(rawInput || '').trim();
    if (!txt) return null;
    var rMatch = txt.match(/#r=([A-Za-z0-9_-]+)/);
    if (rMatch) {
      try { return enrichRecord(unpackResult(E.decodeSharePayload(rMatch[1]))); } catch (e) { return null; }
    }
    var codeMatch = txt.match(/#result\/([A-Za-z0-9]{4,12})/i);
    var code = codeMatch ? codeMatch[1].toUpperCase() : (/^[A-Za-z0-9]{4,12}$/.test(txt) ? txt.toUpperCase() : '');
    if (!code) return null;
    var found = await S.getResponseByCode(code);
    return found ? enrichRecord(found) : null;
  }

  /* ── VIEW 1: 깔끔한 랜딩 (시각 미리보기 + 시작 버튼 하나) ── */
  function renderHome() {
    var inv = state.pendingGroup;
    var recentRes = S.listLocalResponses()[0];
    var recentGrp = S.listLocalGroups()[0];
    var draft = loadDraft();
    var canQuickJoinInv = Boolean(inv && recentRes && !(inv.members || []).some(function (m) { return m.short_code === recentRes.short_code; }));

    var html = '';
    html += '<section class="card landing-card">';
    if (inv && inv.members && inv.members.length > 0) {
      var host = inv.members[0];
      html += '<div class="invite-banner"><strong>' + esc(host.nickname) + '님이 성향 궁합을 요청했어요!</strong>2분 테스트만 마치면 ' + esc(host.nickname) + '님과 내 성향 궁합·소통법이 바로 열립니다.</div>';
    } else {
      html += '<div class="badge-row">';
      html += '  <span class="pill-tag"><span class="pill-dot"></span>DISC 4축 행동 분석</span>';
      html += '  <span class="pill-tag pill-tag-soft">무료 · 약 2분</span>';
      html += '</div>';
    }

    html += '  <h1 class="landing-title">남들이 보는 나 vs 진짜 나,<br>얼마나 다른 얼굴을 쓰고 있을까?</h1>';
    html += '  <p class="landing-sub">28개 질문으로 내 숨은 성향과<br>스트레스 받을 때 바뀌는 행동까지 콕 짚어드려요.</p>';

    html += '  <div class="teaser-wrap">';
    html += '    <div class="teaser-eyebrow"><span>예시 리포트</span><span>실제 분석 화면 일부</span></div>';
    html += '    <div class="teaser-card">';
    html += '      <div class="type-switch-box" style="margin-bottom:8px;padding:9px 10px;background:#FFFFFF;">';
    html += '        <div class="type-switch-col"><span class="type-switch-eyebrow is-pub">밖에서의 모습</span><strong class="type-switch-name">실행형 추진가 <span class="type-switch-code is-pub">DI</span></strong></div>';
    html += '        <span class="type-switch-arrow">→</span>';
    html += '        <div class="type-switch-col"><span class="type-switch-eyebrow is-pri">진짜 내면</span><strong class="type-switch-name">전략형 문제해결사 <span class="type-switch-code is-pri">DC</span></strong></div>';
    html += '      </div>';
    html += '      <div class="preview-legend">';
    html += '        <span class="legend-item" style="color:#0284C7;"><span class="legend-line dashed"></span>밖에서의 나</span>';
    html += '        <span class="legend-item" style="color:#6366F1;"><span class="legend-line"></span>진짜 나</span>';
    html += '        <span class="legend-item" style="color:#E05A47;"><span class="legend-line dashed"></span>중심선(4)</span>';
    html += '      </div>';
    html += C.renderLandingPreview();
    html += '      <div class="teaser-body">';
    html += '        <p class="teaser-quote">겉으로는 호탕하고 외향적인 DI처럼 분위기를 이끌지만, 지치면 사교(I)가 꺼지고 신중(C)이 올라와 냉철한 DC 내면이 작동해요.</p>';
    html += '        <div class="teaser-blur-part" aria-hidden="true">';
    html += '          <p><strong>핵심 고정 본능:</strong> 세 그래프 모두에서 안정형(S)이 바닥에 고정돼 반복·정체를 견디기 어려워합니다.</p>';
    html += '          <p><strong>스트레스 반응:</strong> 압박이 커지면 말수가 줄고 상대의 논리적 허점을 날카롭게 짚는 방어 모드로 바뀝니다.</p>';
    html += '        </div>';
    html += '      </div>';
    html += '      <div class="teaser-fade"><span>내 진짜 그래프와 숨은 성향은?</span></div>';
    html += '    </div>';
    html += '  </div>';

    if (canQuickJoinInv) {
      var qr = enrichRecord(recentRes);
      html += '  <button type="button" class="btn btn-primary btn-full" id="quickJoinInvBtn">내 최근 결과(' + esc(qr.nickname) + ' · ' + esc(qr.primary_type) + ')로 바로 합류하기</button>';
      html += '  <button type="button" class="btn btn-outline btn-full" style="margin-top:8px;" id="startTestBtn">새로 테스트하고 합류하기</button>';
    } else {
      if (draft) {
        html += '  <div class="draft-resume-box">';
        html += '    <div class="draft-resume-text"><strong>풀던 테스트가 있어요 (' + draft.answeredCount + '/28문항)</strong><span>카톡 등 잠깐 나갔다 와도 여기서 바로 이어갈 수 있어요.</span></div>';
        html += '    <button type="button" class="btn btn-sky btn-sm" id="resumeDraftBtn">이어서 하기</button>';
        html += '  </div>';
      }
      html += '  <button type="button" class="btn btn-primary btn-full" id="startTestBtn">' + (inv ? '테스트하고 바로 궁합 보기' : (draft ? '처음부터 새로 하기' : '내 진짜 성향 확인하기')) + '</button>';
    }
    if (!inv) {
      html += '  <p class="landing-bonus-note">검사 후 링크를 공유해 친구·연인·팀원과 궁합도 확인해 볼 수 있어요.</p>';
    }
    html += '</section>';

    if (!inv && (recentRes || recentGrp)) {
      html += '<div class="recent-link-row">';
      if (recentRes) {
        html += '<button type="button" class="quiet-link" id="openRecentResBtn"><span>최근 내 결과 · <strong>' + esc(recentRes.nickname) + '</strong> (' + esc(recentRes.primary_type) + ')</span><span class="member-meta">열기 →</span></button>';
      }
      if (recentGrp && recentGrp.members && recentGrp.members.length >= 2) {
        html += '<button type="button" class="quiet-link" id="openRecentGrpBtn"><span>최근 궁합 방 · <strong>' + esc(recentGrp.title || '그룹 궁합') + '</strong> (' + recentGrp.members.length + '명)</span><span class="member-meta">열기 →</span></button>';
      }
      html += '<div class="recent-meta-row"><span class="recent-privacy-note">내 기기에서만 보여요 (다른 사람에겐 안 보여요)</span><button type="button" class="recent-clear-btn" id="clearLocalHistoryBtn">지우기</button></div>';
      html += '</div>';
    }

    mainEl.innerHTML = html;

    var qjInvBtn = document.getElementById('quickJoinInvBtn');
    if (qjInvBtn && inv && recentRes) {
      qjInvBtn.onclick = async function () {
        qjInvBtn.disabled = true;
        var targetGrp = state.pendingGroup;
        state.pendingGroup = null;
        await joinGroupWithRecord(targetGrp, recentRes);
      };
    }
    var resDraftBtn = document.getElementById('resumeDraftBtn');
    if (resDraftBtn && draft) resDraftBtn.onclick = function () { resumeSurvey(draft); };
    document.getElementById('startTestBtn').onclick = startSurvey;
    var rrBtn = document.getElementById('openRecentResBtn');
    if (rrBtn) {
      rrBtn.onclick = function () {
        state.currentResult = enrichRecord(recentRes);
        state.view = 'result';
        render();
      };
    }
    var rgBtn = document.getElementById('openRecentGrpBtn');
    if (rgBtn) {
      rgBtn.onclick = function () {
        recentGrp.members = (recentGrp.members || []).map(enrichRecord);
        state.currentGroup = recentGrp;
        state.selectedPairIdx = 0;
        state.view = 'group';
        render();
      };
    }
    var clearBtn = document.getElementById('clearLocalHistoryBtn');
    if (clearBtn) {
      clearBtn.onclick = function () {
        S.clearLocalHistory();
        showToast('이 기기의 최근 기록을 지웠어요.');
        render();
      };
    }
  }

  /* ── VIEW 2: 28문항 모바일 설문 (순수 4축 키워드 2단계 터치) ── */
  function startSurvey() {
    clearDraft();
    state.surveyOrder = E.shuffle(Q.QUESTIONS).map(function (q) {
      return { id: q.id, options: E.shuffle(q.options) };
    });
    state.surveyIndex = 0;
    state.answers = {};
    state.view = 'survey';
    render();
  }

  function renderSurvey() {
    var total = state.surveyOrder.length;
    var idx = state.surveyIndex;
    var q = state.surveyOrder[idx];
    var ans = state.answers[q.id] || { most: null, least: null };
    var answeredCount = Object.keys(state.answers).filter(function (k) {
      return state.answers[k].most && state.answers[k].least;
    }).length;
    var pct = Math.round(((idx + (ans.most && ans.least ? 1 : 0)) / total) * 100);

    var promptClass = !ans.most ? 'mode-most' : !ans.least ? 'mode-least' : 'mode-done';
    var stepNumTxt = !ans.most ? '1/2' : !ans.least ? '2/2' : '완료';
    var promptMsg = !ans.most
      ? '나를 가장 잘 설명하는 단어 1개를 눌러주세요'
      : !ans.least
        ? '이제 나와 가장 거리가 먼 단어 1개를 눌러주세요'
        : '선택 완료! 다시 누르면 바꿀 수 있어요';

    var html = '';
    html += '<section class="card progress-wrap">';
    html += '  <div class="progress-meta"><span>' + (idx + 1) + ' / ' + total + '</span><span>' + pct + '%</span></div>';
    html += '  <div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>';
    html += '</section>';

    html += '<section class="card survey-card" id="surveyCard">';
    html += '  <div class="step-prompt ' + promptClass + '"><span class="step-num">' + stepNumTxt + '</span><span>' + promptMsg + '</span></div>';
    html += '  <div class="option-list">';
    q.options.forEach(function (opt) {
      var isMost = ans.most === opt.axis;
      var isLeast = ans.least === opt.axis;
      var badgeHtml = isMost
        ? '<span class="option-badge badge-most">가장 가까움</span>'
        : isLeast
          ? '<span class="option-badge badge-least">가장 멂</span>'
          : '';
      html += '<button type="button" class="option-card' + (isMost ? ' is-most' : isLeast ? ' is-least' : '') + '" data-axis="' + opt.axis + '">';
      html += '  <span class="option-main"><span class="option-text">' + esc(opt.text) + '</span><span class="option-hint">' + esc(opt.hint) + '</span></span>';
      html += badgeHtml;
      html += '</button>';
    });
    html += '  </div>';

    html += '  <div class="row-between" style="margin-top:16px;">';
    html += '    <button type="button" class="btn btn-outline btn-sm" id="prevQBtn"' + (idx === 0 ? ' disabled' : '') + '>← 이전</button>';
    if (idx === total - 1) {
      html += '  <button type="button" class="btn btn-primary btn-sm" id="toFinishInfoBtn"' + (answeredCount < total ? ' disabled' : '') + '>다음 단계로 →</button>';
    } else {
      html += '  <button type="button" class="btn btn-soft btn-sm" id="nextQBtn"' + (!(ans.most && ans.least) ? ' disabled' : '') + '>다음 →</button>';
    }
    html += '  </div>';
    html += '</section>';

    mainEl.innerHTML = html;

    document.querySelectorAll('.option-card').forEach(function (btn) {
      btn.onclick = function () {
        var axis = btn.getAttribute('data-axis');
        var cur = state.answers[q.id] ? Object.assign({}, state.answers[q.id]) : { most: null, least: null };

        /* 이미 선택된 카드를 다시 누르면 취소 */
        if (cur.most === axis) {
          cur.most = null;
        } else if (cur.least === axis) {
          cur.least = null;
        } else if (!cur.most) {
          cur.most = axis;
        } else if (!cur.least) {
          cur.least = axis;
        } else {
          /* 둘 다 이미 골랐던 문항(뒤로 왔을 때)에서 새 카드 누르면 가장 다름 교체 */
          cur.least = axis;
        }
        state.answers[q.id] = cur;
        saveDraft();

        if (cur.most && cur.least && idx < total - 1) {
          renderSurvey();
          var card = document.getElementById('surveyCard');
          if (card) card.classList.add('is-advancing');
          setTimeout(function () {
            if (state.view === 'survey' && state.surveyIndex === idx) {
              state.surveyIndex += 1;
              saveDraft();
              renderSurvey();
            }
          }, 260);
        } else if (cur.most && cur.least && idx === total - 1) {
          renderSurvey();
          setTimeout(function () {
            if (state.view === 'survey' && state.surveyIndex === total - 1) {
              state.view = 'finishInfo';
              render();
            }
          }, 300);
        } else {
          renderSurvey();
        }
      };
    });

    document.getElementById('prevQBtn').onclick = function () {
      if (state.surveyIndex > 0) { state.surveyIndex -= 1; renderSurvey(); }
    };
    var nextBtn = document.getElementById('nextQBtn');
    if (nextBtn) nextBtn.onclick = function () { if (state.surveyIndex < total - 1) { state.surveyIndex += 1; renderSurvey(); } };
    var finBtn = document.getElementById('toFinishInfoBtn');
    if (finBtn) finBtn.onclick = function () { state.view = 'finishInfo'; render(); };
  }

  /* ── VIEW 3: 설문 완료 후 마지막 정보·통계 동의 (드롭다운 0개, 100% 칩 UI) ── */
  function renderFinishInfo() {
    var mbtiStr = state.meta.mbtiSlots.every(Boolean) ? state.meta.mbtiSlots.join('') : '';

    var html = '';
    html += '<section class="card">';
    html += '  <span class="pill-tag"><span class="pill-dot"></span>28문항 응답 완료</span>';
    html += '  <h1 class="result-title" style="font-size:21px;margin-top:10px;">결과 리포트에 넣을 정보만<br>입력하면 바로 분석해요</h1>';
    html += '  <form id="finishForm" class="stack-md" style="margin-top:16px;" novalidate>';

    html += '    <div class="field"><label for="nickInput">닉네임<span class="req">*</span></label>';
    html += '      <input id="nickInput" type="text" maxlength="10" placeholder="결과지에 표시할 이름 (1~10자)" value="' + esc(state.meta.nickname) + '" /></div>';

    html += '    <div class="field"><span class="field-label">성별<span class="req">*</span></span>';
    html += '      <div class="chip-grid" id="genderPicker">';
    [['M', '남성'], ['F', '여성'], ['OTHER', '기타·비공개']].forEach(function (g) {
      html += '<button type="button" class="choice-chip' + (state.meta.gender === g[0] ? ' is-selected' : '') + '" data-gender="' + g[0] + '">' + g[1] + '</button>';
    });
    html += '      </div></div>';

    html += '    <div class="field"><span class="field-label">연령대<span class="req">*</span></span>';
    html += '      <div class="age-grid" id="agePicker">';
    AGE_CHIPS.forEach(function (a) {
      html += '<button type="button" class="choice-chip' + (state.meta.age_group === a.v ? ' is-selected' : '') + '" data-age="' + a.v + '">' + a.l + '</button>';
    });
    html += '      </div></div>';

    html += '    <div class="field">';
    html += '      <div class="row-between"><span class="field-label">MBTI 비교<span class="opt-tag">(선택 · 4칸 다 고르면 결과에 비교해 드려요)</span></span>';
    if (mbtiStr) {
      html += '<button type="button" class="btn btn-outline btn-sm" id="clearMbtiBtn" style="min-height:26px;padding:0 8px;font-size:11px;">초기화</button>';
    }
    html += '      </div>';
    html += '      <div class="mbti-grid">';
    MBTI_PAIRS.forEach(function (pair) {
      var cur = state.meta.mbtiSlots[pair.idx];
      html += '<div class="mbti-pair">';
      html += '  <button type="button" class="mbti-btn' + (cur === pair.a[0] ? ' is-selected' : '') + '" data-mi="' + pair.idx + '" data-mv="' + pair.a[0] + '">' + pair.a[1] + '</button>';
      html += '  <button type="button" class="mbti-btn' + (cur === pair.b[0] ? ' is-selected' : '') + '" data-mi="' + pair.idx + '" data-mv="' + pair.b[0] + '">' + pair.b[1] + '</button>';
      html += '</div>';
    });
    html += '      </div></div>';

    html += '    <label class="consent-row"><input type="checkbox" id="consentCheck"' + (state.meta.consent ? ' checked' : '') + ' />';
    html += '      <span>성별·연령대·성향 결과를 개인 식별 없는 <strong>익명 통계</strong>에 활용하는 것에 동의합니다. (필수)</span></label>';

    html += '    <p class="form-error" id="finishError" hidden></p>';
    html += '    <button type="submit" class="btn btn-primary btn-full">' + (state.pendingGroup ? '분석하고 궁합 결과 보기' : '내 결과 분석하기') + '</button>';
    html += '  </form>';
    html += '</section>';

    mainEl.innerHTML = html;

    document.querySelectorAll('#genderPicker .choice-chip').forEach(function (btn) {
      btn.onclick = function () {
        state.meta.gender = btn.getAttribute('data-gender');
        document.querySelectorAll('#genderPicker .choice-chip').forEach(function (b) { b.classList.toggle('is-selected', b === btn); });
      };
    });

    document.querySelectorAll('#agePicker .choice-chip').forEach(function (btn) {
      btn.onclick = function () {
        state.meta.age_group = btn.getAttribute('data-age');
        document.querySelectorAll('#agePicker .choice-chip').forEach(function (b) { b.classList.toggle('is-selected', b === btn); });
      };
    });

    document.querySelectorAll('.mbti-btn').forEach(function (btn) {
      btn.onclick = function () {
        var mi = Number(btn.getAttribute('data-mi'));
        var mv = btn.getAttribute('data-mv');
        state.meta.mbtiSlots[mi] = state.meta.mbtiSlots[mi] === mv ? '' : mv;
        /* 입력 중 닉네임 값 유지 */
        var nickEl = document.getElementById('nickInput');
        if (nickEl) state.meta.nickname = nickEl.value;
        var consentEl = document.getElementById('consentCheck');
        if (consentEl) state.meta.consent = consentEl.checked;
        renderFinishInfo();
      };
    });

    var clr = document.getElementById('clearMbtiBtn');
    if (clr) {
      clr.onclick = function () {
        var nickEl = document.getElementById('nickInput');
        if (nickEl) state.meta.nickname = nickEl.value;
        state.meta.mbtiSlots = ['', '', '', ''];
        renderFinishInfo();
      };
    }

    document.getElementById('finishForm').onsubmit = function (ev) {
      ev.preventDefault();
      var nick = document.getElementById('nickInput').value.trim();
      var consent = document.getElementById('consentCheck').checked;
      var errEl = document.getElementById('finishError');

      if (nick.length < 1 || nick.length > 10) {
        errEl.textContent = '닉네임은 1~10자로 입력해 주세요.';
        errEl.hidden = false;
        return;
      }
      if (!consent) {
        errEl.textContent = '익명 통계 활용 동의에 체크해 주세요.';
        errEl.hidden = false;
        return;
      }
      errEl.hidden = true;
      state.meta.nickname = nick;
      state.meta.consent = true;
      state.view = 'analyzing';
      render();
    };
  }

  /* ── VIEW 4: 분석 로딩 연출 + 추후 배너 광고 슬롯 자리 ── */
  function renderAnalyzing() {
    var html = '';
    html += '<section class="card analyzing-card">';
    html += '  <div class="analyzing-spinner" aria-hidden="true"></div>';
    html += '  <h1 class="analyzing-title">' + esc(state.meta.nickname) + '님의 3대 프로파일 분석 중</h1>';
    html += '  <p class="analyzing-step" id="analyzeStepText">공적 자아 · 사적 자아 점수 계산 중...</p>';
    html += '  <div class="analyzing-track"><div class="analyzing-bar" id="analyzeBar"></div></div>';
    html += '  <div class="analyzing-slot" data-ad-slot="analyzing-banner">';
    html += '    <strong>잠깐, 3대 그래프 보는 법</strong>';
    html += '    그래프 I은 사회적 역할·타인의 기대에 적응하는 나, 그래프 II는 외부 기대에 맞춰 조절하지 않을 때 나오는 자연스러운 본래 성향, 그래프 III은 둘을 합친 일상 유형입니다.';
    html += '  </div>';
    html += '</section>';
    mainEl.innerHTML = html;

    var bar = document.getElementById('analyzeBar');
    var stepTxt = document.getElementById('analyzeStepText');
    setTimeout(function () { if (bar) bar.style.width = '38%'; }, 60);
    setTimeout(function () {
      if (bar) bar.style.width = '74%';
      if (stepTxt) stepTxt.textContent = '스트레스 반응과 심리 이동 폭 계산 중...';
    }, 800);
    setTimeout(function () {
      if (bar) bar.style.width = '100%';
      if (stepTxt) stepTxt.textContent = state.pendingGroup ? '친구 그래프와 겹쳐 궁합 계산 중...' : '맞춤 리포트 완성!';
    }, 1550);
    setTimeout(function () {
      if (state.view === 'analyzing') finalizeAndOpenReport();
    }, 2200);
  }

  async function finalizeAndOpenReport() {
    var ordered = Q.QUESTIONS.map(function (q) {
      var a = state.answers[q.id];
      return { qId: q.id, most: a.most, least: a.least };
    });

    var scored = E.scoreAnswers(ordered);
    var mbtiStr = state.meta.mbtiSlots.every(Boolean) ? state.meta.mbtiSlots.join('') : '';
    var shortCode = E.generateShortCode();
    var record = {
      id: shortCode,
      short_code: shortCode,
      nickname: state.meta.nickname,
      gender: state.meta.gender,
      age_group: state.meta.age_group,
      mbti: mbtiStr,
      consent_stats: true,
      d_most: scored.raw.most.D, i_most: scored.raw.most.I, s_most: scored.raw.most.S, c_most: scored.raw.most.C,
      d_least: scored.raw.least.D, i_least: scored.raw.least.I, s_least: scored.raw.least.S, c_least: scored.raw.least.C,
      d_diff: scored.raw.diff.D, i_diff: scored.raw.diff.I, s_diff: scored.raw.diff.S, c_diff: scored.raw.diff.C,
      seg_g1: scored.seg_g1,
      seg_g2: scored.seg_g2,
      seg_g3: scored.seg_g3,
      code: scored.code,
      primary_type: scored.primary_type,
      profile: scored.profile,
      stress_gap_score: scored.stress_gap_score,
      stress_level: scored.stress_level,
      q_ver: Q.VERSION || 2,
      raw_answers: ordered,
      created_at: new Date().toISOString()
    };

    try { await S.saveResponse(record); } catch (e) { record._cloudOk = false; }
    clearDraft();
    state.currentResult = record;

    if (state.pendingGroup) {
      var grp = state.pendingGroup;
      state.pendingGroup = null;
      await joinGroupWithRecord(grp, record);
      return;
    }

    state.view = 'result';
    render();
  }

  /* ── VIEW 5: 개인 정밀 결과 리포트 ── */
  function renderResult() {
    var r = enrichRecord(state.currentResult);
    var p = r.profile;
    var mbtiCross = E.analyzeMbtiCross(r.mbti, r.seg_g3, r.primary_type);
    var localCodes = S.listLocalResponses().map(function (x) { return x.short_code; });
    var isOwner = localCodes.indexOf(r.short_code) >= 0;

    var html = '';
    /* 친구가 공유 링크로 열어 본 경우: 상단은 담백한 안내 1줄만 (테스트·궁합 버튼은 하단에 배치) */
    if (!isOwner) {
      html += '<section class="friend-view-banner">';
      html += '  <p><strong>' + esc(r.nickname) + '님</strong>이 공유한 DISC 결과 리포트예요.</p>';
      html += '</section>';
    }

    /* 1. 히어로 요약 카드 */
    html += '<section class="card">';
    html += '  <div class="row-between">';
    html += '    <span class="pill-tag"><span class="pill-dot"></span>대표 성향 유형</span>';
    html += '    <span class="member-meta">' + esc(r.nickname) + '님 리포트</span>';
    html += '  </div>';
    html += '  <h1 class="result-title">' + esc(p.name) + '<span class="result-type-code">(' + esc(r.primary_type) + ')</span></h1>';
    html += '  <div id="rarityStrip">' + rarityStripHtml(r.rarity) + '</div>';
    html += '  <p class="result-summary">' + esc(p.summary) + '</p>';
    html += '  <div class="axis-grid">';
    E.AXES.forEach(function (ax) {
      var meta = E.AXIS_META[ax];
      var val = r.seg_g3[ax];
      var isHigh = val >= 5;
      var pct = Math.round((val / 7) * 100);
      html += '<div class="axis-tile' + (isHigh ? ' is-high' : '') + '">';
      html += '  <div class="axis-tile-top">';
      html += '    <div class="axis-tile-label"><span class="axis-tile-name">' + meta.label + '</span><span class="axis-code-tag">' + ax + '</span></div>';
      html += '    <span class="axis-tile-score">' + val + '<span class="axis-tile-max">/7</span></span>';
      html += '  </div>';
      html += '  <div class="axis-meter"><div class="axis-meter-fill" style="width:' + pct + '%"></div></div>';
      html += '  <span class="axis-tile-desc">' + esc(meta.sub) + '</span>';
      html += '</div>';
    });
    html += '  </div>';
    if (mbtiCross) {
      html += '  <div class="mbti-cross-box" style="margin-top:12px;">';
      html += '    <div class="mbti-cross-head">' + esc(mbtiCross.headline) + '</div>';
      html += '    <ul class="mbti-bullet-list">';
      mbtiCross.bullets.forEach(function (b) {
        html += '<li><strong>' + esc(b.label) + '</strong> · ' + esc(b.text) + '</li>';
      });
      html += '    </ul>';
      html += '  </div>';
    }
    html += '  <p class="guide-line-note">28문항 응답을 1~7단계로 환산한 점수예요. 5단계 이상은 뚜렷한 강점 성향입니다.</p>';
    html += '</section>';

    /* 2. 성향 상세 해설 (17종 기본 + 내 실제 점수·극저점·사적 변화 맞춤 해설 결합) */
    var ins = E.buildPersonalInsights(r);
    html += '<section class="card">';
    html += '  <div class="card-head"><div><h2 class="card-title">' + esc(p.name) + ' 심층 해설</h2><p class="card-sub">' + esc(p.tagline) + '</p></div></div>';
    html += '  <div class="stack-sm">';
    html += '<div class="insight-item"><div class="insight-head" style="color:#0284C7"><span class="pill-dot"></span>핵심 강점</div><p>' + esc(ins.strengths) + '</p></div>';
    html += '<div class="insight-item"><div class="insight-head" style="color:#E11D48"><span class="pill-dot"></span>주의할 점 (맹점)</div><p>' + esc(ins.blindspots) + '</p>' + (ins.blindspotPersonal ? '<div class="insight-personal"><span class="personal-tag">내 성향 포인트</span><p>' + esc(ins.blindspotPersonal) + '</p></div>' : '') + '</div>';
    html += '<div class="insight-item"><div class="insight-head" style="color:#D97706"><span class="pill-dot"></span>핵심 동기와 두려움</div><p><strong>동기:</strong> ' + esc(ins.motivation) + '</p><p><strong>두려움:</strong> ' + esc(ins.fear) + '</p></div>';
    html += '<div class="insight-item"><div class="insight-head" style="color:#6366F1"><span class="pill-dot"></span>스트레스 받을 때 나오는 반응</div><p>' + esc(ins.stressPattern) + '</p>' + (ins.stressPersonal ? '<div class="insight-personal"><span class="personal-tag">내 성향 포인트</span><p>' + esc(ins.stressPersonal) + '</p></div>' : '') + '</div>';
    html += '<div class="insight-item"><div class="insight-head" style="color:#0D9488"><span class="pill-dot"></span>잘 맞는 환경 &amp; 성장 팁</div><p>' + esc(ins.bestEnv) + '</p><p><strong>성장 팁:</strong> ' + esc(ins.growthTip) + '</p>' + (ins.growthPersonal ? '<div class="insight-personal"><span class="personal-tag">내 맞춤 습관</span><p>' + esc(ins.growthPersonal) + '</p></div>' : '') + '</div>';
    html += '  </div>';
    html += '</section>';

    /* 3. 그래프 1(공적) · 그래프 2(사적) → 바로 변화 비교 → 그래프 3(통합) 순서로 맥락 연결 */
    function renderGraphCard(gc) {
      var out = '<section class="card">';
      out += '  <span class="graph-card-badge ' + gc.cls + '">' + gc.badge + '</span>';
      out += '  <h2 class="card-title" style="margin-bottom:8px;">' + gc.title + '</h2>';
      out += '  <p class="graph-explain">' + gc.what + '</p>';
      out += '  <div class="overlay-box">' + C.renderSingleProfileChart(gc.seg, gc.color, gc.tint, gc.uid) + '</div>';
      out += '  <div class="graph-score-strip">';
      E.AXES.forEach(function (ax) {
        var v = gc.seg[ax];
        var isHigh = v >= 5;
        out += '<div class="graph-score-pill' + (isHigh ? ' is-high ' + gc.cls : '') + '">' + E.AXIS_META[ax].short + '<strong>' + v + '</strong></div>';
      });
      out += '  </div>';
      out += '  <div class="reading-list">';
      gc.readings.forEach(function (rd, rIdx) {
        out += '<div class="reading-row"><div class="reading-row-head"><span class="reading-tag' + (rIdx === 1 ? ' is-low' : '') + '">' + esc(rd.tag) + '</span><span>' + esc(rd.label) + '</span></div>' + esc(rd.text) + '</div>';
      });
      out += '  </div>';
      out += '</section>';
      return out;
    }

    html += renderGraphCard({
      uid: 'pub', cls: 'g1', badge: '그래프 1 · 공적 자아', title: '남들이 보는 나 (사회적 적응)',
      what: '사회적 역할과 주변 환경의 요구, 타인의 기대에 맞추려 의식적으로 조절하는 행동 모습입니다.',
      seg: r.seg_g1, color: '#0284C7', tint: '#E0F2FE',
      readings: E.analyzeSingleGraph(r.seg_g1, 'public')
    });

    html += renderGraphCard({
      uid: 'pri', cls: 'g2', badge: '그래프 2 · 사적 자아', title: '진짜 나 (자연스러운 본래 성향)',
      what: '외부 기대에 맞춰 조절하지 않을 때 자연스럽게 나오는 본래 행동 선호입니다. 긴장이 풀리거나 압박을 받을 때 더 뚜렷하게 드러납니다.',
      seg: r.seg_g2, color: '#6366F1', tint: '#EEF2FF',
      readings: E.analyzeSingleGraph(r.seg_g2, 'private')
    });

    /* 4. 공적 ↔ 사적 이동 비교 오버레이 카드 (그래프 1·2 직후에 배치 + 겉·속 유형 반전 + 심층 심리 역동) */
    html += '<section class="card">';
    html += '  <div class="card-head"><div><h2 class="card-title">밖에서의 나 → 진짜 나, 얼마나 달라질까?</h2><p class="card-sub">위 그래프 1(파란 점선)과 그래프 2(보라 실선)를 겹쳐 봤어요. 두 선이 멀수록 평소 맞추느라 에너지를 많이 써요.</p></div></div>';
    if (r.shift.pubProfile && r.shift.priProfile) {
      html += '  <div class="type-switch-box">';
      html += '    <div class="type-switch-col"><span class="type-switch-eyebrow is-pub">밖에서의 모습</span><strong class="type-switch-name">' + esc(r.shift.pubProfile.name) + ' <span class="type-switch-code is-pub">' + esc(r.shift.pubType) + '</span></strong></div>';
      html += '    <span class="type-switch-arrow">' + (r.shift.typeSwitched ? '→' : '=') + '</span>';
      html += '    <div class="type-switch-col"><span class="type-switch-eyebrow is-pri">진짜 내면</span><strong class="type-switch-name">' + esc(r.shift.priProfile.name) + ' <span class="type-switch-code is-pri">' + esc(r.shift.priType) + '</span></strong></div>';
      html += '  </div>';
    }
    html += '  <div class="chart-legend">';
    html += '    <span class="legend-item" style="color:#0284C7;"><span class="legend-line dashed"></span>밖에서의 나</span>';
    html += '    <span class="legend-item" style="color:#6366F1;"><span class="legend-line"></span>진짜 나</span>';
    html += '    <span class="legend-item" style="color:#E05A47;"><span class="legend-line dashed"></span>중심선(4·보통)</span>';
    html += '  </div>';
    html += '  <div class="overlay-box">' + C.renderShiftChart(r.seg_g1, r.seg_g2) + '</div>';
    html += '  <div class="shift-list">';
    r.shift.points.forEach(function (pt) {
      var kind = pt.kind || 'same';
      var lbl = pt.label || pt.title || '';
      var badge = pt.badge || '';
      html += '<div class="shift-card">';
      html += '  <div class="shift-card-top">';
      html += '    <div class="shift-card-left"><span class="shift-axis-name">' + esc(lbl) + '</span>' + (badge ? '<span class="shift-delta-badge kind-' + kind + '">' + esc(badge) + '</span>' : '') + (pt.cue ? '<span class="shift-cue">' + esc(pt.cue) + '</span>' : '') + '</div>';
      if (typeof pt.from === 'number' && typeof pt.to === 'number') {
        if (pt.from === pt.to) {
          html += '    <div class="shift-nums"><span class="shift-num-tag">밖·진짜</span><strong class="num-same">' + pt.from + '</strong></div>';
        } else {
          html += '    <div class="shift-nums"><span class="shift-num-tag">밖</span><strong class="num-pub">' + pt.from + '</strong><span class="shift-arrow">→</span><span class="shift-num-tag">진짜</span><strong class="num-pri">' + pt.to + '</strong></div>';
        }
      }
      html += '  </div>';
      if (pt.desc) html += '  <p class="shift-desc">' + esc(pt.desc) + '</p>';
      html += '</div>';
    });
    html += '  </div>';
    if (Array.isArray(r.shift.deepPoints) && r.shift.deepPoints.length > 0) {
      html += '  <div class="deep-dynamics">';
      html += '    <div class="deep-dynamics-head">심층 심리 역동 · 핵심 상담 포인트</div>';
      r.shift.deepPoints.forEach(function (dp) {
        html += '<div class="deep-point tone-' + esc(dp.tone || 'slate') + '">';
        html += '  <div class="deep-point-top"><span class="deep-point-tag">' + esc(dp.tag) + '</span><strong class="deep-point-title">' + esc(dp.title) + '</strong></div>';
        var dpParas = Array.isArray(dp.paragraphs) && dp.paragraphs.length ? dp.paragraphs : [dp.text];
        dpParas.forEach(function (line) { html += '  <p>' + esc(line) + '</p>'; });
        html += '</div>';
      });
      html += '  </div>';
    }
    html += '  <div class="callout-amber">';
    html += '    <div class="callout-amber-head">에너지 소모 지수 ' + r.stress_gap_score + '점 · ' + esc(r.stress_level) + '</div>';
    var paras = r.shift.paragraphs || [r.shift.narrative];
    paras.forEach(function (line) { html += '<p>' + esc(line) + '</p>'; });
    html += '  </div>';
    html += '</section>';

    /* 5. 그래프 3 · 통합 유형 (앞선 1·2의 차이를 종합한 최종 패턴) + 접이식 정밀 수치표 */
    html += renderGraphCard({
      uid: 'int', cls: 'g3', badge: '그래프 3 · 통합 유형', title: '평소 나의 종합 패턴 (공적 − 사적)',
      what: '그래프 1(가장 가까운 모습)과 그래프 2(가장 먼 모습)의 차이를 계산해, 평소 일상에서 가장 뚜렷하게 드러나는 대표 유형을 보여줍니다.',
      seg: r.seg_g3, color: '#0D9488', tint: '#CCFBF1',
      readings: E.analyzeSingleGraph(r.seg_g3, 'integrated')
    });

    var hasRaw = typeof r.d_most === 'number' && typeof r.d_least === 'number';
    html += '<section class="card" style="padding:14px 16px;">';
    html += '  <details class="score-table-details">';
    html += '    <summary>내 3대 프로파일 정밀 수치표 보기 ' + (hasRaw ? '(원점수 · 1~7단계)' : '(1~7단계 비교)') + '</summary>';
    if (hasRaw) {
      html += '    <p class="score-table-note"><strong>역채점 안내:</strong> 사적 자아(그래프 2)는 "가장 먼 단어"를 고른 횟수예요. 원점수가 낮을수록 그래프 위쪽(강한 성향)에 놓입니다.</p>';
    }
    html += '    <table class="score-table"><thead><tr><th>영역</th><th>공적(1)</th><th>사적(2)</th><th>통합(3)</th></tr></thead><tbody>';
    E.AXES.forEach(function (ax) {
      var lowKey = ax.toLowerCase();
      var g1Txt = hasRaw ? (r[lowKey + '_most'] + ' <span>(' + r.seg_g1[ax] + '단계)</span>') : (r.seg_g1[ax] + '단계');
      var g2Txt = hasRaw ? (r[lowKey + '_least'] + ' <span>(' + r.seg_g2[ax] + '단계)</span>') : (r.seg_g2[ax] + '단계');
      var diffRaw = hasRaw ? r[lowKey + '_diff'] : null;
      var diffSign = hasRaw ? (diffRaw > 0 ? '+' + diffRaw : String(diffRaw)) : '';
      var g3Txt = hasRaw ? (diffSign + ' <span>(' + r.seg_g3[ax] + '단계)</span>') : (r.seg_g3[ax] + '단계');
      html += '<tr><td><strong>' + E.AXIS_META[ax].short + '</strong></td><td>' + g1Txt + '</td><td>' + g2Txt + '</td><td><strong>' + g3Txt + '</strong></td></tr>';
    });
    html += '    </tbody></table>';
    html += '  </details>';
    html += '</section>';

    /* 5. 카톡 공유 & 궁합 CTA (본인 vs 공유받은 친구 자동 분기) */
    html += '<section class="card stack-sm">';
    if (isOwner) {
      html += '  <button type="button" class="btn btn-primary btn-full" id="openCreateGroupBtn">친구에게 보내서 궁합 보기 (최대 4명)</button>';
      html += '  <div class="chip-grid chip-grid-2">';
      html += '    <button type="button" class="btn btn-outline" id="savePngBtn">결과 이미지 저장</button>';
      html += '    <button type="button" class="btn btn-outline" id="shareResultBtn">내 결과 카톡 공유</button>';
      html += '  </div>';
      html += '  <button type="button" class="btn btn-soft btn-sm btn-full" id="retakeBtn">처음으로 돌아가기</button>';
    } else {
      var myRecent = S.listLocalResponses()[0];
      var canInstantPair = Boolean(myRecent && myRecent.short_code !== r.short_code);
      if (canInstantPair) {
        var mr = enrichRecord(myRecent);
        html += '  <p class="card-sub" style="margin:0 0 6px;text-align:center;">이미 검사한 내 결과로 <strong>' + esc(r.nickname) + '님과 바로 궁합</strong>을 볼 수 있어요.</p>';
        html += '  <button type="button" class="btn btn-primary btn-full" id="instantPairBtn">내 최근 결과(' + esc(mr.nickname) + ' · ' + esc(mr.primary_type) + ')와 바로 궁합 보기</button>';
        html += '  <button type="button" class="btn btn-outline btn-full" id="friendJoinBottomBtn">새로 2분 테스트하고 ' + esc(r.nickname) + '님과 궁합 보기</button>';
      } else {
        html += '  <p class="card-sub" style="margin:0 0 6px;text-align:center;">나도 2분 테스트하면 <strong>' + esc(r.nickname) + '님과의 궁합과 소통법</strong>이 바로 열려요.</p>';
        html += '  <button type="button" class="btn btn-primary btn-full" id="friendJoinBottomBtn">나도 2분 테스트하고 ' + esc(r.nickname) + '님과 궁합 보기</button>';
      }
      html += '  <button type="button" class="btn btn-soft btn-sm btn-full" id="retakeBtn">혼자 내 DISC 테스트만 해 보기</button>';
    }
    html += '</section>';

    mainEl.innerHTML = html;
    S.getTypeStats().then(function (stats) { typeStats = stats; fillRarityStrip(); });

    function startCompatibilityWithShared() {
      var hostMember = Object.assign({}, r, { member_color: E.MEMBER_COLORS[0] });
      state.pendingGroup = {
        group_code: E.generateGroupCode(),
        title: r.nickname + '님과의 궁합',
        relation_type: 'FRIENDS',
        max_members: 4,
        members: [hostMember],
        created_at: new Date().toISOString()
      };
      state.meta.nickname = '';
      state.meta.mbtiSlots = ['', '', '', ''];
      startSurvey();
    }

    var instPairBtn = document.getElementById('instantPairBtn');
    if (instPairBtn) {
      instPairBtn.onclick = async function () {
        var myRec = S.listLocalResponses()[0];
        if (!myRec) return;
        instPairBtn.disabled = true;
        var hostMember = Object.assign({}, r, { member_color: E.MEMBER_COLORS[0] });
        var myMember = Object.assign({}, enrichRecord(myRec), { member_color: E.MEMBER_COLORS[1] });
        var grp = {
          group_code: E.generateGroupCode(),
          title: r.nickname + ' × ' + myMember.nickname + ' 궁합',
          relation_type: 'FRIENDS',
          max_members: 4,
          members: [hostMember, myMember],
          created_at: new Date().toISOString()
        };
        try { await S.saveGroup(grp); } catch (e) { grp._cloudOk = false; }
        state.currentGroup = grp;
        state.selectedPairIdx = 0;
        state.view = 'group';
        history.replaceState(null, '', '#group/' + encodeURIComponent(grp.group_code));
        render();
        showToast(r.nickname + '님과의 궁합 방을 만들었어요!');
      };
    }

    var fjTop = document.getElementById('friendJoinTopBtn');
    if (fjTop) fjTop.onclick = startCompatibilityWithShared;
    var fjBot = document.getElementById('friendJoinBottomBtn');
    if (fjBot) fjBot.onclick = startCompatibilityWithShared;

    var openGrp = document.getElementById('openCreateGroupBtn');
    if (openGrp) {
      openGrp.onclick = async function () {
        openGrp.disabled = true;
        var firstMember = Object.assign({}, r, { member_color: E.MEMBER_COLORS[0] });
        var grp = {
          group_code: E.generateGroupCode(),
          title: '',
          relation_type: 'FRIENDS',
          max_members: 4,
          members: [firstMember],
          created_at: new Date().toISOString()
        };
        try { await S.saveGroup(grp); } catch (e) { grp._cloudOk = false; }
        state.currentGroup = grp;
        state.selectedPairIdx = 0;
        state.view = 'group';
        history.replaceState(null, '', '#group/' + encodeURIComponent(grp.group_code));
        render();
        shareOrCopy('DISC 성향 궁합 초대', firstMember.nickname + '님과 DISC 성향 궁합을 겹쳐 보세요!', buildGroupShareUrl(grp), '궁합 방을 만들었어요! 초대 링크를 카톡에 붙여넣기 하세요.');
      };
    }
    var shareBtn = document.getElementById('shareResultBtn');
    if (shareBtn) {
      shareBtn.onclick = function () {
        shareOrCopy('DISC 테스트 · ' + r.nickname + '님 결과', buildResultShareText(r, p), buildResultShareUrl(r), '결과 링크를 복사했습니다. 카톡에 붙여넣기 하세요!');
      };
    }
    var savePng = document.getElementById('savePngBtn');
    if (savePng) {
      savePng.onclick = function () {
        var dataUrl = C.exportResultCardPng(r, p);
        shareOrSaveImage(dataUrl, 'disc_' + r.nickname + '_' + r.primary_type + '.png', r.nickname + '님 DISC 결과 이미지');
      };
    }
    document.getElementById('retakeBtn').onclick = function () {
      state.pendingGroup = null;
      state.view = 'home';
      window.location.hash = '#home';
      render();
    };
  }

  /* ── VIEW 6: 최대 4인 그룹 궁합 (모달·방이름 없이 1탭 생성, 카톡 링크 합류) ── */
  function renderGroup() {
    var g = state.currentGroup;
    var members = g.members || [];
    var isFull = members.length >= 4;
    var analysis = members.length >= 2 ? E.analyzeGroup(members, g.relation_type) : null;
    var defaultTitle = members.length === 2
      ? (members[0].nickname + ' × ' + members[1].nickname + ' 궁합 리포트')
      : (members.length >= 3 ? (members.length + '인 성향 궁합 리포트') : ((members[0] ? members[0].nickname + '님의 ' : '') + '성향 궁합 방'));

    var html = '';
    html += '<section class="card">';
    html += '  <div class="row-between">';
    html += '    <span class="pill-tag"><span class="pill-dot"></span>성향 궁합 · ' + members.length + '/4명</span>';
    html += '  </div>';
    html += '  <h1 class="result-title" style="font-size:20px;">' + esc(g.title || defaultTitle) + '</h1>';
    html += '  <div class="stack-sm" style="margin-top:10px;">';
    members.forEach(function (m, idx) {
      var mp = E.PROFILES[m.primary_type] || E.PROFILES.BAL;
      html += '<div class="member-row">';
      html += '  <div class="member-left"><span class="member-dot" style="background:' + esc(m.member_color || E.MEMBER_COLORS[idx % 4]) + '"></span>';
      html += '    <div><div class="member-name">' + esc(m.nickname) + ' <span class="member-meta">(' + esc(m.primary_type) + ' · ' + esc(mp.name) + ')</span></div>';
      html += '    <div class="member-meta">통합 ' + esc(m.code) + (m.mbti ? ' · ' + esc(m.mbti) : '') + ' · 에너지 소모 ' + m.stress_gap_score + '</div></div></div>';
      html += '  <button type="button" class="btn btn-outline btn-sm view-member-btn" data-idx="' + idx + '">개인표</button>';
      html += '</div>';
    });
    html += '  </div>';

    if (!isFull) {
      var myRecentGrp = S.listLocalResponses()[0];
      var canQuickJoinGrp = Boolean(myRecentGrp && !members.some(function (m) { return m.short_code === myRecentGrp.short_code; }));
      html += '  <div class="stack-sm" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border-soft);">';
      if (canQuickJoinGrp) {
        var mrg = enrichRecord(myRecentGrp);
        html += '    <button type="button" class="btn btn-primary btn-full" id="quickJoinGroupBtn">내 최근 결과(' + esc(mrg.nickname) + ' · ' + esc(mrg.primary_type) + ')로 바로 합류하기</button>';
      }
      html += '    <button type="button" class="btn btn-sky btn-full" id="shareInviteBtn">카톡으로 친구 초대하기 (남은 자리 ' + (4 - members.length) + '명)</button>';
      html += '    <button type="button" class="btn btn-outline btn-full" id="joinSurveyBtn">' + (canQuickJoinGrp ? '새로 검사해서 합류하기' : '나도 검사해서 이 방에 합류하기') + '</button>';
      html += '    <form class="paste-friend-box" id="pasteFriendForm" novalidate>';
      html += '      <label class="paste-friend-label" for="pasteFriendInput">이미 따로 검사한 친구가 있나요? 결과 링크를 붙여넣어 바로 추가하세요</label>';
      html += '      <div class="paste-friend-row">';
      html += '        <input id="pasteFriendInput" type="text" placeholder="친구 결과 링크(#result/...) 붙여넣기" autocomplete="off" />';
      html += '        <button type="submit" class="btn btn-soft btn-sm" id="pasteFriendBtn">추가</button>';
      html += '      </div>';
      html += '    </form>';
      html += '  </div>';
    }
    html += '</section>';

    if (!analysis) {
      html += '<section class="card"><p class="card-sub" style="margin:0;text-align:center;">초대 링크를 친구에게 보내 1명만 더 합류하면<br>중첩 그래프와 1:1 실전 소통 처방전이 바로 열립니다.</p></section>';
    } else {
      html += '<section class="card">';
      html += '  <div class="card-head"><div><h2 class="card-title">' + members.length + '인 중첩 프로파일 &amp; 격차 맵</h2><p class="card-sub">통합·공적·사적 탭을 눌러 비교해 보세요</p></div></div>';
      html += '  <div class="tab-bar" id="groupChartTabs">';
      [['g3', '통합 유형'], ['g1', '공적 자아'], ['g2', '사적 자아']].forEach(function (t) {
        html += '<button type="button" class="tab-btn' + (state.groupChartMode === t[0] ? ' is-active' : '') + '" data-mode="' + t[0] + '">' + t[1] + '</button>';
      });
      html += '  </div>';
      html += '  <div class="chart-legend">';
      members.forEach(function (m, idx) {
        var col = m.member_color || E.MEMBER_COLORS[idx % 4];
        html += '<span class="legend-item" style="color:' + col + ';"><span class="legend-line' + (idx % 2 === 1 ? ' dashed' : '') + '"></span>' + esc(m.nickname) + ' (' + esc(m.primary_type) + ')</span>';
      });
      html += '  </div>';
      var modeCallouts = (analysis.chartCalloutsByMode && analysis.chartCalloutsByMode[state.groupChartMode]) || analysis.chartCallouts;
      html += '  <div class="overlay-box">' + C.renderGroupChart(members, state.groupChartMode, modeCallouts) + '</div>';
      html += '</section>';

      html += '<section class="card">';
      html += '  <div class="card-head"><div><h2 class="card-title">그룹 에너지 밸런스</h2><p class="card-sub">최강 축: ' + E.AXIS_META[analysis.dominantAxis].short + ' (평균 ' + analysis.stats[analysis.dominantAxis].avg + ') · 보완 축: ' + E.AXIS_META[analysis.weakestAxis].short + ' (평균 ' + analysis.stats[analysis.weakestAxis].avg + ')</p></div></div>';
      html += '  <div class="stack-sm">';
      analysis.alerts.forEach(function (al) {
        html += '<div class="alert-box kind-' + esc(al.kind) + '"><div class="alert-title">' + esc(al.title) + '</div><p class="alert-detail">' + esc(al.detail) + '</p></div>';
      });
      html += '  </div>';
      html += '</section>';

      var activePair = analysis.pairs[state.selectedPairIdx] || analysis.pairs[0];
      html += '<section class="card">';
      html += '  <div class="card-head"><div><h2 class="card-title">1:1 궁합 &amp; 소통 처방전</h2><p class="card-sub">총 ' + analysis.pairs.length + '쌍 조합별 상세 비교</p></div><button type="button" class="btn btn-soft btn-sm" id="shareGroupImgTopBtn">이미지 공유</button></div>';
      if (analysis.pairs.length > 1) {
        html += '  <div class="pair-tabs">';
        analysis.pairs.forEach(function (pr, pIdx) {
          html += '<button type="button" class="pair-chip' + (pIdx === state.selectedPairIdx ? ' is-active' : '') + '" data-pidx="' + pIdx + '">' + esc(pr.a.nickname) + ' × ' + esc(pr.b.nickname) + '</button>';
        });
        html += '  </div>';
      }

      html += '  <div class="pair-score-box">';
      html += '    <div><div style="font-size:15px;font-weight:800;">' + esc(activePair.a.nickname) + ' (' + esc(activePair.a.primary_type) + ') × ' + esc(activePair.b.nickname) + ' (' + esc(activePair.b.primary_type) + ')</div>';
      html += '    <div class="member-meta">' + esc(activePair.chemTag) + ' · ' + esc(activePair.gapSummary || '') + '</div>';
      html += '    </div>';
      html += '    <div class="pair-score-num">' + activePair.score + '점</div>';
      html += '  </div>';
      if (activePair.summary) {
        html += '  <p class="pair-summary-box">' + esc(activePair.summary) + '</p>';
      }

      html += '  <div class="stack-sm">';
      var rowTones = ['tone-scene', 'tone-depth', 'tone-warn', 'tone-synergy', 'tone-stress'];
      activePair.rows.forEach(function (row, rIdx) {
        html += '<div class="insight-item ' + (rowTones[rIdx] || '') + '"><div class="row-between" style="margin-bottom:5px;"><strong style="font-size:13.5px;color:var(--ink-primary);">' + esc(row.label) + '</strong><span class="member-meta">' + esc(row.evidence) + '</span></div><p>' + esc(row.text) + '</p></div>';
      });
      html += '  </div>';

      html += '  <h3 class="card-title" style="font-size:14.5px;margin:16px 0 8px;">실전 소통 처방전 (Do / Don\'t)</h3>';
      html += '  <div class="stack-sm">';
      activePair.guides.forEach(function (gd) {
        html += '<div class="guide-card"><div class="guide-who-row"><span class="guide-who">' + esc(gd.title) + '</span>' + (gd.typePair ? '<span class="guide-type-pill">' + esc(gd.typePair) + '</span>' : '') + '</div>';
        html += '  <div class="guide-do"><span class="guide-badge">권장(Do)</span>' + esc(gd.doText) + '</div>';
        html += '  <div class="guide-dont"><span class="guide-badge">지양(Don\'t)</span>' + esc(gd.dontText) + '</div></div>';
      });
      html += '  </div>';

      html += '  <h3 class="card-title" style="font-size:14.5px;margin:16px 0 8px;">함께 합의할 관계 운영 원칙 3가지</h3>';
      html += '  <ol class="rule-list">';
      activePair.rules.forEach(function (rl) { html += '<li>' + esc(rl) + '</li>'; });
      html += '  </ol>';
      html += '  <div class="stack-sm" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border-soft);">';
      html += '    <button type="button" class="btn btn-primary btn-full" id="shareGroupImgBtn">이 궁합 결과 이미지로 공유하기</button>';
      html += '  </div>';
      html += '</section>';
    }

    mainEl.innerHTML = html;

    document.querySelectorAll('.view-member-btn').forEach(function (btn) {
      btn.onclick = function () {
        var m = members[Number(btn.getAttribute('data-idx'))];
        if (m) { state.currentResult = enrichRecord(m); state.view = 'result'; render(); }
      };
    });

    var qjGrpBtn = document.getElementById('quickJoinGroupBtn');
    if (qjGrpBtn) {
      qjGrpBtn.onclick = async function () {
        var myRec = S.listLocalResponses()[0];
        if (!myRec) return;
        qjGrpBtn.disabled = true;
        await joinGroupWithRecord(g, myRec);
      };
    }

    var pasteForm = document.getElementById('pasteFriendForm');
    if (pasteForm) {
      pasteForm.onsubmit = async function (ev) {
        ev.preventDefault();
        var inp = document.getElementById('pasteFriendInput');
        var btn = document.getElementById('pasteFriendBtn');
        var rawVal = inp ? inp.value.trim() : '';
        if (!rawVal) { showToast('친구의 결과 공유 링크를 붙여넣어 주세요.'); return; }
        if (btn) btn.disabled = true;
        var friendRec = await resolveFriendRecord(rawVal);
        if (btn) btn.disabled = false;
        if (!friendRec) {
          showToast('결과를 찾지 못했어요. 친구의 결과 공유 링크(#result/...)를 그대로 붙여넣어 주세요.');
          return;
        }
        await joinGroupWithRecord(g, friendRec);
      };
    }

    var shareInv = document.getElementById('shareInviteBtn');
    if (shareInv) {
      shareInv.onclick = function () {
        var hostNick = (members[0] && members[0].nickname) ? members[0].nickname : '친구';
        shareOrCopy('DISC 성향 궁합 초대', hostNick + '님과 성향 그래프를 겹쳐 궁합을 확인해 보세요!', buildGroupShareUrl(g), '초대 링크를 복사했습니다. 카톡에 바로 붙여넣기 하세요!');
      };
    }

    var joinSurv = document.getElementById('joinSurveyBtn');
    if (joinSurv) {
      joinSurv.onclick = function () {
        state.pendingGroup = g;
        state.meta.nickname = '';
        state.meta.mbtiSlots = ['', '', '', ''];
        startSurvey();
      };
    }

    document.querySelectorAll('#groupChartTabs .tab-btn').forEach(function (btn) {
      btn.onclick = function () { state.groupChartMode = btn.getAttribute('data-mode'); renderGroup(); };
    });

    document.querySelectorAll('.pair-chip').forEach(function (btn) {
      btn.onclick = function () { state.selectedPairIdx = Number(btn.getAttribute('data-pidx')); renderGroup(); };
    });

    function triggerGroupImageShare() {
      var pair = analysis.pairs[state.selectedPairIdx] || analysis.pairs[0];
      var dataUrl = C.exportGroupCardPng(g, analysis, pair, state.groupChartMode);
      var fname = 'disc_궁합_' + pair.a.nickname + '_' + pair.b.nickname + '.png';
      shareOrSaveImage(dataUrl, fname, pair.a.nickname + ' × ' + pair.b.nickname + ' 궁합 리포트');
    }
    var shareGrpImg = document.getElementById('shareGroupImgBtn');
    if (shareGrpImg && analysis) shareGrpImg.onclick = triggerGroupImageShare;
    var shareGrpImgTop = document.getElementById('shareGroupImgTopBtn');
    if (shareGrpImgTop && analysis) shareGrpImgTop.onclick = triggerGroupImageShare;
  }

  /* ── 전역 이벤트 ── */
  document.getElementById('brandHomeBtn').onclick = function () {
    state.pendingGroup = null;
    state.view = 'home';
    window.location.hash = '#home';
    render();
  };

  var closeImg1 = document.getElementById('closeImageModalBtn');
  var closeImg2 = document.getElementById('closeImageModalBtn2');
  if (closeImg1) closeImg1.onclick = closeImagePreviewModal;
  if (closeImg2) closeImg2.onclick = closeImagePreviewModal;
  if (imgModalEl) imgModalEl.onclick = function (ev) { if (ev.target === imgModalEl) closeImagePreviewModal(); };
  var dlImgBtn = document.getElementById('downloadPreviewImgBtn');
  if (dlImgBtn) {
    dlImgBtn.onclick = function () {
      if (!previewDownloadState.dataUrl) return;
      var a = document.createElement('a');
      a.href = previewDownloadState.dataUrl;
      a.download = previewDownloadState.filename;
      a.click();
      showToast('이미지를 저장했어요. 안 되면 위 이미지를 길게 눌러 저장해 주세요.');
    };
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && imgModalEl && !imgModalEl.hidden) {
      closeImagePreviewModal();
    }
  });

  window.addEventListener('hashchange', handleHash);
  handleHash();
})();
