"""Terrains autour des maisons : murs sur la rue, portails, clôtures, arbres et relief fin (un point tous les 5,6 m), à La Réunion et dans le Haut-Rhin.
Sources : Parcellaire Express (cadastre) et relief au laser LiDAR HD / RGE ALTI de l'IGN (Licence Ouverte 2.0). À lancer après villes.py.
  python3 terrains.py zone     → jeu/donnees/villes/<bloc>.ter
Les limites viennent du cadastre. Le cadastre ne dit pas où est le portail : il est placé là où la cour et la rue sont à la même hauteur."""
import os,io,sys,json,math,time,glob,gzip,struct,concurrent.futures as cf,multiprocessing as mp
import numpy as np,shapely,requests
from shapely import STRtree
ICI=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(ICI,'../jeu/donnees/villes'); BRUT=os.environ.get('BRUT','/tmp/villes')
Z={'reunion':('PARCELLAIRE-EXPRESS_1-1__SHP_RGR92UTM40S_D974_2026-09-01',2975),'hautrhin':('PARCELLAIRE-EXPRESS_1-1__SHP_LAMB93_D068_2026-09-01',2154)}
PAS=.01; U=20000; NF=193; WMS='https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&CRS=EPSG:4326&FORMAT=image/x-bil;bits=32'
MAISON,IMMEUBLE,ECOLE=0,1,4; RUE,GRILLE,COTE,FOND=0,1,2,3
ADR='https://data.geopf.fr/telechargement/download/PARCELLAIRE-EXPRESS/%s/%s.7z'
def cadastre(zone):
    import py7zr
    n,e=Z[zone]; h=requests.head(ADR%(n,n),timeout=60,allow_redirects=True)
    if not h.ok: # édition retirée : la plus récente du même découpage
        import re; b=n[:-10]; n=max(re.findall(re.escape(b)+r'\d{4}-\d\d-\d\d',requests.get('https://data.geopf.fr/telechargement/resource/PARCELLAIRE-EXPRESS?zone='+b.split('_')[-2],timeout=60).text))
    d=f'{BRUT}/pci-{zone}'; f=glob.glob(d+'/**/PARCELLE.SHP',recursive=True)
    if not f:
        os.makedirs(d,exist_ok=True); s=f'{d}/p.7z'
        for k in range(6):
            try:
                with requests.get(ADR%(n,n),stream=True,timeout=120) as r:
                    r.raise_for_status()
                    with open(s,'wb') as g:
                        for b in r.iter_content(1<<20): g.write(b)
                break
            except requests.RequestException: time.sleep(5+k*10)
        with py7zr.SevenZipFile(s) as z: z.extract(d,[x for x in z.getnames() if x.upper().endswith('/PARCELLE.SHP') and '..' not in x])
        os.remove(s); f=glob.glob(d+'/**/PARCELLE.SHP',recursive=True)
    return f[0],e
def polygones(f): # contour extérieur de chaque parcelle, lu directement dans le fichier .shp
    b=open(f,'rb').read(); p=100; P=[]; L=[]
    while p+8<=len(b):
        l=struct.unpack_from('>i',b,p+4)[0]*2; q=p+8; p=q+l
        if struct.unpack_from('<i',b,q)[0]!=5: continue
        np_,nt=struct.unpack_from('<2i',b,q+36); pa=np.frombuffer(b,'<i4',np_,q+44); xy=np.frombuffer(b,'<f8',nt*2,q+44+4*np_).reshape(-1,2)
        a=xy[pa[0]:pa[1] if np_>1 else nt]
        if len(a)>=4: P.append(a); L.append(len(a))
    return P,np.array(L)
def bloc(k):
    b=open(f'{OUT}/{k}.bin','rb').read(); l=struct.unpack_from('<I',b,0)[0]; return b,4+l,json.loads(b[4:4+l])
