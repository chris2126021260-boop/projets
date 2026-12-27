"""Un paquet détaillé (40 km, 20 m/pixel, relief 160 m) pour chaque grand aéroport du monde."""
import os,json,struct,io,multiprocessing as mp,numpy as np
from PIL import Image
OUT='../jeu/donnees/grands'; W=40960; N=2048; NC=512; NH=256
def un(a):
    import sol,monde
    from scipy import ndimage as ndi
    code,la,lo=a; f=f'{OUT}/{code}.bin'
    if os.path.exists(f): return 0
    try:
        c=sol.crs(la,lo); s=lambda x,y:sol.S2%(sol.ns(x),sol.ns(x),sol.ew(y))
        v=sol.mosaique(c,W,N,s,[1,2,3],1,np.uint16).astype(np.float32); vide=(v==0).all(0)
        if vide.mean()>.97 : print(code,'sans image',flush=True); return 0
        cl=sol.mosaique(c,W,1024,lambda x,y:sol.WC%(sol.ns(x),sol.ew(y)),[1],3,np.uint8)[0]; eau=(cl==80)|(cl==0)
        r=lambda m,n:np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((n,n),Image.BOX if n<1024 else Image.BILINEAR))
        E=ndi.gaussian_filter(r(eau,N)/255.,1.2)*.65; E[vide]=1
        im=(np.moveaxis(monde.couleur(v/10000,E),0,2)*255).astype(np.uint8)
        h=sol.relief(c,W,NH,11); z=np.clip(np.round(h*4),0,65535).astype(np.uint16)
        B=[monde.webp(im,quality=70),monde.webp(np.dstack([r(eau,NC),r(cl==10,NC),r(cl==50,NC)]),quality=60),monde.webp(np.dstack([(z>>8).astype(np.uint8),(z&255).astype(np.uint8),(z*0).astype(np.uint8)]),lossless=True)]
        open(f,'wb').write(struct.pack('<3I',*map(len,B))+b''.join(B)); return sum(map(len,B))
    except Exception as e: print(code,'erreur',repr(e)[:150],flush=True); return 0
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); A=json.load(open('../jeu/donnees/aeroports.json')); from math import hypot,cos,radians
    L=lambda p:hypot((p[4]-p[2])*111000,(p[5]-p[3])*111320*cos(radians(p[2])))
    J=[(a[0],a[5],a[6]) for a in A if a[8]==2 or (a[9] and L(a[10][0])>=2400)]; from monde import part; J=part(J); print(len(J),'aéroports',flush=True)
    with mp.get_context('spawn').Pool(6,maxtasksperchild=40) as P:
        t=0
        for i,x in enumerate(P.imap_unordered(un,J)):
            t+=x
            if i%50==0: print(i,t//1048576,'Mo',flush=True)
    if 'PART' not in os.environ: json.dump(sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.bin')),open(OUT+'/index.json','w'),separators=(',',':'))
    print('total',t//1048576,'Mo')
