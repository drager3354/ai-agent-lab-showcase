import re, html, sys
src, out, ids = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
vb = sys.argv[4] if len(sys.argv) > 4 else '60 340 120 80'


def svg_of(s, i):
    for m in re.finditer(r'<svg[^>]*>.*?</svg>', s, re.S):
        if re.search(r'id="' + re.escape(i) + '"', m.group(0)):
            return m.group(0)


def inner(svg):
    return re.match(r'<svg[^>]*>(.*)</svg>', svg, re.S).group(1)


def sty(svg):
    return ''.join(re.findall(r'<style>.*?</style>', svg, re.S))


body = svg_of(open('S1_fox_body.html', encoding='utf-8').read(), 'fox-body')
page = open(src, encoding='utf-8').read()
pagecss = ''.join(re.findall(r'<style[^>]*>.*?</style>', page, re.S))
cells = ['<body style="margin:0;background:#eee;display:flex;gap:8px;padding:6px;font:16px sans-serif">']
for i in ['(body)'] + ids:
    g = None if i.startswith('(') else svg_of(page, i)
    doc = (sty(body) + pagecss + '<body style="margin:0;background:#fff"><svg viewBox="' + vb +
           '" style="width:420px;height:280px" width="420" height="280" xmlns="http://www.w3.org/2000/svg">' +
           inner(body) + (inner(g) if g else '') + '</svg>')
    cells.append('<div><b>' + i + '</b><br><iframe style="border:0" width="430" height="290" srcdoc="' +
                 html.escape(doc, quote=True) + '"></iframe></div>')
open(out, 'w', encoding='utf-8').write(''.join(cells))