def lire(b,o,e): # bâtiments, rues, adresses et relief d'une case
    d=gzip.decompress(b[o+e[0]:o+e[0]+e[1]]); S={}; p=0
    while p<len(d): l=struct.unpack_from('<I',d,p+1)[0]; S[chr(d[p])]=(p+5,l); p+=5+l
    def pts(q,n):
        a=np.frombuffer(d,'<i2',int(n.sum())*2,q).reshape(-1,2).astype(float); L=[]; i=0
        for m in n: L.append(np.cumsum(a[i:i+m],0)/U); i+=m
        return L
    R={'B':[],'R':[],'A':[]}
    if 'B' in S: q=S['B'][0]; n=struct.unpack_from('<I',d,q)[0]; q+=4; a=np.frombuffer(d,'u1',6*n,q).reshape(6,n); R['B']=list(zip(a[1],pts(q+6*n,a[0].astype(int))))
    if 'R' in S: q=S['R'][0]; n=struct.unpack_from('<I',d,q)[0]; q+=4; a=np.frombuffer(d,'u1',4*n,q).reshape(4,n); R['R']=list(zip(a[1],a[2]/10,a[3],pts(q+6*n,a[0].astype(int))))
    if 'A' in S: q=S['A'][0]; n=struct.unpack_from('<I',d,q)[0]; q+=4; R['A']=np.frombuffer(d,'<i2',2*n,q+5*n).reshape(n,2)/U
    q=S['H'][0]; m,n=struct.unpack_from('<iH',d,q); g=np.frombuffer(d,'<i2',n*n,q+6).reshape(n,n).astype(int); g=g.copy(); g[:,0]=np.cumsum(g[:,0]); R['H']=(np.cumsum(g,1)+m)/10; return R
BL={}
def case(a,o):
    k=f'{a//10}_{o//10}'
    if k not in BL:
        try: BL[k]=bloc(k)
        except OSError: BL[k]=None
        if len(BL)>12: BL.pop(next(iter(BL)))
    B=BL[k]; e=B and B[2].get(f'{a}_{o}'); return lire(B[0],B[1],e) if e else None
def raster(couche,x0,y0,n,p):
    u=f'{WMS}&LAYERS={couche}&BBOX={y0-p/2:.9f},{x0-p/2:.9f},{y0+(n-.5)*p:.9f},{x0+(n-.5)*p:.9f}&WIDTH={n}&HEIGHT={n}'
    for k in range(7):
        try:
            r=requests.get(u,timeout=120)
            if r.ok and len(r.content)==n*n*4: h=np.frombuffer(r.content,'<f4').reshape(n,n)[::-1].copy(); h[~np.isfinite(h)|(h<-50)|(h>5000)]=np.nan; return h
        except requests.RequestException: pass
        time.sleep(2+4*k)
    raise RuntimeError('relief '+couche)
def spline(g,m): # même surface courbe que le jeu (terrain.js) entre les points du relief large
    t=np.arange(m)/m; s=1-t; B=np.stack([s**3/6,(3*t**3-6*t*t+4)/6,(3*s**3-6*s*s+4)/6,t**3/6])
    def un(a): # le long du premier axe
        n=a.shape[0]; e=np.concatenate([a[:1],a,a[-1:],a[-1:]]); r=sum(B[k][None,:,None]*e[k:k+n][:,None,:] for k in range(4)); return r.reshape(n*m,-1)[:(n-1)*m+1]
    return un(un(g).T).T
