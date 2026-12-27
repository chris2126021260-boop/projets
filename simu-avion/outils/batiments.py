"""Terminaux, tours de contrôle, portes et autres bâtiments d'aéroport du monde entier (Overture Maps / OpenStreetMap, ODbL).
Complète donnees/taxis/<bloc>.json : b [hauteur, genre, x, z, …] (0 terminal, 1 hangar, 2 autre), n {indice: nom},
g [[x, z]] portes, w [[x, z, hauteur]] tours. À lancer après taxis.py :
for i in 0 1 2 3; do PART=$i/4 python3 batiments.py & done; wait; python3 batiments.py"""
import os,json,math,re,sys,collections,threading,concurrent.futures as cf,numpy as np,shapely
import time,pickle
import pyarrow as pa,pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow.compute as pc
R='overturemaps-us-west-2/release/2026-12-16.0/theme='; T='../jeu/donnees/taxis'
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
A=json.load(open('../jeu/donnees/aeroports.json')); ix={a[0]:a for a in A}
TERM=re.compile(r"terminal|a[ée]rogare|concourse|satellite|\bpier\b|\bhall [a-z0-9]\b|departure|arrival|passenger|air ?port|a[ée]roport|aeropuerto|aeroporto|flughafen|lufthavn|flygplats|lentoasema|lotnisko|letiště|аэро(порт|вокзал)|空港|ターミナル|航站楼|候机楼|터미널|havaliman|مطار|bandara|sân bay|ท่าอากาศยาน",re.I)
FRET=re.compile(r"cargo|fret|freight|fracht|fedex|dhl|\bups\b|parking|car ?park|garage|hotel|hôtel|rental|station|museum|hilton|sheraton|marriott|novotel|ibis\b|\binn\b|radisson|holiday|medical|office|fire|pompier|catering|maintenance|fuel",re.I)
TOUR=re.compile(r"control tower|tour de contr|torre de control|torre di controllo|torre de controle|kontrollturm|\btower\b.*(atc|control)|\batc\b.*tower|\batct\b|air traffic control|управлени.*вышк|диспетчерск|管制塔|塔台|관제탑|kontrolltorn|verkeerstoren",re.I)
def lire_blocs():
    B={}
    for f in sorted(os.listdir(T)):
        if f!='index.json': B[f[:-5]]=json.load(open(f'{T}/{f}'))
    return B
def local(a):
    kx=111320*math.cos(math.radians(a[5])); return lambda q:np.column_stack([(q[:,0]-a[6])*kx,-(q[:,1]-a[5])*111000])
def zones(a,v):
    f=local(a); pistes=shapely.union_all([shapely.LineString(f(np.array([[p[3],p[2]],[p[5],p[4]]]))) for p in a[10]])
    ap=[shapely.Polygon(np.array(q).reshape(-1,2)).buffer(0) for q in v.get('a',[]) if len(q)>=8]; tx=[shapely.LineString(np.array(t[1:]).reshape(-1,2)) for t in v.get('t',[]) if len(t)>=5]
    z=shapely.union_all([x.buffer(130) for x in ap]+[x.buffer(95) for x in tx]) if ap or tx else pistes.buffer(420)
    return z,pistes.buffer(30),shapely.union_all(ap) if ap else None
