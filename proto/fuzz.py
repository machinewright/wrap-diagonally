# Random use of the built page (proto/preview.mjs), checked against a sampled fold. Usage: fuzz.py page.html|url [seeds] [browser]
import sys, random, math, re
from playwright.sync_api import sync_playwright
u=sys.argv[1]; u=u if '://' in u else 'file://'+u; n=int(sys.argv[2]); br=sys.argv[3] if len(sys.argv)>3 else 'chromium'
def share(p,q,h,W,H,deg,N=50,slack=0):
    c,k=math.cos(math.radians(deg)),math.sin(math.radians(deg)); on=lambda x,y:abs(x*c+y*k)<=W/2+slack and abs(-x*k+y*c)<=H/2+slack
    m=0
    for a in range(N):
        for b in range(N):
            U,V,w=(a+.5)/N-.5,(b+.5)/N-.5,1/N/N; x,y,d=U*p,V*q,(a+.5)/N*h
            m+=p*q*w*(not on(x,y))+p*q*w*(not(on(p+h-x,y) or on(-p-h-x,y) or on(x,q+h-y) or on(x,-q-h-y)))
            m+=h*q*w*sum(not on(z,y) for z in(p/2+d,-p/2-d))+h*p*w*sum(not on(V*p,z) for z in(q/2+d,-q/2-d))
    return m/(2*p*q+2*h*(p+q))
bad=0;checks=0;kinds={}
with sync_playwright() as P:
    b=getattr(P,br).launch()
    for seed in range(n):
        R=random.Random(seed); g=b.new_page(viewport=dict(width=R.choice([320,390,900,1280]),height=900)); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.goto(u); g.wait_for_timeout(300); log=[]
        def fail(x):
            global bad; bad+=1; print('FAIL',seed,x,log[-4:])
        for step in range(14):
            a=R.choice(['size','drag','key','face','best','drag','fold'])
            if a=='size':
                k=R.choice('l w h W H t'.split()); v=R.choice({'t':['0','2','5']}.get(k,['10','20','30','45','60','80','12,5','1','']) ); g.fill(f'#checker [name={k}]',v); g.wait_for_timeout(260)
            elif not g.is_visible('#tool'): a='-'; [g.fill(f'#checker [name={k}]',v) for k,v in dict(l='30',w='20',h='10',W='60',H='50',t='2').items()]; g.wait_for_timeout(260)
            elif a=='drag':
                el=g.locator('#knob .dot'); el.scroll_into_view_if_needed(); bb=el.bounding_box(); sv=g.locator('#plan').bounding_box(); cx,cy=sv['x']+sv['width']/2,sv['y']+sv['height']/2; r=80; th=R.uniform(0,2*math.pi)
                g.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']/2); g.mouse.down(); g.mouse.move(cx+r*math.cos(th+.4),cy-r*math.sin(th+.4)); g.mouse.move(cx+r*math.cos(th),cy-r*math.sin(th)); g.mouse.up()
                bb=el.bounding_box(); got=math.atan2(-(bb['y']+bb['height']/2-cy),bb['x']+bb['width']/2-cx); d=abs((math.degrees(got-th)+90)%180-90)
                if d>2.5: fail(('knob not under the pointer',d))
            elif a=='key': g.focus('#knob'); g.keyboard.press(R.choice(['ArrowRight','ArrowLeft','PageUp','Home','End']))
            elif a=='face' and g.is_visible('#face'): g.click('#face')
            elif a=='best' and g.is_enabled('#best'): g.click('#best'); g.wait_for_timeout(1000)
            elif a=='fold': g.click('#present .play'); g.wait_for_timeout(120)
            log.append(a); checks+=1
            if errs: fail(errs[:2]); errs.clear()
            if g.evaluate('document.documentElement.scrollWidth>innerWidth'): fail('overflow')
            if not g.is_visible('#tool'): continue
            S=g.evaluate("""()=>{const M=e=>e.getScreenCTM(),T=(m,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(m);return[p.x,p.y]};const pl=document.querySelector('#plan'),paper=pl.querySelectorAll('rect')[1],m=M(paper),x=+paper.getAttribute('x'),y=+paper.getAttribute('y');
              const flat=[...pl.querySelectorAll('.bare:not(.lid)')].map(e=>e.getAttribute('points').split(' ').map(s=>T(M(e),...s.split(',').map(Number))));
              const bx=pl.querySelector('.box');return{now:document.querySelector('#now').textContent,deg:+pl.querySelector('#knob').getAttribute('aria-valuenow'),paper:[T(m,x,y),T(m,-x,-y)],flat,lid:pl.querySelectorAll('.lid').length,p:+bx.getAttribute('width'),q:+bx.getAttribute('height'),
              v:[...document.querySelectorAll('#checker input')].map(e=>+e.value.replace(',','.')),tag:document.querySelector('#verdict').textContent,rib:document.querySelectorAll('#present svg circle').length,f:+document.querySelector('#present input').value,dims:[...pl.querySelectorAll('.dim')].map(e=>+e.textContent)}}""")
            l,w,h,W,H,t=S['v']; rest=[l,w,h]
            for z in(S['p'],S['q']): rest.remove(min(rest,key=lambda r:abs(r-z)))
            hh=rest[0]; e=share(S['p'],S['q'],hh,W,H,S['deg'])
            q=re.search(r'(\d+|under 1)% of the box stays bare',S['now']); kinds['bare' if q else 'ok']=kinds.get('bare' if q else 'ok',0)+1
            if q and q[1]!='under 1' and abs(int(q[1])/100-e)>.02: fail(('share',S['now'],e))
            if q and q[1]=='under 1' and e>.025: fail(('share',S['now'],e))
            if not q and share(S['p'],S['q'],hh,W,H,S['deg'],slack=1e-3*(W+H))>0: fail(('not covered',S['now'],e))
            q2=re.search(r'with (only )?([\d.]+) to overlap',S['now'])
            if q2:
                o=float(q2[2])-.11
                if o>0 and share(S['p'],S['q'],hh,W-o,H-o,S['deg'])>0: fail(('overlap too big',S['now']))
                o=float(q2[2])+.11
                if share(S['p'],S['q'],hh,W-o-.02*W,H-o-.02*H,S['deg'])==0: fail(('overlap too small',S['now']))
                if bool(q2[1])!=(float(q2[2])<t): fail(('enough',S['now'],t))
            if log[-1]=='best' and ('Turned: yes' in S['tag'])!=('only' not in S['now'] and not q): fail(('tag and floor',S['tag'],S['now']))
            if bool(q)!=bool(S['flat'] or S['lid']): fail('red and words')
            if (S['rib']>0)!=((not q) and S['f']==1000): fail(('ribbon',S['rib'],S['f'],S['now']))
            (x0,y0),(x1,y1)=S['paper']
            for poly in S['flat']:
                if any(x0+1.2<x<x1-1.2 and y0+1.2<y<y1-1.2 for x,y in poly): fail(('red lies on the paper',poly))
                cx,cy=[sum(c)/len(poly) for c in zip(*poly)]
                if x0+1<cx<x1-1 and y0+1<cy<y1-1: fail(('red centre on paper',))
        g.close()
print(br,'states',checks,kinds,'failures',bad)