def releve(a0,o0,hab): # relief fin d'un bloc et d'une case autour ; il rejoint le relief large au bord des cases sans maisons
    from scipy import ndimage as ndi
    N=12; m=NF-1; n=N*m+1; p=PAS/m; x0,y0=(o0-1)*PAS,(a0-1)*PAS; C=np.full((N*48+1,)*2,np.nan); D=np.zeros((n,n),bool)
    for i in range(N):
        for j in range(N):
            a,o=a0-1+i,o0-1+j; c=case(a,o)
            if c: C[i*48:i*48+49,j*48:j*48+49]=c['H']
            if (a,o) in hab: D[i*m:i*m+m+1,j*m:j*m+m+1]=True
    # un bord commun à une case sans relief fin reste au relief large
    for i in range(N):
        for j in range(N):
            if (a0-1+i,o0-1+j) not in hab: D[i*m:i*m+m+1,j*m:j*m+m+1]=False
    if np.isnan(C).any(): C=C[tuple(ndi.distance_transform_edt(np.isnan(C),return_distances=False,return_indices=True))]
    with cf.ThreadPoolExecutor(2) as ex: FV=[ex.submit(raster,f'IGNF_LIDAR-HD_{c}_ELEVATION.ELEVATIONGRIDCOVERAGE.WGS84G',x0,y0,n,p) for c in('MNT','MNH')]; G=spline(C,m//48)
    F,V=(f.result() for f in FV); t=np.isnan(F)
    if t.any(): F=np.where(t,raster('ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES',x0,y0,n,p),F)
    F=np.where(np.isnan(F)|(abs(F-ndi.gaussian_filter(G,2))>45),G,F); w=np.clip(ndi.distance_transform_edt(np.pad(D,1,constant_values=False))[1:-1,1:-1]/(m*.12),0,1); w=w*w*(3-2*w)
    return G+(F-G)*w,np.nan_to_num(V)
def lisH(H,x,y): x=np.clip(x,0,H.shape[1]-1.001); y=np.clip(y,0,H.shape[0]-1.001); i=x.astype(int); j=y.astype(int); f=x-i; g=y-j; return (H[j,i]*(1-f)+H[j,i+1]*f)*(1-g)+(H[j+1,i]*(1-f)+H[j+1,i+1]*f)*g
G_={}
def init(zone,P,hab): G_.update(zone=zone,P=P,hab=hab)
def limites(a,o,H,i0,j0): # H : relief fin du bloc, (i0,j0) position de la case dedans ; repère local en mètres, x est, y nord
    C=G_['P'].get((a,o)); T=case(a,o)
    if not C or not T or not T['B']: return None
    kx=PAS*111320*math.cos(math.radians((a+.5)*PAS)); ky=PAS*110700; k=np.array([kx,ky]); m=NF-1
    alt=lambda q: lisH(H,(q[:,0]/kx+j0)*m,(q[:,1]/ky+i0)*m)
    R=[];W=[]; Bp=[];Bt=[]; par=[]
    for i in(-1,0,1):
        for j in(-1,0,1):
            t=T if not(i or j) else case(a+i,o+j); d=np.array([j,i])
            if t:
                for ty,w,fl,p in t['R']:
                    if ty<=9 and ty!=0 and not fl&12 and len(p)>1 and not np.any((p+d).max(0)<-.06) and not np.any((p+d).min(0)>1.06): R.append(shapely.linestrings((p+d)*k)); W.append(w)
                for ty,p in t['B']:
                    if len(p)>2 and -.06<p[0,0]+d[0]<1.06 and -.06<p[0,1]+d[1]<1.06: Bp.append(shapely.polygons((p+d)*k)); Bt.append(ty)
            for q in G_['P'].get((a+i,o+j),()):
                q=q+d
                if not np.any(q.max(0)<-.05) and not np.any(q.min(0)>1.05): par.append((q*k,not(i or j)))
    if not R: return None
    R=np.array(R);W=np.array(W);Bp=shapely.make_valid(np.array(Bp));Bt=np.array(Bt); tr=STRtree(R); tb=STRtree(Bp)
    PP=shapely.simplify(shapely.make_valid(np.array([shapely.polygons(p) for p,_ in par])),.25); PP=np.where(shapely.get_type_id(PP)==3,PP,shapely.convex_hull(PP)); mi=np.array([x for _,x in par]); tp=STRtree(PP)
    # genre du terrain : celui de son plus grand bâtiment
    genre=np.full(len(PP),-1); mx=np.zeros(len(PP)); ar=shapely.area(Bp); ci=shapely.point_on_surface(Bp); q=tp.query(ci,'within')
    for b,p in q.T:
        if ar[b]>22 and Bt[b] not in(6,7,8) and ar[b]>mx[p]: mx[p]=ar[b]; genre[p]=Bt[b]
    bati=np.isin(genre,(MAISON,IMMEUBLE,ECOLE)); A=T['A']*k if len(T['A']) else np.zeros((0,2)); ad=np.full(len(PP),65535)
    if len(A):
        q=tp.query(shapely.points(A),'within'); c=shapely.centroid(PP)
        for i,p in q.T:
            if ad[p]==65535: ad[p]=i
    LG=[];PO=[]
    def marge(q): # distance au bord de la chaussée la plus proche
        g=shapely.points(q); m=np.full(len(q),99.); u=tr.query(g,'dwithin',9.); np.minimum.at(m,u[0],shapely.distance(g[u[0]],R[u[1]])-W[u[1]]/2); return m
    def deplace(q): # le cadastre et la carte des rues ne tombent pas pile l'un sur l'autre : le mur ne mord jamais sur la chaussée
        r=q.copy()
        for _ in range(2): # deux rues à un carrefour
            g=shapely.points(r); u=tr.query(g,'dwithin',9.)
            if not u.shape[1]: break
            d=shapely.distance(g[u[0]],R[u[1]])-W[u[1]]/2; o=np.argsort(d); i,k_=np.unique(u[0][o],return_index=True); j=u[1][o][k_]; d=d[o][k_]; v=d<.55
            if not v.any(): break
            i,j=i[v],j[v]; z=shapely.get_coordinates(shapely.line_interpolate_point(R[j],shapely.line_locate_point(R[j],g[i]))); s=r[i]-z; h=np.hypot(*s.T); ok=h>.15; r[i[ok]]=(z+s/np.maximum(h,.01)[:,None]*(W[j]/2+.56)[:,None])[ok]
        return r
    for ip in np.flatnonzero(bati&mi):
        P=PP[ip]; sup=shapely.area(P)
        if sup<60 or sup>40000: continue
        c=shapely.get_coordinates(shapely.get_exterior_ring(P))
        if not shapely.is_ccw(shapely.linearrings(c)): c=c[::-1]
        d=np.diff(c,axis=0); l=np.hypot(*d.T); n=np.maximum(1,np.ceil(l/2.5)).astype(int); I=np.repeat(np.arange(len(l)),n); f=np.concatenate([np.arange(x) for x in n]); p1=c[I]+d[I]*(f/n[I])[:,None]; p2=c[I]+d[I]*((f+1)/n[I])[:,None]; ok=l[I]>.05; I,p1,p2=I[ok],p1[ok],p2[ok]
        if len(I)<3: continue
        mid=(p1+p2)/2; no=np.stack([d[I][:,1],-d[I][:,0]],1)/l[I][:,None]; ex=shapely.points(mid+no*.7); nv=np.full(len(I),-1)
        for i,j in tp.query(ex,'intersects').T:
            if j!=ip and (nv[i]<0 or bati[j]): nv[i]=j
        M=shapely.points(mid); q,dd=tr.query_nearest(M,max_distance=16,return_distance=True,all_matches=False); cl=np.where(nv>=0,COTE,FOND); de=np.full(len(I),99.); ir=np.full(len(I),-1); de[q[0]]=dd; ir[q[0]]=q[1]
        v=ir>=0
        if v.any():
            pr=shapely.get_coordinates(shapely.line_interpolate_point(R[ir[v]],shapely.line_locate_point(R[ir[v]],M[v]))); s=pr-mid[v]; face=(s*no[v]).sum(1)>.25*np.hypot(*s.T); w=W[ir[v]]/2
            lib=(nv[v]<0)|~bati[np.maximum(nv[v],0)]; r=face&lib&(de[v]<w+7.5); cl[np.flatnonzero(v)[r]]=RUE
        # collé à un bâtiment : c'est lui qui fait la limite
        bb=np.zeros(len(I),bool); q=tb.query(M,'dwithin',.9); bb[q[0]]=True
        # terrain très grand : on ne clôt que près de la maison
        if sup>4000: q=tb.query(M,'dwithin',30); g=np.zeros(len(I),bool); g[q[0]]=True; bb|=~g
        t=GRILLE if genre[ip]!=MAISON else RUE
        # portail : le bout de mur de 3,4 m dont la cour est à la hauteur de la rue, sans maison juste derrière
        F=np.flatnonzero((cl==RUE)&~bb); gate=None
        if len(F):
            inn=mid[F]-no[F]*3.5; hi=alt(inn); hr=alt(mid[F]+no[F]*1.5); obs=np.zeros(len(F)); q=tb.query(shapely.points(mid[F]-no[F]*2.2),'dwithin',2.4); obs[q[0]]=1; coin=np.zeros(len(F))
            for x,i in enumerate(F): coin[x]=0 if (i-1 in F or i==0) and (i+1 in F or i==len(I)-1) else .5
            lien=np.zeros(len(F))
            if ad[ip]!=65535: lien=np.hypot(*(mid[F]-A[ad[ip]]).T)/40
            sc=abs(hi-hr)+obs*3+coin+lien+np.minimum(1.5,abs(de[F]-W[np.maximum(ir[F],0)]/2-1)*.12); b=F[np.argmin(sc)]; L=l[I[b]]; w=min(3.4,L-.5)
            if w>=.9:
                e=d[I[b]]/L; t0=float(np.clip(((mid[b]-c[I[b]])*e).sum(),w/2+.25,L-w/2-.25)); gate=(I[b],c[I[b]]+e*t0,e,w,b)
        # rien ne traverse une chaussée, même quand le terrain du cadastre englobe la rue
        ru=cl==RUE; p1[ru]=deplace(p1[ru]); p2[ru]=deplace(p2[ru]); m1,m2_=marge(p1),marge(p2)
        for ba,bo,x in((p1,p2,~ru&(m1<.5)&(m2_>=.5)),(p2,p1,~ru&(m2_<.5)&(m1>=.5))): # une clôture entre voisins s'arrête au mur de la rue
            if x.any():
                lo,hi=ba[x],bo[x]
                for _ in range(5): mm=(lo+hi)/2; v=(marge(mm)<.5)[:,None]; lo=np.where(v,mm,lo); hi=np.where(v,hi,mm)
                ba[x]=hi
        ma=np.minimum(np.minimum(marge(p1),marge(p2)),marge((p1+p2)/2)); bb|=ma<.4
        if gate:
            gp=deplace(np.array([gate[1]-gate[2]*gate[3]/2,gate[1]+gate[2]*gate[3]/2]))
            if marge(np.array([gp[0],gp.mean(0),gp[1]])).min()<.3 or np.hypot(*(gp[1]-gp[0]))<.9: gate=None
        def trait(q,g):
            q=shapely.get_coordinates(shapely.simplify(shapely.linestrings(np.array(q)),.12))
            if len(q)>1 and shapely.length(shapely.linestrings(q))>.6: LG.append((g,q))
        # suites de morceaux de même genre
        cle=[(-1,0) if bb[i] else (cl[i],0) for i in range(len(I))]; i=0
        while i<len(I):
            j=i
            while j+1<len(I) and cle[j+1]==cle[i]: j+=1
            g=cle[i][0]
            if g==RUE:
                q=[p1[i]]+[p2[x] for x in range(i,j+1)]
                if gate and i<=gate[4]<=j:
                    e=gate[2]; a1,a2=gp; s1=[x for x,y in zip(q,[I[i]]+list(I[i:j+1])) if y<gate[0] or y==gate[0] and ((x-a1)*e).sum()<0]; s2=[x for x,y in zip(q,[I[i]]+list(I[i:j+1])) if y>gate[0] or y==gate[0] and ((x-a2)*e).sum()>0]
                    if s1: trait(s1+[a1],t)
                    if s2: trait([a2]+s2,t)
                else: trait(q,t)
            elif g in(COTE,FOND):
                # entre deux terrains bâtis, une seule clôture
                for x in range(i,j+1):
                    v=nv[x]
                    if v>=0 and bati[v] and (v<ip and mi[v]): cl[x]=9
                x=i
                while x<=j:
                    y=x
                    while y+1<=j and (cl[y+1]==9)==(cl[x]==9): y+=1
                    if cl[x]!=9: trait([p1[x]]+[p2[z] for z in range(x,y+1)],g)
                    x=y+1
            i=j+1
        if gate: PO.append((gp/k,ad[ip],0 if t==RUE else 1))
    # dernier contrôle : aucun morceau à moins de 30 cm d'une chaussée
    if LG:
        a_=np.concatenate([q[:-1] for _,q in LG]); b_=np.concatenate([q[1:] for _,q in LG]); G=shapely.linestrings(np.stack([a_,b_],1)); u=tr.query(G,'dwithin',9.); bon=np.ones(len(G),bool); bon[u[0][shapely.distance(G[u[0]],R[u[1]])-W[u[1]]/2<.3]]=False; N=[]; x=0
        for g,q in LG:
            v=bon[x:x+len(q)-1]; x+=len(q)-1
            if v.all(): N.append((g,q)); continue
            i=0
            while i<len(v):
                if not v[i]: i+=1; continue
                j=i
                while j+1<len(v) and v[j+1]: j+=1
                N.append((g,q[i:j+2])); i=j+1
        LG=N
    n=[min(255,len(q)) for _,q in LG]; b=struct.pack('<I',len(LG))+bytes(n)+bytes(int(g) for g,_ in LG)
    for (_,q),m_ in zip(LG,n): z=np.clip(np.round(q[:m_]/k*U),-32768,32767).astype(int); b+=np.diff(z,axis=0,prepend=np.zeros((1,2),int)).clip(-32768,32767).astype('<i2').tobytes()
    b+=struct.pack('<I',len(PO))+np.array([i for _,i,_ in PO],'<u2').tobytes()+bytes(g for *_,g in PO)
    for p,*_ in PO: b+=np.clip(np.round(p*U),-32768,32767).astype('<i2').tobytes()
    return b,len(LG),len(PO)
def arbres(a,o,V): # vrais arbres : hauteur mesurée au laser, hors des maisons et de la chaussée ; les plus proches des maisons d'abord
    T=case(a,o); m=NF-1; k=np.array([PAS*111320*math.cos(math.radians((a+.5)*PAS)),PAS*110700]); j,i=np.nonzero((V>1.8)&(V<45)); q=np.stack([i,j],1)/m*k
    if not len(q): return b''
    g=shapely.points(q); ok=np.ones(len(q),bool); de=np.full(len(q),999.); B=[p*k for _,p in T['B'] if len(p)>2]; R=[(p*k,w) for t,w,f,p in T['R'] if t<=9 and len(p)>1 and not f&8]
    if B: B=shapely.make_valid(np.array([shapely.polygons(p) for p in B])); t=STRtree(B); u,d=t.query_nearest(g,return_distance=True,all_matches=False); de[u[0]]=d; ok&=de>1.6
    if R: t=STRtree(np.array([shapely.linestrings(p) for p,_ in R])); W=np.array([w for _,w in R]); u,d=t.query_nearest(g,max_distance=9,return_distance=True,all_matches=False); ok[u[0][d<W[u[1]]/2+.6]]=False
    al=np.random.default_rng(abs(a*7919+o)); ix=np.flatnonzero(ok); h=V[j[ix],i[ix]]; pris=np.zeros((m+3,m+3),bool); S=[]
    for x in ix[np.argsort(-h-al.random(len(h)))]: # un grand arbre tient la place de plusieurs points
        J,I=j[x],i[x]; r=2 if V[J,I]>15 else 1 if V[J,I]>8 else 0
        if pris[J,I]: continue
        S.append(x); pris[max(0,J-r):J+r+1,max(0,I-r):I+r+1]=True
    S=np.array(S,int); S=S[np.argsort((de[S]>45)*10+al.random(len(S)))][:4500]
    return struct.pack('<I',len(S))+i[S].astype('u1').tobytes()+j[S].astype('u1').tobytes()+np.clip(np.round(V[j[S],i[S]]*5),1,255).astype('u1').tobytes()
def un_bloc(k):
    a0,o0=k; hab=G_['hab']; L=[(a0+i,o0+j) for i in range(10) for j in range(10) if (a0+i,o0+j) in hab]; t=time.time()
    if os.environ.get('CASES'): L=[c for c in L if f'{c[0]}_{c[1]}' in os.environ['CASES'].split(',')]
    if not L: return k,0,0,0,0
    H,V=releve(a0,o0,hab); m=NF-1; I={}; C=b''; nl=np_=0
    for a,o in L:
        i,j=a-a0+1,o-o0+1; h=H[i*m:i*m+m+1,j*m:j*m+m+1]; b=float(math.floor(h.min())); q=np.round((h-b)*20).astype(int); d=q.copy(); d[:,1:]-=q[:,:-1]; e=d.copy(); e[1:]-=d[:-1]; z=((e<<1)^(e>>31)).clip(0,65535).astype('<u2')
        x=struct.pack('<f',b)+(z&255).astype('u1').tobytes()+(z>>8).astype('u1').tobytes(); s=b'F'+struct.pack('<I',len(x))+x; r=limites(a,o,H,i,j)
        if r: s+=b'L'+struct.pack('<I',len(r[0]))+r[0]; nl+=r[1]; np_+=r[2]
        v=arbres(a,o,V[i*m:i*m+m+1,j*m:j*m+m+1])
        if v: s+=b'V'+struct.pack('<I',len(v))+v
        z=gzip.compress(s,9,mtime=0); I[f'{a}_{o}']=[len(C),len(z)]; C+=z
    j=json.dumps(I,separators=(',',':')).encode(); open(f'{OUT}/{a0//10}_{o0//10}.ter','wb').write(struct.pack('<I',len(j))+j+C); return k,len(L),nl,np_,len(C)
def main(zone):
    from pyproj import Transformer
    t0=time.time(); D=json.load(open(f'{OUT}/{zone}.json')); hab={tuple(map(int,k.split('_'))) for k in D['habite']}; f,e=cadastre(zone); P,L=polygones(f); xy=np.concatenate(P); lo,la=Transformer.from_crs(e,4326,always_xy=True).transform(xy[:,0],xy[:,1]); q=np.stack([lo,la],1)/PAS; f=np.concatenate([[0],np.cumsum(L)]); c=np.add.reduceat(q,f[:-1])/L[:,None]; T={}
    for i,(o,a) in enumerate(np.floor(c).astype(int)): T.setdefault((int(a),int(o)),[]).append(q[f[i]:f[i+1]]-[o,a])
    print(zone,len(P),'terrains, lecture %.0f s'%(time.time()-t0),flush=True); B=sorted({(a//10*10,o//10*10) for a,o in hab}); init(zone,T,hab); S=np.zeros(4)
    if os.environ.get('CASES'): B=sorted({(int(x.split('_')[0])//10*10,int(x.split('_')[1])//10*10) for x in os.environ['CASES'].split(',')})
    with cf.ProcessPoolExecutor(os.cpu_count(),mp_context=mp.get_context('fork')) as ex:
        for k,*r in ex.map(un_bloc,B): S+=r
    print(zone,'%d cases, %d murs et clôtures, %d portails, %.1f Mo, %.0f s'%(*S[:3],S[3]/1e6,time.time()-t0),flush=True)
    if S[0]<len(hab)*.98 and not os.environ.get('CASES'): sys.exit(1)
if __name__=='__main__': main(sys.argv[1])
