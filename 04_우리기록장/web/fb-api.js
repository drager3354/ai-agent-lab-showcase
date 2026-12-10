/* 우리 기록장 — Firebase Auth + Firestore API 어댑터 (2026-12-03)
 * 기존 Index.html · closet.js가 부르는 window.google.script.run.api_* 를 그대로 구현해
 * 화면 코드 수정 없이 GAS 대신 Firestore에 직접 읽고 쓴다.
 */
(function (root) {
  'use strict';

  var PLAN_STATUS = ['하고싶음', '예정', '완료', '취소'];
  var PLAN_WHO = ['지니', '보미', '우리'];
  var NOTE_MAX = 200;
  var REPEAT_MAX = 120;
  var REPEAT_SPAN = 400;
  var CLOSET_MATERIALS = ['얇은 소재', '면', '데님', '니트', '울'];
  var CLOSET_DETAILS = {
    '상의': ['반팔', '긴팔', '후드티', '남방'],
    '하의': ['긴바지', '반바지'],
    '아우터': ['바람막이', '자켓', '니트', '코트'],
    '신발': ['운동화', '구두', '샌들', '부츠', '슬리퍼']
  };

  function pad2(n) { return String(n).padStart(2, '0'); }
  function kstNow(d) {
    var t = new Date((d ? d.getTime() : Date.now()) + 9 * 3600000);
    return {
      y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(),
      H: t.getUTCHours(), M: t.getUTCMinutes(), S: t.getUTCSeconds()
    };
  }
  function todayText(d) {
    var k = kstNow(d);
    return k.y + '-' + pad2(k.m) + '-' + pad2(k.d);
  }
  function nowText(d) {
    var k = kstNow(d);
    return k.y + '-' + pad2(k.m) + '-' + pad2(k.d) + ' ' + pad2(k.H) + ':' + pad2(k.M) + ':' + pad2(k.S);
  }
  function newId(prefix) {
    var hex = '';
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      var arr = new Uint8Array(4);
      crypto.getRandomValues(arr);
      for (var i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, '0');
    } else {
      hex = Math.random().toString(16).slice(2, 10).padEnd(8, '0');
    }
    return prefix + '_' + hex;
  }
  function clean(s, maxLen) {
    return String(s === null || s === undefined ? '' : s).trim().slice(0, maxLen || 500);
  }
  function requireDate(s, label) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) {
      throw new Error((label || '날짜') + ' 형식이 올바르지 않아요 (예: 2026-10-16)');
    }
    var real = new Date(s + 'T00:00:00Z');
    if (isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== String(s)) {
      throw new Error((label || '날짜') + '가 달력에 없는 날이에요 (' + s + ')');
    }
    return String(s);
  }
  function guessWho(title) {
    title = String(title || '').trim();
    if (/^지니/.test(title)) return '지니';
    if (/^(보미|봄이)/.test(title)) return '보미';
    return '우리';
  }
  function byDateTimeAsc(a, b) {
    var ka = (a.date || '') + ' ' + (a.time || '');
    var kb = (b.date || '') + ' ' + (b.time || '');
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  }
  function byDateDesc(a, b) {
    var ka = (a.date || '') + ' ' + (a.createdAt || '');
    var kb = (b.date || '') + ' ' + (b.createdAt || '');
    return ka < kb ? 1 : ka > kb ? -1 : 0;
  }
  function shiftDate(s, years, months, days) {
    var p = s.split('-').map(Number);
    var d = new Date(Date.UTC(p[0] + years, p[1] - 1 + months, p[2] + days));
    if (!days && d.getUTCDate() !== p[2]) return null;
    return d.toISOString().slice(0, 10);
  }
  function expandDates(start, repeat, weekdays, endDate) {
    if (repeat !== 'daily' && repeat !== 'weekly') return [start];
    requireDate(endDate, '끝나는 날');
    if (endDate < start) throw new Error('끝나는 날은 시작 날짜보다 뒤여야 해요.');
    var days = {}, any = false;
    (weekdays || []).forEach(function (w) { w = Number(w); if (w >= 0 && w <= 6) { days[w] = true; any = true; } });
    if (repeat === 'weekly' && !any) throw new Error('반복할 요일을 골라 주세요.');
    var p = start.split('-').map(Number), t0 = Date.UTC(p[0], p[1] - 1, p[2]);
    var limit = new Date(t0 + REPEAT_SPAN * 86400000).toISOString().slice(0, 10);
    if (endDate > limit) throw new Error('반복은 최대 약 1년까지만 돼요. 끝나는 날을 앞당겨 주세요.');
    var out = [];
    for (var i = 0; i <= REPEAT_SPAN; i++) {
      var d = new Date(t0 + i * 86400000), s = d.toISOString().slice(0, 10);
      if (s > endDate) break;
      if (repeat === 'daily' || days[d.getUTCDay()]) out.push(s);
      if (out.length > REPEAT_MAX) throw new Error('한 번에 ' + REPEAT_MAX + '개까지만 만들 수 있어요. 기간을 나눠 주세요.');
    }
    if (!out.length) throw new Error('고른 기간에 해당하는 날이 없어요.');
    return out;
  }
  function nameGa(name) {
    name = String(name || '');
    if (!name) return '';
    var code = name.charCodeAt(name.length - 1);
    var hasEnd = code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 > 0;
    return name + (hasEnd ? '이가' : '가');
  }
  function isAllowedClothingDetail(type, detail) {
    return !detail || (CLOSET_DETAILS[type] && CLOSET_DETAILS[type].indexOf(detail) >= 0);
  }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  /* Firestore 1MB 문서 한도 보호: data URL이 너무 크면 브라우저에서 JPEG 품질을 살짝 낮춰 맞춤 */
  function fitDataUrl(dataUrl, maxChars) {
    maxChars = maxChars || 850000;
    if (typeof dataUrl !== 'string' || !/^data:image\/[a-zA-Z+.-]+;base64,/.test(dataUrl)) {
      return Promise.reject(new Error('사진 데이터 형식이 올바르지 않아요.'));
    }
    if (dataUrl.length <= maxChars || typeof document === 'undefined' || typeof Image === 'undefined') {
      if (dataUrl.length > 950000) return Promise.reject(new Error('사진이 너무 커요. 조금 작은 사진으로 올려주세요.'));
      return Promise.resolve(dataUrl);
    }
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var steps = [[1400, 0.72], [1200, 0.65], [1000, 0.58]];
        for (var i = 0; i < steps.length; i++) {
          var maxSide = steps[i][0], q = steps[i][1];
          var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL('image/jpeg', q);
          if (out.length <= maxChars) return resolve(out);
        }
        reject(new Error('사진이 너무 커요. 조금 작은 사진으로 올려주세요.'));
      };
      img.onerror = function () { reject(new Error('사진을 처리할 수 없어요.')); };
      img.src = dataUrl;
    });
  }

  /* ── 핵심 API 팩토리 (실제 Firestore와 단위 테스트 가짜 DB가 같은 로직을 씀) ── */
  function createApi(store, getMe) {
    var cache = null;
    var cacheAt = 0;
    var CACHE_TTL = 15000;
    var PHOTO_PUSH_COOLDOWN = 60000;
    var recentDiaryPush = {};
    var recentPhotoPush = {};

    function dropCache() { cache = null; cacheAt = 0; }
    function meOrThrow() {
      var me = getMe();
      if (!me || !me.email) throw new Error('로그인이 필요해요.');
      return me;
    }

    async function loadAll(force) {
      if (!force && cache && (Date.now() - cacheAt) < CACHE_TTL) return copy(cache);
      var res = await Promise.all([
        store.list('plans'),
        store.list('diaries'),
        store.list('photos'),
        store.list('notes'),
        store.list('annivs'),
        store.get('meta', 'config'),
        store.get('meta', 'push_status')
      ]);
      cache = {
        plans: res[0].map(function (p) {
          return {
            id: p.id, date: p.date || '', time: p.time || '', endTime: p.endTime || '',
            title: p.title || '', place: p.place || '', memo: p.memo || '',
            status: p.status || '예정', author: p.author || '', createdAt: p.createdAt || '',
            who: p.who || guessWho(p.title), groupId: p.groupId || ''
          };
        }),
        diaries: res[1].map(function (d) {
          return {
            id: d.id, date: d.date || '', title: d.title || '', content: d.content || '',
            planId: d.planId || '', author: d.author || '', createdAt: d.createdAt || '',
            updatedAt: d.updatedAt || ''
          };
        }),
        photos: res[2].map(function (ph) {
          return {
            id: ph.id, date: ph.date || '', diaryId: ph.diaryId || '', caption: ph.caption || '',
            uploader: ph.uploader || '', createdAt: ph.createdAt || ''
          };
        }),
        notes: res[3],
        annivs: res[4].map(function (a) {
          return {
            id: a.id, name: a.name || '', date: a.date || '',
            yearly: a.yearly !== false,
            celebrate: a.celebrate !== undefined ? !!a.celebrate : /생일/.test(a.name || '')
          };
        }),
        config: res[5] || { users: [], startDate: '', coverPhotoId: '' },
        pushMeta: res[6] || null
      };
      cacheAt = Date.now();
      return copy(cache);
    }

    function attachNotes(plans, notesList) {
      var byPlan = {};
      (notesList || []).forEach(function (n) {
        (byPlan[n.planId] = byPlan[n.planId] || []).push({ id: n.id, author: n.author || '', text: n.text || '' });
      });
      plans.forEach(function (p) { p.notes = byPlan[p.id] || []; });
      return plans;
    }

    async function queuePush(me, title, body, go) {
      try {
        if (/\[테스트\]/.test(String(title || '') + String(body || ''))) return;
        var all = await loadAll();
        var mine = String(me.email).toLowerCase();
        var others = (all.config.users || []).map(function (u) { return String(u.email || '').toLowerCase(); })
          .filter(function (e) { return e && e !== mine; });
        if (!others.length) return;
        await store.set('push_queue', newId('PQ'), {
          emails: others, title: title, body: body, go: go || '', at: nowText(), sent: false
        });
      } catch (err) { /* 알림 줄 세우기 실패는 저장에 영향 없음 */ }
    }

    async function markSyncDirty() {
      try { await store.set('meta', 'sync', { calDirty: true, updatedAt: nowText() }, true); } catch (e) {}
    }

    async function revertPlanIfUnlinked(planId) {
      if (!planId) return;
      var diaries = await store.list('diaries');
      if (diaries.some(function (d) { return d.planId === planId; })) return;
      var notes = await store.list('notes');
      if (notes.some(function (n) { return n.planId === planId; })) return;
      var plan = await store.get('plans', planId);
      if (plan && plan.status === '완료') {
        await store.set('plans', planId, { status: '예정', updatedAt: nowText() }, true);
      }
    }

    async function upsertNote(planId, author, text) {
      var notes = await store.list('notes');
      var mine = notes.filter(function (n) { return n.planId === planId && n.author === author; })[0];
      if (mine) {
        await store.set('notes', mine.id, { text: text, updatedAt: nowText() }, true);
        return false;
      }
      var id = newId('NOTE');
      await store.set('notes', id, { id: id, planId: planId, author: author, text: text, createdAt: nowText(), updatedAt: '' });
      return true;
    }

    async function replaceCover(newIdVal) {
      var cfg = (await store.get('meta', 'config')) || {};
      var prevId = cfg.coverPhotoId || '';
      await store.set('meta', 'config', { coverPhotoId: newIdVal || '' }, true);
      if (!prevId || prevId === newIdVal) return;
      var prev = await store.get('photos', prevId);
      if (prev && !prev.date) {
        await Promise.all([
          store.del('photos', prevId),
          store.del('photo_thumbs', prevId),
          store.del('photo_fulls', prevId)
        ]);
      }
    }

    function pushStatus(me, pushMeta) {
      var tokens = (pushMeta && pushMeta.tokens) || {};
      var mineEmail = String(me.email).toLowerCase();
      var mine = (tokens[mineEmail] || []).length;
      var others = 0;
      Object.keys(tokens).forEach(function (k) { if (k !== mineEmail) others += (tokens[k] || []).length; });
      return { mine: mine, others: others, last: (pushMeta && pushMeta.last) || null };
    }

    var api = {
      async api_getHome() {
        var me = meOrThrow();
        var all = await loadAll();
        var today = todayText();
        var linkedPlan = {};
        all.diaries.forEach(function (d) { if (d.planId) linkedPlan[d.planId] = true; });
        var upcoming = all.plans
          .filter(function (p) { return p.status === '예정' && p.date >= today; })
          .sort(byDateTimeAsc).slice(0, 3);
        var needDiary = all.plans
          .filter(function (p) { return p.who === '우리' && p.status === '예정' && p.date < today && !linkedPlan[p.id]; })
          .sort(byDateDesc).slice(0, 2);
        var recent = all.diaries.slice().sort(byDateDesc).slice(0, 4).map(function (d) {
          var first = all.photos.filter(function (ph) { return ph.diaryId === d.id; })[0];
          d.photoId = first ? first.id : '';
          return d;
        });
        var memories = [];
        [['1주 전 오늘', shiftDate(today, 0, 0, -7)], ['1달 전 오늘', shiftDate(today, 0, -1, 0)], ['1년 전 오늘', shiftDate(today, -1, 0, 0)]].forEach(function (pair) {
          var d = pair[1];
          if (!d) return;
          var diary = all.diaries.filter(function (x) { return x.date === d; })[0];
          var plan = all.plans.filter(function (x) { return x.date === d && x.status === '완료'; })[0];
          if (!diary && !plan) return;
          var photo = all.photos.filter(function (ph) { return ph.date === d; })[0];
          memories.push({
            label: pair[0], date: d, photoId: photo ? photo.id : '',
            title: (diary && (diary.title || String(diary.content).slice(0, 30))) || plan.title
          });
        });
        var users = (all.config.users || []).map(function (u) { return u.name; });
        var myCfg = (all.config.users || []).filter(function (u) { return String(u.email || '').toLowerCase() === me.email.toLowerCase(); })[0];
        var myName = (myCfg && myCfg.name) || me.name;
        return {
          me: { name: myName, email: me.email },
          users: users,
          today: today,
          startDate: all.config.startDate || '',
          coverPhotoId: all.config.coverPhotoId || '',
          upcoming: upcoming,
          needDiary: needDiary,
          recent: recent,
          memories: memories,
          annivs: all.annivs,
          wishCount: all.plans.filter(function (p) { return p.status === '하고싶음'; }).length,
          counts: { plans: all.plans.length, diaries: all.diaries.length, photos: all.photos.length },
          push: pushStatus(me, all.pushMeta)
        };
      },

      async api_getMonth(ym) {
        meOrThrow();
        if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) throw new Error('월 형식이 올바르지 않아요 (예: 2026-10)');
        var all = await loadAll();
        var inMonth = function (x) { return String(x.date || '').indexOf(ym) === 0; };
        return {
          plans: all.plans.filter(inMonth).sort(byDateTimeAsc),
          diaries: all.diaries.filter(inMonth),
          photos: all.photos.filter(inMonth),
          annivs: all.annivs,
          startDate: all.config.startDate || ''
        };
      },

      async api_getDay(date) {
        meOrThrow();
        requireDate(date);
        var all = await loadAll();
        var onDay = function (x) { return x.date === date; };
        var photos = all.photos.filter(onDay);
        var diaries = all.diaries.filter(onDay).sort(byDateDesc).map(function (d) {
          d.photos = photos.filter(function (ph) { return ph.diaryId === d.id; });
          return d;
        });
        var diaryIds = {};
        diaries.forEach(function (d) { diaryIds[d.id] = true; });
        return {
          date: date,
          plans: attachNotes(all.plans.filter(onDay).sort(byDateTimeAsc), all.notes),
          diaries: diaries,
          loosePhotos: photos.filter(function (ph) { return !ph.diaryId || !diaryIds[ph.diaryId]; }),
          annivs: all.annivs,
          startDate: all.config.startDate || ''
        };
      },

      async api_getPlans() {
        meOrThrow();
        var all = await loadAll();
        var diaryByPlan = {};
        all.diaries.forEach(function (d) { if (d.planId) diaryByPlan[d.planId] = d.id; });
        var firstPhotoByDiary = {};
        var firstLooseByDate = {};
        var firstPhotoByDate = {};
        all.photos.forEach(function (ph) {
          if (ph.diaryId && !firstPhotoByDiary[ph.diaryId]) firstPhotoByDiary[ph.diaryId] = ph.id;
          if (ph.date && !ph.diaryId && !firstLooseByDate[ph.date]) firstLooseByDate[ph.date] = ph.id;
          if (ph.date && !firstPhotoByDate[ph.date]) firstPhotoByDate[ph.date] = ph.id;
        });
        return attachNotes(all.plans.map(function (p) {
          p.diaryId = diaryByPlan[p.id] || '';
          var canFallbackDate = p.date && (p.who === '우리' || p.status === '완료');
          p.photoId = (p.diaryId && firstPhotoByDiary[p.diaryId]) ||
            (canFallbackDate ? (firstLooseByDate[p.date] || firstPhotoByDate[p.date] || '') : '');
          return p;
        }), all.notes).sort(byDateTimeAsc);
      },

      async api_savePlan(form) {
        var me = meOrThrow();
        form = form || {};
        var date = form.date ? requireDate(form.date) : '';
        var title = clean(form.title, 100);
        if (!title) throw new Error('무엇을 하는지 적어주세요.');
        var time = clean(form.time, 5);
        if (time && !/^\d{2}:\d{2}$/.test(time)) throw new Error('시간 형식이 올바르지 않아요 (예: 14:00)');
        var endTime = time ? clean(form.endTime, 5) : '';
        if (endTime && (!/^\d{2}:\d{2}$/.test(endTime) || endTime <= time)) {
          throw new Error('끝나는 시간은 시작 시간보다 뒤여야 해요.');
        }
        var status = form.status || (date ? '예정' : '하고싶음');
        if (PLAN_STATUS.indexOf(status) < 0) throw new Error('상태는 ' + PLAN_STATUS.join('/') + ' 중 하나여야 해요.');
        if (!date && status !== '취소') status = '하고싶음';
        if (date && status === '하고싶음') status = '예정';
        var who = form.who || '우리';
        if (PLAN_WHO.indexOf(who) < 0) throw new Error('누구 일정인지는 ' + PLAN_WHO.join('/') + ' 중 하나여야 해요.');

        var base = {
          date: date, time: time, endTime: endTime, title: title,
          place: clean(form.place, 200), memo: clean(form.memo, 2000), status: status, who: who
        };

        if (!form.id && date && (form.repeat === 'daily' || form.repeat === 'weekly')) {
          var dates = expandDates(date, form.repeat, form.weekdays, form.endDate);
          var existing = await store.list('plans');
          var byDate = {};
          existing.forEach(function (r) { (byDate[r.date] = byDate[r.date] || []).push(r); });
          var norm = function (x) { return String(x || '').replace(/\s+/g, '').toLowerCase(); };
          var gid = dates.length > 1 ? newId('GRP') : '';
          var now = nowText(), ids = [], added = [], skipped = [];
          var tasks = [];
          dates.forEach(function (d) {
            var dup = (byDate[d] || []).some(function (r) { return norm(r.title) === norm(title); });
            if (dup) { skipped.push(d); return; }
            var id = newId('PLAN');
            var doc = Object.assign({ id: id, author: me.name, createdAt: now, updatedAt: '', groupId: gid, calendarId: '' }, base, { date: d });
            ids.push(id); added.push(d);
            tasks.push(store.set('plans', id, doc));
          });
          await Promise.all(tasks);
          dropCache();
          await markSyncDirty();
          if (added.length) {
            var sh = function (d) { return d.slice(5).replace('-', '/'); };
            var range = added.length > 1 ? sh(added[0]) + ' ~ ' + sh(added[added.length - 1]) + ' · ' : sh(added[0]) + ' · ';
            await queuePush(me, nameGa(me.name) + (added.length > 1 ? ' 새 약속 ' + added.length + '개를 잡았어요' : ' 새 약속을 잡았어요'), range + title, 'day:' + added[0]);
          }
          return { id: ids[0] || '', count: added.length, skipped: skipped.length };
        }

        if (form.id) {
          var patch = Object.assign({}, base, { updatedAt: nowText() });
          await store.set('plans', form.id, patch, true);
          dropCache();
          await markSyncDirty();
          return { id: form.id };
        }
        var id = newId('PLAN');
        var newDoc = Object.assign({ id: id, author: me.name, createdAt: nowText(), updatedAt: '', groupId: '', calendarId: '' }, base);
        await store.set('plans', id, newDoc);
        dropCache();
        await markSyncDirty();
        await queuePush(me, nameGa(me.name) + (date ? ' 새 약속을 잡았어요' : ' 하고 싶은 걸 적었어요'),
          (date ? date.slice(5).replace('-', '/') + ' · ' : '') + title, date ? 'day:' + date : 'list:wish');
        return { id: id };
      },

      async api_deletePlan(id, scope) {
        meOrThrow();
        if (!id) throw new Error('삭제할 일정이 없어요.');
        var plans = await store.list('plans');
        var diaries = await store.list('diaries');
        var notes = await store.list('notes');
        var ids = [id], kept = 0;
        if (scope === 'group') {
          var target = plans.filter(function (p) { return p.id === id; })[0];
          if (target && target.groupId) {
            var linked = {};
            diaries.forEach(function (d) { if (d.planId) linked[d.planId] = true; });
            ids = [];
            plans.forEach(function (p) {
              if (p.groupId !== target.groupId) return;
              if (p.id === id || (p.status !== '완료' && !linked[p.id])) ids.push(p.id); else kept++;
            });
          }
        }
        var gone = {};
        ids.forEach(function (x) { gone[x] = true; });
        var ops = ids.map(function (pid) { return store.del('plans', pid); });
        diaries.forEach(function (d) {
          if (gone[d.planId]) ops.push(store.set('diaries', d.id, { planId: '' }, true));
        });
        notes.forEach(function (n) {
          if (gone[n.planId]) ops.push(store.del('notes', n.id));
        });
        await Promise.all(ops);
        dropCache();
        await markSyncDirty();
        return { ok: true, deleted: ids.length, kept: kept };
      },

      async api_saveDiary(form) {
        var me = meOrThrow();
        form = form || {};
        var date = requireDate(form.date);
        var title = clean(form.title, 100);
        var content = clean(form.content, 20000);
        if (!title && !content) throw new Error('제목이나 내용 중 하나는 적어주세요.');
        var planId = clean(form.planId, 50);

        if (planId) {
          var p = await store.get('plans', planId);
          if (!p) throw new Error('연결할 약속을 찾을 수 없어요.');
          await store.set('plans', planId, { status: '완료', updatedAt: nowText() }, true);
        }
        if (form.id) {
          var before = await store.get('diaries', form.id);
          await store.set('diaries', form.id, { date: date, title: title, content: content, planId: planId, updatedAt: nowText() }, true);
          if (before && before.planId && before.planId !== planId) await revertPlanIfUnlinked(before.planId);
          dropCache();
          await markSyncDirty();
          return { id: form.id };
        }
        var id = newId('DIARY');
        await store.set('diaries', id, {
          id: id, date: date, title: title, content: content, planId: planId,
          author: me.name, createdAt: nowText(), updatedAt: ''
        });
        dropCache();
        await markSyncDirty();
        recentDiaryPush[id] = Date.now();
        await queuePush(me, nameGa(me.name) + ' 새 일기를 남겼어요', title || content.slice(0, 40), 'day:' + date);
        return { id: id };
      },

      async api_deleteDiary(id) {
        meOrThrow();
        if (!id) throw new Error('삭제할 일기가 없어요.');
        var before = await store.get('diaries', id);
        await store.del('diaries', id);
        if (before && before.planId) { await revertPlanIfUnlinked(before.planId); await markSyncDirty(); }
        var photos = await store.list('photos');
        var ops = [];
        photos.forEach(function (ph) {
          if (ph.diaryId === id) ops.push(store.set('photos', ph.id, { diaryId: '' }, true));
        });
        await Promise.all(ops);
        dropCache();
        return { ok: true };
      },

      async api_recordVisit(form) {
        var me = meOrThrow();
        form = form || {};
        var planId = clean(form.planId, 50);
        var note = clean(form.note, NOTE_MAX);
        var content = clean(form.content, 20000);
        var plan = await store.get('plans', planId);
        if (!plan) throw new Error('약속을 찾을 수 없어요.');
        var visitDate = plan.date || (form.date ? requireDate(form.date, '다녀온 날짜') : '');
        if (!visitDate) throw new Error('다녀온 날짜를 골라주세요.');
        var patch = { status: '완료', updatedAt: nowText() };
        if (!plan.date) patch.date = visitDate;
        await store.set('plans', planId, patch, true);
        if (note) await upsertNote(planId, me.name, note);

        var diaryId = '';
        if (form.withDiary || content) {
          var diaries = await store.list('diaries');
          var existing = diaries.filter(function (d) { return d.planId === planId; })[0];
          if (existing) {
            diaryId = existing.id;
            if (content) {
              var merged = existing.content ? existing.content + '\n\n' + content : content;
              await store.set('diaries', diaryId, { content: merged.slice(0, 20000), updatedAt: nowText() }, true);
            }
          } else {
            diaryId = newId('DIARY');
            await store.set('diaries', diaryId, {
              id: diaryId, date: visitDate, title: plan.title, content: content,
              planId: planId, author: me.name, createdAt: nowText(), updatedAt: ''
            });
          }
        }
        dropCache();
        await markSyncDirty();
        if (note || content || form.withDiary) {
          if (diaryId) recentDiaryPush[diaryId] = Date.now();
          await queuePush(me, nameGa(me.name) + ' 다녀온 기록을 남겼어요', plan.title + (note ? ' · ' + note : ''), 'day:' + visitDate);
        }
        return { diaryId: diaryId };
      },

      async api_saveNote(planId, text) {
        var me = meOrThrow();
        planId = clean(planId, 50);
        text = clean(text, NOTE_MAX);
        var plan = await store.get('plans', planId);
        if (!plan) throw new Error('약속을 찾을 수 없어요.');
        var isNew = false;
        if (text) {
          isNew = await upsertNote(planId, me.name, text);
        } else {
          var notes = await store.list('notes');
          var mine = notes.filter(function (n) { return n.planId === planId && n.author === me.name; })[0];
          if (mine) await store.del('notes', mine.id);
        }
        dropCache();
        if (isNew) {
          await queuePush(me, nameGa(me.name) + ' 한 줄 소감을 남겼어요', plan.title + ' · ' + text, plan.date ? 'day:' + plan.date : '');
        }
        return { ok: true };
      },

      async api_saveAnniv(form) {
        var me = meOrThrow();
        form = form || {};
        var name = clean(form.name, 30);
        if (!name) throw new Error('이름을 적어주세요 (예: 봄이 생일).');
        var date = requireDate(form.date);
        var fields = { name: name, date: date, yearly: form.yearly !== false, celebrate: !!form.celebrate };
        if (form.id) {
          await store.set('annivs', form.id, fields, true);
          dropCache();
          return { id: form.id };
        }
        var id = newId('ANNIV');
        await store.set('annivs', id, Object.assign({ id: id, author: me.name, createdAt: nowText() }, fields));
        dropCache();
        return { id: id };
      },

      async api_deleteAnniv(id) {
        meOrThrow();
        await store.del('annivs', id);
        dropCache();
        return { ok: true };
      },

      async api_uploadPhoto(form) {
        var me = meOrThrow();
        form = form || {};
        var date = requireDate(form.date);
        var diaryId = clean(form.diaryId, 50);
        if (diaryId) {
          var d = await store.get('diaries', diaryId);
          if (!d) throw new Error('연결할 일기를 찾을 수 없어요.');
        }
        var id = newId('PHOTO');
        var pair = await Promise.all([fitDataUrl(form.full, 850000), fitDataUrl(form.thumb, 180000)]);
        var photo = {
          id: id, date: date, diaryId: diaryId, caption: clean(form.caption, 200),
          uploader: me.name, createdAt: nowText()
        };
        await Promise.all([
          store.set('photos', id, photo),
          store.set('photo_fulls', id, { id: id, dataUrl: pair[0] }),
          store.set('photo_thumbs', id, { id: id, dataUrl: pair[1] })
        ]);
        dropCache();
        var nowMs = Date.now();
        var skipDiary = diaryId && recentDiaryPush[diaryId] && (nowMs - recentDiaryPush[diaryId]) < PHOTO_PUSH_COOLDOWN;
        var skipBurst = recentPhotoPush[date] && (nowMs - recentPhotoPush[date]) < PHOTO_PUSH_COOLDOWN;
        if (!skipDiary && !skipBurst) {
          recentPhotoPush[date] = nowMs;
          var body = date.slice(5).replace('-', '/') + (photo.caption ? ' · ' + photo.caption : '');
          await queuePush(me, nameGa(me.name) + ' 새 사진을 올렸어요', body, 'day:' + date);
        }
        return photo;
      },

      async api_uploadCover(form) {
        var me = meOrThrow();
        form = form || {};
        var id = newId('PHOTO');
        var pair = await Promise.all([fitDataUrl(form.full, 850000), fitDataUrl(form.thumb, 180000)]);
        var photo = { id: id, date: '', diaryId: '', caption: '대표 사진', uploader: me.name, createdAt: nowText() };
        await Promise.all([
          store.set('photos', id, photo),
          store.set('photo_fulls', id, { id: id, dataUrl: pair[0] }),
          store.set('photo_thumbs', id, { id: id, dataUrl: pair[1] })
        ]);
        await replaceCover(id);
        dropCache();
        await queuePush(me, nameGa(me.name) + ' 대표 사진을 바꿨어요', '홈 화면 대표 사진', '');
        return photo;
      },

      async api_deletePhoto(id) {
        meOrThrow();
        var row = await store.get('photos', id);
        if (!row) throw new Error('사진을 찾을 수 없어요.');
        var cfg = (await store.get('meta', 'config')) || {};
        var ops = [
          store.del('photos', id),
          store.del('photo_thumbs', id),
          store.del('photo_fulls', id)
        ];
        if (cfg.coverPhotoId === id) ops.push(store.set('meta', 'config', { coverPhotoId: '' }, true));
        await Promise.all(ops);
        dropCache();
        return { ok: true };
      },

      async api_getThumbs(photoIds) {
        meOrThrow();
        var ids = (photoIds || []).slice(0, 40);
        var docs = await Promise.all(ids.map(function (id) { return store.get('photo_thumbs', id); }));
        var out = {};
        ids.forEach(function (id, i) { if (docs[i] && docs[i].dataUrl) out[id] = docs[i].dataUrl; });
        return out;
      },

      async api_getPhoto(photoId) {
        meOrThrow();
        if (!photoId) return '';
        var doc = await store.get('photo_fulls', photoId);
        return (doc && doc.dataUrl) || '';
      },

      async api_setMyName(name) {
        var me = meOrThrow();
        name = clean(name, 20);
        if (!name) throw new Error('이름을 적어주세요.');
        var cfg = (await store.get('meta', 'config')) || { users: [] };
        var users = cfg.users || [];
        var emailLow = me.email.toLowerCase();
        if (users.some(function (u) { return u.name === name && String(u.email || '').toLowerCase() !== emailLow; })) {
          throw new Error('다른 사람이 이미 쓰는 이름이에요.');
        }
        var oldName = me.name;
        if (name === oldName) return { name: name };
        var cols = [
          ['plans', 'author'], ['diaries', 'author'], ['photos', 'uploader'],
          ['notes', 'author'], ['annivs', 'author'], ['closet', 'author'], ['outfits', 'author']
        ];
        for (var i = 0; i < cols.length; i++) {
          var col = cols[i][0], field = cols[i][1];
          var items = await store.list(col);
          var updates = items.filter(function (x) { return x[field] === oldName; }).map(function (x) {
            var patch = {}; patch[field] = name;
            return store.set(col, x.id, patch, true);
          });
          if (updates.length) await Promise.all(updates);
        }
        users.forEach(function (u) { if (String(u.email || '').toLowerCase() === emailLow) u.name = name; });
        await store.set('meta', 'config', { users: users }, true);
        me.name = name;
        dropCache();
        return { name: name };
      },

      async api_saveSettings(form) {
        meOrThrow();
        form = form || {};
        if (form.startDate !== undefined) {
          if (form.startDate) requireDate(form.startDate, '처음 만난 날');
          await store.set('meta', 'config', { startDate: form.startDate || '' }, true);
        }
        if (form.coverPhotoId !== undefined) {
          if (form.coverPhotoId) {
            var ph = await store.get('photos', form.coverPhotoId);
            if (!ph) throw new Error('대표 사진으로 고른 사진을 찾을 수 없어요.');
          }
          await replaceCover(form.coverPhotoId || '');
        }
        dropCache();
        return { ok: true };
      },

      async api_getCloset() {
        meOrThrow();
        var pair = await Promise.all([store.list('closet'), store.list('outfits')]);
        return {
          clothes: pair[0],
          outfits: pair[1].sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; })
        };
      },

      async api_saveClothing(form) {
        var me = meOrThrow();
        form = form || {};
        var name = clean(form.name, 40), type = clean(form.type, 10), color = clean(form.color, 20);
        var detail = clean(form.detail, 20), material = clean(form.material, 20);
        var types = ['상의', '하의', '아우터', '신발'];
        if (!name) throw new Error('옷 이름을 적어주세요.');
        if (types.indexOf(type) < 0) throw new Error('옷 종류를 골라주세요.');
        if (!color) throw new Error('색상을 골라주세요.');
        if (!isAllowedClothingDetail(type, detail)) throw new Error('옷 세부 종류가 맞지 않아요. 다시 골라주세요.');
        if (type === '아우터' && CLOSET_MATERIALS.indexOf(material) < 0) throw new Error('아우터 재질을 골라주세요.');
        if (type !== '아우터') material = '';
        var fields = { name: name, type: type, color: color, detail: detail, material: material };
        if (form.id) {
          await store.set('closet', form.id, fields, true);
          return { id: form.id };
        }
        var id = newId('CLOTH');
        await store.set('closet', id, Object.assign({ id: id, author: me.name, createdAt: nowText() }, fields));
        return { id: id };
      },

      async api_deleteClothing(id) {
        meOrThrow();
        if (!id) throw new Error('지울 옷이 없어요.');
        var outfits = await store.list('outfits');
        var used = outfits.some(function (o) {
          return o.topId === id || o.bottomId === id || o.outerId === id || o.shoesId === id;
        });
        if (used) throw new Error('저장된 착장에 사용 중인 옷이에요. 착장을 바꾼 뒤 지워주세요.');
        await store.del('closet', id);
        return { ok: true };
      },

      async api_saveOutfit(form) {
        var me = meOrThrow();
        form = form || {};
        var date = requireDate(form.date, '입을 날짜');
        var sel = {
          topId: clean(form.topId, 40), bottomId: clean(form.bottomId, 40),
          outerId: clean(form.outerId, 40), shoesId: clean(form.shoesId, 40)
        };
        var note = clean(form.note, 200);
        if (!sel.topId && !sel.bottomId && !sel.outerId && !sel.shoesId) throw new Error('옷을 하나 이상 골라주세요.');
        var clothesList = await store.list('closet');
        var byId = {};
        clothesList.forEach(function (c) { byId[c.id] = c; });
        var typeMap = { topId: '상의', bottomId: '하의', outerId: '아우터', shoesId: '신발' };
        Object.keys(sel).forEach(function (k) {
          var cid = sel[k];
          if (!cid) return;
          if (!byId[cid]) throw new Error('고른 옷을 찾을 수 없어요. 옷장 화면을 새로고침해 주세요.');
          if (byId[cid].type !== typeMap[k]) throw new Error('옷 종류가 맞지 않아요. 다시 골라주세요.');
        });
        var outfits = await store.list('outfits');
        var old = outfits.filter(function (o) { return o.date === date; })[0];
        var fields = Object.assign({ date: date, note: note, author: me.name, createdAt: nowText() }, sel);
        if (old) {
          await store.set('outfits', old.id, fields, true);
          return { id: old.id };
        }
        var id = newId('OUTFIT');
        await store.set('outfits', id, Object.assign({ id: id }, fields));
        return { id: id };
      },

      async api_aiFillPlan(text) {
        meOrThrow();
        text = String(text || '').trim().slice(0, 300);
        if (!text) throw new Error('어떤 약속인지 적어 주세요.');
        var aiDoc = await store.get('meta', 'ai');
        var key = aiDoc && aiDoc.geminiKey;
        if (!key) throw new Error('AI 키가 아직 없어요. 설정을 확인해 주세요.');

        var now = kstNow();
        var dObj = new Date(Date.UTC(now.y, now.m - 1, now.d));
        var dowTxt = '일월화수목금토'.charAt(dObj.getUTCDay());
        var today = now.y + '-' + pad2(now.m) + '-' + pad2(now.d) + ' ' + dowTxt + '요일';
        var prompt = [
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
        var payload = JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' }, date: { type: 'STRING' }, time: { type: 'STRING' },
                endTime: { type: 'STRING' }, place: { type: 'STRING' }, memo: { type: 'STRING' },
                who: { type: 'STRING', enum: ['지니', '보미', '우리'] }, reply: { type: 'STRING' }
              },
              required: ['title', 'date', 'time', 'endTime', 'place', 'memo', 'who', 'reply']
            }
          }
        });
        var models = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-flash-lite-latest'];
        var res, code, bodyText = '';
        for (var i = 0; i < models.length; i++) {
          res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: payload
          });
          code = res.status;
          if (code !== 503) break;
          if (i < models.length - 1) await new Promise(function (r) { setTimeout(r, 1000); });
        }
        if (code === 503) throw new Error('AI가 지금 붐벼요. 잠시 뒤 다시 보내 주세요.');
        if (code === 429) throw new Error('오늘 AI 무료 사용량을 다 썼어요. 직접 적어 주세요.');
        bodyText = await res.text();
        if (code !== 200) throw new Error('AI가 답을 못 했어요(' + code + '). 직접 적어 주세요.');

        var parsed = null;
        try {
          var rawJson = JSON.parse(bodyText);
          var txt = rawJson.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('');
          parsed = JSON.parse(txt);
        } catch (e) { parsed = null; }
        if (!parsed) throw new Error('알아듣지 못했어요. 날짜와 할 일을 같이 적어 주세요.');

        var s = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n); };
        var hm = function (v) { v = s(v, 5).replace(/^(\d):/, '0$1:'); return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''; };
        var date = s(parsed.date, 10), time = hm(parsed.time), endTime = hm(parsed.endTime), who = s(parsed.who, 2);
        return {
          title: s(parsed.title, 100),
          date: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date) ? date : '',
          time: time,
          endTime: time && endTime > time ? endTime : '',
          place: s(parsed.place, 200),
          memo: s(parsed.memo, 2000),
          who: /(봄이|보미|지니)(이랑|랑|하고|와|과)|같이/.test(text) || ['지니', '보미', '우리'].indexOf(who) < 0 ? '우리' : who,
          reply: s(parsed.reply, 300)
        };
      },

      async api_pushTest() {
        var me = meOrThrow();
        await queuePush(me, '시험 알림', '누르면 오늘 날짜 화면이 열려요.', 'day:' + todayText());
        var pm = await store.get('meta', 'push_status');
        return pushStatus(me, pm);
      }
    };

    return api;
  }

  /* ── 브라우저 실행: Firebase Auth + Firestore 연결 + google.script.run 브리지 ── */
  function initBrowser(fbConfig) {
    if (!root.firebase) throw new Error('Firebase SDK가 로드되지 않았어요.');
    var app = root.firebase.apps.length ? root.firebase.app() : root.firebase.initializeApp(fbConfig);
    var auth = app.auth();
    var db = app.firestore();
    try { db.enablePersistence({ synchronizeTabs: true }).catch(function () {}); } catch (e) {}

    var store = {
      async list(col) {
        var snap = await db.collection(col).get();
        return snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
      },
      async get(col, id) {
        var snap = await db.collection(col).doc(id).get();
        return snap.exists ? Object.assign({ id: snap.id }, snap.data()) : null;
      },
      async set(col, id, data, merge) {
        await db.collection(col).doc(id).set(data, merge ? { merge: true } : undefined);
      },
      async del(col, id) {
        await db.collection(col).doc(id).delete();
      }
    };

    var currentMe = null;
    /* 알림이 가리킨 화면 열기 — 정해진 모양(그날·목록 칸)만 허용 */
    function openGoSafe(goVal, delay) {
      if (typeof root.openGo !== 'function' || !/^(day:\d{4}-\d\d-\d\d|list:(wish|upcoming))$/.test(goVal)) return;
      setTimeout(function () { root.openGo(goVal); }, delay);
    }
    var readyResolve = null;
    var authReady = new Promise(function (res) { readyResolve = res; });
    var resolvedOnce = false;

    var api = createApi(store, function () { return currentMe; });

    function gateEl() { return document.getElementById('fbAuthGate'); }
    function showGate(mode, msg) {
      var g = gateEl();
      if (!g) return;
      g.classList.remove('hidden');
      var btn = document.getElementById('fbLoginBtn');
      var outBtn = document.getElementById('fbLogoutBtn');
      var status = document.getElementById('fbAuthMsg');
      if (status) status.textContent = msg || '';
      if (btn) btn.classList.toggle('hidden', mode !== 'signin');
      if (outBtn) outBtn.classList.toggle('hidden', mode !== 'denied');
    }
    function hideGate() {
      var g = gateEl();
      if (g) g.classList.add('hidden');
    }

    async function handleLoginClick() {
      var btn = document.getElementById('fbLoginBtn');
      if (btn) { btn.disabled = true; btn.textContent = '구글 로그인 중…'; }
      var provider = new root.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await auth.signInWithPopup(provider);
      } catch (e) {
        var code = e && e.code || '';
        if (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user' || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '')) {
          try { await auth.signInWithRedirect(provider); return; } catch (e2) { e = e2; }
        }
        if (btn) { btn.disabled = false; btn.textContent = 'Google 계정으로 로그인'; }
        showGate('signin', '로그인에 실패했어요: ' + (e && e.message || e));
      }
    }

    function wireButtons() {
      var btn = document.getElementById('fbLoginBtn');
      var outBtn = document.getElementById('fbLogoutBtn');
      if (btn) btn.onclick = handleLoginClick;
      if (outBtn) outBtn.onclick = function () { auth.signOut(); };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireButtons);
    else wireButtons();

    auth.getRedirectResult().catch(function (e) {
      if (e && e.message) showGate('signin', '로그인 오류: ' + e.message);
    });

    root.__wooriIdToken = function () {
      return auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve('');
    };
    root.wooriSignOut = function () { return auth.signOut().then(function () { location.reload(); }); };

    auth.onAuthStateChanged(async function (user) {
      if (!user || !user.email) {
        currentMe = null;
        showGate('signin', '등록된 두 사람만 들어올 수 있어요.');
        return;
      }
      var emailLow = user.email.toLowerCase();
      try {
        showGate('loading', '우리 기록장을 여는 중…');
        var allowDoc = await db.collection('allowed_users').doc(emailLow).get();
        if (!allowDoc.exists) {
          currentMe = null;
          showGate('denied', '등록되지 않은 계정이에요 (' + user.email + ')');
          return;
        }
        var cfg = await store.get('meta', 'config');
        var users = (cfg && cfg.users) || [];
        var found = users.filter(function (u) { return String(u.email || '').toLowerCase() === emailLow; })[0];
        currentMe = {
          email: emailLow,
          name: (found && found.name) || (allowDoc.data() && allowDoc.data().name) || '나'
        };
        /* 알림 토큰(?fcm=...) 처리 */
        var fcmMatch = /[?&]fcm=([^&]+)/.exec(location.search);
        if (fcmMatch && fcmMatch[1]) {
          var token = decodeURIComponent(fcmMatch[1]);
          if (/^[\w:-]{20,400}$/.test(token)) {
            var pm = (await store.get('meta', 'push_status')) || { tokens: {} };
            var allT = pm.tokens || {};
            Object.keys(allT).forEach(function (k) { allT[k] = (allT[k] || []).filter(function (t) { return t !== token; }); });
            allT[emailLow] = [token].concat(allT[emailLow] || []).slice(0, 5);
            await store.set('meta', 'push_status', { tokens: allT }, true);
          }
          try { history.replaceState(null, '', location.pathname); } catch (e) {}
        }
        hideGate();
        if (!resolvedOnce) {
          resolvedOnce = true;
          readyResolve(currentMe);
          var goMatch = /[?&]go=([^&]+)/.exec(location.search);
          if (goMatch && goMatch[1]) openGoSafe(decodeURIComponent(goMatch[1]), 250);
          /* 앱이 이미 떠 있을 때 알림을 누르면 sw.js가 보내 줌 */
          if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (ev) {
            if (ev.data && ev.data.wooriGo) openGoSafe(String(ev.data.wooriGo), 0);
          });
        }
      } catch (err) {
        currentMe = null;
        var msg = (err && err.code === 'permission-denied')
          ? '등록되지 않은 계정이에요 (' + user.email + ')'
          : '연결을 확인해 주세요: ' + (err && err.message || err);
        showGate('denied', msg);
      }
    });

    /* google.script.run 호환 브리지 */
    function makeRunner(onOk, onErr) {
      return new Proxy({}, {
        get: function (_, fn) {
          if (fn === 'withSuccessHandler') return function (cb) { return makeRunner(cb, onErr); };
          if (fn === 'withFailureHandler') return function (cb) { return makeRunner(onOk, cb); };
          return function () {
            var args = Array.prototype.slice.call(arguments);
            authReady.then(function () {
              if (typeof api[fn] !== 'function') throw new Error('지원하지 않는 기능이에요: ' + String(fn));
              return api[fn].apply(null, args);
            }).then(function (res) {
              if (onOk) onOk(res);
            }, function (err) {
              if (onErr) onErr(err instanceof Error ? err : new Error(String(err)));
            });
          };
        }
      });
    }

    root.google = {
      script: {
        run: makeRunner(null, null),
        history: { push: function () {}, replace: function () {}, setChangeHandler: function () {} }
      }
    };
    root.WooriFirebase = { auth: auth, db: db, api: api, authReady: authReady };
  }

  var exported = {
    createApi: createApi, initBrowser: initBrowser,
    todayText: todayText, nowText: nowText, requireDate: requireDate,
    expandDates: expandDates, shiftDate: shiftDate, guessWho: guessWho, nameGa: nameGa
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.WooriFb = exported;
})(typeof window !== 'undefined' ? window : globalThis);
