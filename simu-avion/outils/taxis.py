"""Taxiways, aires et terminaux du monde entier (Overture Maps / OpenStreetMap, ODbL) -> donnees/taxis/<bloc 10°>.json
clé : indicatif de l'aéroport ; coordonnées en mètres (x est, z sud) autour de l'aéroport."""
import os,json,math,sys,concurrent.futures as cf,numpy as np,collections,threading
import pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow.compute as pc,pyarrow as pa,shapely
R='overturemaps-us-west-2/release/2026-12-16.0/theme='; OUT='../jeu/donnees/taxis'
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
A=json.load(open('../jeu/donnees/aeroports.json')); from scipy.spatial import cKDTree
def xyz(la,lo): la,lo=np.radians(la),np.radians(lo); return np.column_stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)])
la=np.array([a[5] for a in A]); lo=np.array([a[6] for a in A]); KD=cKDTree(xyz(la,lo)); n=0; V=threading.Lock()
def lire(theme,cols,ok):
    L=[f.path for f in S.get_file_info(fs.FileSelector(R+theme)) if f.path.endswith('parquet')]; J=[]
    def meta(p): f=pq.ParquetFile(S.open_input_file(p)); return [(p,g) for g in range(f.metadata.num_row_groups)]
    fini=[0]
    def un(p):
        f=pq.ParquetFile(S.open_input_file(p),pre_buffer=False); o=[]
        for g in range(f.metadata.num_row_groups):
            for k in range(4):
                try:
                    t=f.read_row_group(g,columns=cols); m=ok(t)
                    if not pc.any(m).as_py(): break
                    i=np.flatnonzero(m.to_numpy(zero_copy_only=False)); t=t.take(pa.array(i)); w=f.read_row_group(g,columns=['geometry','names']).take(pa.array(i))
                    o+=list(zip(w['geometry'].to_pylist(),t['class'].to_pylist(),[(x or {}).get('primary') for x in w['names'].to_pylist()],t['height'].to_pylist() if 'height' in t.column_names else [None]*len(i))); break
                except OSError as e: err=e
            else: print('échec',p[-30:],g,err,flush=True)
        with V:
            fini[0]+=1
            if fini[0]%40==0: print(theme,fini[0],'/',len(L),flush=True)
        return o
    r=[]
    with cf.ThreadPoolExecutor(28) as ex:
        for o in ex.map(un,L): r+=o
    return r
C=collections.defaultdict(lambda:dict(t=[],a=[],b=[]))
def pose(X,genre):
    G=shapely.from_wkb([x[0] for x in X]); c=shapely.get_coordinates(shapely.centroid(G)); d,i=KD.query(xyz(c[:,1],c[:,0]),k=1)
    for g,x,dd,ii in zip(G,X,d,i):
        if dd*6371000>5500 or shapely.is_empty(g): continue
        a=A[ii]; kx=111320*math.cos(math.radians(a[5]))
        g=shapely.transform(g,lambda q:np.column_stack([(q[:,0]-a[6])*kx,-(q[:,1]-a[5])*111000])); rd=lambda q:[int(round(v)) for v in np.array(q).ravel()]
        for h in getattr(g,'geoms',[g]):
            if h.geom_type=='LineString' and x[1] in('taxiway','taxilane'):
                q=[round(float(v),1) for v in np.array(h.simplify(.8).coords).ravel()]; C[a[0]]['t'].append([1 if x[1]=='taxiway' else 0]+q)
            elif h.geom_type=='Polygon' and x[1]=='apron' and genre==0: C[a[0]]['a'].append(rd(h.exterior.simplify(2).coords))
            elif h.geom_type=='Polygon' and genre==1 and h.area>250: C[a[0]]['b'].append([round(x[3] or (14 if x[1]!='hangar' else 11)),1 if x[1]=='hangar' else 0]+rd(h.exterior.simplify(2).coords[:-1]))
def ecrit():
    os.makedirs(OUT,exist_ok=True); B=collections.defaultdict(dict); ix={a[0]:a for a in A}
    for k,v in C.items():
        a=ix[k]; f=lambda z,p:math.floor(z/10)*10; y,x=f(a[5],0),f(a[6],0)
        B[('N%02d'%y if y>=0 else 'S%02d'%-y)+('E%03d'%x if x>=0 else 'W%03d'%-x)][k]=v
    s=0
    for k,v in B.items():
        j=json.dumps(v,separators=(',',':')); s+=len(j); open(f'{OUT}/{k}.json','w').write(j)
    json.dump(sorted(B),open(OUT+'/index.json','w')); print(len(C),'aéroports',s//1024,'Ko',flush=True)
X=lire('base/type=infrastructure',['subtype','class'],lambda t:pc.and_(pc.equal(t['subtype'],'airport'),pc.is_in(t['class'],pa.array(['taxiway','taxilane','apron']))).combine_chunks().fill_null(False))
print('infra',len(X),flush=True); pose(X,0); ecrit()
X=lire('buildings/type=building',['class','height'],lambda t:pc.is_in(t['class'],pa.array(['terminal','hangar','transportation'])).combine_chunks().fill_null(False))
print('bat',len(X),collections.Counter(x[1] for x in X),flush=True); pose(X,1); ecrit()
