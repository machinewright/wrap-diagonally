# independent: sample points of the box surface; the folded map is written out from scratch (numpy), no clipping
import numpy as np
rng=np.random.default_rng(1)
def inside(X,Y,W,H,th):
    c,s=np.cos(th),np.sin(th);return (abs(X*c+Y*s)<=W/2+1e-9)&(abs(-X*s+Y*c)<=H/2+1e-9)
def ok(p,q,h,W,H,th,n=81):
    u=np.linspace(-1,1,n);X,Y=np.meshgrid(u*p/2,u*q/2)
    if not inside(X,Y,W,H,th).all():return False
    z=np.linspace(0,h,n)
    for s in(-1,1):
        A,Z=np.meshgrid(u*q/2,z)
        if not inside(s*(p/2+Z),A,W,H,th).all():return False
        A,Z=np.meshgrid(u*p/2,z)
        if not inside(A,s*(q/2+Z),W,H,th).all():return False
    c=np.zeros_like(X,bool)
    for s in(-1,1):
        c|=inside(s*(p/2+h)+s*(p/2-s*X),Y,W,H,th); c|=inside(X,s*(q/2+h)+s*(q/2-s*Y),W,H,th)
    return c.all()
bad=0;gap=1e9;sqbad=0
for k in range(400):
    a,b,c=np.sort(rng.uniform(.05,3,3)); s=(2*a+b+c)/2**.5
    if not ok(c,b,a,s*1.0001,s*1.0001,np.pi/4):bad+=1
    if ok(c,b,a,s*.995,s*.995,np.pi/4):sqbad+=1
print('square formula: fails',bad,'too generous',sqbad)
# any angle, any aspect, any base: search for area below straight
beat=0;sq2=0
for k in range(120):
    a,b,c=np.sort(rng.uniform(.05,3,3)); st=2*(a+b)*(a+c)
    for (h,p,q) in((a,c,b),(b,c,a),(c,b,a)):
        for th in np.radians(np.arange(0,91,3)):
            for r in np.geomspace(.2,5,31):
                A=st*.999
                if ok(p,q,h,(A*r)**.5,(A/r)**.5,th,17):beat+=1
            x=min(2*(a+b),99)
print('sheets smaller than straight:',beat)
