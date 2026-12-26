"""Base mondiale : par degré, image satellite (ESA WorldCover S2), nature du sol et relief. Un fichier .bin par bloc de 10°.
usage : monde.py [la lo ...] (coins sud-ouest des blocs) ; PART=i/n pour n'en faire qu'une part"""
import sys,os,io,json,math,struct,warnings,time,concurrent.futures as cf, multiprocessing as mp
import numpy as np, rasterio, requests
from rasterio.enums import Resampling
from PIL import Image
from scipy import ndimage as ndi
warnings.filterwarnings('ignore')
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MAX_RETRY='4',GDAL_HTTP_RETRY_DELAY='1')
OUT='../jeu/donnees/monde'; NI,NM,NH=384,64,120; Z=7
S2='/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/%s/ESA_WorldCover_10m_2021_v200_%s%s_S2RGBNIR.tif'
WC='/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_%s%s_Map.tif'
def part(L): i,n=map(int,os.environ.get('PART','0/1').split('/')); return L[i::n]
ns=lambda a:('N%02d'%a) if a>=0 else 'S%02d'%-a
ew=lambda a:('E%03d'%a) if a>=0 else 'W%03d'%-a
def couleur(v,E):   # v réflectance (3,h,w), E part d'eau ; la même courbe partout, sans raccord visible
    x=v/.21; x=x*(1+x/13)/(1+x); x=np.clip(x,0,1)**(1/1.9)
    l=x.mean(0,keepdims=True); x=np.clip(l+(x-l)*1.22,0,1)
    return x*(1-E)+np.array([.035,.13,.19]).reshape(3,1,1)*E
def lit(u,fn):
    for k in range(4):
        try:
            with rasterio.open(u) as d: return fn(d)
        except rasterio.errors.RasterioIOError as e:
            if any(s in str(e) for s in('404','not recognized','does not exist','403')): return None
            time.sleep(1+k)
    print('échec',u,flush=True); return None
def webp(a,**k): b=io.BytesIO(); Image.fromarray(a).save(b,'WEBP',method=6,**k); return b.getvalue()
def bloc(p):
    la0,lo0=p; nom=f'{OUT}/{ns(la0)}{ew(lo0)}.bin'
    if os.path.exists(nom): return 0
    ses=requests.Session(); N=2**Z
    X=lambda lo:(lo+180)/360*N; Y=lambda la:(1-math.asinh(math.tan(math.radians(max(-85,min(85,la)))))/math.pi)/2*N
    x0,x1,y0,y1=int(X(lo0-.02)) if lo0>-180 else 0,min(N-1,int(X(lo0+10.02))),max(0,int(Y(la0+10.02))),min(N-1,int(Y(la0-.02)))
    G=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    def dem(q):
        for k in range(5):
            try:
                r=ses.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{q[0]}/{q[1]}.png',timeout=40); r.raise_for_status()
                a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32); G[(q[1]-y0)*256:(q[1]-y0+1)*256,(q[0]-x0)*256:(q[0]-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768; return
            except Exception as e: err=e; time.sleep(1+k)
        raise err
    with cf.ThreadPoolExecutor(24) as ex:
        list(ex.map(dem,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)])); G=np.maximum(G,0)
        cl={}
        def carte(q):
            r=lit(WC%(ns(q[0]),ew(q[1])),lambda d:d.read(1,out_shape=(1536,1536),resampling=Resampling.nearest)); 
            if r is not None: cl[q]=r
        list(ex.map(carte,[(a,o) for a in range(math.floor(la0/3)*3,la0+10,3) for o in range(math.floor(lo0/3)*3,lo0+10,3)]))
        def tuile(q):
            la,lo=q; c=cl.get((math.floor(la/3)*3,math.floor(lo/3)*3))
            t=(np.arange(NH)+.5)/NH; px=((lo+t+180)/360*N-x0)*256-.5; py=np.array([(Y(la+1-v)-y0)*256-.5 for v in t]); h=ndi.map_coordinates(G,np.meshgrid(py,px,indexing='ij'),order=1,mode='nearest')
            if c is None and h.max()<2: return q,None
            if c is None: c=np.zeros((512,512),np.uint8)
            else: i=2-(la-math.floor(la/3)*3); j=lo-math.floor(lo/3)*3; c=c[i*512:i*512+512,j*512:j*512+512]
            eau=(c==80)|(c==0)
            if eau.all() and h.max()<2: return q,None
            v=lit(S2%(ns(la),ns(la),ew(lo)),lambda d:d.read([1,2,3],out_shape=(3,NI,NI),resampling=Resampling.average)) if not (c==0).all() else None
            r=lambda m,n:np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((n,n),Image.BOX))
            if v is None: v=np.full((3,NI,NI),0,np.float32); vide=np.ones((NI,NI),bool)
            else: vide=(v==0).all(0); v=v/10000
            E=r(eau,NI)/255.; hh=np.asarray(Image.fromarray(h.astype(np.float32)).resize((NI,NI),Image.BILINEAR))
            blanc=vide&(hh>3)&(la<-59); E=np.where(vide,1,E*.65); E[blanc]=0; v=np.where(blanc,.9,v)   # Antarctique : neige
            im=(np.moveaxis(couleur(v,E),0,2)*255).astype(np.uint8)
            z=np.clip(np.round(h/2),0,65535).astype(np.uint16); H=np.dstack([(z>>8).astype(np.uint8),(z&255).astype(np.uint8),(z*0).astype(np.uint8)])
            if blanc.any(): eau=eau&~np.asarray(Image.fromarray(blanc).resize((512,512)))
            return q,[webp(im,quality=72),webp(np.dstack([r(eau,NM),r(c==10,NM),r(c==50,NM)]),quality=60),webp(H,lossless=True)]
        res=list(ex.map(tuile,[(a,o) for a in range(la0,la0+10) for o in range(lo0,lo0+10)]))
    I={};B=b''
    for (a,o),r in res:
        if r: I[f'{a}_{o}']=[len(B)]+[len(x) for x in r]; B+=b''.join(r)
    if not I: return 0
    j=json.dumps(I,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
    open(nom,'wb').write(struct.pack('<I',len(j))+j+B); print(os.path.basename(nom),len(I),'tuiles',[sum(I[k][n] for k in I)//1024 for n in(1,2,3)],'Ko',flush=True); return len(B)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); a=[int(x) for x in sys.argv[1:]]
    L=list(zip(a[::2],a[1::2])) or [(la,lo) for la in range(-90,90,10) for lo in range(-180,180,10)]
    with mp.get_context('spawn').Pool(5) as P: t=sum(P.imap_unordered(bloc,part(L)))
    if not a and 'PART' not in os.environ:
        json.dump(sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.bin')),open(OUT+'/index.json','w'))
    print('total',t//1048576,'Mo')
