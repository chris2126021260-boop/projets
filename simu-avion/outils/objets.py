"""Pistes, taxiways, aires et bâtiments réels (Overture Maps, licence ODbL) -> un JSON par aéroport."""
import os, json, math, concurrent.futures as cf, numpy as np
import pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow.compute as pc, shapely, shapely.affinity
from rasterio.warp import transform as tf
from lieux import LIEUX
R='overturemaps-us-west-2/release/2026-12-16.0/theme='; OUT='../jeu/donnees'
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
def crs(la,lo): return f'+proj=aeqd +lat_0={la} +lon_0={lo} +datum=WGS84 +units=m'
def boite(la,lo,r): d=r/111000; e=d/math.cos(math.radians(la)); return lo-e,la-d,lo+e,la+d
def lire(theme,cols,r):
    B={k:boite(v[2],v[3],r) for k,v in LIEUX.items()}; res={k:[] for k in LIEUX}
    L=[f.path for f in S.get_file_info(fs.FileSelector(R+theme)) if f.path.endswith('parquet')]
    def un(p):
        f=pq.ParquetFile(S.open_input_file(p)); md=f.metadata; ix={md.schema.column(i).path:i for i in range(md.num_columns)}; o=[]
        for g in range(md.num_row_groups):
            s=lambda n:md.row_group(g).column(ix['bbox.'+n]).statistics
            a=(s('xmin').min,s('ymin').min,s('xmax').max,s('ymax').max)
            K=[k for k,b in B.items() if a[0]<=b[2] and a[2]>=b[0] and a[1]<=b[3] and a[3]>=b[1]]
            if not K: continue
            t=f.read_row_group(g,columns=cols+['bbox'])
            bb=t['bbox'].combine_chunks(); x=bb.field('xmin').to_numpy(); y=bb.field('ymin').to_numpy()
            for k in K:
                b=B[k]; m=(x>=b[0])&(x<=b[2])&(y>=b[1])&(y<=b[3])
                if m.any(): o.append((k,t.filter(m).drop(['bbox']).to_pylist()))
        return o
    with cf.ThreadPoolExecutor(24) as ex:
        for o in ex.map(un,L):
            for k,v in o: res[k]+=v
    return res
def proj(g,c):
    def f(a): x,y=tf('EPSG:4326',c,a[:,0],a[:,1]); return np.column_stack([x,-np.array(y)])   # x est, z sud
    return shapely.transform(g,f)
def main():
    inf=lire('base/type=infrastructure',['geometry','subtype','class','names','height','source_tags'],20000); print('infra',{k:len(v) for k,v in inf.items()},flush=True)
    bat=lire('buildings/type=building',['geometry','height','num_floors','class','subtype'],19000); print('bat',{k:len(v) for k,v in bat.items()},flush=True)
    for k,(nom,ville,la,lo) in LIEUX.items():
        c=crs(la,lo); P=[];T=[];A=[];M=[]; rd=lambda a:[round(float(v),1) for v in a]
        for o in inf[k]:
            if o['subtype'] not in('airport','tower'): continue
            g=proj(shapely.from_wkb(o['geometry']),c); cl=o['class']; tags=dict(o['source_tags'] or [])
            nm=tags.get('ref') or (o['names'] or {}).get('primary') or ''
            if o['subtype']=='tower':
                if (o['height'] or 0)>60: p=g.centroid; M.append(rd([p.x,p.y,o['height']]))
                continue
            if cl=='runway':
                if g.geom_type=='LineString' and g.length>700 : q=np.array(g.coords); P.append(dict(n=nm,l=float(tags.get('width') or 0) if str(tags.get('width') or '0').replace('.','',1).isdigit() else 0,p=rd([*q[0],*q[-1]]),s=str(tags.get('surface') or '')))
                elif g.geom_type=='Polygon': P.append(dict(n=nm,poly=1,p=rd(np.array(g.minimum_rotated_rectangle.exterior.coords)[:4].ravel())))
            elif cl in('taxiway','taxilane') and g.geom_type=='LineString': T.append([nm if cl=='taxiway' else '']+rd(np.array(g.simplify(.4).coords).ravel()))
            elif cl=='apron' and 'Polygon' in g.geom_type:
                for q in getattr(g,'geoms',[g]): A.append(rd(np.array(q.exterior.simplify(1).coords).ravel()))
        H=[]
        # premier tri vectorisé sur les boîtes englobantes, puis calcul exact des bâtiments retenus
        G=shapely.from_wkb([o['geometry'] for o in bat[k]]); bb=shapely.bounds(G); kx=111320*math.cos(math.radians(la)); ky=110900
        X=((bb[:,0]+bb[:,2])/2-lo)*kx; Y=((bb[:,1]+bb[:,3])/2-la)*ky; D=np.hypot(X,Y); AR=shapely.area(G)*kx*ky
        h0=np.array([o['height'] or (o['num_floors'] or 0)*3.3 for o in bat[k]],float); HH=np.where(h0>0,h0,5+np.minimum(9,np.sqrt(AR)/9))
        PR=AR*HH/(1+(D/2600)**2)*np.where(h0>45,3,1)
        for i in np.argsort(-PR)[:14500]:
            g=proj(G[i],c); H.append((PR[i],g,HH[i],g.area,'',D[i]))
        H.sort(key=lambda t:-t[0]); B=[];Q=[]
        for pr,g,h,a,cl,d in H[:14000]:
            r=g.minimum_rotated_rectangle
            if r.geom_type!='Polygon': continue
            q=np.array(r.exterior.coords); u=q[1]-q[0]; v=q[2]-q[1]; lu,lv=np.hypot(*u),np.hypot(*v)
            if a>2500 and d<7000 and a/r.area<.82 and g.geom_type=='Polygon':   # grandes formes complexes : contour exact
                Q.append([round(float(h),1)]+rd(np.array(g.exterior.simplify(1.5).coords)[:-1].ravel())); continue
            f=(a/r.area)**.5 if a/r.area<.75 else 1
            m=q[:4].mean(0); B.append([round(float(m[0])),round(float(m[1])),round(float(lu*f),1),round(float(lv*f),1),round(float(h),1),round(math.degrees(math.atan2(u[1],u[0])))%180])
        json.dump(dict(code=k,nom=nom,ville=ville,lat=la,lon=lo,pistes=P,taxi=T,aires=A,mats=M,bat=B,poly=Q),open(f'{OUT}/{k}.json','w'),ensure_ascii=False,separators=(',',':'))
        print(k,[(p['n'],p.get('l'),'poly' if p.get('poly') else round(math.hypot(p['p'][2]-p['p'][0],p['p'][3]-p['p'][1]))) for p in P if not p.get('poly')],len(T),len(A),'mats',len(M),'bat',len(B),len(Q),os.path.getsize(f'{OUT}/{k}.json')//1024,'Ko',flush=True)
main()
