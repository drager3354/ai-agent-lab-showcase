// 텍스트RPG 규칙 초안 시뮬레이션: 1틱=1초
const G={hpM:1,atkM:1,expM:1,defM:1};
function run(m){
  let L=1,exp=0,stage=1,kills=0,t=0;
  const hp=()=>(50+12*L)*m.hpM, atk=()=>(5+2.2*L)*m.atkM, def=()=>(1+0.4*L)*m.defM;
  let h=hp(), mh=15*Math.pow(1.14,stage-1);
  const mAtk=()=>4*Math.pow(1.10,stage-1);
  const need=()=>10*Math.pow(1.22,L-1);
  while(t<20000){
    t++;
    mh-=atk();
    if(mh<=0){
      kills++; exp+=6*Math.pow(1.13,stage-1)*m.expM;
      while(exp>=need()){exp-=need();L++;}
      if(kills%10==0)stage++;
      mh=15*Math.pow(1.14,stage-1);
    } else { h-=Math.max(1,mAtk()-def()); if(h<=0)break; }
    if(t%20==0) h=Math.min(hp(),h+hp()*0.05); // 자연 회복
  }
  return {t,L,stage};
}
let m={hpM:1,atkM:1,expM:1,defM:1}, pts=0, total=0;
for(let r=1;r<=15;r++){
  const o=run(m); const gain=Math.floor(o.stage/2)+Math.floor(o.L/5); pts+=gain; total+=o.t;
  console.log(`환생${r-1}회차: ${o.t}초(${(o.t/60).toFixed(1)}분) 레벨${o.L} 도달층${o.stage} 포인트+${gain}`);
  // 포인트 있는 대로 가장 싼 +5% 구매(가격은 누적 구매 수에 따라 증가)
  let buys=m.n||0; while(pts>=Math.ceil(3*Math.pow(1.12,buys))){pts-=Math.ceil(3*Math.pow(1.12,buys));buys++;const k=['hpM','atkM','expM','defM'][buys%4];m[k]*=1.15;}
  m.n=buys;
}
console.log('총 시간(분)',(total/60).toFixed(0));
