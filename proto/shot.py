import sys
from playwright.sync_api import sync_playwright
O='/home/claude/work/tmp/wrap-'
with sync_playwright() as p:
  for name in ['chromium','firefox','webkit']:
    b=getattr(p,name).launch()
    for w in (1280,390):
        g=b.new_page(viewport={'width':w,'height':900}); errs=[]
        g.on('console',lambda m:errs.append(m.text) if m.type=='error' else 0); g.on('pageerror',lambda e:errs.append(str(e)))
        g.goto('http://127.0.0.1:8765/'); g.wait_for_timeout(700)
        print(name,w,errs,g.evaluate('document.documentElement.scrollWidth-innerWidth'))
        if name=='chromium':
            g.screenshot(path=f'{O}{w}.png',full_page=False)
            for i,(v) in enumerate([(30,20,10,62,40,1),(25,18,3,30,48,1),(40,12,12,50,70,2),(5,5,20,40,16,0),(30,20,10,45,62,-1),(10,10,10,28,29,0),(10,10,10,20,20,1)]):
                for n,x in zip('lwhWHt',v): g.fill(f'input[name={n}]',str(x))
                g.wait_for_timeout(400); print(v,g.inner_text('#verdict'))
                if w==1280:
                    if i in(1,2,5): g.evaluate("()=>{const r=document.querySelector('#tool input[type=range]');r.value=500;r.dispatchEvent(new Event('input'))}")
                g.locator('.widget').first.screenshot(path=f'{O}w{w}-{i}.png')
            g.reload(); g.wait_for_timeout(500)
            if w==1280:
                g.screenshot(path=O+'full.png',full_page=True)
                html=''
                for i,f in enumerate((0,200,450,520,620,1000)):
                    g.evaluate("f=>{const r=document.querySelector('#example input[type=range]');r.value=f;r.dispatchEvent(new Event('input'))}",f)
                    html+='<svg viewBox="0 0 640 380" width=630 style="background:#fff">'+g.evaluate("document.querySelector('#example svg').innerHTML")+'</svg>'
                q=b.new_page(viewport={'width':1300,'height':1160}); q.set_content(html); q.screenshot(path=O+'frames.png')
                q.goto('http://127.0.0.1:8765/template.svg'); q.screenshot(path=O+'tpl.png')
    b.close()
