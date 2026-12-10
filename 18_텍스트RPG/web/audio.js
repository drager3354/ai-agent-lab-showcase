// 배경음·효과음 — 차분한 다크 앰비언트 + 몬스터별 맞춤 타격음(슬라임 철퍽·고블린 둔탁·해골 뼈·용암 돌)
const Music = (() => {
  const HZ = n => 440 * Math.pow(2, (n - 69) / 12);
  const MOODS = {
    title:          { pad: [45, 52, 57, 60], arp: [69, 72, 76, 79],         gap: 3.1, vol: .75, cut: 600, lead: 'sine',  amb: 'none' },
    town:           { pad: [53, 57, 60, 64], arp: [72, 74, 77, 79],         gap: 2.6, vol: .68, cut: 620, lead: 'sine',  amb: 'fire' },
    field_slime:    { pad: [50, 57, 62, 65], arp: [69, 72, 74, 76, 79, 81], gap: 1.9, vol: .68, cut: 620, lead: 'dew',   amb: 'dew'  },
    field_goblin:   { pad: [45, 52, 57, 60], arp: [64, 67, 69, 71, 72, 76], gap: 1.5, vol: .70, cut: 520, lead: 'wood',  amb: 'drum' },
    field_skeleton: { pad: [37, 44, 49, 52], arp: [61, 64, 68, 69, 72, 73], gap: 2.7, vol: .74, cut: 500, lead: 'bell',  amb: 'wind' },
    field_lava:     { pad: [38, 45, 50, 51], arp: [62, 63, 66, 69, 70, 74], gap: 1.7, vol: .78, cut: 520, lead: 'ember', amb: 'lava' },
    death:          { pad: [38, 45, 50],     arp: [62, 65],                 gap: 4.8, vol: .60, cut: 480, lead: 'sine',  amb: 'none' },
    boss:           { pad: [36, 43, 48, 51], arp: [60, 63, 67, 70],         gap: 2.1, vol: .80, cut: 500, lead: 'ember', amb: 'lava' },
  };
  MOODS.field = MOODS.field_slime;
  let ctx = null, master = null, bgm = null, sfxOut = null, pads = [], arpTimer = null, driftTimer = null, fireTimer = null, cur = null, want = null;
  let muted = false, bgmVol = 0.65, sfxVol = 0.5; // 기본: 배경음 65% · 효과음 50% (배경음과 타격음 균형)
  try {
    muted = localStorage.getItem('textrpg-mute') === '1';
    const sb = parseFloat(localStorage.getItem('textrpg-bgm'));
    const ss = parseFloat(localStorage.getItem('textrpg-sfx'));
    if (isFinite(sb) && sb >= 0 && sb <= 1) bgmVol = sb;
    if (isFinite(ss) && ss >= 0 && ss <= 1) sfxVol = ss;
  } catch (e) {}
  const masterGain = () => muted ? 0 : 1;
  const bgmGain = () => bgmVol * 0.39;   // 기본 65% -> 0.2535 (따뜻하게 들리는 다크 앰비언트)
  const sfxGain = () => sfxVol * 0.288;  // 기본 50% -> 0.144 (적당한 타격음 크기 유지)

  // 실제 녹음 CC0 슬라임 폴리 샘플(web/sfx/*.mp3) — AudioContext가 열리면 비동기 디코딩해 즉시 재생
  const SAMPLES = {};
  const SAMPLE_LIST = ['slime-hit-1', 'slime-hit-2', 'slime-hit-3', 'slime-hurt', 'slime-kill'];
  const SAMPLE_INFLIGHT = {};
  function loadSamples() {
    if (!ctx) return;
    const now = Date.now();
    SAMPLE_LIST.forEach(name => {
      if (SAMPLES[name] || (SAMPLE_INFLIGHT[name] || 0) > now) return;
      SAMPLE_INFLIGHT[name] = Infinity;
      fetch('sfx/' + name + '.mp3?v=70')
        .then(res => res.ok ? res.arrayBuffer() : null)
        .then(ab => ab && ctx ? ctx.decodeAudioData(ab) : null)
        .then(buf => { if (buf) { SAMPLES[name] = buf; delete SAMPLE_INFLIGHT[name]; } else SAMPLE_INFLIGHT[name] = Date.now() + 5000; })
        .catch(() => { SAMPLE_INFLIGHT[name] = Date.now() + 5000; });
    });
  }
  function playSample(name, t, rate, vol) {
    const buf = SAMPLES[name];
    if (!buf || !ctx) return false;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.65, Math.min(1.4, rate || 1));
    g.gain.value = (vol || 1) * vs;
    src.connect(g); g.connect(sfxBus());
    src.start(t);
    return true;
  }

  function boot() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); loadSamples(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = masterGain(); master.connect(ctx.destination);
    bgm = ctx.createGain(); bgm.gain.value = bgmGain(); bgm.connect(master);
    sfxOut = ctx.createGain(); sfxOut.gain.value = sfxGain(); sfxOut.connect(master);
    loadSamples();
    if (want) play(want);
  }

  function fadeOutPads() {
    const old = pads; pads = [];
    for (const p of old) {
      try {
        p.g.gain.cancelScheduledValues(ctx.currentTime);
        p.g.gain.setTargetAtTime(0, ctx.currentTime, 1.1);
        setTimeout(() => { try { p.oscs.forEach(o => o.stop()); } catch (e) {} }, 5000);
      } catch (e) {}
    }
  }

  function play(name) {
    if (!ctx) { want = name; return; }
    if (cur === name) return;
    cur = name; const m = MOODS[name] || MOODS.field_slime; if (!m) return;
    fadeOutPads(); clearInterval(arpTimer); clearInterval(driftTimer); clearInterval(fireTimer);
    const padCut = m.cut || 620;
    const padType = m.lead === 'ember' ? 'sawtooth' : 'triangle';
    const padMul = m.lead === 'ember' ? .054 : m.lead === 'bell' ? .048 : .052;
    for (const n of m.pad) {
      const g = ctx.createGain(); g.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = padCut;
      const oscs = [-4, 4].map((d, idx) => {
        const o = ctx.createOscillator();
        o.type = m.lead === 'bell' && idx === 0 ? 'sine' : padType;
        o.frequency.value = HZ(n); o.detune.value = d;
        o.connect(f); o.start(); return o;
      });
      f.connect(g); g.connect(bgm);
      g.gain.setTargetAtTime(padMul * m.vol, ctx.currentTime, 1.5);
      pads.push({ g, oscs });
    }
    const leadNote = (note, t, mul) => {
      const freq = HZ(note), mv = (mul || 1) * m.vol;
      if (m.lead === 'dew') {
        // 슬라임 평원: 맑은 물방울/유리 하프 톤 + 가벼운 메아리
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(.095 * mv, t + .025);
        g.gain.exponentialRampToValueAtTime(.0004, t + 2.1);
        o.connect(g); g.connect(bgm); o.start(t); o.stop(t + 2.2);
      } else if (m.lead === 'wood') {
        // 고블린 숲: 짧고 톡톡 튀는 나무/류트 피치카토
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = freq;
        f.type = 'lowpass'; f.frequency.setValueAtTime(1350, t); f.frequency.exponentialRampToValueAtTime(420, t + .45);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(.115 * mv, t + .012);
        g.gain.exponentialRampToValueAtTime(.0005, t + .55);
        o.connect(f); f.connect(g); g.connect(bgm); o.start(t); o.stop(t + .6);
      } else if (m.lead === 'bell') {
        // 해골 묘지: 서늘하게 길게 울리는 성당 종/차임
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g1 = ctx.createGain(), g2 = ctx.createGain();
        o1.type = 'sine'; o1.frequency.value = freq;
        o2.type = 'sine'; o2.frequency.value = freq * 2.756;
        g1.gain.setValueAtTime(0.0001, t); g1.gain.linearRampToValueAtTime(.085 * mv, t + .02); g1.gain.exponentialRampToValueAtTime(.0004, t + 3.2);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(.016 * mv, t + .01); g2.gain.exponentialRampToValueAtTime(.0003, t + 1.4);
        o1.connect(g1); g1.connect(bgm); o2.connect(g2); g2.connect(bgm);
        o1.start(t); o1.stop(t + 3.3); o2.start(t); o2.stop(t + 1.5);
      } else if (m.lead === 'ember') {
        // 용암 동굴·주인: 묵직하고 비장한 저중역 현악/금속 하프
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = freq;
        f.type = 'lowpass'; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(360, t + 1.6);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.095 * mv, t + .02); g.gain.exponentialRampToValueAtTime(.0004, t + 1.8);
        o.connect(f); f.connect(g); g.connect(bgm); o.start(t); o.stop(t + 1.9);
      } else {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.095 * mv, t + .04); g.gain.exponentialRampToValueAtTime(.0004, t + 2.5);
        o.connect(g); g.connect(bgm); o.start(t); o.stop(t + 2.6);
      }
    };
    const pluck = () => {
      if (!ctx || ctx.state !== 'running' || muted) return;
      const idx = Math.floor(Math.random() * m.arp.length), note = m.arp[idx], t = ctx.currentTime;
      leadNote(note, t, 1);
      if (m.lead === 'dew' && Math.random() < .45) leadNote(m.arp[(idx + 2) % m.arp.length], t + .28, .48);
      else if (m.lead === 'wood' && Math.random() < .55) leadNote(m.arp[(idx + 1) % m.arp.length], t + .24, .7);
    };
    setTimeout(() => { if (cur === name) pluck(); }, 360);
    arpTimer = setInterval(() => { if (Math.random() < .68) pluck(); }, m.gap * 1000);
    let alt = 0;
    driftTimer = setInterval(() => {
      if (!ctx) return;
      alt ^= 1;
      pads.forEach((p, i) => p.oscs.forEach(o => o.frequency.setTargetAtTime(HZ(m.pad[i] - (alt ? 2 : 0)), ctx.currentTime, 3.0)));
    }, 36000);
    if (m.amb === 'fire' || m.amb === 'lava') {
      const isLava = m.amb === 'lava';
      fireTimer = setInterval(() => {
        if (!ctx || ctx.state !== 'running' || muted) return;
        const t = ctx.currentTime;
        if (Math.random() < (isLava ? .32 : .35)) {
          const n = Math.floor(ctx.sampleRate * 0.024);
          const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
          for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
          const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
          src.buffer = buf; f.type = 'bandpass'; f.frequency.value = isLava ? (950 + Math.random() * 1100) : (1800 + Math.random() * 1800); f.Q.value = 2;
          g.gain.value = isLava ? 0.04 : 0.035; src.connect(f); f.connect(g); g.connect(bgm); src.start(t);
        }
        if (isLava && Math.random() < .22) {
          // 용암 동굴 저역 맥동(마그마 심장박동)
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(58, t); o.frequency.exponentialRampToValueAtTime(34, t + .55);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.095, t + .06); g.gain.exponentialRampToValueAtTime(.0004, t + .6);
          o.connect(g); g.connect(bgm); o.start(t); o.stop(t + .65);
        }
      }, isLava ? 520 : 360);
    } else if (m.amb === 'drum') {
      // 고블린 숲: 멀리서 들려오는 야영지 북 울림
      fireTimer = setInterval(() => {
        if (!ctx || ctx.state !== 'running' || muted || Math.random() > .55) return;
        const t = ctx.currentTime;
        const beat = (at, vol) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(102, at); o.frequency.exponentialRampToValueAtTime(54, at + .18);
          g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + .012); g.gain.exponentialRampToValueAtTime(.0005, at + .22);
          o.connect(g); g.connect(bgm); o.start(at); o.stop(at + .25);
        };
        beat(t, .085);
        if (Math.random() < .6) beat(t + .32, .055);
      }, 2200);
    } else if (m.amb === 'wind') {
      // 해골 묘지: 비석 사이를 스치는 찬 밤바람
      fireTimer = setInterval(() => {
        if (!ctx || ctx.state !== 'running' || muted || Math.random() > .55) return;
        const t = ctx.currentTime, dur = 2.8, n = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = buf; f.type = 'bandpass'; f.Q.value = 3.2;
        f.frequency.setValueAtTime(280, t); f.frequency.exponentialRampToValueAtTime(520, t + 1.3); f.frequency.exponentialRampToValueAtTime(240, t + dur);
        g.gain.value = 0.032; src.connect(f); f.connect(g); g.connect(bgm); src.start(t);
      }, 4200);
    } else if (m.amb === 'dew') {
      // 슬라임 평원: 은은한 늪지 물결 잔향
      fireTimer = setInterval(() => {
        if (!ctx || ctx.state !== 'running' || muted || Math.random() > .45) return;
        const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
        const f0 = 330 + Math.random() * 170;
        o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.24, t + .12);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.018, t + .02); g.gain.exponentialRampToValueAtTime(.0004, t + .18);
        o.connect(g); g.connect(bgm); o.start(t); o.stop(t + .2);
      }, 2800);
    }
  }

  function setMuted(v) {
    muted = v;
    try { localStorage.setItem('textrpg-mute', v ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(masterGain(), ctx.currentTime, .12);
    if (!v) boot();
  }
  function setBgmVol(v) {
    bgmVol = Math.max(0, Math.min(1, Number(v) || 0));
    try { localStorage.setItem('textrpg-bgm', String(bgmVol)); } catch (e) {}
    if (bgm) bgm.gain.setTargetAtTime(bgmGain(), ctx.currentTime, .06);
  }
  function setSfxVol(v) {
    sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
    try { localStorage.setItem('textrpg-sfx', String(sfxVol)); } catch (e) {}
    if (sfxOut) sfxOut.gain.setTargetAtTime(sfxGain(), ctx.currentTime, .06);
  }
  function syncMute() {
    try { muted = localStorage.getItem('textrpg-mute') === '1'; } catch (e) {}
    if (master) master.gain.setTargetAtTime(masterGain(), ctx.currentTime, .12);
  }

  let bus = null, vs = 1;
  function sfxBus() {
    if (bus) return bus;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .14;
    bus = ctx.createGain(); bus.gain.value = .72; bus.connect(comp); comp.connect(sfxOut || master);
    return bus;
  }
  function noise(t, dur, type, freq, vol, freq2, Q) {
    const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.8);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = type; f.Q.value = Q || 1.3; f.frequency.setValueAtTime(freq, t);
    if (freq2) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), t + dur);
    g.gain.value = vol * vs; src.connect(f); f.connect(g); g.connect(sfxBus()); src.start(t);
  }
  function tone(t, from, to, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(25, to), t + dur);
    g.gain.setValueAtTime(vol * vs, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(sfxBus()); o.start(t); o.stop(t + dur + .02);
  }

  // 샘플 로딩 전 오프라인 비상용 저역 점액 폴백(고음 치찰음 없이 800Hz 이하 따뜻한 물컹음만)
  function slimeFallback(t, r, vol) {
    tone(t, 130 * r, 46, .08, 'sine', .36 * vol);
    noise(t, .1, 'lowpass', 720 * r, .55 * vol, 240, 1.2);
  }

  let lastSlimeIdx = -1;
  // 슬라임 타격음 (실제 CC0 녹음 폴리 3종 랜덤 + 치명타 묵직한 저음 보강)
  function slimeHit(t, r, big) {
    let idx = Math.floor(Math.random() * 3);
    if (idx === lastSlimeIdx) idx = (idx + 1) % 3;
    lastSlimeIdx = idx;
    const key = 'slime-hit-' + (idx + 1);
    const rate = (big ? 0.92 : 1.0) * (0.94 + Math.random() * 0.12);
    if (!playSample(key, t, rate, big ? 0.78 : 0.64)) slimeFallback(t, r, big ? 0.8 : 0.65);
    if (big) tone(t, 112 * r, 38, .13, 'sine', .28);
  }

  // 슬라임 피격음 (실제 CC0 녹음 묵직한 철퍼덕 — 방어 시에도 점액 스플랫 유지)
  function slimeHurt(t, r, big, blocked) {
    const rate = (big ? 0.88 : 0.98) * (0.94 + Math.random() * 0.1);
    const vol = (big ? 0.8 : 0.66) * (blocked ? 0.82 : 1);
    if (!playSample('slime-hurt', t, rate, vol)) slimeFallback(t, r * .86, vol);
    if (blocked) tone(t, 175 * r, 78, .06, 'triangle', .15);
  }

  function weaponFlavor(t, o, r) {
    if (o.mon === 'slime') {
      if (o.fire) noise(t + .03, .14, 'lowpass', 950, .2, 320);
      if (o.spark) noise(t + .02, .05, 'bandpass', 1800, .14, 900, 1.5);
      return;
    }
    if (o.w === 'bow') { const tb = Math.max(0, t - .02); tone(tb, 420 * r, 160, .12, 'triangle', .3); noise(tb, .05, 'lowpass', 1800, .12); }
    else if (o.w === 'dagger') { noise(t, .045, 'bandpass', 1600, .18, 700); tone(t + .03, 540 * r, 260, .05, 'triangle', .14); }
    else tone(t + .03, 720 * r, 420, .06, 'sine', .07);
    if (o.fire) { noise(t + .02, .15, 'lowpass', 1100, .24, 340); tone(t + .02, 220, 85, .13, 'sawtooth', .12); }
    if (o.poison) { tone(t + .03, 240, 480, .08, 'sine', .14); }
    if (o.spark) { noise(t + .02, .045, 'bandpass', 2000, .16, 950); tone(t + .03, 980 * r, 480, .06, 'triangle', .12); }
    if (o.vamp) { tone(t + .03, 220, 420, .13, 'sine', .13); }
  }

  function hurtSound(t, o, r) {
    const big = o.heavy || o.ecrit ? 1.3 : 1, ar = o.armor || 'cloth';
    if (o.mon === 'slime') {
      slimeHurt(t, r * .95, big > 1, !!o.blocked);
      return;
    }
    if (o.blocked) {
      tone(t, 420 * r, 240, .12, 'triangle', .22); noise(t, .03, 'lowpass', 1500, .28); tone(t, 125, 52, .1, 'sine', .38);
      return;
    }
    if (o.mon === 'skeleton') {
      tone(t, 760 * r, 480, .045, 'triangle', .2); noise(t, .035, 'bandpass', 1500, .24, 650); tone(t + .02, 140 * r, 50, .15, 'sine', .58 * big);
    } else if (o.mon === 'lava') {
      tone(t, 92 * r, 32, .32 * big, 'sine', .82); noise(t, .22, 'lowpass', 320, .55 * big);
    } else {
      tone(t, 145 * r, 46, .18, 'sine', .72 * big); noise(t, .1, 'lowpass', 420, .48 * big);
    }
    if (ar === 'plate') tone(t, 640 * r, 480, .16, 'sine', .09);
    else if (ar === 'leather') noise(t, .06, 'lowpass', 280, .2);
  }

  function killSound(t, o, r) {
    if (o.mon === 'slime') {
      if (!playSample('slime-kill', t, 0.94 + Math.random() * 0.12, 0.74)) slimeFallback(t, r * .85, 0.85);
    } else if (o.mon === 'skeleton') {
      for (let i = 0; i < 5; i++) { tone(t + .03 + i * .045, (760 + Math.random() * 520) * r, 460, .045, 'square', .14 * (1 - i * .12)); noise(t + .03 + i * .045, .02, 'highpass', 2800, .18); }
    } else if (o.mon === 'lava') {
      tone(t, 74, 28, .45, 'sine', .9); noise(t, .35, 'lowpass', 280, .62);
    } else {
      tone(t, 160 * r, 44, .26, 'sine', .75); noise(t, .12, 'lowpass', 480, .48);
    }
    if (o.rare) { tone(t + .05, 84, 26, .55, 'sine', .95); noise(t + .05, .32, 'lowpass', 300, .6); }
  }

  let resuming = false;
  const LOUD = { crit: .72, quake: .72, boss: .75, death: .78, kill: .8, hurt: .78, break: .74, parry: .82, counterslam: .84 };
  function sfx(kind, o) {
    o = o || {};
    if (!ctx || muted) return;
    if (ctx.state !== 'running') {
      if (!resuming) { resuming = true; ctx.resume().then(() => { resuming = false; if (ctx.state === 'running') sfx(kind, o); }).catch(() => { resuming = false; }); }
      return;
    }
    vs = (.93 + Math.random() * .14) * (o.frac != null ? .78 + Math.min(.4, o.frac) : 1) * (LOUD[kind] || 1);
    const t = ctx.currentTime, r = .93 + Math.random() * .14;

    if (kind === 'hit') {
      if (o.mon === 'slime') {
        slimeHit(t, r, !!(o.one || o.smash));
        weaponFlavor(t, o, r);
        return;
      }
      if (o.one) {
        if (o.smash) { tone(t, 180 * r, 40, .26, 'sine', .88); noise(t, .15, 'lowpass', 620, .58, 170); }
        else if (o.w === 'bow') { tone(t + .03, 280 * r, 100, .08, 'triangle', .48); noise(t + .03, .02, 'lowpass', 1800, .3); }
        else { noise(t, .1, 'lowpass', 1500, .48, 360); tone(t + .03, 175 * r, 58, .13, 'sine', .52); }
        weaponFlavor(t, o, r); return;
      }
      if (o.w === 'bow') {
        tone(t + .04, 260 * r, 90, .09, 'triangle', .48); noise(t + .04, .05, 'lowpass', 680, .36);
      } else {
        const q = o.w === 'dagger' ? 1.2 : 1;
        noise(t, .07 / q, 'lowpass', 1350 * q, .34, 340);
        tone(t + .03 / q, 165 * r, 54, .095, 'sine', .46);
      }
      if (o.smash) tone(t + .04, 115 * r, 38, .22, 'sine', .68);
      weaponFlavor(t, o, r);
    } else if (kind === 'crit') {
      if (o.mon === 'slime') {
        slimeHit(t, r * .95, true);
        weaponFlavor(t, o, r); return;
      }
      noise(t + .04, .16, 'lowpass', 520, .55);
      tone(t + .04, 460 * r, 160, .09, 'triangle', .42);
      tone(t + .04, 125 * r, 36, .26, 'sine', .75);
      weaponFlavor(t, o, r);
    } else if (kind === 'pierce') {
      if (o.mon === 'slime') { slimeHit(t, r * 1.02, true); return; }
      noise(t, .05, 'lowpass', 1600, .28, 420); tone(t + .03, 165 * r, 52, .15, 'sine', .68);
      weaponFlavor(t, o, r);
    } else if (kind === 'hurt') hurtSound(t, o, r);
    else if (kind === 'kill') killSound(t, o, r);
    else if (kind === 'boss') {
      tone(t, 60, 52, 1.2, 'sawtooth', .32); tone(t, 94, 28, .6, 'sine', 1.05); noise(t, .4, 'lowpass', 460, .65, 100);
    } else if (kind === 'quake') {
      tone(t, 98, 28, .45, 'sine', 1.1); noise(t, .35, 'lowpass', 540, .72, 100);
    } else if (kind === 'parry') {
      // 딱!/깡! — 날카로운 철제 패링 충돌음 + 단단한 막기 바디
      const tier = o.tier || 1;
      const pitch = tier >= 3 ? 1.15 : tier === 2 ? 1.07 : 1.0;
      noise(t, .018, 'highpass', 3200, .48);
      tone(t, 270 * r, 90, .058, 'triangle', .46);
      tone(t, 1280 * pitch * r, 940 * pitch, .15, 'triangle', .32);
      tone(t + .008, 1960 * pitch * r, 1620 * pitch, .19, 'sine', .2);
    } else if (kind === 'counterslam') {
      // 퍽!! / 쾅!! — 패링 직후 묵직하게 꽂히는 카운터 강타음
      const tier = o.tier || 1, b = tier >= 3 ? 1.2 : tier === 2 ? 1.1 : 1.0;
      tone(t, 168 * r, 34, .28, 'sine', .9 * b);
      noise(t, .16, 'bandpass', 880, .64 * b, 190, 1.1);
      tone(t + .01, 560 * r, 170, .11, 'sawtooth', .22);
      if (o.mon === 'slime') slimeHit(t + .01, r * .92, true);
      if (tier >= 2) tone(t + .03, tier >= 3 ? 1046 : 880, tier >= 3 ? 1318 : 988, .22, 'triangle', .2);
    } else if (kind === 'break') {
      tone(t, 135, 36, .3, 'sine', .88); noise(t, .18, 'bandpass', 1500, .52, 420);
    } else if (kind === 'thorns') {
      tone(t, 1280 * r, 820, .1, 'triangle', .16);
    } else if (kind === 'forge' || kind === 'amp') {
      tone(t, 1320 * r, 1080, .24, 'triangle', .22); tone(t + .03, 1980 * r, 1720, .2, 'sine', .14);
    } else if (kind === 'ticket' || kind === 'dice') {
      tone(t, 680 * r, 460, .055, 'triangle', .16); tone(t + .03, 1040, 880, .06, 'sine', .12);
    } else if (kind === 'steps') {
      for (let i = 0; i < 3; i++) { const ti = t + i * .18; tone(ti, 90 * r, 55, .08, 'sine', .3); noise(ti, .05, 'lowpass', 580, .22, 280); }
    } else if (kind === 'whiff') {
      noise(t, .2, 'bandpass', 2200, .5, 500);
    } else if (kind === 'dodge') {
      noise(t, .15, 'bandpass', 720, .24, 2100);
      if (o.perfect) tone(t + .02, 1560, 1560, .24, 'sine', .14);
    } else if (kind === 'levelup') {
      [523, 659, 784, 1047].forEach((f, i) => tone(t + i * .08, f, f, .3, 'triangle', .16));
    } else if (kind === 'loot') {
      tone(t, 1180 * r, 1560, .08, 'sine', .16); tone(t + .06, 1560, 1980, .1, 'sine', .14);
    } else if (kind === 'ach') {
      [660, 990, 1320].forEach((f, i) => tone(t + i * .1, f, f, .45, 'sine', .15));
    } else if (kind === 'death') {
      tone(t, 105, 30, .75, 'sine', .88); noise(t, .45, 'lowpass', 200, .38, 90);
    } else if (kind === 'flee') {
      for (let i = 0; i < 4; i++) { const ti = t + i * .11; tone(ti, 105, 62, .055, 'sine', .24 - i * .04); }
    } else if (kind === 'rest') {
      tone(t, 196, 176, .65, 'sine', .1);
    } else if (kind === 'move') {
      noise(t, .26, 'bandpass', 520, .2, 1300);
    } else if (kind === 'beat') {
      tone(t, 64, 38, .13, 'sine', .46); tone(t + .16, 56, 36, .11, 'sine', .36);
    } else if (kind === 'wind') {
      tone(t, 62, 145, .45, 'sine', .28); noise(t, .35, 'lowpass', 220, .18, 650);
    } else if (kind === 'sick') {
      tone(t, 120 * r, 72, .18, 'sine', .22);
    } else if (kind === 'appear') {
      if (o.g === 'slime') { if (!playSample('slime-hit-3', t, 0.84 * r, 0.44)) slimeFallback(t, r * .8, .4); }
      else if (o.g === 'skeleton') { for (let i = 0; i < 4; i++) tone(t + i * .06, 860 * r, 580, .03, 'square', .06); }
      else if (o.g === 'lava') { tone(t, 72 * r, 42, .45, 'sine', .22); }
      else { tone(t, 180 * r, 105, .2, 'triangle', .14); }
    } else if (kind === 'emberburst') {
      tone(t, 138 * r, 34, .36, 'sine', .78);
      noise(t, .28, 'lowpass', 980, .5, 220, 1.2);
      tone(t + .03, 520 * r, 210, .18, 'triangle', .22);
    } else if (kind === 'shield') {
      tone(t, 520 * r, 780, .14, 'triangle', .2);
      tone(t + .03, 780 * r, 1040, .22, 'sine', .14);
    } else if (kind === 'stance') {
      tone(t, 420 * r, 560, .065, 'triangle', .15);
    }
  }

  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, boot, { once: false, passive: true });
  return { sfx, syncMute, mood: play, setBgmVol, getBgmVol: () => bgmVol, setSfxVol, getSfxVol: () => sfxVol, setVol: v => { setBgmVol(v); setSfxVol(v); }, getVol: () => sfxVol, toggle: () => { setMuted(!muted); return muted; }, isMuted: () => muted };
})();
