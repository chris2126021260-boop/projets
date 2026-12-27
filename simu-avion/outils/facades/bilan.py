# couleurs relevées -> jeu/donnees/facades.bin (palette de 156 teintes + position et teinte de chaque maison)
import os,pickle,glob,gzip,struct,json,sys,numpy as np
from collections import defaultdict
W=np.array([.3,.59,.11]);D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../jeu/donnees/');C=defaultdict(list);st={}
for z in('maurice','hautrhin','reunion'):
    O=pickle.load(open(f'choix-{z}.pkl','rb'));R={}
    for f in glob.glob(f'rel-{z}-*.pkl'):R.update(pickle.load(open(f,'rb'))['r'])
    V=defaultdict(list)
    for (j,k),c in R.items():
        # trop sombre par rapport au reste de la photo : contre-jour, feuillage ou trou, on ne sait pas
        if c and np.dot(c[0],W)>.27*np.dot(c[1],W):V[j].append(c)
    # contre-jour, ombre : la clarté est recalée sur l'ensemble des façades de la région, la teinte est gardée
    L=np.array([np.mean([np.dot(c[0],W) for c in v]) for v in V.values()]);
    if len(L)<20:qs=np.array([40,80,120,170,215.])
    else:qs=np.percentile(L,[2,25,50,75,98])
    n=0
    for j,v in V.items():
        P=[]
        for c in v:
            r=np.array(c[0]);b=np.array(c[1]);b=b/b.mean();x=r/(b**.6);l=x@W;P.append((x/l,l,c[2]*c[3]))
        if len(P)==2 and np.abs(P[0][0]-P[1][0]).max()>.10:P=[max(P,key=lambda p:p[2])] # deux avis contraires : le mieux vu
        w=np.array([p[2] for p in P]);t=sum(p[0]*q for p,q in zip(P,w))/w.sum();l=max(p[1] for p in P)*.6+np.mean([p[1] for p in P])*.4
        s=t.max()-t.min();
        if t[2]>=t.max()-1e-9:t=1+(t-1)*np.clip((s-.16)/.22,.12,1) # bleu léger = ombre, pas peinture
        elif t[1]>=t.max()-1e-9:t=1+(t-1)*np.clip((s-.10)/.20,.2,1)
        f=np.clip((l/235-.27)/.25,.35,1);t=1+(t-1)*f # peu de lumière : teinte moins sûre
        l=np.interp(l,qs,[138,166,186,210,236]);x=t*l;x=np.clip(x*min(1,244/x.max()),0,255);o=O[j];C[o[0],o[1]].append((o[2],o[3],x));n+=1
    st[z]=(len(O),len(V),n)
X=np.array([e[2] for l in C.values() for e in l]);print(st,len(X));osm=[[int(h[k:k+2],16) for k in(1,3,5)] for c in json.load(open(D+'couleurs.json')) for h in[c[2]] if h]
# palette : k-moyennes, avec les couleurs connues d'OpenStreetMap
rng=np.random.default_rng(1);Y=np.vstack([X[rng.permutation(len(X))[:30000]],np.repeat(np.array(osm,float),4,0)]);P=Y[rng.permutation(len(Y))[:156]].copy()
for _ in range(25):
    a=((Y[:,None]-P[None])**2).sum(2).argmin(1)
    for i in range(156):
        m=a==i;P[i]=Y[m].mean(0) if m.any() else Y[rng.integers(len(Y))]
P=np.round(P).astype(np.uint8);q=lambda x:int(min(65535,max(0,np.floor((x+.25)/1.5*65535+.5))));B=bytearray(struct.pack('<I',len(C)))+P.tobytes();E=bytearray()
for (a,o),l in sorted(C.items()):
    B+=struct.pack('<hhI',a,o,len(l))
    for u,v,x in l:E+=struct.pack('<HHB',q(u),q(v),int(((P.astype(float)-x)**2).sum(1).argmin()))
g=gzip.compress(bytes(B+E),9);open(D+'facades.bin','wb').write(g);print(len(g),'octets, écart moyen',np.sqrt(((X-P[((X[:,None]-P[None].astype(float))**2).sum(2).argmin(1)] if len(X)<60000 else 0)**2).sum(1)).mean().round(1) if len(X)<60000 else '')
sat=X.max(1)-X.min(1);print('sans teinte marquée',(sat<30).mean().round(2),'teintées',(sat>60).mean().round(2))
