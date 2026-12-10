// 우리 기록장(04) 기념일 당일 축하 팝업 + 폭죽 — 앱(src/Index.html)의 showCelebration()이 그날에만 불러옴
// 왜 따로: 구글 화면 크기 한계(약 16만 자)에 걸려서, 1년에 몇 번 쓰는 코드를 Firebase 파일로 뺌 (2026-10-24)
// 앱의 전역 함수(esc·ymd·LS·$·icon·openDay)와 값(S·BTN_PRIMARY)을 그대로 씀. 고치면 firebase deploy 후 앱의 party.js?v= 숫자를 올릴 것
function withJosa(w) { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 === 0 ? '예요' : '이에요'); }
/** 당일 앱을 열면 하루 한 번(이 기기 기준) 폭죽 + 축하 팝업. 배너를 누르면 다시 볼 수 있음 */
window.partyShow = function (e, force) {
  const key = 'celebrated_' + e.date + '_' + e.name;
  if (!force && LS.get(key)) return;
  LS.set(key, 1);
  const p = ymd(e.date), box = document.createElement('div');
  box.id = 'celebrate';
  box.className = 'fixed inset-0 z-[60] bg-black/40 flex items-center justify-center px-6';
  box.innerHTML = `<div class="pop-in w-full max-w-[320px] bg-white rounded-[24px] px-6 pt-6 pb-4 text-center shadow-xl">
    <span class="block mx-auto w-[120px] h-[80px] mb-3"><i class="cpair gu-pair"></i></span>
    <h2 class="text-title text-ink break-keep">${esc(e.name)} 축하해요!</h2>
    <p class="text-body text-muted mt-2 break-keep">오늘은 ${p.m}월 ${p.d}일,<br>${esc(withJosa(e.name))}</p>
    <button onclick="closeCelebration()" class="${BTN_PRIMARY} mt-6">고마워</button>
    <button onclick="closeCelebration(); openDay(S.today)" class="mt-1 h-11 px-3 text-small text-muted inline-flex items-center gap-1">사진 남기러 가기${icon('arrow_forward', 'text-[16px]')}</button></div>`;
  document.body.appendChild(box);
  fireConfetti();
};
function closeCelebration() {
  const b = $('celebrate'); if (b) b.remove();
  clearInterval(S.confettiTimer); if (window.confetti) window.confetti.reset();   // 폭죽은 팝업을 닫을 때까지 계속
}
/** 폭죽: canvas-confetti(작은 라이브러리)를 그날만 불러옴 — 평소 화면 크기에 영향 없음 */
function fireConfetti() {
  const go = () => {
    const opt = { spread: 70, startVelocity: 42, ticks: 260, zIndex: 70, colors: ['#2f6f73', '#7cc3ea', '#b79be6', '#f08db0', '#f3cf63'] };
    const burst = () => {
      if (!$('celebrate')) return clearInterval(S.confettiTimer);
      window.confetti(Object.assign({ particleCount: 70, origin: { x: 0.5, y: 0.3 } }, opt));
      setTimeout(() => window.confetti(Object.assign({ particleCount: 40, angle: 60, origin: { x: 0, y: 0.65 } }, opt)), 250);
      setTimeout(() => window.confetti(Object.assign({ particleCount: 40, angle: 120, origin: { x: 1, y: 0.65 } }, opt)), 400);
    };
    burst(); clearInterval(S.confettiTimer); S.confettiTimer = setInterval(burst, 2200);   // 빵! 하고 2.2초마다 다시, "고마워" 누를 때까지
  };
  if (window.confetti) return go();
  const s = document.createElement('script');
  s.src = 'https:\/\/cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js';
  s.onload = go;   // 못 불러와도 팝업은 그대로 보임
  document.head.appendChild(s);
}
