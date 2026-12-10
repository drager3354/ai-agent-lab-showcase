// 화면 동작: 저장·화면 전환·그리기·버튼. 게임 규칙은 game.js, 모양은 style.css
// 저장 키는 고정: 게임을 고쳐도 저장이 이어진다(11-19 전엔 고칠 때마다 키를 바꿔 배포 때마다 모두의 저장이 지워졌다).
// 저장 구조가 바뀌면 Game.revive가 빈 칸을 채운다. OLD_KEY는 고정 전 마지막 저장 — 처음 한 번만 옮긴다.
const KEY = 'textrpg-save', OLD_KEY = 'textrpg-proto-v121';
let s = null, raw = null;
try {
  raw = localStorage.getItem(KEY);
  if (raw === null && (raw = localStorage.getItem(OLD_KEY)) !== null) { localStorage.setItem(KEY, raw); localStorage.removeItem(OLD_KEY); }
  let o = raw && JSON.parse(raw);
  // 심연행 404 시험 저장(ver:2)이 남아 있으면 백업해 둔 원래 잿불 저장을 우선 복원한다
  if (o && o.ver === 2) {
    const bak = localStorage.getItem(KEY + '-v1-backup');
    o = bak ? JSON.parse(bak) : null;
  }
  if (o && typeof o === 'object') s = Game.revive(o);
} catch (e) { s = null; try { if (raw) localStorage.setItem(KEY + '-broken', raw); } catch (e2) {} } // 깨진 저장은 지우지 않고 옆에 남긴다(새로 시작하면 덮어써지므로)
const hasSave = !!(s && s.intro);
const INTRO = [ // 임시 도입부(분위기는 구현하며 결정) — 웹소설 작법을 참고해 고쳐 봤다가 원래 것이 더 낫다고 해서 되돌림(10-28 사용자)
  '눈을 뜨니 낯선 들판이다.',
  '기억나는 건 하나뿐이다. 나는 한 번 죽었다.',
  '그런데 이상하게, 몸은 가볍다. 손에는 낡은 검이 쥐어져 있다.',
  '멀리서 슬라임 한 마리가 이쪽을 보고 있다.',
  '어디로 갈지는, 내가 정한다.',
];
const $ = id => document.getElementById(id);
function show(id) { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('hidden', e.id !== id); document.body.classList.toggle('on-title', id === 'title'); if (id !== 'game') document.body.style.background = ''; updateMood(id); } // 사냥터 하늘색이 죽음·이름 화면에 남지 않게
// 화면에 맞는 배경음: 제목·도입=title, 마을=town, 사냥터=field, 죽은 직후(묘비 카드·이름 짓기)=death
function updateMood(id) {
  id = id || (document.querySelector('.screen:not(.hidden)') || {}).id;
  if (!s) return;
  let m = 'title';
  if (id === 'death') m = 'death';
  else if (id === 'naming') m = s.graves.length ? 'death' : 'title';
  else if (id === 'game') m = s.ground ? (s.rare ? 'boss' : ('field_' + s.ground)) : ($('deathCard') && !$('deathCard').classList.contains('hidden') ? 'death' : 'town');
  Music.mood(m);
}
const soundTxt = () => Music.isMuted() ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
$('muteBtn').onclick = () => { Music.toggle(); $('muteBtn').textContent = soundTxt(); };
$('muteBtn').textContent = soundTxt();
if ($('bgmRange') && Music.getBgmVol) {
  const bp = Math.round(Music.getBgmVol() * 100);
  $('bgmRange').value = bp;
  if ($('bgmPct')) $('bgmPct').textContent = bp + '%';
  $('bgmRange').oninput = () => {
    const v = +$('bgmRange').value;
    if ($('bgmPct')) $('bgmPct').textContent = v + '%';
    Music.setBgmVol(v / 100);
  };
}
if ($('sfxRange') && Music.getSfxVol) {
  const sp = Math.round(Music.getSfxVol() * 100);
  $('sfxRange').value = sp;
  if ($('sfxPct')) $('sfxPct').textContent = sp + '%';
  $('sfxRange').oninput = () => {
    const v = +$('sfxRange').value;
    if ($('sfxPct')) $('sfxPct').textContent = v + '%';
    Music.setSfxVol(v / 100);
  };
  $('sfxRange').onchange = () => { Music.sfx('hit', { mon: 'slime' }); };
}
let staleTab = false;
window.addEventListener('storage', e => {
  if (e.key === 'textrpg-mute') { Music.syncMute(); $('muteBtn').textContent = soundTxt(); }
  else if (e.key === KEY && e.newValue) {
    staleTab = true; clearInterval(timer); timer = null;
    askConfirm({ title: '⚠ 다른 창에서 진행 중', body: '다른 탭이나 창에서 게임이 저장되었습니다. 기록 덮어쓰기를 막기 위해 이 창을 멈췄습니다.', okLabel: '최신 기록 불러오기', onOk: () => location.reload() });
  }
});
for (let i = 0; i < 22; i++) { const e = document.createElement('i'); e.className = 'ember'; e.style.cssText = 'left:' + Math.random() * 100 + '%;--dx:' + (Math.random() * 80 - 40) + 'px;animation-duration:' + (6 + Math.random() * 8) + 's;animation-delay:' + -Math.random() * 12 + 's'; $('title').appendChild(e); }
{ const tb = document.querySelector('.townbanner'); if (tb) for (let i = 0; i < 8; i++) { const e = document.createElement('i'); e.className = 'b-ember'; e.style.cssText = 'left:' + (41 + Math.random() * 12) + '%;animation-duration:' + (3.4 + Math.random() * 2.6) + 's;animation-delay:' + (-Math.random() * 5) + 's'; tb.appendChild(e); } }
{ const pf = $('poisonFx'); if (pf) { const xs = [6, 14, 23, 32, 41, 50, 59, 68, 77, 85, 92, 18]; xs.forEach((x, i) => { const b = document.createElement('i'), sz = 5 + (i * 7 % 7); b.className = 'pb'; b.style.cssText = 'left:' + x + '%;width:' + sz + 'px;height:' + sz + 'px;--sw:' + ((i % 2 ? 1 : -1) * (4 + (i % 5))) + 'px;--dur:' + (1.7 + (i % 5) * 0.28).toFixed(2) + 's;animation-delay:' + (-(i * 0.37)).toFixed(2) + 's'; pf.appendChild(b); }); } }
const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const graveHead = g => (g.retire ? '🏁 ' : '☠ ') + esc(g.name) + (g.retire ? ' 은퇴' : ' 여기 잠들다');
const graveLine = g => esc(g.name) + (g.race ? '(' + esc(g.race) + ')' : '') + ' Lv.' + g.L + ' — ' + (g.retire ? '은퇴' : esc(g.ground) + '에서 ' + esc(g.by) + '에게 ' + (g.how ? esc(g.how) + ' ' : '') + '당했다') + (g.dmg ? ' (마지막 일격 ' + g.dmg + ', 체력 ' + g.hpBefore + '에서)' : '') + ' · 처치 ' + g.kills + ' · 행동 ' + g.acts + '번' + (g.fled ? ' · 도망 ' + g.fled + '번' : '');
const pct = (a, b) => Math.max(0, Math.min(100, a / b * 100)) + '%';
function save(keep) { if (staleTab) return; try { if (!keep) s.savedAt = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} } // 저장한 때를 적어 둬야 꺼 둔 동안을 셀 수 있다(keep=true면 때를 안 고침)
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c % 28 !== 0 ? a : b); }; // josa('슬라임','을','를') → 슬라임을
// 목표 한 줄: 지금 뭘 하면 되는지. {text, pct}(pct는 막대가 있을 때만)
function goalText(s) {
  const G = Game.GROUNDS, cl = s.cleared || {}, g = Game.gOf(s.ground);
  if (g && !(s.bossDown || {})[g.id]) { const ex = Math.floor(Math.min(100, (s.ex || {})[g.id] || 0)), st = Game.bossStage(s, g.id); return st === 'found' ? { text: josa(g.boss, '이', '가') + ' 길목에서 기다린다', pct: 100 } : st === 'near' ? { text: g.boss + '의 기척이 짙다 · 탐험 ' + ex + '%', pct: ex } : { text: g.boss + '까지 탐험 ' + ex + '%', pct: ex }; }
  let i = g ? G.indexOf(g) + 1 : G.findIndex(x => !cl[x.id]); // 사냥터에서 주인을 잡았으면 그 다음 사냥터, 마을이면 아직 못 깬 첫 사냥터
  if (i < 1 || i >= G.length) i = G.findIndex(x => !cl[x.id]);
  if (i < 0) i = G.findIndex(x => !(s.bossDown || {})[x.id]); // 영구로 다 깬 뒤엔 이번 생에서 아직 못 잡은 주인
  if (i < 0) return { text: '네 주인을 모두 쓰러뜨렸다 — ' + (g ? '마을로 돌아가 ' : '') + '은퇴하면 영혼 조각 +' + Game.retirePoints(s) };
  const n = G[i], prev = G[i - 1];
  if (i === 0 && !g) return { text: '목표: ' + n.name + ' 끝까지 탐험해 ' + josa(n.boss, '을', '를') + ' 쓰러뜨린다' };
  if (prev && !cl[prev.id]) return { text: josa(prev.boss, '이', '가') + ' 쥔 등불을 밝히면 ' + n.name + '의 안개가 걷힌다' };
  return { text: '다음: ' + n.name + ' (추천 Lv.' + n.rec + ', 지금 Lv.' + s.L + ')' };
}

let townView = 'menu';
const VIEWS = { ground: 'dGround', status: 'dEquip', soul: 'dShop', grave: 'dGrave', ach: 'dAch', set: 'dSet' };
function setView(v) { townView = v; for (const k in VIEWS) $(VIEWS[k]).open = (k === v); render(); hintKeys(); window.scrollTo(0, 0); }
for (const b of document.querySelectorAll('button[data-v]')) b.onclick = () => setView(b.dataset.v);
$('priestBtn').onclick = () => { Game.cure(s); save(); render(); };
$('innBtn').onclick = () => { Music.sfx('rest'); Game.inn(s); save(); render(); };
$('streetBtn').onclick = () => { Music.sfx('rest'); Game.street(s); save(); render(); };
$('sellBtn').onclick = () => { Game.sellMats(s); save(); render(); };
// 인게임 확인 모달 (브라우저/앱 기본 confirm 팝업 대신 게임 분위기 유지)
let cfAct = null;
function closeConfirm() { $('confirmModal').classList.add('hidden'); cfAct = null; gStart = lastT = Date.now(); }
function askConfirm({ title, body, okLabel, danger, onOk }) {
  $('cfTitle').textContent = title || '확인';
  $('cfBody').textContent = body || '';
  const ok = $('cfOk');
  ok.textContent = okLabel || '확인';
  ok.classList.toggle('danger-btn', !!danger);
  cfAct = onOk;
  $('confirmModal').classList.remove('hidden');
}
$('cfCancel').onclick = closeConfirm;
$('cfOk').onclick = () => { const fn = cfAct; closeConfirm(); if (fn) fn(); };
$('confirmModal').onclick = e => { if (e.target === $('confirmModal')) closeConfirm(); };

