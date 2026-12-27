"""Images satellite (ESA WorldCover S2 2021), nature du sol et relief, par aéroport et par niveau de détail."""
import sys, os, io, math, warnings, concurrent.futures as cf
import numpy as np, rasterio, requests
from rasterio.warp import reproject, Resampling, transform as tf
from rasterio.transform import from_origin
from PIL import Image
from scipy import ndimage as ndi
from lieux import LIEUX
warnings.filterwarnings('ignore')
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_MULTIPLEX='YES', VSI_CACHE='TRUE')
OUT='../jeu/donnees'; os.makedirs(OUT,exist_ok=True)
NIV=[(40960,4096,512,12),(163840,2048,256,10),(655360,2048,256,8)]  # largeur m, pixels image, cellules relief, zoom relief
S2='/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/%s/ESA_WorldCover_10m_2021_v200_%s%s_S2RGBNIR.tif'
WC='/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_%s%s_Map.tif'
def crs(la,lo): return f'+proj=aeqd +lat_0={la} +lon_0={lo} +datum=WGS84 +units=m'
def ns(a): return ('N%02d'%a) if a>=0 else 'S%02d'%-a
def ew(a): return ('E%03d'%a) if a>=0 else 'W%03d'%-a
def bornes(c,W):
    h=W/2; t=np.linspace(-h,h,41); xs=np.concatenate([t,t,0*t-h,0*t+h]); ys=np.concatenate([0*t-h,0*t+h,t,t])
    lo,la=tf(c,'EPSG:4326',xs,ys); return min(lo),min(la),max(lo),max(la)
def ouvre(u,res,b,bands):
    for k in range(3):
        try:
            with rasterio.open(u) as d:
                pas=res/111000/d.res[0]; f=max(1,int(pas))
                x0,y0,x1,y1=max(b[0],d.bounds.left),max(b[1],d.bounds.bottom),min(b[2],d.bounds.right),min(b[3],d.bounds.top)
                if x1<=x0 or y1<=y0: return None
                w=d.window(x0,y0,x1,y1).round_offsets().round_lengths()
                sh=(len(bands),max(1,int(w.height/f)),max(1,int(w.width/f)))
                a=d.read(bands,window=w,out_shape=sh,resampling=Resampling.nearest if bands==[1] else Resampling.average)
                T=d.window_transform(w)*rasterio.Affine.scale(w.width/sh[2],w.height/sh[1]); return a,T
        except rasterio.errors.RasterioIOError as e:
            if '404' in str(e) or 'not recognized' in str(e) or 'does not exist' in str(e): return None
    print('échec',u,flush=True); return None
def mosaique(c,W,N,src,bands,pas,dtype):
    b=bornes(c,W); res=W/N; T=from_origin(-W/2,W/2,res,res); out=np.zeros((len(bands),N,N),dtype)
    L=[(la,lo) for la in range(math.floor(b[1]/pas)*pas,math.ceil(b[3]),pas) for lo in range(math.floor(b[0]/pas)*pas,math.ceil(b[2]),pas)]
    def un(p): return ouvre(src(*p),res,b,bands)
    with cf.ThreadPoolExecutor(8) as ex:
        for r in ex.map(un,L):
            if r is None: continue
            a,Ts=r; t=np.zeros_like(out)
            reproject(a,t,src_transform=Ts,src_crs='EPSG:4326',dst_transform=T,dst_crs=c,src_nodata=0,dst_nodata=0,resampling=Resampling.nearest if bands==[1] else Resampling.bilinear)
            m=(out==0).all(0)&(t!=0).any(0); out[:,m]=t[:,m]
    return out
def relief(c,W,n,z):
    b=bornes(c,W); N=2**z; Y=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*N; X=lambda lo:(lo+180)/360*N
    x0,x1,y0,y1=int(X(b[0])),int(X(b[2])),int(Y(b[3])),int(Y(b[1])); g=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    def un(p):
        for k in range(4):
            try:
                r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{p[0]}/{p[1]}.png',timeout=30); r.raise_for_status()
                a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32); return p,a[...,0]*256+a[...,1]+a[...,2]/256-32768
            except Exception as e: err=e
        raise err
    with cf.ThreadPoolExecutor(12) as ex:
        for (x,y),a in ex.map(un,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): g[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
    g=ndi.gaussian_filter(np.maximum(g,0),max(.5,W/n/(40075016*math.cos(math.radians((b[1]+b[3])/2))/N/256)/2.5))
    t=np.linspace(-W/2,W/2,n+1); xx,yy=np.meshgrid(t,-t); lo,la=tf(c,'EPSG:4326',xx.ravel(),yy.ravel()); lo=np.array(lo);la=np.array(la)
    px=((lo+180)/360*N-x0)*256-.5; py=((1-np.arcsinh(np.tan(np.radians(la)))/np.pi)/2*N-y0)*256-.5
    return ndi.map_coordinates(g,[py,px],order=1,mode='nearest').reshape(n+1,n+1)
def fait(code):
    _,_,la,lo=LIEUX[code]; c=crs(la,lo); ref=None
    for i,(W,N,n,z) in enumerate(NIV):
        s=lambda a,o:S2%(ns(a),ns(a),ew(o)); rgb=mosaique(c,W,N,s,[1,2,3],1,np.uint16).astype(np.float32)
        nc=1024; cl=mosaique(c,W,nc*2 if i==0 else nc,lambda a,o:WC%(ns(a),ew(o)),[1],3,np.uint8)[0]
        vide=(rgb==0).all(0); eau=(cl==80)|(cl==0)
        if i==0: f=lambda m:np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((nc,nc),Image.BOX))
        else: f=lambda m:(m*255).astype(np.uint8)
        masque=np.dstack([f(eau),f(cl==10),f(cl==50)])
        E=np.asarray(Image.fromarray(f(eau)).resize((N,N),Image.BILINEAR)).astype(np.float32)/255
        v=rgb/10000
        if ref is None: ref=np.percentile(v[:,~vide&(E<.1)],98)*1.12; ref=min(max(ref,.2),.5)
        v=np.clip(v/ref,0,1.3); v=v/(1+.18*v**2); v=np.clip(v,0,1)**(1/1.75)
        l=v.mean(0,keepdims=True); v=np.clip(l+(v-l)*1.22,0,1)
        merc=np.array([.035,.13,.19]).reshape(3,1,1); E2=ndi.gaussian_filter(E,1.2)*.65; E2[vide]=1
        v=v*(1-E2)+merc*E2
        im=Image.fromarray((np.moveaxis(v,0,2)*255).astype(np.uint8)); im.save(f'{OUT}/{code}_{i}.webp',quality=80 if i==0 else 78,method=6)
        Image.fromarray(masque).save(f'{OUT}/{code}_{i}m.webp',quality=70,method=6)
        h=relief(c,W,n,z); q=np.clip(np.round(h*4),0,65535).astype(np.uint16)
        Image.fromarray(np.dstack([(q>>8).astype(np.uint8),(q&255).astype(np.uint8),0*q.astype(np.uint8)])).save(f'{OUT}/{code}_{i}h.png',optimize=True)
        print(code,i,'ref %.2f'%ref,'vide %.2f'%vide.mean(),'eau %.2f'%eau.mean(),'alt',h.min(),h.max(),{e:os.path.getsize(f'{OUT}/{code}_{i}{e}')//1024 for e in('.webp','m.webp','h.png')},flush=True)
if __name__=='__main__':
    for c in sys.argv[1:] or LIEUX: fait(c)
