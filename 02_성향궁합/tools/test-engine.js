/* 결맵 채점·프로파일·그룹 궁합 엔진 자동 검증 스크립트 (Node.js) */
'use strict';

var assert = require('assert');
var Q = require('../web/questions.js');
var E = require('../web/engine.js');

var passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  [PASS] ' + name);
}

console.log('=== 결맵 engine.js & questions.js 검증 ===');

/* 1. 28문항 구조 무결성 검증 */
test('28문항 모두 존재하고 각 문항에 D/I/S/C 4개 보기가 정확히 1개씩 있다', function () {
  assert.strictEqual(Q.QUESTIONS.length, 28);
  var seenTexts = new Set();
  Q.QUESTIONS.forEach(function (q, idx) {
    assert.strictEqual(q.id, idx + 1);
    assert.strictEqual(q.options.length, 4);
    var axes = q.options.map(function (o) { return o.axis; }).sort().join('');
    assert.strictEqual(axes, 'CDIS', q.id + '번 문항 축 누락');
    q.options.forEach(function (o) {
      assert.ok(o.text && o.text.length >= 2 && o.text.length <= 12, '키워드 길이 이탈: ' + o.text);
      assert.ok(o.hint && o.hint.length >= 6, '보조 설명 누락: ' + o.text);
      assert.ok(!seenTexts.has(o.text), '중복 키워드 발견: ' + o.text);
      seenTexts.add(o.text);
    });
  });
});

/* 2. 변환식 전 범위(0~28, -28~+28) 경계값 및 4축 단조성 검증 */
test('그래프 I(최고) 변환식이 4축 모두 0~28 전 범위에서 1~7 단조 증가한다', function () {
  E.AXES.forEach(function (ax) {
    var prev = 1;
    for (var n = 0; n <= 28; n++) {
      var seg = E.toSegmentMost(n, ax);
      assert.ok(seg >= 1 && seg <= 7);
      assert.ok(seg >= prev);
      prev = seg;
    }
    assert.strictEqual(E.toSegmentMost(28, ax), 7);
  });
  /* D=11은 공적에서 6단계 */
  assert.strictEqual(E.toSegmentMost(11, 'D'), 6);
});

test('그래프 II(최소·역채점) 변환식이 4축 모두 0~28 전 범위에서 7~1 단조 감소한다', function () {
  E.AXES.forEach(function (ax) {
    var prev = 7;
    for (var n = 0; n <= 28; n++) {
      var seg = E.toSegmentLeast(n, ax);
      assert.ok(seg >= 1 && seg <= 7);
      assert.ok(seg <= prev);
      prev = seg;
    }
    assert.strictEqual(E.toSegmentLeast(28, ax), 1);
  });
  assert.strictEqual(E.toSegmentLeast(3, 'D'), 6);
});

test('그래프 III(차이) 변환식이 4축 모두 -28~+28 전 범위에서 1~7 단조 증가한다', function () {
  E.AXES.forEach(function (ax) {
    var prev = 1;
    for (var d = -28; d <= 28; d++) {
      var seg = E.toSegmentDiff(d, ax);
      assert.ok(seg >= 1 && seg <= 7);
      assert.ok(seg >= prev);
      prev = seg;
    }
    assert.strictEqual(E.toSegmentDiff(-28, ax), 1);
    assert.strictEqual(E.toSegmentDiff(28, ax), 7);
  });
  assert.strictEqual(E.toSegmentDiff(6, 'D'), 6);
});

/* 3. 실전 응답 채점 시뮬레이션 */
function makeAnswers(mostCounts, leastCounts) {
  /* 정확한 합계 28을 만족하면서 most !== least인 28문항 시퀀스를 생성 */
  var mList = [];
  var lList = [];
  E.AXES.forEach(function (ax) {
    for (var i = 0; i < mostCounts[ax]; i++) mList.push(ax);
    for (var j = 0; j < leastCounts[ax]; j++) lList.push(ax);
  });
  assert.strictEqual(mList.length, 28);
  assert.strictEqual(lList.length, 28);
  /* 중복 없는 순환 시프트 탐색 (most[x]+least[x]<=28이면 0..27 중 해 존재) */
  var shift = -1;
  for (var s = 0; s < 28; s++) {
    var ok = true;
    for (var j = 0; j < 28; j++) {
      if (mList[j] === lList[(j + s) % 28]) { ok = false; break; }
    }
    if (ok) { shift = s; break; }
  }
  assert.ok(shift >= 0, '테스트 픽스처 중복 없는 매칭 없음');
  var out = [];
  for (var k = 0; k < 28; k++) {
    out.push({ qId: k + 1, most: mList[k], least: lList[(k + shift) % 28] });
  }
  return out;
}

