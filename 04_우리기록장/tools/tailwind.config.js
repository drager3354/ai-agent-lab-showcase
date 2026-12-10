/**
 * 디자인 토큰(색·글자 크기·그림자) — 시안 5 "Cotton Blush White" (2026-12-02 사용자 채택).
 * 여기 값을 바꾸면 화면 전체가 같이 바뀜. 바꾼 뒤에는 node tools/build-css.js(ship이 자동 실행)로 Styles.html을 다시 만들어야 반영됨.
 * (이 파일은 .claspignore로 Apps Script에는 안 올라감 — 내 컴퓨터에서 CSS 만들 때만 씀)
 */
module.exports = {
  content: ['../src/Index.html', '../closet/closet.js', '../web/party/party.js'],   // closet.js·party.js 클래스도 누락 없이 포함
  theme: {
    extend: {
      colors: {
        primary: '#E35D85',           // 뽀짝한 소프트 로즈-베리 포인트
        'primary-strong': '#C9466E',  // 진한 강조(큰 버튼·눌렀을 때, 흰 글씨 대비 4.8:1)
        'primary-soft': '#FFF0F5',    // 연한 벚꽃 블러쉬(선택 칩·보조 버튼)
        soft: '#FAF3F7',              // 뽀얀 코튼 핑크 바탕(입력칸·보조 카드)
        'soft-2': '#F2E4EC',          // 세그먼트 트랙·약한 구분 바탕
        mint: '#FFDCE8',              // 소프트 블러쉬 포인트(가까운 기념일 등)
        'mint-ink': '#FFF7FA',        // 진한 포인트 위 맑은 글자
        tint: '#FFF2F7',              // 은은한 핑크 안내 상자
        secondary: '#6A40B5', 'secondary-soft': '#F3ECFF',
        surface: '#FFFBFD',           // 순백에 가까운 뽀얀 블러쉬 화이트 바탕
        ink: '#261E24',               // 부드러운 플럼-차콜 본문 글자
        muted: '#7C6774',             // 보조 글자 (흰 바탕 대비 5.4:1)
        faint: '#B29CA9',             // 아이콘·약한 보조 글자
        line: '#F4E4EC',              // 얇은 블러쉬 테두리·구분선
        danger: '#D9435F', 'danger-soft': '#FDECEF',
        sun: '#E35D85', sat: '#4C87E3',
        'warn-bg': '#FFF4E5', 'warn-ink': '#7A5218'
      },
      fontFamily: { sans: ['"Pretendard Variable"', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'] },
      fontSize: {
        title: ['21px', { lineHeight: '28px', fontWeight: '800', letterSpacing: '-0.025em' }],
        h2: ['18px', { lineHeight: '25px', fontWeight: '800', letterSpacing: '-0.02em' }],
        head: ['16px', { lineHeight: '22px', fontWeight: '700', letterSpacing: '-0.015em' }],
        body: ['14.5px', { lineHeight: '21px' }],
        small: ['12.5px', { lineHeight: '18px' }],
        tiny: ['11px', { lineHeight: '14px', fontWeight: '600' }]
      },
      boxShadow: {
        card: '0 8px 24px -12px rgba(227,93,133,0.16), 0 1px 3px 0 rgba(38,30,36,0.03)',
        float: '0 12px 28px -8px rgba(227,93,133,0.28), 0 2px 6px -1px rgba(38,30,36,0.06)'
      }
    }
  }
};
