// 텍스트 방치형 RPG 규칙 (화면과 분리해 node에서 점검 가능). 숫자는 전부 임시값.
(function (root) {
  const GROUNDS = [
    { id: 'slime', name: '슬라임 평원', mon: '슬라임', hp: 20, atk: 5.8, exp: 5, rec: 1, ml: 5, step: 2.5, bossHp: 11.5, bossAtk: 2.35,
      sky: ['#1d2a1a', '#3a4a26'], dust: '#a9c27a',
      amb: ['바람이 풀잎을 스치고 지나간다.', '멀리서 풀벌레 소리가 들린다.', '발밑에서 풀이 바스락거린다.', '끈적한 물웅덩이 같은 것이 풀숲에서 꿈틀거린다.'] },
    { id: 'goblin', name: '고블린 숲', mon: '고블린', hp: 76, atk: 17.5, exp: 11, rec: 5, ml: 12, step: 0.35, bossHp: 9.0, bossAtk: 2.35,
      sky: ['#14221a', '#223a28'], dust: '#6f9a6a',
      amb: ['나뭇가지 사이로 빛이 흐릿하게 새어 든다.', '어디선가 낄낄대는 소리가 들린다.', '발밑의 낙엽이 부스러진다.', '나무 뒤에서 무언가가 이쪽을 엿본다.'] },
    { id: 'skeleton', name: '해골 묘지', mon: '해골 전사', hp: 280, atk: 50, exp: 32, rec: 14, ml: 24, step: 0.3, bossHp: 8.0, bossAtk: 2.3,
      sky: ['#1a1a24', '#2c2c3c'], dust: '#8b8fa8',
      amb: ['안개가 비석 사이로 낮게 깔려 있다.', '삐걱, 어디선가 뼈 부딪히는 소리가 난다.', '차가운 바람이 목덜미를 훑는다.', '썩은 흙냄새가 코를 찌른다.'] },
    { id: 'lava', name: '용암 동굴', mon: '용암 거인', hp: 900, atk: 135, exp: 115, rec: 28, ml: 40, step: 0.24, bossHp: 7.5, bossAtk: 2.3,
      sky: ['#2a1410', '#4a2214'], dust: '#e0793c',
      amb: ['뜨거운 열기에 숨이 막힌다.', '바닥 틈에서 붉은 불꽃이 튄다.', '멀리서 암석이 쿵 하고 무너진다.', '용암이 느리게 끓어오르며 터진다.'] },
  ];
  const UPG = [
    { id: 'hp', name: '체력', per: 0.1 },
    { id: 'atk', name: '공격', per: 0.1 },
    { id: 'def', name: '방어', per: 0.1 },
    { id: 'exp', name: '경험치', per: 0.1 },
  ];
  // bonus: 영구 보너스(곱해지는 비율). 업적은 일부러 쓸데없는 것 위주
  const ACH = [
    { id: 'slime100', name: '슬라임 100마리 사냥', desc: '슬라임 누적 100마리', bonus: { atk: 0.01 }, test: s => s.kills.slime >= 100 },
    { id: 'slime1000', name: '슬라임 1000마리 사냥', desc: '슬라임 누적 1000마리', bonus: { atk: 0.01 }, test: s => s.kills.slime >= 1000 },
    { id: 'slime10000', name: '슬라임 10000마리 사냥', desc: '슬라임을 이렇게까지', bonus: { atk: 0.02 }, test: s => s.kills.slime >= 10000 },
    { id: 'raredeath', name: '변이 슬라임 같은 거한테 죽음', desc: '변이 몬스터에게 죽기', bonus: { hp: 0.01 }, test: s => s.deathsBy.rare >= 1 },
    { id: 'rarekill', name: '말도 안 돼', desc: '변이 몬스터를 쓰러뜨리기', bonus: { atk: 0.03 }, test: s => s.flags.rarekill },
    { id: 'firstdeath', name: '첫 죽음', desc: '처음으로 죽기', bonus: { hp: 0.01 }, test: s => s.deaths >= 1 },
    { id: 'slimedeath', name: '슬라임한테 죽음', desc: '슬라임 평원에서 죽기', bonus: { def: 0.01 }, test: s => s.deathsBy.slime >= 1 },
    { id: 'lv1death', name: '시작하자마자 사망', desc: '레벨 1인 채로 죽기', bonus: { exp: 0.01 }, test: s => s.flags.lv1death },
    { id: 'tap50', name: '사냥터 연타', desc: '같은 사냥터를 50번 연속으로 들어갔다 나오기', bonus: { hp: 0.01 }, test: s => s.flags.tap50 },
    { id: 'idle5', name: '멍때리기', desc: '5분 동안 아무것도 안 누르기', bonus: { exp: 0.01 }, test: s => s.flags.idle5 },
    { id: 'peek10', name: '자기 자랑', desc: '업적 화면을 10번 열어 보기', bonus: { exp: 0.01 }, test: s => s.flags.peek10 },
    { id: 'treasure', name: '슬라임 평원 보물사냥꾼', desc: '슬라임 평원에서 에픽 장비 얻기(미친 운)', bonus: { atk: 0.03 }, test: s => s.flags.treasure },
    { id: 'samename', name: '이름을 바꿔도 소용없다', desc: '죽은 캐릭터와 똑같은 이름으로 다시 시작하기', bonus: { hp: 0.01 }, test: s => s.flags.samename },
    { id: 'slimename', name: '슬라임이라 불린 용사', desc: '이름에 슬라임을 넣기', bonus: { def: 0.01 }, test: s => s.flags.slimename },
    { id: 'noname', name: '무명', desc: '이름을 짓지 않고 시작하기', bonus: { exp: 0.01 }, test: s => s.flags.noname },
    { id: 'dragon', name: '용의 피', desc: '용인족의 몸으로 눈을 뜨기(랜덤으로만 나옴)', bonus: { exp: 0.02 }, test: s => s.flags.dragon },
    { id: 'grave10', name: '묘지가 북적인다', desc: '묘비 10개 쌓기', bonus: { hp: 0.02 }, test: s => s.graves.length >= 10 },
    { id: 'rebirth5', name: '죽음 5회', desc: '다섯 번 죽어 보기', bonus: { hp: 0.02 }, test: s => s.deaths >= 5 },
  ];
  // 탐험: 사냥터마다 처치할 때마다 탐험도(=지형 이해도)가 오르고, 정해진 곳에서 명소를 발견(체력 회복·경험치·장비·영혼 조각). 이해도가 높을수록 우리가 기습하기 쉽고 기습당하기 어렵다. 주인은 탐험과 상관없이 어디서든 가끔 나타난다
  const BOSSES = { slime: '슬라임 대장', goblin: '고블린 족장', skeleton: '묘지기 기사', lava: '용암 군주' };
  GROUNDS.forEach(g => { g.boss = BOSSES[g.id]; });
  // 이야기: 땅과 땅 사이 고갯길은 안개에 잠겨 있고, 길을 밝히는 등불은 각 땅의 주인이 쥐고 있다. 주인을 쓰러뜨려 꺼진 등불에 잿불을 옮겨야 안개가 걷힌다
  const LORE = {
    slime: '고블린 숲으로 넘어가는 고갯길은 짙은 안개에 잠겨 있다. 길을 밝히던 등불은 슬라임 대장이 통째로 삼켜 버렸다고 한다.',
    goblin: '묘지로 이어지는 오솔길의 등불은 고블린 족장이 약탈해 제 움막에 걸어 두었다.',
    skeleton: '용암 동굴 입구를 밝히던 등불은 묘지기 기사가 지키는 무덤 속에 함께 묻혔다.',
    lava: '모든 등불이 처음 불씨를 얻은 곳. 그 불씨를 용암 군주가 깔고 앉아 있다.',
  };
  // 주인 전용 장비: 칸·이름·속성이 정해져 있고 최소 레어. 주인을 잡으면 반드시 하나 떨어진다
  const BOSS_GEAR = {
    slime: { slot: 'hands', name: '점액 먹은 장갑', fx: 'poison', minGrade: 2 },
    goblin: { slot: 'weapon', name: '족장의 약탈 단검', fx: 'vamp', minGrade: 2 },
    skeleton: { slot: 'body', name: '묘지기의 가시 흉갑', fx: 'thorns', minGrade: 2 },
    lava: { slot: 'weapon', name: '군주의 용암 대검', fx: 'fire', minGrade: 2 },
  };
  const SPOTS = {
    slime: [
      { at: 12, n: '풀숲 냇가', eff: 'heal', t: '풀숲 사이에서 맑은 냇가를 찾았다. 잠깐 쉬며 갈증을 풀고 나니 힘이 돌아온다.' },
      { at: 30, n: '쓰러진 이정표', eff: 'exp', t: '낡은 이정표 아래 누군가의 여행 일지가 묻혀 있었다. 읽다 보니 요령이 늘었다.' },
      { at: 50, n: '버려진 야영지', eff: 'item', t: '꺼진 모닥불 옆에 짐 꾸러미가 남아 있다.' },
      { at: 75, n: '속 빈 고목', eff: 'soul', t: '고목 속에서 희미한 빛이 새어 나온다. 영혼이 조금 더 단단해진 느낌이다.' },
    ],
    goblin: [
      { at: 12, n: '낙엽에 덮인 샘', eff: 'heal', t: '낙엽을 걷어 내자 차가운 샘이 드러났다. 한 모금에 숨이 트인다.' },
      { at: 30, n: '고블린이 숨긴 보따리', eff: 'item', t: '나무뿌리 밑에 훔친 물건이 한가득 묻혀 있다.' },
      { at: 50, n: '나무 위 오두막', eff: 'exp', t: '오두막 벽에 사냥 자국이 빼곡하다. 놈들의 버릇을 읽었다.' },
      { at: 75, n: '늙은 주술사의 제단', eff: 'soul', t: '제단 위 뼈 조각이 희미하게 떨린다. 영혼이 공명한다.' },
    ],
    skeleton: [
      { at: 12, n: '이끼 낀 비석', eff: 'exp', t: '비석에 새겨진 전투 기록을 읽었다. 낡은 검술의 요령이 눈에 들어온다.' },
      { at: 30, n: '무너진 납골당', eff: 'item', t: '무너진 돌 틈에서 묵은 부장품이 나왔다.' },
      { at: 50, n: '빛바랜 성소', eff: 'heal', t: '성소의 희미한 온기가 몸을 감싼다. 상처가 가라앉는다.' },
      { at: 75, n: '봉인된 석관', eff: 'soul', t: '석관 틈에서 차가운 숨이 새어 나온다. 영혼이 조금 더 단단해진다.' },
    ],
    lava: [
      { at: 12, n: '식어 버린 용암 웅덩이', eff: 'heal', t: '굳은 용암 곁의 서늘한 바위에 기대어 숨을 돌렸다.' },
      { at: 30, n: '반짝이는 광맥', eff: 'item', t: '벽 속에서 광맥이 번쩍인다. 쓸 만한 장비가 박혀 있다.' },
      { at: 50, n: '불타는 제단', eff: 'exp', t: '제단의 불꽃이 낯선 가르침을 속삭인다.' },
      { at: 75, n: '불씨의 심장', eff: 'soul', t: '바닥 깊은 곳에서 심장 같은 불씨가 뛴다. 영혼이 달아오른다.' },
    ],
  };
  GROUNDS.forEach(g => {
    ACH.push({ id: 'boss_' + g.id, name: g.boss + ' 처치', desc: g.name + '의 주인을 쓰러뜨리기', bonus: { atk: 0.02 }, test: s => (s.cleared || {})[g.id] >= 1 });
    if (g.id !== 'slime') {
      ACH.push({ id: 'kill100_' + g.id, name: g.mon + ' 100마리 사냥', desc: g.mon + ' 누적 100마리', bonus: { atk: 0.01 }, test: s => s.kills[g.id] >= 100 });
      ACH.push({ id: 'kill1000_' + g.id, name: g.mon + ' 1000마리 사냥', desc: g.mon + ' 누적 1000마리', bonus: { atk: 0.02 }, test: s => s.kills[g.id] >= 1000 });
      ACH.push({ id: 'death_' + g.id, name: g.name + '에서 죽음', desc: g.name + '에서 죽기', bonus: { def: 0.01 }, test: s => (s.deathsBy[g.id] || 0) >= 1 });
    }
    ACH.push({ id: 'map_' + g.id, name: g.name + ' 구석구석', desc: g.name + '의 명소를 모두 발견하기', bonus: { hp: 0.02 }, test: s => SPOTS[g.id].every(p => (s.found || {})[g.id + ':' + p.n]) });
  });

  [10, 25, 50].forEach(n => ACH.push({ id: 'lv' + n, name: '레벨 ' + n + ' 달성', desc: '한 몸으로 레벨 ' + n + '까지 오르기', bonus: { hp: 0.01 }, test: s => s.L >= n }));
  ACH.push({ id: 'allspots', name: '지도 완성', desc: '모든 사냥터의 명소를 발견하기', bonus: { exp: 0.03 }, test: s => GROUNDS.every(g => SPOTS[g.id].every(p => (s.found || {})[g.id + ':' + p.n])) });
  ACH.push({ id: 'allbosses', name: '네 주인을 모두 쓰러뜨림', desc: '모든 사냥터의 주인을 쓰러뜨리기', bonus: { atk: 0.03 }, test: s => GROUNDS.every(g => (s.cleared || {})[g.id] >= 1) });
  ACH.push({ id: 'counter3', name: '칼날 위의 춤', desc: '받아치기를 3연속 성공하기', bonus: { atk: 0.02 }, test: s => s.flags.counter3 });
  ACH.push({ id: 'rune3', name: '불씨의 인도', desc: '한 몸에 잿불 각인 3개 조합하기', bonus: { exp: 0.02 }, test: s => (s.runes || []).length >= 3 });
  ACH.push({ id: 'enc5', name: '호기심이 화를 부른다', desc: '길 위의 돌발 조우를 5번 살펴보기', bonus: { hp: 0.02 }, test: s => (s.encDone || 0) >= 5 });
  ACH.push({ id: 'vampgear', name: '불길한 장비 맛', desc: '흡혈·번개·가시 속성이 붙은 장비 착용', bonus: { def: 0.02 }, test: s => s.flags.vampgear });
  ACH.push({ id: 'oath1', name: '욕심은 끝이 없다', desc: '사냥터 주인을 꺾고 피의 맹세로 강행 돌파', bonus: { atk: 0.02 }, test: s => s.flags.oath1 });
  ACH.push({ id: 'bellcut', name: '철저한 현실주의자', desc: '울리는 낡은 종의 줄을 끊어 팔아 치우기', bonus: { exp: 0.01 }, test: s => s.flags.bellcut });

  // ── 잿불 각인 12종 (한 생 최대 4개 조합 · 죽으면 리셋 · 과도한 인플레 차단) ──
  const MAX_RUNES = 4, RUNE_LVS = [4, 10, 18, 28];
  // v=일반 등급 기준 수치(desc의 {0}{1}{2}에 등급 배율을 곱해 들어간다), g=그 땅 주인이 주로 주는 각인
  const RUNES = {
    bloodlust:      { id: 'bloodlust',      ico: '🩸', name: '흡혈의 굶주림',  g: 'slime', v: [5], desc: '입힌 피해의 {0}% 체력 흡수' },
    ember_edge:     { id: 'ember_edge',     ico: '🔥', name: '꺼지지 않는 불씨', g: 'lava', v: [0.85], desc: '공격 3회마다 불씨 발화 폭발(×{0} 피해 · 싸움이 바뀌어도 유지)' },
    chain_spark:    { id: 'chain_spark',    ico: '⚡', name: '벼락의 낙인',    g: 'lava', v: [0.65], desc: '치명타 또는 3번째 공격마다 벼락 강타(×{0}) + 뒤쪽 무리 감전' },
    thorns:         { id: 'thorns',         ico: '🛑', name: '가시 돋친 갑옷', g: 'skeleton', v: [22, 3], desc: '피격·막기 시 공격력의 {0}% 반사 · 막기 성공 시 보호막 +{1}%' },
    heavy_coat:     { id: 'heavy_coat',     ico: '🛡', name: '무쇠 외투',      g: 'slime', v: [8], desc: '매 싸움 시작 시 최대 체력의 {0}% 보호막 생성' },
    counter_master: { id: 'counter_master', ico: '✨', name: '칼날의 감각',    g: 'skeleton', v: [4], desc: '받아치기 황금 구간 +{0}%p · 즉시 3연속 최고 보상' },
    ambush_twin:    { id: 'ambush_twin',    ico: '🗡', name: '메아리치는 검',  g: 'goblin', v: [65], desc: '매 싸움의 첫 번째 공격에 {0}% 위력의 추가 타격이 붙는다' },
    battle_frenzy:  { id: 'battle_frenzy',  ico: '💢', name: '광전사의 피',    g: 'lava', v: [0.65, 10], desc: '잃은 체력 1%당 공격 +{0}% · 체력 50% 미만이면 치명타 +{1}%p' },
    iron_will:      { id: 'iron_will',      ico: '🔥', name: '잿불의 심장',    g: 'skeleton', v: [15], desc: '치명상을 1회 막고 체력 {0}%로 버틴다 (모닥불에서 쉬면 재충전)' },
    toxic_spread:   { id: 'toxic_spread',   ico: '🧪', name: '맹독의 송곳니',  g: 'slime', v: [10, 5, 28], desc: '공격마다 독 피해(공격력의 {0}%) + 적 공격 {1}% 약화 · 처치 시 무리 전체 중독({2}%)' },
    greed_eye:      { id: 'greed_eye',      ico: '💰', name: '도굴꾼의 눈',    g: 'goblin', v: [50, 45, 100], desc: '전리품 골드 +{0}% · 장비 드롭 +{1}% · 레어 이상 확률 +{2}%' },
    scout_step:     { id: 'scout_step',     ico: '🧭', name: '길잡이의 발걸음', g: 'goblin', v: [35, 15, 4], desc: '탐험 속도 +{0}% · 기습 확률 +{1}%p · 길목 조우 더 자주 발견' },
  };
  // 각인 등급: 이름·색은 장비 등급과 같고, 배율만 각인용. 확률은 땅(사냥터 순번)마다 — 뒤 땅일수록 좋은 등급이 잘 나온다
  const RUNE_M = [1, 1.15, 1.3, 1.5], RUNE_W = [[80, 18, 2, 0], [55, 35, 9, 1], [35, 40, 21, 4], [25, 40, 27, 8]];
  const runeGrade = (s, id) => (s.runeG || {})[id] || 0;
  const clearedN = s => GROUNDS.filter(x => (s.cleared || {})[x.id]).length; // 영구로 깬 사냥터 수
  const runeAt = id => GROUNDS.findIndex(x => x.id === RUNES[id].g);
  const runeOpen = (s, id) => runeAt(id) <= clearedN(s); // 첫 땅 각인은 처음부터, 그다음 땅 각인은 앞 주인을 잡은 뒤부터
  const ENC_OPEN = { bell: 1, armory: 1, merchant: 2, blood_altar: 2 }; // 나머지 조우는 처음부터
  const hasRune = (s, id) => !!(s.runes && s.runes.includes(id));
  const rv = (s, id, i) => hasRune(s, id) ? RUNES[id].v[i || 0] * RUNE_M[runeGrade(s, id)] : 0; // 가진 각인의 등급 반영 수치(없으면 0)
  const runeDesc = (id, gi) => RUNES[id].desc.replace(/\{(\d)\}/g, (_, i) => +(RUNES[id].v[i] * RUNE_M[gi || 0]).toFixed(2));
  function rollRuneGrade(gi) { const w = RUNE_W[Math.max(0, Math.min(3, gi))]; let r = Math.random() * 100; for (let i = 0; i < 4; i++) if ((r -= w[i]) < 0) return i; return 0; }
  function grantRuneDraft(s, reason, gid) {
    if (gid) s.runeHint = gid; // 주인 격파: 다음 각인 고르기에 그 땅 각인이 2개 섞인다
    if ((s.runes || []).length + (s.runeQueue || 0) >= MAX_RUNES) {
      s.rp = (s.rp || 0) + 1; s.bless = (s.bless || 0) + 6;
      say(s, '🔥 각인 4칸이 가득 차 불씨가 응축됐다' + (reason ? ' (' + reason + ')' : '') + ' — 영혼 조각 +1 · 불씨 축복 +6회!');
      return false;
    }
    s.runeQueue = (s.runeQueue || 0) + 1;
    say(s, '🔥 잿불 각인이 깨어났다' + (reason ? ' (' + reason + ')' : '') + '! (' + ((s.runes || []).length + s.runeQueue) + '/' + MAX_RUNES + ')');
    return true;
  }
  function openRuneDraft(s) {
    if (!(s.runeQueue > 0)) return [];
    if ((s.runes || []).length >= MAX_RUNES) { s.runeQueue = 0; s.runePicks = []; return []; }
    const draft = () => s.runePicks.map(id => Object.assign({}, RUNES[id], { grade: (s.runePickG || {})[id] || 0, desc: runeDesc(id, (s.runePickG || {})[id]) }));
    if (s.runePicks && s.runePicks.length) return draft();
    const left = Object.keys(RUNES).filter(id => !(s.runes || []).includes(id)), open = left.filter(id => runeOpen(s, id)), free = (open.length ? open : left).sort(() => Math.random() - 0.5), hint = s.runeHint; // 열린 게 하나도 없을 때만 잠긴 것으로 채운다(고를 게 비는 일 방지)
    const theme = hint ? free.filter(id => RUNES[id].g === hint).slice(0, 2) : [];
    s.runePicks = theme.concat(free.filter(id => !theme.includes(id))).slice(0, 3).sort(() => Math.random() - 0.5);
    const gi = GROUNDS.findIndex(g => g.id === (hint || s.ground)); s.runeHint = null;
    s.runePickG = Object.fromEntries(s.runePicks.map(id => [id, rollRuneGrade(gi)]));
    return draft();
  }
  function skipRune(s) { // 받지 않기: 고수용(나중 각인을 위해 칸을 비워 둔다). 보상 없음
    if (!(s.runePicks || []).length) return false;
    s.runePicks = []; s.runePickG = {}; s.runeQueue = Math.max(0, (s.runeQueue || 1) - 1);
    say(s, '🔥 각인을 받지 않고 불씨를 흘려보냈다. 칸은 비워 둔다.'); return true;
  }
  function pickRune(s, id) {
    if (!RUNES[id] || !(s.runePicks || []).includes(id)) return false;
    s.runes = s.runes || [];
    if (s.runes.length >= MAX_RUNES) { s.runePicks = []; s.runeQueue = 0; return false; }
    const gr = (s.runePickG || {})[id] || 0;
    if (!s.runes.includes(id)) { s.runes.push(id); s.runeG = s.runeG || {}; s.runeG[id] = gr; }
    s.runePicks = []; s.runePickG = {};
    s.runeQueue = Math.max(0, (s.runeQueue || 1) - 1);
    say(s, '🔥 각인 획득 (' + s.runes.length + '/' + MAX_RUNES + '): ' + RUNES[id].ico + ' [' + GRADES[gr].n + '] ' + RUNES[id].name + ' — ' + runeDesc(id, gr));
    if (id === 'heavy_coat') addShield(s, 0.08);
    checkAch(s);
    return true;
  }

  // ── 길 위의 돌발 조우 8종 (자동 사냥을 멈추지 않고 쌓이는 기묘한 다크 선택지) ──
  const ENCOUNTERS = {
    blood_altar: { id: 'blood_altar', ico: '🩸', title: '피의 제단', body: '검붉은 돌 제단 위에 낡은 단검이 놓여 있다. 피를 바치면 힘을, 부수면 영혼의 파편을 얻을 수 있을 것 같다.' },
    bell:        { id: 'bell',        ico: '🕯', title: '울리는 낡은 종', body: '안개 속 빈 길목에서 아무도 치지 않은 쇠종이 저절로 울린다. 종소리가 당신의 이름을 부르는 것 같다.' },
    armory:      { id: 'armory',      ico: '⚔', title: '버려진 무기고', body: '녹슨 자물쇠가 걸린 무기고 상자다. 억지로 열면 함정이 터질 수도 있지만, 안쪽에서 희귀한 광채가 새어 나온다.' },
    merchant:    { id: 'merchant',    ico: '🏪', title: '떠돌이 행상인', body: '후드를 깊이 눌러쓴 행상인이 어둠 속에서 속삭인다. "목숨값에 비하면 싼 물건뿐이오."' },
    whetstone:   { id: 'whetstone',   ico: '⚔', title: '버려진 숫돌', body: '이끼 낀 바위 옆에 묵은 숫돌과 깨진 검 자루가 놓여 있다. 칼날을 갈거나 돌 틈을 뒤져 볼 수 있다.' },
    fallen:      { id: 'fallen',      ico: '🪦', title: '선대 사냥꾼의 유해', body: '먼저 이곳을 지나간 누군가의 낡은 배낭이 벽에 기대어 있다. 쥐고 있던 무기가 아직 온기를 품고 있다.' },
    campfire:    { id: 'campfire',    ico: '🔥', title: '꺼져가는 모닥불', body: '아직 불씨가 남아 있는 낯선 야영지다. 숨을 고르거나, 마지막 불씨를 검에 옮겨 담을 수 있다.' },
    chest:       { id: 'chest',       ico: '🎁', title: '잠긴 철제 상자', body: '두꺼운 쇠띠가 감긴 상자다. 자물쇠 구멍에서 희미한 마력이 흘러나온다.' },
  };
  function encounterChoices(s, id) {
    const g = gOf(s.ground) || GROUNDS[0], gi = Math.max(0, GROUNDS.indexOf(g));
    const rc = 18 + s.L * 5, gc = 12 + s.L * 4;
    if (id === 'blood_altar') return [
      { k: 'offer', label: '피를 바친다 (체력 -25%)', sub: '상급 장비 확정 + 불씨 축복(공격 +25%, 10회)', risk: true },
      { k: 'smash', label: '제단을 부순다', sub: '영혼 조각 +1 · 안전' },
    ];
    if (id === 'bell') return [
      { k: 'ring', label: '종을 힘껏 울린다', sub: '60% 잿불 각인 +1 / 40% 충격파(체력 -20%) + 영혼 조각 +1', risk: true },
      { k: 'cut',  label: '종 줄을 끊어 챙긴다', sub: '확정 +' + (22 + gi * 16) + 'G · 숨은 업적?' },
      { k: 'pass', label: '못 들은 척 지나간다', sub: '체력 +18% 회복' },
    ];
    if (id === 'armory') return [
      { k: 'break', label: '자물쇠를 억지로 딴다', sub: '희귀 이상 장비 확정 (35% 함정 체력 -18%)', risk: true },
      { k: 'take',  label: '바닥에 떨어진 것만 챙긴다', sub: '안전하게 장비 1개 + 골드' },
    ];
    if (id === 'merchant') return [
      { k: 'rune', label: '잿불 각인 구입 (' + rc + 'G)', sub: '즉시 각인 3택 1 선택권 +1', dis: (s.gold || 0) < rc },
      { k: 'gear', label: '밀수 장비 상자 (' + gc + 'G)', sub: '희귀 이상 확률 6배 장비 1개', dis: (s.gold || 0) < gc },
      { k: 'skip', label: '그냥 지나친다', sub: '상인이 덤으로 체력 +15% 회복 약초를 던져 준다' },
    ];
    if (id === 'whetstone') return [
      { k: 'grind', label: '날을 정성껏 간다', sub: '불씨 축복 +12회(공격 +25%) · 다음 싸움 유리' },
      { k: 'dig',   label: '돌 틈의 묵은 주머니를 뒤진다', sub: '확정 +' + (16 + gi * 12) + 'G · 낮은 확률로 영혼 조각 +1' },
    ];
    if (id === 'fallen') return [
      { k: 'loot', label: '배낭을 뒤진다', sub: '상급 장비 1개 + 골드 (낮은 확률로 저주/피해)', risk: true },
      { k: 'pray', label: '묵념하고 돌을 쌓아 준다', sub: '영혼 조각 +1 · 체력 +25% 회복' },
    ];
    if (id === 'campfire') return [
      { k: 'rest',  label: '불 앞에서 쉰다', sub: '체력 +50% 회복 · 병 치료 · 보호막 +15%' },
      { k: 'ember', label: '마지막 불씨를 검에 담는다', sub: '불씨 축복 +12회(공격 +25%) · 경험치 보너스' },
    ];
    return [
      { k: 'force', label: '칼등으로 내리쳐 부순다', sub: '레어+ 확률 8배 장비 (30% 파편 피해 -15%)', risk: true },
      { k: 'care',  label: '조심스레 틈만 뒤진다', sub: '안전하게 골드 +' + (16 + gi * 14) + 'G · 체력 +15%' },
    ];
  }
  function resolveEncounter(s, choiceKey) {
    if (!s.encounters || !s.encounters.length) return null;
    const id = s.encounters.shift();
    const g = gOf(s.ground) || GROUNDS[0], gi = Math.max(0, GROUNDS.indexOf(g));
    const rc = 18 + s.L * 5, gc = 12 + s.L * 4;
    s.encDone = (s.encDone || 0) + 1;
    let msg = '';
    if (id === 'blood_altar') {
      if (choiceKey === 'offer') {
        s.hp = Math.max(1, Math.round(s.hp - maxHp(s) * 0.25));
        s.bless = (s.bless || 0) + 10;
        dropGear(s, gi, { force: true, boost: 6 });
        msg = '제단에 피를 떨어뜨렸다(체력 -25%). 검에 붉은 불씨가 감돌고(공격 +25%, 10회) 상급 장비가 떠올랐다!';
      } else {
        s.rp += 1; msg = '제단을 내려쳐 깨뜨렸다. 틈새에서 영혼 조각 +1을 주웠다.';
      }
    } else if (id === 'bell') {
      if (choiceKey === 'ring') {
        if (Math.random() < 0.6) { grantRuneDraft(s, '낡은 종'); msg = '묵직한 종소리가 영혼을 흔든다 — 잿불 각인 선택권 +1!'; }
        else { s.hp = Math.max(1, Math.round(s.hp - maxHp(s) * 0.2)); s.rp += 1; msg = '귀를 찢는 충격파에 휘청였다(체력 -20%). 대신 영혼 조각 +1을 얻었다.'; }
      } else if (choiceKey === 'cut') {
        const gain = 22 + gi * 16; s.gold = (s.gold || 0) + gain; s.flags.bellcut = true;
        msg = '귀신이고 뭐고 황동 줄이 돈이다. 줄을 끊어 +' + gain + 'G를 챙겼다.';
      } else {
        const h = Math.round(maxHp(s) * 0.18); s.hp = Math.min(maxHp(s), s.hp + h);
        msg = '뒤도 돌아보지 않고 지나갔다. 숨을 고르며 체력 +' + h + ' 회복.';
      }
    } else if (id === 'armory') {
      if (choiceKey === 'break') {
        const hit = Math.random() < 0.35;
        if (hit) s.hp = Math.max(1, Math.round(s.hp - maxHp(s) * 0.18));
        dropGear(s, gi, { force: true, boost: 7 });
        msg = (hit ? '함정 화살에 스쳤다(체력 -18%)! 그래도 ' : '깔끔하게 자물쇠를 땄다! ') + '상자 안에서 상급 장비를 건졌다.';
      } else {
        const gain = 10 + gi * 10; s.gold = (s.gold || 0) + gain; dropGear(s, gi, { force: true });
        msg = '바닥의 장비 1개와 +' + gain + 'G를 안전하게 챙겼다.';
      }
    } else if (id === 'merchant') {
      if (choiceKey === 'rune' && (s.gold || 0) >= rc) {
        s.gold -= rc; grantRuneDraft(s, '암상인'); msg = '암상인에게 잿불 각인을 샀다(-' + rc + 'G). 위 알림에서 고르자!';
      } else if (choiceKey === 'gear' && (s.gold || 0) >= gc) {
        s.gold -= gc; dropGear(s, gi, { force: true, boost: 6 }); msg = '밀수 상자를 열었다(-' + gc + 'G). 쓸 만한 장비가 들어 있다!';
      } else {
        const h = Math.round(maxHp(s) * 0.15); s.hp = Math.min(maxHp(s), s.hp + h);
        msg = '상인이 덤으로 약초를 던져 주었다. 체력 +' + h + ' 회복.';
      }
    } else if (id === 'whetstone') {
      if (choiceKey === 'grind') {
        s.bless = (s.bless || 0) + 12;
        msg = '서걱서걱 날을 갈았다. 무기가 매섭게 선다(불씨 축복 +12회, 공격 +25%).';
      } else {
        const gain = 16 + gi * 12; s.gold = (s.gold || 0) + gain;
        if (Math.random() < 0.35) { s.rp += 1; msg = '돌 틈에서 +' + gain + 'G와 희미하게 빛나는 영혼 조각 +1을 주웠다!'; }
        else msg = '돌 틈에서 오래된 은화 +' + gain + 'G를 챙겼다.';
      }
    } else if (id === 'fallen') {
      if (choiceKey === 'loot') {
        const gain = 14 + gi * 12; s.gold = (s.gold || 0) + gain; dropGear(s, gi, { force: true, boost: 5 });
        if (Math.random() < 0.25) { s.hp = Math.max(1, Math.round(s.hp - maxHp(s) * 0.12)); msg = '유품(장비 + ' + gain + 'G)을 챙겼지만 한기가 스며들었다(체력 -12%).'; }
        else msg = '선대의 배낭에서 상급 장비와 +' + gain + 'G를 챙겼다.';
      } else {
        s.rp += 1; const h = Math.round(maxHp(s) * 0.25); s.hp = Math.min(maxHp(s), s.hp + h);
        msg = '조용히 돌을 쌓아 추모했다. 영혼 조각 +1 · 체력 +' + h + ' 회복.';
      }
    } else if (id === 'campfire') {
      if (choiceKey === 'rest') {
        const h = Math.round(maxHp(s) * 0.5); s.hp = Math.min(maxHp(s), s.hp + h); s.sick = null; addShield(s, 0.15);
        msg = '따뜻한 불 앞에서 몸을 녹였다. 체력 +' + h + ' · 상태이상 치유 · 보호막 +15%!';
      } else {
        s.bless = (s.bless || 0) + 12; s.exp += need(s) * 0.35; lvUp(s);
        msg = '마지막 불씨를 무기에 옮겨 담았다. 불씨 축복 +12회(공격 +25%) · 경험치 획득!';
      }
    } else {
      if (choiceKey === 'force') {
        const hit = Math.random() < 0.3;
        if (hit) s.hp = Math.max(1, Math.round(s.hp - maxHp(s) * 0.15));
        dropGear(s, gi, { force: true, boost: 8 });
        msg = (hit ? '파편이 튀어 베였다(체력 -15%). 그래도 ' : '한 번에 자물쇠가 부서졌다! ') + '귀한 장비를 손에 넣었다!';
      } else {
        const gain = 16 + gi * 14, h = Math.round(maxHp(s) * 0.15); s.gold = (s.gold || 0) + gain; s.hp = Math.min(maxHp(s), s.hp + h);
        msg = '조심스레 틈새에서 +' + gain + 'G를 꺼내고 체력 +' + h + ' 회복했다.';
      }
    }
    say(s, '🕯 ' + ENCOUNTERS[id].title + ': ' + msg);
    checkAch(s);
    return { title: ENCOUNTERS[id].title, msg };
  }
  function skipEncounter(s) {
    if (!s.encounters || !s.encounters.length) return false;
    const id = s.encounters.shift(), ev = ENCOUNTERS[id];
    if (ev) say(s, '🕯 ' + ev.title + ' — 발길을 멈추지 않고 그대로 지나쳤다.');
    return true;
  }

  // ── 주인 격파 후 욕심내기: 피의 맹세(강행 돌파) ──
  function acceptOath(s) {
    const of = s.oathOffer;
    if (!of || !of.nextId) return false;
    s.oathOffer = null;
    s.oath = (s.oath || 0) + 1;
    s.flags.oath1 = true;
    const heal = Math.round(maxHp(s) * 0.3);
    s.hp = Math.min(maxHp(s), Math.round(s.hp + heal));
    say(s, '🔥 피의 맹세 ×' + s.oath + '! 보상 +' + (s.oath * 35) + '% · 적 공격 +' + (s.oath * 15) + '% — ' + ro(gOf(of.nextId).name) + ' 강행 돌파!');
    checkAch(s);
    if (s.ground) moveNow(s, of.nextId);
    else pickGround(s, of.nextId);
    return true;
  }
  function declineOath(s) {
    s.oathOffer = null;
    return true;
  }

  // 장비: 강화 없음. 등급+랜덤 옵션 수치만. 몬스터가 떨어뜨리고, 더 좋으면 자동으로 바꿔 낀다. 죽으면 몸과 함께 사라짐(영혼엔 안 따라옴)
  // 등급 일반<희귀<레어<에픽<전설. m=기본 능력치 배율, opt=추가 옵션 개수(일반 0 · 희귀 1 · 레어 2 · 에픽 2~3 · 전설 3)
  const GRADES = [{ n: '일반', m: 1, opt: [0, 0], c: '#c8c0b4' }, { n: '희귀', m: 1.1, opt: [1, 1], c: '#5fb86a' }, { n: '레어', m: 1.2, opt: [2, 2], c: '#5b9bd5' }, { n: '에픽', m: 1.4, opt: [2, 3], c: '#b070e0' }, { n: '전설', m: 2, opt: [3, 3], c: '#e0a030' }];
  const OPT_M = 0.5; // 추가 옵션 하나는 기본 능력치의 절반 크기
  // 칸 5개: 무기·머리·몸통·손·발. k=기본 능력치 배율(칸이 많으니 무기·몸통이 크고 나머지는 작게). 무기는 화염·독 속성이 붙을 수 있음
  const SLOTS = {
    weapon: { label: '무기', name: ['낡은 검', '철검', '장검', '명검'], main: 'atk', k: 1 },
    head: { label: '머리', name: ['천 모자', '가죽 모자', '철 투구', '강철 투구'], main: 'def', k: 0.6 },
    body: { label: '몸통', name: ['누더기 옷', '가죽 갑옷', '사슬 갑옷', '판금 갑옷'], main: 'hp', k: 1 },
    hands: { label: '손', name: ['헝겊 장갑', '가죽 장갑', '철 건틀릿', '강철 건틀릿'], main: 'atk', k: 0.6 },
    feet: { label: '발', name: ['짚신', '가죽 장화', '철 장화', '강철 장화'], main: 'def', k: 0.6 },
  };
  const emptySlots = () => Object.fromEntries(Object.keys(SLOTS).map(k => [k, null]));
  const FX = {
    fire:   { label: '🔥 화염', desc: '공격할 때마다 추가 화염 피해' },
    poison: { label: '🧪 독',   desc: '행동할 때마다 몬스터가 중독 피해' },
    vamp:   { label: '🩸 흡혈', desc: '공격 시 체력 흡수' },
    spark:  { label: '⚡ 번개', desc: '공격 시 추가 번개 · 무리 전체 감전' },
    thorns: { label: '🛑 가시', desc: '맞거나 막을 때 적에게 반사 피해' },
  };
  // 컨셉: 직업 제한은 없고 아무나 낄 수 있다. 컨셉이 추가 옵션 쪽으로 쏠리게 하고, 무기 속성도 정한다(전사=화염, 도적=독)
  const STYLES = [{ n: '전사', pref: ['hp', 'def', 'dodge'], fx: 'fire' }, { n: '도적', pref: ['atk', 'crit', 'exp'], fx: 'poison', weapon: ['낡은 단검', '날 선 단검', '쌍날 단검', '명품 단검'] }, { n: '궁수', pref: ['crit', 'dodge', 'atk'], fx: 'poison', weapon: ['낡은 활', '사냥꾼의 활', '장궁', '명궁'] }];
  // 종족(몸): 첫 몸만 PICK 중에서 고르고, 죽은 뒤엔 가중치대로 랜덤. 용인족은 랜덤으로만 나옴. fav=그 컨셉 장비 효과 +20%. 숫자는 임시
  const RACES = {
    human: { n: '인간', desc: '평범한 몸', w: 38 },
    elf: { n: '엘프', desc: '날쌔고 예민하다', crit: 0.08, dodge: 0.05, hp: -0.1, fav: '궁수', w: 29 },
    beast: { n: '수인', desc: '튼튼하고 거칠다', hp: 0.15, atk: 0.05, def: -0.1, fav: '전사', w: 29 },
    dragon: { n: '용인족', desc: '용의 피를 이었다', atk: 0.15, def: 0.15, hp: 0.1, exp: -0.2, w: 4, rare: true },
  };
  const PICK = ['human', 'elf', 'beast'];
  const rb = (s, k) => (RACES[s.race] || {})[k] || 0;
  // 특성: 다음 몸을 고를 때 종족과 함께 붙는다(첫 몸은 없음). 값은 임시. desc는 화면 카드에 그대로 나간다
  const TRAITS = {
    sturdy: { n: '튼튼함', desc: '체력 +15%', hp: 0.15 },
    strong: { n: '힘셈', desc: '공격 +12%', atk: 0.12 },
    callus: { n: '굳은살', desc: '방어 +20%', def: 0.2 },
    nimble: { n: '재빠름', desc: '회피 +5%p', dodge: 0.05 },
    keen: { n: '눈썰미', desc: '치명타 +5%p', crit: 0.05 },
    learner: { n: '배움이 빠름', desc: '경험치 +15%', exp: 0.15 },
    pathfinder: { n: '길눈이 밝음', desc: '탐험 속도 ×1.5', explore: 0.5 },
    thrifty: { n: '알뜰함', desc: '전리품 값 +30%', gold: 0.3 },
    reckless: { n: '무모함', desc: '공격 +25% / 방어 -15%', atk: 0.25, def: -0.15 },
    coward: { n: '겁쟁이', desc: '도망 성공 +20%p / 공격 -5%', flee: 0.2, atk: -0.05 },
  };
  const tb = (s, k) => (TRAITS[s.trait] || {})[k] || 0;
  function rollRace() {
    const ks = Object.keys(RACES); let r = Math.random() * ks.reduce((a, k) => a + RACES[k].w, 0);
    for (const k of ks) if ((r -= RACES[k].w) < 0) return k;
    return 'human';
  }
  function chooseRace(s, id) { if (!s.race && PICK.includes(id)) { s.race = id; if (!s.acts) s.hp = maxHp(s); } return s.race; }
  // 다음 몸 고르기(은퇴·죽음 뒤): 후보 셋 중 하나. 용인족이면 첫 몸 규칙과 같이 dragon 플래그
  function chooseBody(s, i) {
    const b = (s.bodyPicks || [])[i]; if (!b) return false;
    s.race = b.race; s.trait = b.trait; s.bodyPicks = []; if (s.race === 'dragon') s.flags.dragon = true;
    s.hp = maxHp(s); say(s, '다음 몸을 골랐다: ' + RACES[s.race].n + ' · ' + TRAITS[s.trait].n + '.'); return true;
  }
  const FX_CHANCE = [0, 0.14, 0.38, 0.72, 1]; // 등급별 속성이 붙을 확률(무기 + 레어 이상 몸통/손)
  const BASE = { atk: [2, 6, 16, 40], def: [1, 3, 8, 20], hp: [10, 30, 80, 200], exp: [0.02, 0.03, 0.05, 0.08], crit: [0.12, 0.14, 0.16, 0.20], dodge: [0.10, 0.12, 0.14, 0.18] }; // exp·crit·dodge는 비율(%) // 사냥터 순번별 기준값
  const STAT_NAME = { atk: '공격', def: '방어', hp: '체력', exp: '경험치', crit: '치명타', dodge: '회피' };
  const PCT = { exp: 1, crit: 1, dodge: 1 };
  const CRIT_BASE = 0.05, CRIT_MULT = 1.6, CAP = { crit: 0.6, dodge: 0.5 }; // 치명타는 기본 5%, 피해 1.6배
  const DROP_RATE = 0.1;
  // 사냥터별 등급 가중치(일반·희귀·레어·에픽·전설). 낮은 사냥터는 거의 일반, 영웅은 '미친 운'
  const GRADE_W = [[90, 9, 0.9, 0.1, 0], [70, 22, 6.5, 1.4, 0.1], [50, 28, 16, 5.5, 0.5], [34, 28, 24, 12, 2]];
  // gi=장비 단계(능력치·착용 레벨), wi=등급 가중치를 가져올 사냥터, boost=희귀 이상 가중치 배율(변이·보스)
  function rollItem(gi, wi, boost, fix) { // fix: 주인 전용 장비(칸·이름·속성·최소 등급 고정)
    const slot = fix ? fix.slot : Object.keys(SLOTS)[Math.floor(Math.random() * 5)], sk = SLOTS[slot].k;
    const w = GRADE_W[wi].map((x, i) => i >= 2 ? x * (boost || 1) : x);
    let r = Math.random() * w.reduce((a, b) => a + b, 0), gr = 0; for (let i = 0; i < w.length; i++) { gr = i; if ((r -= w[i]) < 0) break; }
    if (fix) gr = Math.max(gr, fix.minGrade);
    const main = SLOTS[slot].main, [lo, hi] = GRADES[gr].opt, n = lo + Math.floor(Math.random() * (hi - lo + 1)), stats = {};
    const put = (k, m) => { const v = BASE[k][gi] * m * (0.8 + Math.random() * 0.4); stats[k] = PCT[k] ? Math.round(v * 100) / 100 : Math.max(1, Math.round(v)); };
    put(main, GRADES[gr].m * sk);
    const st = STYLES[Math.floor(Math.random() * STYLES.length)];
    for (const k of Object.keys(BASE).filter(k => k !== main).sort(() => Math.random() - 0.5).sort((a, b) => st.pref.includes(b) - st.pref.includes(a)).slice(0, n)) put(k, OPT_M * sk);
    const it = { slot, grade: gr, name: st.n + '의 ' + (slot === 'weapon' && st.weapon ? st.weapon : SLOTS[slot].name)[gi], style: st.n, lv: GROUNDS[gi].rec, stats };
    if (fix) { it.name = fix.name; it.boss = true; it.fx = { [fix.fx]: Math.max(1, Math.round(BASE.atk[gi] * 0.4 * (0.8 + Math.random() * 0.4))) }; }
    else if (slot === 'weapon' && Math.random() < FX_CHANCE[gr]) {
      const fk = Math.random() < 0.55 ? st.fx : ['vamp', 'spark', 'fire', 'poison'][Math.floor(Math.random() * 4)];
      it.fx = { [fk]: Math.max(1, Math.round(BASE.atk[gi] * 0.4 * (0.8 + Math.random() * 0.4))) };
    } else if ((slot === 'body' || slot === 'hands') && gr >= 2 && Math.random() < FX_CHANCE[gr] * 0.75) {
      const fk = slot === 'body' ? (Math.random() < 0.6 ? 'thorns' : 'vamp') : (Math.random() < 0.5 ? 'spark' : 'vamp');
      it.fx = { [fk]: Math.max(1, Math.round(BASE.atk[gi] * 0.32 * (0.8 + Math.random() * 0.4))) };
    }
    return it;
  }
  // 효과음 고르기용: 무기 종류(활·단검·검)와 몸통 방어구 재질
  const weaponKind = s => { const w = s.equip && s.equip.weapon; return !w ? 'sword' : /활|궁/.test(w.name) ? 'bow' : /단검/.test(w.name) ? 'dagger' : 'sword'; };
  const narrKind = s => (s.equip && s.equip.weapon ? weaponKind(s) : 'fist'); // 문장용: 무기를 안 꼈으면 맨주먹
  const armorKind = s => { const b = s.equip && s.equip.body, n = b ? b.name : ''; return /판금/.test(n) ? 'plate' : /사슬/.test(n) ? 'chain' : /가죽/.test(n) ? 'leather' : 'cloth'; };
  const fxOf = s => Object.values(s.equip).reduce((a, it) => { if (it && it.fx) for (const k in it.fx) a[k] = (a[k] || 0) + it.fx[k]; return a; }, {});
  const score = it => !it ? -1 : Object.values(it.fx || {}).reduce((a, b) => a + b, 0) * 1.5 + (it.stats.atk || 0) * 1 + (it.stats.def || 0) * 2 + (it.stats.hp || 0) * 0.25 + (it.stats.exp || 0) * 100 + (it.stats.crit || 0) * 100 + (it.stats.dodge || 0) * 150;
  const gear = (s, k) => { const fav = (RACES[s.race] || {}).fav; return Object.values(s.equip).reduce((a, it) => a + (it && it.stats[k] || 0) * (it && fav && it.style === fav ? 1.2 : 1), 0); };
  const critOf = s => Math.min(CAP.crit, CRIT_BASE + gear(s, 'crit') + rb(s, 'crit') + tb(s, 'crit') + (s.hp < maxHp(s) * 0.5 ? rv(s, 'battle_frenzy', 1) / 100 : 0) + (!s.manual && s.stance === 'atk' ? 0.08 : 0));
  const dodgeOf = s => Math.min(CAP.dodge, gear(s, 'dodge') + rb(s, 'dodge') + tb(s, 'dodge'));
  const itemText = it => '[' + GRADES[it.grade].n + '] ' + it.name + ' Lv.' + it.lv + ' (' + Object.entries(it.fx || {}).map(([k, v]) => FX[k].label + ' +' + v).concat(Object.entries(it.stats).map(([k, v]) => STAT_NAME[k] + ' +' + (PCT[k] ? Math.round(v * 100) + '%' : v))).join(', ') + ')';
  const itemName = it => '[' + GRADES[it.grade].n + '] ' + it.name + ' Lv.' + it.lv;
  const statList = it => Object.entries(it.fx || {}).map(([k, v]) => [FX[k].label, v]).concat(Object.entries(it.stats).map(([k, v]) => [STAT_NAME[k], PCT[k] ? Math.round(v * 100) : v, PCT[k] ? '%' : '']));
  const statLine = it => statList(it).map(([n, v, u]) => n + ' +' + v + (u || '')).join(', ');
  const fmtD = (v, u) => (v > 0 ? '+' : '') + v + (u || '');
  // 지금 끼고 있는 것과 비교: 항목별로 얼마나 늘고 주는지(같은 항목은 합쳐서)
  function diffText(it, old) {
    if (!old) return '이 칸은 비어 있다';
    const m = new Map(); statList(it).forEach(([n, v, u]) => m.set(n, { v, u })); statList(old).forEach(([n, v, u]) => { const e = m.get(n) || { v: 0, u }; m.set(n, { v: e.v - v, u: e.u || u }); }); // 새것 − 옛것
    const r = [...m].map(([n, e]) => [n, e.v, e.u]).filter(([, v]) => Math.abs(v) > 1e-9).map(([n, v, u]) => n + ' ' + fmtD(v, u));
    return r.length ? '지금 것보다 ' + r.join(', ') : '지금 것과 같다';
  }
  // 자동 모드에선 더 좋은 장비를 주우면 바로 착용한다. 직접 모드에선 전부 '새 장비' 목록(loot)에 쌓이고 사용자가 직접 고른다
  const LOOT_MAX = 10, canGear = s => !s.ground || !!s.after;
  const fxk = it => Object.keys((it && it.fx) || {}).sort().join();
  // 자동 모드라도 특수효과 종류가 바뀌거나(지금 것에 효과가 있을 때) 주인 장비면 사람에게 묻는다. 꺼 둔 동안·이미 거절한 것은 묻지 않음
  const askGear = (s, it) => !s.offline && !it.no && (!!it.boss || (fxk(s.equip[it.slot]) !== '' && fxk(it) !== fxk(s.equip[it.slot])));
  function consider(s, it) {
    s.loot = s.loot || [];
    if (s.offline && score(it) > (s.offBest[it.slot] = s.offBest[it.slot] || (s.equip[it.slot] ? score(s.equip[it.slot]) : 0))) { s.offGear++; s.offBest[it.slot] = score(it); } /* 자리 비움 카드엔 '지금까지 것보다 나은' 장비만 센다 */ s.loot.push(it); say(s, '🎁 장비를 주웠다' + (it.lv > s.L ? ' (Lv.' + it.lv + '부터 착용)' : '') + ': ' + itemName(it)); /* 능력치·비교는 로그에 안 쓴다(전리품 카드·새 장비 목록에 있다) */
    if (!s.manual && it.lv <= s.L && score(it) > score(s.equip[it.slot])) {
      if (askGear(s, it)) { say(s, '⚖ 특수효과가 다른 장비다. 바꿀지 고른다.'); return; }
      equipLoot(s, s.loot.length - 1, true);
      return;
    }
    if (s.loot.length > LOOT_MAX) { let w = 0; s.loot.forEach((x, i) => { if (score(x) < score(s.loot[w])) w = i; }); const d = s.loot.splice(w, 1)[0]; say(s, '새 장비가 가득 차 가장 못한 것을 버렸다: ' + d.name); }
  }
  function equipLoot(s, i, allowAuto) {
    const it = (s.loot || [])[i]; if (!it || it.lv > s.L || (!allowAuto && !canGear(s))) return false;
    const old = s.equip[it.slot]; if (allowAuto && !s.offline) s.lastSwap = { n: ((s.lastSwap && s.lastSwap.n) || 0) + 1, name: itemName(it), grade: it.grade, boss: !!it.boss, diff: diffText(it, old) }; // 화면이 잠깐 비교 카드를 띄운다
    s.equip[it.slot] = it; s.loot.splice(i, 1);
    if (s.hp > maxHp(s)) s.hp = maxHp(s);
    if (it.fx && (it.fx.vamp || it.fx.spark || it.fx.thorns)) s.flags.vampgear = true;
    { const nm = itemName(it), j = s.log.map((l, k) => [l, k]).slice(-8).reverse().find(([l]) => l.startsWith('🎁 장비를 주웠다') && l.endsWith(': ' + nm)); if (j) s.log[j[1]] = '🎒 주워서 바로 착용: ' + nm; else say(s, '🎒 착용: ' + nm); } // 방금 주운 것이면 줄을 새로 만들지 않고 그 줄을 '착용'으로 바꾼다(한 번만 말함)
    if (old) say(s, '↳ 벗은 ' + josa(old.name, '은', '는') + ' 버렸다');
    checkAch(s);
    return true;
  }
  function bestUpgrade(s) {
    let best = null;
    (s.loot || []).forEach((x, i) => {
      if (x.lv > s.L) return;
      const diff = score(x) - score(s.equip[x.slot]);
      if (diff > 0.01 && (!best || diff > best.diff)) best = { i, item: x, diff };
    });
    return best;
  }
  function equipBest(s) {
    const b = bestUpgrade(s);
    if (!b) return false;
    return equipLoot(s, b.i, true);
  }
  function autoEquip(s, allowAuto) {
    if (!allowAuto && !canGear(s)) return 0; let n = 0;
    for (const k of Object.keys(SLOTS)) { let bi = -1; (s.loot || []).forEach((x, i) => { if (x.slot === k && x.lv <= s.L && !(allowAuto && askGear(s, x)) && score(x) > score(s.equip[k]) && (bi < 0 || score(x) > score(s.loot[bi]))) bi = i; }); if (bi >= 0 && equipLoot(s, bi, allowAuto)) n++; }
    return n;
  }
  // 자동 모드에서 물어볼 장비(점수가 더 높고 효과가 바뀌는 것 중 가장 좋은 것). 직접 모드는 원래 다 손으로 고르므로 없음
  function gearOffer(s) {
    if (s.manual) return null; let bi = -1;
    (s.loot || []).forEach((x, i) => { if (x.lv <= s.L && askGear(s, x) && score(x) > score(s.equip[x.slot]) && (bi < 0 || score(x) > score(s.loot[bi]))) bi = i; });
    if (bi < 0) return null; const it = s.loot[bi], old = s.equip[it.slot];
    return { i: bi, item: it, old, diff: diffText(it, old), text: itemText(it), oldText: old ? itemText(old) : '' };
  }
  function pickGear(s, take) {
    const o = gearOffer(s); if (!o) return false;
    if (!take) { o.item.no = true; say(s, '지금 장비를 그대로 쓴다. ' + itemName(o.item) + '은 가방에 둔다.'); return true; }
    const ls = s.lastSwap, ok = equipLoot(s, o.i, true); if (ok) s.lastSwap = ls; // 고르는 창에서 이미 비교했으니 위쪽 알림은 다시 띄우지 않는다
    return ok;
  }
  // o: { manual(드롭 2배), force(확정), boost, gi(장비 단계), wi(가중치 사냥터) }
  function dropGear(s, wi, o) {
    o = o || {};
    const rate = DROP_RATE * (o.manual ? 2 : 1) * (1 + rv(s, 'greed_eye', 1) / 100) * (1 + (s.oath || 0) * 0.35);
    if (!o.force && Math.random() >= rate) return; // 직접 싸우면 장비 드롭 2배
    const boost = (o.boost || 1) * (1 + rv(s, 'greed_eye', 2) / 100);
    const it = rollItem(o.gi == null ? wi : o.gi, wi, boost, o.fix);
    if (wi === 0 && it.grade >= 3) s.flags.treasure = true; // 슬라임 평원에서 에픽 이상
    consider(s, it);
  }

  function fresh() {
    return {
      // 환생해도 유지되는 것
      stopOn: true, stopAt: 0.3, savedAt: 0, playSec: 0, sessions: 0, rp: 0, upg: { hp: 0, atk: 0, def: 0, exp: 0 }, ach: {}, rebirths: 0, deaths: 0,
      deathsBy: { slime: 0, goblin: 0, skeleton: 0, lava: 0, rare: 0 },
      kills: { slime: 0, goblin: 0, skeleton: 0, lava: 0 }, flags: {}, peeks: 0, graves: [], found: {}, cleared: {}, encDone: 0,
      // 이번 판(죽으면 새 캐릭터)
      equip: emptySlots(), loot: [], shield: 0, ex: {}, bossDown: {}, bossWait: {},
      runes: [], runeQueue: 0, runePicks: [], runeLvs: {}, runeG: {}, runePickG: {}, runeHint: null, bossAt: {}, encounters: [], encMark: {}, bless: 0, counterStreak: 0, counterSoul: false,
      oath: 0, oathOffer: null, foeBurn: 0, hitCount: 0, ironUsed: false, firstAtk: false, ember: 0, stance: 'bal',
      name: '', race: '', trait: '', bodyPicks: [], acts: 0, runKills: 0, runFled: 0, L: 1, exp: 0, hp: 0, ground: '', mhp: 0, rare: null, lastDeath: null, intro: false, manual: false, idle: 0, intent: 'normal', tapGround: '', tapCount: 0, log: [],
    };
  }
  // 저장 불러오기: 옛 구조를 고친 뒤, 새로 생긴 칸은 fresh() 기본값으로 채운다(안쪽 칸까지).
  // 저장 구조를 바꿀 때 새 칸은 fresh()에만 넣으면 되고, 이름·뜻이 바뀐 칸만 여기에 옮기는 처리를 한 줄 더한다.
  function revive(s) {
    if (!s || typeof s !== 'object' || s.ver === 2) return fresh(); // 심연행 v2 시험 저장이 들어오면 안전하게 초기화
    s.graves = s.graves || []; s.name = s.name || '';
    if (!s.equip || !('head' in s.equip)) s.equip = emptySlots();
    s.loot = s.loot || []; if (s.bag) { for (const k in s.bag) if (s.bag[k]) s.loot.push(s.bag[k]); delete s.bag; }
    if (s.race === undefined) s.race = s.name ? 'human' : '';
    const fill = (d, o) => {
      for (const k in d) {
        if (!(k in o)) o[k] = d[k];
        else if (d[k] && o[k] && typeof d[k] === 'object' && typeof o[k] === 'object' && !Array.isArray(d[k])) fill(d[k], o[k]);
      }
      return o;
    };
    const out = fill(fresh(), s);
    if (!STANCES[out.stance]) out.stance = 'bal';
    delete out.shCdAt;
    return out;
  }
  const STANCES = {
    bal: { id: 'bal', ico: '⚖', name: '균형', sub: '경험치·전리품 +15%', detail: '표준 전투 · 경험치·전리품 +15%' },
    atk: { id: 'atk', ico: '⚔', name: '돌격', sub: '공+20% · 피해+15%', detail: '공격 +20% · 속도 +15% · 치명 +8%p / 받는 피해 +15%' },
    def: { id: 'def', ico: '🛡', name: '신중', sub: '피해-20% · 공-20%', detail: '받는 피해 -20% · 막기 보호막 +4% / 공격 -20% · 속도 -15%' },
  };
  const STANCE_ORD = ['bal', 'atk', 'def'];
  const gOf = id => GROUNDS.find(g => g.id === id);
  function mult(s, k) {
    let m = 1 + s.upg[k] * UPG.find(u => u.id === k).per + rb(s, k) + tb(s, k);
    for (const a of ACH) if (s.ach[a.id] && a.bonus[k]) m += a.bonus[k];
    return m;
  }
  const maxHp = s => Math.round((30 + 8 * s.L + gear(s, 'hp')) * mult(s, 'hp'));
  const atkOf = s => {
    const mx = maxHp(s), lost = mx > 0 ? Math.max(0, Math.min(1, 1 - (s.hp || mx) / mx)) : 0;
    const frenzy = 1 + lost * rv(s, 'battle_frenzy');
    const bless = (s.bless || 0) > 0 ? 1.25 : 1;
    const stAtk = !s.manual && s.stance === 'atk' ? 1.20 : !s.manual && s.stance === 'def' ? 0.80 : 1;
    return (5 + 1.5 * s.L + gear(s, 'atk')) * mult(s, 'atk') * frenzy * bless * stAtk * (s.sick ? s.sick.atk : 1) * (s.ache ? ACHE_ATK : 1);
  };
  const defOf = s => (1 + 0.4 * s.L + gear(s, 'def')) * mult(s, 'def');
  // 비율 방어 경감: 적 공격 대비 내 방어력 비율로 경감(어느 사냥터에서도 방어가 유의미하되 1뎀 허수아비/후반 무적 방지)
  const defScale = (s, rawAtk, pierce) => {
    const a = Math.max(6, rawAtk || 0);
    const eff = Math.max(0, defOf(s) * (1 - (pierce || 0)));
    return (10 + a) / (10 + a + eff * 1.5);
  };
  // 필요 경험치: 슬라임(1~5)은 첫 접속 속도를 지키고, 고블린·해골·용암 구간은 하루 단위로 크도록 간격을 넓혔다(점 사이는 등비).
  const NEED_PTS = [[1, 12], [5, 80], [14, 700], [28, 3600]];
  const need = s => { const L = s.L; if (L >= 28) return 3600 * Math.pow(1.15, L - 28); let k = 0; while (NEED_PTS[k + 1][0] <= L) k++; const [l0, v0] = NEED_PTS[k], [l1, v1] = NEED_PTS[k + 1]; return v0 * Math.pow(v1 / v0, (L - l0) / (l1 - l0)); }
  const upgCost = k => 1 + 2 * k; // 임시. 첫 죽음(조각 1개)에 하나는 살 수 있게(11-19)
  const rebirthPoints = s => Math.max(1, Math.round((Math.floor(s.L / 4) + Math.floor(totalKills(s) / 35)) * (1 + (s.oath || 0) * 0.35))); // 죽을수록 영혼 조각이 확실히 쌓여 다음 몸이 강해진다
  const totalKills = s => Object.values(s.kills).reduce((a, b) => a + b, 0);
  // 받침에 따라 조사 고르기: josa('슬라임','을','를') → 슬라임을
  function josa(w, a, b) { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c % 28 !== 0 ? a : b); }
  // 으로/로: 받침이 없거나 ㄹ이면 '로'
  function ro(w) { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c % 28 !== 0 && c % 28 !== 8 ? '으로' : '로'); }
  function say(s, t) { s.logSeq = (s.logSeq || 0) + 1; s.log.push(t); if (s.log.length > 60) s.log.shift(); }

  // 변이 몬스터: 아무 사냥터에서나 가끔 나옴. 내 레벨과 상관없이 사냥터마다 고정된 강함(ml = 이 레벨쯤 돼야 해볼 만함)
  // 슬라임 평원 변이는 튜토리얼: Lv.1~3은 거의 죽고, 5쯤부터 해볼 만, 8이면 안정. 변이 공격은 0.3~1.7배로 들쭉날쭉
  // 로그 문장 모음 — 이 게임은 로그가 화면이라서 같은 말이 반복되지 않게 여러 개 중 골라 쓴다. {m이}{m을}{m은}{m의}는 몬스터 이름에 맞는 조사
  const NARR = {
    appear: {
      slime: ['풀숲이 출렁이더니 {m이} 기어 나온다.', '{m이} 끈적한 소리를 내며 길을 막는다.', '발밑에서 {m이} 꿈틀거린다.', '{m이} 풀숲 사이로 슬그머니 모습을 드러낸다.'],
      goblin: ['나무 뒤에서 {m이} 낄낄대며 튀어나온다.', '{m이} 누런 이를 드러내고 다가온다.', '덤불이 흔들리더니 {m이} 불쑥 모습을 드러낸다.'],
      skeleton: ['무덤 사이에서 {m이} 덜그럭거리며 일어선다.', '{m이} 안개 속에서 걸어 나온다.', '흙이 갈라지며 {m이} 뼈마디를 맞춘다.'],
      lava: ['바닥이 갈라지며 {m이} 몸을 일으킨다.', '뜨거운 열기 속에서 {m이} 모습을 드러낸다.', '{m이} 돌 부딪는 소리를 내며 다가온다.'],
    },
    hit: {
      weak: ['칼끝이 {m을} 스쳤다', '얕게 베었다', '어설프게 찔러 봤다', '날이 비껴 맞았다'],
      mid: ['{m을} 깊게 베었다', '{m을} 정확히 후려쳤다', '칼날이 깊게 파고들었다', '묵직하게 {m을} 쳤다'],
      strong: ['{m을} 일격에 꿰뚫었다', '몸통을 단번에 쪼갰다', '{m의} 중심을 정확히 갈라 버렸다'],
      smash: ['온 힘을 실어 {m을} 내리찍었다', '어깨를 걸고 강타를 박아 넣었다', '자세를 낮췄다가 크게 휘둘렀다'],
      crit: ['급소를 정확히 꿰뚫었다!', '빈틈을 파고들어 깊숙이 박아 넣었다!', '모든 힘이 한 점에 꽂혔다!'],
    },
    hitBy: {
      dagger: {
        weak: ['단검이 {m을} 스쳤다', '얕게 그었다', '빠르게 찔러 봤다'],
        mid: ['{m을} 재빠르게 두 번 그었다', '옆구리를 파고들어 베었다', '날렵하게 {m을} 찔렀다'],
        strong: ['틈을 파고들어 깊이 찔렀다', '{m의} 급소를 정확히 그었다'],
        smash: ['몸을 던져 단검을 박아 넣었다', '체중을 실어 깊숙이 쑤셔 넣었다'],
      },
      bow: {
        weak: ['화살이 {m을} 스치고 지나갔다', '빗맞은 화살이 살짝 박혔다'],
        mid: ['{m을} 향해 쏜 화살이 박혔다', '시위를 당겨 {m을} 맞혔다'],
        strong: ['시위를 끝까지 당겨 {m을} 꿰뚫었다', '화살이 {m의} 몸통을 관통했다'],
        smash: ['시위를 한껏 당겨 힘껏 쏘아 보냈다', '화살 두 발을 연달아 날렸다'],
      },
    },
    hitFist: {
      weak: ['주먹이 {m을} 스쳤다', '어설프게 쥐어박았다'], mid: ['{m을} 주먹으로 후려쳤다', '정확히 한 방 먹였다'], strong: ['온몸을 실어 {m을} 쳐 날렸다', '{m의} 중심에 주먹을 꽂았다'],
      smash: ['온 힘을 실어 {m을} 내리쳤다', '어깨를 걸고 주먹을 박아 넣었다'],
    },
    hitSlime: { // 슬라임은 살이 없다 — 무기와 상관없이 점액 몸이 파이고 터지는 말로
      weak: ['{m의} 표면이 움푹 패었다', '출렁이는 몸을 스치고 지나갔다'], mid: ['{m의} 몸이 푹 파이며 점액이 튀었다', '{m의} 몸 한쪽이 뭉텅 떨어져 나갔다'], strong: ['{m의} 몸통이 크게 일그러졌다', '{m의} 몸이 크게 파여 점액이 쏟아졌다'], // 핵을 맞히는 건 치명타(crit)만
      smash: ['온 힘을 실어 {m을} 짓눌렀다', '{m의} 몸이 납작하게 퍼졌다'], crit: ['{m의} 핵을 정확히 꿰뚫었다!', '핵이 깨지며 몸이 출렁였다!'],
    },
    breath: ['크게 숨을 들이쉬고 호흡을 가다듬었다', '한 걸음 물러나 어깨의 힘을 풀었다', '숨을 길게 내쉬며 자세를 다시 잡았다'],
    guard: ['방패를 들어 자세를 낮췄다', '이를 악물고 버텼다', '몸을 웅크려 충격에 대비했다'],
    rest: ['{m이} 숨을 골랐다', '{m이} 비틀거리며 물러섰다', '{m이} 자세를 가다듬었다'],
    dodge: ['{m의} 공격을 몸을 틀어 피했다', '{m의} 공격이 빗나갔다', '{m의} 공격이 간발의 차로 스쳐 지나갔다', '재빨리 물러나 {m의} 공격을 피했다'],
    ambush: ['{m의} 눈에 띄지 않게 다가가 허를 찔렀다! 기습', '숨을 죽이고 {m의} 뒤를 잡았다! 기습', '지형을 이용해 {m의} 빈틈으로 파고들었다! 기습'],
    ambushed: ['{m이} 숨어 있다 불쑥 덮쳐 왔다! 기습당했다', '낯선 땅이라 알아채지 못했다. {m이} 먼저 달려든다! 기습당했다', '발밑이 흔들리더니 {m이} 튀어나온다! 기습당했다'],
    quick: ['{m이} 눈 깜짝할 새 먼저 움직인다', '{m이} 재빠르게 선수를 잡는다', '{m이} 한 발 먼저 덤벼든다'],
    ambushSlime: ['{m의} 눈에 띄지 않게 풀숲으로 다가가 허를 찔렀다! 기습', '숨을 죽이고 {m의} 출렁임이 잦아들기를 기다렸다! 기습', '풀숲에 몸을 낮추고 {m을} 덮쳤다! 기습'],
    flankSlime: ['{m이} 출렁이며 부딪쳐 왔다', '{m이} 몸을 길게 늘려 덮쳐 왔다', '{m이} 튀어 올라 달라붙었다'],
    flankArcher: ['{m이} 옆에서 활을 겨눠 쏘았다', '{m이} 거리를 벌리고 화살을 날렸다', '{m이} 뒤에서 시위를 당겼다'],
    flankSpirit: ['{m이} 옆에서 불덩이를 던졌다', '{m이} 불꽃을 흩뿌렸다', '{m이} 뒤에서 열기를 쏟아냈다'],
    flank: ['{m이} 옆에서 달려들었다', '{m이} 뒤에서 덮쳐 왔다', '{m이} 틈을 노려 부딪쳐 왔다'],
    perfect: ['{m의} 공격을 정면으로 받아내 튕겨 냈다! 완벽한 방어', '완벽한 타이밍! {m의} 공격이 힘없이 흩어진다', '단단히 받아 막아냈다. 충격이 조금도 전해지지 않는다'],
    deflect: ['{m의} 공격을 비스듬히 받아 흘려냈다', '공격의 힘을 옆으로 흘려보냈다', '{m의} 공격을 비껴 막아냈다'],
    kill: {
      slime: ['{m이} 터져 점액이 사방으로 튀었다', '{m이} 쪼그라들며 웅덩이로 녹았다'],
      goblin: ['{m이} 비명을 지르며 쓰러졌다', '{m이} 풀썩 무릎을 꿇었다'],
      skeleton: ['{m이} 뼈 더미로 무너졌다', '{m의} 눈구멍의 불빛이 꺼졌다'],
      lava: ['{m이} 식어 돌덩이로 굳었다', '{m이} 굉음과 함께 부서졌다'],
    },
  };
  // 맞은 곳(적 공격마다 굴림): 급소일수록 아프다
  const PARTS = [{ n: '머리', m: 1.6, w: 12 }, { n: '가슴', m: 1.25, w: 20 }, { n: '배', m: 1, w: 25 }, { n: '팔', m: 0.8, w: 20 }, { n: '다리', m: 0.8, w: 23 }];
  // 머리를 잘못 맞으면 몇 번 공격이 빗나간다: 둔기·몸통박치기·던진 돌은 혼란, 독액·산은 실명(독침·칼·불은 해당 없음)
  const DAZE_MISS = 0.35, DAZE = { 'blunt': 1, 'body': 1, 'throw': 1, '': 1 }, HEAD_DAZE = 0.45;
  const DAZES = { daze: { ico: '😵', name: '혼란', on: '머리를 세게 맞아 정신이 아득하다', miss: '정신이 흐려 헛손질을 한다', off: '정신이 맑아졌다' }, blind: { ico: '🙈', name: '실명', on: '독액이 눈에 들어가 앞이 보이지 않는다', miss: '앞이 보이지 않아 엉뚱한 곳을 친다', off: '시야가 돌아왔다' } };
  const HIT_CAP = 0.45;
  const hurtTail = (n, r) => r < 0.05 ? josa(n, '을', '를') + ' 스쳤다' : r < 0.15 ? n + '에 맞았다' : r < 0.3 ? n + '에 제대로 맞았다' : n + '에 크게 맞아 휘청한다'; // 최대 체력 대비 아픈 정도에 맞춰 문장을 고른다(-2인데 '제대로 맞았다' 같은 어긋남 방지)
  const pickPart = () => { let r = Math.random() * 100; for (const p of PARTS) if ((r -= p.w) < 0) return p; return PARTS[2]; };
  const lastPick = {};
  function pick(arr, key) { let i = Math.floor(Math.random() * arr.length); if (arr.length > 1 && i === lastPick[key]) i = (i + 1) % arr.length; lastPick[key] = i; return arr[i]; }
  const PJ = { 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'], 의: ['의', '의'] };
  const fill = (str, mon) => str.replace(/\{m(을|이|은|의)?\}/g, (_, p) => p ? josa(mon, PJ[p][0], PJ[p][1]) : mon);
  const ACID_ROT = 0.3; // 산성 공격에 맞았을 때 짧은 부식(독 피해 3번)이 걸릴 확률
  const RARE = { rate: 0.05, hp: 4, atk: 1.3, exp: 5, sick: 0.7, turns: 60 }; // 변이: 사냥터 기본 몬스터의 체력 ×4·공격 ×1.3(사냥터별 mhp·matk로 덮어씀: 슬라임 변이는 Lv.6에서도 쉬워 ×7·×1.8, 10-28) — 약해도 병을 옮겨 병을 옮겨 까다롭다. turns=병이 낫는 행동 수
  // 변이 종류(사냥터별): 병 이름·앱 표시 아이콘·약해지는 비율·턴당 피해(최대 체력 %)·공격 문구([문장, 종류])
  const MUTANTS = {
    slime: { mhp: 5.5, matk: 1.5, n: '맹독 변이 슬라임', sick: '독', ico: '☣', atk: 0.8, pct: 0.02, hit: [['{m이} 보라빛 독액을 뿜었다', 'acid'], ['{m이} 부글거리는 몸으로 덮쳤다', 'sticky']], inf: '독이 몸에 번진다!' },
    goblin: { n: '돌연변이 고블린', sick: '역병', ico: '🦠', atk: 0.75, pct: 0.025, hit: [['{m이} 불룩한 팔로 후려쳤다', 'blunt'], ['{m이} 곪은 이빨로 물어뜯었다', 'stab'], ['{m이} 여러 개의 손으로 할퀴었다', 'slash']], inf: '역병이 옮았다!' },
    skeleton: { n: '부패한 해골 전사', sick: '저주', ico: '💀', atk: 0.75, pct: 0.025, hit: [['{m이} 썩은 검을 휘둘렀다', 'slash'], ['{m이} 검은 안개를 내뿜었다', 'acid']], inf: '저주가 몸을 파고든다!' },
    lava: { n: '불씨 먹은 용암 거인', sick: '화상', ico: '🔥', atk: 0.8, pct: 0.03, hit: [['{m이} 끓는 주먹을 내리쳤다', 'blunt'], ['{m이} 불씨를 흩뿌렸다', 'fire']], inf: '화상이 깊어진다!' }
  };
  // 적의 다음 행동을 미리 보여 준다: 평범 60%·강한 일격 20%(피해 2배)·숨 고르기 20%(안 때림) — 평균 피해는 그대로라 자동 사냥 난이도는 안 변하고, 직접 고르면 맞춰 대응해서 이득
  const HURT_ICO = { acid: '🧪', sticky: '🫧', fire: '🔥', curse: '🔮', throw: '🪨', slash: '🗡', stab: '🗡', blunt: '👊', body: '👊' }; // 맞은 줄 앞 표시(기본은 타격 👊, 🩸는 출혈에만)
  // 적의 행동 = 사냥터별 기술표. tell은 '자세·낌새'만 묘사(무슨 공격인지 말하지 않는다), text는 실제로 했을 때의 문장.
  // cls: normal/heavy/skill/rest(화면 색), dmg: 피해 배율, pierce: 방어 무시 비율, cd: 맞으면 내 큰 기술 대기 +N, sick: 병 걸릴 확률(변이)
  const REST = { id: 'rest', w: 14, cls: 'rest', dmg: 0, tell: ['{m이} 거친 숨을 고른다', '{m이} 잠시 주춤하며 물러선다', '{m이} 자세를 가다듬는다'] };
  // only: 이 종류(base 기본·glass 날랜 쪽·tank 단단한 쪽)만 쓰는 기술. 없으면 모두가 쓴다(고블린 궁수가 몽둥이를 들면 안 되니까)
  const MOVES = {
    slime: [
      { id: 'body', w: 34, cls: 'normal', dmg: 1, kind: 'body', tell: ['{m이} 몸을 낮게 웅크린다'], text: '{m이} 몸을 던졌다' },
      { id: 'acid', w: 22, cls: 'skill', dmg: 1, pierce: 0.5, kind: 'acid', only: ['base', 'glass'], tell: ['{m의} 몸속에서 독액이 보글보글 끓어오른다'], text: '{m이} 산성 점액을 뱉었다' },
      { id: 'sticky', w: 18, cls: 'skill', dmg: 0.7, cd: 2, kind: 'sticky', only: ['base', 'tank'], tell: ['{m이} 몸을 길게 늘어뜨린다'], text: '{m이} 끈적하게 달라붙었다' },
      { id: 'heavy', w: 12, cls: 'heavy', dmg: 2, kind: 'body', only: ['base', 'tank'], tell: ['{m이} 몸을 한껏 부풀린다'], text: '{m이} 크게 부푼 몸으로 덮쳐 왔다' },
      { id: 'heavyg', w: 12, cls: 'heavy', dmg: 2, pierce: 0.5, kind: 'acid', only: ['glass'], tell: ['{m의} 몸이 짙은 보랏빛으로 부풀어 오른다'], text: '{m이} 보랏빛 독액을 한꺼번에 뿜어냈다' }, REST],
    goblin: [
      { id: 'club', w: 30, cls: 'normal', dmg: 1, kind: 'blunt', only: ['base', 'tank'], tell: ['{m이} 몽둥이를 어깨에 걸치고 다가선다'], text: '{m이} 몽둥이를 휘둘렀다' },
      { id: 'stab', w: 22, cls: 'skill', dmg: 1, pierce: 0.4, kind: 'stab', only: ['base'], tell: ['{m이} 눈을 번뜩이며 녹슨 단검을 고쳐 쥔다'], text: '{m이} 단검을 틈새로 찔러 넣었다' },
      { id: 'throw', w: 18, cls: 'skill', dmg: 0.8, pierce: 0.3, kind: 'throw', only: ['base'], tell: ['{m이} 발치의 돌멩이를 줍는다'], text: '{m이} 돌을 던졌다' },
      { id: 'bash', w: 28, cls: 'skill', dmg: 0.8, cd: 2, kind: 'blunt', only: ['tank'], tell: ['{m이} 나무 방패를 앞세우고 몸을 붙인다'], text: '{m이} 방패로 힘껏 밀쳤다' },
      { id: 'heavy', w: 12, cls: 'heavy', dmg: 2, kind: 'blunt', only: ['base', 'tank'], tell: ['{m이} 몽둥이를 머리 위로 치켜든다'], text: '{m이} 몽둥이를 내리찍었다' },
      { id: 'arrow', w: 40, cls: 'normal', dmg: 1, kind: 'stab', only: ['glass'], tell: ['{m이} 활시위를 당긴다'], text: '{m이} 화살을 쐈다' },
      { id: 'aim', w: 24, cls: 'skill', dmg: 1, pierce: 0.5, kind: 'stab', only: ['glass'], tell: ['{m이} 한쪽 눈을 감고 이쪽의 빈틈을 겨눈다'], text: '{m이} 빈틈을 노려 화살을 꽂았다' },
      { id: 'hex', w: 40, cls: 'normal', dmg: 1, kind: 'curse', only: ['back'], tell: ['{m이} 뼈 지팡이를 흔들며 주문을 읊는다'], text: '{m이} 어두운 기운을 쏘아 보냈다' },
      { id: 'hexh', w: 20, cls: 'skill', dmg: 1.2, pierce: 0.5, kind: 'curse', only: ['back'], tell: ['{m이} 지팡이 끝에 검은 기운을 모은다'], text: '{m이} 저주의 기운을 내리꽂았다' },
      { id: 'heavyg', w: 12, cls: 'heavy', dmg: 2, kind: 'stab', only: ['glass'], tell: ['{m이} 시위를 한껏 끝까지 당긴다'], text: '{m이} 힘껏 당긴 화살을 쏘아 보냈다' }, REST],
    skeleton: [
      { id: 'slash', w: 30, cls: 'normal', dmg: 1, kind: 'slash', only: ['base', 'tank'], tell: ['{m의} 뼈마디가 삐걱거린다'], text: '{m이} 부러진 검으로 베었다' },
      { id: 'stab', w: 22, cls: 'skill', dmg: 1, pierce: 0.5, kind: 'stab', only: ['base', 'tank'], tell: ['{m이} 검끝을 이쪽 틈에 겨눈다'], text: '{m이} 뼈마디를 울리며 찔러 왔다' },
      { id: 'shield', w: 18, cls: 'skill', dmg: 0.7, cd: 2, kind: 'blunt', only: ['tank'], tell: ['{m이} 방패를 앞세워 몸을 붙인다'], text: '{m이} 방패로 밀쳐 균형을 무너뜨렸다' },
      { id: 'heavy', w: 12, cls: 'heavy', dmg: 2, kind: 'slash', only: ['base', 'tank'], tell: ['{m이} 검을 두 손으로 높이 치켜든다'], text: '{m이} 검을 내리쳤다' },
      { id: 'arrow', w: 40, cls: 'normal', dmg: 1, kind: 'stab', only: ['glass'], tell: ['{m의} 뼈 손가락이 시위를 당긴다'], text: '{m이} 낡은 화살을 쐈다' },
      { id: 'aim', w: 24, cls: 'skill', dmg: 1, pierce: 0.5, kind: 'stab', only: ['glass'], tell: ['{m의} 빈 눈구멍이 이쪽을 똑바로 좇는다'], text: '{m이} 급소를 노려 화살을 쐈다' },
      { id: 'hex', w: 40, cls: 'normal', dmg: 1, kind: 'curse', only: ['back'], tell: ['{m의} 턱뼈가 달그락거리며 주문을 읊는다'], text: '{m이} 음산한 기운을 쏘아 보냈다' },
      { id: 'hexh', w: 20, cls: 'skill', dmg: 1.2, pierce: 0.5, kind: 'curse', only: ['back'], tell: ['{m의} 손끝에 푸른 혼불이 맺힌다'], text: '{m이} 혼불을 날려 보냈다' },
      { id: 'heavyg', w: 12, cls: 'heavy', dmg: 2, kind: 'stab', only: ['glass'], tell: ['{m이} 시위를 삐걱대며 끝까지 당긴다'], text: '{m이} 뼈가 울리도록 당긴 화살을 쐈다' }, REST],
    lava: [
      { id: 'fist', w: 30, cls: 'normal', dmg: 1, kind: 'blunt', only: ['base', 'tank'], tell: ['{m의} 주먹이 붉게 달아오른다'], text: '{m이} 이글거리는 주먹을 휘둘렀다' },
      { id: 'fire', w: 22, cls: 'skill', dmg: 1.2, pierce: 0.5, kind: 'fire', only: ['base', 'glass'], tell: ['{m이} 입을 크게 벌리자 목 안쪽이 이글거린다'], text: '{m이} 용암을 뿜어냈다' },
      { id: 'arm', w: 18, cls: 'skill', dmg: 1, kind: 'blunt', only: ['base', 'tank'], tell: ['{m이} 바위 팔을 뒤로 젖힌다'], text: '{m이} 바위 팔로 후려쳤다' },
      { id: 'heavy', w: 12, cls: 'heavy', dmg: 2, kind: 'blunt', only: ['base', 'tank'], tell: ['{m이} 두 주먹을 하늘 높이 들어 올린다'], text: '{m이} 두 주먹으로 땅을 내리쳤다' },
      { id: 'spark', w: 40, cls: 'normal', dmg: 1, kind: 'fire', only: ['glass'], tell: ['{m의} 몸이 불꽃으로 일렁인다'], text: '{m이} 불똥을 튕겨 보냈다' },
      { id: 'hex', w: 40, cls: 'normal', dmg: 1, kind: 'curse', only: ['back'], tell: ['{m이} 불길을 모아 기도문을 외운다'], text: '{m이} 불꽃 구슬을 던졌다' },
      { id: 'hexh', w: 20, cls: 'skill', dmg: 1.2, pierce: 0.5, kind: 'curse', only: ['back'], tell: ['{m의} 제단 불꽃이 치솟는다'], text: '{m이} 불길을 내려 꽂았다' },
      { id: 'heavyg', w: 12, cls: 'heavy', dmg: 2, kind: 'fire', only: ['glass'], tell: ['{m의} 몸이 눈부시게 타오른다'], text: '{m이} 불꽃을 터뜨렸다' }, REST],
  };
  // 변이의 기술: 약해도 병을 옮기려 든다(sick). 보통 몬스터 기술표 대신 쓴다
  const MUT_MOVES = {
    slime: [
      { id: 'spit', w: 38, cls: 'skill', dmg: 0.9, kind: 'acid', sick: 0.7, tell: ['{m의} 몸이 보랏빛으로 부풀어 오른다'], text: '{m이} 보라빛 독액을 뿜었다' },
      { id: 'touch', w: 30, cls: 'skill', dmg: 0.7, kind: 'sticky', sick: 0.6, tell: ['{m이} 촉수 같은 점액을 천천히 늘어뜨린다'], text: '{m이} 부글거리는 몸으로 감싸 왔다' },
      { id: 'heavy', w: 14, cls: 'heavy', dmg: 1.8, kind: 'body', sick: 0.9, tell: ['{m의} 몸 한가운데가 터질 듯 꿈틀거린다'], text: '{m이} 터질 듯한 몸으로 덮쳐 왔다' }, REST],
    goblin: [
      { id: 'maul', w: 34, cls: 'skill', dmg: 1, kind: 'blunt', sick: 0.5, tell: ['{m의} 한쪽 팔이 불룩하게 부풀어 오른다'], text: '{m이} 불룩한 팔로 후려쳤다' },
      { id: 'bite', w: 30, cls: 'skill', dmg: 0.9, kind: 'stab', sick: 0.7, tell: ['{m이} 곪은 입을 쩍 벌리고 침을 흘린다'], text: '{m이} 곪은 이빨로 물어뜯었다' },
      { id: 'heavy', w: 14, cls: 'heavy', dmg: 1.8, kind: 'slash', sick: 0.9, tell: ['{m의} 몸에서 손 같은 것이 여러 개 돋아난다'], text: '{m이} 여러 개의 손으로 마구 할퀴었다' }, REST],
    skeleton: [
      { id: 'rot', w: 34, cls: 'skill', dmg: 1, kind: 'slash', sick: 0.5, tell: ['{m의} 검에서 검은 물이 뚝뚝 떨어진다'], text: '{m이} 썩은 검을 휘둘렀다' },
      { id: 'mist', w: 30, cls: 'skill', dmg: 0.8, kind: 'acid', sick: 0.75, tell: ['{m의} 눈구멍에서 검은 안개가 새어 나온다'], text: '{m이} 검은 안개를 내뿜었다' },
      { id: 'heavy', w: 14, cls: 'heavy', dmg: 1.8, kind: 'slash', sick: 0.9, tell: ['{m이} 낮게 읊조리며 검을 치켜든다'], text: '{m이} 저주를 실어 검을 내리쳤다' }, REST],
    lava: [
      { id: 'cinder', w: 34, cls: 'skill', dmg: 1, kind: 'fire', sick: 0.5, tell: ['{m의} 몸에서 불씨가 흩날린다'], text: '{m이} 불씨를 흩뿌렸다' },
      { id: 'smash', w: 30, cls: 'skill', dmg: 1, kind: 'blunt', sick: 0.6, tell: ['{m의} 주먹이 끓어오르듯 부푼다'], text: '{m이} 끓는 주먹을 내리쳤다' },
      { id: 'heavy', w: 14, cls: 'heavy', dmg: 1.8, kind: 'fire', sick: 0.9, tell: ['{m이} 몸 안의 불씨를 한껏 들이마신다'], text: '{m이} 불덩이를 토해 냈다' }, REST],
  };
  const hitSet = (s, g) => g.id === 'slime' ? NARR.hitSlime : s.equip && s.equip.weapon ? NARR.hitBy[weaponKind(s)] || NARR.hit : NARR.hitFist;
  function infect(s, g) {
    const mu = MUTANTS[g.id] || MUTANTS.slime, was = !!s.sick;
    s.sick = { name: mu.sick, ico: mu.ico, atk: mu.atk, pct: mu.pct, t: RARE.turns };
    say(s, mu.ico + ' ' + (was ? mu.sick + ' 기운이 더 깊어진다…' : mu.inf));
  }
  // 부산물: 평범한 적을 잡으면 가끔 떨어진다. 마을에서 팔아 골드로(흔한 것 / 드문 것). no: 마지막 일격 묘사에 이 글자가 있으면 그 부위는 부서졌으니 안 떨어진다
  const BYP = {
    slime: [{ n: '슬라임의 점액', g: 3, p: 0.5 }, { n: '슬라임의 핵', g: 12, p: 0.06, no: /핵/ }],
    goblin: [{ n: '고블린의 귀', g: 5, p: 0.5 }, { n: '고블린의 송곳니', g: 20, p: 0.06, no: /송곳니/ }],
    skeleton: [{ n: '누런 뼛조각', g: 8, p: 0.5 }, { n: '푸른 인광 가루', g: 30, p: 0.06 }],
    lava: [{ n: '식은 용암 조각', g: 12, p: 0.5 }, { n: '불씨가 남은 돌', g: 45, p: 0.06 }],
  };
  const BYP_G = {}; Object.values(BYP).forEach(a => a.forEach(it => { BYP_G[it.n] = it.g; }));
  const ACHE_ATK = 0.85, ACHE_KILLS = 4, STREET_HEAL = 0.35; // 길바닥에서 자면 체력은 조금만 차고 삭신이 쑤신다(공격력 ↓, 네 마리 잡을 때까지)
  const INN_HEAL = 0.6, TEMPLE_HEAL = 0.25, innCost = s => 10 + 3 * s.L, templeCost = s => 8 + 2 * s.L;
  function dropByp(s, g, hitText) {
    ensure(s);
    const stByp = !s.manual && (!s.stance || s.stance === 'bal') ? 1.15 : 1;
    for (const it of BYP[g.id] || BYP.slime) {
      if (Math.random() >= it.p * stByp || (it.no && it.no.test(hitText || ''))) continue;
      s.mats[it.n] = (s.mats[it.n] || 0) + 1; say(s, '🎒 ' + it.n + ' (' + it.g + 'G)');
    }
  }
  const matsCount = s => Object.values(s.mats || {}).reduce((a, b) => a + b, 0);
  const matsValue = s => Math.round(Object.entries(s.mats || {}).reduce((a, [k, n]) => a + n * (BYP_G[k] || 0), 0) * (1 + tb(s, 'gold') + rv(s, 'greed_eye') / 100));
  function sellMats(s) {
    if (s.ground) return false; ensure(s); const n = matsCount(s), v = matsValue(s); if (!n) return false;
    s.gold += v; s.mats = {}; say(s, '🏪 떠돌이 행상인에게 전리품 ' + n + '개를 팔았다. (+' + v + 'G)'); return true;
  }
  function inn(s) { // 돈을 내고 불 앞에서 푹 쉰다: 체력이 60% 차고 몸살도 풀린다. 외상은 없다
    if (s.ground) return false; ensure(s); const c = innCost(s);
    if (s.gold < c) { say(s, '장작과 식량 값이 모자라다. (' + c + 'G 필요)'); return false; }
    s.gold -= c; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * INN_HEAL)); s.ache = 0; s.ironUsed = false; say(s, '🔥 모닥불 앞에서 푹 쉬었다. 몸살이 풀리고 기운이 돌아왔다. (-' + c + 'G)'); return true;
  }
  function street(s) { // 공짜지만 체력은 일부만, 대신 몸살이 남는다
    if (s.ground) return false; ensure(s); const h0 = s.hp; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * STREET_HEAL)); s.ache = ACHE_KILLS; s.ironUsed = false;
    say(s, '🛌 맨땅에서 쪽잠을 잤다. 온몸이 쑤신다.'); return true;
  }
  // 약초를 달여 병을 다스린다(돈을 낸다. 레벨 업으로도 낫는다)
  function takeHeir(s, i) { // 유품: 레벨이 모자라면 가방에 두었다가 그 레벨이 되면 입는다
    const it = (s.heirs || [])[i]; if (!it || s.ground) return false;
    s.heirs = []; say(s, '🎁 물려받은 장비: ' + itemText(it));
    if (it.lv <= s.L) { s.equip[it.slot] = it; } else { s.loot = s.loot || []; s.loot.push(it); say(s, '(Lv.' + it.lv + '부터 착용)'); }
    return true;
  }
  function cure(s) {
    if (s.ground || !s.sick) return false; ensure(s); const c = templeCost(s);
    if (s.gold < c) { say(s, '약초 값이 모자라다. (' + c + 'G 필요)'); return false; }
    s.gold -= c; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * TEMPLE_HEAL)); say(s, '🍀 약초를 달여 마시자 ' + s.sick.name + ' 기운이 가시고 몸에 온기가 돈다. (-' + c + 'G)'); s.sick = null; return true;
  }
  const movesOf = s => { const g = gOf(s.ground); return s.rare && !s.rare.boss ? (MUT_MOVES[g.id] || MUT_MOVES.slime) : (MOVES[g.id] || MOVES.slime); };
  const rollIntent = (s, noRest) => { // noRest: 적이 먼저 움직일 땐 쉬는 동작 없이 반드시 공격
    const role = s.rare ? 'base' : (s.foe && s.foe.role) || 'base', list = movesOf(s).filter(m => (!m.only || m.only.includes(role)) && !(noRest && m.cls === 'rest'));
    if (s.rare && s.rare.p2Queue) {
      s.rare.p2Queue = false;
      const hv = list.find(m => m.cls === 'heavy');
      if (hv) { s.mv = hv.id; s.intent = 'heavy'; s.mvi = 0; return; }
    }
    let r = Math.random() * list.reduce((a, m) => a + m.w, 0), mv = list[0];
    for (const m of list) { if ((r -= m.w) < 0) { mv = m; break; } }
    s.mv = mv.id; s.intent = mv.cls; s.mvi = Math.floor(Math.random() * 3);
  };
  const curMove = s => { const l = movesOf(s); return l.find(m => m.id === s.mv) || l[0]; };
  // 화면에 보여 줄 낌새 한 줄(공격 이름 대신 자세만)
  // 적이 행동하는 동안 화면에 보여 줄 줄(낌새 대신 지금 하는 일)
  const actOf = s => { const g = gOf(s.ground); if (!g) return ''; const m = curMove(s); return m.text ? fill(m.text, foeOf(s, g).n) + '…' : tellOf(s); };
  const tellOf = s => { const g = gOf(s.ground); if (!g) return ''; const m = curMove(s), tl = m.tell; return fill(tl[(s.mvi || 0) % tl.length], foeOf(s, g).n); };
  // 사냥터마다 몬스터 종류가 여럿(hp·공격·경험치는 사냥터 기본값에 곱함). w는 나올 확률 가중치
  // 몬스터 능력치는 사냥터 기본값 × 역할 배율. 종류마다 숫자를 따로 짓지 않고, 이름만 사냥터별로 붙인다
  const ROLE = { base: { hp: 1, atk: 1, w: 50 }, glass: { hp: 0.7, atk: 1.35, w: 25 }, tank: { hp: 1.8, atk: 1.2, w: 25 } };
  const ROLE_EXP = r => (r.hp * r.atk) ** 0.8; // 세고 질길수록 경험치도 그만큼
  const NAMES_BY = { slime: ['슬라임', '독 슬라임'], goblin: ['고블린', '고블린 궁수', '고블린 전사'], skeleton: ['해골 전사', '해골 궁수', '해골 기사'], lava: ['용암 거인', '불꽃 정령', '화산 파수꾼'] };
  const PACK_WEAK = 0.75; // 무리일 때 한 마리당 능력치(체력·공격) 배율
  const SPECIES = {};
  for (const id in NAMES_BY) SPECIES[id] = ['base', 'glass', 'tank'].map((k, i) => NAMES_BY[id][i] ? Object.assign({ n: NAMES_BY[id][i], k }, ROLE[k], { exp: ROLE_EXP(ROLE[k]) }) : null).filter(Boolean);
  // 맨 뒤에서 무리를 부리는 놈(주술사): 앞에 다른 적이 있는 동안은 싸우지 않고 뒤에서 무리를 사납게 만든다
  const BACKS = { goblin: '고블린 주술사', skeleton: '해골 주술사', lava: '화염 사제' }, BACK_BUFF = 1.25, BACK = { hp: 0.8, atk: 1.1 };
  function mkFoe(g, f = 1, back = false) {
    if (back && BACKS[g.id]) { const max = Math.max(1, Math.round(g.hp * BACK.hp * f)); return { n: BACKS[g.id], role: 'back', cls: 'back', hp: max, max, atk: g.atk * BACK.atk * f, exp: g.exp * ROLE_EXP(BACK) * 1.3 * f }; }
    const L = SPECIES[g.id] || [{ n: g.mon, hp: 1, atk: 1, exp: 1, w: 1 }];
    let r = Math.random() * L.reduce((a, x) => a + x.w, 0), sp = L[0];
    for (const x of L) { if ((r -= x.w) < 0) { sp = x; break; } }
    const max = Math.max(1, Math.round(g.hp * sp.hp * f));
    return { n: sp.n, role: sp.k, cls: sp.k === 'glass' ? 'ranged' : 'melee', hp: max, max, atk: g.atk * sp.atk * f, exp: g.exp * sp.exp * f };
  }
  // 지금 앞에 있는 몬스터의 이름·최대 체력·공격·경험치(옛 저장·시뮬은 사냥터 기본값으로)
  const foeOf = (s, g) => s.rare ? { n: s.rare.name, max: s.rare.max, atk: g.atk, exp: g.exp * (s.rare.sc || 1), lv: s.rare.lv || 1 } : (s.foe || { n: g.mon, max: g.hp, atk: g.atk, exp: g.exp });
  // 적은 탐험도(깊이)가 올라갈수록 복리로 체감되게 강해진다(탐험 15%마다 +1 Lv, 레벨당 ×1.12 복리 성장 — 깊어질수록 시시해지지 않고 긴장 유지).
  const FOE_LV_UP = 0.12;
  const foeLv = (s, g) => {
    const ex = ((s.ex || {})[g.id] || 0);
    const depth = Math.floor(ex / 15); // 0%→+0, 15%→+1, 30%→+2, 45%→+3, 60%→+4, 75%→+5, 90%→+6
    const over = Math.min(2, Math.floor(Math.max(0, (s.L || 1) - g.rec) * 0.25));
    return Math.max(1, 1 + depth + over);
  };
  const foeScale = lv => Math.pow(1 + FOE_LV_UP, Math.max(0, lv - 1));
  // 대형: 맨 아래 줄 3칸(앞줄) · 가운데 줄 2칸 · 맨 위 줄 1칸. 근접은 앞줄, 원거리는 한 줄 뒤, 주술사는 맨 뒤. 빈 줄은 접어서 앞줄이 늘 맨 아래
  // 근접은 앞줄에서만, 원거리는 앞줄·가운데 줄에서, 주술사는 혼자 남았을 때만 공격한다(rb: 아래에서부터 몇 번째 줄, 0이 앞줄)
  const CLS_ORD = { melee: 0, ranged: 1, back: 2 }, clsOrd = f => CLS_ORD[f.cls] == null ? 0 : CLS_ORD[f.cls];
  function lineup(s) {
    const all = [s.foe, ...(s.pack || [])].filter(Boolean), rows = [[], [], []]; // 인덱스 0=앞줄(3칸) · 1=가운데(2칸) · 2=맨 뒤(1칸)
    const nb = all.filter(f => f.cls !== 'back'), bk = all.filter(f => f.cls === 'back');
    nb.forEach((f, i) => rows[i < 3 ? 0 : 1].push(f)); // 근접→원거리 순으로 앞줄부터 채우고, 넘치면 뒷줄로(그래서 보통 원거리가 뒤로 밀린다)
    bk.forEach(f => rows[nb.length === 0 ? 0 : nb.length <= 3 ? 1 : 2].push(f)); // 주술사는 맨 뒤 줄에 따로 선다
    const keep = rows.filter(r => r.length), out = new Map();
    keep.forEach((r, rb) => r.forEach((f, i) => out.set(f, { rb, i, k: r.length, can: f.cls === 'back' ? true : f.cls === 'ranged' ? rb <= 1 : rb === 0 })));
    return { rows: keep.length, of: f => out.get(f) || { rb: 0, i: 0, k: 1, can: true } };
  }
  // 내가 치는 상대(s.foe)는 늘 맨 앞줄: 근접 → 원거리 → 주술사 순으로 가장 앞에 선 놈이 나선다
  const normFoes = s => { const all = [s.foe, ...s.pack].filter(Boolean).sort((a, b) => clsOrd(a) - clsOrd(b)); s.foe = all[0]; s.pack = all.slice(1); s.mhp = s.foe.hp; };
  const attackers = s => { const L = lineup(s); return (s.pack || []).filter(m => L.of(m).can).sort((a, b) => (a.cls === 'back') - (b.cls === 'back')); }; // 주술사는 맨 끝 차례(공격이 아니라 주문)
  const buffOf = s => !s.rare && s.buffT > 0 ? BACK_BUFF : 1; // 주술사가 자기 차례에 주문을 걸어야 켜진다(2차례 동안, 그다음 차례엔 꺼져 있고 다시 건다)
  const packNames = pk => { const c = {}; pk.forEach(f => c[f.n] = (c[f.n] || 0) + 1); return Object.entries(c).map(([n, k]) => k > 1 ? n + ' ×' + k : n).join(' · '); };
  const ensure = s => { s.ex = s.ex || {}; s.bossDown = s.bossDown || {}; s.found = s.found || {}; s.cleared = s.cleared || {}; s.gold = s.gold || 0; s.mats = s.mats || {}; s.ache = s.ache || 0; s.bossWait = s.bossWait || {}; };
  const LV_HEAL = 0.25, LV_HEAL_LOW = 0.6, LV_LOW = 0.35; // 레벨 업 하면 최대 체력의 25% 회복(상태 이상도 가신다). 체력이 35% 아래로 떨어진 때 오르면 60% — 죽기 직전 레벨 업으로 살아나는 맛
  const LV_TXT = ['온몸에 힘이 솟구친다!', '한계를 넘어선 기분이다!', '근육 끝까지 뜨거운 기운이 퍼진다!', '눈앞이 환하게 트인다!', '피가 끓어오른다!'];
  const lvUp = s => {
    let up = false, n = 0;
    const cap = s.offline ? (gOf(s.ground) || {}).ml : 0; // 꺼 둔 동안은 그 사냥터 ml(권장 레벨)까지만 오른다: 자리 비움이 직접 플레이를 앞지르지 않게
    while (s.exp >= need(s)) { if (cap && s.L >= cap) { s.exp = Math.min(s.exp, need(s) - 1); break; } s.exp -= need(s); s.L++; up = true; n++; say(s, '🌟 레벨 업! Lv.' + s.L + ' — ' + pick(LV_TXT, 'lvt')); }
    if (up) {
      const h0 = s.hp, low = s.hp < maxHp(s) * LV_LOW; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * (low ? LV_HEAL_LOW : LV_HEAL)));
      if (low) say(s, '🔥 쓰러지기 직전, 솟구치는 힘이 몸을 일으켜 세운다!');
      const L1 = s.L, L0 = s.L - n, ga = Math.floor(1.5 * L1) - Math.floor(1.5 * L0), gd = Math.floor(0.4 * L1) - Math.floor(0.4 * L0); // 소수는 쌓였다가 1을 넘길 때 오른 것으로 보여 준다
      say(s, '최대 체력 +' + 8 * n + (ga > 0 ? ' · 공격 +' + ga : '') + (gd > 0 ? ' · 방어 +' + gd : '') + (s.hp - h0 >= 0.5 ? ' · 체력 ' + Math.round(s.hp - h0) + ' 회복' : ''));
      if (s.sick) { say(s, '✨ 솟구치는 힘에 ' + s.sick.name + ' 기운이 말끔히 가셨다.'); s.sick = null; }
      s.runeLvs = s.runeLvs || {};
      if (!s.offline) for (const ml of RUNE_LVS) if (s.L >= ml && !s.runeLvs[ml]) { s.runeLvs[ml] = true; grantRuneDraft(s, 'Lv.' + ml); }
      if (!s.manual) autoEquip(s, true); // 레벨이 올라 새로 입을 수 있게 된 더 좋은 장비도 자동 착용
    }
  };
  const MUTANT_AFTER = 5, BOSS_WAIT = 5; // 변이는 이번 생 5마리 뒤부터 / 주인을 놓치면(물러남·도망·이동) 이만큼 싸운 뒤 다시 나온다(임시)
  const BOSS = { hp: 7, atk: 2.4, exp: 25 }; // 한 번 나아갈 때마다 탐험도 %는 사냥터별 g.step. 주인=그 사냥터 기본 몬스터의 체력 ×7·공격 ×2(대장 정도), 경험치 ×25
  function discover(s, g, sp) {
    s.found[g.id + ':' + sp.n] = true; say(s, '📍 발견: ' + sp.n + ' — ' + sp.t);
    if (sp.eff === 'heal') { const h0 = s.hp; s.hp = maxHp(s); say(s, '💚 체력 +' + Math.round(s.hp - h0) + ' 회복'); }
    else if (sp.eff === 'exp') { s.exp += need(s) * 0.6; lvUp(s); }
    else if (sp.eff === 'item') dropGear(s, GROUNDS.indexOf(g), { force: true });
    else if (sp.eff === 'soul') { s.rp += 1; say(s, '✨ 영혼 조각 +1'); }
  }
  function spotAt(s, g, i) { // 명소 위치는 이번 생마다 무작위: 기본 위치를 순서째 섞고 ±6% 흔든다(전엔 12·30·50·75%로 늘 같았음)
    s.spotAt = s.spotAt || {};
    if (!s.spotAt[g.id]) { const sp = SPOTS[g.id] || [], at = sp.map(p => p.at).sort(() => Math.random() - 0.5).map(a => Math.max(4, Math.min(92, a + Math.round(Math.random() * 12 - 6)))); s.spotAt[g.id] = at; }
    return s.spotAt[g.id][i];
  }
  // 주인이 나타나는 탐험도: 명소 3곳째 위치부터(11-23 2곳째는 너무 빨라서 미룸) 100% 사이에서 이번 생마다 뽑는다. 뒤로 갈수록 몰리게(√) — 2곳째를 지나면 만날 확률이 점점 오르고 100%면 확정
  function bossAt(s, g) {
    s.bossAt = s.bossAt || {};
    if (s.bossAt[g.id] == null) { const a = (SPOTS[g.id] || []).map((_, i) => spotAt(s, g, i)).sort((x, y) => x - y)[2]; s.bossAt[g.id] = a == null ? 100 : Math.round(a + (100 - a) * Math.sqrt(Math.random())); }
    return s.bossAt[g.id];
  }
  const spotsPassed = (s, g) => (SPOTS[g.id] || []).filter((_, i) => (s.ex[g.id] || 0) >= spotAt(s, g, i)).length;
  function bossStage(s, gid) { const g = gOf(gid); if (!g) return ''; ensure(s); return s.bossDown[g.id] ? 'down' : (s.ex[g.id] || 0) >= bossAt(s, g) ? 'found' : spotsPassed(s, g) >= 3 ? 'near' : ''; } // 화면 목표 줄용
  // 익숙한 길(11-23): 전생에라도 주인을 잡아 본 사냥터는 내 레벨이 사냥터보다 높을수록 탐험도가 빨리 오른다(최대 2배). 첫 정복 속도는 그대로
  const famil = (s, g) => ((s.cleared || {})[g.id] ? 1 + Math.min(1, Math.max(0, (s.L - g.ml) / g.ml)) : 1);
  function explore(s, g) {
    ensure(s); const was = s.ex[g.id] || 0; if (was >= 100) return;
    // 소수 첫째 자리 반올림은 꺼 둔 동안의 작은 증가분(0.01% 미만)이 0으로 사라지므로 셋째 자리까지 유지
    const now = Math.min(100, Math.round((was + g.step * (s.offline ? OFFLINE_EXPLORE : 1) * (1 + tb(s, 'explore') + rv(s, 'scout_step') / 100) * famil(s, g)) * 1000) / 1000); s.ex[g.id] = now;
    let dis = 0, last = null; for (const [i, sp] of (SPOTS[g.id] || []).entries()) if (was < spotAt(s, g, i) && now >= spotAt(s, g, i)) { discover(s, g, sp); dis++; last = sp; }
    if (!s.offline) {
      s.encMark = s.encMark || {}; s.encounters = s.encounters || [];
      const gap = Math.min(20, g.step * 22) * (1 - rv(s, 'scout_step', 2) / 20), prevM = s.encMark[g.id] || 0;
      if (now - prevM >= gap && s.encounters.length < 2) {
        s.encMark[g.id] = Math.floor(now);
        const ids = Object.keys(ENCOUNTERS).filter(k => !s.encounters.includes(k) && (ENC_OPEN[k] || 0) <= clearedN(s));
        const eid = ids[Math.floor(Math.random() * ids.length)];
        if (eid) { s.encounters.push(eid); say(s, '🕯 길목에서 발길을 멈추게 하는 무언가를 발견했다: ' + ENCOUNTERS[eid].title); }
      }
    }
    if (dis && !s.bossDown[g.id] && spotsPassed(s, g) >= 3 && (SPOTS[g.id] || []).filter((_, i) => was >= spotAt(s, g, i)).length < 3) say(s, '' + g.boss + '의 기척이 가까워졌다. 이제 언제 길을 막아설지 모른다.');
    if (dis && !s.manual) say(s, '▸ ' + pick(['잠시 숨을 고르고 다시 길을 나선다.', '자리를 털고 일어나 다시 앞으로 나아간다.', '한동안 둘러본 뒤 다시 걸음을 옮긴다.'], 'dis'));
    if (now >= 100) say(s, '🧭 이 일대의 지형이 손바닥처럼 훤하다. 길 끝에서 ' + g.boss + (s.bossDown[g.id] ? '의 흔적이 식어 있다.' : '의 기척이 느껴진다.'));
    return last;
  }
  const rareHard = s => Math.min(1.6, 1 + 0.02 * Math.max(0, (s.L || 1) - 1)); // 변이는 내 레벨이 높을수록 단단해지되, 후반 고레벨에서 사냥터 주인보다 세지지 않게 ×1.6 상한
  const PACK_MAX = { slime: 2 }; // 사냥터별 무리 상한(슬라임이 3마리 이상 몰려다니진 않는다, 10-28 사용자)
  const packCap = s => Math.min(s.L < 3 ? 2 : s.L < 5 ? 3 : 4, PACK_MAX[s.ground] || 4); // 한 번에 나오는 적 수 상한: 처음엔 1~2마리, 레벨이 오르면 늘어난다(10-28 사용자: 처음부터 4마리는 과하다)
  function bossLost(s) { const r = s.rare; if (r && r.boss && r.gid && !s.bossDown[r.gid]) s.bossWait[r.gid] = BOSS_WAIT; } // 주인을 못 잡고 싸움이 끝났다(물러남·도망·이동). 쓰러뜨렸으면 bossDown이라 해당 없음
  function spawn(s, entering) { // entering: 사냥터에 막 들어왔을 때 — 들어서자마자 맞지 않게 선공·지형 사건 없음
    const g = gOf(s.ground); ensure(s); bossLost(s); const wait = s.bossWait[g.id] || 0; if (wait > 0) s.bossWait[g.id] = wait - 1; // 이 사냥터에서 싸움이 시작될 때마다 1씩 줄인다
    s.fightKills = 0; s.fightN = 0; s.fightExp = 0; s.fightGear = null; s.fightNote = ''; s.after = null; s.rare = null; s.pend = null; s.foe = null; s.pack = []; s.buffT = 0; s.mhp = g.hp;
    s.hitCount = 0; s.firstAtk = true; s.counterSoul = false;
    s.shield = 0;
    if (hasRune(s, 'heavy_coat')) addShield(s, rv(s, 'heavy_coat') / 100);
    ensure(s);
    if (!s.offline && !s.bossDown[g.id] && (s.ex[g.id] || 0) >= bossAt(s, g) && wait === 0) { // 주인은 bossAt 이후 확정(늦어도 100%). 놓치면 BOSS_WAIT번 싸운 뒤. 꺼 둔 동안엔 안 나온다
      const lv = foeLv(s, g), sc = 1, hp = Math.round(g.hp * (g.bossHp || BOSS.hp) * sc); // 주인은 사냥터별 고정된 벽(표시 레벨은 그 사냥터 최상단 ml 이상)
      s.rare = { name: g.boss, hp, max: hp, atk: g.atk * (g.bossAtk || BOSS.atk) * sc, exp: BOSS.exp, boss: true, gid: g.id, lv: Math.max(g.ml || 5, lv + g.rec - 1), sc };
      s.mhp = hp; say(s, '⚠ ' + josa(g.boss, '이', '가') + ' 길을 막아선다!');
    } else if (!s.offline && (s.runKills || 0) >= MUTANT_AFTER && Math.random() < RARE.rate) { // 변이도 이번 생 5마리 뒤부터(첫 판이 변이에 끊기지 않게)
      const lv = foeLv(s, g), sc = 1 + 0.03 * (lv - 1), mu = MUTANTS[g.id] || MUTANTS.slime, hard = rareHard(s), hp = Math.round(g.hp * (mu.mhp || RARE.hp) * sc * hard);
      s.rare = { name: mu.n, hp, max: hp, atk: g.atk * (mu.matk || RARE.atk) * sc * hard, exp: RARE.exp, lv: lv + g.rec - 1, sc };
      s.mhp = hp; say(s, '⚠ 불길한 기운… ' + josa(s.rare.name, '이', '가') + ' 나타났다!');
    } else {
      const r = Math.random(), n = Math.min(packCap(s), r < 0.35 ? 1 : r < 0.6 ? 2 : r < 0.85 ? 3 : 4); // 한 번에 1~4마리(무리면 앞 한 마리와 싸우고 뒤는 옆에서 거든다)
      const base = foeLv(s, g), pw = n > 1 ? PACK_WEAK : 1, mk = (back = false) => { const r = Math.random(), lv = Math.max(1, base + (r < 0.25 ? -1 : r > 0.75 ? 1 : 0)); return Object.assign(mkFoe(g, pw * foeScale(lv), back), { lv: lv + g.rec - 1 }); }; // 화면에 보이는 레벨은 사냥터 추천 레벨에서 시작(강함은 탐험도 기준 그대로, 10-30) // 무리는 한 마리씩이 조금 약하다. 적마다 레벨이 기준 ±1로 흔들린다(10-30 사용자: 변동성)
      s.foe = mk(); s.mhp = s.foe.hp; for (let i = 1; i < n; i++) s.pack.push(mk());
      if (n >= 3 && BACKS[g.id] && Math.random() < 0.4) { s.pack[s.pack.length - 1] = mk(true); }
      say(s, '▸ ' + fill(pick(NARR.appear[g.id] || ['{m이} 나타났다.'], 'ap' + g.id), s.foe.n));
    }
    if (!s.rare && !entering) terrain(s, g);
    if (!s.rare && s.foe) normFoes(s);
    rollIntent(s);
    initiative(s, g, entering);
  }
  // 지형 사건: 새 적이 나올 때 가끔 일어난다. 덫·함정은 체력을 깎고 적을 불러 모으고, 쉼터는 체력을 채운다. 지형 이해도가 높으면 함정은 피하고 쉼터는 잘 찾는다
  const EVENTS = {
    slime: [
      { w: 3, trap: 1, hurt: 0.06, more: 1, t: '끈적한 점액 늪에 발이 빠졌다. 허우적대는 사이 슬라임이 솟아오른다!' },
      { w: 3, trap: 1, hurt: 0.1, t: '풀숲 속 산성 웅덩이를 밟았다. 신발이 치익 녹아내린다!' }],
    goblin: [
      { w: 4, trap: 1, hurt: 0.12, more: 2, t: '고블린의 조악한 덫을 밟았다! 발목이 꺾이고, 요란한 소리에 놈들이 몰려온다!' },
      { w: 3, trap: 1, hurt: 0.1, t: '나뭇가지에 묶인 줄을 건드렸다. 통나무가 옆구리를 후려친다!' }],
    skeleton: [
      { w: 3, trap: 1, hurt: 0.08, more: 1, t: '무너진 무덤 틈에서 차가운 손이 발목을 움켜쥔다!' },
      { w: 3, trap: 1, hurt: 0.1, t: '짙은 안개가 피어오르며 한기가 뼛속까지 스민다!' }],
    lava: [
      { w: 3, trap: 1, hurt: 0.12, t: '발밑 바위가 쩍 갈라지며 열기가 치솟는다!' },
      { w: 3, trap: 1, hurt: 0.08, more: 1, t: '용암이 터져 오르며 불똥이 튄다. 열기에 놈들이 깨어나 몰려온다!' }],
  };
  // 쉼터: 길을 가다 가끔 만나는 샘·성배. 체력을 채우고 병을 씻어 내고 얇은 보호막을 준다. 적과 한꺼번에 나오지 않고 이 걸음은 쉼터 하나만 나온다
  const SHELTERS = {
    slime: ['풀숲 사이로 맑은 샘이 졸졸 솟는다. 한 모금 마시니 속이 개운해진다.', '이끼 낀 바위틈에서 샘물이 솟는다. 손을 담그니 몸이 가벼워진다.'],
    goblin: ['숲 한가운데 맑은 샘이 고여 있다. 목을 축이니 기운이 돈다.', '나무뿌리 사이에서 샘물이 솟는다. 상처가 씻겨 나간다.'],
    skeleton: ['부서진 제단 위에 낡은 성배가 놓여 있다. 고인 물을 마시니 한기가 가신다.', '무너진 예배당 구석에 성수가 고여 있다. 몸이 맑아진다.'],
    lava: ['서늘한 지하수가 고인 바위틈을 찾았다. 열기가 식고 숨이 트인다.', '식은 바위 사이로 맑은 물이 솟는다. 타는 듯한 몸이 가라앉는다.'],
  };
  const SHELTER_RATE = 0.05, SHIELD_CAP = 0.25;
  function addShield(s, pct) { const b = s.shield || 0; s.shield = Math.min(Math.round(maxHp(s) * SHIELD_CAP), b + Math.round(maxHp(s) * pct)); return Math.round(s.shield - b); }
  function soak(s, d) { d = Math.round(d); const a = Math.min(s.shield || 0, d); s.shield = (s.shield || 0) - a; if (s.shield < 0.5) s.shield = 0; return d - a; } // 보호막이 먼저 맞고 남은 만큼만 체력이 깎인다
  function shelter(s) { // true면 이번 걸음은 쉼터(적 없음)
    const g = gOf(s.ground), f = Math.min(1, ((s.ex || {})[g.id] || 0) / 100);
    if (Math.random() >= SHELTER_RATE * (1 + f) * (s.sick ? 3 : 1)) return false;
    const h0 = s.hp; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * 0.3)); addShield(s, 0.1); s.sick = null;
    const tx = pick(SHELTERS[g.id] || SHELTERS.slime, 'sh' + g.id);
    say(s, '💧 ' + tx); say(s, s.hp > h0 ? '💚 체력 +' + Math.round(s.hp - h0) + ' 회복' : '💚 체력은 이미 가득 차 있다');
    if (!s.manual) return false;
    s.after = { kills: 0, exp: 0, gear: [], note: '', spot: tx }; s.rare = null; s.foe = null; s.pack = []; s.pend = null; s.mhp = 0; s.fightN = 0; s.fightExp = 0; s.fightGear = null; s.fightNote = '';
    return true;
  }
  const EVENT_RATE = 0.14, LUCKY_RATE = 0.08;
  const LUCKY = {
    slime: ['쓰러진 자리에 약초가 돋아 있었다. 씹어 삼키니 몸이 가벼워진다.', '풀잎에 맺힌 이슬을 핥아 목을 축였다.'],
    goblin: ['고블린의 허리춤에서 물약병이 굴러떨어졌다. 한 모금 마시니 기운이 돈다.', '놈이 챙겨 둔 마른 고기를 입에 넣었다. 든든하다.'],
    skeleton: ['해골의 품에서 오래된 성수병이 나왔다. 상처가 가라앉는다.', '비석 아래 핀 하얀 꽃의 향기가 몸을 풀어 준다.'],
    lava: ['식은 바위틈에서 서늘한 물이 솟는다. 열기가 가신다.', '용암 석 사이에서 붉은 열매를 주워 먹었다. 기운이 솟는다.'],
  };
  function terrain(s, g) {
    if (Math.random() >= EVENT_RATE) return;
    const f = Math.min(1, (s.ex[g.id] || 0) / 100), L = (EVENTS[g.id] || EVENTS.slime).map(e => ({ e, w: e.w * (e.trap ? 1 - 0.7 * f : 1 + f) }));
    let r = Math.random() * L.reduce((a, x) => a + x.w, 0), ev = L[0].e;
    for (const x of L) { if ((r -= x.w) < 0) { ev = x.e; break; } }
    s.hp = Math.max(1, s.hp - soak(s, maxHp(s) * ev.hurt)); say(s, '⚠ ' + ev.t + ' (-' + Math.round(ev.hurt * 100) + '%)');
    const baseLv = foeLv(s, g);
    let add = 0; while (ev.more && add < ev.more && s.pack.length < packCap(s) - 1) { s.pack.push(Object.assign(mkFoe(g, PACK_WEAK * foeScale(baseLv)), { lv: baseLv + g.rec - 1 })); add++; }
    if (add) say(s, '▸ 적이 ' + (add > 1 ? add + '마리' : '한 마리') + ' 더 합세했다! (모두 ' + (s.pack.length + 1) + '마리)'); // 실제 늘어난 수·전체 수로 쓴다
  }
  // 누가 먼저 움직이나: 처음 가는 곳일수록 기습당하기 쉽고, 지형을 알수록 우리가 기습한다. 기습이 아니면 속도(내 회피 vs 적 사냥터 속도)가 가른다
  const SKILL_TXT = { '연타': ['칼끝을 연달아 꽂았다', '숨 쉴 틈 없이 두 번 휘둘렀다', '손목을 비틀어 곧장 한 번 더 쳤다'], '급소 노리기': ['숨을 죽이고 급소를 겨눴다', '허점을 정확히 파고들었다', '가장 약한 곳만 노려 찔렀다'] }; // 스킬 이름 옆에 붙는 한마디
  const AMB_JOIN = 0.35; // 기습당한 첫 차례에 앞 놈 말고 나머지 적이 합세할 확률(나머지는 쉰다)
  const SPD = { slime: 0.65, goblin: 1.15, skeleton: 0.9, lava: 0.75 };
  function initiative(s, g, entering) {
    s.amb = 0; const f = Math.min(1, (s.ex[g.id] || 0) / 100), r = Math.random(), mon = foeOf(s, g).n;
    const mine = 0.04 + 0.22 * f + rv(s, 'scout_step', 1) / 100, theirs = 0.02 + 0.14 * (1 - f);
    const first = amb => { rollIntent(s, true); s.pend = { act: ACTIONS.attack, taken: 1, manual: s.manual, amb }; };
    if (r < mine) { s.amb = 1.5; say(s, '👁 ' + fill(pick(g.id === 'slime' ? NARR.ambushSlime : NARR.ambush, 'am'), mon)); }
    else if (entering) return;
    else if (r < mine + theirs) { first(1.4); say(s, '❗ ' + fill(pick(NARR.ambushed, 'ad'), mon)); }
    else if (Math.random() >= Math.min(0.85, Math.max(0.15, 0.5 + (1 + dodgeOf(s) - (SPD[g.id] || 1)) * 0.8))) { first(1); say(s, '⚡ ' + fill(pick(NARR.quick, 'qk'), mon)); }
  }
  function startRun(s) {
    s.after = null; s.queued = null; s.restCd = 0; s.daze = null; s.equip = emptySlots(); s.loot = []; s.shield = 0; s.ex = {}; s.spotAt = {}; s.bossDown = {}; s.sick = null; s.gold = 0; s.mats = {}; s.ache = 0; s.rip = 0; s.rare = null; s.bossWait = {};
    s.runes = []; s.runeQueue = 0; s.runePicks = []; s.runeLvs = {}; s.runeG = {}; s.runePickG = {}; s.runeHint = null; s.bossAt = {}; s.encounters = []; s.encMark = {}; s.bless = 0; s.counterStreak = 0; s.counterSoul = false; s.oath = 0; s.oathOffer = null; s.foeBurn = 0; s.hitCount = 0; s.ironUsed = false; s.firstAtk = false; s.ember = 0; s.stance = 'bal';
    if (s.nextGold) { s.gold = s.nextGold; say(s, '💰 지난 생의 전리품 ' + s.nextGold + 'G가 주머니에 남아 있다.'); s.nextGold = 0; }
    s.L = 1; s.exp = 0; s.cd = 0; s.cds = {}; s.hp = maxHp(s); s.idle = 0; s.acts = 0; s.runKills = 0; s.runFled = 0; if (s.ground) spawn(s, true); else s.mhp = 0;
  }
  function checkAch(s) {
    for (const a of ACH) if (!s.ach[a.id] && a.test(s)) { s.ach[a.id] = true; say(s, '🏆 업적: ' + a.name); }
  }
  function touch(s) { s.idle = 0; }
  // 사냥터에 나가 있는 동안엔 못 바꾼다. 마을로 돌아가면(leave) 다시 고른다
  // 사냥터 안에서 다른 사냥터로 바로 옮기기(마을을 거치지 않음). 변이가 앞을 막으면 못 감
  function moveGround(s, id) {
    if (!s.ground || s.ground === id) return false;
    if (s.rare && !s.after) { say(s, '변이 몬스터가 앞을 막고 있어 옮길 수 없다!'); return false; }
    if (!s.after) { s.queued = { ground: id }; say(s, '싸움이 끝나면 ' + ro(gOf(id).name) + ' 이동하기로 했다.'); return false; }
    return moveNow(s, id);
  }
  function moveNow(s, id) {
    s.queued = null; s.after = null; touch(s); s.ground = id; say(s, '→ ' + ro(gOf(id).name) + ' 이동'); spawn(s, true); checkAch(s); return true;
  }
  function pickGround(s, id) {
    if (s.ground) return false;
    touch(s);
    s.tapCount = s.tapGround === id ? s.tapCount + 1 : 1; s.tapGround = id;
    if (s.tapCount >= 50) s.flags.tap50 = true;
    s.ground = id; s.log = []; say(s, '→ ' + ro(gOf(id).name) + ' 이동'); if (!s.bossDown[id] && LORE[id]) say(s, '📜 ' + LORE[id]); const fm = famil(s, gOf(id)); if (fm > 1.05 && (s.ex[id] || 0) < 100) say(s, '왠지 익숙한 길이다. 좀 더 빨리 갈 수 있을 것 같다.'); // 환생 기억 컨셉 아님 — 배수 숫자 안 보임 spawn(s, true);
    checkAch(s);
  }
  // 마을로 돌아감: 사냥터를 벗어나 쉬고 다시 고른다. 변이가 막고 있으면 못 나감(도망쳐야 함)
  function leave(s) { // 싸우는 도중엔 못 간다: 누르면 '싸움이 끝나면 마을로'로 예약(다시 누르면 취소)
    if (!s.ground) return false;
    touch(s);
    if (s.rare && !s.after) { say(s, '변이 몬스터가 앞을 막고 있어 돌아갈 수 없다!'); return false; }
    if (!s.after) { s.queued = s.queued && s.queued.leave ? null : { leave: true }; say(s, s.queued ? '싸움이 끝나면 모닥불로 돌아가기로 했다.' : '모닥불로 돌아가기를 취소했다.'); return false; }
    return leaveNow(s);
  }
  function leaveNow(s) {
    s.after = null; s.queued = null; s.fightN = 0; s.shield = 0;
    s.ground = ''; s.mhp = 0; s.pend = null; say(s, '모닥불로 돌아왔다. 체력은 그대로다 — 불 앞에서 푹 쉬거나 잠시 눈을 붙이자.' + (s.sick ? ' ' + s.sick.name + ' 기운은 약초로 다스릴 수 있다.' : ''));
    return true;
  }
  function openAch(s) { touch(s); s.peeks++; if (s.peeks >= 10) s.flags.peek10 = true; checkAch(s); }
  // 죽으면 새 캐릭터로 시작: 영혼(포인트·업적)만 이어지고 몸(레벨·경험치)은 새로 시작
  // info: { act, dmg, hpBefore, manual } — 마지막 일격과 어떻게 죽었는지(묘비에 새김)
  const RIPOSTE = 1.25, RIPOSTE_BIG = 1.55, BIG_GUARD_HEAL = 0.06, // 강한 일격(heavy·skill)을 막거나 완벽히 피하면 반격이 세지고 숨도 돌린다
     BOSS_GOLD = 30, AUTO_LOW_HP = 0.5; // 막아낸 뒤 첫 공격 ×1.5 / 주인을 잡은 생에 죽으면 다음 생 시작 골드(주인 한 마리당) / 자동이 쉬고·숨 돌리고·변이에게서 도망치는 체력 기준
  const RETIRE_KILLS = 10, RETIRE_BONUS = 1.2; // 은퇴: 이번 생 10마리 넘게 잡았으면 마을에서 스스로 끝내고 영혼 조각을 20% 더 받는다(죽을 때까지 헛행동하지 않게)
  const retireOn = info => !!(info && info.retire);
  const retirePoints = s => Math.ceil(rebirthPoints(s) * RETIRE_BONUS);
  const canRetire = s => !s.ground && !!s.name && (s.runKills || 0) >= RETIRE_KILLS;
  function retire(s) { if (!canRetire(s)) return false; rebirth(s, { retire: true }); return true; }
  function pickBodies() { // 종족은 겹쳐도 되고 특성은 서로 다르게
    const ts = Object.keys(TRAITS).sort(() => Math.random() - 0.5);
    return [0, 1, 2].map(i => ({ race: rollRace(), trait: ts[i] }));
  }
  function rebirth(s, info) {
    info = info || {};
    if (s.L === 1 && !info.retire) s.flags.lv1death = true;
    const gain = retireOn(info) ? retirePoints(s) : rebirthPoints(s); s.rp += gain; s.rebirths++;
    say(s, info.retire ? '🏁 은퇴했다. 영혼은 이어진다. 영혼 조각 +' + gain : '☠ 죽었다. 영혼은 이어진다. 영혼 조각 +' + gain);
    const g = gOf(s.ground) || {};
    const how = !info.act ? '' : !info.manual ? '자동 사냥 중에' : info.act.reset ? '도망치다 실패해서' : info.act.name + '하다가';
    const grave = { n: s.rebirths, name: s.name || '무명', race: (RACES[s.race] || {}).n || '', L: s.L, ground: g.name || '', by: info.retire ? '' : foeOf(s, g).n, rare: !!s.rare, retire: !!info.retire, how, dmg: Math.round(info.dmg || 0), hpBefore: Math.round(info.hpBefore || 0), kills: s.runKills, acts: s.acts, fled: s.runFled, gain, lines: s.log.slice(-6), seen: false };
    s.graves.push(grave); if (s.graves.length > 100) s.graves.shift();
    s.lastDeath = grave; s.heirs = Object.values(s.equip || {}).filter(Boolean); // 입고 있던 장비 중 하나는 다음 몸으로 가져갈 수 있다(묘비 카드에서 고른다)
    s.nextGold = BOSS_GOLD * Object.keys(s.bossDown || {}).length; // 주인을 잡은 생이면 전리품을 다음 생에 남긴다
    s.name = ''; s.ground = ''; // 새 캐릭터는 마을에서 이름을 새로 짓고 시작
    s.race = ''; s.trait = ''; s.bodyPicks = pickBodies(); // 다음 몸은 후보 셋 중에서 chooseBody로 고른다(은퇴도 같음)
    startRun(s); checkAch(s);
  }
  const NAMES = ['아르윈', '세라', '롤프', '미라', '가렌', '이리스', '토린', '벨라', '칼렙', '네로', '리나', '오스카', '엘빈', '루네', '제이든', '실비아',
    '라이언', '카시안', '엘레나', '다미안', '유리', '아델', '레온', '시엘', '노아', '아리아', '케이든', '로웬', '나디아', '하르트', '페이', '이든', '마르코', '리안', '소피아', '테오', '라일라', '바르', '에르나', '크라운',
    '글렌', '디아나', '헥터', '이사벨', '조슈아', '카일', '릴리안', '모건', '니나', '오르핀', '파블로', '렉스', '세이지', '타냐', '울프', '벨루', '율리안', '자일', '아스터', '브람']; // 판타지풍 일반 이름만(실제 사람·반려동물 이름 금지)
  // 이름 목록에 더해, 음절을 섞어 새 이름도 만든다(엘란·카르스처럼 판타지 느낌)
  const SYL = { a: ['아', '엘', '카', '레', '시', '라', '토', '미', '노', '베', '유', '이', '오', '가', '하', '세', '다', '루', '마', '제', '키', '로'], b: ['르', '란', '벨', '린', '리', '넬', '돈', '렌', '스', '딘', '윈', '칸', '로', '나', '라', '안', '샤', '엔', '람', '론', '미', '타'], c: ['', '', '', '', '', '스', '온', '드'] };
  const pickOf = arr => arr[Math.floor(Math.random() * arr.length)];
  const randomName = () => Math.random() < 0.5 ? pickOf(NAMES) : pickOf(SYL.a) + pickOf(SYL.b) + pickOf(SYL.c);
  function setName(s, raw) {
    let n = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 8);
    if (!n) { n = '무명'; s.flags.noname = true; }
    if (s.lastDeath && s.lastDeath.name === n) s.flags.samename = true;
    if (n.includes('슬라임')) s.flags.slimename = true;
    s.name = n; say(s, '【' + n + '】 ' + ((RACES[s.race] || {}).n || '') + '의 몸으로 눈을 떴다.'); checkAch(s);
  }
  function buy(s, k) {
    touch(s); const c = upgCost(s.upg[k]);
    if (s.rp < c) return false; s.rp -= c; s.upg[k]++; s.hp = Math.min(s.hp, maxHp(s)); return true;
  }
  // 1초에 한 번
  const TICK = 1.7; // 자동 사냥에서 한 번 교환에 걸리는 초 (1초는 너무 빠르고 3초는 느리다는 사용자 의견)
  const ENEMY_T = 0.7; // 내 행동 뒤 적 게이지가 차오르는 초(그다음 적이 행동). 자동은 내 차례 1초 + 적 0.7초 = 한 교환 1.7초(10-30 사용자: 적 대기시간이 너무 길다)
  const PLAYER_T = 1.0;
  const ACT_CD = 1; // 직접 선택은 초당 1번까지(자동은 3초에 1번 → 직접이 3배 빠름)
  const SMASH_MISS = 0.2; // 강한 공격은 그만큼 크게 휘두르므로 빗나가기 쉽다(평균은 약공격보다 못하게)
  const MANUAL_EXP = 1.5; // 직접 고르며 싸우면 경험치 보너스(임시)
  // 직접 고르는 행동: dmg=내가 주는 피해 배율, taken=받는 피해 배율, heal=최대체력 비율 회복
  const ACTIONS = {
    attack: { name: '공격', desc: '보통 공격', dmg: 1, taken: 1, heal: 0 },
    smash: { name: '강공격', desc: '묵직하지만 가끔 빗나간다', dmg: 1.7, taken: 1.5, heal: 0 },
    flurry: { name: '연타', desc: '연달아 두 번 친다', dmg: 1.5, hits: 2, taken: 1, heal: 0, skill: true, cd: 3 },
    aim: { name: '급소 노리기', desc: '반드시 맞고 반드시 치명타', dmg: 1.0, taken: 1.15, heal: 0, skill: true, cd: 4, sure: true },
    breath: { name: '숨 돌리기', desc: '숨을 고른다', dmg: 0, taken: 0.7, heal: 0.15, skill: true, cd: 4 },
    guard: { name: '막기', desc: '웅크려 버틴다', dmg: 0, taken: 0.4, heal: 0.03 },
    evade: { name: '회피', desc: '몸을 날려 피한다', dmg: 0, taken: 1, heal: 0 },
    retreat: { name: '도망친다', desc: '도망친다', dmg: 0, taken: 0, heal: 0, reset: true },
  };
  // 주인(보스) 한 방 상한(최대 체력의 34% — 원콤 방지) + 체력 50% 이하 격노(2페이즈: 공격 강화 + 즉시 강한 일격 예고)
  const BOSS_HIT_CAP = 0.34;
  function capBossDmg(s, foe, dmg) {
    if (!s.rare || !s.rare.boss || dmg <= 0) return dmg;
    return Math.min(dmg, Math.max(1, Math.round(foe.max * BOSS_HIT_CAP)));
  }
  function checkBossPhase2(s, immediate) {
    if (!s.rare || !s.rare.boss || s.rare.p2 || s.mhp <= 0 || s.mhp > s.rare.max * 0.5) return;
    s.rare.p2 = true;
    s.rare.atk = Math.round(s.rare.atk * 1.15 * 10) / 10;
    if (immediate) {
      const hv = movesOf(s).find(m => m.cls === 'heavy');
      if (hv) { s.mv = hv.id; s.intent = 'heavy'; s.mvi = 0; }
    } else {
      s.rare.p2Queue = true;
    }
    say(s, '🔥 ' + josa(s.rare.name, '이', '가') + ' 거칠게 포효하며 광폭화했다! (공격 강화 · 강한 일격 예고!)');
  }

  // 적 처치 정산 공통(일반 턴·불씨 탭·잿불 폭발에서 공유)
  function applyKill(s, g, foe, mon, manual, mineLog, ev, actForPend) {
    const wasRare = !!s.rare, wasBoss = wasRare && !!s.rare.boss; ev.kill = true; ev.rare = wasRare; ensure(s);
    s.runKills++; if (s.ache > 0 && --s.ache <= 0) say(s, '몸살이 좀 풀렸다.');
    if (hasRune(s, 'toxic_spread') && s.pack && s.pack.length) { const pd = Math.max(1, Math.round(atkOf(s) * rv(s, 'toxic_spread', 2) / 100)); s.pack.forEach(m => { m.hp = Math.max(1, m.hp - pd); }); say(s, '🧪 부식이 터져 뒤쪽 무리에게 번졌다! (-' + pd + ')'); }
    if (wasBoss) {
      const bRp = Math.round(2 * (1 + (s.oath || 0) * 0.35));
      const firstClear = !s.cleared[g.id]; s.bossDown[g.id] = true; s.cleared[g.id] = (s.cleared[g.id] || 0) + 1; s.rp += bRp;
      if (mineLog) say(s, '¶' + mineLog); say(s, '‼ ' + josa(s.rare.name, '이', '가') + ' 쓰러졌다! 이 일대는 이제 네 것이다. (영혼 조각 +' + bRp + ')');
      { const nx = GROUNDS[GROUNDS.indexOf(g) + 1]; say(s, nx ? '🕯 주인이 쥐고 있던 꺼진 등불에 잿불을 옮겨 붙였다. ' + nx.name + '로 가는 길의 안개가 걷힌다.' : '🕯 첫 불씨가 다시 네 잿불 속으로 돌아왔다. 모든 길의 등불이 한꺼번에 타오른다.'); }
      if (!s.offline) {
        if (firstClear) { const k = clearedN(s), nr = Object.keys(RUNES).filter(id => runeAt(id) === k).length, ne = Object.keys(ENC_OPEN).filter(id => ENC_OPEN[id] === k).length; if (nr + ne) say(s, '🔥 영혼에 새 기억이 열렸다 — 이제 각인 ' + nr + '종' + (ne ? ' · 길목 조우 ' + ne + '종' : '') + '이 나올 수 있다.'); }
        grantRuneDraft(s, s.rare.name + ' 격파', g.id);
        const giNow = GROUNDS.indexOf(g), nextG = GROUNDS[giNow + 1];
        if (nextG) s.oathOffer = { boss: s.rare.name, nextId: nextG.id, nextName: nextG.name };
      }
    }
    else if (wasRare) { s.flags.rarekill = true; if (mineLog) say(s, '¶' + mineLog); say(s, '‼ ' + fill(pick(NARR.kill[g.id] || NARR.kill.slime, 'kr'), s.rare.name) + '!'); }
    else { s.kills[g.id]++; if (mineLog) say(s, '¶' + mineLog); say(s, '✔ ' + fill(pick(NARR.kill[g.id] || NARR.kill.slime, 'k' + g.id), mon)); dropByp(s, g, mineLog || ''); }
    const f = Math.max(0.3, Math.min(1, 1 - (s.L - g.rec) * 0.06));
    const stExp = !manual && (!s.stance || s.stance === 'bal') ? 1.15 : 1;
    const gx = foe.exp * f * (mult(s, 'exp') + gear(s, 'exp')) * stExp * (manual ? MANUAL_EXP : 1) * (1 + (s.oath || 0) * 0.35) * (wasRare ? (s.rare.exp || 30) : 1);
    s.fightExp = (s.fightExp || 0) + gx;
    const gi = GROUNDS.indexOf(g);
    s.fightKills = (s.fightKills || 0) + 1;
    if (wasRare || !(s.pack && s.pack.length)) {
      const q0 = s.logSeq, nk = s.fightKills;
      for (let i = 0; i < nk; i++) dropGear(s, gi, { manual });
      s.fightKills = 0; s.fightN = nk;
      if (wasBoss) dropGear(s, gi, { force: true, gi: Math.min(3, gi + 1), boost: 8, fix: BOSS_GEAR[g.id] });
      else if (wasRare) dropGear(s, gi, { force: true, boost: 4 });
      const nn = Math.min(s.log.length, s.logSeq - q0); s.fightGear = nn > 0 ? s.log.slice(-nn) : [];
    }
    if (!(s.pack && s.pack.length) && Math.random() < LUCKY_RATE) { const lk = LUCKY[g.id] || LUCKY.slime; const h0 = s.hp; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * (0.15 + Math.random() * 0.15))); addShield(s, 0.08); s.fightNote = pick(lk, 'lk'); say(s, '🍀 ' + s.fightNote + (s.hp > h0 ? ' (체력 +' + Math.round(s.hp - h0) + ')' : '')); }
    if (!wasRare && s.pack && s.pack.length) {
      s.foe = s.pack.shift(); normFoes(s); s.buffT = 0; rollIntent(s);
      if (s.foe.cls === 'back') say(s, '🔮 ' + fill('{m이} 더는 숨을 곳이 없다 — 직접 덤빈다.', s.foe.n));
      say(s, '▸ ' + fill('{m이} 앞으로 나선다.', s.foe.n) + (s.pack.length ? ' (뒤에 ' + s.pack.length + '마리 더)' : ''));
      s.pend = actForPend ? { act: actForPend, taken: actForPend.taken, manual } : null;
    } else {
      s.pend = null;
      endFight(s);
    }
  }

  // 내 차례: 내 행동이 먼저 결과를 내고, 적의 반격은 s.pend에 맡겨 둔다(적 게이지가 다 차면 enemyPhase)
  function playerPhase(s, act, manual) {
    const g = gOf(s.ground);
    if (s.hp <= 0) s.hp = maxHp(s);
    let taken = act.taken; s.acts++; s.pend = null;
    if (act.reset) { // 도망: 70%만 성공하고 실패하면 한 대 맞는다. 체력은 회복되지 않는다(연타로 피를 채우는 꼼수 방지)
      if (Math.random() < 0.7 + tb(s, 'flee')) { say(s, '🏃 ' + (s.rare ? '간신히 도망쳤다.' : '재빨리 몸을 빼 도망쳤다.')); s.runFled++; fledAway(s); return; }
      else { say(s, '도망치지 못했다!'); taken = 1; }
    }
    const foe = foeOf(s, g), mon = foe.n;
    const rip = act.dmg > 0 && s.rip, ripLv = rip ? s.rip : 0;
    const ripMul = ripLv >= 4 ? 2.1 : ripLv === 3 ? 1.8 : ripLv === 2 ? RIPOSTE_BIG : RIPOSTE;
    const ripCrit = ripLv >= 3;
    if (rip) { s.rip = 0; say(s, ripLv >= 3 ? '💥 연쇄 받아치기 반격! 확정 치명타가 작렬한다!' : ripLv === 2 ? '💢 일격을 받아낸 틈을 놓치지 않고 크게 되받아친다!' : '⚔ 받아낸 기세를 실어 반격한다!'); } // 막은 뒤 첫 공격은 더 세다
    const twinBonus = act.dmg > 0 && s.firstAtk && hasRune(s, 'ambush_twin') ? 1 : 0;
    if (act.dmg > 0) s.firstAtk = false;
    const nh = (act.hits || 1) + twinBonus, amb = s.amb; s.amb = 0; // 기습 +50% · 메아리치는 검 첫 공격 2연타
    const fx = fxOf(s);
    const parts = []; let crit = false, missed = act.dmg > 0; // 연타는 정말 여러 번 친다(한 번씩 따로 명중·치명타)
    for (let h = 0; h < nh; h++) {
      // 기습·반격 보너스는 합산 적용해 스킬×반격×치명타 곱연산 폭주(150+ 과잉딜) 방지
      const baseMul = act.dmg / (act.hits || 1);
      const addMul = (h === 0 && act.dmg > 0) ? ((amb ? amb - 1 : 0) + (rip ? ripMul - 1 : 0)) : 0;
      let d = atkOf(s) * (baseMul + addMul) * (0.85 + Math.random() * 0.3), c = false, m = false; // 내 공격도 매번 ±15%
      if (twinBonus && h === nh - 1) d *= rv(s, 'ambush_twin') / 100; // 메아리치는 검 추가 타격은 65% 위력
      if (act.dmg > 0 && (act.sure || (ripCrit && h === 0) || Math.random() < critOf(s))) { d *= CRIT_MULT; c = true; }
      const missP = (act.sure || (ripCrit && h === 0)) ? 0 : 1 - (1 - (s.daze ? DAZE_MISS : 0)) * (1 - (act === ACTIONS.smash ? SMASH_MISS : 0)); m = act.dmg > 0 && Math.random() < missP; if (m) { d = 0; c = false; } // 혼란·실명 중엔 가끔 빗나간다
      if (!act.reset) {
        d += (act.dmg > 0 && !m ? (fx.fire || 0) + (fx.spark || 0) : 0) + (h === 0 ? (fx.poison || 0) + (hasRune(s, 'toxic_spread') ? Math.max(1, Math.round(atkOf(s) * rv(s, 'toxic_spread') / 100)) : 0) : 0);
      }
      d = d > 0 ? Math.max(1, Math.round(d)) : 0;
      parts.push({ d, c }); if (c) crit = true; if (!m) missed = false;
    }
    let dealt = parts.reduce((a, p) => a + p.d, 0);
    if (act.dmg > 0 && s.bless > 0) s.bless--;
    // 각인·속성 특수 효과 발동 (발화 폭발 · 연쇄 번개 · 흡혈)
    let igniteDmg = 0, sparkDmg = 0, vampHeal = 0;
    if (act.dmg > 0 && !missed && dealt > 0) {
      s.hitCount = (s.hitCount || 0) + 1;
      if (!s.manual && !s.offline) s.ember = Math.min(100, (s.ember || 0) + 12);
      if (hasRune(s, 'ember_edge')) {
        s.foeBurn = (s.foeBurn || 0) + 1;
        if (s.foeBurn >= 3) {
          s.foeBurn = 0;
          igniteDmg = Math.max(2, Math.round(atkOf(s) * rv(s, 'ember_edge')));
          dealt += igniteDmg;
        }
      }
      if ((hasRune(s, 'chain_spark') && (crit || s.hitCount % 3 === 0)) || (fx.spark && s.pack && s.pack.length)) {
        sparkDmg = hasRune(s, 'chain_spark') && (crit || s.hitCount % 3 === 0) ? Math.max(2, Math.round(atkOf(s) * rv(s, 'chain_spark'))) : Math.max(1, Math.round((fx.spark || 0) * 0.7));
        if (hasRune(s, 'chain_spark') && (crit || s.hitCount % 3 === 0)) dealt += sparkDmg;
        if (s.pack && s.pack.length) {
          const z = Math.max(1, Math.round(sparkDmg * 0.45));
          s.pack.forEach(m => { m.hp = Math.max(1, m.hp - z); });
        }
      }
      if (hasRune(s, 'bloodlust') || fx.vamp) {
        const gain = Math.max(1, Math.round(dealt * rv(s, 'bloodlust') / 100 + (fx.vamp || 0)));
        const mx = maxHp(s), realH = Math.min(Math.max(0, mx - s.hp), gain);
        s.hp += realH; vampHeal = realH;
      }
    }
    const mmax = foe.max;
    dealt = capBossDmg(s, foe, dealt);
    const ratio = dealt / mmax;
    const hk = crit ? 'crit' : act === ACTIONS.smash ? 'smash' : ratio < 0.35 ? 'weak' : ratio < 0.8 ? 'mid' : 'strong';
    const mine = missed ? (s.daze ? DAZES[s.daze.k].ico + ' ' + DAZES[s.daze.k].miss : '💨 ' + pick(['큰 동작이 허공을 갈랐다.', '힘이 너무 들어가 빗나갔다.'], 'sm')) : act.dmg > 0 ? (crit ? '💥 ' : '⚔ ') + fill(pick(hitSet(s, g)[hk] || NARR.hit[hk], 'hit' + hk + g.id + narrKind(s)), mon) + '\n' + parts.map(p => p.d > 0 ? '' + p.d : '빗나감').join('\n') : act.reset ? '' : act.heal ? '💨 ' + pick(NARR.breath, 'breath') : '🛡 ' + pick(NARR.guard, 'guard'); // 숨 돌리기는 막기 문구가 아니라 숨 고르는 문구
    const mineLog = act.skill && act.dmg > 0 && !missed ? (crit ? '💥 ' : '⚔ ') + act.name + '!' + ((SKILL_TXT[act.name] || []).length ? ' ' + pick(SKILL_TXT[act.name], 'skt' + act.name) : '') + '\n' + parts.map(p => p.d <= 0 ? '빗나감' : act.hits ? (p.c ? '크리티컬! ' : '') + p.d : '' + p.d).join('\n') : mine; // 스킬은 이름 한 줄 + 타격마다 숫자 한 줄씩(연타는 '3 / 크리티컬! 8')
    const wasFull = s.mhp >= mmax - 0.5; s.mhp -= dealt; // 멀쩡한 적을 한 방에 쓰러뜨렸는지(소리가 달라진다)
    const ev = s.ev = { n: ((s.ev && s.ev.n) || 0) + 1, side: 'me', mon: g.id, w: weaponKind(s), guard: act === ACTIONS.guard, breath: !!act.heal, fire: !!(fx.fire || igniteDmg), poison: !!(fx.poison || hasRune(s, 'toxic_spread')), spark: !!sparkDmg, vamp: vampHeal, ignite: igniteDmg, ripBig: ripLv >= 2, smash: act === ACTIONS.smash, aim: !!act.sure, hits: nh > 1 ? parts : null, one: wasFull && s.mhp <= 0 && act.dmg > 0, dealt: act.dmg > 0 ? Math.round(dealt) : 0, miss: missed, crit, kill: false, took: 0, dodged: false, heavy: false, dead: false }; // 화면 효과용(숫자 띄우기·소리)
    if (act.heal) s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * act.heal));
    if (igniteDmg > 0) say(s, '☄ 발화 폭발!! 불씨가 한꺼번에 터졌다! (적 -' + igniteDmg + ')');
    if (sparkDmg > 0 && hasRune(s, 'chain_spark') && (crit || s.hitCount % 3 === 0)) say(s, '⚡ 벼락의 낙인! 벼락이 적과 무리를 꿰뚫었다! (적 -' + sparkDmg + ')');
    if (s.mhp <= 0) {
      applyKill(s, g, foe, mon, manual, mineLog, ev, act);
    } else {
      if (mine) say(s, '¶' + mineLog); // ¶는 새 차례의 시작 표시(화면에선 단락 띄우기로 바뀌고 글자는 안 보인다)
      checkBossPhase2(s);
      if (taken > 0 || !act.reset) s.pend = { act, taken, manual }; // 도망 안 한 모든 행동 뒤엔 적 차례
      else rollIntent(s);
    }
    checkAch(s);
  }
  // 회피: 완벽히 피함 / 비껴 맞음(절반) / 실패(그대로). 민첩(장비 회피율)이 높을수록 잘 피한다
  const evadeRoll = s => { const dg = dodgeOf(s), r = Math.random(), pP = 0.3 + dg * 0.5, pG = 0.2 + dg * 0.2; return r < pP ? 'perfect' : r < pP + pG ? 'graze' : 'hit'; };
  // 적 차례: 예고한 행동(평범/강한 일격/숨 고르기)을 한다. 내가 죽으면 true
  function enemyPhase(s) {
    const p = s.pend; if (!p || !s.ground) { s.pend = null; return false; }
    s.pend = null;
    const g = gOf(s.ground), act = p.act, mv = curMove(s), taken = p.taken * mv.dmg * (p.amb || 1);
    const foe = foeOf(s, g), mon = foe.n, wasSick = !!s.sick;
    const ev = s.ev = { n: ((s.ev && s.ev.n) || 0) + 1, side: 'foe', mon: g.id, armor: armorKind(s), blocked: act.taken < 1 && !act.reset, dealt: 0, crit: false, kill: false, took: 0, dodged: false, heavy: mv.cls === 'heavy', dead: false };
    const die = (dmg, hpBefore) => {
      if (hasRune(s, 'iron_will') && !s.ironUsed && !s.offline) {
        s.ironUsed = true;
        s.hp = Math.max(1, Math.round(maxHp(s) * rv(s, 'iron_will') / 100));
        ev.iron = true;
        say(s, '🔥 잿불의 심장 발동! 치명상을 버티고 체력 ' + Math.round(rv(s, 'iron_will')) + '%로 일어섰다!');
        return false;
      }
      if (s.offline) { s.hp = 1; retreatHome(s); return false; } ev.dead = true; s.deaths++; s.deathsBy[g.id]++; if (s.rare) { if (!s.rare.boss) s.deathsBy.rare = (s.deathsBy.rare || 0) + 1; say(s, s.rare.name + '에게 당했다.'); } checkAch(s); rebirth(s, { act, dmg, hpBefore, manual: p.manual }); return true;
    };
    if (p.flank) { // 함께 온 적 한 마리의 차례: 한 번에 한 마리씩, 시간차를 두고 때린다
      const m = p.q[0], rest = p.q.slice(1), hpBefore = s.hp; ev.heavy = false; ev.blocked = false; ev.mon = g.id; ev.flank = s.pack.indexOf(m);
      if (m.cls === 'back') { // 주술사의 차례: 때리지 않고 무리에게 주문을 건다
        ev.cast = true;
        if (s.buffT > 0) { if (--s.buffT === 0) say(s, '✨ 주문의 기운이 흩어졌다'); } else { s.buffT = 2; say(s, '🔮 ' + fill('{m이} 뒤에서 주문을 외웠다 — 무리가 사나워진다', m.n)); }
        if (rest.length) { s.pend = { act, taken: p.taken, manual: p.manual, flank: true, q: rest }; return false; }
        rollIntent(s); checkAch(s); return false;
      }
      if (Math.random() < dodgeOf(s)) { ev.dodged = true; say(s, '🌀 ' + fill('{m의} 협공을 피했다', m.n)); }
      else {
        const guarded = act === ACTIONS.guard, evd = act === ACTIONS.evade ? evadeRoll(s) : null; if (guarded) s.rip = Math.max(s.rip || 0, 1); // 막으면 옆·뒤에서 오는 공격도 똑같이 막는다(운 없이 늘 같은 비율), 회피는 공격마다 따로 굴린다
        if (evd === 'perfect') { ev.perfect = true; ev.evade = true; say(s, '🌀 ✨ ' + fill(pick(NARR.dodge, 'dg'), m.n)); }
        else {
          const stTaken = !s.manual && s.stance === 'atk' ? 1.15 : !s.manual && s.stance === 'def' ? 0.80 : 1;
          const rawF = m.atk * buffOf(s) * 0.55;
          let d = Math.max(1, rawF * (0.7 + Math.random() * 0.6) * defScale(s, rawF, 0) * p.taken * stTaken);
          if (evd === 'graze') d *= 0.5; d = Math.max(1, Math.round(d));
          const hd = soak(s, d), ab = d - hd; s.hp -= hd; ev.took = Math.round(d); ev.how = 'body';
          say(s, (evd === 'graze' ? '🌀 ' + fill('{m의} 협공을 몸을 비틀어 겨우 비껴 맞았다', m.n) : (/궁수/.test(m.n) ? '🏹 ' : /정령/.test(m.n) ? '🔥 ' : '👊 ') + (evd ? '피하지 못했다! ' : '') + fill(pick(g.id === 'slime' ? NARR.flankSlime : /궁수/.test(m.n) ? NARR.flankArcher : /정령/.test(m.n) ? NARR.flankSpirit : NARR.flank, 'fl'), m.n)) + (guarded ? ' 막음' : '') + (ab > 0.5 ? ' · 🛡 보호막 -' + Math.round(ab) : '') + '\n-' + Math.round(d));
          if (s.hp > 0 && hd > 0 && g.id === 'slime' && m.role === 'glass' && (!s.sick || s.sick.t <= 4) && Math.random() < 0.4) {
            const had = !!(s.sick && s.sick.name === '독');
            s.sick = { name: '독', kind: 'poison', ico: '☣', atk: 0.94, pct: 0.025, t: 3 };
            ev.poisoned = true;
            say(s, had ? '☣ 독 슬라임의 독이 덧씌워져 기운이 더 깊어졌다!' : '☣ 독 슬라임의 보랏빛 독이 몸에 번진다! (3턴 동안 독 피해)');
          }
          if (s.hp <= 0) return die(d, hpBefore);
        }
      }
      if (rest.length) { s.pend = { act, taken: p.taken, manual: p.manual, flank: true, q: rest }; return false; }
      rollIntent(s);
      checkAch(s);
      return false;
    }
    if (taken > 0) {
      const hpBefore = s.hp, oathMul = 1 + (s.oath || 0) * 0.15, weakMul = 1 - rv(s, 'toxic_spread', 1) / 100;
      const stTaken = !s.manual && s.stance === 'atk' ? 1.15 : !s.manual && s.stance === 'def' ? 0.80 : 1;
      const rawA = (s.rare ? s.rare.atk : foe.atk * buffOf(s)) * oathMul * weakMul;
      let dmg = Math.max(1, rawA * (0.7 + Math.random() * 0.6) * defScale(s, rawA, mv.pierce) * taken * stTaken); // 비율 방어 경감 — 방어가 높아도 1뎀 고정 방지
      const dodged = Math.random() < dodgeOf(s); ev.dodged = dodged;
      const guarded = !dodged && act === ACTIONS.guard, evd = !dodged && act === ACTIONS.evade ? evadeRoll(s) : null; // 막기는 늘 같은 비율로 줄인다(운 없음)
      const big = mv.cls === 'heavy' || mv.cls === 'skill'; // 강한 일격을 막으면 반격이 더 세다
      if (guarded) { s.rip = big ? 2 : 1; if (big && !s.manual) s.counterStreak = 0; if (hasRune(s, 'thorns')) addShield(s, rv(s, 'thorns', 1) / 100); if (!s.manual && s.stance === 'def') addShield(s, 0.04); }
      if (dodged) say(s, '🌀 ' + fill(pick(NARR.dodge, 'dg'), mon));
      else if (evd === 'perfect') { ev.perfect = true; ev.evade = true; dmg = 0; if (big) s.rip = 2; say(s, '🌀 ✨ ' + fill(pick(NARR.dodge, 'dg'), mon)); }
      else {
        const part = guarded ? null : pickPart(), crit = !guarded && mv.cls !== 'heavy' && Math.random() < 0.08; // 맞은 곳에 따라 아픈 정도가 다르고, 가끔 급소를 맞는다
        if (part) dmg *= part.m; if (crit) dmg *= 1.5; if (evd === 'graze') dmg *= 0.5;
        dmg = Math.max(1, Math.round(Math.min(dmg, maxHp(s) * HIT_CAP))); ev.took = dmg; ev.ecrit = crit; // 한 방이 최대 체력의 35%를 넘지 않게(예측할 수 없는 큰 피해 방지)
        const kind = mv.kind || ''; ev.how = kind;
        const head = evd === 'graze' ? '🌀 ' + fill('{m의} 일격을 몸을 비틀어 겨우 비껴 맞았다', mon) : (HURT_ICO[kind] || '👊') + ' ' + (evd ? '피하지 못했다! ' : '') + (crit ? '💢 쾅! ' : '') + fill(mv.text, mon) + (part ? ' — ' + hurtTail(part.n, dmg / maxHp(s)) : '');
        const hd = soak(s, dmg), ab = dmg - hd;
        say(s, head + (guarded ? ' 막음' : '') + (ab > 0.5 ? ' · 🛡 보호막 -' + Math.round(ab) : '') + '\n-' + Math.round(dmg));
        s.hp -= hd;
        if (guarded && big && s.hp > 0) { s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * BIG_GUARD_HEAL)); say(s, '🛡 정면으로 받아내며 숨을 골랐다. 반격할 틈이 보인다!'); }
        // 가시 반사 (장비 thorns 또는 가시 돋친 갑옷 각인)
        const thFx = fxOf(s).thorns || 0, thRune = hasRune(s, 'thorns') ? Math.max(1, Math.round(atkOf(s) * rv(s, 'thorns') / 100)) : 0;
        const thDmg = thFx + thRune;
        if (thDmg > 0 && s.hp > 0 && s.mhp > 0) {
          s.mhp = Math.max(1, s.mhp - thDmg);
          ev.thorns = thDmg;
          say(s, '🛑 가시 반사! ' + josa(mon, '이', '가') + ' 스스로 찔렸다 (적 -' + thDmg + ')');
        }
        if (s.hp > 0 && hd > 0 && part && part.n === '머리') {
          const k = mv.kind || '', dk = DAZE[k] ? 'daze' : k === 'acid' ? 'blind' : '';
          if (dk && (crit || Math.random() < HEAD_DAZE)) { s.daze = { k: dk, t: 4 }; say(s, DAZES[dk].ico + ' ' + DAZES[dk].on + ' — 잠시 공격이 빗나가기 쉬워진다.'); }
        }
        if (mv.cd) s.cd = (s.cd || 0) + mv.cd;
        if (mv.sick && s.rare && Math.random() < mv.sick) { infect(s, g); if (g.id === 'slime') ev.poisoned = true; }
        else if (!s.rare && g.id === 'slime' && foe.role === 'glass' && hd > 0 && (!s.sick || s.sick.t <= 4) && Math.random() < (kind === 'acid' ? 0.7 : 0.45)) {
          const had = !!(s.sick && s.sick.name === '독');
          s.sick = { name: '독', kind: 'poison', ico: '☣', atk: 0.94, pct: 0.025, t: 4 };
          ev.poisoned = true;
          say(s, had ? '☣ 독 슬라임의 독이 덧씌워져 기운이 더 깊어졌다!' : '☣ 독 슬라임의 보랏빛 독이 몸에 번진다! (4턴 동안 독 피해)');
        }
        else if (kind === 'acid' && !s.sick && hd > 0 && Math.random() < ACID_ROT) { s.sick = { name: '부식', kind: 'poison', ico: '🧪', atk: 0.95, pct: 0.02, t: 3 }; ev.poisoned = true; say(s, '🧪 산성 점액이 살갗을 파고들었다 — 잠시 부식 피해가 이어진다.'); }
      }
      if (s.hp <= 0) return die(dmg, hpBefore);
      if (!s.manual && !s.offline) s.ember = Math.min(100, (s.ember || 0) + 10);
    } else say(s, '💤 ' + fill(pick(NARR.rest, 'rs'), mon));
    if (wasSick && s.sick) { // 병: 행동할 때마다 피해(죽이지는 않는다), 시간이 지나면 낫는다
      const dmg = Math.max(1, Math.round(maxHp(s) * s.sick.pct)); s.hp = Math.max(1, s.hp - dmg); ev.sick = dmg; ev.sickName = s.sick.name; // 병 피해는 일격 숫자와 따로 보여 준다(회피 표시·소리가 묻히지 않게)
      say(s, s.sick.ico + ' ' + s.sick.name + ' 기운이 몸을 갉아먹는다\n-' + dmg);
      if (--s.sick.t <= 0) { say(s, '✨ ' + s.sick.name + ' 기운이 서서히 빠져나갔다.'); s.sick = null; }
    }
    if (s.daze && --s.daze.t <= 0) { say(s, '✨ ' + DAZES[s.daze.k].off + '.'); s.daze = null; }
    if (!s.rare && s.pack && attackers(s).length && p.taken > 0) { // 함께 온 적은 앞 놈 다음에 한 마리씩 차례로 때린다(앞 놈의 절반 세기). 기습당한 첫 차례엔 앞 놈은 반드시 공격하고, 나머지는 AMB_JOIN 확률로만 합세(나머지는 쉰다)
      const all = attackers(s), q = p.amb ? all.filter(() => Math.random() < AMB_JOIN) : all;
      if (p.amb && q.length < all.length) say(s, '💤 ' + (q.length ? '일부' : '나머지') + '는 아직 자세를 잡지 못해 가만히 있다');
      if (q.length) { s.pend = { act, taken: p.taken, manual: p.manual, flank: true, q };
        checkAch(s); return false; }
    }
    rollIntent(s);
    checkAch(s);
    return false;
  }
  // 자동 사냥: 시계·타이머 없이 상태만 보고 한 걸음 판단한다(화면은 내 차례에, 시뮬은 매 호출에 부름). 자동 모드일 때만
  const danger = s => s.stopOn && s.hp < maxHp(s) * s.stopAt; // 위험하면 물러남 설정: 체력이 stopAt 미만
  // 자동의 내 행동: 태세(균형·돌격·신중)에 따라 공격/방어 비중이 달라진다
  function autoPick(s) {
    const ready = k => skillWait(s, k) <= 0, st = s.stance || 'bal';
    if (s.intent === 'heavy') return ACTIONS.guard;
    if (s.intent === 'skill' && !s.rip) {
      if (st === 'def') return ACTIONS.guard;
      if (st === 'bal' && s.hp < maxHp(s) * 0.85) return ACTIONS.guard;
      if (st === 'atk' && s.hp < maxHp(s) * 0.55) return ACTIONS.guard;
    }
    const lowHp = st === 'def' ? 0.65 : st === 'atk' ? 0.45 : AUTO_LOW_HP;
    if (s.hp < maxHp(s) * lowHp && ready('breath')) return ACTIONS.breath;
    return ready('flurry') ? ACTIONS.flurry : ready('aim') ? ACTIONS.aim : ACTIONS.attack;
  }
  const playerT = s => !s.manual && s.stance === 'atk' ? PLAYER_T * 0.85 : !s.manual && s.stance === 'def' ? PLAYER_T * 1.15 : PLAYER_T;
  // 물러나기: 마을에서 팔고·고치고·잔 뒤 같은 사냥터로 돌아와 새 적을 만난다(화면 상태 없이 게임 상태 안에서 끝낸다. 시간 비용 없음 — 골드·삭신이 벌칙)
  function retreatHome(s) {
    const id = s.ground, g = gOf(id); say(s, '체력이 위태롭다. 모닥불로 물러난다.'); bossLost(s); if (s.offline) s.offBack++;
    s.after = null; s.queued = null; s.fightN = 0; s.shield = 0; s.pend = null; s.ground = ''; s.mhp = 0; s.rare = null; s.foe = null; s.pack = [];
    ensure(s); sellMats(s); if (s.gold >= innCost(s)) inn(s); else street(s); if (s.sick && s.gold >= templeCost(s)) cure(s);
    s.ground = id; say(s, '다시 ' + ro(g.name) + '.'); spawn(s, true);
  }
  function tick(s) {
    if (!s.ground || s.manual) return;
    s.idle += TICK; if (s.idle >= 300) s.flags.idle5 = true;
    const hurt = danger(s);
    if (s.after) { if (hurt) retreatHome(s); else onward(s); return; } // 결과 화면에서 자동으로 바꿨으면 계속 나아간다
    if (s.pend) { enemyPhase(s); return; }
    if (hurt || (s.stopOn && s.rare && s.hp < maxHp(s) * AUTO_LOW_HP)) { playerPhase(s, ACTIONS.retreat, false); return; } // 실패하면 맞고, 다음 차례에 또 시도. 변이는 마을 귀환은 막아도 도망은 된다
    const a = autoPick(s); playerPhase(s, a, false); spend(s, a);
  }
  // 스킬을 쓸 수 있을 때까지 남은 횟수: 적이 건 봉쇄(s.cd)와 스킬마다의 재사용 대기 중 큰 쪽
  const skillWait = (s, key) => Math.max(s.cd || 0, (s.cds || {})[key] || 0);
  // 이번 약/강 공격이 최소 피해로도 지금 적을 쓰러뜨리나(마무리 가능 표시용 — 빗나가지만 않으면)
  const canFinish = (s, key) => !!(s.ground && s.mhp > 0 && atkOf(s) * ACTIONS[key].dmg * 0.85 >= s.mhp);
  // 직접 선택: 누를 때마다 한 번 교환
  function act(s, key) {
    if (!s.ground || !s.manual || s.pend || s.after) return; // 적 차례·싸움이 끝난 뒤엔 못 누른다
    const a = ACTIONS[key]; if (!a) return;
    if (a.skill && (skillWait(s, key) > 0)) return;
    touch(s);
    playerPhase(s, a, true); spend(s, a);
  }
  function spend(s, a) { // 행동 하나를 썼다: 적이 건 봉쇄는 행동할 때마다 풀리고, 스킬은 재사용 대기가 붙는다(직접·자동 공통)
    if (s.cd > 0) s.cd--;
    s.cds = s.cds || {}; for (const k in s.cds) if (s.cds[k] > 0) s.cds[k]--;
    if (a.skill) s.cds[Object.keys(ACTIONS).find(k => ACTIONS[k] === a)] = a.cd;
  }
  // 받아치기(강한 일격 heavy 전용 왕복 타이밍 판정):
  // timingPos(0~1, 왕복 1회)가 황금 구간(counterZone) 안이면 즉시 패링 + 카운터 강타, 빗나가면 일반 막기(연속 초기화).
  const COUNTER_T = 1.4;
  function counterZone(s) {
    const half = hasRune(s, 'counter_master') ? 0.12 + rv(s, 'counter_master') / 100 : Math.max(0.08, 0.12 - Math.min(2, s.counterStreak || 0) * 0.02);
    return [0.5 - half, 0.5 + half];
  }
  const counterReady = s => !!s.ground && !s.manual && !s.after && !s.pend && s.hp > 0 && s.intent === 'heavy';
  function counter(s, timingPos) {
    if (!counterReady(s)) return false;
    touch(s);
    const pos = timingPos == null ? 0.5 : timingPos;
    const [lo, hi] = counterZone(s);
    const hit = pos >= lo && pos <= hi;
    if (hit) {
      const g = gOf(s.ground), foe = foeOf(s, g), mon = foe.n, wasRare = !!s.rare, role = wasRare ? (s.rare.boss ? 'boss' : 'mut') : (s.foe && s.foe.role) || 'base';
      s.acts++; s.pend = null; s.rip = 0;
      s.counterStreak = (s.counterStreak || 0) + 1;
      s.ember = Math.min(100, (s.ember || 0) + 35);
      const tier = hasRune(s, 'counter_master') ? 3 : Math.min(3, s.counterStreak);
      if (tier >= 3) s.flags.counter3 = true;
      const hPct = tier >= 3 ? 0.1 : tier === 2 ? 0.08 : 0.06;
      const h0 = s.hp; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * hPct));
      const heal = Math.max(0, Math.round(s.hp - h0));
      if (hasRune(s, 'thorns')) addShield(s, rv(s, 'thorns', 1) / 100);
      if (tier >= 2) { s.cd = 0; s.cds = {}; }
      else if (s.cds) { for (const k in s.cds) if (s.cds[k] > 0) s.cds[k]--; }
      let gBonus = 0, soulGain = 0;
      if (tier >= 3) {
        gBonus = 6 + s.L * 2; s.gold = (s.gold || 0) + gBonus;
        if (!s.counterSoul) { s.counterSoul = true; s.rp += 1; soulGain = 1; }
      }
      // 패링 직후 즉각 카운터 강타 (적 일격을 튕겨 내고 바로 되받아친다)
      const mul = tier >= 3 ? 1.85 : tier === 2 ? 1.55 : 1.35;
      const crit = tier >= 2 || Math.random() < Math.min(0.85, critOf(s) + 0.25);
      let dmg = atkOf(s) * mul * (crit ? CRIT_MULT : 1) * (0.92 + Math.random() * 0.16);
      dmg = capBossDmg(s, foe, Math.max(2, Math.round(dmg)));
      if (s.bless > 0) s.bless--;
      s.mhp -= dmg;
      const kill = s.mhp <= 0;
      const logLine = tier >= 3
        ? '💥 ' + s.counterStreak + '연속 패링 카운터!! ' + fill('{m의} 일격을 튕겨 내고 강타를 꽂았다!', mon) + ' (+' + gBonus + 'G' + (soulGain ? ' · 영혼 +1' : '') + ')\n' + (crit ? '크리티컬! ' : '') + dmg
        : tier === 2
        ? '✨ 2연속 패링 카운터! ' + fill('{m의} 빈틈을 정통으로 꿰뚫었다!', mon) + ' (스킬 준비)\n크리티컬! ' + dmg
        : '⚔ 패링 카운터! ' + fill('{m의} 일격을 튕겨 내고 곧장 되받아쳤다!', mon) + '\n' + (crit ? '크리티컬! ' : '') + dmg;
      const ev = s.ev = { n: ((s.ev && s.ev.n) || 0) + 1, side: 'counter', mon: g.id, w: weaponKind(s), dealt: dmg, crit, kill, took: 0, perfect: true, cTier: tier, cStreak: s.counterStreak, dodged: false, heavy: false, dead: false };
      if (kill) {
        applyKill(s, g, foe, mon, false, logLine, ev, null);
      } else {
        say(s, '¶' + logLine);
        rollIntent(s);
        checkBossPhase2(s, true);
      }
      checkAch(s);
      return { res: 'perfect', tier, streak: s.counterStreak, dmg, crit, kill, mon: g.id, rare: wasRare, role, heal, gBonus, soulGain };
    }
    s.counterStreak = 0;
    say(s, '🛡 타이밍이 조금 어긋났다 — 급히 방패로 막아낸다.');
    playerPhase(s, ACTIONS.guard, false); spend(s, ACTIONS.guard);
    return { res: 'miss' };
  }
  // ── 자동 모드 공유 필살 게이지(0→100%): 싸움(공격+12% · 피격/대응+10% · 받아치기+35%)으로 채워 필살 일격 / 긴급 방벽 중 택1 ──
  function emberBurst(s) {
    if (!s.ground || s.manual || s.after || s.hp <= 0 || s.mhp <= 0 || (s.ember || 0) < 100) return null;
    touch(s);
    const g = gOf(s.ground), foe = foeOf(s, g), mon = foe.n;
    s.ember = 0;
    const dmg = capBossDmg(s, foe, Math.max(4, Math.round(atkOf(s) * 2.2)));
    const splash = !s.rare && s.pack && s.pack.length ? Math.max(2, Math.round(atkOf(s) * 1.1)) : 0;
    s.mhp -= dmg;
    if (splash > 0) s.pack.forEach(m => { m.hp = Math.max(1, m.hp - splash); });
    const logMsg = '💥 필살 일격!! 온 힘을 실어 ' + josa(mon, '을', '를') + ' 강타했다! (-' + dmg + (splash > 0 ? ', 무리 -' + splash : '') + ')';
    let kill = false;
    if (s.mhp <= 0) {
      kill = true;
      const ev = s.ev = { n: ((s.ev && s.ev.n) || 0) + 1, side: 'me', mon: g.id, w: weaponKind(s), fire: true, dealt: dmg, crit: true, smash: true, kill: true, took: 0, dodged: false, heavy: false, dead: false };
      applyKill(s, g, foe, mon, false, logMsg, ev, null);
    } else {
      say(s, logMsg);
      checkBossPhase2(s, !s.pend);
    }
    checkAch(s);
    return { dmg, splash, kill, mon: g.id };
  }
  function tacticalShield(s) {
    if (!s.ground || s.manual || s.after || s.hp <= 0 || (s.ember || 0) < 100) return null;
    touch(s);
    s.ember = 0;
    const before = s.shield || 0;
    addShield(s, 0.25);
    const gain = Math.max(1, Math.round((s.shield || 0) - before));
    const h0 = s.hp; s.hp = Math.min(maxHp(s), Math.round(s.hp + maxHp(s) * 0.06));
    const healed = Math.max(0, Math.round(s.hp - h0));
    const curedDaze = !!s.daze; s.daze = null;
    say(s, '🛡 긴급 방벽 전개! (보호막 +' + gain + (healed ? ' · 체력 +' + healed : '') + (curedDaze ? ' · 정신 집중' : '') + ')');
    return { shield: s.shield, gain, healed };
  }
  function cycleStance(s) {
    touch(s);
    const i = STANCE_ORD.indexOf(s.stance || 'bal');
    s.stance = STANCE_ORD[(i + 1) % STANCE_ORD.length];
    const st = STANCES[s.stance];
    say(s, st.ico + ' 전술 태세 전환: ' + st.name + ' (' + (st.detail || st.sub) + ')');
    return st;
  }
  // 도망: 자동 모드에서도 변이가 나타났을 때 쓸 수 있다
  function flee(s) { if (!s.ground || s.pend || s.after) return false; touch(s); playerPhase(s, ACTIONS.retreat, s.manual); return false; }
  // 적 게이지가 다 찼을 때 화면이 부른다
  const FLANK_T = 0.55; // 함께 온 적이 한 마리씩 때리는 간격(초)
  const pendT = s => s.pend && s.pend.flank ? FLANK_T : ENEMY_T;
  function enemyTurn(s) { return enemyPhase(s); }
  // 싸움이 다 끝났을 때: 예약(마을·이동)이 있으면 그대로, 직접 싸우는 중이면 결과와 선택지를 보여 주고 멈춘다, 자동이면 바로 다음 적
  function settleExp(s) { if (s.fightExp > 0) { s.exp += s.fightExp; lvUp(s); } } // fightExp는 결과 화면 표시용으로 남겨 둔다
  function endFight(s) {
    if (s.restCd > 0) s.restCd--;
    settleExp(s);
    const res = { kills: s.fightN || 1, exp: Math.round(s.fightExp || 0), gear: s.fightGear || [], note: s.fightNote || '' };
    if (s.manual) say(s, '🏁 싸움이 끝났다 — 처치 ' + res.kills + '마리 · 경험치 +' + res.exp);
    if (s.queued) { const q = s.queued; s.queued = null; if (q.leave) leaveNow(s); else moveNow(s, q.ground); return; }
    if (s.manual) { s.after = res; s.rare = null; s.foe = null; s.pack = []; s.pend = null; s.mhp = 0; s.fightN = 0; s.fightExp = 0; s.fightGear = null; s.fightNote = ''; return; }
    explore(s, gOf(s.ground));
    if (s.hp < maxHp(s) * AUTO_LOW_HP && !(s.restCd > 0) && takeRest(s)) return; // 자동도 싸움 사이에 쉰다(쉬다 기습당하면 이미 새 적이 나와 있다)
    if (danger(s)) retreatHome(s); else spawn(s);
  }
  // 도망 성공: 직접 싸우는 중이면 결과 화면처럼 선택지(나아가기·쉬기·함정·마을)를 보여 주고, 자동이면 바로 다음 적
  function fledAway(s) {
    settleExp(s); // 도망치기 전에 잡은 놈들의 경험치는 챙긴다
    if (!s.manual) { if (danger(s)) retreatHome(s); else spawn(s); return; }
    s.after = { kills: 0, exp: 0, gear: [], note: '', fled: true }; bossLost(s);
    s.rare = null; s.foe = null; s.pack = []; s.pend = null; s.mhp = 0; s.fightKills = 0; s.fightN = 0; s.fightExp = 0; s.fightGear = null; s.fightNote = '';
  }
  // 도망친 뒤에만: 길목에 함정을 판다. 걸려든 적이 누구누구인지 보여 주고, 싸울지 고른다(싸우면 선공 + 적 체력 -30%). 파는 사이 적이 먼저 올 수도 있다
  function trap(s) {
    if (!s.after || !s.after.fled || s.after.scout) return false;
    touch(s); const g = gOf(s.ground), f = Math.min(1, ((s.ex || {})[g.id] || 0) / 100);
    if (Math.random() < 0.3 * (1 - 0.6 * f)) {
      spawn(s); rollIntent(s, true); s.pend = { act: ACTIONS.attack, taken: 1, manual: s.manual, amb: 1.4 };
      say(s, '❗ ' + fill('함정을 파는 사이 {m이} 다가왔다!', foeOf(s, g).n)); return true;
    }
    spawn(s); s.pend = null; const all = s.rare ? [{ n: s.rare.name }] : [s.foe].concat(s.pack);
    s.after = { kills: 0, exp: 0, gear: [], note: '', fled: true, scout: packNames(all) };
    say(s, '🪤 함정에 ' + s.after.scout + '이(가) 걸려들었다.'); return true;
  }
  function trapFight(s) { // 걸려든 적과 싸운다: 내가 먼저 움직이고 적 체력이 깎여 있다
    if (!s.after || !s.after.scout) return false;
    touch(s); s.after = null; s.pend = null; const d = Math.round(s.mhp * 0.3); s.mhp -= d;
    say(s, '🪤 걸려든 적이 허둥댄다! 먼저 공격할 수 있다 (적 체력 -' + d + ')'); return true;
  }
  function trapSkip(s) { // 그냥 보낸다: 함정은 두고 지나친다(새 적이 나온다)
    if (!s.after || !s.after.scout) return false;
    touch(s); spawn(s); return true;
  }
  function onward(s) { if (!s.after) return false; if (s.after.scout) return trapSkip(s); touch(s); s.after = null; const sp = explore(s, gOf(s.ground)); if (sp && s.manual) { s.after = { kills: 0, exp: 0, gear: [], note: '', spot: sp.t }; return true; } if (!shelter(s)) spawn(s); return true; } // 명소를 찾으면 직접 모드에선 그 자리에서 한 턴 쉬어 간다(바로 다음 적이 나오지 않게, 10-30 사용자)
  const REST_HEAL = 0.2, REST_COOLDOWN = 3; // 한 번 쉬면 세 번 더 싸워야 다시 쉴 수 있다(계속 쉬면 체력이 공짜)
  function rest(s) { if (!s.after || s.restCd > 0) return false; touch(s); takeRest(s); return true; } // 직접 모드: 결과 화면에서 쉰다
  function takeRest(s) { // 이 자리에서 쉰다(자동·직접 공통): 체력 20% 회복, 가끔 쉬는 사이 적이 먼저 덮친다(지형을 알수록 덜). 덮쳤으면 true
    s.restCd = REST_COOLDOWN; const g = gOf(s.ground), gain = Math.round(maxHp(s) * REST_HEAL), f = Math.min(1, ((s.ex || {})[g.id] || 0) / 100);
    s.hp = Math.min(maxHp(s), Math.round(s.hp + gain));
    if (Math.random() < 0.3 * (1 - 0.6 * f)) {
      s.after = null; spawn(s); rollIntent(s, true); s.pend = { act: ACTIONS.attack, taken: 1, manual: s.manual, amb: 1.4 };
      say(s, '❗ ' + fill('쉬는 사이 {m이} 다가왔다!', foeOf(s, g).n)); return true;
    }
    say(s, '💤 자리를 잡고 숨을 돌린다.'); return false;
  }
  // 물러날 체력: 켜면 체력이 stopAt(기본 30%) 미만일 때 마을로 물러났다 같은 사냥터로 돌아온다(꺼 두면 끝까지 싸운다). 켜고 끄기는 사냥터에서, 퍼센트는 설정에서
  function toggleStop(s) { s.stopOn = !s.stopOn; }
  function setStopPct(s, pct) { s.stopAt = Math.min(0.9, Math.max(0.1, Math.round(pct) / 100)); }
  function setManual(s, on) { touch(s); s.manual = !!on; say(s, on ? '직접 싸운다.' : '자동 사냥으로 맡긴다.'); if (!s.manual) autoEquip(s, true); }
  // 꺼 둔 동안 진행: 자동 사냥 중이던 사람이 돌아오면 그 시간(최대 8시간)만큼 몰아서 사냥한다. 안 죽고(체력 1로 버티고 물러남), 주인·변이는 안 나온다
  const OFFLINE_CAP = 8 * 3600, OFFLINE_STOP = 0.5, OFFLINE_EXPLORE = 0.015; // 꺼 둔 동안은 탐험도가 이만큼만 오른다(11-20: 몰아 사냥이 주인을 너무 일찍 부름)
  const durText = sec => { const m = Math.floor(sec / 60), h = Math.floor(m / 60); return h ? h + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m ? m + '분' : Math.floor(sec) + '초'; };
  function catchUp(s, sec) {
    const g = gOf(s.ground);
    if (!s.ground || !g || s.manual || !s.name || s.after || !(sec >= 5)) return null;
    sec = Math.min(sec, OFFLINE_CAP); ensure(s);
    const k0 = totalKills(s), lv0 = s.L, ex0 = s.ex[g.id] || 0, keepLog = s.log, keep = { stopOn: s.stopOn, stopAt: s.stopAt, idle: s.idle, idle5: s.flags.idle5 };
    s.queued = null; s.log = []; s.offBack = 0; s.offGear = 0; s.offBest = {}; s.offline = true; let t = 0;
    try {
      s.stopOn = true; s.stopAt = Math.max(s.stopAt, OFFLINE_STOP);
      if (s.rare) spawn(s, true); // 변이·주인은 물러간 것으로 치우고 보통 사냥으로
      for (; t < sec; t += TICK) { tick(s); let n = 0; while (s.pend && n++ < 12) tick(s); }
    } finally { s.bossWait[g.id] = 0; s.stopOn = keep.stopOn; s.stopAt = keep.stopAt; s.idle = keep.idle; if (!keep.idle5) delete s.flags.idle5; delete s.offline; } // 자리 비운 시간은 '가만히 지켜본' 업적에 안 센다
    const ach = s.log.filter(l => l.startsWith('🏆')).slice(-5); s.log = keepLog; ach.forEach(l => say(s, l)); // 자잘한 로그는 버리고 업적만 남긴다
    const r = { sec: Math.min(sec, Math.round(t)), kills: totalKills(s) - k0, lv0, lv1: s.L, gear: s.offGear, back: s.offBack, ground: s.ground, ex0, ex1: s.ex[s.ground] || 0, boss: !!s.ground && (s.ex[s.ground] || 0) >= 100 && !s.bossDown[s.ground] };
    delete s.offBack; delete s.offGear; delete s.offBest;
    say(s, '자리를 비운 ' + durText(r.sec) + ' 동안 ' + r.kills + '마리를 잡았다.');
    return r;
  }
  const api = { gearOffer, pickGear, famil, STANCES, playerT, emberBurst, tacticalShield, cycleStance, RUNES, RUNE_LVS, MAX_RUNES, RUNE_M, hasRune, runeGrade, runeDesc, grantRuneDraft, openRuneDraft, pickRune, skipRune, bossStage, BOSS_GEAR, ENCOUNTERS, encounterChoices, resolveEncounter, skipEncounter, bestUpgrade, equipBest, acceptOath, declineOath, TRAITS, chooseBody, catchUp, OFFLINE_CAP, counterZone, counterReady, counter, COUNTER_T, RIPOSTE, BOSS_GOLD, retire, canRetire, retirePoints, RETIRE_KILLS, skillWait, canFinish, lineup, DAZE_MISS, takeHeir, sellMats, inn, street, innCost, templeCost, matsCount, matsValue, STREET_HEAL, INN_HEAL, TEMPLE_HEAL, ACHE_ATK, ACHE_KILLS, equipLoot, autoEquip, canGear, trap, trapFight, trapSkip, pendT, onward, rest, toggleStop, setStopPct, SPOTS, foeOf, moveGround, enemyTurn, ENEMY_T, PLAYER_T, tellOf, actOf, cure, RACES, PICK, chooseRace, rollRace, critOf, dodgeOf, PCT, CRIT_BASE, emptySlots, FX, rollItem, GRADE_W, score, setName, randomName, leave, RARE, flee, GRADES, SLOTS, STAT_NAME, itemText, diffText, gear, act, ACT_CD, setManual, ACTIONS, MANUAL_EXP, say, GROUNDS, UPG, ACH, fresh, revive, startRun, tick, pickGround, openAch, rebirth, buy, maxHp, atkOf, defOf, need, upgCost, TICK, rebirthPoints, totalKills, gOf, mult, touch };
  if (typeof module !== 'undefined') module.exports = api; else root.Game = api;
})(this);