test('DI 유형 응답 채점: 합계 28/28/0, 프로파일 DI, 한글 조사 오류 없음', function () {
  var ans = makeAnswers({ D: 10, I: 10, S: 2, C: 6 }, { D: 4, I: 5, S: 13, C: 6 });
  var res = E.scoreAnswers(ans);
  assert.strictEqual(res.raw.most.D + res.raw.most.I + res.raw.most.S + res.raw.most.C, 28);
  assert.strictEqual(res.raw.least.D + res.raw.least.I + res.raw.least.S + res.raw.least.C, 28);
  assert.strictEqual(res.raw.diff.D + res.raw.diff.I + res.raw.diff.S + res.raw.diff.C, 0);
  assert.strictEqual(res.seg_g1.D, 6);
  assert.strictEqual(res.seg_g2.D, 6);
  assert.strictEqual(res.seg_g3.D, 6);
  assert.strictEqual(res.seg_g3.S, 1);
  assert.strictEqual(res.primary_type, 'DI');
  assert.strictEqual(res.profile.name, '실행형 추진가');
  assert.strictEqual(res.shift.points.length, 4);
  assert.strictEqual(res.shift.points.map(function (p) { return p.axis; }).join(''), 'DISC');
  assert.ok(Array.isArray(res.shift.deepPoints) && res.shift.deepPoints.length >= 1);
  assert.ok(res.shift.pubType && res.shift.priType);
  var ins = E.buildPersonalInsights(res);
  assert.ok(ins.blindspotPersonal && ins.blindspotPersonal.indexOf('단계') >= 0);
  assert.ok(res.shift.narrative.indexOf('1으로') === -1 && res.shift.narrative.indexOf('6로') === -1);
});

test('완전 균등 응답(7-7-7-7 / 7-7-7-7) 및 약간 S 선호 일반 응답은 D 뻥튀기 없이 BAL(4-4-4-4)', function () {
  var eq = E.scoreAnswers(makeAnswers({ D: 7, I: 7, S: 7, C: 7 }, { D: 7, I: 7, S: 7, C: 7 }));
  assert.strictEqual(eq.primary_type, 'BAL');
  assert.strictEqual(eq.code, '4-4-4-4');
  var mild = E.scoreAnswers(makeAnswers({ D: 6, I: 7, S: 8, C: 7 }, { D: 8, I: 6, S: 6, C: 8 }));
  assert.strictEqual(mild.primary_type, 'BAL');
  assert.strictEqual(mild.code, '4-4-4-4');
  var balIns = E.buildPersonalInsights(eq);
  assert.ok(balIns.strengths && eq.shift.deepPoints.length >= 1, '균형형 엣지 케이스도 심층 분석 정상 생성');
});

test('실측 수렴 타당도 회귀 검증: 종이 원점수(DI 6-5-1-4·사적 DC 6-4-1-5, DC) 및 v2·v1 레거시 호환이 정확하다', function () {
  /* 종이 실측 원점수(N 제외 28보정) v3 NORM 수렴 */
  var bPaperAns = makeAnswers({ D: 10, I: 9, S: 3, C: 6 }, { D: 4, I: 5, S: 13, C: 6 });
  var bPaperRes = E.scoreAnswers(bPaperAns);
  assert.strictEqual(bPaperRes.primary_type, 'DI');
  assert.strictEqual(bPaperRes.code, '6-5-1-4');
  assert.strictEqual([bPaperRes.seg_g2.D, bPaperRes.seg_g2.I, bPaperRes.seg_g2.S, bPaperRes.seg_g2.C].join('-'), '6-4-1-5');
  assert.strictEqual(bPaperRes.shift.pubType, 'DI');
  assert.strictEqual(bPaperRes.shift.priType, 'DC');

  var jPaperAns = makeAnswers({ D: 10, I: 3, S: 7, C: 8 }, { D: 4, I: 10, S: 7, C: 7 });
  var jPaperRes = E.scoreAnswers(jPaperAns);
  assert.strictEqual(jPaperRes.primary_type, 'DC');
  assert.strictEqual(jPaperRes.shift.pubType, 'DC');

  /* v2 응답(q_ver=2) 하위 호환 유지 확인 */
  assert.strictEqual(E.toSegmentDiff(8, 'D', 2), 6);
  assert.strictEqual(E.toSegmentMost(11, 'D', 2), 6);

  /* 구문항(q_ver 없는 과거 DB 응답) 레거시 호환 유지 확인 */
  var legG3 = {
    D: E.toSegmentDiff(2, 'D', true),
    I: E.toSegmentDiff(6, 'I', true),
    S: E.toSegmentDiff(-6, 'S', true),
    C: E.toSegmentDiff(-2, 'C', true)
  };
  assert.strictEqual(E.classifyProfile(legG3, { D: 2, I: 6, S: -6, C: -2 }, { D: 11, I: 10, S: 4, C: 3 }, true), 'DI');
  assert.strictEqual([legG3.D, legG3.I, legG3.S, legG3.C].join('-'), '6-5-1-4');
});

