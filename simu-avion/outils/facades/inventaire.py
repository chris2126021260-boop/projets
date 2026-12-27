# inventaire : une case = une tuile z15 ; garde les photos utiles
import sys,json,math,os,pickle,time;sys.path.insert(0,'.');import mvt,requests
from concurrent.futures import ThreadPoolExecutor as TP
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../jeu/donnees/villes/');import struct
z=sys.argv[1];N=2**15;C=set()
for f in os.listdir(D):
    if not f.endswith('.bin'):continue
    b=open(D+f,'rb').read(8);l=struct.unpack('<I',b[:4])[0]
    with open(D+f,'rb') as h:h.seek(4);I=json.loads(h.read(l))
    for k in I:
        a,o=map(int,k.split('_'));r='hautrhin' if a>0 else 'reunion' if o<5600 else 'maurice'
        if r==z:
            for i in(.01,.5,.99):
                for j in(.01,.5,.99):
                    la=(a+i)/100;lo=(o+j)/100;C.add((int((lo+180)/360*N),int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*N)))
S=requests.Session();S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=12));os.makedirs('t',exist_ok=True);t0=time.time()
def un(c):
    p=f't/{c[0]}_{c[1]}.mvt'
    if os.path.exists(p):return c
    for q in range(3):
        try:
            r=S.get(f'https://api.panoramax.xyz/api/map/15/{c[0]}/{c[1]}.mvt',timeout=30)
            if r.status_code in(200,204):open(p,'wb').write(r.content);return c
        except Exception:pass
        time.sleep(1+q)
print(z,len(C),'tuiles');n=0
with TP(10) as e:
    for c in e.map(un,sorted(C)):
        n+=c is not None
print(z,'ok',n,round(time.time()-t0),'s')
