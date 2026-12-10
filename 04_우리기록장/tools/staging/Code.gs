/**
 * 04 점검용 작은 프로젝트 — 로그인 없이 AI가 "구글 서버가 가공한 화면 코드"의 문법을 직접 검사하려고 만듦(2026-10-22).
 * 04 본체는 구글 계정으로 본인 확인을 해서 AI가 못 열기 때문에, 같은 Index.html/Styles.html을 여기에 올려 같은 가공 결과를 본다.
 * ⚠ 일기·사진·시트는 전혀 안 읽는다(시트·드라이브 권한 없음). 화면 코드(공개돼도 되는 것)만 다룬다.
 * Index.html·Styles.html은 tools/served-check.js 가 src/에서 복사해 올린다(git 제외).
 */
function include_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function doGet(e) {
  var t = HtmlService.createTemplateFromFile('Index');
  t.bootJson = 'null';
  var served = t.evaluate().getContent();
  var nl = String.fromCharCode(10);
  var report = [];
  served.replace(/<script(?![^>]*application.json)[^>]*>([^]*?)<[/]script>/g, function (m, code) {
    try { new Function(code); report.push('OK  (' + code.length + '자)'); }
    catch (err) { report.push('문법 오류: ' + err.message); }
    return m;
  });
  var maxLine = 0;
  served.split(nl).forEach(function (l) { if (l.length > maxLine) maxLine = l.length; });
  return ContentService.createTextOutput('스크립트 ' + report.length + '개 검사' + nl + report.join(nl) + nl +
    '서버가 보낸 화면 ' + served.length + '자, 가장 긴 줄 ' + maxLine + '자');
}
