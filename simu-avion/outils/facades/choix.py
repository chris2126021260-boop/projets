# pour chaque maison : les photos à 360° qui voient une de ses façades sans obstacle
import sys,pickle,math,time,numpy as np,shapely;sys.path.insert(0,'.');import bati
from concurrent.futures import ProcessPoolExecutor as PP
z=sys.argv[1];lat={'reunion':-21.1,'maurice':-20.25,'hautrhin':47.85}[z];KY=111320.;KX=111320*math.cos(math.radians(lat));PH=None
def init():
    global PH,PX
    P=[p for p in pickle.load(open('photos.pkl','rb')) if p[3]=='equirectangular' and p[2] is not None and bati.region(p[0]*100,p[1]*100)==z]
    PX=np.array([(p[1]*KX,p[0]*KY) for p in P]);PH=P
def sol(HH,x,y):
    lo,la=x/KX*100,y/KY*100;o,a=math.floor(lo),math.floor(la);h=HH.get((a,o))
    if h is None:return None
    n=len(h)-1;u,v=(lo-o)*n,(la-a)*n;i,j=min(int(u),n-1),min(int(v),n-1);u-=i;v-=j;return float((h[j,i]*(1-u)+h[j,i+1]*u)*(1-v)+(h[j+1,i]*(1-u)+h[j+1,i+1]*u)*v)
def bloc(f):
    a0,o0=map(int,f[:-4].split('_'));B=[];HH={}
    for a,o,A,P,Hz in bati.cases(f):
        HH[a,o]=Hz
        for i,p in enumerate(P):
            q=np.empty_like(p);q[:,0]=(o+p[:,0])*.01*KX;q[:,1]=(a+p[:,1])*.01*KY;B.append((a,o,i,A[1][i],A[2][i]/4,q,p[:,0].mean(),p[:,1].mean()))
    n=len(B)
    x0,y0=o0*.1*KX-60,a0*.1*KY-60;s=(PX[:,0]>x0)&(PX[:,0]<x0+.1*KX+120)&(PX[:,1]>y0)&(PX[:,1]<y0+.1*KY+120);J=np.flatnonzero(s)
    if not len(J) or not n:return n,0,[]
    big=[k for k in range(n) if len(B[k][5])>2];G=shapely.make_valid(shapely.polygons([shapely.linearrings(np.vstack([B[k][5],B[k][5][:1]])) for k in big]));T=shapely.STRtree(shapely.points(PX[J]));TB=shapely.STRtree(shapely.buffer(G,-.35))
    qi,qj=T.query(G,predicate='dwithin',distance=28)
    out=[];M=[];E=[]
    import collections;d=collections.defaultdict(list)
    for i,j in zip(qi,qj):d[i].append(J[j])
    for i,js in d.items():
        k=big[i];q=B[k][5];x=q[:,0];y=q[:,1]
        if (np.roll(x,1)*y-x*np.roll(y,1)).sum()<0:q=q[::-1]
        r=np.roll(q,-1,0);v=r-q;L=np.hypot(v[:,0],v[:,1]);ok=np.flatnonzero(L>2.2)
        if not len(ok):continue
        N=np.stack([v[ok,1],-v[ok,0]],1)/L[ok,None];C=(q[ok]+r[ok])/2;js=np.array(js);D=PX[js][None]-C[:,None];dist=np.hypot(D[...,0],D[...,1]);c=(D*N[:,None]).sum(2)/np.maximum(dist,.1);sc=np.minimum(L[ok],12)[:,None]*c/np.maximum(dist,6)*((dist>3.5)&(dist<30)&(c>.42))
        o=np.argsort(-sc,axis=None)[:14]
        for e in o:
            w,jj=np.unravel_index(e,sc.shape)
            if sc[w,jj]<=0:break
            M.append((i,k,js[jj],ok[w],float(sc[w,jj])));E.append((C[w],PX[js[jj]],q,ok[w]))
    if not M:return n,0,[]
    SG=shapely.linestrings(np.array([[c+(p-c)*.03,p] for c,p,_,_ in E]));hi,hj=TB.query(SG,predicate='intersects');bad=np.zeros(len(M),bool);bad[hi]=1
    R={}
    for m,b_,e in zip(M,bad,E):
        if b_:continue
        l=R.setdefault(m[1],[])
        if len(l)>=8 or any(PH[m[2]][4]==x[0] for x in l) or sum(1 for x in l if x[4]==PH[m[2]][8])>=4:continue
        q,w=e[2],e[3];r=q[(w+1)%len(q)];g1=sol(HH,*PX[m[2]]);g2=min((g for g in(sol(HH,*c) for c in q) if g is not None),default=None);dz=0. if g1 is None or g2 is None else g2-g1;l.append((PH[m[2]][4],PH[m[2]][7],PH[m[2]][2],tuple(np.concatenate([q[w]-PX[m[2]],r-PX[m[2]]])),PH[m[2]][8],m[4],dz))
    return n,len(R),[(B[k][0],B[k][1],B[k][6],B[k][7],int(B[k][3]),float(B[k][4]),l) for k,l in R.items()]
if __name__=='__main__':
    t=time.time();n=m=0;O=[]
    with PP(4,initializer=init) as e:
        for a,b,c in e.map(bloc,bati.blocs(z)):n+=a;m+=b;O+=c
    # deux relevés par maison, en réutilisant le plus possible les mêmes photos ; hauteur visible au-dessus d'une clôture d'abord
    from collections import Counter
    vis=lambda o,r:r[6]+min(o[5],9)-.15-2.45
    O=[(*o[:6],[r for r in o[6] if vis(o,r)>.35]) for o in O];O=[o for o in O if o[6]];c=Counter(r[0] for o in O for r in o[6]);pris=set();N=[]
    for o in sorted(O,key=lambda o:len(o[6])):
        l=sorted(o[6],key=lambda r:-((r[0] in pris)*2.+min(c[r[0]],10)*.12+r[5]/max(x[5] for x in o[6])*1.2+min(vis(o,r),2)*.3));k=l[:1]
        for r in l[1:]:
            if len(k)<2 and r[5]>.35*k[0][5]:k.append(r)
        pris.update(r[0] for r in k);N.append((*o[:6],k))
    O=N;m=len(O);pickle.dump(O,open(f'choix-{z}.pkl','wb'));I={x[0] for o in O for x in o[6]};print(z,n,'maisons,',m,'vues,',round(100*m/n),'% ;',len(I),'photos ;',sum(len(o[6]) for o in O),'relevés',round(time.time()-t),'s')