def main():
    B=lire_blocs(); D={k:v for b in B.values() for k,v in b.items()}
    J=[a for a in A if a[8]>=1 or a[9] or (D.get(a[0],{}).get('a') and len(D[a[0]].get('t',[]))>5)]
    if len(sys.argv)>1: J=[ix[k] for k in sys.argv[1].split(',')]
    P=np.array([(a[6],a[5]) for a in J]); t0=time.time(); print(len(J),'aéroports',flush=True)
    # portes
    G=collections.defaultdict(list); from scipy.spatial import cKDTree
    kd=cKDTree(np.column_stack([P[:,0]*np.cos(np.radians(P[:,1])),P[:,1]]))
    def portes(p):
        f=pq.ParquetFile(S.open_input_file(p)); o=[]
        for g in range(f.metadata.num_row_groups):
            t=f.read_row_group(g,columns=['class']); m=pc.equal(t['class'],'airport_gate').combine_chunks().fill_null(False)
            if pc.any(m).as_py():
                i=pa.array(np.flatnonzero(m.to_numpy(zero_copy_only=False))); w=f.read_row_group(g,columns=['geometry']).take(i)
                for q in w.to_pylist(): c=shapely.from_wkb(q['geometry']).centroid; o.append((round(c.x,6),round(c.y,6)))
        return o
    cache='.portes.json' # lecture mondiale (13 Go parcourus) : une seule fois
    if not os.path.exists(cache):
        L=[f.path for f in S.get_file_info(fs.FileSelector(R+'base/type=infrastructure')) if f.path.endswith('parquet')]
        with cf.ThreadPoolExecutor(12) as ex: json.dump([q for o in ex.map(portes,L) for q in o],open(cache,'w'))
    for x,y in json.load(open(cache)):
        d,i=kd.query([x*math.cos(math.radians(y)),y])
        if d<.05: a=J[i]; q=local(a)(np.array([[x,y]]))[0]; G[a[0]].append([round(q[0]),round(q[1])])
    print('portes',sum(map(len,G.values())),'dans',len(G),round(time.time()-t0),'s',flush=True)
    # bâtiments : un fichier à la fois, seulement les groupes et colonnes utiles ; en plusieurs parts lancées ensemble (PART=i/n), puis réunies
    C=collections.defaultdict(list); Z={k[0]:None for k in J}
    def boite(a):
        v=D.get(a[0],{}); q=[c for p in a[10] for c in local(a)(np.array([[p[3],p[2]],[p[5],p[4]]]))]
        for l,d in((v.get('a',[]),0),(v.get('t',[]),1)):
            for e in l: q+=list(np.array(e[d:]).reshape(-1,2))
        q=np.array(q); q=q[np.hypot(q[:,0],q[:,1])<6000] if len(q) else q; q=q if len(q) else np.zeros((1,2)); kx=111320*math.cos(math.radians(a[5])); m=350
        return a[6]+(q[:,0].min()-m)/kx,a[5]-(q[:,1].max()+m)/111000,a[6]+(q[:,0].max()+m)/kx,a[5]-(q[:,1].min()-m)/111000
    bo=np.array([boite(a) for a in J]); part=os.environ.get('PART'); pi,pn=map(int,part.split('/')) if part else (0,1); mor=lambda i:f'.bat{i}.pkl'
    def zone(a):
        if Z[a[0]] is None: z=zones(a,D.get(a[0],{})); shapely.prepare(z[0]); Z[a[0]]=z
        return Z[a[0]]
    def un(p):
        s3=S.open_input_file(p); f=pq.ParquetFile(s3,pre_buffer=True); md=f.metadata; k={md.schema.column(i).path:i for i in range(md.num_columns)}; o=[]
        for g in range(md.num_row_groups):
            rg=md.row_group(g); st=lambda n:rg.column(k['bbox.'+n]).statistics; x0,y0,x1,y1=st('xmin').min,st('ymin').min,st('xmax').max,st('ymax').max
            m=np.flatnonzero((bo[:,0]<x1)&(bo[:,2]>x0)&(bo[:,1]<y1)&(bo[:,3]>y0))
            if not len(m): continue
            for e in range(5):
                try:
                    bb=f.read_row_group(g,columns=['bbox'],use_threads=False)['bbox'].combine_chunks(); x=(bb.field('xmin').to_numpy()+bb.field('xmax').to_numpy())/2; y=(bb.field('ymin').to_numpy()+bb.field('ymax').to_numpy())/2
                    H=[(i,np.flatnonzero((x>bo[i,0])&(x<bo[i,2])&(y>bo[i,1])&(y<bo[i,3]))) for i in m]; H=[h for h in H if len(h[1])]
                    if not H: break
                    t=f.read_row_group(g,columns=['names','class','subtype','height','num_floors','geometry'],use_threads=False)
                    for i,w in H: r=t.take(pa.array(w)); o.append((i,np.column_stack([x[w],y[w]]),r))
                    break
                except OSError: time.sleep(1+e); f=pq.ParquetFile(S.open_input_file(p),pre_buffer=True,metadata=md)
            else: print('échec',p[-20:],g,flush=True)
        return o
    def garde(i,w,t):
        a=J[i]; z=zone(a); q=local(a)(w); nm=[(n or {}).get('primary') or '' for n in t['names'].to_pylist()]
        spec=np.array([bool(n) and bool(TOUR.search(n) or re.search('terminal|rogare|concourse|satellite|航站|ターミナル|вокзал',n,re.I)) for n in nm]); u=np.flatnonzero(shapely.dwithin(z[0],shapely.points(q),12)|spec)
        if not len(u): return
        r=t.select(['class','subtype','height','num_floors','geometry']).take(pa.array(u)).to_pylist(); f=local(a)
        for j,b in zip(u,r):
            h=shapely.transform(shapely.from_wkb(b['geometry']),f); h=max(getattr(h,'geoms',[h]),key=lambda e:e.area)
            if h.area<60 or h.geom_type!='Polygon' or h.intersects(z[1]): continue
            C[a[0]].append((h,nm[j],b['class'],b['subtype'],b['height'] or (b['num_floors'] or 0)*4))
    if pn>1 or not os.path.exists(mor(0)):
        L=sorted(f.path for f in S.get_file_info(fs.FileSelector(R+'buildings/type=building')) if f.path.endswith('parquet'))[pi::pn]
        with cf.ThreadPoolExecutor(10) as ex:
            for n,o in enumerate(ex.map(un,L)):
                for h in o: garde(*h)
                if n%8==0: print(n,'/',len(L),len(C),round(time.time()-t0),'s',flush=True)
        if pn>1: pickle.dump(dict(C),open(mor(pi),'wb')); return
    else:
        i=0
        while os.path.exists(mor(i)):
            for k,v in pickle.load(open(mor(i),'rb')).items(): C[k]+=v
            i+=1
        print(i,'parts réunies',flush=True)
    # tri et classement
    nt=nw=0; stat=collections.Counter()
    for a in J:
        k=a[0]; l=sorted(C.get(k,[]),key=lambda b:-b[0].area)
        if not l and k not in G: continue
        v=D.get(k)
        if v is None:
            y,x=math.floor(a[5]/10)*10,math.floor(a[6]/10)*10; n=('N%02d'%y if y>=0 else 'S%02d'%-y)+('E%03d'%x if x>=0 else 'W%03d'%-x); v=B.setdefault(n,{})[k]=D[k]=dict(t=[],a=[],b=[])
        g=G.get(k,[]); gp=shapely.multipoints(g) if g else None; W=[]; O=[]
        for h,n,c,s,hh in l:
            if TOUR.search(n) and h.area<4000: p=h.centroid; W.append([round(p.x),round(p.y),round(hh) if hh>14 else 0]); continue
            fret=FRET.search(n) or c in('parking','warehouse','train_station','hotel','parking_garage','garage','garages','carport')
            ge=1 if c=='hangar' and not re.search('terminal|rogare',n,re.I) else 0 if not fret and h.area>200 and (TERM.search(n) or c=='transportation' or s=='transportation' and c not in('hangar','parking','train_station') or gp is not None and h.area>900 and h.distance(gp)<18) else 2
            O.append([h,n if ge==0 else '',ge,hh])
        if not any(o[2]==0 for o in O) and (a[9] or a[8]==2): # aucun terminal reconnu : le plus grand bâtiment au bord de l'aire
            ap=zone(a)[2]; q=[o for o in O if o[2]==2 and o[0].area>350 and (ap is None or o[0].distance(ap)<70)]
            if q: q[0][2]=0
        O.sort(key=lambda o:(o[2]!=0,-o[0].area)); O=O[:260 if a[8]==2 else 90]
        if O: v['b']=[]; v.pop('n',None)
        N={}
        for i,(h,n,ge,hh) in enumerate(O):
            z=h.simplify(1.5 if ge==0 else 2.5); ar=h.area; H=hh if hh>3 else (min(26,9+math.sqrt(ar)/14) if ge==0 else min(24,7+math.sqrt(ar)/11) if ge==1 else min(14,4+math.sqrt(ar)/12))
            v['b'].append([round(min(H,60)),ge]+[int(round(c)) for c in np.array(z.exterior.coords[:-1]).ravel()]); stat[ge]+=1
            if re.search('[^\\W\\d]{3}',n): N[i]=n[:48]
        if N: v['n']=N
        if g: v['g']=g
        if W: v['w']=W[:3]; nw+=1
        nt+=any(o[2]==0 for o in O)
    s=0
    for n,b in B.items(): j=json.dumps(b,separators=(',',':'),ensure_ascii=False); s+=len(j.encode()); open(f'{T}/{n}.json','w').write(j)
    json.dump(sorted(B),open(T+'/index.json','w')); print('terminaux dans',nt,'aéroports ; tours connues',nw,'; bâtiments',dict(stat),';',s//1048576,'Mo',flush=True)
    for k in('LFSB','LFLL','LFPO','EDDF'):
        if k in D: v=D[k]; print(k,collections.Counter(b[1] for b in v['b']),v.get('n'),len(v.get('g',[])),v.get('w'))
main()