$('retireBtn').onclick = () => {
  if (!Game.canRetire(s)) return;
  askConfirm({
    title: '🏁 이번 생을 마칠까요?',
    body: '지금 은퇴하면 이 몸은 묘비에 남고, 영혼 조각 +' + Game.retirePoints(s) + '을 받아 새 몸으로 다시 깨어납니다.',
    okLabel: '은퇴한다',
    onOk: () => { Game.retire(s); after(); },
  });
};
$('tBack').onclick = () => setView('menu');
let swapSeen = null; // 마지막으로 보여 준 자동 착용 번호(처음 그릴 땐 지난 것을 다시 띄우지 않는다)
function render() {
  if (s.ground) townView = 'menu';
  $('game').dataset.view = townView;
  for (const k in VIEWS) $(VIEWS[k]).classList.toggle('cur', k === townView);
  const g = Game.gOf(s.ground) || { mon: '(사냥터를 고르세요)', hp: 1, name: '' };
  $('lv').innerHTML = esc(s.name) + ' <small>' + ((Game.RACES[s.race] || {}).n || '') + (((Game.TRAITS || {})[s.trait] || {}).n ? ' · ' + Game.TRAITS[s.trait].n : '') + ' · Lv.' + s.L + '</small>';
  { const gl = goalText(s); $('goalTxt').textContent = gl.text; $('goalBar').classList.toggle('hidden', gl.pct == null); if (gl.pct != null) $('goalBar').firstElementChild.style.width = gl.pct + '%'; }
  if ($('goldChip')) $('goldChip').textContent = '💰 ' + (s.gold || 0) + 'G';
  $('rp').textContent = '✨ ' + s.rp;
  $('hptxt').textContent = Math.max(0, Math.ceil(s.hp - 1e-9)) + ' / ' + Game.maxHp(s);
  { const ch = [], isPois = !!(s.sick && (s.sick.kind === 'poison' || s.sick.name === '독' || s.sick.name === '부식'));
    const meCard = $('game').querySelector('.me');
    if (meCard) meCard.classList.toggle('poisoned', isPois);
    if (s.ache) ch.push(['', '몸살 ' + s.ache, '온몸이 쑤신다 — 맨땅에서 잔 탓에 공격력이 ' + Math.round(Game.ACHE_ATK * 100) + '%로 줄었다. ' + s.ache + '마리 더 쓰러뜨리면 풀리고, 불 앞에서 푹 쉬어도 풀린다.']);
    if (s.sick) ch.push([isPois ? 'poison' : '', (s.sick.ico ? s.sick.ico + ' ' : '') + s.sick.name + ' ' + s.sick.t, s.sick.name + ' — 행동할 때마다 최대 체력의 ' + +(s.sick.pct * 100).toFixed(1) + '%씩 깎이고(죽지는 않음) 공격력이 ' + Math.round(s.sick.atk * 100) + '%로 줄어든다. ' + s.sick.t + '번 더 행동하면 낫고, 레벨 업·쉬어가기·약초 치료로도 낫는다.']);
    if (s.daze) ch.push(['daze', (s.daze.k === 'blind' ? '실명 ' : '혼란 ') + s.daze.t, (s.daze.k === 'blind' ? '실명' : '혼란') + ' — 내 공격이 ' + Math.round(Game.DAZE_MISS * 100) + '% 확률로 빗나간다. ' + s.daze.t + '번 더 공격하면 풀린다.']);
    if (s.bless > 0) ch.push(['bless', '✨ 축복 ' + s.bless, '불씨 축복 — 남은 ' + s.bless + '번의 공격 동안 공격력 +25%']);
    if (s.shield > 0.5) ch.push(['sh', '🛡 ' + Math.round(s.shield), '보호막 — 받는 피해를 체력보다 먼저 막아 준다. 다 쓰면 사라진다.']);
    $('stchips').innerHTML = ch.map(c => '<button class="chip ' + c[0] + '" data-tip="' + esc(c[2]) + '">' + esc(c[1]) + '</button>').join(''); if (!ch.length) hideTip(); }
  { const rc = [];
    if (s.oath > 0) rc.push(['oath', '🔥 피의 맹세 ×' + s.oath, '피의 맹세 ×' + s.oath + ' — 경험치·장비·영혼 조각 +' + (s.oath * 35) + '% / 적 공격 +' + (s.oath * 15) + '% (죽으면 해제)']);
    (s.runes || []).forEach(id => { const r = Game.RUNES[id], gn = Game.GRADES[Game.runeGrade(s, id)].n; if (r) rc.push(['', r.ico + ' ' + r.name, '[' + gn + '] ' + r.name + ' — ' + Game.runeDesc(id, Game.runeGrade(s, id))]); });
    $('runeChips').innerHTML = rc.map(c => '<button class="rchip ' + c[0] + '" data-tip="' + esc(c[2]) + '">' + esc(c[1]) + '</button>').join(''); }
  { const mx = Game.maxHp(s), sh = Math.max(0, s.shield || 0), tot = mx + sh; $('hpbar').firstElementChild.style.width = pct(s.hp, tot); lagBar($('hpbar'), parseFloat(pct(s.hp, tot))); $('hpsh').style.left = pct(Math.min(s.hp, mx), tot); $('hpsh').style.width = pct(sh, tot); }
  $('exptxt').textContent = Math.floor(s.exp) + ' / ' + Math.floor(Game.need(s));
  $('expbar').firstElementChild.style.width = pct(s.exp, Game.need(s));
  const exv = Math.min(100, (s.ex || {})[g.id] || 0), spots = Game.SPOTS[g.id] || [], nfound = spots.filter(p => (s.found || {})[g.id + ':' + p.n]).length, bd = (s.bossDown || {})[g.id];
  $('extxt').textContent = '🧭 탐험 ' + Math.floor(exv) + '%' + (bd ? ' · ' + g.boss + ' ✔' : Game.bossStage(s, g.id) === 'found' ? ' · ' + g.boss + ' 출현!' : ' → ' + g.boss);
  { const EFF = { heal: ['💧', '체력 가득 회복'], exp: ['📖', '경험치'], item: ['🎒', '장비 한 개'], soul: ['✨', '영혼 조각 +1'] }, nx = spots.find(p => !(s.found || {})[g.id + ':' + p.n]);
    $('exfound').textContent = '📍 명소 ' + nfound + '/' + spots.length + (nx ? ' · 다음 ' + nx.at + '%' : ' · 모두 찾음');
    $('exmk').innerHTML = spots.map(p => '<b class="' + ((s.found || {})[g.id + ':' + p.n] ? 'on' : '') + '" style="left:' + p.at + '%"></b>').join('');
    $('exlist').classList.toggle('hidden', !exOpen);
    if (exOpen) $('exlist').innerHTML = spots.map((p, k) => { const f = (s.found || {})[g.id + ':' + p.n], e = EFF[p.eff] || ['📍', '']; return f ? '<div class="sp on"><i><img src="img/spot-' + g.id + '-' + k + '.png?v=95" alt="" draggable="false"></i><span>' + esc(p.n) + '</span><small>' + e[1] + '</small></div>' : '<div class="sp"><i>❔</i><span>아직 못 찾았다</span><small>탐험 ' + p.at + '%에서</small></div>'; }).join(''); }
  $('exbar').firstElementChild.style.width = exv + '%';
  const kv = s.ev && lastEv !== null && s.ev.n !== lastEv && s.ground && s.ev.kill && prevFoe;
  if (kv) { holdUntil = Date.now() + HOLD; holdOn = true; clearTimeout(holdTimer); holdTimer = setTimeout(render, HOLD + 30); }
  const holding = Date.now() < holdUntil;
  const fo = Game.foeOf(s, g), mname = fo.n, mmax = fo.max, curFoe = { n: mname, max: mmax, lv: fo.lv || (s.foe && s.foe.lv) || 1, rare: s.rare, ico: s.rare ? '👿' : MONICO[s.ground] || '👾', g: s.ground, role: s.rare ? (s.rare.boss ? 'boss' : 'mut') : (s.foe && s.foe.role) || 'base' };
  const F = holding && prevFoe ? prevFoe : curFoe, fhp = holding ? 0 : s.mhp, back = (!s.rare && s.pack) ? s.pack.length : 0; // 뒤에 대기 중인 무리 수
  $('mtxt').textContent = (F.rare ? '⚠ ' : '') + F.n + ' Lv.' + F.lv + ' 체력 ' + Math.max(0, Math.ceil(fhp - 1e-9)) + ' / ' + F.max;
  $('mbar').firstElementChild.style.width = pct(fhp, F.max);
  $('mbar').firstElementChild.style.background = F.rare ? '#c0392b' : '';
  art($('eico'), F.g, F.role, F.ico, artH(F.role, F.rare, !F.rare && s.pack && s.pack.length > 0)); $('ename').textContent = F.n + ' Lv.' + F.lv;
  const cur = { foe: s.foe, pack: !s.rare && s.pack ? s.pack.slice() : [] }; if (!holding) stageSnap = cur; const SN = holding && stageSnap ? stageSnap : cur; // 쓰러지는 동안엔 쓰러지기 직전 대형을 그대로 보여 준다(다른 적이 사라지지 않게)
  layoutStage(s, SN.foe, SN.pack, F); $('enemy').classList.toggle('rare', !!s.rare); $('enemy').classList.toggle('slime', F.g === 'slime'); $('enemy').dataset.g = F.g || '';
  $('u0hp').textContent = Math.max(0, Math.ceil(fhp - 1e-9)) + '/' + F.max; $('ebar').firstElementChild.style.width = pct(fhp, F.max); lagBar($('ebar'), parseFloat(pct(fhp, F.max)));
  const ev = s.ev;
  let hitAnimMs = 0;
  if (ev && lastEv !== null && ev.n !== lastEv && s.ground && ev.side !== 'counter') {
    const E = $('eico'), G = $('game'), isSlime = ev.mon === 'slime';
    const mHp = v => { $('mtxt').textContent = (F.rare ? '⚠ ' : '') + F.n + ' Lv.' + F.lv + ' 체력 ' + Math.max(0, Math.ceil(v - 1e-9)) + ' / ' + F.max; $('mbar').firstElementChild.style.width = pct(v, F.max); }; // 위쪽 큰 체력바·글자도 타격마다 따로 줄인다(합쳐서 한 번에 줄던 것, 10-30 사용자)
    const slashFx = ev.spark ? ' spark' : ev.fire ? ' fire' : ev.vamp ? ' vamp' : ev.poison ? ' pois' : '';
    const sparkCol = ev.spark ? '#72d8ff' : ev.fire ? '#ff9640' : ev.vamp ? '#eb5472' : ev.poison ? '#98e058' : '#ffd27a';
    if (ev.hits) { // 연타: 두 번 따로 친다(숫자·소리·체력바가 차례로)
      const tot = ev.hits.reduce((a, p) => a + p.d, 0), cap = F.max, eb = $('ebar'); let hp0 = Math.min(cap, fhp + tot), shownHp = hp0;
      if (!ev.kill && tot > 0) { eb.firstElementChild.style.width = pct(hp0, cap); lagBar(eb, parseFloat(pct(hp0, cap))); $('u0hp').textContent = Math.ceil(hp0 - 1e-9) + '/' + cap; mHp(hp0); }
      if (tot > 0) hitAnimMs = (ev.hits.length - 1) * 330 + 440;
      ev.hits.forEach((p, i) => setTimeout(() => {
        if (!ev.kill && p.d > 0) { shownHp = Math.max(fhp, shownHp - p.d); eb.firstElementChild.style.width = pct(shownHp, cap); lagBar(eb, parseFloat(pct(shownHp, cap))); $('u0hp').textContent = Math.max(0, Math.ceil(shownHp - 1e-9)) + '/' + cap; mHp(shownHp); }
        if (i === ev.hits.length - 1 && p.d > 0) retrig(G, 'jolt', 300);
        if (p.d <= 0) { pop($('u0'), 'miss', '빗나감'); Music.sfx('whiff'); return; }
        pop($('u0'), 'enemy' + (p.c ? ' crit' : ''), '-' + p.d);
        if (isSlime) { retrig(E, p.c ? 'slime-hit-big' : 'slime-hit', p.c ? 620 : 560); gooBurst($('u0'), F.role, p.c ? 13 : 9); }
        else { retrig(E, 'hitrec', 300); burst($('u0'), p.c ? '#ffd26a' : sparkCol, p.c ? 11 : 6); }
        retrig(E, 'flash', 100);
        slash((ev.w === 'dagger' || ev.w === 'bow' ? ev.w : 'sword') + slashFx);
        if (p.c) ring($('u0'), '#ffd26a');
        Music.sfx(p.c ? 'crit' : 'hit', ev);
      }, i * 330));
    } else if (ev.dealt > 0) {
      hitAnimMs = ev.crit ? 620 : 560;
      pop($('u0'), 'enemy' + (ev.crit ? ' crit' : ''), '-' + ev.dealt);
      if (isSlime) {
        retrig(E, ev.crit ? 'slime-hit-big' : 'slime-hit', ev.crit ? 620 : 560);
        gooBurst($('u0'), F.role, ev.crit ? 15 : 10);
        if (ev.crit) ring($('u0'), ev.ripBig ? '#ff9440' : '#a4f06e');
      } else {
        if (ev.crit) { retrig(E, 'shake', 360); ring($('u0'), ev.ripBig ? '#ff9440' : '#ffd26a'); } else { retrig(E, 'hitrec', 320); }
        burst($('u0'), ev.crit ? '#ffd26a' : sparkCol, ev.crit ? 14 : 8);
      }
      slash((ev.w === 'dagger' || ev.w === 'bow' ? ev.w : 'sword') + slashFx);
      retrig(E, 'flash', 110); Music.sfx(ev.aim ? 'pierce' : ev.crit && !ev.smash ? 'crit' : 'hit', ev);
      if (ev.crit && ev.smash) { retrig(G, 'quake', 560); retrig($('bang'), 'on', 380); Music.sfx('quake', ev); } else if (ev.crit) { retrig(G, 'jolt', 300); retrig($('bang'), 'soft', 260); }
    }
    if (ev.ignite > 0) { setTimeout(() => { pop($('u0'), 'fx-fire', '☄ 발화 -' + ev.ignite); burst($('u0'), '#ff7e2e', 14); ring($('u0'), '#ff7e2e'); Music.sfx('break'); retrig(G, 'jolt', 280); }, 180); }
    if (ev.spark && ev.dealt > 0 && !ev.ignite) { setTimeout(() => { pop($('u0'), 'fx-spark', '⚡ 벼락 연쇄!'); burst($('u0'), '#72d8ff', 10); ring($('u0'), '#72d8ff'); }, 200); }
    if (ev.vamp > 0) { setTimeout(() => { pop($('game').querySelector('.me'), 'fx-heal', '+' + ev.vamp); }, 160); }
    if (ev.miss && !ev.hits) { pop($('u0'), 'miss', '빗나감'); Music.sfx('whiff'); }
    if (ev.guard) { pop($('game').querySelector('.me'), 'miss', '🛡 방어 태세'); }
    else if (ev.breath) { pop($('game').querySelector('.me'), 'fx-heal', '숨 고르기'); }
    if (ev.kill) setTimeout(() => { Music.sfx('kill', ev); if (isSlime) gooBurst($('u0'), F.role, 14); }, ev.hits ? (ev.hits.length - 1) * 330 + 110 : 110); // 연타면 마지막 타격 뒤에
    if (ev.side === 'foe') { // 적이 먼저 덮치고(0.15초), 닿는 순간에 내가 맞는 효과가 나온다
      const lu = ev.flank != null && ev.flank >= 0 ? document.querySelectorAll('#pack .pk')[ev.flank] : null, el = lu ? lu.firstElementChild : E;
      el.classList.toggle('big', !!ev.heavy); retrig(el, ev.cast ? 'casting' : 'lunge', ev.cast ? 700 : 460); // 주술사는 덮치지 않고 제자리에서 빛나며 주문을 왼다(공격 동작 아니었다는 지적, 10-30)
      setTimeout(() => {
        if (ev.iron) { pop($('game').querySelector('.me'), 'fx-brk', '🔥 잿불의 심장!'); ring($('game').querySelector('.me'), '#ff9640'); Music.sfx('break'); retrig(G, 'quake', 500); }
        else if (ev.took > 0) { pop($('game').querySelector('.me'), ev.blocked ? 'me blk' : 'me', (ev.blocked ? '🛡 막음 -' : '-') + ev.took); retrig(G, 'hit', 380); Music.sfx('hurt', Object.assign({ frac: ev.took / Game.maxHp(s) }, ev)); retrig(G, ev.heavy || ev.ecrit ? 'quake' : 'jolt', ev.heavy || ev.ecrit ? 560 : 300); if (s.hp > 0 && s.hp < Game.maxHp(s) * 0.3) setTimeout(() => Music.sfx('beat'), 520); } // 체력이 바닥이면 맞은 뒤 심장 소리
        else if (ev.perfect) { pop($('game').querySelector('.me'), 'miss', ev.evade ? '완벽 회피' : '완벽 방어'); Music.sfx('dodge', { perfect: true }); }
        else if (ev.dodged) { pop($('game').querySelector('.me'), 'miss', '회피'); Music.sfx('dodge'); }
        if (ev.thorns > 0) { setTimeout(() => { pop($('u0'), 'enemy', '🛑 -' + ev.thorns); burst($('u0'), '#8ec8ff', 8); Music.sfx('thorns'); }, 140); }
        if (ev.poisoned) setTimeout(() => { const mc = $('game').querySelector('.me'); pop(mc, 'me sick', '☣ 중독!'); burst(mc, '#b868f8', 9); Music.sfx('sick'); }, 240);
        if (ev.sick > 0) setTimeout(() => { const mc = $('game').querySelector('.me'), sn = ev.sickName || '', isBurn = sn === '화상', isPois = !sn || sn === '독' || sn === '부식'; pop(mc, 'me sick' + (isBurn ? ' burn' : isPois ? '' : ' curse'), '-' + ev.sick); burst(mc, isBurn ? '#ff8c42' : isPois ? '#b868f8' : '#9bbf5a', 6); Music.sfx('sick'); }, ev.took > 0 || ev.perfect || ev.dodged ? 420 : 0); // 병 피해는 일격과 따로, 조금 뒤에
      }, 150);
    }
  }
  { const bk = s.ground && s.rare && !holding ? s.rare.name + '|' + s.deaths + '|' + (s.runKills || 0) : null; // 보스·변이가 처음 나타난 순간 한 번: 화면이 어두워지며 이름 띠 + 흔들림 + 낮은 나팔 소리
    if (bk && bk !== bossSeen && lastEv !== null) { const bb = $('bossBan'), bo = !!s.rare.boss; bb.className = bo ? '' : 'mu'; bb.firstElementChild.textContent = bo ? '주 인 등 장' : '변 이 출 현'; bb.lastElementChild.textContent = s.rare.name; retrig($('game'), 'quake', 560); retrig($('bang'), 'on', 380); Music.sfx(bo ? 'boss' : 'quake', {}); clearTimeout(bb._t); bb._t = setTimeout(() => bb.classList.add('hidden'), bo ? 2400 : 1500); }
    bossSeen = bk; }
  { const nf = s.ground && s.hp > 0 && s.foe && !s.fightKills ? s.foe : null; if (nf && nf !== appearFoe && lastEv !== null && !holding) { Music.sfx('appear', { g: s.ground }); appearFoe = nf; } else if (!nf && !s.ground) appearFoe = null; } // 새 싸움이 시작되면 적 나타나는 소리(사냥터마다 다름)
  { const fk = Object.keys(s.found || {}), nw = foundSeen && fk.find(k => !foundSeen.has(k)); // 명소를 새로 찾으면 그림과 함께 잠깐 알려 준다(싸움은 멈추지 않음)
    if (nw && lastEv !== null && !holding) { const gid = nw.split(':')[0], sp = (Game.SPOTS[gid] || []).findIndex(p => gid + ':' + p.n === nw), P = Game.SPOTS[gid][sp], tb = $('spotToast'), EF = { heal: '체력이 가득 찼다', exp: '경험치를 얻었다', item: '장비를 얻었다', soul: '영혼 조각 +1' }; tb.innerHTML = '<img src="img/spot-' + gid + '-' + sp + '.png?v=95" alt=""><div><b>📍 명소 발견</b><strong>' + esc(P.n) + '</strong><small>' + (EF[P.eff] || '') + '</small></div>'; tb.classList.remove('hidden'); tb.style.animation = 'none'; void tb.offsetWidth; tb.style.animation = ''; clearTimeout(tb._t); tb._t = setTimeout(() => tb.classList.add('hidden'), 3700); Music.sfx('rest'); }
    if (!foundSeen || fk.length < foundSeen.size || !holding) foundSeen = new Set(fk); }
  { const ls = s.lastSwap; // 자동으로 장비를 바꿔 끼면 무엇이 얼마나 나아졌는지 잠깐 보여 준다(싸움은 멈추지 않음). 처치 멈춤(0.8초) 중엔 미뤘다 띄운다 — 자동 교체는 거의 처치 순간에 일어난다
    if (swapSeen === null) swapSeen = ls ? ls.n : 0;
    else if (ls && ls.n !== swapSeen && !holding) { swapSeen = ls.n; const sn = $('swapNote'); sn.style.setProperty('--rc', Game.GRADES[ls.grade].c); sn.innerHTML = (ls.boss ? '🕯 주인의 장비를 손에 넣었다' : '🎒 더 좋은 장비로 바꿔 꼈다') + '<br><b>' + esc(ls.name) + '</b><small>' + esc(ls.diff) + '</small>'; sn.classList.remove('hidden'); clearTimeout(sn._t); sn._t = setTimeout(() => sn.classList.add('hidden'), ls.boss ? 4000 : 2600); } }
  lastEv = ev ? ev.n : 0;
  $('enemy').classList.toggle('dying', holding);
  const wantWind = !!s.pend && !s.pend.flank && !holding && !s.after;
  clearTimeout($('eico')._wt);
  if (wantWind && hitAnimMs > 0) {
    $('eico').classList.remove('wind');
    $('eico')._wt = setTimeout(() => { if (s.pend && !s.pend.flank && Date.now() >= holdUntil && !s.after) $('eico').classList.add('wind'); }, hitAnimMs);
  } else {
    $('eico').classList.toggle('wind', wantWind);
  }
  if (holdOn && !holding) { holdOn = false; if (s.ground && !s.after) retrig($('eico'), 'spawn'); }
  if (!holding) prevFoe = curFoe;
  $('eint').textContent = s.ground && s.hp > 0 ? (s.pend ? Game.actOf(s) : Game.tellOf(s)) : ''; $('eint').className = s.intent || 'normal';
  { const wk = s.ground && s.hp > 0 && !s.pend && s.intent === 'heavy' ? (s.ev ? s.ev.n : 0) + '|' + s.mv : ''; if (wk && wk !== lastWind && lastEv !== null) Music.sfx('wind'); lastWind = wk; } // 큰 공격 예고가 새로 뜰 때 한 번
  const aft = !!s.after && !holding; // 처치한 순간엔 쓰러지는 모습을 잠깐 보여 주고 결과로 넘어간다
  $('enemy').classList.toggle('hidden', aft); $('after').classList.toggle('hidden', !aft || !!s.after.spot); // 쉼터는 아래 칸 없이 로그에만 나온다
  if (aft) {
    const a = s.after;
    const eqL = (s.loot || []).map((it, i) => [it, i]).filter(([it]) => it.lv <= s.L), cmp = it => { const o = s.equip[it.slot]; return (o ? '지금: ' + esc(o.name) + ' → ' : '') + esc(Game.diffText(it, o)); };
    const lootHtml = a.scout || a.fled ? '' : eqL.slice(-3).reverse().map(([it, i]) => '<div class="lr"><span><span style="color:' + Game.GRADES[it.grade].c + '">' + esc(Game.itemText(it)) + '</span><br><span style="color:var(--dim)">' + cmp(it) + '</span></span><button data-eq="' + i + '">착용</button></div>').join('')
      + (eqL.length ? '<div class="lr"><span style="color:var(--dim)">' + (eqL.length > 3 ? '그 밖에 ' + (eqL.length - 3) + '개 더 · ' : '') + '착용할 새 장비 ' + eqL.length + '개</span><button id="autoEq"><span class="key">5</span>자동장착</button></div>' : '');
    const gearLines = []; // 장비 줄은 로그에 이미 있다 — 카드에 또 적지 않는다(같은 글이 위아래로 두 번 나온다는 지적, 10-30). 카드엔 입을 수 있는 새 장비 목록만
    $('after').innerHTML = (a.scout ? '<b>🪤 함정에 걸려들었다</b><div style="margin-top:6px">' + esc(a.scout) + '</div><div style="margin-top:6px;color:var(--dim)">싸우면 내가 먼저 공격하고 적 체력이 깎여 있다</div>' : a.fled ? '<b>도망쳤다</b><div style="margin-top:6px;color:var(--dim)">적이 쫓아오지 못했다. 이제 어떻게 할까?</div>' : '<b>🎒 얻은 장비</b>')
      + lootHtml
      + gearLines.map(l => '<div style="margin-top:4px;color:var(--dim);font-size:13px">' + esc(l) + '</div>').join('')
      + (!a.spot && !a.scout && !a.fled && !eqL.length && !a.gear.length ? '<div style="margin-top:4px;color:var(--dim);font-size:14px">주운 장비는 없다</div>' : '')
      + '';
    $('after').querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { Game.equipLoot(s, +b.dataset.eq); save(); render(); });
    if ($('autoEq')) $('autoEq').onclick = () => { Game.autoEquip(s); save(); render(); };
  }
  const gi = Game.GROUNDS.findIndex(x => x.id === s.ground), nx = Game.GROUNDS[gi + 1];
  // 탐험 바 아래 조용한 1줄 칩(몬스터 카드를 밀어내는 팝업 배너 대신)
  { const al = [], up = s.manual && s.ground ? Game.bestUpgrade(s) : null;
    if (s.runeQueue > 0) al.push('<button class="ex-pill rune" id="alRune">🔥 각인 ' + s.runeQueue + '</button>');
    if (s.oathOffer) al.push('<button class="ex-pill oath" id="alOath">🔥 피의 맹세</button>');
    if (s.encounters && s.encounters.length) al.push('<button class="ex-pill enc" id="alEnc">🕯 길목 조우 ' + s.encounters.length + '</button>');
    if (up) al.push('<button class="ex-pill eq" id="alEq">🎁 ' + esc(Game.GRADES[up.item.grade].n) + ' ' + esc(Game.SLOTS[up.item.slot].label) + ' 착용</button>');
    $('exExtras').innerHTML = al.join('');
    if ($('alRune')) $('alRune').onclick = () => openRuneModal(false);
    if ($('alOath')) $('alOath').onclick = () => openOathModal(false);
    if ($('alEnc')) $('alEnc').onclick = () => openEncModal(false);
    if ($('alEq')) $('alEq').onclick = () => { if (Game.equipBest(s)) { Music.sfx('loot'); save(); render(); } }; }
  $('moveon').classList.toggle('hidden', !(nx && (s.bossDown || {})[g.id]));
  if (nx && (s.bossDown || {})[g.id]) { $('moveon').innerHTML = '<span>🕯 안개가 걷혔다. 다음: ' + esc(nx.name) + '</span><button id="moveBtn">이동</button>'; $('moveBtn').onclick = () => { Music.sfx('move'); Game.moveGround(s, nx.id); save(); render(); }; }
  $('game').classList.toggle('danger', !!s.ground && s.hp > 0 && s.hp < Game.maxHp(s) * 0.3);
  $('stats').innerHTML = '<span>공격 <b>' + Game.atkOf(s).toFixed(1) + '</b></span><span>방어 <b>' + Game.defOf(s).toFixed(1) + '</b></span><span>죽음 <b>' + s.deaths + '회</b></span>';
  $('game').classList.toggle('town', !s.ground); $('game').classList.toggle('first', s.graves.length === 0);
  const sc = $('scene');
  if (s.ground) {
    sc.style.background = 'linear-gradient(160deg,' + g.sky[0] + ',' + g.sky[1] + ')';
    document.body.style.background = g.sky[0];
    $('sceneName').textContent = g.name;
    if (sc.dataset.g !== s.ground) { // 사냥터가 바뀌면 떠다니는 알갱이 새로 깔기
      sc.dataset.g = s.ground; sc.querySelectorAll('i.p').forEach(e => e.remove());
      for (let k = 0; k < 9; k++) { const d = document.createElement('i'); d.className = 'p'; d.style.left = (k * 11 + 4) + '%'; d.style.background = g.dust; d.style.animationDelay = (k * 0.8) + 's'; sc.appendChild(d); }
    }
    $('sceneAmb').textContent = g.amb[Math.floor(Date.now() / 6000) % g.amb.length];
  } else { sc.style.background = 'var(--panel)'; $('sceneName').textContent = '아직 어디에도 가지 않았다'; $('sceneAmb').textContent = '낯선 들판이 펼쳐져 있다.'; document.body.style.background = ''; }
  $('modeBtn').innerHTML = '<span class="sw"><span data-m="0"' + (s.manual ? '' : ' class="on"') + '>자동</span><span data-m="1"' + (s.manual ? ' class="on"' : '') + '>직접</span></span>';
  if ($('modeHint')) $('modeHint').textContent = s.manual ? '직접 싸우는 중 · 경험치 +50% · 장비가 두 배로 잘 나온다' : '알아서 싸우는 중 · 직접 싸우면 경험치 +50%';
  $('modeBtn').className = s.manual ? 'on' : '';
  $('stopBtn').innerHTML = '<span class="sw"></span><span>' + (s.stopOn ? '물러날 체력 <b class="st">' + Math.round(s.stopAt * 100) + '%</b>' : '<b class="st">끝까지 싸움</b>') + '</span>'; $('stopBtn').className = s.stopOn ? 'on' : '';
  $('stopPct').textContent = Math.round(s.stopAt * 100) + '%'; if (document.activeElement !== $('stopRange')) $('stopRange').value = Math.round(s.stopAt * 100); $('stopRange').disabled = !s.stopOn;
  const dockOn = !!(s.ground && !s.manual && !aft);
  if ($('autoDock')) $('autoDock').classList.toggle('hidden', !dockOn);
  renderAutoDock();
  $('acts').classList.toggle('hidden', !(s.ground && (s.manual || s.rare || aft))); $('acts').classList.toggle('aft', aft && !(s.after && s.after.fled && !s.after.scout));
  $('acts').innerHTML = '';
  if (aft) { // 싸움이 끝나면 선택 버튼도 행동 버튼과 같은 자리·같은 줄에 나온다(시선이 옮겨 다니지 않게)
    (s.after.scout ? [['걸려든 적과 싸운다', '먼저 공격 · 적 체력 -30%', () => Game.trapFight(s)], ['그냥 보낸다', '새 적이 나온다', () => Game.trapSkip(s)], ['모닥불로', '', () => Game.leave(s)]] : [['계속 나아간다', '', () => Game.onward(s)], ['쉬어간다', s.restCd > 0 ? s.restCd + '번 뒤 가능' : '체력 +20%', () => Game.rest(s)], ...(s.after.fled ? [['함정을 판다', '걸려든 적을 먼저 본다', () => Game.trap(s)]] : []), ['모닥불로', '', () => Game.leave(s)]]).forEach(([lab, sub, fn], i) => {
      const b = document.createElement('button'); b.innerHTML = '<span class="key">' + (i + 1) + '</span>' + lab; if (sub) b.title = sub; // 설명 글자는 버튼에 안 붙인다(높이 맞춤·몰입)
      b.disabled = lab === '쉬어간다' && s.restCd > 0; if (b.disabled) b.classList.add('cool'); b.onclick = () => { if (lab === '계속 나아간다') { Music.sfx('steps'); s.log.length = 0; } else if (lab === '쉬어간다') Music.sfx('rest'); fn(); save(); render(); }; $('acts').appendChild(b);
    });
  }
  if (aft || !(s.manual || s.rare)) menu = null;
  if (!aft && (s.manual || s.rare)) { // 직접 싸울 땐 1 공격 · 2 스킬 · 3 방어 · 4 도망(설정은 마을·쉴 때만), 공격·스킬은 눌러서 한 칸 더 들어간다(4 또는 Esc = 뒤로)
    const A = Game.ACTIONS, pend = !!s.pend, skill = k => Game.skillWait(s, k);
    const fin = k => Game.canFinish(s, k); const allCool = ['flurry', 'aim', 'breath'].every(k => skill(k) > 0); if (menu === 'skill' && allCool) menu = null; // 스킬이 전부 대기 중이면 들어가지 못한다
    const items = !s.manual ? [{ lab: '도망', fn: () => doAct('retreat'), dis: false }]
      : menu === 'atk' ? [
        { lab: '약공격', hot: fin('attack'), tip: A.attack.desc, fn: () => doAct('attack'), dis: false },
        { lab: '강공격', hot: fin('smash'), tip: A.smash.desc, fn: () => doAct('smash'), dis: false }]
      : menu === 'guard' ? ['guard', 'evade'].map(k => ({ lab: A[k].name, tip: A[k].desc, fn: () => doAct(k), dis: false }))
      : menu === 'skill' ? ['flurry', 'aim', 'breath'].map(k => ({ lab: A[k].name + (skill(k) ? '<small class="sk">' + skill(k) + '번 뒤</small>' : ''), cool: skill(k) > 0, tip: A[k].desc, fn: () => doAct(k), dis: skill(k) > 0 }))
      : [{ lab: '공격', fn: () => { menu = 'atk'; render(); } }, { lab: '스킬', cool: allCool, dis: allCool, tip: allCool ? '스킬을 방금 다 써서 잠시 뒤에 다시 쓸 수 있다' : '', fn: () => { menu = 'skill'; render(); } },
        { lab: '방어', tip: A.guard.desc, fn: () => doAct('guard'), dis: false }, { lab: '도망', tip: A.retreat.desc, fn: () => doAct('retreat'), dis: false }];
    if (s.manual && menu) items.push({ lab: '뒤로', back: true, fn: () => { menu = null; render(); } });
    items.forEach((it, i) => {
      const b = document.createElement('button'), kk = it.back ? '4' : String(i + 1); if (it.back) b.style.gridColumn = '4'; // 뒤로는 늘 네 번째 칸·4번
      b.dataset.ak = kk;
      b.innerHTML = '<span class="key">' + kk + '</span>' + it.lab; if (it.tip) b.title = it.tip;
      b.disabled = !!it.dis; if (it.cool) b.classList.add('cool'); if (it.back) b.classList.add('bk'); if (it.hot) b.classList.add('hot');
      b.onclick = it.fn; $('acts').appendChild(b);
    });
  }
  if (!s.ground && townView === 'status') { const can = Game.canGear(s), loot = s.loot || [];
    const rList = (s.runes || []).filter(id => Game.RUNES[id]).map(id => Object.assign({}, Game.RUNES[id], { grade: Game.runeGrade(s, id), desc: Game.runeDesc(id, Game.runeGrade(s, id)) }));
    $('equipBox').innerHTML = Object.entries(Game.SLOTS).map(([k, sl]) => { const it = s.equip && s.equip[k];
      return '<div class="ach-item ' + (it ? '' : 'off') + '">' + sl.label + ': ' + (it ? '<span style="color:' + Game.GRADES[it.grade].c + '">' + esc(Game.itemText(it)) + '</span>' : '없음') + '</div>';
    }).join('')
      + (rList.length ? '<div style="margin:12px 0 4px"><b>🔥 새긴 잿불 각인 (' + rList.length + '/' + (Game.MAX_RUNES || 4) + ' · 죽으면 초기화)</b></div>' + rList.map(r => '<div class="ach-item">' + r.ico + ' <b>' + esc(r.name) + '</b> <span style="color:' + Game.GRADES[r.grade].c + '">[' + Game.GRADES[r.grade].n + ']</span><small style="display:block;color:var(--dim)">' + esc(r.desc) + '</small></div>').join('') : '')
      + '<div class="lr" style="margin:14px 0 4px"><b>새 장비 (' + loot.length + ')</b><button id="eqAuto"' + (can && loot.length ? '' : ' disabled') + '>자동장착</button></div>'
      + (can ? '' : '<div style="color:var(--dim);font-size:13px">싸우는 도중엔 못 바꿔요. 싸움이 끝난 뒤나 모닥불에서 하세요.</div>')
      + (loot.length ? loot.map((it, i) => { const o = s.equip[it.slot]; return '<div class="lr ach-item"><span><span style="color:' + Game.GRADES[it.grade].c + '">' + esc(Game.itemText(it)) + '</span><br><span style="color:var(--dim)">' + Game.SLOTS[it.slot].label + ' · ' + (o ? '지금: ' + esc(o.name) + ' → ' : '') + esc(Game.diffText(it, o)) + (it.lv > s.L ? ' · Lv.' + it.lv + '부터 착용' : '') + '</span></span><button data-lo="' + i + '"' + (can && it.lv <= s.L ? '' : ' disabled') + '>착용</button></div>'; }).join('') : '<div class="ach-item off">주운 새 장비가 없어요.</div>');
    $('equipBox').querySelectorAll('[data-lo]').forEach(b => b.onclick = () => { Game.equipLoot(s, +b.dataset.lo); save(); render(); });
    $('eqAuto').onclick = () => { Game.autoEquip(s); save(); render(); };
  }
  if (!s.ground) {
    $('curGround').textContent = '어디로 갈까?';
    const gd = s.gold || 0, mats = Object.entries(s.mats || {}).filter(([, n]) => n > 0), ic = Game.innCost(s), tc = Game.templeCost(s), nm = Game.matsCount(s);
    const infos = [];
    if (s.ache) infos.push('⚠ 몸살(' + s.ache + ') — 공격력 저하');
    if (mats.length) infos.push('🎒 ' + mats.map(([k, n]) => esc(k) + ' ×' + n).join(', '));
    $('townInfo').innerHTML = infos.join('<br>');
    $('innBtn').innerHTML = '🔥 불 앞에서 푹 쉰다<small>' + ic + 'G · 식량·장작 · 체력 ' + Math.round(Game.INN_HEAL * 100) + '% · 몸살 풀림</small>'; $('innBtn').disabled = gd < ic;
    $('streetBtn').innerHTML = '🛌 맨땅에서 쪽잠을 잔다<small>공짜 · 체력 ' + Math.round(Game.STREET_HEAL * 100) + '% · 몸살이 남음</small>'; $('streetBtn').disabled = false;
    $('priestBtn').innerHTML = '🍀 약초로 상처를 다스린다<small>' + tc + 'G · ' + (s.sick ? s.sick.name + ' 치료 · 체력 +' + Math.round(Game.TEMPLE_HEAL * 100) + '%' : '아픈 곳 없음') + '</small>'; $('priestBtn').disabled = gd < tc;
    $('retireBtn').innerHTML = '🏁 은퇴한다<small>' + (Game.canRetire(s) ? '은퇴하면 영혼 조각 +' + Game.retirePoints(s) + ' (죽으면 +' + Game.rebirthPoints(s) + ')' : '') + '</small>'; $('retireBtn').disabled = false;
    $('sellBtn').innerHTML = '🏪 행상인에게 전리품 팔기<small>' + (nm ? nm + '개 · +' + Game.matsValue(s) + 'G' : '팔 것이 없다') + '</small>'; $('sellBtn').disabled = false;
    const hurt = s.hp < Game.maxHp(s) - 0.5; // 지금 할 수 있는 것만 보인다(휴식은 다쳤을 때, 약초는 병, 전리품은 팔 것, 은퇴는 조건이 될 때)
    $('innBtn').classList.toggle('hidden', !(hurt || s.ache)); $('streetBtn').classList.toggle('hidden', !hurt); $('priestBtn').classList.toggle('hidden', !s.sick); $('sellBtn').classList.toggle('hidden', !nm); $('retireBtn').classList.toggle('hidden', !Game.canRetire(s));
    $('retireInfo').classList.toggle('hidden', Game.canRetire(s) || !(s.runKills > 0)); $('retireInfo').textContent = '은퇴는 이번 생에 ' + (Game.RETIRE_KILLS - (s.runKills || 0)) + '마리 더 잡으면 할 수 있다';
    $('soulBtn').innerHTML = '✨ 영혼 강화' + (soulCan() ? '<small class="can">강화 가능</small>' : '');
    $('townSub').textContent = s.runKills ? '불씨가 아직 꺼지지 않았다' : '사냥터를 골라 들판으로 나서자';
    $('groundHint').textContent = s.graves.length ? '' : '처음이라면 맨 위 사냥터부터. 고르면 알아서 싸운다.';
  }
  $('dGround').classList.toggle('hidden', !!s.ground); $('leaveBtn').parentElement.classList.toggle('hidden', !s.ground); $('modeBtn').parentElement.classList.toggle('hidden', !s.ground);
  $('leaveBtn').parentElement.classList.toggle('hidden', !s.ground || !!s.after);
  $('leaveBtn').textContent = s.queued && s.queued.leave ? '✓ 이 싸움이 끝나면 모닥불로 (누르면 취소)' : '모닥불로 돌아가기 (이 싸움 후)';
  if (!s.ground && townView === 'ground') {
    $('grounds').innerHTML = '';
    for (const [gi, gr] of Game.GROUNDS.entries()) {
      const b = document.createElement('button'), prev = Game.GROUNDS[gi - 1], locked = !!prev && !(s.cleared || {})[prev.id]; // 앞 사냥터의 주인을 이겨야 열린다
      const danger = !locked && s.L < gr.rec - 2; // 추천보다 2 넘게 낮으면 위험
      b.className = 'gcard' + (gr.id === s.ground ? ' on' : '');
      b.style.cssText = '--c:' + gr.dust + ';--t:' + gr.dust + ';--g1:' + gr.sky[0];
      b.innerHTML = '<span class="ic"><img src="img/' + gr.id + '-base.png?v=68" alt="" style="width:100%;height:100%;object-fit:contain"></span><span><b>' + gr.name + '</b><div class="d">' + gr.amb[0] + '</div><div class="k">추천 Lv.' + gr.rec + ' · 처치 ' + s.kills[gr.id] + '</div>' + (locked ? '<div class="lock">🔒 안개에 잠김 — ' + esc(josa(prev.boss, '이', '가')) + ' 쥔 등불을 밝혀야 열림</div>' : '') + '</span>' + (danger ? '<span class="tag danger">위험</span>' : ''); b.disabled = locked;
      b.onclick = () => { Music.sfx('move'); Game.pickGround(s, gr.id); setView('menu'); };
      $('grounds').appendChild(b);
    }
  }
  const ld = s.lastDeath;
  $('deathCard').classList.toggle('hidden', !(ld && !ld.seen));
  updateMood();
  if (ld && !ld.seen) { // 옛 저장(이름을 먼저 짓고 카드가 마을에 남은 것)용 — 새 흐름은 showDeath
    $('deathCard').innerHTML = deathCardHtml(ld) + heirsHtml() + '<button id="deathClose" style="margin-top:10px;width:100%;text-align:center">' + ((s.heirs || []).length ? '아무것도 안 물려준다' : '닫기') + '</button>';
    document.querySelectorAll('#deathCard .heir').forEach(b => b.onclick = () => { Game.takeHeir(s, +b.dataset.i); ld.seen = true; save(); render(); });
    $('deathClose').onclick = () => { ld.seen = true; s.heirs = []; save(); render(); };
  }
  if (!s.ground && townView === 'grave') {
    $('graveSum').textContent = '묘비 (' + s.graves.length + ')';
    const byWhere = {}; s.graves.forEach(g => byWhere[g.ground] = (byWhere[g.ground] || 0) + 1);
    const top = Object.entries(byWhere).sort((a, b) => b[1] - a[1])[0];
    $('graveBox').innerHTML = s.graves.length ? '<div style="color:var(--dim);font-size:13px;margin-bottom:8px">지금까지 ' + s.graves.length + '번 죽음 · 가장 많이 죽은 곳: ' + esc(top[0]) + ' (' + top[1] + '번)</div>' + s.graves.slice().reverse().slice(0, 30).map(g => '<details class="ach-item"><summary>' + (g.retire ? '🏁 ' : '☠ ') + graveLine(g) + '</summary><div style="margin-top:6px;color:var(--dim);font-size:13px">' + g.lines.map(l => esc(l.replace(/¶/g, ''))).join('<br>') + '</div></details>').join('') : '<div class="ach-item off">아직 묘비가 없어요.</div>';
  }
  const prevSeq = lastSeq, fresh = Math.min(s.log.length, (s.logSeq || 0) - lastSeq); lastSeq = s.logSeq || 0;
  if (fresh > 0 && prevSeq > 0) { const nl = s.log.slice(-fresh).join(' '), k = /🌟 레벨 업/.test(nl) ? 'levelup' : /🏆/.test(nl) ? 'ach' : /🎁 장비를/.test(nl) ? 'loot' : /🏃/.test(nl) ? 'flee' : ''; if (k) setTimeout(() => { Music.sfx(k); if (k === 'levelup') retrig($('game').querySelector('.me'), 'lvglow', 920); }, k === 'flee' ? 80 : 420); } // 레벨 업·업적·장비·도망 소리 + 레벨업 카드 광채
  const lk = s.logSeq + '|' + s.log.length + '|' + s.log[0], base = s.log.length - fresh; // 새 줄이 없으면 로그를 다시 그리지 않는다(처치 뒤 줄이 차례로 뜨는 중에 되감기지 않게)
  let dn = 0, ki = -1; if (prevSeq > 0) for (let j = base; j < s.log.length && ki < 0; j++) if (/^[✔‼]/.test(s.log[j].replace(/^¶/, ''))) ki = j;
  let ke = s.log.length; if (ki >= 0) for (let j = ki + 1; j < s.log.length; j++) if (/^[▸⚠⚡]/.test(s.log[j])) { ke = j; break; } // 다음 싸움 줄부터는 늦추지 않는다
  if (lk !== lastLogKey) $('log').innerHTML = s.log.map((t0, i) => {
    const ts = t0.charAt(0) === '¶', t = ts ? t0.slice(1) : t0;
    const c = t.startsWith('🏆') ? 'ach' : /^(🌟 레벨 업|최대 체력 +)/u.test(t) ? 'lv' : /^[⚠☠]/.test(t) ? 'bad' : /^[🎁🎒]/u.test(t) ? 'gear' : /^🍀/u.test(t) ? 'heal' : /^[✔‼]/.test(t) ? 'kill' : /^💥/u.test(t) ? 'crit' : /^→/.test(t) ? 'move' : /^⏵/.test(t) ? 'turn' : /^[▸【↳]|^장비를 주웠|못 끼는 데다/.test(t) ? 'dim' : /체력 \+|말끔히|기운이 가셨|푹 잤다|삭신이 좀 풀|몸살이 좀 풀/.test(t) ? 'heal' : /\d+G\)|부산물|전리품|\+\d+G/.test(t) ? 'loot' : /\((-\d+)\)|맞았다|물렸다|덮쳤다/.test(t) && !/\(적 /.test(t) ? 'hurt' : '';
    const cont = /^🎁 장비를 주웠다/.test(t) && /^🎁 장비를 주웠다/.test(s.log[i - 1] || '');
    const h = esc(t.replace(/^[✔‼▸⏵→\s]+/, '').replace(/[\p{Extended_Pictographic}️‍]/gu, '').trim()) // 색은 숫자·장비 이름 같은 중요한 글자에만
      .replace(/\n(크리티컬! \d+|-\d+|\d+|빗나감)/g, (m, x) => '<span class="dl' + (x.charAt(0) === '크' ? ' c' : x.charAt(0) === '-' ? ' e' : x.charAt(0) === '빗' ? ' m' : '') + '">' + x + '</span>') // 스킬 타격 숫자는 한 줄씩
      .replace(/\((적 )?(-\d+)\)/g, (m, e, n) => '(<b class="' + (e ? 'dn' : 'dm') + '">' + (e || '') + n + '</b>)')
      .replace(/^장비를 주웠다([^:]*): /, (m, x) => cont ? x.trim() + ' ' : '장비를 주웠다' + x + '<br>') // 연달아 주운 장비는 머리말 없이 이름만
      .replace(/(\[[^\]]+\] [^(]*?Lv\.\d+)/, '<span class="it">$1</span>');
    let spi = ''; if (/^📍 발견: /.test(t)) { const nm = t.slice(6).split(' — ')[0]; for (const gid in Game.SPOTS) { const k = Game.SPOTS[gid].findIndex(p => p.n === nm); if (k >= 0) spi = '<img class="spl" src="img/spot-' + gid + '-' + k + '.png?v=95" alt="" draggable="false">'; } } // 명소를 찾으면 로그에 그림이 함께 나온다
    const sep = i > 0 && (/^(→|💧|📍|🪤|🏁)/.test(t) || /^▸ (?!.*앞으로 나선다|적이 한 마리)/.test(t) || /^⚠ .*(막아선다|나타났다)/.test(t));
    const foe = /^(👊|🏹|🧪|🫧|🔥|🪨|🗡|🌀|💤|❗)/u.test(t) || /기운이 몸을 갉아먹는다/.test(t); // 적이 하는 일은 왼쪽에 붉은 선으로 묶어 '내가 쳤다/맞았다'가 구분되게
    return '<div class="' + c + (foe ? ' foe' : '') + (/기운이 몸을 갉아먹는다/.test(t) ? ' pz' : '') + (sep ? ' sep' : ts && i > 0 ? ' ts' : '') + (spi ? ' spot' : '') + (i >= s.log.length - fresh ? ' new' : '') + (ki >= 0 && i > ki && i < ke ? (i === ki + 1 ? ' aft' : '') + '" style="animation-delay:' + (Math.min(++dn, 3) * 0.45) + 's' : '') + '">' + spi + h + '</div>';
  }).join('');
  lastLogKey = lk; $('log').scrollTop = 1e9;
  if (!s.ground && townView === 'soul') {
    $('shopInfo').textContent = '죽으면 새 캐릭터로 시작해요. 영혼 조각과 업적 보너스만 이어집니다. 지금 레벨로 죽으면 +' + Game.rebirthPoints(s) + ' · 사냥터 주인을 잡고 죽으면 다음 몸에 골드 ' + Game.BOSS_GOLD + '씩 남음';
    $('shopZero').textContent = s.rp ? '' : '죽거나 은퇴하면 영혼 조각을 받는다. 조각으로 강화하면 다음 몸도 강해진다';
    $('shop').innerHTML = '';
    for (const u of Game.UPG) {
      const b = document.createElement('button');
      const c = Game.upgCost(s.upg[u.id]);
      b.innerHTML = u.name + ' +' + (s.upg[u.id] * u.per * 100).toFixed(0) + '% → +' + ((s.upg[u.id] + 1) * u.per * 100).toFixed(0) + '%<small>영혼 조각 ' + c + '개 (지금 ' + s.rp + '개)</small>';
      b.disabled = s.rp < c; if (!b.disabled) b.className = 'can';
      b.onclick = () => { Game.buy(s, u.id); save(); render(); };
      $('shop').appendChild(b);
    }
  }
  if (!s.ground && townView === 'ach') {
    // 업적은 깬 것만 보여 준다(안 깬 건 존재 자체를 숨김, 남은 개수만 표시)
    const done = Game.ACH.filter(a => s.ach[a.id]);
    const bn = { hp: '체력', atk: '공격', def: '방어', exp: '경험치' };
    $('achBox').innerHTML = (done.length ? done.map(a => '<div class="ach-item">🏆 ' + a.name + '<small style="display:block;color:var(--dim)">' + a.desc + ' → ' + Object.entries(a.bonus).map(([k, v]) => bn[k] + ' +' + v * 100 + '%').join(', ') + '</small></div>').join('') : '<div class="ach-item off">아직 깬 업적이 없어요.</div>')
      + '<div class="ach-item" style="margin-top:8px"><b>📜 탐험 기록</b>' + Game.GROUNDS.map(gr => {
        const sp = Game.SPOTS[gr.id] || [], fd = sp.filter(p => (s.found || {})[gr.id + ':' + p.n]);
        return '<small style="display:block;color:var(--dim);margin-top:4px">' + gr.name + ' — 명소 ' + fd.length + '/' + sp.length + ((s.cleared || {})[gr.id] ? ' · ' + esc(gr.boss) + ' ✔' : '') + (fd.length ? '<br>' + fd.map(p => esc(p.n)).join(' · ') : '') + '</small>';
      }).join('') + '</div>'
      + '<div class="ach-item off">숨은 업적 ' + (Game.ACH.length - done.length) + '개 남음</div>';
  }
  hintKeys();
}
let foundSeen = null, exOpen = false, appearFoe = null, bossSeen = null, menu = null, stageSnap = null, lastSeq = 0, lastLogKey = '', lastEv = null, prevFoe = null, holdUntil = 0, holdOn = false, holdTimer = 0, namingWait = false, lastWind = '';
const HOLD = 800;
function lagBar(bar, w) { // 체력바 잔상: 줄어들면 줄어든 자리가 하얗게 번쩍하다가 주황으로 따라 줄어든다. 늘거나 그대로면 바로 맞춘다
  let u = bar.querySelector('u'); if (!u) { u = document.createElement('u'); bar.appendChild(u); bar._w = w; u.style.width = w + '%'; }
  if (w < bar._w - 0.05) {
    const shown = Math.max(bar._w, bar.clientWidth ? parseFloat(getComputedStyle(u).width) / bar.clientWidth * 100 : 0);
    u.className = ''; u.style.transition = 'none'; u.style.width = shown + '%'; void u.offsetWidth;
    clearTimeout(bar._t); bar._t = setTimeout(() => { u.className = 'trail'; u.style.transition = 'width .55s ease-out'; u.style.width = w + '%'; }, 170);
  } else if (w > bar._w + 0.05) { clearTimeout(bar._t); u.className = ''; u.style.transition = 'none'; u.style.width = w + '%'; }
  bar._w = w;
}
function hideTip() { $('tip').classList.add('hidden'); }
function showTip(b) { const T = $('tip'); T.textContent = b.dataset.tip; T.classList.remove('hidden'); const r = b.getBoundingClientRect(); T.style.top = (r.bottom + 6) + 'px'; T.style.left = Math.max(8, Math.min(innerWidth - T.offsetWidth - 8, r.right - T.offsetWidth)) + 'px'; }
$('exfound').onclick = () => { exOpen = !exOpen; render(); };
$('stchips').addEventListener('mouseover', e => { const b = e.target.closest('.chip'); if (b) showTip(b); });
$('stchips').addEventListener('mouseout', e => { if (e.target.closest('.chip')) hideTip(); });
$('stchips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) { e.stopPropagation(); showTip(b); } });
$('runeChips').addEventListener('mouseover', e => { const b = e.target.closest('.rchip'); if (b) showTip(b); });
$('runeChips').addEventListener('mouseout', e => { if (e.target.closest('.rchip')) hideTip(); });
$('runeChips').addEventListener('click', e => { const b = e.target.closest('.rchip'); if (b) { e.stopPropagation(); showTip(b); } });
document.addEventListener('click', hideTip);
function slash(kind) { const e = document.createElement('i'); e.className = 'slash ' + kind; $('u0').appendChild(e); setTimeout(() => e.remove(), 280); }
function burst(host, col, n) {
  if (!host) return;
  for (let i = 0; i < (n || 8); i++) {
    const p = document.createElement('i'), ang = (Math.PI * 2 * i / (n || 8)) + (Math.random() - 0.5) * 0.5, dist = 22 + Math.random() * 34;
    p.className = 'spark-p';
    p.style.cssText = '--pc:' + (col || '#ffd27a') + ';--tx:' + Math.round(Math.cos(ang) * dist) + 'px;--ty:' + Math.round(Math.sin(ang) * dist) + 'px';
    host.appendChild(p);
    setTimeout(() => p.remove(), 440);
  }
}
function gooBurst(host, role, n) {
  if (!host) return;
  const pal = (role === 'glass' || role === 'mut') ? ['#9b52e0', '#70b248', '#b56cf2', '#528238'] : ['#78b64c', '#538a34', '#98d664', '#406b29'];
  for (let i = 0; i < (n || 9); i++) {
    const p = document.createElement('i');
    const ang = -Math.PI * (0.1 + Math.random() * 0.8) + (Math.random() < 0.25 ? Math.PI : 0);
    const dist = 24 + Math.random() * 38;
    const sz = Math.round(6 + Math.random() * 5);
    const col = pal[i % pal.length];
    p.className = 'goo-p';
    p.style.cssText = '--gc:' + col + ';--gs:' + sz + 'px;--tx:' + Math.round(Math.cos(ang) * dist) + 'px;--ty:' + Math.round(Math.sin(ang) * dist * 0.6) + 'px';
    host.appendChild(p);
    setTimeout(() => p.remove(), 650);
  }
}
function ring(host, col) {
  if (!host) return;
  const r = document.createElement('i'); r.className = 'shockwave'; r.style.setProperty('--rc', col || '#ffd27a');
  host.appendChild(r); setTimeout(() => r.remove(), 400);
}
function pop(host, cls, txt) { const e = document.createElement('span'); e.className = 'dmgnum ' + cls; e.textContent = txt; host.appendChild(e); setTimeout(() => e.remove(), 950); }

// ── 잿불 각인 · 돌발 조우 · 피의 맹세 모달 (발견 즉시 전투를 잠깐 멈추고 현장에서 선택 · 자동 모드 4초 뒤 자동 선택) ──
const AUTO_MODAL_SEC = 4;
let autoModal = null, runeDeferred = 0, oathAutoSeen = false;
function clearAutoModal() {
  if (!autoModal) return;
  clearInterval(autoModal.iv);
  if (autoModal.cleanup) autoModal.cleanup();
  if (autoModal.el) autoModal.el.remove();
  autoModal = null;
}
function startAutoModal(modalId, actionLabel, onTimeout) {
  clearAutoModal();
  if (s.manual) return; // 직접 모드에선 시간 제한 없이 무기한 대기
  const panel = $(modalId).querySelector('.panel');
  if (!panel) return;
  const dur = AUTO_MODAL_SEC * 1000, openedAt = Date.now();
  const box = document.createElement('div');
  box.className = 'auto-wait';
  box.innerHTML = '<span></span><div class="bar"><i style="width:100%"></i></div>';
  panel.appendChild(box);
  const sp = box.querySelector('span'), fill = box.querySelector('i');
  const st = autoModal = { modalId, el: box, paused: false, locked: false, rem: dur, last: openedAt, iv: null, cleanup: null };
  function paint() {
    const sec = Math.max(1, Math.ceil(st.rem / 1000));
    if (st.locked) sp.textContent = '선택 대기 중 — 천천히 고르세요';
    else if (st.paused) sp.innerHTML = '대기 중 · 마우스를 내리면 <b>' + sec + '</b>초 뒤 ' + esc(actionLabel);
    else sp.innerHTML = '잠시 멈춤 · <b>' + sec + '</b>초 뒤 ' + esc(actionLabel) + ' (마우스 올리면 대기)';
    fill.style.width = (st.rem / dur * 100) + '%';
    box.classList.toggle('paused', st.paused || st.locked);
  }
  const onHover = e => {
    if (e.pointerType !== 'mouse' || st.locked || st.paused) return;
    if (Date.now() - openedAt < 150) return; // 커서가 중앙에 방치된 상태에서 모달이 열리며 생기는 즉시 호버 무시
    st.paused = true;
    paint();
  };
  const onLeave = e => {
    if (e.pointerType !== 'mouse' || st.locked || !st.paused) return;
    st.paused = false;
    st.last = Date.now();
    paint();
  };
  const onDown = e => {
    if (e.pointerType === 'mouse') return; // PC 마우스는 올림/내림으로 대기·재개, 모바일 터치만 고정 대기
    st.locked = true;
    paint();
  };
  panel.addEventListener('pointerenter', onHover);
  panel.addEventListener('pointermove', onHover);
  panel.addEventListener('pointerleave', onLeave);
  panel.addEventListener('pointerdown', onDown);
  st.cleanup = () => {
    panel.removeEventListener('pointerenter', onHover);
    panel.removeEventListener('pointermove', onHover);
    panel.removeEventListener('pointerleave', onLeave);
    panel.removeEventListener('pointerdown', onDown);
  };
  paint();
  st.iv = setInterval(() => {
    if (!autoModal || autoModal !== st) return;
    const now = Date.now();
    if (st.paused || st.locked) { st.last = now; return; }
    st.rem = Math.max(0, st.rem - (now - st.last));
    st.last = now;
    if (st.rem <= 0) {
      clearAutoModal();
      onTimeout();
      return;
    }
    paint();
  }, 120);
}

function openRuneModal(fromAuto) {
  const picks = Game.openRuneDraft(s);
  if (!picks.length) return;
  const maxR = Game.MAX_RUNES || 4, curR = (s.runes || []).length;
  if ($('runeTitle')) $('runeTitle').textContent = '🔥 잿불 각인 선택 (' + Math.min(maxR, curR + 1) + '/' + maxR + ')';
  if ($('runeSub')) $('runeSub').textContent = '이번 생에 새길 힘을 고른다 (최대 ' + maxR + '개 · 죽으면 초기화)';
  $('runeBody').innerHTML = picks.map(r => '<button class="runecard" data-rk="' + r.id + '" style="--rc:' + Game.GRADES[r.grade].c + '"><b>' + r.ico + ' ' + esc(r.name) + ' <span class="rg">[' + Game.GRADES[r.grade].n + ']</span></b><small>' + esc(r.desc) + '</small></button>').join('');
  $('runeBody').querySelectorAll('[data-rk]').forEach(b => b.onclick = () => {
    if (Game.pickRune(s, b.dataset.rk)) {
      clearAutoModal();
      runeDeferred = 0;
      Music.sfx('forge');
      $('runeModal').classList.add('hidden');
      gStart = lastT = Date.now();
      save(); render();
    }
  });
  $('runeModal').classList.remove('hidden');
  if (fromAuto === true) startAutoModal('runeModal', '자동 선택', () => {
    const autoPick = picks[Math.floor(Math.random() * picks.length)];
    if (autoPick && Game.pickRune(s, autoPick.id)) { Music.sfx('forge'); runeDeferred = 0; }
    else runeDeferred = s.runeQueue || 0;
    $('runeModal').classList.add('hidden');
    gStart = lastT = Date.now();
    save(); render();
  });
}
// 자동 모드에서 특수효과가 바뀌는 장비·주인 장비를 주우면 묻는다. 4초 안에 안 고르면 점수 높은 새 장비를 낀다
function openGearModal() {
  const o = Game.gearOffer(s); if (!o) return;
  const card = (k, it, txt, head) => '<button class="runecard" data-g="' + k + '" style="--rc:' + Game.GRADES[it.grade].c + '"><b>' + head + '</b><br>' + esc(txt) + (it.fx ? Object.keys(it.fx).map(f => '<br><small class="dim">' + esc(Game.FX[f].label + ' — ' + Game.FX[f].desc) + '</small>').join('') : '') + '</button>';
  $('gearSub').textContent = (o.item.boss ? '주인이 쥐고 있던 장비다.' : '특수효과가 바뀐다.') + (o.old ? ' 어느 쪽을 낄까?' : '');
  $('gearBody').innerHTML = card(1, o.item, o.text, (o.item.boss ? '🕯 주인의 장비' : '새 장비') + ' <small class="dim">' + esc(o.diff) + '</small>') + (o.old ? card(0, o.old, o.oldText, '지금 장비 유지') : '');
  const done = take => { clearAutoModal(); Game.pickGear(s, take); if (take) Music.sfx('forge'); $('gearModal').classList.add('hidden'); gStart = lastT = Date.now(); save(); render(); };
  $('gearBody').querySelectorAll('[data-g]').forEach(b => b.onclick = () => done(b.dataset.g === '1'));
  $('gearModal').classList.remove('hidden');
  startAutoModal('gearModal', '새 장비 착용', () => done(true));
}
$('runeSkip').onclick = () => { clearAutoModal(); if (Game.skipRune(s)) runeDeferred = 0; $('runeModal').classList.add('hidden'); gStart = lastT = Date.now(); save(); render(); };
$('runeClose').onclick = () => { clearAutoModal(); runeDeferred = s.runeQueue || 0; $('runeModal').classList.add('hidden'); gStart = lastT = Date.now(); };

function openEncModal(fromAuto) {
  if (!s.encounters || !s.encounters.length) return;
  const id = s.encounters[0], ev = Game.ENCOUNTERS[id], chs = Game.encounterChoices(s, id);
  $('encTitle').textContent = ev.ico + ' ' + ev.title;
  $('encClose').classList.add('hidden');
  $('encBody').innerHTML = '<div class="enc-story">' + esc(ev.body) + '</div>'
    + chs.map(c => '<button class="enccard' + (c.risk ? ' risk' : '') + '" data-ek="' + c.k + '"' + (c.dis ? ' disabled' : '') + '><b>' + esc(c.label) + '</b><small>' + esc(c.sub) + (c.dis ? ' (골드 부족)' : '') + '</small></button>').join('')
    + '<button class="ghost" id="encSkipBtn" style="margin-top:10px">그냥 지나친다</button>';
  $('encBody').querySelectorAll('[data-ek]').forEach(b => b.onclick = () => {
    clearAutoModal();
    const res = Game.resolveEncounter(s, b.dataset.ek);
    Music.sfx('ticket');
    $('encBody').innerHTML = '<div class="enc-res">' + esc(res ? res.msg : '') + '</div>';
    $('encClose').classList.remove('hidden');
    save(); render();
  });
  if ($('encSkipBtn')) $('encSkipBtn').onclick = () => {
    clearAutoModal();
    Game.skipEncounter(s);
    $('encModal').classList.add('hidden');
    gStart = lastT = Date.now();
    save(); render();
  };
  $('encModal').classList.remove('hidden');
  if (fromAuto === true) {
    Music.sfx('ticket');
    startAutoModal('encModal', '안전 자동 선택', () => {
      const safe = chs.find(c => !c.risk && !c.dis);
      if (safe) Game.resolveEncounter(s, safe.k);
      else Game.skipEncounter(s);
      $('encModal').classList.add('hidden');
      gStart = lastT = Date.now();
      save(); render();
    });
  }
}
$('encClose').onclick = () => { clearAutoModal(); $('encModal').classList.add('hidden'); gStart = lastT = Date.now(); render(); };

function openOathModal(fromAuto) {
  const of = s.oathOffer;
  if (!of) return;
  const nextLv = (s.oath || 0) + 1;
  $('oathBody').innerHTML = '<div class="enc-story">' + esc(josa(of.boss, '을', '를')) + ' 쓰러뜨렸다! 지금 기세를 몰아 다음 사냥터로 강행할까, 아니면 숨을 고를까?</div>'
    + '<button class="enccard risk" id="oathGo"><b>🔥 피의 맹세 ×' + nextLv + ' — ' + esc(of.nextName) + ' 즉시 강행!</b><small>체력 30%만 회복하고 바로 진입 · 경험치·장비·영혼 조각 +' + (nextLv * 35) + '% / 적 공격 +' + (nextLv * 15) + '% (죽으면 해제)</small></button>'
    + '<button class="enccard" id="oathStay"><b>🛡 안전하게 숨 고르기</b><small>맹세 없이 지금 자리에서 정비하거나 모닥불로 돌아간다</small></button>';
  $('oathGo').onclick = () => { clearAutoModal(); oathAutoSeen = false; Music.sfx('boss'); $('oathModal').classList.add('hidden'); Game.acceptOath(s); gStart = lastT = Date.now(); save(); render(); };
  $('oathStay').onclick = () => { clearAutoModal(); oathAutoSeen = false; Music.sfx('ticket'); $('oathModal').classList.add('hidden'); Game.declineOath(s); gStart = lastT = Date.now(); save(); render(); };
  $('oathModal').classList.remove('hidden');
  if (fromAuto === true) startAutoModal('oathModal', '안전하게 숨 고르기', () => {
    oathAutoSeen = false;
    $('oathModal').classList.add('hidden');
    Game.declineOath(s);
    gStart = lastT = Date.now();
    save(); render();
  });
}
function retrig(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); if (ms) { const k = '_t' + cls; clearTimeout(el[k]); el[k] = setTimeout(() => el.classList.remove(cls), ms); } } // 같은 효과를 다시 걸면 앞 타이머가 새 효과를 일찍 끊지 않게
// 몬스터 그림(img/지역-역할.png, 검은 배경을 뺀 투명 PNG). 없는 건 이모지로 대신 나온다
const SIX = ['base', 'glass', 'tank', 'back', 'boss', 'mut'];
const ART = { slime: new Set(['base', 'glass', 'boss', 'mut']), skeleton: new Set(SIX), lava: new Set(SIX), goblin: new Set(SIX) };
for (const g in ART) ART[g].forEach(r => { new Image().src = 'img/' + g + '-' + r + '.png?v=95'; });
['bg-lobby.png', 'bg-slime.jpg', 'bg-goblin.jpg', 'bg-skeleton.jpg', 'bg-lava.png', 'stance-atk.png', 'stance-bal.png', 'stance-def.png', 'stance-ult.png'].forEach(f => { new Image().src = 'img/' + f + '?v=95'; });
function artH(role, rare, multi) { return Math.round((rare ? 80 : multi ? 50 : 70) * ({ tank: 1.1, glass: 0.9 }[role] || 1)); }
function art(el, g, role, fb, h) {
  const rr = ART[g] && ART[g].has(role) ? role : (ART[g] && ART[g].has('base') ? 'base' : '');
  const k = rr ? g + '-' + rr : ''; el.style.setProperty('--ah', h + 'px'); el.style.setProperty('--aw', Math.round(h * 1.35) + 'px');
  if (el.dataset.art === (k || fb)) return; el.dataset.art = k || fb;
  if (k) el.innerHTML = '<img class="art" src="img/' + k + '.png?v=95" alt="" draggable="false">'; else el.textContent = fb;
}
const MONICO = { slime: '🟢', goblin: '👺', skeleton: '💀', lava: '🔥' };
function doAct(k) {
  if (s.ground && !s.after && (s.pend || Date.now() < holdUntil)) return; // 적 차례 중에 누른 건 무시(선입력 없음, 10-28 사용자)
  if (!s.ground || (Game.ACTIONS[k].skill && Game.skillWait(s, k) > 0)) return;
  if (s.manual) Game.act(s, k); else if (k === 'retreat' && s.rare) Game.flee(s); else return;
  menu = null; // 한 번 행동하면 첫 메뉴로 돌아온다(1 1 = 약공격, 1 2 = 강공격)
  gStart = Date.now(); after();
}
// 받아치기: 모든 강한 일격(heavy) 예고 시 뜨는 왕복 타이밍 바(황금 구간에 맞춰 눌러야 즉시 패링 → 카운터 강타!)
let counterPos = 0, counterAnim = false;
const counterOn = () => !!(s.ground && !s.manual && !s.after && !s.pend && !counterAnim && Date.now() >= holdUntil && Game.counterReady && Game.counterReady(s));
function doCounter() {
  if (!counterOn()) return;
  const res = Game.counter(s, counterPos);
  if (res && res.res === 'perfect') {
    counterAnim = true;
    $('counterBox').classList.remove('on');
    // 1박자(0ms): 딱!/깡! 철제 패링 + 적 경직 + 은빛 스파크
    Music.sfx('parry', { tier: res.tier });
    retrig($('bang'), 'parry', 160);
    retrig($('eico'), 'parry-stun', 180);
    ring($('u0'), '#fff2cc');
    burst($('u0'), '#ffe6a0', 10);
    pop($('game').querySelector('.me'), 'fx-brk', res.tier >= 3 ? '💥 ' + res.streak + '연속 패링!' : res.tier === 2 ? '✨ 2연속 패링!' : '⚔ 패링!');
    if (res.heal > 0) setTimeout(() => pop($('game').querySelector('.me'), 'fx-heal', '+' + res.heal), 80);
    // 2박자(155ms): 퍽!!/쾅!! 카운터 강타 + 황금 X참격 + 화면 강진동 + 체력/처치 정산
    setTimeout(() => {
      counterAnim = false;
      Music.sfx('counterslam', { tier: res.tier, mon: res.mon });
      slash('counter');
      ring($('u0'), '#ffb838');
      if (res.mon === 'slime') { retrig($('eico'), 'slime-hit-big', 620); gooBurst($('u0'), res.role, 16); }
      else { retrig($('eico'), 'shake', 380); burst($('u0'), '#ffd056', 18); }
      retrig($('eico'), 'flash', 120);
      retrig($('game'), 'quake', 440);
      retrig($('bang'), 'on', 220);
      pop($('u0'), 'enemy crit counter-dmg', (res.crit ? '💥 -' : '-') + res.dmg);
      if (res.kill) setTimeout(() => { Music.sfx('kill', { mon: res.mon, rare: res.rare }); if (res.mon === 'slime') gooBurst($('u0'), res.role, 14); }, 110);
      gStart = Date.now(); after();
    }, 155);
    return;
  }
  if (res && res.res === 'miss') {
    pop($('game').querySelector('.me'), 'miss', '타이밍 빗나감 · 막기');
    Music.sfx('hurt', { blocked: true });
  }
  gStart = Date.now(); after();
}
$('counterBtn').onclick = doCounter;

