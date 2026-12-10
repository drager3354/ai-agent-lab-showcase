import re,html,sys
# usage: overlay.py layers.html out.html id1,id2,...
src,out,ids=sys.argv[1],sys.argv[2],sys.argv[3].split(',')
def svg_of(s,i):
    for m in re.finditer(r'<svg[^>]*>.*?</svg>',s,re.S):
        if re.search(r'id="'+re.escape(i)+'"',m.group(0)): return m.group(0)
    return None
def inner(svg): return re.match(r'<svg[^>]*>(.*)</svg>',svg,re.S).group(1)
def sty(svg): return ''.join(re.findall(r'<style>.*?</style>',svg,re.S))
body=svg_of(open('S1_fox_body.html',encoding='utf-8').read(),'fox-body')
page=open(src,encoding='utf-8').read()
pagecss=''.join(re.findall(r'<style[^>]*>.*?</style>',page,re.S))
cells=['<body style="margin:0;background:#eee;display:flex;gap:8px;padding:6px;font:16px sans-serif">']
for i in ['(body only)']+ids:
    g=None if i.startswith('(') else svg_of(page,i)
    if i[0]!='(' and g is None: print('missing',i); continue
    doc=sty(body)+pagecss+'<body style="margin:0;background:#fff"><svg viewBox="0 0 240 420" width="400" height="700" xmlns="http://www.w3.org/2000/svg">'+inner(body)+(inner(g) if g else '')+'</svg>'
    cells.append('<div><b>'+i+'</b><br><iframe style="border:0" width="410" height="710" srcdoc="'+html.escape(doc,quote=True)+'"></iframe></div>')
open(out,'w',encoding='utf-8').write(''.join(cells))
