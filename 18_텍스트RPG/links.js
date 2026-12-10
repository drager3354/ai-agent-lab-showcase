// 상태값(s.xxx)이 어디서 바뀌고 어디서 읽히는지 표로 — `node links.js` (옛 grep 여러 번을 한 번에). 인자로 이름을 주면 그 줄들을 보여 준다: node links.js gold
const fs = require('fs');
const files = { 'game.js': fs.readFileSync(__dirname + '/web/game.js', 'utf8'), 'index.html': fs.readFileSync(__dirname + '/web/index.html', 'utf8') };
const want = process.argv[2];
const stat = {};
for (const [f, src] of Object.entries(files)) src.split('\n').forEach((line, i) => {
  for (const m of line.matchAll(/\bs\.(\w+)(\s*(?:[-+*/]?=(?!=)|\+\+|--))?/g)) {
    const k = m[1], w = !!m[2] || /(?:\+\+|--)s\.\w+/.test(line.slice(m.index - 2, m.index + 2));
    const o = stat[k] = stat[k] || { w: 0, r: 0, files: new Set(), lines: [] };
    w ? o.w++ : o.r++; o.files.add(f); if (k === want) o.lines.push(f + ':' + (i + 1) + (w ? ' [쓰기] ' : ' [읽기] ') + line.trim().slice(0, 110));
  }
});
if (want) { console.log((stat[want] || { lines: ['없음'] }).lines.join('\n')); process.exit(); }
const rows = Object.entries(stat).sort((a, b) => b[1].w - a[1].w).slice(0, 40);
console.log('이름 · 쓰기 · 읽기 · 파일'); rows.forEach(([k, o]) => console.log(k.padEnd(12), String(o.w).padStart(3), String(o.r).padStart(4), [...o.files].join('+')));