// ── 자동 모드 전술 도크 (공유 필살 게이지 100% 택1: 필살 일격 / 긴급 방벽 · 전술 태세) ──
// icons.js가 이모지를 <svg>로 치환하므로 textContent 직접 비교 대신 원문(dataset.v)으로 중복 DOM 교체를 차단한다
const setTxt = (el, t) => { if (typeof el === 'string') el = $(el); if (el && el.dataset.v !== t) { el.dataset.v = t; el.textContent = t; } };
function renderAutoDock() {
  if (!s || !$('autoDock')) return;
  const emb = Math.min(100, Math.max(0, Math.round(s.ember || 0))), ready = emb >= 100, w = emb + '%';
  const curSt = s.stance || 'bal';
  $('autoDock').querySelectorAll('.ink-btn[data-st]').forEach(b => {
    b.classList.toggle('on', b.dataset.st === curSt);
  });
  const eBtn = $('emberBtn');
  if (eBtn) {
    if (eBtn.disabled !== !ready) eBtn.disabled = !ready;
    eBtn.classList.toggle('ready', ready);
    eBtn.classList.toggle('cool', !ready);
    setTxt('emberSub', ready ? '100% · Q' : emb + '%');
  }
  const sBtn = $('shieldBtn');
  if (sBtn) {
    const sf = $('shieldFill');
    if (sBtn.disabled !== !ready) sBtn.disabled = !ready;
    sBtn.classList.toggle('ready', ready);
    sBtn.classList.toggle('cool', !ready);
    sBtn.classList.toggle('hidden', !ready);
    if (sf && sf.style.width !== w) sf.style.width = w;
    setTxt('shieldTxt', '🛡 긴급 방벽!');
    setTxt('shieldSub', 'W');
  }
  const tBtn = $('stanceBtn');
  if (tBtn && Game.STANCES) {
    const st = Game.STANCES[curSt] || Game.STANCES.bal, tc = 'dock-btn stance hidden st-' + st.id;
    if (tBtn.className !== tc) tBtn.className = tc;
    setTxt('stanceTxt', st.ico + ' ' + st.name);
    setTxt('stanceSub', st.sub);
  }
}
function doEmberBurst() {
  if (!s || !s.ground || s.manual || s.after || Date.now() < holdUntil || modalOpen()) return;
  if ((s.ember || 0) < 100) return;
  const res = Game.emberBurst(s);
  if (!res) return;
  Music.sfx('emberburst');
  pop($('u0'), 'fx-fire', '💥 -' + res.dmg);
  burst($('u0'), '#ff842e', 16);
  ring($('u0'), '#ffaa44');
  retrig($('game'), 'quake', 420);
  retrig($('bang'), 'soft', 240);
  if (res.mon === 'slime') { retrig($('eico'), 'slime-hit-big', 600); gooBurst($('u0'), (s.foe && s.foe.role) || 'base', 12); }
  else retrig($('eico'), 'hitrec', 300);
  if (res.kill) { gStart = Date.now(); after(); return; }
  save(); render();
}
function doTacticalShield() {
  if (!s || !s.ground || s.manual || s.after || modalOpen()) return;
  const res = Game.tacticalShield(s);
  if (!res) return;
  Music.sfx('shield');
  pop($('game').querySelector('.me'), 'fx-heal', '🛡 방벽 +' + res.gain);
  ring($('game').querySelector('.me'), '#7bc2ff');
  save(); render();
}
function doCycleStance() {
  if (!s || !s.ground || s.manual || modalOpen()) return;
  const st = Game.cycleStance(s);
  Music.sfx('stance');
  pop($('game').querySelector('.me'), 'miss', st.ico + ' ' + st.name);
  save(); render();
}
if ($('emberBtn')) $('emberBtn').onclick = doEmberBurst;
if ($('shieldBtn')) $('shieldBtn').onclick = doTacticalShield;
if ($('stanceBtn')) $('stanceBtn').onclick = doCycleStance;
if ($('autoDock')) $('autoDock').querySelectorAll('.ink-btn[data-st]').forEach(b => b.onclick = () => {
  if (!s || !s.ground || s.manual || modalOpen()) return;
  const target = b.dataset.st;
  if ((s.stance || 'bal') === target) return;
  let guard = 0;
  while ((s.stance || 'bal') !== target && guard++ < 3) Game.cycleStance(s);
  const st = Game.STANCES[s.stance || 'bal'];
  Music.sfx('stance');
  pop($('game').querySelector('.me'), 'miss', st.ico + ' ' + st.name);
  save(); render();
});
// 죽음 흐름: 결과 카드 → 영혼 강화 → 물려줄 장비 → 새 이름 → 마을. 한 화면에서 단계만 바꾼다
const soulCan = () => Game.UPG.some(u => s.rp >= Game.upgCost(s.upg[u.id]));
const deathCardHtml = ld => '<div class="tomb"><div class="th">' + graveHead(ld) + '</div><div class="tl">' + esc(ld.name) + (ld.race ? ' (' + esc(ld.race) + ')' : '') + ' · Lv.' + ld.L + '</div>'
  + '<div class="tw">' + (ld.retire ? '스스로 길을 마쳤다' : esc(ld.ground) + '에서 ' + esc(ld.by) + '에게 ' + (ld.how ? esc(ld.how) + ' ' : '') + '당했다') + (ld.dmg ? ' <span class="dim">(마지막 일격 ' + ld.dmg + ', 체력 ' + ld.hpBefore + '에서)</span>' : '') + '</div>'
  + '<div class="dim" style="margin-top:2px">처치 ' + ld.kills + ' · 행동 ' + ld.acts + '번</div><div class="tg">영혼 조각 +' + ld.gain + '</div>'
  + '<div class="tlog">' + ld.lines.map(l => esc(l.replace(/¶/g, ''))).join('<br>') + '</div></div>';
