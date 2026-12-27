# lecture des maisons du jeu : par case, contour en mètres
import os,struct,json,gzip,numpy as np
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../jeu/donnees/villes/')
def region(a,o):return 'hautrhin' if a>0 else 'reunion' if o<5600 else 'maurice'
def blocs(z):
    r=[]
    for f in sorted(os.listdir(D)):
        if f.endswith('.bin'):
            a,o=map(int,f[:-4].split('_'))
            if region(a*10,o*10)==z:r.append(f)
    return r
def cases(f):
    b=open(D+f,'rb').read();l=struct.unpack_from('<I',b)[0];I=json.loads(b[4:4+l])
    for k,e in I.items():
        c=gzip.decompress(b[4+l+e[0]:4+l+e[0]+e[1]]);p=0;Hz=None;W=None
        while p<len(c):
            t=chr(c[p]);L=struct.unpack_from('<I',c,p+1)[0]
            if t=='B':
                q=p+5;n=struct.unpack_from('<I',c,q)[0];q+=4;A=[np.frombuffer(c,np.uint8,n,q+i*n) for i in range(6)];q+=6*n;m=int(A[0].astype(int).sum());V=np.frombuffer(c,'<i2',2*m,q).reshape(m,2).astype(np.int64);S=np.concatenate([[0],np.cumsum(A[0].astype(int))])
                P=[np.cumsum(V[S[i]:S[i+1]],0)/20000 for i in range(n)]
                W=(A,P)
            if t=='H':
                m,n=struct.unpack_from('<iH',c,p+5);h=np.frombuffer(c,'<i2',n*n,p+11).reshape(n,n).astype(np.int64);h[:,0]=np.cumsum(h[:,0]);Hz=(np.cumsum(h,1)+m)/10
            p+=5+L
        a,o=map(int,k.split('_'))
        if W:yield a,o,W[0],W[1],Hz
