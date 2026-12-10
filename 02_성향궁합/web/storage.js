/* 결맵(GyeolMap) 데이터 저장소 어댑터
 * 1) window.GYEOL_FIREBASE_CONFIG.projectId가 채워지면 Firestore REST API로 실시간 저장/조회
 * 2) 미설정 시 localStorage + URL 공유 토큰(r=/g=) 폴백으로 즉시 테스트·공유 가능
 * shortcut: Firestore REST API 키가 없는 초기 단계는 URL/로컬 폴백 사용, 정식 공개 배포 전 Firestore 규칙·키 연결
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GyeolStorage = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LS_RESP = 'gyeolmap_responses_v1';
  var LS_GROUPS = 'gyeolmap_groups_v1';

  function hasCloud() {
    var cfg = (typeof window !== 'undefined' && window.GYEOL_FIREBASE_CONFIG) || {};
    return Boolean(cfg.projectId && cfg.apiKey);
  }

  function firestoreBase() {
    var cfg = window.GYEOL_FIREBASE_CONFIG;
    return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(cfg.projectId) + '/databases/(default)/documents';
  }

  function toFsVal(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'string') return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
    var fields = {};
    Object.keys(v).forEach(function (k) { fields[k] = toFsVal(v[k]); });
    return { mapValue: { fields: fields } };
  }

  function fromFsVal(fv) {
    if (!fv || 'nullValue' in fv) return null;
    if ('booleanValue' in fv) return fv.booleanValue;
    if ('integerValue' in fv) return Number(fv.integerValue);
    if ('doubleValue' in fv) return Number(fv.doubleValue);
    if ('stringValue' in fv) return fv.stringValue;
    if ('arrayValue' in fv) return (fv.arrayValue.values || []).map(fromFsVal);
    if ('mapValue' in fv) {
      var out = {};
      var f = fv.mapValue.fields || {};
      Object.keys(f).forEach(function (k) { out[k] = fromFsVal(f[k]); });
      return out;
    }
    return null;
  }

  function readLocal(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}');
    } catch (e) {
      return {};
    }
  }

  function writeLocal(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
    } catch (e) { /* 저장소 용량 초과 시 무시 */ }
  }

  async function saveResponse(record) {
    var map = readLocal(LS_RESP);
    var countedBefore = Object.keys(map).length > 0; /* 이 기기에서 전에 한 적 있으면 다시 해도 인원 +1 안 함 */
    map[record.short_code] = record;
    writeLocal(LS_RESP, map);

    if (hasCloud()) {
      var cfg = window.GYEOL_FIREBASE_CONFIG;
      var url = firestoreBase() + '/responses/' + encodeURIComponent(record.short_code) +
        '?currentDocument.exists=false&key=' + encodeURIComponent(cfg.apiKey);
      var fields = {};
      Object.keys(record).forEach(function (k) {
        if (k.charAt(0) !== '_') fields[k] = toFsVal(record[k]);
      });
      var res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fields })
      });
      if (!res.ok) throw new Error('클라우드 저장 실패 (' + res.status + ')');
      record._cloudOk = true;
      map[record.short_code] = record;
      writeLocal(LS_RESP, map);
      if (!countedBefore) {
        try { await bumpTypeCount(record.primary_type); } catch (e) { /* 집계는 덤 — 실패해도 결과 저장은 그대로 */ }
      }
    }
    return record;
  }

  /* 유형별 인원 집계(stats/types): 숫자만 있어 이름·성별·나이대는 안 보임. DB 규칙이 한 번에 한 유형 +1만 허용.
   * shortcut: 누구나 REST로 +1을 보낼 수 있음(지금 가짜 응답을 만드는 것과 같은 수준), 공개 확산 땐 App Check */
  var statsPromise = null;

  async function bumpTypeCount(type) {
    var cfg = window.GYEOL_FIREBASE_CONFIG;
    var res = await fetch(firestoreBase() + ':commit?key=' + encodeURIComponent(cfg.apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: [{ transform: {
        document: 'projects/' + cfg.projectId + '/databases/(default)/documents/stats/types',
        fieldTransforms: [{ fieldPath: type, increment: { integerValue: '1' } }]
      } }] })
    });
    if (!res.ok) throw new Error('집계 반영 실패 (' + res.status + ')');
    statsPromise = null;
  }

  function getTypeStats() {
    if (!hasCloud()) return Promise.resolve(null);
    if (!statsPromise) {
      statsPromise = fetch(firestoreBase() + '/stats/types?key=' + encodeURIComponent(window.GYEOL_FIREBASE_CONFIG.apiKey))
        .then(function (res) {
          if (!res.ok) throw new Error('집계 조회 실패 (' + res.status + ')');
          return res.json();
        })
        .then(function (doc) { return fromFsVal({ mapValue: { fields: doc.fields || {} } }); })
        .catch(function () { statsPromise = null; return null; });
    }
    return statsPromise;
  }

  async function getResponseByCode(code) {
    var clean = String(code || '').trim().toUpperCase();
    if (!clean) return null;

    if (hasCloud()) {
      try {
        var cfg = window.GYEOL_FIREBASE_CONFIG;
        var url = firestoreBase() + '/responses/' + encodeURIComponent(clean) + '?key=' + encodeURIComponent(cfg.apiKey);
        var res = await fetch(url);
        if (res.ok) {
          var doc = await res.json();
          if (doc && doc.fields) {
            var parsed = {};
            Object.keys(doc.fields).forEach(function (k) { parsed[k] = fromFsVal(doc.fields[k]); });
            return parsed;
          }
        }
      } catch (e) { /* 로컬 폴백으로 이어서 조회 */ }
    }
    var map = readLocal(LS_RESP);
    return map[clean] || null;
  }

  function listLocalResponses() {
    var map = readLocal(LS_RESP);
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
  }

  async function saveGroup(group) {
    var map = readLocal(LS_GROUPS);
    map[group.group_code] = group;
    writeLocal(LS_GROUPS, map);

    if (hasCloud()) {
      var cfg = window.GYEOL_FIREBASE_CONFIG;
      var url = firestoreBase() + '/groups/' + encodeURIComponent(group.group_code) + '?key=' + encodeURIComponent(cfg.apiKey);
      var fields = {};
      Object.keys(group).forEach(function (k) {
        if (k.charAt(0) !== '_') fields[k] = toFsVal(group[k]);
      });
      var res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fields })
      });
      if (!res.ok) throw new Error('그룹 저장 실패 (' + res.status + ')');
      group._cloudOk = true;
      map[group.group_code] = group;
      writeLocal(LS_GROUPS, map);
    }
    return group;
  }

  async function getGroupByCode(code) {
    var clean = String(code || '').trim().toUpperCase();
    if (!clean) return null;

    if (hasCloud()) {
      try {
        var cfg = window.GYEOL_FIREBASE_CONFIG;
        var url = firestoreBase() + '/groups/' + encodeURIComponent(clean) + '?key=' + encodeURIComponent(cfg.apiKey);
        var res = await fetch(url);
        if (res.ok) {
          var doc = await res.json();
          if (doc && doc.fields) {
            var parsed = {};
            Object.keys(doc.fields).forEach(function (k) { parsed[k] = fromFsVal(doc.fields[k]); });
            return parsed;
          }
        }
      } catch (e) { /* 로컬 폴백 */ }
    }
    var map = readLocal(LS_GROUPS);
    return map[clean] || null;
  }

  function listLocalGroups() {
    var map = readLocal(LS_GROUPS);
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
  }

  function clearLocalHistory() {
    try {
      localStorage.removeItem(LS_RESP);
      localStorage.removeItem(LS_GROUPS);
    } catch (e) { /* 무시 */ }
  }

  return {
    isCloudMode: hasCloud,
    saveResponse: saveResponse,
    getResponseByCode: getResponseByCode,
    getTypeStats: getTypeStats,
    listLocalResponses: listLocalResponses,
    saveGroup: saveGroup,
    getGroupByCode: getGroupByCode,
    listLocalGroups: listLocalGroups,
    clearLocalHistory: clearLocalHistory
  };
}));