test('심층 심리 역동 회귀 검증: 저점 하락(I:2→1) 외향 오독 및 고점 조정(D:6→5) 오독 방지', function () {
  /* I:2→1, D:4→7인 CD 패턴: I=2를 "호탕·외향적"으로 오독하면 안 됨 */
  var cdShift = E.analyzeShift({ D: 4, I: 2, S: 2, C: 7 }, { D: 7, I: 1, S: 4, C: 7 }, { D: 6, I: 1, S: 2, C: 7 });
  var cdText = cdShift.deepPoints.map(function (d) { return d.text; }).join(' ');
  assert.strictEqual(cdText.indexOf('호탕하고 활력 있게'), -1, 'I=2를 호탕·외향으로 오독함');
  assert.ok(cdText.indexOf('주도형(D)') >= 0, 'D 4→7 상승 역동이 잡혀야 함');

  /* D:6→5, I:5→5, C:2→6인 DI→CD 패턴: D=6→5를 억지 끌어올림으로 오독하지 않고 C 상승·냉철 내면 및 D 고정 포착 */
  var diShift = E.analyzeShift({ D: 6, I: 5, S: 2, C: 2 }, { D: 5, I: 5, S: 1, C: 6 }, { D: 6, I: 5, S: 1, C: 4 });
  var diText = diShift.deepPoints.map(function (d) { return d.text; }).join(' ');
  assert.strictEqual(diText.indexOf('6단계까지 끌어올려'), -1, 'D 6→5 소폭 조정을 억지 끌어올림으로 오독함');
  assert.ok(diText.indexOf('주도형(D)') >= 0 && diText.indexOf('신중형(C)') >= 0, 'D 고정과 C 상승이 함께 설명되어야 함');
  assert.ok(diText.indexOf('기준이 꽤 까다롭고') >= 0, '상승 축 C의 냉철한 내면 묘사가 나와야 함');
});