const heirsHtml = () => (s.heirs || []).length ? '<div style="margin-top:12px;line-height:1.6">🎁 물려줄 장비를 <b>하나</b> 고른다. 나머지는 사라진다.</div>' + s.heirs.map((it, i) => '<button class="heir" data-i="' + i + '" style="margin-top:6px;width:100%;text-align:left"><span style="color:' + Game.GRADES[it.grade].c + '">' + esc(Game.itemText(it)) + '</span></button>').join('') : '';
let deathStep = 'result';
function showDeath(step) { deathStep = step || 'result'; show('death'); renderDeath(); window.scrollTo(0, 0); }
const goDeath = st => { deathStep = st; renderDeath(); window.scrollTo(0, 0); };
function endDeath() { if (s.lastDeath) s.lastDeath.seen = true; s.heirs = []; save(); showNaming(); }
const hasPicks = () => (s.bodyPicks || []).length > 0, hasHeirs = () => (s.heirs || []).length > 0;
const bodyCard = (p, i) => { const R = Game.RACES[p.race] || { n: p.race, desc: '' }, T = (Game.TRAITS || {})[p.trait] || { n: p.trait || '', desc: '' };
  return '<button class="bodycard' + (R.rare ? ' rare' : '') + '" data-i="' + i + '"><b>' + esc(R.n) + (R.rare ? ' (희귀!)' : '') + '</b><small>' + esc(R.desc || '') + '</small>' + (T.n ? '<span class="tr">특성 ' + esc(T.n) + ' <em>' + esc(T.desc || '') + '</em></span>' : '') + '</button>'; };
