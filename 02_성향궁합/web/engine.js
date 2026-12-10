/* 결맵(GyeolMap) 정밀 채점 · 프로파일 해석 · 최대 4인 그룹 궁합 엔진
 * 브라우저(window.GyeolEngine)와 Node.js(module.exports) 공용 모듈.
 * 마스턴(1928)의 4축 이론(D 추진 / I 교감 / S 안정 / C 기준)만 참고한 100% 독자 대칭 변환식·유형명·해석 로직.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GyeolEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var AXES = ['D', 'I', 'S', 'C'];

  var AXIS_META = {
    D: { key: 'D', label: '주도형', short: '주도(D)', sub: '목표 · 결단', eng: 'Dominance', color: '#E11D48', bg: '#FFF1F2', highDesc: '목표·속도·결단 중심', lowDesc: '협력·신중·위임 선호' },
    I: { key: 'I', label: '사교형', short: '사교(I)', sub: '소통 · 활력', eng: 'Influence', color: '#D97706', bg: '#FFFBEB', highDesc: '소통·활력·공감 중심', lowDesc: '절제·객관·독립 선호' },
    S: { key: 'S', label: '안정형', short: '안정(S)', sub: '배려 · 조화', eng: 'Steadiness', color: '#059669', bg: '#ECFDF5', highDesc: '배려·꾸준함·조화 중심', lowDesc: '변화·속도·긴장감 선호' },
    C: { key: 'C', label: '신중형', short: '신중(C)', sub: '분석 · 원칙', eng: 'Conscientious', color: '#2563EB', bg: '#EFF6FF', highDesc: '분석·원칙·완성도 중심', lowDesc: '유연·직관·큰그림 선호' }
  };

  var RELATION_META = {
    FRIENDS: { key: 'FRIENDS', label: '친구', tone: '약속·여행·일상 대화', conflictCtx: '모임 일정이나 의견이 엇갈릴 때' },
    COUPLE:  { key: 'COUPLE',  label: '연인·부부', tone: '감정 표현·생활 리듬·중요 결정', conflictCtx: '서운함이 쌓이거나 다툼이 생겼을 때' },
    WORK:    { key: 'WORK',    label: '직장·팀', tone: '역할 분담·피드백·마감 운영', conflictCtx: '업무 방향이나 우선순위가 부딪칠 때' },
    FAMILY:  { key: 'FAMILY',  label: '가족', tone: '생활 습관·배려 방식·가정 의사결정', conflictCtx: '가족 간 기대치나 속도가 다를 때' }
  };

  var MEMBER_COLORS = ['#0284C7', '#6366F1', '#0D9488', '#D97706'];

  /* ── 1. 독자 1~7 세그먼트 변환식 (v3 실측 10인·호불호 균형 28문항 기준 · 합계 보존) ──
   * v3 28문항(1~18 중립·긍정, 19~28 호불호 1:1 매칭)과 한국인 실측 기저율을 합계 보존으로 정렬:
   * 완전 균등(7-7-7-7) 및 약간 S 선호 무난형은 중심선 4-4-4-4(BAL)에 유지되면서,
   * D 공적 회피·I 공적 선호·C 사적 경계가 실제 종이 규준과 자연스럽게 수렴함.
   * V2_NORM(q_ver=2)·LEGACY_NORM(q_ver 미기록)은 과거 공유 링크 하위 호환 전용.
   */
  var NORM = {
    most:  { D: [6.0, 2.2], I: [7.3, 2.2], S: [7.7, 2.2], C: [7.0, 2.2] },
    least: { D: [7.9, 2.0], I: [6.0, 2.1], S: [6.6, 2.0], C: [7.5, 2.0] },
    diff:  { D: [-1.9, 3.9], I: [1.3, 3.9], S: [1.1, 3.9], C: [-0.5, 3.9] }
  };

  var V2_NORM = {
    most:  { D: [6.5, 2.3], I: [7.0, 2.3], S: [7.5, 2.3], C: [7.0, 2.3] },
    least: { D: [7.6, 2.2], I: [6.8, 2.1], S: [6.6, 2.1], C: [7.0, 2.1] },
    diff:  { D: [-1.1, 3.8], I: [0.2, 3.8], S: [0.9, 3.8], C: [0.0, 3.8] }
  };

  var LEGACY_NORM = {
    most:  { D: [5.5, 2.5], I: [6.7, 2.3], S: [8.8, 2.2], C: [7.0, 2.3] },
    least: { D: [10.4, 2.5], I: [5.0, 1.8], S: [4.6, 1.8], C: [8.0, 2.0] },
    diff:  { D: [-4.9, 4.2], I: [1.7, 3.2], S: [4.2, 3.2], C: [-1.0, 3.2] }
  };

  function getNorm(normVer) {
    if (normVer === true || normVer === 1) return LEGACY_NORM;
    if (normVer === 2) return V2_NORM;
    return NORM;
  }

  function clampSeg(v) {
    return Math.max(1, Math.min(7, Math.round(v)));
  }

  function toSegmentMost(n, axis, normVer) {
    var src = getNorm(normVer);
    var p = src.most[axis] || [7.0, 2.2];
    return clampSeg(4 + (n - p[0]) / p[1]);
  }

  /* 그래프 II(최소 값 / 사적 자아)는 역채점: 적게 배제할수록 상단(7), 많이 배제할수록 하단(1) */
  function toSegmentLeast(n, axis, normVer) {
    var src = getNorm(normVer);
    var p = src.least[axis] || [7.0, 2.0];
    return clampSeg(4 - (n - p[0]) / p[1]);
  }

  /* 그래프 III(차이 / 통합 유형): diff = most - least (-28 ~ +28) */
  function toSegmentDiff(d, axis, normVer) {
    var src = getNorm(normVer);
    var p = src.diff[axis] || [0.0, 3.9];
    return clampSeg(4 + (d - p[0]) / p[1]);
  }

  /* 1~7단계 자연어 표기 */
  function segWithRo(n) {
    return n + '단계로';
  }

  /* ── 2. 독자 17종 행동유형 백과 (심층 상담 리포트 밀도) ── */
  var PROFILES = {
    D: {
      code: 'D', name: '결단형 리더', badge: '단독 주도형',
      tagline: '망설임 없이 방향을 잡고 끝까지 밀어붙이는 돌파 에너지',
      summary: '목표가 보이면 불필요한 절차와 눈치 보기를 걷어내고 곧장 실행에 옮기는 타입이에요. 위기 상황에서도 주저하지 않고 직접 결론을 내릴 때 가장 큰 힘을 발휘해요.',
      strengths: '결정이 빠르고 바로 실행에 옮기며, 위기 상황에서도 흔들리지 않고 목표를 끝까지 밀어붙여요.',
      blindspots: '결과를 서두르다 주변 속도를 놓치기 쉽고, 답답할 때 직설적인 말투가 상대에게 압박으로 느껴질 수 있어요.',
      motivation: '내 뜻대로 결정할 수 있는 자율권과, 도전적인 목표를 실제로 이뤄내는 성취감에서 힘을 얻어요.',
      fear: '통제력을 잃거나 결정이 끝없이 미뤄지는 답답한 상황, 주도권을 빼앗기는 걸 가장 싫어해요.',
      stressPattern: '압박이 커지면 말수가 짧아지고 지시·단정 어조가 강해지며, 느린 상대를 기다리지 않고 직접 처리하려 들어요.',
      bestEnv: '확실한 재량권과 빠른 성과 피드백이 주어지는 역동적인 환경에서 가장 힘을 발휘해요.',
      growthTip: '결론을 내리기 전 상대가 생각할 숨 고르기 시간(S)을 먼저 건네고, 지시 대신 선택지를 제시하는 연습을 해 보세요.'
    },
    I: {
      code: 'I', name: '소통형 에너자이저', badge: '단독 사교형',
      tagline: '어색한 공기를 순식간에 바꾸는 활력과 연결의 에너지',
      summary: '사람들과 활발하게 에너지를 주고받으며 영감을 얻고, 긍정적인 리액션으로 주변의 의욕을 끌어올리는 타입이에요. 자유로운 대화와 새로운 시도가 열리는 자리에서 가장 빛나요.',
      strengths: '누구와도 금방 친해지고 설득력이 좋으며, 어색한 분위기를 부드럽게 녹이는 밝은 에너지를 가졌어요.',
      blindspots: '흥미가 식으면 세부 마감이 느슨해질 수 있고, 상대의 무반응이나 차가운 태도에 거절감을 크게 느끼기 쉬워요.',
      motivation: '따뜻한 호응과 인정, 자유롭고 즐거운 분위기, 사람들과 생동감 있게 어울리는 시간에서 에너지를 얻어요.',
      fear: '무시당하거나 소외되는 느낌, 차갑고 경직된 침묵, 끝없는 단순 반복 작업을 가장 힘들어해요.',
      stressPattern: '에너지를 소진하면 평소 밝은 표정이 급격히 꺼지거나, 서운한 감정을 즉각 쏟아낸 뒤 금방 지쳐버려요.',
      bestEnv: '소통이 열려 있고 아이디어와 개성이 환영받는 활기찬 환경에서 가장 힘을 발휘해요.',
      growthTip: '아이디어가 떠올랐을 때 핵심 마감과 체크리스트(C) 3줄만 먼저 적어 두면 실행력과 신뢰도가 함께 올라가요.'
    },
    S: {
      code: 'S', name: '신뢰형 서포터', badge: '단독 안정형',
      tagline: '흔들리는 순간에도 사람과 리듬을 지켜 내는 신뢰의 중심',
      summary: '과장 없이 한결같은 태도로 곁을 지키며, 서로 다른 성향 사이에서 부드러운 완충재 역할을 하는 타입이에요. 한 번 맡은 약속은 끝까지 책임져요.',
      strengths: '상대 이야기를 끝까지 잘 들어주고 성실하며, 갈등을 부드럽게 누그러뜨려 오래 갈수록 깊은 신뢰를 쌓아요.',
      blindspots: '남을 배려하느라 거절이나 불편한 본심을 미루다 속으로 지칠 수 있고, 예고 없는 급격한 변화에 피로감이 커요.',
      motivation: '서로 존중하는 평온한 관계, 예측 가능한 생활·업무 흐름, 진심 어린 감사와 신뢰에서 힘을 얻어요.',
      fear: '갑작스러운 계획 뒤집기, 날카로운 정면 충돌, 누군가 상처받는 불안정한 분위기를 가장 피하고 싶어해요.',
      stressPattern: '갈등이 커지면 겉으로는 맞추면서 속으로 문을 닫고, 한계점에 다다르면 조용히 거리를 두거나 완고하게 버텨요.',
      bestEnv: '역할과 일정이 안정적이고 서로의 속도를 존중하는 따뜻한 환경에서 가장 힘을 발휘해요.',
      growthTip: '관계가 깨질까 봐 삼키던 요구 사항을 작은 일부터 분명하게(D) 한 문장씩 말로 꺼내는 연습을 해 보세요.'
    },
    C: {
      code: 'C', name: '분석형 설계자', badge: '단독 신중형',
      tagline: '흐트러짐 없는 논리와 높은 기준으로 완성도를 빚는 분석가',
      summary: '감정이나 분위기에 휩쓸리지 않고 사실·근거·원리를 바탕으로 가장 합리적인 답을 설계하는 타입이에요. 남들이 놓치는 허점까지 미리 막아 내는 완성도의 기준점이에요.',
      strengths: '상황을 날카롭게 분석하고 객관적으로 판단하며, 체계적인 구조를 설계해 실수와 리스크를 미리 차단해요.',
      blindspots: '완벽을 기하려다 결정과 실행 타이밍이 늦어질 수 있고, 팩트 위주의 건조한 화법이 의도와 달리 차갑게 비칠 수 있어요.',
      motivation: '명확한 원칙과 논리적 타당성, 전문성을 인정받는 것, 빈틈없는 결과물을 완성할 때 보람을 느껴요.',
      fear: '근거 없는 주먹구구식 진행, 기준 미달의 실수, 논리 없이 감정만 앞세우는 압박을 가장 싫어해요.',
      stressPattern: '압박이 쌓이면 대화를 줄이고 혼자 자료와 기준에 몰두하며, 상대의 논리적 허점을 냉철하게 지적하는 방어 태도가 강해져요.',
      bestEnv: '명확한 기준과 집중할 독립 공간, 논리적인 의사결정 문화가 보장되는 환경에서 가장 힘을 발휘해요.',
      growthTip: '80% 완성 단계에서 먼저 공유해 속도를 맞추고, 팩트 전달 앞에 짧은 공감(I) 한 마디를 먼저 얹어 보세요.'
    },
    DI: {
      code: 'DI', name: '실행형 추진가', badge: '주도·사교형',
      tagline: '강력한 목표 추진력과 활력 있는 설득력이 결합된 에너지 발산형',
      summary: '뚜렷한 목표가 주어지면 망설이지 않고 판을 키우며, 주변 사람들을 설득하고 분위기를 끌어올려 단기간에 가시적인 성과를 만들어 내는 타입이에요.',
      strengths: '결정이 빠르고 바로 실행에 옮기며, 타인의 호응을 이끌어내는 설득력과 화술로 새로운 도전을 거침없이 열어젖혀요.',
      blindspots: '조급함과 인내심 부족으로 세밀한 점검보다 결과에 치중하기 쉽고, 속도가 느린 상대에게 답답함을 직설적으로 표출할 수 있어요.',
      motivation: '스스로 주도권을 쥐고 도전적인 성취를 이루는 것, 빠른 피드백, 타인의 인정과 활기찬 분위기에서 힘을 얻어요.',
      fear: '통제력을 잃거나 남에게 이용당하는 느낌, 지루한 반복과 아무 변화 없는 정체 상태를 가장 싫어해요.',
      stressPattern: '압박이 커지면 평소 높은 사교 에너지(I)가 급격히 꺼지고, 말수가 줄거나 상대의 허점을 날카롭고 단정적으로 지적해요.',
      bestEnv: '자율적인 재량권과 빠른 성과 피드백이 주어지는 역동적인 환경에서 가장 힘을 발휘해요.',
      growthTip: '결론을 서두르기 전 핵심 디테일을 한 번 더 점검하고, 상대가 생각할 시간(S)을 기다려 주는 여유를 길러 보세요.'
    },
    DS: {
      code: 'DS', name: '완주형 실행가', badge: '주도·안정형',
      tagline: '요란하지 않지만 한 번 잡은 목표는 끝까지 완주하는 저력의 실천가',
      summary: '겉으로 과장하지 않지만 속에는 흔들리지 않는 추진력과 뚝심이 자리한 실전 완주형이에요. 무리한 도박보다 확실한 목표를 정해 묵묵히 끝까지 밀어붙여요.',
      strengths: '흔들리지 않는 지구력과 완주력이 뛰어나며, 위기 상황에서도 침착하게 결단해 실질적인 결과를 만들어 내요.',
      blindspots: '한 번 굳힌 방식이나 기준을 쉽게 바꾸려 하지 않는 고집이 있고, 감정 표현이 적어 속마음을 알기 어렵다는 오해를 살 수 있어요.',
      motivation: '확실하고 지속 가능한 성과, 안정적으로 통제되는 진행, 믿고 맡길 수 있는 파트너십을 중요하게 여겨요.',
      fear: '근거 없는 즉흥 변경, 실속 없는 말잔치, 통제 밖에서 벌어지는 혼란스러운 상황을 싫어해요.',
      stressPattern: '스트레스가 커지면 외부 조언을 닫고 혼자 묵묵히 버티며, 선을 넘는 간섭이나 압박에는 단호하게 선을 그어요.',
      bestEnv: '목표가 분명하고 불필요한 눈치 싸움 없이 묵직하게 실행할 수 있는 환경에서 가장 힘을 발휘해요.',
      growthTip: '진행 중인 생각과 과정을 중간중간 짧게 말로 공유(I)하면 주변의 불필요한 오해가 크게 줄어듭니다.'
    },
    DC: {
      code: 'DC', name: '전략형 문제해결사', badge: '주도·신중형',
      tagline: '감정보다 본질·논리·효율로 구조를 돌파하는 독립 설계형',
      summary: '높은 주도성과 객관적 기준·분석력이 결합된 전략적 문제해결형이에요. 겉치레보다 본질·논리·효율·높은 완성도를 최우선으로 두며, 한 번 세운 기준은 타협 없이 밀어붙여요.',
      strengths: '복잡한 문제의 본질을 꿰뚫고 분위기에 흔들리지 않으며, 높은 품질 기준과 완결성을 끝까지 관철하는 추진력이 있어요.',
      blindspots: '의도와 달리 차갑거나 무뚝뚝해 보일 수 있고, 칭찬·공감 표현에 인색해 자신만의 높은 기준을 타인에게도 엄격히 적용하기 쉬워요.',
      motivation: '독자적 판단과 자율성, 논리적 타당성, 효율적 시스템 구축과 전문성 인정을 받을 때 가장 큰 동기를 느껴요.',
      fear: '통제권 침해, 비논리적 간섭, 자신의 기준에 미달하는 결과나 무능해 보이는 상황을 가장 경계해요.',
      stressPattern: '압박이 심해지면 감정적 소통 창구를 닫고 침묵·거리 두기로 전환하며, 비판적이거나 "내가 직접 처리하고 말지" 단독 모드로 바뀌어요.',
      bestEnv: '명확한 기준과 독립적 자율 공간, 논리적 의사결정 문화가 보장되는 환경에서 가장 힘을 발휘해요.',
      growthTip: '팩트 전달 전 짧은 긍정·공감 표현(I)을 한 문장 먼저 덧붙여 의도치 않은 거리감을 줄여 보세요.'
    },
    ID: {
      code: 'ID', name: '설득형 리더', badge: '사교·주도형',
      tagline: '사람의 마음을 먼저 움직여 목표까지 함께 이끄는 견인형',
      summary: '사람을 끌어당기는 매력과 일을 밀고 나가는 결단력을 함께 지닌 비전 견인형이에요. 딱딱한 지시보다 재미·공감·비전으로 주변의 호응을 모아 빠르게 변화를 만들어요.',
      strengths: '강한 설득력과 카리스마, 빠른 아이디어 실행력을 갖췄고 서로 다른 사람들을 한 방향으로 모으는 힘이 커요.',
      blindspots: '낙관적인 일정 추정으로 마감에 쫓기거나 디테일을 놓칠 수 있고, 주도권과 주목을 동시에 원해 상대 발언을 끊을 수 있어요.',
      motivation: '사람들과 함께 만드는 가시적 성과, 자유로운 자기표현, 시선을 끄는 새로운 도전에서 큰 에너지를 얻어요.',
      fear: '무반응과 냉소적 평가, 틀에 갇힌 반복 루틴, 자신의 영향력이 막히는 답답한 상황을 싫어해요.',
      stressPattern: '일이 뜻대로 안 풀리면 조급해지며 말의 속도가 빨라지거나, 흥미를 잃고 새 주제로 시선을 돌려 버리는 경향이 있어요.',
      bestEnv: '사람과 기획이 맞물려 빠르게 반응과 성과가 보이는 역동적인 환경에서 가장 힘을 발휘해요.',
      growthTip: '큰 결정을 내리기 직전 5분만 현실 리스크와 실행 순서(C)를 함께 점검할 파트너와 짝을 이뤄 보세요.'
    },
    IS: {
      code: 'IS', name: '공감형 조율가', badge: '사교·안정형',
      tagline: '밝은 공감과 부드러운 배려로 사람 사이를 자연스럽게 잇는 관계형',
      summary: '누구에게나 편안하게 다가가 마음을 여는 힘이 탁월한 따뜻한 관계 연결형이에요. 경쟁보다 협력과 조화를 중시하며, 자리의 누구도 소외되지 않도록 온기를 지켜요.',
      strengths: '자연스러운 친화력과 경청 능력으로 갈등을 부드럽게 녹이고, 상대의 장점을 정확히 찾아 따뜻한 피드백을 건네줘요.',
      blindspots: '좋은 게 좋은 거라며 불편한 결정을 미루기 쉽고, 거절하지 못해 남의 부담까지 떠안다가 속으로 지칠 위험이 있어요.',
      motivation: '화목하고 따뜻한 관계, 서로 응원하는 분위기, 누군가에게 실질적인 힘이 되는 보람을 느낄 때 행복해해요.',
      fear: '날카로운 정면 다툼, 차가운 거절과 무관심, 소중한 관계가 서먹해지는 상황을 가장 힘들어해요.',
      stressPattern: '갈등이 생기면 겉으로는 애써 웃으며 넘기다 속으로 감정이 쌓이고, 혼자 있을 때 피로감이 한꺼번에 몰려와요.',
      bestEnv: '서로 신뢰하고 소통이 따뜻한 팀·커뮤니티 환경에서 가장 힘을 발휘해요.',
      growthTip: '배려와 별개로 "여기까지는 어렵다"는 분명한 경계(D·C)를 미리 정해 두면 관계와 에너지를 함께 지킬 수 있어요.'
    },
    IC: {
      code: 'IC', name: '아이디어 기획가', badge: '사교·신중형',
      tagline: '풍부한 발상과 디테일한 기준을 동시에 붙잡는 세련된 기획형',
      summary: '사람들이 반응할 포인트를 감각적으로 포착하면서도, 막상 결과물을 만들 때는 기준과 완성도를 깐깐하게 챙기는 감각·논리 겸비형이에요.',
      strengths: '트렌드 감각과 세련된 표현력이 뛰어나고, 아이디어를 구조화해 디테일까지 놓치지 않는 높은 퀄리티 감수성을 가졌어요.',
      blindspots: '보여지는 매력과 완벽한 완성도를 동시에 신경 쓰다 스스로 에너지 소모와 내면 긴장이 커질 수 있어요.',
      motivation: '독창적이면서도 완성도 높은 결과물을 만들고, 감각과 전문성을 함께 인정받는 순간에 가장 큰 보람을 느껴요.',
      fear: '어설픈 퀄리티로 평가받는 것, 개성과 감각을 억누르는 획일적인 지시를 싫어해요.',
      stressPattern: '겉으로는 여유 있게 소통하지만 내면에서는 기준 미달에 대한 검열과 완벽주의적 긴장이 빠르게 쌓여요.',
      bestEnv: '창의적 발상과 정교한 마감이 동시에 인정받는 기획·브랜딩 환경에서 가장 힘을 발휘해요.',
      growthTip: '초안 단계에서는 완벽 기준을 잠시 낮추고 빠르게 시험해 본 뒤 다듬는 루틴을 만들어 보세요.'
    },
    SD: {
      code: 'SD', name: '실속형 추진가', badge: '안정·주도형',
      tagline: '부드러운 태도 뒤에 흔들리지 않는 실행 기준을 품은 실속형',
      summary: '평소에는 차분하고 배려심이 깊어 보이지만, 핵심 원칙이나 꼭 끝내야 할 목표 앞에서는 의외로 단단하게 밀어붙이는 외유내강형이에요.',
      strengths: '안정적으로 진행을 관리하고 묵묵히 문제를 해결하며, 주변을 안심시키면서도 목표를 놓치지 않는 균형감이 있어요.',
      blindspots: '속내와 불만을 잘 드러내지 않아 한계치에 다다를 때까지 주변이 눈치채지 못할 수 있어요.',
      motivation: '실질적으로 작동하는 안정된 성과, 예측 가능한 협력, 꾸준하고 탄탄한 성장을 원해요.',
      fear: '준비 없는 돌발 혼란, 무책임한 태도, 끝없이 에너지를 빼앗는 소모전을 싫어해요.',
      stressPattern: '부담이 쌓이면 겉으로는 조용히 감당하다가, 임계점을 넘으면 단호하게 관계를 정리하거나 방향을 꺾어 버려요.',
      bestEnv: '역할이 명확하고 실질적인 진전이 차근차근 쌓이는 신뢰 중심 환경에서 가장 힘을 발휘해요.',
      growthTip: '부담이 한계에 닿기 전에 중간 신호를 가볍게 말로 꺼내는 연습을 해 보세요.'
    },
    SI: {
      code: 'SI', name: '친화형 중재자', badge: '안정·사교형',
      tagline: '편안한 미소와 안정된 호흡으로 모두의 긴장을 풀어 주는 소통형',
      summary: '과하게 앞장서지 않으면서도 주변 사람들을 자연스럽게 편안하게 만드는 포용적 중재형이에요. 상대의 속도와 기분을 세심하게 읽고, 갈등이 번지기 전에 부드럽게 다리를 놓아요.',
      strengths: '상대 이야기를 끝까지 잘 들어주고 정서적으로 깊이 공감하며, 갈등을 부드럽게 중재해 오래 함께할수록 편해져요.',
      blindspots: '결단을 내려야 할 때 주변 눈치를 보며 타이밍을 놓치기 쉽고, 자기 의견을 뒤로 미루다 서운함이 쌓일 수 있어요.',
      motivation: '갈등 없는 조화, 따뜻한 유대감, 함께 웃고 의지할 수 있는 편안한 관계에서 큰 힘을 얻어요.',
      fear: '급작스러운 정면 충돌, 강압적이고 차가운 분위기, 누군가를 실망시키는 일을 가장 부담스러워해요.',
      stressPattern: '긴장이 높아지면 상대 기분을 맞추느라 자기 에너지를 과도하게 쓰고, 뒤늦게 지쳐 무기력감에 빠지기 쉬워요.',
      bestEnv: '서로 속도를 존중하고 대화가 부드럽게 오가는 환경에서 가장 힘을 발휘해요.',
      growthTip: '모두의 기분을 먼저 맞추려 하기보다 오늘 가장 중요한 내 우선순위 1개를 먼저 말해 보세요.'
    },
    SC: {
      code: 'SC', name: '체계형 완성가', badge: '안정·신중형',
      tagline: '차분한 지구력과 꼼꼼한 원칙으로 오차 없는 신뢰를 쌓는 장인형',
      summary: '요란하게 튀기보다 정해진 기준과 절차를 성실하게 지켜 가장 안정적이고 오차 없는 결과물을 만드는 정교한 장인형이에요. 한 번 믿고 맡기면 끝까지 빈틈없이 챙겨 내요.',
      strengths: '정확도가 높고 한결같이 성실하며, 일정과 품질을 체계적으로 관리해 감정 기복 없이 꾸준한 신뢰감을 줘요.',
      blindspots: '갑작스러운 변수나 즉흥적 방향 전환에 스트레스가 크고, 새로운 도전을 지나치게 신중히 미룰 위험이 있어요.',
      motivation: '명확한 가이드라인, 예측 가능한 안정감, 오차 없이 깔끔하게 마감된 결과를 볼 때 보람을 느껴요.',
      fear: '근거 없는 급변경, 준비되지 않은 돌발 압박, 실수로 인해 신뢰가 훼손되는 상황을 싫어해요.',
      stressPattern: '예측이 깨지면 불안이 올라오며 세부 사항을 반복 확인하거나 조용히 방어적으로 움츠러들어요.',
      bestEnv: '기준과 일정이 명확하고 꼼꼼함이 제대로 인정받는 안정적인 환경에서 가장 힘을 발휘해요.',
      growthTip: '불확실한 상황에서도 "일단 작게 시험해 보기" 실험 구간을 의식적으로 허용해 보세요.'
    },
    CD: {
      code: 'CD', name: '혁신형 분석가', badge: '신중·주도형',
      tagline: '빈틈없는 분석으로 비효율을 꿰뚫고 과감히 구조를 바꾸는 개선형',
      summary: '단순히 규칙만 지키는 데 그치지 않고, 더 합리적이고 완벽한 구조가 보이면 과감하게 개편하는 고밀도 문제 해결형이에요. 냉철한 검증 기준과 타협 없는 결단력이 동시에 작동해요.',
      strengths: '원인을 정확히 진단하고 구조를 꿰뚫어 효율적인 시스템을 다시 설계하며, 높은 기준을 끝까지 관철하는 추진력이 있어요.',
      blindspots: '기준에 못 미치는 진행이나 비논리적 대응에 날카로워지기 쉽고, 옳고 그름을 앞세워 상대와 거리감을 만들 수 있어요.',
      motivation: '더 완성도 높은 구조 설계, 명확한 합리성, 고난도 문제를 깔끔하게 돌파할 때 가장 큰 성취감을 느껴요.',
      fear: '비효율의 방치, 근거 없는 감정적 억지, 검증되지 않은 무모한 강행을 가장 싫어해요.',
      stressPattern: '압박이 커지면 감정 소통 창구를 닫고 냉소적 어조가 강해지거나, 타인을 배제한 채 단독으로 결론을 내려 버려요.',
      bestEnv: '근거 중심 토론과 높은 자율성·전문성이 존중되는 환경에서 가장 힘을 발휘해요.',
      growthTip: '개선안이나 팩트를 꺼내기 전 기존 노력에 대한 짧은 인정(I) 한 문장을 먼저 건네면 설득력이 두 배가 됩니다.'
    },
    CI: {
      code: 'CI', name: '논리형 커뮤니케이터', badge: '신중·사교형',
      tagline: '복잡한 논리를 부드럽고 명쾌한 언어로 풀어 전달하는 설명형',
      summary: '속으로는 꼼꼼하게 근거와 구조를 챙기면서도, 겉으로는 상대가 이해하기 쉽게 센스 있게 풀어내는 균형형 소통가예요. 차분한 분석 기준 위에 호감 있는 표현력을 얹는 타입이에요.',
      strengths: '복잡한 내용을 명쾌하게 설명해 설득하고, 근거와 공감을 아우르며 세련되고 정돈된 소통을 이끌어요.',
      blindspots: '상대에게 잘 보이고 싶은 마음과 완벽해야 한다는 기준이 겹쳐 보이지 않는 긴장과 감정 노동이 쌓이기 쉬워요.',
      motivation: '잘 정리된 전문성으로 인정받기, 깊이 있는 지적 교류와 호감 있는 소통에서 에너지를 얻어요.',
      fear: '준비 부족이 드러나는 순간, 근거 없는 비난이나 무례한 분위기를 가장 피하고 싶어해요.',
      stressPattern: '피로가 쌓이면 겉으로는 여유 있게 웃지만 속으로 모든 디테일을 검열하며, 혼자만의 회복 시간이 절실해져요.',
      bestEnv: '전문성과 소통 능력이 동시에 빛나는 기획·교육·컨설팅 환경에서 가장 힘을 발휘해요.',
      growthTip: '모든 사람을 논리와 매력 둘 다로 만족시키려 하기보다 핵심 포인트 1곳에 집중해 에너지를 아껴 보세요.'
    },
    CS: {
      code: 'CS', name: '원칙형 관리자', badge: '신중·안정형',
      tagline: '원칙과 배려의 균형으로 팀의 안정성과 품질을 끝까지 지키는 관리형',
      summary: '정확한 기준을 중시하면서도 사람을 거칠게 몰아세우지 않는 차분한 수호형이에요. 정돈된 방식으로 보이지 않는 리스크를 미리 막아 내고, 조직과 관계가 흔들리지 않게 받쳐 줘요.',
      strengths: '리스크를 정밀하게 관리하고 차분하고 예의 바르게 소통하며, 꾸준하고 예측 가능한 고품질 실행력을 보여줘요.',
      blindspots: '갈등과 실수를 둘 다 피하려다 결정이 지나치게 조심스러워질 수 있고, 변화를 먼저 제안하기 어려워해요.',
      motivation: '질서 있고 안전한 환경, 명확한 기대치, 실수 없이 안정적으로 기여할 때 편안함과 보람을 느껴요.',
      fear: '통제 불능의 혼란, 준비 없는 급발진, 날 선 감정 대립을 가장 힘들어해요.',
      stressPattern: '압박이 커지면 말수를 줄이고 규정·절차 뒤에 숨어 방어하며, 내면의 걱정이 오래 남아요.',
      bestEnv: '서로 존중하는 문화 속에서 체계와 완성도가 중시되는 환경에서 가장 힘을 발휘해요.',
      growthTip: '확신이 100%가 아니더라도 내 판단을 먼저 한 번 제안해 보는 작은 주도권(D)을 연습해 보세요.'
    },
    BAL: {
      code: 'BAL', name: '유연형 올라운더', badge: '4축 균형형',
      tagline: '상황과 상대에 맞춰 4가지 성향을 유연하게 발휘하는 적응형',
      summary: '어느 한 극단에 치우치지 않고 주도·사교·안정·신중이 고르게 분포한 상황 적응형이에요. 모임이나 팀에서 부족한 역할을 자연스럽게 메우며 다양한 성향과 두루 호흡을 맞춰요.',
      strengths: '상황 적응력이 높고 다양한 성향을 폭넓게 이해하며, 팀의 빈자리를 채우는 유연한 조율력이 뛰어나요.',
      blindspots: '상황과 상대에 맞추느라 정작 내 뚜렷한 색깔이나 우선순위가 흐려질 수 있고, 결정이 길어질 수 있어요.',
      motivation: '균형 잡힌 협업, 다채로운 경험, 상황에 딱 맞는 합리적인 해법을 찾을 때 즐거움을 느껴요.',
      fear: '한 가지 방식만 강요받는 경직된 틀이나 극단적인 갈등 강요를 싫어해요.',
      stressPattern: '역할 요구가 한꺼번에 몰리면 모든 쪽에 맞추려다 방향을 잃고 쉽게 에너지가 소진돼요.',
      bestEnv: '다양한 역할과 협력이 오가는 유연한 환경에서 가장 힘을 발휘해요.',
      growthTip: '지금 이 장면에서 내가 가장 앞세울 성향 1가지를 의식적으로 정하고 움직여 보세요.'
    }
  };

  /* ── 3. 원점수 계산 & 프로파일 분류 ── */
  function scoreAnswers(answers) {
    if (!Array.isArray(answers) || answers.length !== 28) {
      throw new Error('28문항 응답이 모두 필요합니다.');
    }
    var most = { D: 0, I: 0, S: 0, C: 0 };
    var least = { D: 0, I: 0, S: 0, C: 0 };

    for (var i = 0; i < answers.length; i++) {
      var a = answers[i];
      if (!a || !AXIS_META[a.most] || !AXIS_META[a.least]) {
        throw new Error((i + 1) + '번 문항의 선택 값이 올바르지 않습니다.');
      }
      if (a.most === a.least) {
        throw new Error((i + 1) + '번 문항에서 최고와 최소는 같은 항목일 수 없습니다.');
      }
      most[a.most] += 1;
      least[a.least] += 1;
    }

    var diff = {};
    var segG1 = {};
    var segG2 = {};
    var segG3 = {};
    var stressGap = 0;

    for (var k = 0; k < AXES.length; k++) {
      var ax = AXES[k];
      diff[ax] = most[ax] - least[ax];
      segG1[ax] = toSegmentMost(most[ax], ax);
      segG2[ax] = toSegmentLeast(least[ax], ax);
      segG3[ax] = toSegmentDiff(diff[ax], ax);
      stressGap += Math.abs(segG1[ax] - segG2[ax]);
    }

    var primaryType = classifyProfile(segG3, diff, most);
    var profile = PROFILES[primaryType] || PROFILES.BAL;
    var shift = analyzeShift(segG1, segG2, segG3, diff);

    return {
      raw: { most: most, least: least, diff: diff },
      seg_g1: segG1,
      seg_g2: segG2,
      seg_g3: segG3,
      code: [segG3.D, segG3.I, segG3.S, segG3.C].join('-'),
      primary_type: primaryType,
      profile: profile,
      stress_gap_score: stressGap,
      stress_level: stressGap >= 8 ? '높음' : stressGap >= 4 ? '보통' : '안정',
      shift: shift
    };
  }

  function zDiff(d, axis, normVer) {
    var src = getNorm(normVer);
    var p = src.diff[axis] || [0.0, 3.9];
    return (d - p[0]) / p[1];
  }

  function classifyProfile(segG3, diff, most, normVer) {
    var ranked = AXES.slice().sort(function (a, b) {
      if (segG3[b] !== segG3[a]) return segG3[b] - segG3[a];
      if (diff) {
        var zb = zDiff(diff[b], b, normVer);
        var za = zDiff(diff[a], a, normVer);
        if (Math.abs(zb - za) > 1e-6) return zb - za;
      }
      if (most && most[b] !== most[a]) return most[b] - most[a];
      return AXES.indexOf(a) - AXES.indexOf(b);
    });

    var top1 = ranked[0];
    var top2 = ranked[1];
    var v1 = segG3[top1];
    var v2 = segG3[top2];

    /* 모든 축이 중심선(4) 이하로 고르면 올라운더 균형형 */
    if (v1 <= 4) return 'BAL';
    /* 1위만 뚜렷하게 중심선 위이고 2위는 중심선 미만이거나 3단계 이상 격차면 단독형 */
    if (v2 <= 3 || (v1 - v2 >= 3 && v2 <= 4)) return top1;
    var pairKey = top1 + top2;
    return PROFILES[pairKey] ? pairKey : top1;
  }

  /* ── 4-A. 그래프 I / II / III 개별 맞춤 해석 (짧은 2줄 핵심 불릿) ── */
  function analyzeSingleGraph(seg, kind) {
    var ranked = AXES.slice().sort(function (a, b) { return seg[b] - seg[a]; });
    var highs = ranked.filter(function (ax) { return seg[ax] >= 5; });
    var lows = ranked.filter(function (ax) { return seg[ax] <= 2; });
    var top1 = ranked[0];
    var top2 = ranked[1];
    var low1 = ranked[3];

    var highBehaviorByKind = {
      public: {
        D: '일터나 모임에서는 먼저 방향을 잡고 빠르게 밀어붙여요.',
        I: '처음 본 자리에서도 먼저 말을 걸고 분위기를 밝게 띄워요.',
        S: '주변 사람들을 세심하게 챙기면서 조용히 중심을 잡아요.',
        C: '약속이나 일에서 빈틈이 생기지 않도록 꼼꼼하게 기준을 챙겨요.'
      },
      private: {
        D: '혼자 있거나 편한 사이에선 눈치 안 보고 내 뜻대로 결정하는 게 속 편해요.',
        I: '긴장이 풀리면 솔직한 감정과 수다가 훨씬 자연스럽게 터져 나와요.',
        S: '편한 사람과 있을 땐 억지로 앞서기보다 조용하고 한결같이 곁을 지켜요.',
        C: '속으로는 감정보다 이유와 근거를 차분히 따져 보고 움직이는 편이에요.'
      },
      integrated: {
        D: '주변 사람들은 나를 결단력 있고 추진력 있는 사람으로 느껴요.',
        I: '주변에서는 같이 있으면 재미있고 활기가 도는 사람으로 기억해요.',
        S: '주변에서는 믿고 기댈 수 있는 한결같고 다정한 사람으로 봐요.',
        C: '주변에서는 실수 없이 정확하고 믿음직한 사람으로 평가해요.'
      }
    };
    var lowBehaviorByKind = {
      public: {
        D: '일터나 모임에선 앞장서서 지시하기보다 서로 맞추며 조율하는 쪽이 편해요.',
        I: '일터나 모임에선 불필요한 잡담보다 할 말만 담백하게 전하는 편이에요.',
        S: '일터나 모임에선 지루하게 기다리기보다 빠르게 치고 나가는 걸 좋아해요.',
        C: '일터나 모임에선 까다로운 규정보다 직관과 유연함을 앞세워 시원하게 넘어가요.'
      },
      private: {
        D: '편한 사이에선 내가 다 결정하기보다 상대 의견에 맞춰 주는 게 마음 편해요.',
        I: '혼자 있거나 편할 땐 과한 리액션 없이 조용하고 담백하게 쉬는 편이에요.',
        S: '긴장이 풀리면 한자리에 진득하게 있기보다 즉흥적으로 움직이는 걸 즐겨요.',
        C: '혼자 있을 땐 꼼꼼히 따지기보다 느낌 가는 대로 편하고 유연하게 넘겨요.'
      },
      integrated: {
        D: '평소 주변에선 나를 지시하기보다 협력하고 맞춰 주는 사람으로 봐요.',
        I: '평소 주변에선 감정 기복 없이 담백하고 차분한 사람으로 기억해요.',
        S: '평소 주변에선 답답한 걸 못 참고 빠르게 움직이는 사람으로 느껴요.',
        C: '평소 주변에선 규칙에 얽매이지 않고 유연하게 넘어가는 사람으로 봐요.'
      }
    };

    var highLabel = highs.length >= 2
      ? AXIS_META[highs[0]].label + '(' + seg[highs[0]] + ') · ' + AXIS_META[highs[1]].label + '(' + seg[highs[1]] + ')'
      : highs.length === 1
        ? AXIS_META[highs[0]].label + '(' + seg[highs[0]] + ')'
        : AXIS_META[top1].label + '(' + seg[top1] + ') · ' + AXIS_META[top2].label + '(' + seg[top2] + ')';

    var hbMap = highBehaviorByKind[kind] || highBehaviorByKind.integrated;
    var lbMap = lowBehaviorByKind[kind] || lowBehaviorByKind.integrated;
    var highLine = { tag: '강한 성향', label: highLabel, text: hbMap[top1] };
    var lowLine = lows.length > 0
      ? { tag: '낮은 성향', label: AXIS_META[low1].label + '(' + seg[low1] + ')', text: lbMap[low1] }
      : { tag: '전반 균형', label: '4축 고른 분포', text: '극단적으로 낮은 축 없이 상황에 맞춰 유연하게 조절해요.' };

    return [highLine, lowLine];
  }

  /* ── 4. 공적(I) ↔ 사적(II) 심층 심리 역동 해석 (겉·속 유형 반전 + 고정 본능 + 에너지 소모) ── */
  function analyzeShift(g1, g2, g3, diff, normVer) {
    var seg3 = g3 || g2;
    var rises = [];
    var drops = [];
    var anchors = [];

    var moveDescUp = {
      D: { high: '압박이 오면 직접 통제하고 결단을 내리려는 힘이 강하게 올라와요', low: '편해지면 눈치를 덜 보고 내 의견을 조금 더 또렷하게 드러내요' },
      I: { high: '편한 사람과 있을 때 경계를 풀고 훨씬 밝고 수다스러워져요', low: '완전히 편한 사람에게만 조심스럽게 감정을 열어 보여요' },
      S: { high: '혼자 있거나 편할 때 본래의 차분하고 여유로운 리듬으로 돌아와요', low: '밖보다 편한 자리에서 조금 더 여유 있게 숨을 골라요' },
      C: { high: '내면과 스트레스 상황에서는 기준이 까다로워지고 논리적으로 따져 봐요', low: '속으로는 겉보다 조금 더 조심스럽게 상황을 점검하는 편이에요' }
    };
    var moveDescDown = {
      D: {
        real: '밖에서 주도력을 끌어올려 쓰느라 에너지를 쓰다 지치면 한발 물러나요',
        highTrim: '밖이나 안이나 주도력이 강하지만, 편할 땐 힘을 살짝 빼고 여유를 둬요',
        lowDrop: '원래 협력적인 편인데, 편해지면 주도 부담을 완전히 내려놓아요'
      },
      I: {
        real: '밖에서 밝은 사교 에너지를 끌어올려 맞추다 지치면 말수가 확 줄어요',
        highTrim: '평소에도 사교적이지만, 편한 사이에선 겉치레 리액션을 조금 줄여요',
        lowDrop: '밖에서 최소한으로 유지하던 사교 완충을 내려놓고 감정·대화를 닫아요'
      },
      S: {
        real: '밖에서 참고 맞추던 사회적 조율을 내려놓고 본래의 빠른 템포가 나와요',
        highTrim: '어디서나 안정적인 편이지만, 편한 자리에서는 솔직한 속도를 조금 더 내요',
        lowDrop: '원래 빠른 템포인데, 지치면 참고 기다리는 여유가 바닥까지 줄어요'
      },
      C: {
        real: '밖에서 꼼꼼히 챙기다 편해지면 기준을 느슨히 풀고 여유를 찾아요',
        highTrim: '어디서나 신중하지만, 편할 때는 지나친 검열을 살짝 내려놓아요',
        lowDrop: '원래 직관적인 편인데, 편해지면 절차·형식을 아예 신경 쓰지 않아요'
      }
    };
    var shiftTagMap = {
      D: { upHigh: '내면 결단 상승', upLow: '의견 표현 증가', downReal: '주도 에너지 소모', downTrim: '상위 주도 유지', downLow: '주도 부담 해제', sameHigh: '높은 주도 일관성', sameMid: '주도 균형 유지', sameLow: '협력·조율 고정' },
      I: { upHigh: '친밀 표현 상승', upLow: '내면 소통 소폭', downReal: '대외 사교 하강', downTrim: '사교 에너지 유지', downLow: '감정·대화 차단', sameHigh: '높은 사교 일관성', sameMid: '소통 리듬 유지', sameLow: '절제·담백 고정' },
      S: { upHigh: '본래 리듬 회복', upLow: '여유 소폭 회복', downReal: '사회적 조율 해제', downTrim: '안정 리듬 유지', downLow: '조급함·속도 고정', sameHigh: '높은 안정 일관성', sameMid: '안정 호흡 유지', sameLow: '극도 변화 지향' },
      C: { upHigh: '내면 기준 상승', upLow: '내면 점검 소폭', downReal: '완벽 긴장 해제', downTrim: '높은 기준 유지', downLow: '직관·유연 고정', sameHigh: '높은 기준 일관성', sameMid: '기준 균형 유지', sameLow: '유연·직관 고정' }
    };
    var anchorLabel = {
      D: { high: '어디서나 주도적인 추진력이 흔들리지 않아요', mid: '상황에 따라 주도하거나 맞추는 균형을 유지해요', low: '상황이 바뀌어도 협력·조율 스타일을 유지해요' },
      I: { high: '밖에서나 안에서나 밝고 사교적인 편이에요', mid: '밖에서나 편할 때나 적당한 소통 리듬을 유지해요', low: '어디서나 감정 표현을 절제하고 담백해요' },
      S: { high: '밖에서나 편할 때나 크게 흔들리지 않고 한결같이 차분해요', mid: '상황이 바뀌어도 무리 없이 안정적인 호흡을 유지해요', low: '항상 빠른 속도와 변화를 선호하는 편이에요' },
      C: { high: '어디서나 꼼꼼하고 원칙을 지키는 편이에요', mid: '원칙과 유연함 사이에서 일관된 기준을 유지해요', low: '상황과 상관없이 유연하고 직관적으로 움직여요' }
    };

    var points = [];
    for (var i = 0; i < AXES.length; i++) {
      var ax = AXES[i];
      var d = g2[ax] - g1[ax];
      if (d >= 1) {
        var isUpHigh = g2[ax] >= 5;
        var rItem = {
          axis: ax, kind: 'up', from: g1[ax], to: g2[ax], delta: d,
          label: AXIS_META[ax].label,
          badge: '▲ ' + d + '단계',
          cue: isUpHigh ? shiftTagMap[ax].upHigh : shiftTagMap[ax].upLow,
          title: AXIS_META[ax].label + ' · 밖 ' + g1[ax] + ' → 진짜 ' + g2[ax],
          desc: isUpHigh ? moveDescUp[ax].high : moveDescUp[ax].low
        };
        rises.push(rItem);
        points.push(rItem);
      } else if (d <= -1) {
        var dMode = (g1[ax] <= 3 && g2[ax] <= 2) ? 'lowDrop'
          : (g1[ax] >= 5 && g2[ax] >= 5 && Math.abs(d) === 1) ? 'highTrim'
            : 'real';
        var dCue = dMode === 'lowDrop' ? shiftTagMap[ax].downLow
          : dMode === 'highTrim' ? shiftTagMap[ax].downTrim
            : shiftTagMap[ax].downReal;
        var dItem = {
          axis: ax, kind: 'down', dropMode: dMode, from: g1[ax], to: g2[ax], delta: d,
          label: AXIS_META[ax].label,
          badge: '▼ ' + Math.abs(d) + '단계',
          cue: dCue,
          title: AXIS_META[ax].label + ' · 밖 ' + g1[ax] + ' → 진짜 ' + g2[ax],
          desc: moveDescDown[ax][dMode]
        };
        drops.push(dItem);
        points.push(dItem);
      } else {
        var levelKey = g1[ax] >= 5 ? 'high' : g1[ax] <= 3 ? 'low' : 'mid';
        var sCue = levelKey === 'high' ? shiftTagMap[ax].sameHigh : levelKey === 'low' ? shiftTagMap[ax].sameLow : shiftTagMap[ax].sameMid;
        var aItem = {
          axis: ax, kind: 'same', from: g1[ax], to: g2[ax], delta: 0,
          label: AXIS_META[ax].label,
          badge: '유지',
          cue: sCue,
          title: AXIS_META[ax].label + ' · 밖·진짜 ' + g1[ax],
          desc: anchorLabel[ax][levelKey]
        };
        anchors.push(aItem);
        points.push(aItem);
      }
    }

    /* 겉 유형(공적) vs 속 유형(사적) 판별 (동점 시 통합 z-score·seg3 우선으로 역전 방지) */
    var pubType = classifyProfile(g1, diff || null, seg3, normVer);
    var priType = classifyProfile(g2, diff || null, seg3, normVer);
    var pubProfile = PROFILES[pubType] || PROFILES.BAL;
    var priProfile = PROFILES[priType] || PROFILES.BAL;
    var typeSwitched = pubType !== priType;

    /* 세 그래프 공통 고정 축 탐색 (극고점: 세 그래프 모두 5+ & 통합 6+ / 극저점: 세 그래프 모두 2-) */
    var fixedHighs = [];
    var fixedLows = [];
    for (var f = 0; f < AXES.length; f++) {
      var fax = AXES[f];
      if (g1[fax] >= 5 && g2[fax] >= 5 && seg3[fax] >= 6) {
        fixedHighs.push({ axis: fax, strict: g1[fax] >= 6 && g2[fax] >= 6 });
      }
      if (g1[fax] <= 2 && g2[fax] <= 2 && seg3[fax] <= 2) {
        fixedLows.push({ axis: fax, strict: g1[fax] === 1 && g2[fax] === 1 && seg3[fax] === 1 });
      }
    }

    var fixedHighCopy = {
      D: '어떤 환경이나 압박 속에서도 스스로 주도권을 쥐고 빠르게 결론을 내려야 직성이 풀리는 독립 추진 엔진이 흔들리지 않습니다.',
      I: '어느 자리에서나 사람과 에너지를 주고받으며 분위기를 살려 내는 밝은 소통 감각이 변함없이 작동합니다.',
      S: '바쁜 상황이나 갈등 속에서도 사람과 일의 리듬을 끝까지 지켜 내는 단단한 신뢰감이 변함없이 유지됩니다.',
      C: '분위기나 감정에 휩쓸리지 않고 사실·원칙·완성도를 끝까지 따져 보는 분석 기준이 흔들리지 않습니다.'
    };
    var fixedLowCopy = {
      D: '강압적인 지시나 거친 경쟁을 본능적으로 피하며, 혼자 밀어붙이기보다 합의와 협력을 통해 풀어가려는 성향이 뚜렷합니다.',
      I: '겉치레 인사나 감정적 호소, 과장된 리액션에 빠르게 피로를 느끼며, 핵심과 실질로 담백하게 소통하는 편이 훨씬 편합니다.',
      S: '반복적인 루틴, 느린 의사결정, 변화 없는 정체 상태를 본능적으로 견디기 어려워하고, 답답하면 직접 판을 흔들어 속도를 높이려 합니다.',
      C: '세세한 규정이나 끝없는 절차 검토에 쉽게 답답함을 느끼며, 직관과 큰 그림으로 빠르게 부딪쳐 해결하는 방식이 몸에 맞습니다.'
    };

    var outerStyle = {
      D: '목표를 빠르게 밀어붙이는 주도적',
      I: '호탕하고 활력 있게 분위기를 이끄는 외향적',
      S: '부드럽고 안정감 있게 주변을 배려하는 조화로운',
      C: '차분하고 꼼꼼하게 기준을 챙기는 분석적'
    };
    var innerStyle = {
      D: '직접 통제하고 단호하게 결단을 내리는 돌파형',
      I: '감정과 공감을 솔직하게 나누고 싶어 하는 표현형',
      S: '안전하고 편안한 내 리듬을 지키려는 방어·안정형',
      C: '기준이 꽤 까다롭고 논리적으로 따져보는 냉철한'
    };
    var priDropBehavior = {
      D: '주도권을 내려놓고 혼자 조용히 물러나려는',
      I: '불필요한 대화와 감정 교류를 닫고 혼자만의 공간에서 냉정하게 정리하려는',
      S: '참고 맞추던 인내심을 내려놓고 조급함과 직설적 반응이 올라오는',
      C: '세부 검열을 잠시 놓고 감각적으로 빠르게 넘기려는'
    };

    /* 실질적 대외 하강(중심선 4+에서 내려오며 상위 유지 1칸 조정이 아닌 경우) vs 저점 차단 vs 실질적 내면 상승 분리 */
    var realDrops = drops.filter(function (x) { return x.dropMode === 'real'; }).sort(function (a, b) { return a.delta - b.delta; });
    var lowDrops = drops.filter(function (x) { return x.dropMode === 'lowDrop'; }).sort(function (a, b) { return a.delta - b.delta; });
    var realRises = rises.filter(function (x) { return x.to >= 5; }).sort(function (a, b) { return b.delta - a.delta; });
    var risesSorted = rises.slice().sort(function (a, b) { return b.delta - a.delta; });
    var gapTotal = 0;
    for (var j = 0; j < AXES.length; j++) gapTotal += Math.abs(g1[AXES[j]] - g2[AXES[j]]);

    function axName(ax) {
      return AXIS_META[ax].label + '(' + ax + ')';
    }

    var deepPoints = [];

    /* 심층 포인트 1: 세 그래프 고정 본능 (극고점·극저점) */
    if (fixedLows.length > 0 || fixedHighs.length > 0) {
      var fpTitleParts = [];
      var fpParas = [];
      if (fixedHighs.length > 0) {
        var fh = fixedHighs[0];
        var fhRange = fh.strict ? ('최상단(' + seg3[fh.axis] + '단계)에 고정돼') : ('최상위권(' + Math.min(g1[fh.axis], g2[fh.axis]) + '~' + Math.max(g1[fh.axis], g2[fh.axis], seg3[fh.axis]) + '단계)에 흔들림 없이 유지돼');
        fpTitleParts.push(AXIS_META[fh.axis].label + ' ' + seg3[fh.axis] + '단계 고정');
        fpParas.push('세 그래프 전반에서 ' + axName(fh.axis) + '이 ' + fhRange + ' 있어요. ' + fixedHighCopy[fh.axis]);
      }
      if (fixedLows.length > 0) {
        var fl = fixedLows[0];
        fpTitleParts.push(AXIS_META[fl.axis].label + ' ' + seg3[fl.axis] + '단계 고정');
        fpParas.push('세 그래프 모두에서 ' + axName(fl.axis) + '이 바닥(' + seg3[fl.axis] + '단계)에 고정돼 있어요. ' + fixedLowCopy[fl.axis]);
      }
      deepPoints.push({
        tag: '핵심 고정 본능',
        tone: 'slate',
        title: fpTitleParts.join(' · '),
        paragraphs: fpParas,
        text: fpParas.join(' ')
      });
    }

    /* 심층 포인트 2: 겉 유형 ↔ 속 유형 반전 역동 또는 사회적 적응 역동 (오독 방지) */
    if (typeSwitched) {
      var topRD = realDrops[0];
      var topRR = realRises[0] || risesSorted[0];
      var topLD = lowDrops[0];
      var innerTarget = (topRR && topRR.axis) ? topRR.axis : priType.charAt(0);
      var moveSentence = '';
      if (topRD && topRR) {
        moveSentence = '밖에서는 ' + axName(topRD.axis) + '을 ' + topRD.from + '단계까지 끌어올려 ' + outerStyle[topRD.axis] + ' ' + pubType + '처럼 보이지만, 편해지거나 스트레스를 받으면 ' + axName(topRD.axis) + '은 ' + segWithRo(topRD.to) + ' 내려오고 오히려 ' + axName(topRR.axis) + '이 ' + topRR.from + '에서 ' + segWithRo(topRR.to) + ' 올라옵니다.';
      } else if (topRR) {
        moveSentence = '밖에서는 ' + pubProfile.name + '(' + pubType + ') 에너지가 앞장서지만, 긴장이 풀리거나 압박이 높아지면 ' + axName(topRR.axis) + '이 ' + topRR.from + '에서 ' + segWithRo(topRR.to) + ' 크게 올라오며 ' + priType + ' 내면으로 무게중심이 옮겨갑니다.';
        if (topLD) {
          moveSentence += ' 동시에 밖에서 최소한으로 유지하던 ' + axName(topLD.axis) + ' 완충마저 ' + topLD.to + '단계로 내려놓는 흐름이 뚜렷해요.';
        }
      } else if (topRD) {
        moveSentence = '밖에서는 ' + axName(topRD.axis) + '을 ' + topRD.from + '단계까지 끌어올려 ' + outerStyle[topRD.axis] + ' ' + pubType + '처럼 움직이지만, 긴장이 풀리거나 지치면 ' + segWithRo(topRD.to) + ' 내려놓으며 본래의 ' + priType + ' 모드로 돌아옵니다.';
      } else {
        moveSentence = '큰 틀의 성향은 비슷하지만, 밖의 ' + pubType + '에서 편하거나 지칠 때의 ' + priType + ' 쪽으로 행동 우선순위가 미묘하게 이동합니다.';
      }
      var revSecond = '즉 겉으로 드러나는 인상과 달리, 내면과 스트레스 상황에서는 ' + innerStyle[innerTarget] + ' ' + priType + ' 내면이 강하게 작동해요. 대외적인 모습을 유지하는 과정에서 남들이 모르는 감정 노동과 보이지 않는 긴장이 쌓이기 쉽습니다.';
      deepPoints.push({
        tag: '겉 ↔ 속 반전 역동',
        tone: 'indigo',
        title: '겉은 ' + pubProfile.name + '(' + pubType + '), 속은 ' + priProfile.name + '(' + priType + ')',
        paragraphs: [moveSentence, revSecond],
        text: moveSentence + ' ' + revSecond
      });
    } else if (realDrops.length > 0 || lowDrops.length > 0) {
      var adaptItems = realDrops.concat(lowDrops).slice(0, 2);
      var liftedNames = adaptItems.map(function (x) {
        return AXIS_META[x.axis].label + '(' + x.axis + ' ' + x.to + '→' + x.from + ')';
      }).join('·');
      var lowestPri = AXES.slice().sort(function (a, b) { return g2[a] - g2[b]; })[0];
      var adaptP1 = '겉과 속 모두 ' + pubProfile.name + '(' + pubType + ') 유형으로 자기 정체성과 일관성이 매우 뚜렷해요. 사회·직장 환경에서는 본래 낮은 ' + liftedNames + '을 의식적으로 끌어올려 조직과 상대의 리듬에 맞추려는 성숙한 적응 노력을 기울이고 있습니다.';
      var adaptParas = [adaptP1];
      if (g2[lowestPri] <= 2) {
        adaptParas.push('그러나 긴장이 풀리거나 스트레스가 높아지면 이런 사회적 완충 장치를 내려놓고 ' + axName(lowestPri) + '이 ' + g2[lowestPri] + '단계로 떨어지며, ' + priDropBehavior[lowestPri] + ' 본능 모드로 전환되기 쉽습니다.');
      }
      deepPoints.push({
        tag: '일관성 & 사회적 적응',
        tone: 'indigo',
        title: '겉·속 모두 ' + pubProfile.name + '(' + pubType + ') · 완충 노력',
        paragraphs: adaptParas,
        text: adaptParas.join(' ')
      });
    } else {
      var sameP = '밖에서 보여 주는 모습과 편할 때의 본래 성향이 ' + pubType + ' 유형으로 거의 일치해, 상황마다 가면을 갈아 쓰느라 에너지를 허비하지 않아요. 다만 내 성향과 정반대인 환경에서는 억지로 맞추기보다 답답함을 크게 느끼기 쉽습니다.';
      deepPoints.push({
        tag: '높은 자아 일관성',
        tone: 'indigo',
        title: '겉과 속 모두 ' + pubProfile.name + '(' + pubType + ') 일치',
        paragraphs: [sameP],
        text: sameP
      });
    }

    /* 줄바꿈 분리된 에너지 소모 요약 문단 (실질 하강·상승만 정확히 서술) */
    var paragraphs = [];
    if (gapTotal <= 3) {
      paragraphs.push('밖에서 보여 주는 모습과 진짜 내면의 간극이 ' + gapTotal + '점으로 매우 작아요. 상황마다 억지로 가면을 쓰지 않는 안정적인 패턴입니다.');
    } else if (gapTotal <= 7) {
      paragraphs.push('상황에 맞춰 행동 방식을 적당히 조절하는 편(간극 ' + gapTotal + '점)이에요. 적응력이 좋지만 긴장이 길어지면 보이지 않는 피로가 쌓일 수 있습니다.');
    } else {
      paragraphs.push('밖에서 애쓰는 모습과 본래 내면의 간극이 큰 편(간극 ' + gapTotal + '점)이에요. 사회생활을 성실히 해내는 동안 에너지 소모가 크니 의식적인 회복 시간이 꼭 필요합니다.');
    }

    if (realDrops.length > 0) {
      var td = realDrops[0];
      paragraphs.push('평소 밖에서는 ' + AXIS_META[td.axis].label + '을 ' + td.from + '단계까지 끌어올려 맞추지만, 지치면 ' + td.to + '단계로 내려놓으며 에너지를 아껴요.');
    } else if (lowDrops.length > 0) {
      var ld = lowDrops[0];
      paragraphs.push('지치면 ' + AXIS_META[ld.axis].label + '이 ' + ld.from + '단계에서 ' + ld.to + '단계로 더 낮아져서, 혼자 조용히 생각하고 정리하려 해요.');
    }
    if (realRises.length > 0) {
      var tr = realRises[0];
      paragraphs.push('반대로 스트레스를 받으면 ' + AXIS_META[tr.axis].label + '이 ' + tr.from + '단계에서 ' + tr.to + '단계로 확 올라가서, ' + AXIS_META[tr.axis].highDesc + ' 쪽으로 행동하게 돼요.');
    }

    return {
      points: points,
      pubType: pubType,
      priType: priType,
      pubProfile: pubProfile,
      priProfile: priProfile,
      typeSwitched: typeSwitched,
      deepPoints: deepPoints,
      paragraphs: paragraphs,
      narrative: paragraphs.join(' ')
    };
  }

  /* ── 4-B. 개인 점수 기반 심층 상세 해설 (17종 기본 + 내 극고점·극저점·사적 변화 결합) ── */
  function buildPersonalInsights(record) {
    var p = record.profile || PROFILES[record.primary_type] || PROFILES.BAL;
    var g1 = record.seg_g1;
    var g2 = record.seg_g2;
    var g3 = record.seg_g3;
    var shift = record.shift || analyzeShift(g1, g2, g3);

    var ranked3 = AXES.slice().sort(function (a, b) { return g3[b] - g3[a]; });
    var lowAxis = ranked3[3];
    var lowVal = g3[lowAxis];

    var lowBlindNote = {
      D: '주도력 점수가 ' + lowVal + '단계로 낮아서, 결정이 필요한 순간에도 눈치를 보며 양보하다 뒤늦게 속으로 억울함이 쌓일 수 있어요.',
      I: '사교성 점수가 ' + lowVal + '단계로 낮아서, 본심과 달리 차갑고 무뚝뚝하게 비치거나 칭찬·공감이 인색해 보이기 쉬워요.',
      S: '안정성 점수가 ' + lowVal + '단계로 낮아서, 반복되는 절차나 속도가 느린 상대 앞에서 조급함과 답답함이 바로 튀어나올 수 있어요.',
      C: '신중함 점수가 ' + lowVal + '단계로 낮아서, 큰 그림과 속도에 집중하다가 세부 수치·예외 조건·약속 디테일을 놓칠 위험이 있어요.'
    };

    /* 실질 하강(dropMode==='real')과 실질 상승(to>=5) 기준으로 스트레스 반응 정확 서술 */
    var stressDrop = shift.points.filter(function (x) { return x.kind === 'down' && x.dropMode === 'real'; }).sort(function (a, b) { return a.delta - b.delta; })[0];
    var stressLowDrop = shift.points.filter(function (x) { return x.kind === 'down' && x.dropMode === 'lowDrop'; }).sort(function (a, b) { return a.delta - b.delta; })[0];
    var stressRise = shift.points.filter(function (x) { return x.kind === 'up' && x.to >= 5; }).sort(function (a, b) { return b.delta - a.delta; })[0];
    var priLowAxis = AXES.slice().sort(function (a, b) { return g2[a] - g2[b]; })[0];

    function axLabel(ax) {
      return AXIS_META[ax].label + '(' + ax + ')';
    }

    var stressRiseCopy = {
      D: '직접 통제하고 결단을 내리려는 힘이 강해져요',
      I: '편한 사람에게 감정을 솔직하게 쏟아내게 돼요',
      S: '혼자만의 안정된 리듬으로 조용히 물러나려 해요',
      C: '속으로 기준을 까다롭게 따지고 논리적으로 검열하게 돼요'
    };

    var stressDetail = '';
    if (stressDrop && stressRise) {
      stressDetail = '스트레스를 받으면 ' + AXIS_META[stressDrop.axis].label + '(' + stressDrop.from + '→' + stressDrop.to + '단계)이 줄어들고, 대신 ' + AXIS_META[stressRise.axis].label + '(' + stressRise.from + '→' + stressRise.to + '단계)이 확 커져서 ' + stressRiseCopy[stressRise.axis] + '.';
    } else if (stressRise && stressLowDrop) {
      stressDetail = '스트레스를 받으면 ' + AXIS_META[stressLowDrop.axis].label + '(' + stressLowDrop.from + '→' + stressLowDrop.to + '단계)이 더 낮아지고, 대신 ' + AXIS_META[stressRise.axis].label + '(' + stressRise.from + '→' + stressRise.to + '단계)이 확 커져서 ' + stressRiseCopy[stressRise.axis] + '.';
    } else if (stressRise) {
      stressDetail = '스트레스를 받을수록 ' + AXIS_META[stressRise.axis].label + '(' + stressRise.from + '→' + stressRise.to + '단계)이 확 커져서 ' + stressRiseCopy[stressRise.axis] + '.';
    } else if (stressDrop && g2[priLowAxis] <= 2) {
      stressDetail = '지치면 ' + AXIS_META[stressDrop.axis].label + '(' + stressDrop.from + '→' + stressDrop.to + '단계)이 줄어들어 밖에서 맞추던 긴장을 내려놓고 편한 본모습으로 돌아가요.';
    } else if (stressLowDrop) {
      stressDetail = '지치면 ' + AXIS_META[stressLowDrop.axis].label + '(' + stressLowDrop.from + '→' + stressLowDrop.to + '단계)이 더 낮아져서 ' + stressLowDrop.desc + '.';
    }

    var lowGrowthAdd = {
      D: '중요한 안건 1가지는 상대에게 맡기기 전에 "나는 A안이 좋을 것 같아요"라고 내 기준을 먼저 꺼내 보세요.',
      I: '속으로 동의할 때도 고개 끄덕임이나 "이 부분 정말 좋아요" 같은 짧은 리액션을 의식적으로 건네면 신뢰가 확 올라갑니다.',
      S: '결론을 낸 직후 "혹시 놓친 점이나 다른 의견 있어요?" 한 문장만 덧붙이면 상대가 생각할 여유가 생기고 압박감이 크게 줄어듭니다.',
      C: '실행에 들어가기 전 마감 기한과 핵심 기준 2줄만 메모해 두면 속도와 완성도를 같이 잡을 수 있어요.'
    };

    return {
      strengths: p.strengths,
      blindspots: p.blindspots,
      blindspotPersonal: lowVal <= 2 ? lowBlindNote[lowAxis] : '',
      motivation: p.motivation,
      fear: p.fear,
      stressPattern: p.stressPattern,
      stressPersonal: stressDetail,
      bestEnv: p.bestEnv,
      growthTip: p.growthTip,
      growthPersonal: lowVal <= 2 ? lowGrowthAdd[lowAxis] : ''
    };
  }

  /* ── 4-C. 개인 희귀도: DB에 쌓인 실제 참여자 수(stats/types) 기준. 100명 전엔 희귀 배지 없이 숫자만 ── */
  function calcPersonalRarity(primaryType, counts) {
    if (!counts) return null;
    var total = 0;
    Object.keys(PROFILES).forEach(function (k) { total += Number(counts[k]) || 0; });
    var same = Number(counts[primaryType]) || 0;
    if (!same) return null;
    var pct = Math.round(same / total * 1000) / 10;
    var isRare = total >= 100 && pct <= 3;
    var ratioText = total + '명 중 ' + same + '명';
    return {
      total: total,
      same: same,
      pct: pct,
      isRare: isRare,
      tier: isRare ? 'rare' : 'common',
      badge: isRare ? '희귀 유형' : '같은 유형',
      ratioText: ratioText,
      note: total < 100 ? ('아직 참여자가 ' + total + '명이라 숫자가 크게 바뀔 수 있어요. 100명부터 희귀 여부도 알려 드려요.') : '지금까지 참여한 실제 인원 기준이에요.',
      shareLine: ratioText + '뿐인 희귀 유형'
    };
  }

  /* ── 5. 최대 4인 그룹 궁합 자동 진단 엔진 (직관 표기 · 현실 장면 · 겉속 반전 · 1:1 대사 처방) ── */
  var AXIS_PLAIN = { D: '주도', I: '사교', S: '안정', C: '신중' };

  function buildGroupCallouts() {
    /* 그래프 위 말풍선은 가독성을 해치므로 비워 두고, 아래 카드로 직관 설명 */
    return [];
  }

  function analyzeGroup(members, relationType) {
    if (!Array.isArray(members) || members.length < 2 || members.length > 4) {
      throw new Error('그룹 궁합은 2~4명의 참여자가 필요합니다.');
    }
    var rel = RELATION_META[relationType] || RELATION_META.FRIENDS;
    var n = members.length;

    /* 축별 통계 */
    var stats = {};
    for (var i = 0; i < AXES.length; i++) {
      var ax = AXES[i];
      var vals = members.map(function (m) { return m.seg_g3[ax]; });
      var sum = vals.reduce(function (acc, v) { return acc + v; }, 0);
      var min = Math.min.apply(null, vals);
      var max = Math.max.apply(null, vals);
      stats[ax] = {
        axis: ax,
        avg: Math.round((sum / n) * 10) / 10,
        min: min,
        max: max,
        spread: max - min,
        highCount: vals.filter(function (v) { return v >= 5; }).length,
        veryHighCount: vals.filter(function (v) { return v >= 6; }).length,
        lowCount: vals.filter(function (v) { return v <= 3; }).length
      };
    }

    /* 그룹 에너지 밸런스 알림 */
    var alerts = [];
    if (stats.D.highCount >= 2) {
      alerts.push({
        kind: 'warn',
        axis: 'D',
        title: '주도권 경합 주의 (주도형 과잉)',
        detail: '주도형(D) 5단계 이상이 ' + stats.D.highCount + '명입니다. 속도와 추진력은 강력하지만, 결정권 경계가 모호하면 서로 물러서지 않는 강 대 강 기 싸움으로 번질 수 있습니다.'
      });
    }
    if (stats.S.lowCount === n) {
      alerts.push({
        kind: 'warn',
        axis: 'S',
        title: '갈등 완충재 부족 경고 (안정형 결핍)',
        detail: '참여자 전원 안정형(S)이 3단계 이하입니다. 템포가 빠르고 시원하지만, 갈등이 생겼을 때 숨을 고르고 감정을 부드럽게 어루만질 완충 장치가 부족하니 의식적인 냉각기가 필요합니다.'
      });
    }
    if (stats.C.lowCount === n) {
      alerts.push({
        kind: 'caution',
        axis: 'C',
        title: '세부 검증 누락 주의 (신중형 결핍)',
        detail: '전원 신중형(C)이 3단계 이하입니다. 시작과 분위기는 좋지만 예산·일정·마감 디테일이 헐거워질 수 있어 체크리스트를 한 명씩 번갈아 맡는 편이 안전합니다.'
      });
    }
    if (stats.D.lowCount === n) {
      alerts.push({
        kind: 'caution',
        axis: 'D',
        title: '최종 결단 지연 주의 (주도형 부족)',
        detail: '전원 주도형(D)이 3단계 이하입니다. 분위기는 평화롭지만 결론을 미루다 타이밍을 놓치기 쉬우니 "오늘 마감 결정 담당"을 돌아가며 정해 두세요.'
      });
    }
    if (stats.I.lowCount === n) {
      alerts.push({
        kind: 'info',
        axis: 'I',
        title: '표현 절제형 그룹 (사교형 낮음)',
        detail: '전원 사교형(I)이 3단계 이하입니다. 군더더기 없이 담백하고 편하지만, 고마움이나 칭찬을 생략하다 서로 오해가 생길 수 있으니 짧은 긍정 표현을 의식해 보세요.'
      });
    }
    if (stats.I.highCount >= Math.max(2, n - 1) && stats.C.lowCount >= Math.max(2, n - 1)) {
      alerts.push({
        kind: 'info',
        axis: 'I',
        title: '분위기 폭발 · 즉흥 아이디어 모임',
        detail: '모이기만 하면 웃음과 아이디어가 끊이지 않아 시간 가는 줄 모르는 조합이에요. 다만 "다음에 여기 가자!" 하고 신나게 던져 놓은 약속이 흐지부지되기 쉬우니, 모임 끝나기 전에 날짜·장소 1개만 딱 정해 두면 실행까지 깔끔해져요.'
      });
    }

    var maxSpreadAxis = AXES.slice().sort(function (a, b) { return stats[b].spread - stats[a].spread; })[0];
    if (stats[maxSpreadAxis].spread >= 3) {
      var mst = stats[maxSpreadAxis];
      var spreadTag = mst.spread >= 5 ? '정반대' : '큰 차이';
      var spreadExplain = {
        D: '한쪽은 바로 결론 내고 밀어붙이려 하고, 다른 쪽은 서로 맞추며 천천히 가려고 해요.',
        I: '한쪽은 말로 풀고 분위기를 띄우려 하고, 다른 쪽은 조용히 핵심만 챙기려고 해요.',
        S: '한쪽은 익숙한 흐름과 배려를 지키려 하고, 다른 쪽은 빠르게 바꾸며 치고 나가려고 해요.',
        C: '한쪽은 근거·일정·세부 기준을 꼼꼼히 따지려 하고, 다른 쪽은 큰 그림만 보고 유연하게 넘어가려고 해요.'
      };
      alerts.push({
        kind: 'gap',
        axis: maxSpreadAxis,
        title: AXIS_META[maxSpreadAxis].short + ' ' + spreadTag + ' (' + mst.min + '점 vs ' + mst.max + '점)',
        detail: spreadExplain[maxSpreadAxis] + ' 서로 틀린 게 아니라 중요하게 보는 기준이 달라서 생기는 차이예요.'
      });
    }
    if (alerts.length === 0) {
      alerts.push({
        kind: 'good',
        axis: 'S',
        title: '균형 잡힌 4축 에너지 조합',
        detail: '특정 축의 극단적 쏠림이나 결핍 없이 네 가지 성향이 고르게 받쳐 주는 안정적인 조합입니다.'
      });
    }

    var chartCalloutsByMode = {
      g1: buildGroupCallouts(members, 'g1'),
      g2: buildGroupCallouts(members, 'g2'),
      g3: buildGroupCallouts(members, 'g3')
    };

    var pairs = [];
    for (var p1 = 0; p1 < n; p1++) {
      for (var p2 = p1 + 1; p2 < n; p2++) {
        pairs.push(analyzePair(members[p1], members[p2], rel));
      }
    }

    var dominantAxis = AXES.slice().sort(function (a, b) { return stats[b].avg - stats[a].avg; })[0];
    var weakestAxis = AXES.slice().sort(function (a, b) { return stats[a].avg - stats[b].avg; })[0];

    return {
      relation: rel,
      memberCount: n,
      stats: stats,
      dominantAxis: dominantAxis,
      weakestAxis: weakestAxis,
      maxSpreadAxis: maxSpreadAxis,
      alerts: alerts,
      chartCallouts: chartCalloutsByMode.g3,
      chartCalloutsByMode: chartCalloutsByMode,
      pairs: pairs
    };
  }

  /* 4축별 역할 분담·시너지·온도차 오해 사전 */
  function hasBatchim(str) {
    if (!str) return false;
    var code = str.charCodeAt(str.length - 1);
    return code >= 0xAC00 && code <= 0xD7A3 && ((code - 0xAC00) % 28 !== 0);
  }
  function josa(word, withB, withoutB) {
    return word + (hasBatchim(word) ? withB : withoutB);
  }

  var ROLE_DETAIL = {
    D: { area: '결론 내리기·일정 확정·추진', strength: '빠른 결단과 막힌 상황 돌파', verbFirst: '방향을 딱 정해 속도를 내고', verbSecond: '방향을 잡고 결론을 내리는', domain: '방향 결정·일정 추진' },
    I: { area: '분위기 풀기·아이디어·사람 챙기기', strength: '분위기를 살리고 사람 마음을 여는 소통', verbFirst: '분위기를 열고 아이디어를 띄우고', verbSecond: '대화를 부드럽게 풀고 활기를 넣는', domain: '분위기·소통' },
    S: { area: '페이스 조절·약속 지키기·갈등 완충', strength: '흔들리지 않는 꾸준함과 감정 완충', verbFirst: '서두르지 않게 호흡을 다독이고', verbSecond: '중간에서 분위기를 편안하게 잡아 주는', domain: '리듬 조율·관계 완충' },
    C: { area: '예산·동선·세부 체크·빈틈 점검', strength: '놓치기 쉬운 허점·예산·기준 점검', verbFirst: '기준과 동선을 꼼꼼히 정리하고', verbSecond: '세부 조건과 리스크를 짚어 마무리하는', domain: '세부 검토·예산·기준' }
  };

  var GAP_MISREAD = {
    D: {
      highWay: '답답한 걸 못 참고 빠르게 결론부터 꺼내지만',
      lowWay: '상대 기분을 살피며 천천히 합의해서 움직이는 편입니다',
      highSeeLow: '왜 이렇게 우유부단하고 답답하지?',
      lowSeeHigh: '내 의견은 안 듣고 혼자 밀어붙이네'
    },
    I: {
      highWay: '말을 많이 나누고 리액션이 와야 호감과 안심을 느끼지만',
      lowWay: '겉치레 말보다 행동과 결과로 진심을 표현합니다',
      highSeeLow: '나한테 관심 없나? 왜 저렇게 차갑지?',
      lowSeeHigh: '말이 너무 많고 감정적으로 과장하네'
    },
    S: {
      highWay: '익숙한 흐름과 예고된 약속 속에서 마음이 놓이지만',
      lowWay: '지루한 걸 못 견디고 즉각 속도를 내며 바꾸려 합니다',
      highSeeLow: '왜 저렇게 성급하고 자꾸 말을 바꾸지?',
      lowSeeHigh: '왜 이렇게 느리고 도전을 안 하지?'
    },
    C: {
      highWay: '근거와 예외 상황까지 확인돼야 마음이 놓이지만',
      lowWay: '일단 해 보면서 감으로 맞춰 가는 편입니다',
      highSeeLow: '어떻게 저렇게 대책 없이 대충 넘기지?',
      lowSeeHigh: '왜 사사건건 트집 잡고 까다롭게 굴지?'
    }
  };

  function buildRealScene(a, b, gA, gB, diffs, sharedHigh, totalGap, oppositeAxes) {
    /* 두 사람의 실제 4축 교차에서 가장 생생하게 터지는 일상 장면 1개를 생성 */
    var coldA = (gA.D >= 5 || gA.C >= 5) && gA.I <= 2;
    var warmB = (gB.I >= 5 || gB.S >= 5) && gB.C <= 3;
    var coldB = (gB.D >= 5 || gB.C >= 5) && gB.I <= 2;
    var warmA = (gA.I >= 5 || gA.S >= 5) && gA.C <= 3;

    if ((coldA && warmB) || (coldB && warmA)) {
      var cold = coldA ? a : b;
      var warm = coldA ? b : a;
      return {
        label: '약속·대화에서 벌어지는 실제 장면',
        evidence: oppositeAxes.length >= 2 ? '정반대 성향 ' + oppositeAxes.length + '곳' : '정반대 온도차',
        text: warm.nickname + '님이 "와 여기 너무 좋다! 같이 가면 재밌겠다" 하고 기분부터 꺼낼 때, ' + cold.nickname + '님은 맞장구 없이 1초 만에 "거기 동선 비효율이고 주차 불편해, B가 나아" 하고 결론부터 짚기 쉬워요. ' + warm.nickname + '님은 "내 얘기를 무시하나?" 싶어 겉으론 웃고 속으로 문을 닫고, ' + cold.nickname + '님은 "더 좋은 대안 찾아줬는데 왜 갑자기 싸해지지?" 하고 영문을 모릅니다.'
      };
    }

    if (gA.D >= 5 && gB.D >= 5) {
      var hiI = gA.I >= gB.I ? a : b;
      var loI = hiI === a ? b : a;
      var iDiff = Math.abs(gA.I - gB.I);
      var clashScene = iDiff >= 3
        ? hiI.nickname + '님은 바로 말로 풀려 하고 ' + loI.nickname + '님은 입을 닫고 머릿속으로 정리해 버려, "왜 대답을 안 해?" vs "생각 정리할 틈도 안 주네"로 불이 붙기 쉽습니다.'
        : '둘 다 한 치도 물러서지 않고 자기 논리로 밀어붙이다 보니, 사소한 결정도 순식간에 자존심 기 싸움으로 커지기 쉽습니다.';
      return {
        label: '같이 움직일 때 벌어지는 실제 장면',
        evidence: '양측 주도 ' + gA.D + '·' + gB.D + ' 고출력',
        text: '두 사람 다 결론이 빠르고 자기 기준이 확실해서, 뜻만 맞으면 남들 한 시간 끌 결정을 5분 만에 끝냅니다. 문제는 의견이 갈릴 때예요. ' + clashScene
      };
    }

    if (Math.abs(diffs.S) >= 3 && Math.abs(diffs.D) >= 3 && ((gA.D >= 5 && gB.S >= 5) || (gB.D >= 5 && gA.S >= 5))) {
      var fast = gA.D >= 5 ? a : b;
      var steady = fast === a ? b : a;
      return {
        label: '약속·계획 세울 때 벌어지는 실제 장면',
        evidence: fast.nickname + ' 속도형 vs ' + steady.nickname + ' 신중·안정형',
        text: fast.nickname + '님이 "좋아, 바로 이렇게 하자!" 하고 속도를 올릴 때, ' + steady.nickname + '님은 속으로 "잠깐, 생각할 시간이 필요한데…" 하면서도 분위기 깨기 싫어 일단 맞춰 줍니다. 겉으로는 호흡이 잘 맞는 것 같지만, ' + steady.nickname + '님이 말 못 한 피로가 쌓이다 어느 날 갑자기 거리를 두는 패턴을 조심해야 해요.'
      };
    }

    if (Math.abs(diffs.C) >= 3 && Math.abs(diffs.I) >= 3 && ((gA.C >= 5 && gB.I >= 5) || (gB.C >= 5 && gA.I >= 5))) {
      var planner = gA.C >= 5 ? a : b;
      var spark = planner === a ? b : a;
      return {
        label: '새 일을 벌일 때 벌어지는 실제 장면',
        evidence: spark.nickname + ' 즉흥 발산 vs ' + planner.nickname + ' 기준 검증',
        text: spark.nickname + '님이 "일단 재밌겠다, 해 보면서 맞추자!" 하고 판을 벌이면, ' + planner.nickname + '님은 "예산이랑 예외 상황부터 확인해야지" 하고 브레이크를 겁니다. ' + spark.nickname + '님은 "왜 시작도 전에 찬물을 끼얹지?" 하고 김이 빠지고, ' + planner.nickname + '님은 "어떻게 저렇게 대책 없이 움직이지?" 하고 불안해지기 쉬워요.'
      };
    }

    if (gA.I >= 5 && gB.I >= 5) {
      return {
        label: '만났을 때 벌어지는 실제 장면',
        evidence: '양측 사교 ' + gA.I + '·' + gB.I + ' 시너지',
        text: '둘 다 리액션이 좋고 말이 잘 통해 만나기만 하면 시간 가는 줄 모르고 아이디어가 쏟아집니다. 다만 둘 다 "재밌겠다!" 하고 판을 키우다 정작 예약·마감·정산 같은 세부 챙기기를 서로 미루는 장면이 자주 나와요.'
      };
    }

    if (gA.S >= 5 && gB.S >= 5) {
      return {
        label: '함께 지낼 때 벌어지는 실제 장면',
        evidence: '양측 안정 ' + gA.S + '·' + gB.S + ' 편안함',
        text: '서로 기분을 먼저 살피고 무리하게 재촉하지 않아 오래 붙어 있어도 피로감이 거의 없습니다. 대신 둘 다 싫은 소리를 못 해서 메뉴·일정 같은 사소한 결정도 "네가 좋은 대로 해" 하다가 끝없이 미뤄지거나, 서운한 걸 속으로만 삭이기 쉬워요.'
      };
    }

    if (gA.C >= 5 && gB.C >= 5) {
      return {
        label: '의견 나눌 때 벌어지는 실제 장면',
        evidence: '양측 신중 ' + gA.C + '·' + gB.C + ' 논리 일치',
        text: '감정적인 눈치 보기 없이 팩트와 근거로 깔끔하게 통합니다. 다만 둘 다 완성도 기준이 높아서 전제 조건 하나만 어긋나도 "내 계산이 맞다" 논리 공방이 끝없이 길어질 수 있어요.'
      };
    }

    if (totalGap <= 6) {
      var lowCommon = AXES.slice().sort(function (x, y) { return (gA[x] + gB[x]) - (gA[y] + gB[y]); })[0];
      return {
        label: '함께 지낼 때 벌어지는 실제 장면',
        evidence: '전체 성향 거의 비슷',
        text: '성향 그래프가 거의 겹쳐서 길게 설명하지 않아도 상대가 왜 저렇게 반응하는지 단번에 알아듣습니다. 처음부터 엄청 편한 대신, 둘 다 약한 ' + AXIS_META[lowCommon].label + ' 영역을 서로 못 채워 줘서 같은 실수를 나란히 반복하기 쉬워요.'
      };
    }

    var sh = sharedHigh[0] || AXES.slice().sort(function (x, y) { return (gA[y] + gB[y]) - (gA[x] + gB[x]); })[0];
    return {
      label: '함께 지낼 때 벌어지는 실제 장면',
      evidence: AXIS_META[sh].label + ' 중심 호흡',
      text: '평소에는 ' + AXIS_META[sh].label + ' 쪽 호흡이 맞아 무난하게 어울리지만, 중요한 선택이나 피곤한 날엔 ' + AXIS_META[AXES.slice().sort(function (x, y) { return Math.abs(diffs[y]) - Math.abs(diffs[x]); })[0]].label + ' 방식 차이가 확 드러나며 서로 "왜 갑자기 저렇게 반응하지?" 하고 멈칫하는 순간이 찾아옵니다.'
    };
  }

  function buildSurfaceDepthRow(a, b) {
    /* 두 사람의 겉(공적 G1) vs 속(사적 G2) 그래프 변화가 만날 때의 반전 역학 분석 */
    var g1A = a.seg_g1 || a.seg_g3;
    var g2A = a.seg_g2 || a.seg_g3;
    var g1B = b.seg_g1 || b.seg_g3;
    var g2B = b.seg_g2 || b.seg_g3;
    var shA = a.shift || analyzeShift(g1A, g2A, a.seg_g3);
    var shB = b.shift || analyzeShift(g1B, g2B, b.seg_g3);

    var g1Gap = 0, g2Gap = 0;
    for (var i = 0; i < AXES.length; i++) {
      var ax = AXES[i];
      g1Gap += Math.abs(g1A[ax] - g1B[ax]);
      g2Gap += Math.abs(g2A[ax] - g2B[ax]);
    }

    /* 가장 크게 변하는 사람과 축 탐색 */
    function biggestShift(m, g1, g2) {
      var best = { ax: 'D', delta: 0, from: g1.D, to: g2.D };
      for (var k = 0; k < AXES.length; k++) {
        var x = AXES[k];
        var d = g2[x] - g1[x];
        if (Math.abs(d) > Math.abs(best.delta)) best = { ax: x, delta: d, from: g1[x], to: g2[x], who: m.nickname };
      }
      return best;
    }
    var bsA = biggestShift(a, g1A, g2A);
    var bsB = biggestShift(b, g1B, g2B);
    var topMove = Math.abs(bsA.delta) >= Math.abs(bsB.delta) ? bsA : bsB;

    if ((shA.typeSwitched || shB.typeSwitched) && g2Gap <= g1Gap - 2) {
      var sw = shA.typeSwitched ? a : b;
      var swSh = shA.typeSwitched ? shA : shB;
      var other = sw === a ? b : a;
      return {
        label: '친해질수록 드러나는 반전 (겉↔속)',
        evidence: sw.nickname + ' 겉 ' + swSh.pubType + ' → 속 ' + swSh.priType,
        text: '처음 볼 땐 ' + sw.nickname + '님이 밖에서 ' + swSh.pubProfile.name + '(' + swSh.pubType + ')처럼 움직여 둘이 꽤 달라 보이지만, 편해지거나 지치면 속내(' + swSh.priType + ')가 나오면서 오히려 ' + other.nickname + '님과 훨씬 비슷한 결이 됩니다. 오래 지낼수록 "어? 너 생각보다 나랑 닮았네?" 하게 되는 반전 조합이에요.'
      };
    }

    if ((shA.typeSwitched || shB.typeSwitched) && g2Gap >= g1Gap + 2) {
      var sw2 = shA.typeSwitched ? a : b;
      var swSh2 = shA.typeSwitched ? shA : shB;
      return {
        label: '친해질수록 드러나는 반전 (겉↔속)',
        evidence: g2Gap > g1Gap ? '친해질수록 차이 커짐' : (g2Gap < g1Gap ? '친해질수록 비슷해짐' : '겉과 속 차이 비슷'),
        text: '밖에서는 ' + sw2.nickname + '님이 ' + swSh2.pubType + ' 모드로 맞춰 줘서 무난해 보이지만, 편해지거나 피곤해지면 본래 내면(' + swSh2.priType + ')이 올라오며 두 사람 차이가 더 벌어집니다. 가까워진 뒤에 "처음엔 안 그랬는데 왜 달라졌지?" 오해하기 딱 좋은 지점이라, 변한 게 아니라 긴장이 풀린 본모습이라는 걸 알고 계시면 좋아요.'
      };
    }

    if (Math.abs(topMove.delta) >= 2) {
      var dirTxt = topMove.delta > 0 ? ('올라오고(' + topMove.from + '→' + topMove.to + ')') : ('내려가고(' + topMove.from + '→' + topMove.to + ')');
      var otherM = topMove.who === a.nickname ? b : a;
      var otherG2 = otherM === a ? g2A : g2B;
      return {
        label: '친해질수록 드러나는 반전 (겉↔속)',
        evidence: topMove.who + ' ' + AXIS_PLAIN[topMove.ax] + ' ' + topMove.from + '→' + topMove.to,
        text: topMove.who + '님은 밖에서보다 편하거나 지칠 때 ' + AXIS_META[topMove.ax].label + '이 ' + dirTxt + ', ' + otherM.nickname + '님은 속마음에서도 ' + AXIS_META[topMove.ax].label + '이 ' + otherG2[topMove.ax] + '점으로 유지됩니다. 평소 모습만 보고 상대를 단정했다가, 지친 날 나오는 의외의 반응에 서로 놀라기 쉬운 포인트예요.'
      };
    }

    return {
      label: '친해질수록 드러나는 반전 (겉↔속)',
      evidence: '양측 겉·속 일치도 높음',
      text: '두 사람 다 밖에서 보여 주는 모습과 편할 때의 본모습이 거의 같습니다. 가면을 갈아 쓰지 않는 조합이라 오래 만나도 "사람이 변했다"는 배신감 없이 처음 느낀 결 그대로 믿고 갈 수 있어요.'
    };
  }

  function getDefensePhrase(member) {
    var seg = member.seg_g2 || member.seg_g3;
    var g3 = member.seg_g3;
    var pt = member.primary_type || '';
    if (g3.D >= 5 && seg.I <= 2) return '차가운 침묵과 소통 차단';
    if (g3.D >= 5 && g3.S <= 2) return '직설적 압박과 빠른 추궁';
    if (seg.C >= 5 && seg.I <= 2) return '냉소적 침묵과 거리 두기';
    if (seg.C >= 5) return '날카로운 허점 지적과 기준 방어';
    if (g3.I >= 5 && g3.S <= 2) return '즉각적인 감정 토로와 서운함 압박';
    if (g3.S >= 5 || pt.charAt(0) === 'S') return '겉으로 맞추며 속으로 문 닫기';
    if (g3.D >= 5) return '단정적 밀어붙이기와 단독 결정';
    return '방어적인 거리 두기';
  }

  function pickRoleAxis(mine, other, myG1, otherG1, avoidAx) {
    var best = null;
    var bestScore = -999;
    for (var i = 0; i < AXES.length; i++) {
      var ax = AXES[i];
      if (ax === avoidAx) continue;
      var myVal = mine[ax];
      var otVal = other[ax];
      var myPub = myG1 ? myG1[ax] : myVal;
      var otPub = otherG1 ? otherG1[ax] : otVal;
      var diffG3 = myVal - otVal;
      var diffG1 = myPub - otPub;
      var lowGate = myVal >= 4 ? 0 : -50;
      var sharedTiePenalty = (diffG3 === 0 && diffG1 === 0) ? -4 : 0;
      var score = lowGate + diffG3 * 4 + diffG1 * 2 + (myVal >= 5 ? 3 : myVal >= 4 ? 2 : 0) + sharedTiePenalty;
      if (score > bestScore) { bestScore = score; best = ax; }
    }
    return best || 'D';
  }

  function analyzePair(a, b, rel) {
    var gA = a.seg_g3;
    var gB = b.seg_g3;
    var diffs = {};
    var sharedHigh = [];
    var sharedMid = [];
    var sharedLow = [];
    var oppositeAxes = [];
    var totalGap = 0;

    for (var i = 0; i < AXES.length; i++) {
      var ax = AXES[i];
      diffs[ax] = gA[ax] - gB[ax];
      var absD = Math.abs(diffs[ax]);
      totalGap += absD;
      if (absD >= 5) oppositeAxes.push(ax);
      if (gA[ax] >= 5 && gB[ax] >= 5) sharedHigh.push(ax);
      else if (absD <= 1 && gA[ax] >= 4 && gB[ax] >= 4) sharedMid.push(ax);
      if (gA[ax] <= 2 && gB[ax] <= 2) sharedLow.push(ax);
    }

    var sortedByGap = AXES.slice().sort(function (x, y) { return Math.abs(diffs[y]) - Math.abs(diffs[x]); });
    var bigGapAx = sortedByGap[0];
    var bigGapVal = Math.abs(diffs[bigGapAx]);
    var secondGapAx = sortedByGap[1];
    var secondGapVal = Math.abs(diffs[secondGapAx]);

    /* 각자 보완 역할 축 정밀 추출 (서로 겹치지 않게 분담) */
    var roleA = pickRoleAxis(gA, gB, a.seg_g1, b.seg_g1, null);
    var roleB = pickRoleAxis(gB, gA, b.seg_g1, a.seg_g1, roleA);
    var hasStrongComp = (gA[roleA] >= 4 && gB[roleB] >= 4 && (Math.abs(gA[roleA] - gB[roleA]) >= 1 || Math.abs(gB[roleB] - gA[roleB]) >= 1));

    /* 직관적인 차이 요약 문자열 ("6단계 격차" 대신 "사교 정반대(1 vs 7)") */
    var gapSummary = '';
    if (oppositeAxes.length >= 2) {
      gapSummary = oppositeAxes.slice(0, 2).map(function (ax) {
        return AXIS_PLAIN[ax] + '(' + gA[ax] + ' vs ' + gB[ax] + ')';
      }).join('·') + ' 정반대';
    } else if (bigGapVal >= 5) {
      gapSummary = AXIS_PLAIN[bigGapAx] + ' 정반대 (' + a.nickname + ' ' + gA[bigGapAx] + ' vs ' + b.nickname + ' ' + gB[bigGapAx] + ')';
    } else if (bigGapVal >= 3) {
      gapSummary = AXIS_PLAIN[bigGapAx] + ' 큰 차이 (' + a.nickname + ' ' + gA[bigGapAx] + ' vs ' + b.nickname + ' ' + gB[bigGapAx] + ')';
    } else {
      gapSummary = '4축 성향 비슷 (최대 ' + bigGapVal + '칸 차)';
    }

    /* 정직한 궁합 지수 (58~96 범위: 극과 극 4축 정반대를 억지 82점 립서비스하지 않음) */
    var score = 82;
    score += sharedHigh.length * 4;
    score += sharedMid.length * 2;
    score += hasStrongComp ? 3 : 1;
    if (oppositeAxes.length >= 2) score -= 12;
    else if (bigGapVal >= 5) score -= 7;
    else if (bigGapVal >= 3) score -= 3;
    else score += 4;
    if (totalGap >= 16) score -= 4;
    else if (totalGap <= 5) score += 4;
    if (gA.D >= 6 && gB.D >= 6) score -= 4;
    if (gA.S <= 2 && gB.S <= 2) score -= 4;
    score = Math.max(58, Math.min(96, score));

    var chemTag = '';
    if (oppositeAxes.length >= 2 || totalGap >= 16) chemTag = '극과 극 자석형 · 번역기 필수';
    else if (sharedHigh.indexOf('D') >= 0 && bigGapVal >= 3) chemTag = '쌍두마차 고출력 · 온도차 관리형';
    else if (score >= 88 && bigGapVal <= 2) chemTag = '찰떡 공명 콤비';
    else if (hasStrongComp && bigGapVal >= 3) chemTag = '서로 다른 결 · 보완 조합';
    else if (sharedLow.indexOf('S') >= 0) chemTag = '빠른 템포 · 브레이크 합의형';
    else chemTag = '편안한 균형 조합';

    /* 관계를 한 문단으로 꿰뚫는 솔직한 총평 */
    var pairSummary = '';
    if (oppositeAxes.length >= 2 || totalGap >= 16) {
      pairSummary = a.nickname + '(' + a.primary_type + ')님과 ' + b.nickname + '(' + b.primary_type + ')님은 네 가지 성향이 거울처럼 정반대(총 ' + totalGap + '칸 차이)인 극과 극 조합입니다. 말하는 온도부터 결정 속도, 기준까지 출발선이 완전히 달라서 서로의 번역기 없이 부딪치면 좋은 의도도 정반대로 꽂히기 쉬워요. 반대로 역할만 확실히 나누면 한 사람이 절대 못 채우는 빈틈을 상대가 통째로 메워 줍니다.';
    } else if (sharedHigh.length > 0 && bigGapVal >= 3) {
      var shAx = sharedHigh[0];
      pairSummary = a.nickname + '(' + a.primary_type + ')님과 ' + b.nickname + '(' + b.primary_type + ')님은 ' + AXIS_META[shAx].label + '(' + gA[shAx] + '·' + gB[shAx] + '점) 엔진은 똑같이 강한데, ' + AXIS_META[bigGapAx].label + '(' + gA[bigGapAx] + ' vs ' + gB[bigGapAx] + '점)은 정반대인 흥미로운 조합입니다. 목표를 잡는 속도는 소름 돋게 맞지만, 풀어가는 방식 차이만 놓치지 않으면 최고의 팀이 됩니다.';
    } else if (totalGap <= 5) {
      pairSummary = a.nickname + '(' + a.primary_type + ')님과 ' + b.nickname + '(' + b.primary_type + ')님은 4축 그래프가 거의 포개지는 닮은꼴 조합입니다. 길게 설명하지 않아도 서로의 의도를 단번에 눈치채는 편안함이 가장 큰 무기예요. 대신 둘 다 약한 영역을 함께 놓치기 쉬우니 의식적으로 체크할 장치만 하나 두면 완벽합니다.';
    } else if (sharedHigh.length > 0) {
      var shNames = sharedHigh.map(function (x) { return AXIS_META[x].label; }).join('·');
      pairSummary = a.nickname + '(' + a.primary_type + ')님과 ' + b.nickname + '(' + b.primary_type + ')님은 ' + shNames + ' 결이 같아 처음부터 대화 호흡이 빠르게 맞는 조합입니다. 서로 다른 강점인 ' + AXIS_PLAIN[roleA] + '·' + AXIS_PLAIN[roleB] + ' 영역을 자연스럽게 나눠 맡으면 오래 갈수록 더 편해집니다.';
    } else {
      pairSummary = a.nickname + '(' + a.primary_type + ')님과 ' + b.nickname + '(' + b.primary_type + ')님은 ' + a.nickname + '님의 ' + AXIS_META[roleA].label + '과 ' + b.nickname + '님의 ' + AXIS_META[roleB].label + '이 맞물리는 조합입니다. ' + AXIS_META[bigGapAx].label + '(' + gA[bigGapAx] + ' vs ' + gB[bigGapAx] + '점)의 속도·온도 차이를 "틀린 게 아니라 다른 것"으로 받아들이는 순간 합이 확 살아납니다.';
    }

    /* 1) 실제 일상 장면 리플레이 */
    var sceneRow = buildRealScene(a, b, gA, gB, diffs, sharedHigh, totalGap, oppositeAxes);

    /* 2) 겉과 속이 만날 때의 반전 역학 */
    var surfaceDepthRow = buildSurfaceDepthRow(a, b);

    /* 3) 서로 가장 많이 오해하는 포인트 (3칸 이상 차이나는 핵심 축 1~2개 + 속마음 대사) */
    var gapEvidence = a.nickname + ' ' + AXIS_PLAIN[bigGapAx] + ' ' + gA[bigGapAx] + ' vs ' + b.nickname + ' ' + AXIS_PLAIN[bigGapAx] + ' ' + gB[bigGapAx];
    var gapText = '';
    if (bigGapVal >= 3) {
      var hiM = diffs[bigGapAx] > 0 ? a : b;
      var loM = diffs[bigGapAx] > 0 ? b : a;
      var gm = GAP_MISREAD[bigGapAx];
      gapText = hiM.nickname + '님은 ' + gm.highWay + ', ' + loM.nickname + '님은 ' + gm.lowWay + '. 그래서 ' + hiM.nickname + '님은 속으로 "' + gm.highSeeLow + '" 싶고, ' + loM.nickname + '님은 "' + gm.lowSeeHigh + '" 하고 오해하기 쉽습니다.';
      if (secondGapVal >= 4) {
        var hi2 = diffs[secondGapAx] > 0 ? a : b;
        var lo2 = diffs[secondGapAx] > 0 ? b : a;
        var gm2 = GAP_MISREAD[secondGapAx];
        gapEvidence += ' · ' + AXIS_PLAIN[secondGapAx] + ' ' + gA[secondGapAx] + ' vs ' + gB[secondGapAx];
        gapText += ' 여기에 ' + AXIS_META[secondGapAx].label + '까지 ' + gA[secondGapAx] + '점 대 ' + gB[secondGapAx] + '점으로 갈려, ' + hi2.nickname + '님은 "' + gm2.highSeeLow + '", ' + lo2.nickname + '님은 "' + gm2.lowSeeHigh + '" 하는 오해가 겹치기 쉽습니다.';
      }
    } else {
      gapText = '네 축 모두 최대 ' + bigGapVal + '칸 차이라 평소 대화 온도가 꽤 잘 맞습니다. 큰 오해보다 피곤하거나 예민한 날 나오는 방어 습관 차이만 알아두면 충분해요.';
    }

    /* 4) 딱 맞는 역할 분담 (일상 언어) */
    var rAInfo = ROLE_DETAIL[roleA];
    var rBInfo = ROLE_DETAIL[roleB];
    var aRoleNum = a.seg_g1 && a.seg_g1[roleA] > gA[roleA] ? (gA[roleA] + '~' + a.seg_g1[roleA]) : String(gA[roleA]);
    var bRoleNum = b.seg_g1 && b.seg_g1[roleB] > gB[roleB] ? (gB[roleB] + '~' + b.seg_g1[roleB]) : String(gB[roleB]);
    var compEvidence = a.nickname + ' ' + AXIS_PLAIN[roleA] + '(' + aRoleNum + ') · ' + b.nickname + ' ' + AXIS_PLAIN[roleB] + '(' + bRoleNum + ')';
    var compText = a.nickname + '님은 ' + rAInfo.strength + '에 강하고, ' + b.nickname + '님은 ' + rBInfo.strength + '에 강합니다. ' + a.nickname + '님이 ' + rAInfo.verbFirst + ' ' + b.nickname + '님이 ' + rBInfo.verbSecond + ' 쪽으로 역할을 나누면 부딪칠 일이 절반 이하로 줄어듭니다.';

    /* 5) 싸우거나 지쳤을 때의 연쇄 반응 */
    var vulnParts = [];
    var vulnEv = [];
    if (gA.D >= 5 && gB.D >= 5) {
      vulnEv.push('양측 주도 ' + gA.D + '·' + gB.D);
      vulnParts.push('둘 다 주도권이 강해 결정권 경계가 애매하면 물러서지 않는 기 싸움으로 번지기 쉽습니다.');
    }
    if (gA.S <= 2 && gB.S <= 2) {
      vulnEv.push('양측 안정 ' + gA.S + '·' + gB.S);
      vulnParts.push('중간에서 속도를 늦추고 감정을 달래 줄 안정형(S) 브레이크가 둘 다 약해요.');
    }
    if (gA.C <= 2 && gB.C <= 2) {
      vulnEv.push('양측 신중 ' + gA.C + '·' + gB.C);
      vulnParts.push('둘 다 신중형(C)이 낮아 예산·시간·예외 체크를 깜빡하기 쉽습니다.');
    }
    if (gA.D <= 2 && gB.D <= 2) {
      vulnEv.push('양측 주도 ' + gA.D + '·' + gB.D);
      vulnParts.push('둘 다 주도형(D)이 낮아 불편한 결정을 서로 미루다 타이밍을 놓치기 쉽습니다.');
    }
    var defA = getDefensePhrase(a);
    var defB = getDefensePhrase(b);
    if (defA !== defB) {
      vulnParts.push('스트레스가 쌓이면 ' + a.nickname + '님은 "' + defA + '" 모드로, ' + b.nickname + '님은 "' + defB + '" 모드로 들어가면서 서로 상대를 더 자극하는 악순환이 생기기 쉽습니다.');
    } else if (vulnParts.length === 0) {
      vulnParts.push('치명적인 충돌은 적지만, 지치면 둘 다 "' + defA + '" 쪽으로 기울어 대화가 멈출 수 있으니 피곤한 날엔 미리 신호를 주는 게 좋습니다.');
    }

    var rows = [
      sceneRow,
      surfaceDepthRow,
      { label: '서로 가장 많이 오해하는 포인트', evidence: gapEvidence, text: gapText },
      { label: '같이할 때 딱 맞는 역할 분담', evidence: compEvidence, text: compText },
      { label: '싸우거나 지쳤을 때의 연쇄 반응', evidence: vulnEv.length ? vulnEv.join(' · ') : '스트레스 방어 조합', text: vulnParts.join(' ') }
    ];

    /* 진짜 1:1 (말하는 사람 습관 × 받는 사람 지뢰) 소통 처방전 */
    var guideAtoB = buildCommGuide(a, b);
    var guideBtoA = buildCommGuide(b, a);

    /* 함께 쓰면 좋은 현실 약속 3가지 */
    var rules = buildRelationRules(a, b, rel, bigGapAx, bigGapVal, roleA, roleB);

    return {
      a: { id: a.id, nickname: a.nickname, primary_type: a.primary_type, code: [gA.D, gA.I, gA.S, gA.C].join('-'), color: a.member_color },
      b: { id: b.id, nickname: b.nickname, primary_type: b.primary_type, code: [gB.D, gB.I, gB.S, gB.C].join('-'), color: b.member_color },
      score: score,
      chemTag: chemTag,
      gapSummary: gapSummary,
      totalGap: totalGap,
      summary: pairSummary,
      bigGapAxis: bigGapAx,
      bigGapVal: bigGapVal,
      rows: rows,
      guides: [guideAtoB, guideBtoA],
      rules: rules
    };
  }

  function describeSenderHabit(fromSeg) {
    if (fromSeg.I <= 2 && (fromSeg.D >= 5 || fromSeg.C >= 5)) return '공감 멘트를 건너뛰고 바로 결론·문제점부터 짚는 편';
    if (fromSeg.D >= 5 && fromSeg.S <= 3) return '결론을 빠르게 밀어붙이며 즉답을 바라는 편';
    if (fromSeg.C >= 5 && fromSeg.I <= 3) return '허점과 근거부터 차분히 따져 묻는 편';
    if (fromSeg.I >= 5 && fromSeg.S >= 5) return '상대 기분을 살피며 빙 돌려 말하거나 따뜻한 호응을 기다리는 편';
    if (fromSeg.I >= 5) return '감정과 아이디어를 바로 쏟아내며 즉각 리액션을 기대하는 편';
    if (fromSeg.S >= 5) return '싫은 소리를 참고 속으로 삭이다 뒤늦게 지치는 편';
    if (fromSeg.C >= 5) return '세부 조건과 기준을 꼼꼼히 확인하려는 편';
    return '상황에 따라 유연하게 맞추는 편';
  }

  function buildCommGuide(fromMember, toMember) {
    var fromName = fromMember.nickname;
    var toName = toMember.nickname;
    var fSeg = fromMember.seg_g3;
    var tSeg = toMember.seg_g3;
    var habit = describeSenderHabit(fSeg);

    /* 받는 사람(toMember) 핵심 트리거 × 말하는 사람(fromMember) 실제 습관 교차 처방 */
    var doTxt = '';
    var dontTxt = '';

    /* 1. 받는 사람이 사교(I)↑·안정(S)↑ (예: IS/SI/I/S) */
    if ((tSeg.I >= 5 || tSeg.S >= 5) && tSeg.D <= 3) {
      if (fSeg.I <= 2 || fSeg.D >= 5 || fSeg.C >= 5) {
        doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 말의 내용보다 말투의 온기를 먼저 읽어요. 반대 의견이나 대안을 꺼내기 전에 "오 그 생각 괜찮네, 근데 이것만 같이 볼까?"처럼 3초짜리 호응 한 마디만 먼저 얹어 보세요.';
        dontTxt = '무표정한 단답이나 팩트·허점 지적만으로 대화를 끊지 마세요. ' + toName + '님은 겉으로 웃고 넘겨도 속으로는 "나한테 실망했나?" 크게 상처받고 조용히 문을 닫습니다.';
      } else {
        doTxt = fromName + '님도 배려심이 커서 서로 눈치를 보기 쉬워요. 중요한 걸 정할 땐 "나는 A가 조금 더 좋은데, 너는 어때?"처럼 내 바람을 부드럽지만 분명하게 한 문장 꺼내 주는 게 ' + toName + '님도 훨씬 편합니다.';
        dontTxt = '"아무거나 괜찮아"로 계속 넘기다 나중에 서운함을 한꺼번에 쌓아 두지 마세요. 작은 바람은 그때그때 편하게 말해 주는 편이 오래 갑니다.';
      }
    /* 2. 받는 사람이 주도(D)↑·신중(C)↑ & 사교(I)↓ (예: DC/CD/C) */
    } else if ((tSeg.D >= 5 || tSeg.C >= 5) && tSeg.I <= 2) {
      if (fSeg.I >= 5 || fSeg.S >= 5) {
        doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 원하는 걸 결론부터 딱 말해 줄 때 오히려 가장 편하게 움직여요. "지금은 해결책 말고 그냥 내 편 들어줘" 또는 "A·B 중 뭐가 나아?"처럼 대화 목적을 첫 줄에 말해 보세요.';
        dontTxt = toName + '님이 말이 줄거나 표정이 굳었다고 "나한테 화났어?" 하고 즉각 감정 확인을 몰아붙이지 마세요. 거절이 아니라 머릿속으로 정리 중인 신호라, 잠깐 생각할 시간만 주면 금방 풀립니다.';
      } else {
        doTxt = fromName + '님도 결론과 기준이 빠른 편이라 서로 전제만 맞추면 최고입니다. 의견이 다를 땐 "우리 목표는 같은데, 이 조건만 비교해 보자"처럼 감정 빼고 선택지 2개로 좁혀 보세요.';
        dontTxt = '상대가 정해 둔 기준이나 영역에 예고 없이 끼어들거나, 근거 없이 "그냥 이렇게 하자"고 밀어붙이면 강한 방어와 냉전으로 이어집니다.';
      }
    /* 3. 받는 사람이 주도(D)↑·사교(I)↑ (예: DI/ID) */
    } else if (tSeg.D >= 5 && tSeg.I >= 5) {
      if (fSeg.I <= 2) {
        doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 속으로 동의해도 겉으로 인정과 호응이 보여야 신이 나는 타입이에요. 수정 의견을 말하기 전에 "이 방향 진짜 좋다" 한 마디와 고개 끄덕임만 먼저 건네 보세요.';
        dontTxt = '말을 차갑게 끊고 허점만 짚거나, 싸운 뒤 아무 설명 없이 잠수·침묵하지 마세요. ' + toName + '님은 침묵을 "관계 단절·무시"로 받아들여 훨씬 세게 반응합니다.';
      } else if (fSeg.S >= 5) {
        doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 속도가 빨라 말 안 하면 다 동의한 줄 알아요. 생각할 시간이 필요할 땐 "좋은데 나 10분만 정리해서 답할게!" 하고 기한을 딱 잘라 말해 보세요.';
        dontTxt = '불편한 걸 꾹 참고 맞추다 한계에서 갑자기 멀어지지 마세요. ' + toName + '님은 차라리 "이건 좀 부담스러워"라고 바로 말해 주는 걸 훨씬 편하게 받아들입니다.';
      } else {
        doTxt = '둘 다 에너지가 빠르고 뜨겁습니다. "여기까지는 내가 맡고, 저건 네가 정해 줘"처럼 영역을 나눠 주면 서로 칭찬하고 밀어 주는 최강 추진 콤비가 됩니다.';
        dontTxt = '서로 말 끊고 자기 아이디어만 밀어붙이거나, 감정이 올라온 상태에서 즉각 결론을 보려 하면 불꽃이 크게 튑니다.';
      }
    /* 4. 받는 사람이 신중(C)↑ (예: C/CS/SC/CI/IC) */
    } else if (tSeg.C >= 5) {
      doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 미리 예고된 일정과 납득할 이유가 있을 때 마음이 놓여요. "이래서 바꾸려는데, 내일까지 확인해 줄 수 있어?"처럼 배경과 기한을 함께 건네 보세요.';
      dontTxt = '준비 시간 없이 "지금 당장 정하자!" 하고 즉흥 결정을 강요하거나, 꼼꼼히 챙긴 디테일을 "뭘 그렇게까지 봐" 하고 가볍게 넘기면 신뢰가 크게 떨어집니다.';
    /* 5. 받는 사람이 주도(D)↑ (예: D/DS) */
    } else if (tSeg.D >= 5) {
      doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 길게 돌리기보다 "결론 → 이유 → 선택지 2개"로 짧게 건넬 때 가장 시원하게 반응합니다. 최종 선택권을 쥐여 주면 협조가 두 배 빨라져요.';
      dontTxt = '결론 없이 빙빙 돌리거나, ' + toName + '님이 맡은 영역을 상의 없이 일방적으로 바꿔 버리면 강한 반발이 올라옵니다.';
    /* 6. 기타/균형형 */
    } else {
      doTxt = fromName + '님은 평소 ' + habit + '인데, ' + toName + '님은 상황에 맞춰 유연하게 조율하는 편이에요. "오늘은 내가 먼저 고를게, 다음엔 네가 골라 줘"처럼 번갈아 주도하면 부담 없이 오래 편합니다.';
      dontTxt = '상대가 잘 맞춰 준다고 모든 결정과 뒷정리를 당연하게 넘기지 마세요. 작은 고마움을 말로 표현할 때 관계 만족도가 확 올라갑니다.';
    }

    return {
      title: fromName + ' → ' + toName + '에게',
      typePair: (fromMember.primary_type && toMember.primary_type) ? (fromMember.primary_type + ' → ' + toMember.primary_type) : '',
      doText: doTxt,
      dontText: dontTxt
    };
  }

  function buildRelationRules(a, b, rel, bigGapAx, bigGapVal, roleA, roleB) {
    var rules = [];
    var domA = ROLE_DETAIL[roleA].domain;
    var domB = ROLE_DETAIL[roleB].domain;

    /* 원칙 1: 역할 나누기 */
    if (a.seg_g3.D >= 5 && b.seg_g3.D >= 5) {
      rules.push('역할 경계선 미리 긋기: 모든 걸 매번 의논하지 말고, ' + domA + ' 쪽은 ' + a.nickname + '님이, ' + domB + ' 쪽은 ' + b.nickname + '님이 결정하도록 미리 나눠 두세요.');
    } else {
      rules.push('잘하는 쪽에 믿고 맡기기: ' + domA + '은 ' + a.nickname + '님에게, ' + domB + '은 ' + b.nickname + '님에게 맡기면 불필요한 잔소리와 피로가 확 줄어듭니다.');
    }

    /* 원칙 2: 싸우거나 지쳤을 때 브레이크 룰 */
    if (a.seg_g3.S <= 3 && b.seg_g3.S <= 3) {
      var quietM = a.seg_g3.I <= 2 && b.seg_g3.I >= 4 ? a : (b.seg_g3.I <= 2 && a.seg_g3.I >= 4 ? b : null);
      var exprM = quietM === a ? b : (quietM === b ? a : null);
      var quietNote = quietM
        ? ' 이때 ' + quietM.nickname + '님은 "생각 정리하고 이따 꼭 다시 말할게"라는 예고 한마디를 남겨야 ' + exprM.nickname + '님이 안심합니다.'
        : ' 이때 "감정 가라앉히고 내일 다시 얘기하자"는 예고 한마디를 꼭 남겨 두세요.';
      rules.push('싸울 땐 잠깐 멈춤(타임아웃) 합의: 감정이 올라왔을 때 바로 결론 내지 말고 숨 고를 시간을 정해 두세요.' + quietNote);
    } else {
      rules.push('속도 차 예고 한마디: 빠른 쪽은 "지금 바로 답 안 줘도 돼"를, 신중한 쪽은 "몇 시까지 생각해서 답할게"를 먼저 말해 주면 답답함과 압박이 사라집니다.');
    }

    /* 원칙 3: 최대 차이 축 실전 대화 신호 */
    if (bigGapVal >= 3 && bigGapAx === 'I') {
      rules.push('대화 시작 전 목적 1줄 밝히기: "지금은 그냥 내 편 들어줬으면 해(공감)"인지 "어떻게 하면 좋을지 같이 골라 줘(해결)"인지만 먼저 말해도 오해의 80%가 사라집니다.');
    } else if (bigGapVal >= 3 && bigGapAx === 'C') {
      rules.push('큰 그림 5분 · 디테일 5분 분리하기: 아이디어 내는 시간엔 현실 지적을 잠시 멈추고, 방향이 정해진 뒤에 예산·예외를 몰아서 체크하면 둘 다 덜 지칩니다.');
    } else if (bigGapVal >= 3 && bigGapAx === 'D') {
      rules.push('선택지 2개 + 마감 시간 약속: 빠른 쪽은 단정 대신 선택지 2개를 건네고, 신중한 쪽은 언제까지 답할지 시간을 먼저 말해 호흡을 맞추세요.');
    } else {
      rules.push('고마웠던 점 1개 · 바라는 점 1개: 가끔 가볍게라도 서로 좋았던 행동 하나와 서운했던 점 하나를 짧게 나누면 오해가 쌓이지 않습니다.');
    }
    return rules;
  }

  /* ── 5-B. MBTI × DISC 교차 비교 (짧은 2줄 핵심 불릿) ── */
  function analyzeMbtiCross(mbti, segG3, primaryType) {
    var m = String(mbti || '').trim().toUpperCase();
    if (!/^[EI][SN][TF][JP]$/.test(m)) return null;
    var isE = m[0] === 'E';
    var isT = m[2] === 'T';
    var isJ = m[3] === 'J';
    var bullets = [];

    if (isE && segG3.I >= 5) {
      bullets.push({ label: '외향(E) + 사교(' + segG3.I + ')', text: '사람을 만나 에너지를 얻고 분위기를 이끄는 힘이 두 배로 살아나요.' });
    } else if (isE && segG3.I <= 3) {
      bullets.push({ label: '외향(E) + 절제된 사교(' + segG3.I + ')', text: '필요할 땐 적극 나서지만 감정 소모가 큰 수다는 줄이는 효율형 외향이에요.' });
    } else if (!isE && segG3.I >= 5) {
      bullets.push({ label: '내향(I) + 높은 사교(' + segG3.I + ')', text: '혼자 충전해야 하지만 밖에 나가면 누구보다 잘 어울리는 사회적 외향 타입이에요.' });
    } else {
      bullets.push({ label: '내향(I) + 차분한 사교(' + segG3.I + ')', text: '좁고 깊은 관계에서 가장 편안한 리듬을 보이는 일치형이에요.' });
    }

    if (isT && (segG3.D >= 5 || segG3.C >= 5)) {
      var axLbl = segG3.D >= segG3.C ? '주도(' + segG3.D + ')' : '신중(' + segG3.C + ')';
      bullets.push({ label: '사고(T) + ' + axLbl, text: '감정보다 팩트와 결론으로 깔끔하게 정리하는 편이에요.' });
    } else if (!isT && segG3.S >= 5) {
      bullets.push({ label: '감정(F) + 안정(' + segG3.S + ')', text: '주변 사람의 기분을 누구보다 빠르게 읽고 따뜻하게 챙겨요.' });
    } else if (!isT && segG3.D >= 5) {
      bullets.push({ label: '감정(F) + 주도(' + segG3.D + ')', text: '공감하면서도 결정할 땐 과감하게 밀어붙이는 반전 매력이 있어요.' });
    } else if (isJ && segG3.C >= 5) {
      bullets.push({ label: '계획(J) + 신중(' + segG3.C + ')', text: '일정과 디테일을 놓치지 않는 탄탄한 마감력이 돋보여요.' });
    } else if (!isJ && segG3.S <= 3) {
      bullets.push({ label: '인식(P) + 변화 지향(' + segG3.S + ')', text: '고정된 틀보다 즉흥적이고 역동적인 환경에서 훨씬 살아나요.' });
    }

    return {
      mbti: m,
      headline: m + ' × ' + (primaryType || 'DISC') + ' 조합 특징',
      bullets: bullets,
      text: bullets.map(function (b) { return b.label + ': ' + b.text; }).join(' ')
    };
  }

  /* ── 6. 코드 생성 & URL 공유 인코딩 (오프라인·무설정 폴백 겸용) ── */
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function randomCode(len) {
    var out = '';
    var cObj = typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : null;
    if (cObj) {
      var buf = new Uint8Array(len);
      cObj.getRandomValues(buf);
      for (var k = 0; k < len; k++) out += CODE_CHARS.charAt(buf[k] % CODE_CHARS.length);
      return out;
    }
    for (var i = 0; i < len; i++) {
      out += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    }
    return out;
  }

  function utf8ToBase64Url(str) {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(str, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64) {
    var norm = b64.replace(/-/g, '+').replace(/_/g, '/');
    while (norm.length % 4) norm += '=';
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(norm, 'base64').toString('utf8');
    }
    var bin = atob(norm);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeSharePayload(obj) {
    return utf8ToBase64Url(JSON.stringify(obj));
  }

  function decodeSharePayload(str) {
    return JSON.parse(base64UrlToUtf8(str));
  }

  /* 셔플 (Fisher-Yates) */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  return {
    AXES: AXES,
    AXIS_META: AXIS_META,
    RELATION_META: RELATION_META,
    MEMBER_COLORS: MEMBER_COLORS,
    PROFILES: PROFILES,
    toSegmentMost: toSegmentMost,
    toSegmentLeast: toSegmentLeast,
    toSegmentDiff: toSegmentDiff,
    scoreAnswers: scoreAnswers,
    classifyProfile: classifyProfile,
    analyzeSingleGraph: analyzeSingleGraph,
    analyzeShift: analyzeShift,
    buildPersonalInsights: buildPersonalInsights,
    calcPersonalRarity: calcPersonalRarity,
    analyzeGroup: analyzeGroup,
    analyzePair: analyzePair,
    analyzeMbtiCross: analyzeMbtiCross,
    generateShortCode: function () { return randomCode(6); },
    generateGroupCode: function () { return randomCode(8); },
    encodeSharePayload: encodeSharePayload,
    decodeSharePayload: decodeSharePayload,
    shuffle: shuffle
  };
}));
