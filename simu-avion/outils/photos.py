"""Photos aériennes de l'IGN (BD ORTHO, Licence Ouverte 2.0) pour les cases de villes.py, à La Réunion et dans le Haut-Rhin.
  python3 photos.py zone i/n     → jeu/donnees/villes/p/<case>.webp"""
import sys,os,io,json,time,requests,numpy as np,concurrent.futures as cf
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../jeu/donnees/villes'); PAS=.01
def photos(zone,part):
    i,n=map(int,part.split('/')); D=json.load(open(f'{OUT}/{zone}.json')); hab=set(D['habite']); L=sorted(D['cases'],key=lambda k:[int(x) for x in k.split('_')])[i::n]; os.makedirs(OUT+'/p',exist_ok=True); tot=[0,0,0]; S=requests.Session()
    if os.environ.get('CASES'): L=[k for k in L if k in os.environ['CASES'].split(',')]
    def un(k):
        f=f'{OUT}/p/{k}.webp'
        if os.path.exists(f): return
        a,o=map(int,k.split('_')); H=1024 if k in hab else 384; W=int(round(H*(1 if zone=='reunion' else .75)/32)*32)
        u=f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=HR.ORTHOIMAGERY.ORTHOPHOTOS&STYLES=normal&CRS=EPSG:4326&BBOX={a*PAS:.6f},{o*PAS:.6f},{(a+1)*PAS:.6f},{(o+1)*PAS:.6f}&WIDTH={W}&HEIGHT={H}&FORMAT=image/jpeg'
        for t in range(8):
            try:
                r=S.get(u,timeout=60)
                if r.ok and r.headers.get('content-type','').startswith('image'): break
            except requests.RequestException: pass
            time.sleep(2+t*3)
        else: tot[2]+=1; return
        m=Image.open(io.BytesIO(r.content)).convert('RGB'); q=np.asarray(m.resize((64,64)))
        if (q.min(2)>250).mean()>.97: return
        m.save(f,quality=40 if H==1024 else 38,method=5); tot[0]+=1; tot[1]+=os.path.getsize(f)
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(un,L))
    print(zone,part,'photos',tot[0],'%.0f Mo'%(tot[1]/1e6),'ratées',tot[2],flush=True)
    if tot[2]>len(L)*.02: sys.exit(1)
if __name__=='__main__': photos(sys.argv[1],sys.argv[2])
