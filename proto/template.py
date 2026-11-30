# true-scale cut-out: the 11.31 cm square with its folds, and a 2 x 4 x 8 cm box. Prints on A4 and on Letter.
import math
s=115; cx,cy=105,12+s/2   # mm
def rot(x,y,c=math.cos(math.pi/4),k=math.sin(math.pi/4)): return cx+x*c-y*k, cy+x*k+y*c
o=[]
def ln(a,b,st): o.append(f'<line x1="{a[0]:.2f}" y1="{a[1]:.2f}" x2="{b[0]:.2f}" y2="{b[1]:.2f}" class="{st}"/>')
o.append(f'<rect x="{cx-s/2:.2f}" y="{cy-s/2:.2f}" width="{s:.2f}" height="{s:.2f}" class="cut"/>')
p,q,h=80,40,20
for i in(-1,1):
    ln(rot(i*p/2,-q/2-h),rot(i*p/2,q/2+h),'f'); ln(rot(-p/2-h,i*q/2),rot(p/2+h,i*q/2),'f')
    ln(rot(i*(p/2+h),-q/2),rot(i*(p/2+h),q/2),'f'); ln(rot(-p/2,i*(q/2+h)),rot(p/2,i*(q/2+h)),'f')
    for j in(-1,1): ln(rot(i*p/2,j*q/2),rot(i*(p/2+h/2+.67),j*(q/2+h/2+.67)),'f')
x0,y0=cx-60,cy+s/2+14
# net: column base/front/lid/back, two ends on the base
X=lambda x,y:(x0+x,y0+y)
pts=[(20,0),(100,0),(100,20),(120,20),(120,60),(100,60),(100,120),(20,120),(20,60),(0,60),(0,20),(20,20)]
o.append('<polygon class="cut" points="'+' '.join('%.2f,%.2f'%X(*a) for a in pts)+'"/>')
for y in(20,60,80): ln(X(20,y),X(100,y),'f')
for x in(20,100): ln(X(x,20),X(x,60),'f')
def tx(x,y,t,z=4): o.append(f'<text x="{x}" y="{y:.1f}" font-size="{z}" text-anchor="middle" font-family="sans-serif">{t}</text>')
tx(cx,8,'Print at 100% (no “fit to page”). Check: the dashed lid below is 80 mm wide.')
tx(cx,cy+s/2+6,'The paper: 115 mm square (113.1 is the bare minimum). Dashed lines are folds; the box goes on the middle rectangle.',3.6)
tx(cx,y0+42,'The box: 80 × 40 × 20 mm, tape the edges',3.6)
H=y0+120+4
open('template.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="{H:.1f}mm" viewBox="0 0 210 {H:.1f}"><style>.cut{{fill:none;stroke:#000;stroke-width:.35}}.f{{stroke:#000;stroke-width:.2;stroke-dasharray:1.5 1.5}}</style>'+''.join(o)+'</svg>')
print(H)