test('2~4인 그룹 궁합: 2인=1쌍, 3인=3쌍, 4인=6쌍 및 현실 장면·겉속 반전·1:1 처방·희귀도(실제 인원) 검증', function () {
  var m1 = Object.assign({ id: 'u1', nickname: '민수', member_color: E.MEMBER_COLORS[0] },
    E.scoreAnswers(makeAnswers({ D: 11, I: 9, S: 2, C: 6 }, { D: 3, I: 5, S: 14, C: 6 })));
  var m2 = Object.assign({ id: 'u2', nickname: '지연', member_color: E.MEMBER_COLORS[1] },
    E.scoreAnswers(makeAnswers({ D: 11, I: 3, S: 6, C: 8 }, { D: 3, I: 12, S: 9, C: 4 })));
  var m3 = Object.assign({ id: 'u3', nickname: '현우', member_color: E.MEMBER_COLORS[2] },
    E.scoreAnswers(makeAnswers({ D: 2, I: 11, S: 10, C: 5 }, { D: 12, I: 2, S: 4, C: 10 })));
  var m4 = Object.assign({ id: 'u4', nickname: '서아', member_color: E.MEMBER_COLORS[3] },
    E.scoreAnswers(makeAnswers({ D: 3, I: 4, S: 10, C: 11 }, { D: 11, I: 10, S: 4, C: 3 })));

  /* 개인 희귀도: DB 실제 인원(stats/types) 기준. 100명 미만은 희귀 배지 없음, 집계·같은 유형이 없으면 칸 숨김 */
  var counts = {};
  Object.keys(E.PROFILES).forEach(function (k) { counts[k] = 10; });
  counts.CD = 2; /* 16유형×10 + 2 = 162명 */
  var rareCD = E.calcPersonalRarity('CD', counts);
  assert.strictEqual(rareCD.ratioText, '162명 중 2명');
  assert.strictEqual(rareCD.pct, 1.2);
  assert.strictEqual(rareCD.isRare, true, '162명 중 1.2%는 희귀 유형');
  assert.strictEqual(E.calcPersonalRarity('S', counts).isRare, false, '6.2%는 희귀 아님');
  assert.strictEqual(E.calcPersonalRarity('CD', { S: 40, CD: 1 }).isRare, false, '100명 미만이면 희귀 표시 안 함');
  assert.ok(E.calcPersonalRarity('CD', { S: 40, CD: 1 }).note.indexOf('41명') >= 0, '적은 표본 안내 누락');
  assert.strictEqual(E.calcPersonalRarity('CD', null), null, '집계 없으면 숨김');
  assert.strictEqual(E.calcPersonalRarity('DC', { S: 5 }), null, '같은 유형 0명이면 숨김');

  var g2 = E.analyzeGroup([m1, m2], 'FRIENDS');
  assert.strictEqual(g2.pairs.length, 1);
  assert.ok(g2.alerts.some(function (a) { return a.axis === 'D'; }), '주도권 경합 경고 누락');
  assert.ok(g2.alerts.some(function (a) { return a.axis === 'S'; }), '완충재 부족 경고 누락');
  assert.ok(g2.chartCalloutsByMode && g2.chartCalloutsByMode.g1 && g2.chartCalloutsByMode.g2 && g2.chartCalloutsByMode.g3, '탭별 차트 콜아웃 누락');
  assert.ok(g2.chartCallouts.every(function (c) { return c.label.indexOf('단계 격차') === -1; }), '난해한 N단계 격차 표기가 없어야 함');

  var pr = g2.pairs[0];
  assert.ok(pr.summary && pr.summary.length > 40, '관계 핵심 총평 누락');
  assert.ok(pr.gapSummary && pr.gapSummary.indexOf('단계 격차') === -1, '직관적 gapSummary 누락');
  assert.strictEqual(pr.rarity, undefined, '궁합 희귀도는 근거가 없어 뺌');
  assert.strictEqual(pr.rows.length, 5, '5개 퍼스널 분석 카드가 모두 생성되어야 함');
  assert.strictEqual(pr.rows[0].text.indexOf('한쪽으로 쏠리지 않고'), -1, '맹탕 포춘쿠키 문구 제거 확인');
  assert.ok(pr.rows[1].label.indexOf('겉↔속') >= 0, '겉↔속 반전 궁합 카드 누락');
  assert.strictEqual(pr.rows.map(function (r) { return r.text; }).join(' ').indexOf('과(와)'), -1, '기계적 조사 표기 없어야 함');
  assert.strictEqual(pr.guides.length, 2);
  assert.notStrictEqual(pr.guides[0].doText, pr.guides[1].doText, 'DI와 DC 소통 처방전이 서로 달라야 함');
  assert.strictEqual(pr.rules.length, 3);
  assert.ok(pr.rules[0].indexOf('민수님이') >= 0 && pr.rules[0].indexOf('지연님이') >= 0, '원칙 1에 실제 이름·역할 분담이 들어가야 함');
  assert.ok(pr.rules[1].indexOf('예고 한마디') >= 0, '침묵형 타임아웃 예고 멘트 누락');
  assert.ok(g2.alerts.every(function (a) { return a.detail.indexOf('구분') === -1; }), '구분 대신 단계 용어 통일');

  /* 극과 극 정반대(CD 6-1-3-7 × IS 2-7-7-1) 검증: 2축 정반대 콜아웃, 정직한 점수, from×to 맞춤 처방 */
  var oppGrp = E.analyzeGroup([
    { id: 'oa', nickname: '도윤', primary_type: 'CD', seg_g1: { D: 6, I: 1, S: 2, C: 7 }, seg_g2: { D: 6, I: 1, S: 3, C: 6 }, seg_g3: { D: 6, I: 1, S: 3, C: 7 } },
    { id: 'ob', nickname: '서연', primary_type: 'IS', seg_g1: { D: 1, I: 7, S: 6, C: 1 }, seg_g2: { D: 4, I: 7, S: 7, C: 1 }, seg_g3: { D: 2, I: 7, S: 7, C: 1 } }
  ], 'FRIENDS');
  var oppPair = oppGrp.pairs[0];
  assert.strictEqual(oppGrp.chartCallouts.length, 0, '그래프 위 말풍선 콜아웃은 깔끔하게 제거됨');
  assert.ok(oppPair.score < 76, '4축 정반대(20칸 차)에 82점 립서비스를 주면 안 됨');
  assert.ok(oppPair.gapSummary.indexOf('정반대') >= 0, 'gapSummary에 정반대 표기 필요');
  assert.ok(oppPair.rows[0].text.indexOf('동선') >= 0, '극과 극 실제 대화 장면이 나와야 함');
  assert.ok(oppPair.rows[1].text.indexOf('서연') >= 0 && oppPair.rows[1].text.indexOf('1→4') >= 0, '겉↔속 변화(D 1→4)가 포착되어야 함');
  assert.ok(oppPair.guides[0].doText.indexOf('도윤님은 평소') >= 0 && oppPair.guides[1].doText.indexOf('서연님은 평소') >= 0, '말하는 사람 습관이 처방전에 반영되어야 함');

  /* 종이 점수(6-5-1-4 vs 6-1-2-4, 공적 C=5)에서도 바닥 S=2가 아닌 C가 보완 역할로 잡히는지 확인 */
  var pPaper = E.analyzeGroup([
    { id: 'pa', nickname: '가은', primary_type: 'DI', seg_g1: { D: 6, I: 6, S: 1, C: 4 }, seg_g2: { D: 6, I: 4, S: 1, C: 5 }, seg_g3: { D: 6, I: 5, S: 1, C: 4 } },
    { id: 'pb', nickname: '도윤', primary_type: 'DC', seg_g1: { D: 6, I: 2, S: 4, C: 5 }, seg_g2: { D: 6, I: 1, S: 2, C: 4 }, seg_g3: { D: 6, I: 1, S: 2, C: 4 } }
  ], 'FRIENDS').pairs[0];
  assert.ok(pPaper.rows[3].evidence.indexOf('도윤 신중(') >= 0, '바닥 S=2 대신 신중(C)이 보완 축으로 선택되어야 함');

  var g3 = E.analyzeGroup([m1, m2, m3], 'FRIENDS');
  assert.strictEqual(g3.pairs.length, 3);

  var g4 = E.analyzeGroup([m1, m2, m3, m4], 'FRIENDS');
  assert.strictEqual(g4.pairs.length, 6);
});