// 죽음 흐름 단계: result → soul → body(다음 몸 고르기, 후보가 있을 때만) → heir(물려줄 장비, 있을 때만) → 이름
function renderDeath() {
  const B = $('deathBody'), N = $('deathNext'), ld = s.lastDeath;
  N.classList.remove('hidden');
  if (deathStep === 'result') {
    B.innerHTML = deathCardHtml(ld) + (window.Share ? '<button id="shareBtn" style="margin-top:10px;width:100%;text-align:center">묘비를 그림으로 보내기</button>' : '');
    if (window.Share) $('shareBtn').onclick = async () => { const b = $('shareBtn'); b.disabled = true; const r = await Share.send(ld).catch(() => 'cancelled'); b.disabled = false; b.textContent = { shared: '✓ 보냈다', downloaded: '✓ 그림을 저장했다', copied: '✓ 글을 복사했다' }[r] || '묘비를 그림으로 보내기'; };
    N.textContent = '영혼 조각을 쓰러 간다'; N.onclick = () => { if (ld) ld.seen = true; save(); goDeath('soul'); }; return; } // 결과를 봤다고 적어 둬서, 이후 새로고침하면 몸 고르기부터 이어진다
  if (deathStep === 'soul') {
    B.innerHTML = '<div style="text-align:center"><div class="dim">영혼 조각</div><div class="tg" style="margin:2px 0">' + s.rp + '개</div><div class="' + (soulCan() ? 'ok' : 'dim') + '" style="font-size:14px;margin-bottom:12px">' + (soulCan() ? '하나 살 수 있다. 다음 몸이 영구히 강해진다.' : '아직 살 수 있는 게 없다. 모아 두면 다음에 쓴다.') + '</div></div><div class="shop" id="dshop"></div>';
    for (const u of Game.UPG) {
      const b = document.createElement('button'), c = Game.upgCost(s.upg[u.id]), can = s.rp >= c;
      b.innerHTML = u.name + ' +' + (s.upg[u.id] * u.per * 100).toFixed(0) + '% → +' + ((s.upg[u.id] + 1) * u.per * 100).toFixed(0) + '%<small>영혼 조각 ' + c + '개' + (can ? ' · 살 수 있다' : '') + '</small>';
      b.disabled = !can; if (can) b.className = 'can';
      b.onclick = () => { Game.buy(s, u.id); save(); renderDeath(); }; $('dshop').appendChild(b);
    }
    N.textContent = hasPicks() ? '다음 — 다음 몸 고르기' : hasHeirs() ? '다음 — 물려줄 장비' : '다음 — 새 이름';
    N.onclick = () => hasPicks() ? goDeath('body') : hasHeirs() ? goDeath('heir') : endDeath();
    return;
  }
  if (deathStep === 'body') {
    B.innerHTML = '<div style="text-align:center;line-height:1.7">다음 몸을 고른다<div class="dim" style="font-size:13px">종족과 특성이 이번 생을 정한다</div></div>' + s.bodyPicks.map(bodyCard).join(''); N.classList.add('hidden');
    B.querySelectorAll('.bodycard').forEach(b => b.onclick = () => { if (!Game.chooseBody(s, +b.dataset.i)) return; save(); hasHeirs() ? goDeath('heir') : endDeath(); });
    return;
  }
  B.innerHTML = heirsHtml() + '<button id="heirNone" style="margin-top:14px;width:100%;text-align:center;color:var(--dim)">아무것도 안 물려준다</button>'; N.classList.add('hidden');
  B.querySelectorAll('.heir').forEach(b => b.onclick = () => { Game.takeHeir(s, +b.dataset.i); endDeath(); });
  $('heirNone').onclick = endDeath;
}
// 이름이 비었을 때 가는 곳: 죽은 직후면 결과 카드부터, 아니면 바로 이름
const enterNaming = () => { const ld = s.lastDeath; if (ld && !ld.seen) showDeath(); else if (hasPicks()) showDeath('body'); else if (hasHeirs()) showDeath('heir'); else showNaming(); }; // 다음 몸을 아직 안 골랐으면 새로고침해도 거기서 이어진다
// 상태가 바뀐 뒤: 저장하고, 죽어서 이름이 비었으면 죽음 흐름(→이름 짓기)으로
function after() {
  save();
  if (s.name) { render(); return; }
  const ev = s.ev;
  if (!namingWait && !(s.lastDeath && s.lastDeath.retire)) setTimeout(() => Music.sfx('death'), ev && ev.took > 0 ? 520 : 100); // 죽음 소리(은퇴는 조용히)
  if (ev && ev.dead && ev.side === 'foe' && ev.took > 0 && !namingWait && !$('game').classList.contains('hidden')) { // 죽는 일격도 맞는 모습(숫자·소리·흔들림)을 보여 주고 이름 화면으로
    namingWait = true; const G = $('game'), heavy = ev.heavy || ev.ecrit;
    retrig($('eico'), 'lunge', 460);
    setTimeout(() => { pop(G.querySelector('.me'), 'me', '-' + ev.took); retrig(G, 'hit', 380); Music.sfx('hurt', Object.assign({ frac: ev.took / Game.maxHp(s) }, ev)); retrig(G, heavy ? 'quake' : 'jolt', heavy ? 560 : 300); }, 150);
    setTimeout(() => { namingWait = false; if (!s.name) enterNaming(); }, 950);
  } else if (!namingWait) enterNaming();
}
function showNaming() {
  showRace();
  $('nameOk').textContent = s.graves.length ? '다시 깨어난다' : '들판으로 나선다';
  $('nameInput').value = Game.randomName(); show('naming'); $('nameInput').focus(); $('nameInput').select();
}
// 첫 몸만 고르고(인간·엘프·수인), 죽은 뒤엔 랜덤으로 정해져 있다(용인족은 랜덤으로만)
let pickedRace = 'human';
function showRace() {
  const R = Game.RACES;
  if (!s.race) {
    $('raceBox').innerHTML = '<div class="sec-title">어떤 몸으로 깨어날까?</div>' + Game.PICK.map(k => '<button type="button" class="racebtn" data-r="' + k + '"><span><b>' + R[k].n + '</b><small>' + R[k].desc + '</small></span><i class="rcheck" aria-hidden="true"></i></button>').join('');
    const mark = () => document.querySelectorAll('.racebtn').forEach(b => { b.classList.toggle('picked', b.dataset.r === pickedRace); });
    document.querySelectorAll('.racebtn').forEach(b => b.onclick = () => { pickedRace = b.dataset.r; mark(); });
    pickedRace = 'human'; mark();
  } else {
    const r = R[s.race], T = (Game.TRAITS || {})[s.trait];
    $('raceBox').innerHTML = '<div class="panel"' + (r.rare ? ' style="border-color:rgba(224,160,48,.65)"' : '') + '>' + (T ? '이번 몸은 ' : '🎲 눈을 떠 보니 ') + '<b>' + r.n + '</b>' + (T ? '' : '의 몸이었다') + (r.rare ? ' (희귀!)' : '') + '<small style="display:block;color:var(--dim);margin-top:4px">' + r.desc + '</small>' + (T ? '<small style="display:block;color:var(--accent);margin-top:4px">특성 ' + esc(T.n) + ' — ' + esc(T.desc || '') + '</small>' : '') + '</div>';
  }
}
function confirmName() { if (!s.race) Game.chooseRace(s, pickedRace); Game.setName(s, $('nameInput').value); save(); startGame(); }
$('nameOk').onclick = confirmName;
$('nameRand').onclick = () => { $('nameInput').value = Game.randomName(); };
$('nameInput').addEventListener('keydown', e => { if (e.key === 'Enter') confirmName(); });
// 마을 메뉴·사냥터 고르기는 숫자 키로, 0·Esc는 마을로. 사냥터에선 숫자 키가 행동
const visBtns = sel => [...document.querySelectorAll(sel)].filter(b => b.offsetParent && !b.disabled);
function keyBtns() {
  if (s.ground) return [];
  if (townView === 'menu') return visBtns('.tmenu button');
  return townView === 'ground' ? visBtns('#grounds button') : [];
}
function hintKeys() { document.querySelectorAll('[data-k]').forEach(b => b.removeAttribute('data-k')); keyBtns().forEach((b, i) => b.dataset.k = i + 1); }
document.addEventListener('keydown', e => {
  if (e.repeat) return; // 꾹 누르고 있어도 한 번만
  if (e.key === 'Escape' && !$('confirmModal').classList.contains('hidden')) { closeConfirm(); return; }
  if ($('game').classList.contains('hidden') || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
  if (e.key === ' ' && counterOn()) { e.preventDefault(); doCounter(); return; }
  if (s.ground && !s.manual && !s.after && !modalOpen()) {
    const lk = e.key.toLowerCase();
    if (lk === 'q') { doEmberBurst(); return; }
    if (lk === 'w') { doTacticalShield(); return; }
    if (lk === 'e') { doCycleStance(); return; }
  }
  if (!s.ground) {
    if ((e.key === '0' || e.key === 'Escape') && townView !== 'menu') { setView('menu'); return; }
    const b = keyBtns()[Number(e.key) - 1]; if (b) b.click();
    return;
  }
  if (s.after && e.key === '5') { const q = $('autoEq'); if (q && q.offsetParent) q.click(); return; } // 자동장착은 5번
  if (s.after) { const b = [...document.querySelectorAll('#acts button')].filter(b => b.offsetParent)[Number(e.key) - 1]; if (b && !b.disabled) b.click(); return; } // 쉬기가 막혀 있어도 버튼에 적힌 번호 그대로 눌린다
  const b = e.key === 'Escape' ? document.querySelector('#acts button.bk') : [...document.querySelectorAll('#acts button')].find(b => b.dataset.ak === e.key); if (b && !b.disabled) b.click();
});
$('leaveBtn').onclick = () => { Game.leave(s); save(); render(); };
$('stopBtn').onclick = () => { Game.toggleStop(s); save(); render(); };
$('stopRange').oninput = () => { Game.setStopPct(s, +$('stopRange').value); save(); render(); };
$('modeBtn').onclick = e => {
  const sp = e && e.target && e.target.closest ? e.target.closest('[data-m]') : null;
  const next = sp ? sp.dataset.m === '1' : !s.manual;
  if (next === !!s.manual) return;
  Game.setManual(s, next); gStart = Date.now(); save(); render();
};
$('dShop').ontoggle = () => Game.touch(s);
$('dAch').ontoggle = () => { if ($('dAch').open) { Game.openAch(s); render(); } };
$('reset').onclick = () => askConfirm({
  title: '⚠ 완전 초기화',
  body: '저장된 모든 기록과 업적이 영구적으로 삭제됩니다. 정말 초기화할까요?',
  okLabel: '초기화',
  danger: true,
  onOk: () => { localStorage.removeItem(KEY); location.reload(); },
});
let timer = null, lastT = Date.now();
function startTimer() { clearInterval(timer); gStart = lastT = Date.now(); timer = setInterval(gaugeStep, 25); }
function startGame() {
  if (!s.name) { enterNaming(); return; }
  if (!s.manual && Game.autoEquip(s, true) > 0) save();
  show('game');
  render();
  startTimer();
}
// 꺼 둔 동안 진행: 저장한 때(s.savedAt)부터 지금까지를 규칙 쪽이 몰아서 돌려 주고, 1분 넘게 비웠으면 요약 카드
function awayCatch() {
  if (!s.savedAt || !s.name || !Game.catchUp) return;
  const sec = (Date.now() - s.savedAt) / 1000, r = Game.catchUp(s, sec);
  if (!r) return;
  save();
  if (r.sec >= 60) showAway(r, sec);
}
function showAway(r, sec) {
  const h = Math.floor(r.sec / 3600), m = Math.floor(r.sec % 3600 / 60), g = Game.gOf(r.ground), row = x => '<div class="away-row">' + x + '</div>';
  $('awayTitle').textContent = '자리를 비운 ' + (h ? h + '시간 ' : '') + m + '분 동안';
  $('awayBody').innerHTML = row('처치 ' + r.kills + '마리') + row('레벨 ' + r.lv0 + (r.lv1 === r.lv0 ? ' (그대로)' : ' → ' + r.lv1)) + (r.gear ? row('장비 ' + r.gear + '개') : '') + (r.back ? row('모닥불에 ' + r.back + '번 다녀옴') : '') + (Math.floor(r.ex0) !== Math.floor(r.ex1) ? row('탐험 ' + Math.floor(r.ex0) + '% → ' + Math.floor(r.ex1) + '%') : '')
    + (r.boss && g ? '<div class="away-boss">' + esc(josa(g.boss, '이', '가')) + ' 길목에서 기다린다 — 직접 지켜보며 도전하자</div>' : '')
    + (sec > (Game.OFFLINE_CAP || 28800) ? '<div class="away-cap">(8시간까지만 쌓인다)</div>' : '');
  $('away').classList.remove('hidden');
}
$('awayOk').onclick = () => { $('away').classList.add('hidden'); gStart = lastT = Date.now(); render(); }; // 끝나면 게이지를 처음부터(몰아서 치지 않게)
const gameOn = () => !$('game').classList.contains('hidden') && !!s.name;
document.addEventListener('visibilitychange', () => {
  if (!gameOn() || staleTab) return;
  if (document.hidden) { clearInterval(timer); timer = null; save(); } // 숨은 동안엔 게이지를 멈추고, 돌아오면 꺼 둔 동안 진행으로 따라잡는다
  else { awayCatch(); render(); startTimer(); }
});
// 시험 참가자에게 받을 기록(글). 클립보드가 안 되면 읽기 전용 칸으로 보여 준다
function recordText() {
  const gr = s.graves || [], ps = Math.floor(s.playSec || 0), g = Game.gOf(s.ground), bosses = Game.GROUNDS.filter(x => (s.cleared || {})[x.id]).map(x => x.boss);
  return ['잿불 내 기록',
    '플레이 시간: ' + Math.floor(ps / 3600) + '시간 ' + Math.floor(ps % 3600 / 60) + '분',
    '연 횟수: ' + (s.sessions || 0) + '번',
    '죽음 ' + gr.filter(x => !x.retire).length + '번 · 은퇴 ' + gr.filter(x => x.retire).length + '번',
    '최고 레벨: ' + Math.max(s.L, ...gr.map(x => x.L || 0)),
    '깬 주인: ' + (bosses.length ? bosses.join(', ') : '없음'),
    '업적: ' + Object.keys(s.ach || {}).filter(k => s.ach[k]).length + '개',
    '강화 단계 합: ' + Object.values(s.upg || {}).reduce((a, b) => a + b, 0),
    '지금: ' + (g ? g.name : '들판의 모닥불') + ' · Lv.' + s.L].join('\n');
}
$('copyRec').onclick = () => {
  const t = recordText(), box = $('recBox'), b = $('copyRec'), showBox = () => { box.value = t; box.classList.remove('hidden'); box.select(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => { b.textContent = '✓ 복사했다'; setTimeout(() => b.textContent = '내 기록 복사 (시험 참가자용)', 2000); }, showBox); else showBox();
};
// 행동 게이지: 자동은 TICK초 동안 차오르다 가득 차면 행동 1번, 직접은 누른 뒤 ACT_CD초 동안 다시 찬다
let gStart = Date.now();
function layoutStage(s, foe, pack, F) { // 맨 앞(u0)은 기존 적 칸, 나머지는 pack 칸 4개를 재사용한다. 스테이지 높이는 항상 156px 고정(세로 흔들림 0)
  const L = !s.rare && foe ? Game.lineup({ foe, pack }) : { rows: 1, of: () => ({ rb: 0, i: 0, k: 1, can: true }) }, multi = !s.rare && pack.length > 0;
  const rowY = L.rows >= 3 ? [128, 78, 28] : L.rows === 2 ? [120, 36] : [80];
  const place = (el, f, tg) => { const o = L.of(f); el.style.left = (50 + (o.i - (o.k - 1) / 2) * 30) + '%'; el.style.top = (rowY[o.rb] || 80) + 'px'; el.classList.toggle('wait', !o.can); el.classList.toggle('tg', !!tg && multi); };
  place($('u0'), foe, true); $('eico').style.fontSize = F.rare ? '56px' : '46px'; $('u0nm').textContent = F.n + ' Lv.' + F.lv;
  const host = $('pack'); while (host.children.length < 4) { const u = document.createElement('div'); u.className = 'unit pk off'; u.innerHTML = '<div class="pi"></div><div class="nm"></div><div class="bar pk-hp"><i></i></div><div class="hpn"><b></b></div><div class="bar pg"><i></i></div>'; host.appendChild(u); }
  const pkScale = L.rows >= 3 ? 0.8 : L.rows === 2 ? 0.9 : 1;
  [...host.children].forEach((u, i) => { const f = pack[i]; u.classList.toggle('off', !f); if (!f) return; place(u, f, false); const pi = u.firstElementChild; art(pi, s.ground, f.role, f.cls === 'back' ? '🔮' : MONICO[s.ground] || '👾', Math.round(({ tank: 50, glass: 40, back: 42 }[f.role] || 44) * pkScale)); pi.style.fontSize = (f.role === 'tank' ? 32 : f.role === 'glass' ? 22 : 28) + 'px'; u.querySelector('.nm').textContent = f.n + ' Lv.' + (f.lv || 1); u.title = f.n + ' ' + f.hp + '/' + f.max; u.querySelector('.pk-hp > i').style.width = pct(f.hp, f.max); u.querySelector('.hpn b').textContent = Math.max(0, Math.ceil(f.hp - 1e-9)) + '/' + f.max; });
}
function packGauge(idx, f) { document.querySelectorAll('#pack .pk').forEach((row, i) => { const gi = row.querySelector('.pg > i'); row.classList.toggle('act', i === idx); gi.style.width = i === idx ? f * 100 + '%' : '0%'; gi.classList.toggle('full', i === idx && f >= 1); }); }
let cWas = false;
const modalOpen = () => ['away', 'gearModal', 'runeModal', 'encModal', 'oathModal', 'confirmModal'].some(id => !$(id).classList.contains('hidden'));
function gaugeStep() {
  if (modalOpen() || counterAnim) { gStart = lastT = Date.now(); return; } // 모달·패링 카운터 연출 동안은 싸움이 멈춘다
  const now = Date.now(); if (s.name && !document.hidden) s.playSec = (s.playSec || 0) + Math.min(now - lastT, 1000) / 1000; lastT = now; // 보이는 동안만 센다
  const gb = $('gbar').firstElementChild, cr = counterOn();
  $('counterBox').classList.toggle('on', cr);
  if (cr) {
    const nextT = Game.hasRune(s, 'counter_master') ? 3 : Math.min(3, (s.counterStreak || 0) + 1);
    const cb = $('counterBtn'); cb.classList.toggle('hot', nextT >= 2);
    const [lo, hi] = Game.counterZone(s);
    $('czone').style.left = (lo * 100) + '%'; $('czone').style.width = ((hi - lo) * 100) + '%';
    const sm = cb.querySelector('small');
    if (sm) setTxt(sm, nextT >= 3 ? '왕복 1회 · 3연속 패링 카운터 강타 · 영혼 +1' : nextT === 2 ? '왕복 1회 · 2연속 패링 치명 카운터 · 쿨 초기화' : '황금 구간 명중! (왕복 1회 · 패링 후 즉시 반격 · 필살 +35%)');
  }
  if (cr && !cWas) gStart = Date.now(); cWas = cr; // 받아치기 창이 열린 순간부터 시간을 센다
  if (!s.oathOffer) oathAutoSeen = false;
  if (!s.runeQueue) runeDeferred = 0;
  // 길목 조우·새 각인·피의 맹세가 뜨면 처치 연출 직후 그 자리에서 전투를 멈추고 즉시 선택 창을 연다
  if (s.ground && !s.pend && !s.after && Date.now() >= holdUntil && !document.hidden && !modalOpen()) {
    if (s.encounters && s.encounters.length) { openEncModal(true); return; }
    if (s.runeQueue > 0 && s.runeQueue !== runeDeferred) { openRuneModal(true); return; }
    if (Game.gearOffer(s)) { openGearModal(); return; }
    if (s.oathOffer && !oathAutoSeen) { oathAutoSeen = true; openOathModal(true); return; }
  }
  if (!s.ground) { gb.style.width = '0%'; setTxt('gtxt', '사냥터를 고르면 시작'); return; }
  if (!s.manual) renderAutoDock();
  const eg = $('egbar'), egi = eg.firstElementChild;
  if (s.after || Date.now() < holdUntil) { gStart = Date.now(); gb.style.width = '0%'; egi.style.width = '0%'; eg.classList.remove('full'); packGauge(-1, 0); setTxt('gtxt', s.after ? '다음을 고르세요' : ''); return; } // 고르는 동안·쓰러지는 연출 동안은 게이지가 멈춰 있다가, 다음 적이 나온 순간부터 차오른다(누르자마자 맞지 않게)
  if (s.pend) { // 적 차례: 적 게이지가 주욱 차오르고, 다 차면 적이 행동
    const f = Math.min(1, (Date.now() - gStart) / (Game.pendT(s) * 1000));
    const fl = s.pend.flank ? s.pack.indexOf(s.pend.q[0]) : -1; // 함께 온 적 차례면 맨 위 적이 아니라 그 적 줄의 게이지가 찬다
    egi.style.width = fl < 0 ? f * 100 + '%' : '0%'; eg.classList.toggle('full', fl < 0 && f >= 1);
    packGauge(fl, f);
    gb.style.width = '0%'; setTxt('gtxt', fl < 0 ? '상대 차례…' : '함께 온 적 차례…');
    if (f >= 1) { Game.enemyTurn(s); gStart = Date.now(); after(); }
    return;
  }
  egi.style.width = '0%'; eg.classList.remove('full'); packGauge(-1, 0);
  if (s.manual) { gb.style.width = '100%'; setTxt('gtxt', '내 차례 — 행동을 고르세요'); return; }
  const durMs = (cr ? (Game.COUNTER_T || 1.4) : (Game.playerT ? Game.playerT(s) : Game.PLAYER_T)) * 1000;
  const f = Math.min(1, (Date.now() - gStart) / durMs);
  const pos = cr ? (f <= 0.5 ? f * 2 : (1 - f) * 2) : f; // 받아치기 바는 0 → 1 → 0 왕복 1회!
  counterPos = pos;
  gb.style.width = f * 100 + '%';
  setTxt('gtxt', cr ? ((s.rare ? '보스 큰 일격!' : '강한 일격!') + ' 타이밍 맞춰 받아치기' + (f > 0.5 ? ' (돌아오는 중!)' : '')) : '자동 공격 준비 ' + Math.round(f * 100) + '%');
  if (cr) { $('cneedle').style.left = (pos * 100) + '%'; $('counterBtn').classList.toggle('ret', f > 0.5); }
  if (f >= 1) { Game.tick(s); gStart = Date.now(); after(); }
}
let introIdx = 0;
function showIntro() {
  show('intro'); introIdx = 0; $('introText').innerHTML = '';
  nextIntro();
}
function nextIntro() {
  if (introIdx < INTRO.length) { $('introText').innerHTML += '<p>' + INTRO[introIdx++] + '</p>'; $('introNext').textContent = introIdx < INTRO.length ? '다음' : '길을 나선다'; }
  else { if (!s.intro) Game.say(s, '어디로 갈까? 들판의 모닥불에서 사냥터를 고르자.'); s.intro = true; save(); startGame(); }
}
$('introNext').onclick = nextIntro;
$('btnContinue').onclick = () => { if (!hasSave) { showIntro(); return; } awayCatch(); startGame(); }; // 이어하기·새로하기 없이 시작 하나(죽어도 계속 이어짐)
if (!hasSave) { s = Game.fresh(); Game.startRun(s); }
s.sessions = (s.sessions || 0) + 1; if (hasSave) save(true); // 페이지를 연 횟수(저장한 때는 그대로 둬야 꺼 둔 동안이 줄지 않는다)
if (hasSave) {
  $('btnContinue').textContent = '이어하기';
  $('btnNew').classList.remove('hidden');
  $('btnNew').onclick = () => askConfirm({
    title: '🔥 새로 시작할까요?',
    body: '지금까지 쌓은 영혼 조각·업적·묘비를 포함한 모든 기록이 지워지고 처음부터 새로 시작합니다.',
    okLabel: '지우고 시작',
    danger: true,
    onOk: () => { localStorage.removeItem(KEY); location.reload(); },
  });
}
show('title');
// 불티 입자 오버레이 (경량 18개)
(() => {
  const cv = $('emberCanvas'); if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  let W = 0, H = 0;
  const resize = () => { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; };
  resize(); window.addEventListener('resize', resize);
  const pts = Array.from({ length: 18 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.9 + Math.random() * 1.8,
    vy: 0.0004 + Math.random() * 0.0007, vx: (Math.random() - 0.5) * 0.0003,
    a: 0.28 + Math.random() * 0.55, ph: Math.random() * 6.28
  }));
  const step = () => {
    if (!document.hidden && W && H) {
      ctx.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.y -= p.vy; p.x += p.vx + Math.sin(p.ph += 0.025) * 0.00018;
        if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
        if (p.x < 0) p.x = 1; else if (p.x > 1) p.x = 0;
        const g = ctx.createRadialGradient(p.x * W, p.y * H, 0, p.x * W, p.y * H, p.r * 2.8);
        g.addColorStop(0, 'rgba(255, 195, 110, ' + p.a + ')');
        g.addColorStop(0.5, 'rgba(226, 118, 46, ' + (p.a * 0.55) + ')');
        g.addColorStop(1, 'rgba(226, 118, 46, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r * 2.8, 0, 6.283); ctx.fill();
      }
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})();
// 홈 화면 설치·끊겨도 열림(https나 내 컴퓨터에서만). 끄는 법은 sw.js 맨 위
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js');
