// 효과음·결과곡 모음(외부 음원 없이 100% Web Audio API로 직접 합성). 브라우저는 클릭·키 입력 전엔 소리를 막으니 첫 입력 뒤부터 들림.
window.SFX=(()=>{
  let vol=+(localStorage.getItem('sfxVol2')??.4),ac,out,mute=/[?&]mute\b/.test(location.search);
  let engG,engO1,engO2,engMF,engNF,engL,engOn=false,engS=-1;   // engS = 마지막으로 반영한 속도(바뀐 게 적으면 건너뜀)
  let songTimer=null,songBus=null,songId=0;
  const m2f=m=>440*2**((m-69)/12);
  const stop=()=>{
    songId++;
    if(songTimer){clearInterval(songTimer);songTimer=null;}
    if(songBus&&ac){
      const b=songBus;songBus=null;
      try{const t=ac.currentTime;b.gain.cancelScheduledValues(t);b.gain.setTargetAtTime(0,t,.015);setTimeout(()=>{try{b.disconnect();}catch{}},80);}catch{}
    }
  };
  const on=()=>{
    if(ac||mute)return ac;
    try{
      ac=new (window.AudioContext||window.webkitAudioContext)();
      const g=ac.createGain(),c=ac.createDynamicsCompressor();
      g.gain.value=vol*3;g.connect(c).connect(ac.destination);out=g;
    }catch{mute=true;}
    return ac;
  };
  for(const e of['pointerdown','keydown','touchend','click'])addEventListener(e,()=>{on();ac?.state==='suspended'&&ac.resume();},{passive:true});

  const tone=(f,d,type='sine',v=.12,f2,dest)=>{
    if(!on())return;
    const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);
    if(f2)o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);
    g.gain.setValueAtTime(Math.max(.001,v),t);g.gain.exponentialRampToValueAtTime(.001,t+d);
    o.connect(g).connect(dest||out);o.start(t);o.stop(t+d+.01);
  };
  const noise=(d,f0,f1,v=.3,q=1,dest)=>{
    if(!on())return;
    const t=ac.currentTime,b=ac.createBuffer(1,Math.max(1,Math.floor(ac.sampleRate*d)),ac.sampleRate),a=b.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();
    s.buffer=b;fl.type='bandpass';fl.Q.value=q;fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+d);
    g.gain.setValueAtTime(Math.max(.001,v),t);g.gain.exponentialRampToValueAtTime(.001,t+d);
    s.connect(fl).connect(g).connect(dest||out);s.start(t);
  };

  // 결과 곡 반복 연주기(승리·패배): stopSong() 호출 시 즉시 멈춤
  const WIN_SONG={
    bpm:144,vol:.85,cut:2200,hat:.018,
    lead:[72,76,79,84,0,79,84,0, 81,0,79,76,79,0,74,0, 76,79,81,84,0,83,81,79, 79,83,86,0,84,0,0,0],
    bass:[48,0,55,0,48,0,55,0, 53,0,60,0,55,0,62,0, 57,0,64,0,53,0,60,0, 55,0,59,0,48,0,55,0]
  };
  const LOSE_SONG={
    bpm:92,vol:.62,cut:1400,hat:0,
    lead:[76,0,72,0,71,69,0,0, 74,0,72,0,69,0,0,0, 72,0,71,69,68,0,71,0, 69,0,0,64,69,0,0,0],
    bass:[45,0,0,0,52,0,0,0, 50,0,0,0,57,0,0,0, 53,0,0,0,52,0,0,0, 45,0,0,0,45,0,0,0]
  };
  const playBgm=cfg=>{
    stop();
    if(!on())return;
    const id=songId,stepSec=60/cfg.bpm/2;
    const bus=ac.createGain(),lp=ac.createBiquadFilter();
    lp.type='lowpass';lp.frequency.value=cfg.cut;lp.Q.value=.7;
    bus.gain.value=cfg.vol;bus.connect(lp).connect(out);songBus=bus;
    let step=0;
    const tick=()=>{
      if(id!==songId||!ac||ac.state!=='running')return;
      const i=step%cfg.lead.length;step++;
      const ln=cfg.lead[i],bn=cfg.bass[i],t=ac.currentTime+.01;
      if(ln){
        const o=ac.createOscillator(),g=ac.createGain();
        o.type='triangle';o.frequency.setValueAtTime(m2f(ln),t);
        g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.085,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+stepSec*1.45);
        o.connect(g).connect(bus);o.start(t);o.stop(t+stepSec*1.5);
        if(cfg.hat){   // 승리 곡은 밝은 배음 층을 얇게 얹음
          const o2=ac.createOscillator(),g2=ac.createGain();
          o2.type='square';o2.frequency.setValueAtTime(m2f(ln),t);
          g2.gain.setValueAtTime(.001,t);g2.gain.linearRampToValueAtTime(.022,t+.01);g2.gain.exponentialRampToValueAtTime(.001,t+stepSec*.9);
          o2.connect(g2).connect(bus);o2.start(t);o2.stop(t+stepSec*.95);
        }
      }
      if(bn){
        const o=ac.createOscillator(),g=ac.createGain();
        o.type=cfg.hat?'triangle':'sine';o.frequency.setValueAtTime(m2f(bn),t);
        const dur=cfg.hat?stepSec*1.3:stepSec*3.4;
        g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.075,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+dur);
        o.connect(g).connect(bus);o.start(t);o.stop(t+dur+.02);
      }
      if(cfg.hat&&i%4===2)noise(.035,5500,3200,cfg.hat,1.5,bus);
    };
    tick();
    songTimer=setInterval(tick,Math.round(stepSec*1000));
  };

  const api={
    getVol(){return vol;},
    setVol(v){vol=Math.max(0,Math.min(1,+v||0));localStorage.setItem('sfxVol2',vol);if(out)out.gain.value=vol*3;},
    click(){tone(540,.045,'triangle',.06,640);},
    equip(){tone(420,.05,'triangle',.08,760);setTimeout(()=>tone(760,.07,'sine',.07,980),45);},
    count(n){tone(n<=1?740:580,.13,'triangle',.09);},
    go(){tone(1046,.38,'triangle',.12,1174);tone(523,.32,'sine',.07);},
    stopSong:stop,
    timeup(){tone(880,.15,'sine',.08);setTimeout(()=>tone(880,.5,'sine',.08),220);},
    win(){api.stopEngine();playBgm(WIN_SONG);},
    lose(){api.stopEngine();playBgm(LOSE_SONG);},
    flip(){[0,.13,.26,.38].forEach((d,i)=>setTimeout(()=>{noise(.14,350,120,.22-i*.04);tone(95-i*10,.16,'sine',.2-i*.04,45);},d*1000));},   // 데굴데굴 부딪히는 쿵쿵 소리
    boost(){   // 직선 가속 부스트: 저음 타격 + 터보 모터 상승음 + 바람 가르는 촤악
      if(!on())return;
      const t=ac.currentTime;
      tone(155,.16,'sine',.17,58);   // 점화 타격감
      // 터보 모터 상승(삼각파+톱니파를 저역 통과 필터로 부드럽게)
      const lp=ac.createBiquadFilter(),tg=ac.createGain(),o1=ac.createOscillator(),o2=ac.createOscillator();
      lp.type='lowpass';lp.Q.value=2.2;lp.frequency.setValueAtTime(850,t);lp.frequency.exponentialRampToValueAtTime(3200,t+.38);lp.frequency.exponentialRampToValueAtTime(1200,t+.62);
      o1.type='sawtooth';o1.frequency.setValueAtTime(250,t);o1.frequency.exponentialRampToValueAtTime(640,t+.45);
      o2.type='triangle';o2.frequency.setValueAtTime(500,t);o2.frequency.exponentialRampToValueAtTime(1280,t+.45);
      tg.gain.setValueAtTime(.001,t);tg.gain.linearRampToValueAtTime(.085,t+.035);tg.gain.exponentialRampToValueAtTime(.001,t+.62);
      o1.connect(lp);o2.connect(lp);lp.connect(tg).connect(out);o1.start(t);o2.start(t);o1.stop(t+.64);o2.stop(t+.64);
      // 바람 가르는 촤악 소음(대역 필터가 420→2800→1100Hz로 훑고 내려옴)
      const dur=.78,b=ac.createBuffer(1,Math.floor(ac.sampleRate*dur),ac.sampleRate),a=b.getChannelData(0);
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      const ns=ac.createBufferSource(),bp=ac.createBiquadFilter(),ng=ac.createGain();
      ns.buffer=b;bp.type='bandpass';bp.Q.value=1.7;
      bp.frequency.setValueAtTime(420,t);bp.frequency.exponentialRampToValueAtTime(2800,t+.24);bp.frequency.exponentialRampToValueAtTime(1100,t+dur);
      ng.gain.setValueAtTime(.001,t);ng.gain.linearRampToValueAtTime(.16,t+.04);ng.gain.exponentialRampToValueAtTime(.001,t+dur);
      ns.connect(bp).connect(ng).connect(out);ns.start(t);
    },
    pass(){noise(.45,400,3000,.1);},
    engine(v){   // 미니카 주행 엔진음: 속도에 따라 오르는 전기 모터 2중 화음 + 레일 구름 떨림
      if(!on())return;
      const s=Math.max(0,Math.min(1,+v||0)),t=ac.currentTime;
      if(!engOn){
        engOn=true;
        engG=ac.createGain();engG.gain.value=0;engG.connect(out);
        // 1층: 전기 모터 본체(기본음 삼각파 + 2배음 톱니파 → 따뜻한 저역 통과 필터)
        engMF=ac.createBiquadFilter();engMF.type='lowpass';engMF.frequency.value=700;engMF.Q.value=1.5;
        const mg=ac.createGain();mg.gain.value=.048;
        engO1=ac.createOscillator();engO1.type='triangle';engO1.frequency.value=165;
        engO2=ac.createOscillator();engO2.type='sawtooth';engO2.frequency.value=329;
        const o2g=ac.createGain();o2g.gain.value=.3;
        engO1.connect(engMF);engO2.connect(o2g).connect(engMF);engMF.connect(mg).connect(engG);
        engO1.start(t);engO2.start(t);
        // 2층: 트랙 위 기어·바퀴 구름 떨림(대역 통과 소음 + 빠른 떨림 LFO)
        const n=ac.sampleRate,bf=ac.createBuffer(1,n,ac.sampleRate),d=bf.getChannelData(0);
        for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
        const ns=ac.createBufferSource();ns.buffer=bf;ns.loop=true;
        engNF=ac.createBiquadFilter();engNF.type='bandpass';engNF.frequency.value=650;engNF.Q.value=1.3;
        const ng=ac.createGain();ng.gain.value=.065;
        engL=ac.createOscillator();const lg=ac.createGain();lg.gain.value=.028;
        engL.connect(lg).connect(ng.gain);
        ns.connect(engNF).connect(ng).connect(engG);ns.start(t);engL.start(t);
      }
      if(Math.abs(s-engS)<.02)return;engS=s;   // 매 프레임 6개 값을 새로 예약하지 않게(느린 폰 대비)
      const f0=155+s*215;
      engO1.frequency.setTargetAtTime(f0,t,.1);
      engO2.frequency.setTargetAtTime(f0*1.995,t,.1);
      engMF.frequency.setTargetAtTime(520+s*880,t,.12);
      engNF.frequency.setTargetAtTime(580+s*520,t,.12);
      engL.frequency.setTargetAtTime(18+s*22,t,.12);
      engG.gain.setTargetAtTime(.32+s*.68,t,.1);
    },
    stopEngine(){engS=-1;if(engG&&ac)engG.gain.setTargetAtTime(0,ac.currentTime,.08);},
  };
  // 경기 화면에서 매 프레임 부름: 카운트·출발·전복·추월·엔진을 상태 변화로 알아챔
  let lc=0,lg=0,lf=[],ll=null,lb=0;
  api.resetRace=()=>{lc=0;lg=0;lf=[];ll=null;lb=0;api.stopEngine();api.stopSong();};
  api.race=(cars,wait,go,racing)=>{
    const c=wait>0?Math.ceil(wait):0;if(c&&c!==lc&&c<=5)api.count(c);lc=c;
    if(go>0&&!lg)api.go();lg=go>0?1:0;
    cars.forEach((x,i)=>{const f=x.flip>0?1:0;if(f&&!lf[i])api.flip();lf[i]=f;});
    const b=cars[0].boost?1:0;if(b&&!lb)api.boost();lb=b;   // 내 차 부스트가 켜지는 순간
    if(!racing)ll=null;else{const gap=(window.SIM?SIM.progress(cars[0])-SIM.progress(cars[1]):cars[0].pos-cars[1].pos);if(Math.abs(gap)>.02){const lead=gap>0?0:1;if(ll!==null&&ll!==lead)api.pass();ll=lead;}}
    racing?api.engine(Math.min(1,cars[0].speed/10)):api.stopEngine();
  };
  return api;
})();