test('URL 공유 payload 인코딩/디코딩 한글 왕복 일치', function () {
  var sample = { n: '민수', g: 'M', a: '20s_late', m: 'ENTJ', c: 'K7M2P9', g1: [6, 5, 2, 4] };
  var dec = E.decodeSharePayload(E.encodeSharePayload(sample));
  assert.deepStrictEqual(dec, sample);
});

test('MBTI × DISC 교차 비교 코멘트가 정상 생성되고 잘못된 값은 null 반환', function () {
  var c1 = E.analyzeMbtiCross('INFP', { D: 3, I: 6, S: 5, C: 2 });
  assert.ok(c1 && c1.text.indexOf('내향') >= 0);
  var c2 = E.analyzeMbtiCross('ENTJ', { D: 6, I: 5, S: 1, C: 4 });
  assert.ok(c2 && c2.headline.indexOf('ENTJ') >= 0);
  assert.strictEqual(E.analyzeMbtiCross('', { D: 4, I: 4, S: 4, C: 4 }), null);
  assert.strictEqual(E.analyzeMbtiCross('XXXX', { D: 4, I: 4, S: 4, C: 4 }), null);
});

/* 4. 의도적 오류 주입(실패해야 정상인 케이스 검증) */
test('오류 주입: 27문항 제출, 중복 선택, 5인 그룹은 반드시 예외를 던진다', function () {
  assert.throws(function () { E.scoreAnswers([]); }, /28문항/);
  var bad = makeAnswers({ D: 7, I: 7, S: 7, C: 7 }, { D: 7, I: 7, S: 7, C: 7 });
  bad[0].least = bad[0].most;
  assert.throws(function () { E.scoreAnswers(bad); }, /같은 항목/);
  assert.throws(function () { E.analyzeGroup([{}, {}, {}, {}, {}], 'FRIENDS'); }, /2~4명/);
});

console.log('\n전체 ' + passed + '개 검증 통과!');
