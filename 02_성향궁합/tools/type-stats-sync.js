/* 유형별 인원 집계(stats/types)를 responses 전체로 다시 세어 맞추는 관리자 도구.
 * 같은 사람 중복은 닉네임+성별+나이대가 같으면 한 명으로 보고 가장 최근 결과만 센다(이 세 칸은 비교에만 쓰고 출력하지 않음).
 * 기본은 세기만, --write면 집계 문서를 덮어쓴다.
 * 로그인은 `npx firebase-tools login`이 저장한 토큰을 쓴다(관리자 권한이라 DB 규칙을 거치지 않음).
 * 사용: node tools/type-stats-sync.js [--write]
 */
'use strict';

var path = require('path');
var assert = require('assert');
var E = require('../web/engine.js');

var PROJECT = 'dragonia-disc-2611';
var DOCS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
var ID_FIELDS = ['nickname', 'gender', 'age_group', 'created_at'];
var SCORE_FIELDS = ['primary_type', 'q_ver', 'd_most', 'i_most', 's_most', 'c_most', 'd_least', 'i_least', 's_least', 'c_least'];

async function accessToken() {
  var cfg = require(path.join(process.env.USERPROFILE || process.env.HOME, '.config/configstore/firebase-tools.json'));
  if (cfg.tokens.expires_at > Date.now() + 60000) return cfg.tokens.access_token;
  /* firebase-tools 공개 클라이언트 값(firebase-tools lib/api.js) */
  var res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: cfg.tokens.refresh_token,
      client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
      client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi'
    })
  });
  if (!res.ok) throw new Error('토큰 갱신 실패(' + res.status + ') — npx firebase-tools login 다시');
  return (await res.json()).access_token;
}

function val(v) {
  if (!v) return undefined;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  return v.stringValue;
}

/* app.js enrichRecord와 같은 식: 원점수가 있으면 문항 버전에 맞춰 유형을 다시 낸다(화면에 보이는 유형과 맞추려고) */
function typeOf(rec) {
  if (typeof rec.d_most !== 'number' || typeof rec.d_least !== 'number') return rec.primary_type;
  var ver = rec.q_ver >= 3 ? 3 : (rec.q_ver === 2 ? 2 : 1);
  var m = { D: rec.d_most, I: rec.i_most, S: rec.s_most, C: rec.c_most };
  var l = { D: rec.d_least, I: rec.i_least, S: rec.s_least, C: rec.c_least };
  var df = { D: m.D - l.D, I: m.I - l.I, S: m.S - l.S, C: m.C - l.C };
  var g3 = {};
  E.AXES.forEach(function (ax) { g3[ax] = E.toSegmentDiff(df[ax], ax, ver); });
  return E.classifyProfile(g3, df, m, ver);
}

function personKey(rec) {
  return [rec.nickname, rec.gender, rec.age_group].map(function (x) { return String(x || '').trim().toLowerCase(); }).join('|');
}

/* 한 사람당 가장 최근(created_at) 결과 하나만 남김 */
function dedupe(recs) {
  var byPerson = {};
  recs.forEach(function (rec) {
    var k = personKey(rec);
    if (!byPerson[k] || String(rec.created_at || '') > String(byPerson[k].created_at || '')) byPerson[k] = rec;
  });
  return Object.keys(byPerson).map(function (k) { return byPerson[k]; });
}

if (process.argv.indexOf('--selftest') >= 0) {
  var d = dedupe([
    { nickname: '하늘 ', gender: 'F', age_group: '20s', created_at: '2026-11-01', primary_type: 'S' },
    { nickname: '하늘', gender: 'F', age_group: '20s', created_at: '2026-11-05', primary_type: 'DI' },
    { nickname: '하늘', gender: 'M', age_group: '20s', created_at: '2026-11-02', primary_type: 'C' }
  ]);
  assert.strictEqual(d.length, 2, '같은 닉네임·성별·나이대만 합쳐야 함');
  assert.ok(d.some(function (r) { return r.primary_type === 'DI'; }) && !d.some(function (r) { return r.primary_type === 'S'; }), '최근 결과를 남겨야 함');
  console.log('selftest ok');
  process.exit(0);
}

async function main() {
  var write = process.argv.indexOf('--write') >= 0;
  var headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await accessToken() };

  var res = await fetch(DOCS + ':runQuery', {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'responses' }],
      select: { fields: SCORE_FIELDS.concat(ID_FIELDS).map(function (f) { return { fieldPath: f }; }) }
    } })
  });
  if (!res.ok) throw new Error('응답 읽기 실패(' + res.status + ')');
  var docs = (await res.json()).filter(function (row) { return row.document; });

  var latest = dedupe(docs.map(function (row) {
    var rec = {};
    SCORE_FIELDS.concat(ID_FIELDS).forEach(function (f) { rec[f] = val(row.document.fields[f]); });
    return rec;
  }));

  var counts = {};
  Object.keys(E.PROFILES).forEach(function (k) { counts[k] = 0; });
  var unknown = 0;
  latest.forEach(function (rec) {
    var t = typeOf(rec);
    if (t in counts) counts[t] += 1; else unknown += 1;
  });
  var sum = Object.keys(counts).reduce(function (s, k) { return s + counts[k]; }, 0);
  assert.strictEqual(sum + unknown, latest.length, '센 수와 사람 수가 다름');

  console.log('응답 ' + docs.length + '건 → 중복 합쳐 ' + latest.length + '명' + (unknown ? ' (유형 모름 ' + unknown + '명 제외)' : ''));
  console.log(Object.keys(counts).map(function (k) { return k + ' ' + counts[k]; }).join(' · '));

  if (!write) { console.log('세기만 함. 덮어쓰려면 --write'); return; }
  var fields = {};
  Object.keys(counts).forEach(function (k) { fields[k] = { integerValue: String(counts[k]) }; });
  var put = await fetch(DOCS + '/stats/types', { method: 'PATCH', headers: headers, body: JSON.stringify({ fields: fields }) });
  if (!put.ok) throw new Error('집계 문서 쓰기 실패(' + put.status + ') ' + (await put.text()).slice(0, 200));
  console.log('stats/types 덮어씀');
}

main().catch(function (e) { console.error(e.message); process.exit(1); });
