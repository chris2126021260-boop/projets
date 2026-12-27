import os;os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import tensorflow as tf
import sys,pickle,requests,io,time,math,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as TP
sys.path.insert(0,'.');from coul import blanc,hsv
def charge(d,th=2):
    g=tf.compat.v1.GraphDef();g.ParseFromString(open(f'mod/{d}/frozen_inference_graph.pb','rb').read());G=tf.Graph()
    with G.as_default():tf.import_graph_def(g,name='')
    s=tf.compat.v1.Session(graph=G,config=tf.compat.v1.ConfigProto(intra_op_parallelism_threads=th,inter_op_parallelism_threads=1));i=G.get_tensor_by_name('ImageTensor:0')
    return lambda im:s.run('SemanticPredictions:0',{i:im[None]})[0]
def url(i,q='thumb'):i=i.replace('-','');return[f'{b}/derivates/{i[:2]}/{i[2:4]}/{i[4:6]}/{i[6:8]}/{i[8:12]}-{i[12:16]}-{i[16:20]}-{i[20:]}/{q}.jpg' for b in('https://panoramax-storage-public-fast.s3.gra.perf.cloud.ovh.net','https://panoramax.openstreetmap.fr')]

from PIL import ImageFile;ImageFile.LOAD_TRUNCATED_IMAGES=True;RG=262000
CW,CH=256,146;S=requests.Session();S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=20));CMP={}
def photo(i,cp):
    U=url(i,'sd')
    if CMP.get(cp)==1:U=U[::-1]
    for q in range(2):
        for k,b in enumerate(U):
            try:r=S.get(b,timeout=20,headers={'Range':f'bytes=0-{RG}'})
            except Exception:continue
            if r.status_code in(200,206):
                CMP.setdefault(cp,k)
                try:
                    g=Image.open(io.BytesIO(r.content))
                    if abs(g.size[0]/g.size[1]-2)>.03:return None
                    g=g.convert('RGB');a=np.asarray(g if g.size==(2048,1024) else g.resize((2048,1024)));return a if a[610:620].std()>1.5 else None
                except Exception:return None
            if r.status_code in(403,404):continue
        if q==0:time.sleep(.5)
def tache(I,r,h):
    """découpe (110° × 66°) autour du mur, agrandie deux fois, et position du mur dedans"""
    cap,(x1,y1,x2,y2),dz=r[2],r[3],r[6];a0=math.degrees(math.atan2((x1+x2)/2,(y1+y2)/2))-cap;c0=int(((a0/360+.5)*1000)%1000)-128;l0=165;D=np.asarray(Image.fromarray(I[338:637][:,np.arange(int(c0*2.048),int(c0*2.048)+524)%2048]).resize((CW,CH),Image.BOX))
    n=34;t=(np.arange(n)+.5)/n*.9+.05;x=x1+(x2-x1)*t;y=y1+(y2-y1)*t;d=np.hypot(x,y);a=(np.degrees(np.arctan2(x,y))-cap-a0+180)%360-180
    v=np.linspace(max(dz+.4,2.45),dz+min(h,9.)-.15,26);el=np.degrees(np.arctan2(v[:,None]-2.3,d[None]));U=np.broadcast_to(128+a/360*1000,el.shape);W=(.5-el/180)*500-l0;ok=(U>=0)&(U<256)&(W>=0)&(W<CH);return D,U,W,ok,((c0+U)*2.048,(W+l0)*2.048)
BL={}
def blc(I):
    k=id(I)
    if k not in BL:BL[k]=blanc(I[::5,::5])
    return BL[k]
def couleur(D,U,W,ok,X,cl,I):
    if ok.mean()<.35:return None
    u=U[ok].astype(int);w=W[ok].astype(int);P=I[np.clip(X[1][ok].astype(int),0,1023),X[0][ok].astype(int)%2048].astype(float);C=cl[w,u];B=blc(I);ho,s,v=hsv(P);ble=(ho>185)&(ho<250);k=((C==2)&~(ble&(s>.28)&(v>.45*B.max()))|((C==15)|(C==16))&~(ble&(s>.10)))&~((v>250)&(C!=2))&(v>.16*B.max());n=k.sum()
    if n<45 or n<.12*len(P):return None
    Q=P[k];L=np.log(np.maximum(Q,8));C=np.stack([(L.sum(1))/3*.8,(L[:,0]-L[:,1])*2.2,(L[:,1]-L[:,2])*1.6],1);Z=C[::max(1,n//160)]
    p=(np.exp(-((C[:,None]-Z[None])**2).sum(2)/(2*.10**2))*(Q.mean(1)**.6)[:,None]).sum(0);c=Z[p.argmax()];m=((C-c)**2).sum(1)<.20**2
    if m.sum()<30 or m.sum()<.18*n:return None
    return tuple(np.median(Q[m],0)),tuple(B),int(n),float(m.sum()/n),float(n/len(P))
def lot(f,T):
    """T : liste de (I,D,U,W,ok) ; 30 découpes par passage"""
    out=[]
    for i in range(0,len(T),56):
        G=T[i:i+56];M=np.zeros((1024,2048,3),np.uint8)
        for k,t in enumerate(G):M[k//8*CH:k//8*CH+CH,k%8*CW:k%8*CW+CW]=t[1]
        s=f(M)
        for k,t in enumerate(G):cl=s[k//8*CH:k//8*CH+CH,k%8*CW:k%8*CW+CW];out.append((couleur(*t[1:6],cl,t[0]),cl))
    return out
if __name__=='__main__':
    z,part,nb=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);O=pickle.load(open(f'choix-{z}.pkl','rb'));D={}
    for j,o in enumerate(O):
        for k,r in enumerate(o[6]):
            D.setdefault(r[0],[]).append((j,k))
    K=sorted(D)[part::nb];f=charge('deeplabv3_mnv2_cityscapes_train',2);p=f'rel-{z}-{part}.pkl';R=pickle.load(open(p,'rb')) if os.path.exists(p) else {'i':0,'r':{}};t0=time.time();i0=R['i']
    with TP(16) as e:
        def lire(a):return [(k,photo(k,O[D[k][0][0]][6][D[k][0][1]][1])) for k in a] if 0 else list(e.map(lambda k:(k,photo(k,O[D[k][0][0]][6][D[k][0][1]][1])),a))
        av=None;n=120;from threading import Thread
        X=TP(1);fu=X.submit(lire,K[R['i']:R['i']+n])
        while R['i']<len(K):
            L=fu.result();BL.clear();s=R['i']+n;fu=X.submit(lire,K[s:s+n]);T=[];Y=[]
            for k,I in L:
                if I is None:R['abs']=R.get('abs',0)+1;continue
                for j,q in D[k]:T.append((I,)+tache(I,O[j][6][q],O[j][5]));Y.append((j,q))
            for y,(c,_) in zip(Y,lot(f,T)):R['r'][y]=c
            R['i']=s;v=(s-i0)/(time.time()-t0)
            if s//n%6==0 or s>=len(K):pickle.dump(R,open(p,'wb'));print(z,part,s,'/',len(K),'lus',len(R['r']),'bons',sum(c is not None for c in R['r'].values()),'absentes',R.get('abs',0),f'{v:.1f}/s',flush=True)
