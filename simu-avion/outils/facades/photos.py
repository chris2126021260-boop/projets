# couverture : photos à 360° et maisons à moins de 25 m d'une photo
import sys,os,json,struct,gzip,math;sys.path.insert(0,'.');import mvt,numpy as np
from collections import Counter
from concurrent.futures import ProcessPoolExecutor as PP
N=2**15
def un(f):
    x,y=map(int,f[:-4].split('_'));b=open('t/'+f,'rb').read()
    if not b:return []
    o=[]
    for p,u,v in mvt.lire(b,'pictures'):
        lo=(x+u)/N*360-180;la=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+v)/N))));o.append((la,lo,p.get('heading'),p.get('type'),p['id'],p.get('ts','')[:10],p.get('model'),p.get('account_id'),p.get('first_sequence')))
    return o
if __name__=='__main__':
    import pickle
    P=[]
    with PP(4) as e:
        for r in e.map(un,sorted(os.listdir('t')),chunksize=20):P+=r
    pickle.dump(P,open('photos.pkl','wb'))
    for z,t in(('reunion',lambda p:p[0]<0 and p[1]<56),('maurice',lambda p:p[0]<0 and p[1]>56),('hautrhin',lambda p:p[0]>0)):
        Q=[p for p in P if t(p)];print(z,len(Q),Counter(p[3] for p in Q),Counter(p[5][:4] for p in Q).most_common(6),Counter(p[6] for p in Q).most_common(4))
