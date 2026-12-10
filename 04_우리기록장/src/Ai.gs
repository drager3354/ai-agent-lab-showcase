/**
 * 말로 약속 넣기 (2026-12-01). "14일 오후 3시 지니 과외 강남" 같은 한 줄 → 제미나이가 약속 칸으로 나눔
 * → 화면이 약속 추가 칸을 채우고, 저장은 사람이 [저장]을 눌러야 함(AI가 날짜를 잘못 알아들을 수 있어서).
 * 키: 스크립트 속성 GEMINI_KEY, 없으면 git 밖 src/Secret.gs의 GEMINI_KEY_(구글 AI 스튜디오 무료 키, 화면엔 안 보냄). 모델은 별칭이라 새 버전이 나와도 그대로.
 */
/* 가벼운 모델 먼저(12-01 실측 4초·정확), 붐벼서 막히면(503) 다음 모델 → 1초 쉬고 처음부터 한 번 더(그날 둘 다 가끔 503) */
var AI_MODELS_ = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-flash-lite-latest'];
var AI_WHO_ = ['지니', '보미', '우리'];
var AI_SCHEMA_ = {
  type: 'OBJECT',
  properties: { title: { type: 'STRING' }, date: { type: 'STRING' }, time: { type: 'STRING' }, endTime: { type: 'STRING' },
    place: { type: 'STRING' }, memo: { type: 'STRING' }, who: { type: 'STRING', enum: AI_WHO_ }, reply: { type: 'STRING' } },
  required: ['title', 'date', 'time', 'endTime', 'place', 'memo', 'who', 'reply']
};

function api_aiFillPlan(text) {
  requireUser_();
  text = String(text || '').trim().slice(0, 300);
  if (!text) throw new Error('어떤 약속인지 적어 주세요.');
  var key = getProp_('GEMINI_KEY') || (typeof GEMINI_KEY_ === 'string' ? GEMINI_KEY_ : '');   // 없으면 git 밖 Secret.gs
  if (!key) throw new Error('AI 키가 아직 없어요. 편집기 스크립트 속성에 GEMINI_KEY를 넣어 주세요.');
  var now = new Date();
  var today = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd') + ' ' + '월화수목금토일'.charAt(+Utilities.formatDate(now, 'Asia/Seoul', 'u') - 1) + '요일';
  var payload = JSON.stringify(aiPayload_(today, text));
  var res, code;
  for (var i = 0; i < AI_MODELS_.length; i++) {
    res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + AI_MODELS_[i] + ':generateContent',
      { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key }, payload: payload });
    code = res.getResponseCode();
    if (code !== 503) break;
    if (i < AI_MODELS_.length - 1) Utilities.sleep(1000);
  }
  if (code === 503) throw new Error('AI가 지금 붐벼요. 잠시 뒤 다시 보내 주세요.');
  if (code === 429) throw new Error('오늘 AI 무료 사용량을 다 썼어요. 직접 적어 주세요.');
  if (code !== 200) { console.log('gemini ' + code + ' ' + res.getContentText().slice(0, 500)); throw new Error('AI가 답을 못 했어요(' + code + '). 직접 적어 주세요.'); }
  var f = null;
  try { f = aiPlanFields_(JSON.parse(JSON.parse(res.getContentText()).candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('')), text); } catch (e) { console.log('gemini 답 해석 실패 ' + e); }
  if (!f) throw new Error('알아듣지 못했어요. 날짜와 할 일을 같이 적어 주세요.');
  return f;   // 날짜가 없으면(인사·잡담 등) 화면이 reply를 말풍선으로 보여 줌
}

/** 제미나이에 보낼 요청 — 서버와 실제 시험 도구(tools/ai-live-check.js)가 같이 씀 */
function aiPayload_(today, text) {
  return { contents: [{ parts: [{ text: aiPrompt_(today, text) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: AI_SCHEMA_ } };
}

function aiPrompt_(today, text) {
  return [
    '오늘은 ' + today + '(한국 시간). 아래 글에서 약속 하나를 뽑아 JSON으로 답해.',
    '- title: 할 일만 짧게(예: 과외, 영화). 사람 이름·날짜·시간·장소 말은 빼기',
    '- date: YYYY-MM-DD. "14일"처럼 달이 없으면 오늘 이후 가장 가까운 그 날, "토요일"·"다음 주 월요일"·"내일"은 오늘 기준. 모르면 ""',
    '- time, endTime: 24시간 HH:mm("오후 3시"=15:00). 없으면 ""',
    '- place: 장소, 없으면 ""',
    '- memo: 그 밖에 남길 말(준비물 등), 없으면 ""',
    '- who: 지니(진) 혼자 일정이면 "지니", 봄이(보미) 혼자 일정이면 "보미". "봄이랑"·"지니랑"처럼 둘이 같이 하거나 모르면 "우리"',
    '- reply: 약속이 아니면(인사·잡담·질문) 다정한 존댓말 한두 문장으로 답하고 약속은 "14일 오후 3시 과외 강남"처럼 말하면 된다고 안내. 약속이면 ""',
    '글: ' + text
  ].join('\n');
}

/** AI 답을 약속 칸 형식으로 정리 — 형식이 틀린 칸은 비움(저장 때 서버가 한 번 더 검사).
 *  "봄이랑·지니하고·같이"는 AI가 가끔 한 사람으로 잡아서(12-01 실측) 글을 보고 직접 "우리"로 */
function aiPlanFields_(o, text) {
  o = o || {};
  var s = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n); };
  var hm = function (v) { v = s(v, 5).replace(/^(\d):/, '0$1:'); return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''; };
  var date = s(o.date, 10), time = hm(o.time), endTime = hm(o.endTime), who = s(o.who, 2);
  return {
    title: s(o.title, 100),
    date: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date) ? date : '',
    time: time,
    endTime: time && endTime > time ? endTime : '',
    place: s(o.place, 200),
    memo: s(o.memo, 2000),
    who: /(봄이|보미|지니)(이랑|랑|하고|와|과)|같이/.test(text || '') || AI_WHO_.indexOf(who) < 0 ? '우리' : who,
    reply: s(o.reply, 300)
  };
}
