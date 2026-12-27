"""Rues, maisons, jardins, commerces et relief fin de trois régions : La Réunion, Maurice et le Haut-Rhin.
Sources : BD TOPO, RGE ALTI et photos aériennes de l'IGN (Licence Ouverte 2.0) ; Overture Maps / OpenStreetMap (ODbL) ;
Open Buildings 2.5D de Google (CC BY 4.0) pour les hauteurs à Maurice.
  python3 villes.py [zone]     rues et bâtiments → jeu/donnees/villes/<bloc>.bin (photos aériennes : photos.py)
Une case fait 0,01° de côté (1,1 km environ), un bloc regroupe 10 × 10 cases."""
import threading,sys,os,io,json,math,time,glob,gzip,struct,sqlite3,collections,warnings,concurrent.futures as cf,multiprocessing as mp
import numpy as np,shapely,requests
from shapely import STRtree
warnings.filterwarnings('ignore')
ICI=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(ICI,'../jeu/donnees/villes'); BRUT=os.environ.get('BRUT','/tmp/villes')
Z={'reunion':dict(b=(55.20,-21.40,55.86,-20.86),bd=('BDTOPO_3-5_TOUSTHEMES_GPKG_RGR92UTM40S_D974_2026-09-15',2975),dep=None,r=0),
   'maurice':dict(b=(57.29,-20.54,57.83,-19.96),bd=None,dep=None,r=1),
   'hautrhin':dict(b=(6.83,47.41,7.65,48.33),bd=('BDTOPO_3-5_TOUSTHEMES_GPKG_LAMB93_D068_2026-09-15',2154),dep='68',r=2)}
OV='overturemaps-us-west-2/release/';VOV='2026-12-16.0'; U=20000; ND=49; PAS=.01
# genres de bâtiments, de routes, de surfaces, d'objets (mêmes numéros dans jeu/js/ville-t.js)
MAISON,IMMEUBLE,COMMERCE,USINE,ECOLE,EGLISE,ANNEXE,SERRE,ABRI,MOSQUEE,TEMPLE,HOTEL,HOPITAL,MAIRIE,GARE,CHATEAU,TOUR,GRADIN=range(18)
AUTOROUTE,RAPIDE,PRINC,SECOND,TERT,RESID,SERVICE,ZONE30,PIETON,EMPIERREE,CHEMIN,SENTIER,TROTTOIR,CYCLE,ESCALIER,RAIL,TRAM=range(17)
def poids(a): return a.astype('<i2').tobytes()
def lire_overture(zone):
    import pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc
    os.makedirs(BRUT,exist_ok=True); B=Z[zone]['b']; J={'bat':('theme=buildings/type=building',['geometry','height','num_floors','class','names']),'rue':('theme=transportation/type=segment',['geometry','subtype','class','names','width_rules','road_surface','road_flags','access_restrictions']),
      'eau':('theme=base/type=water',['geometry','subtype','class']),'usage':('theme=base/type=land_use',['geometry','subtype','class']),'nature':('theme=base/type=land',['geometry','subtype','class']),'infra':('theme=base/type=infrastructure',['geometry','subtype','class','names']),
      'lieu':('theme=places/type=place',['geometry','names','basic_category','confidence','addresses'])}
    S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY')); R={}
    def base(): # seules les dernières versions restent en ligne : la version voulue, sinon la plus récente
        l=sorted(f.base_name for f in S.get_file_info(fs.FileSelector(OV)) if f.type==fs.FileType.Directory); return OV+(VOV if VOV in l else l[-1])+'/'
    for k,(t,cols) in J.items():
        f0=f'{BRUT}/{zone}-{k}.parquet'
        if not os.path.exists(f0):
            def un(p):
                for essai in range(5):
                    try:
                        f=pq.ParquetFile(p,filesystem=S);m=f.metadata;ix={m.schema.column(i).path:i for i in range(m.num_columns)};o=[]
                        for g in range(m.num_row_groups):
                            s=lambda n:m.row_group(g).column(ix['bbox.'+n]).statistics
                            if s('xmin').min<=B[2] and s('xmax').max>=B[0] and s('ymin').min<=B[3] and s('ymax').max>=B[1]:
                                T=f.read_row_group(g,columns=cols+['bbox']);b=lambda n:pc.struct_field(T['bbox'],n)
                                o.append(T.filter(pc.and_(pc.and_(pc.less_equal(b('xmin'),B[2]),pc.greater_equal(b('xmax'),B[0])),pc.and_(pc.less_equal(b('ymin'),B[3]),pc.greater_equal(b('ymax'),B[1])))).drop(['bbox']))
                        return o
                    except OSError as e: err=e; time.sleep(2)
                raise err
            with cf.ThreadPoolExecutor(12) as ex: L=[x for r in ex.map(un,[f.path for f in S.get_file_info(fs.FileSelector(base()+t)) if f.path.endswith('parquet')]) for x in r]
            pq.write_table(pa.concat_tables(L),f0+'.tmp'); os.rename(f0+'.tmp',f0)
        T=pq.read_table(f0); R[k]={c:(shapely.from_wkb(np.array(T[c].to_pylist(),dtype=object)) if c=='geometry' else T[c].to_pylist()) for c in T.schema.names if c!='bbox'}; print(zone,k,T.num_rows,flush=True)
    return R
def ouvrir_ign(zone):
    n,srs=Z[zone]['bd']; d=f'{BRUT}/{n}'; g=glob.glob(d+'/**/*.gpkg',recursive=True)
    if not g:
        import py7zr; os.makedirs(d,exist_ok=True); a=d+'.7z'
        if not os.path.exists(a):
            for k in range(4):
                try:
                    with requests.get(f'https://data.geopf.fr/telechargement/download/BDTOPO/{n}/{n}.7z',stream=True,timeout=120) as r:
                        r.raise_for_status()
                        with open(a+'.tmp','wb') as f:
                            for b in r.iter_content(1<<20): f.write(b)
                    os.rename(a+'.tmp',a); break
                except requests.RequestException as e: print('nouvel essai',e,flush=True); time.sleep(10)
        with py7zr.SevenZipFile(a) as z: z.extract(path=d,targets=[x for x in z.getnames() if x.endswith('.gpkg') and '..' not in x])
        g=glob.glob(d+'/**/*.gpkg',recursive=True)
    from pyproj import Transformer
    t=Transformer.from_crs(srs,4326,always_xy=True); c=sqlite3.connect(g[0])
    def geo(b):
        e={0:0,1:32,2:48,3:48,4:64}[b[3]>>1&7]; return bytes(b[8+e:])
    def lit(q,z=False):
        L=c.execute(q).fetchall(); G3=shapely.from_wkb(np.array([geo(r[0]) for r in L],dtype=object)); G=shapely.force_2d(G3)
        if z: lit.z=G3
        xy=shapely.get_coordinates(G); x,y=t.transform(xy[:,0],xy[:,1]); return shapely.set_coordinates(G,np.column_stack([x,y])),[r[1:] for r in L]
    return lit
def aire_m2(G,la): k=111320.; return shapely.area(G)*k*k*math.cos(math.radians(la))
class Tuiles:
    def __init__(s): s.d=collections.defaultdict(lambda:collections.defaultdict(list)); s.noms=collections.defaultdict(dict)
    def nom(s,k,n):
        if not n: return 0
        d=s.noms[k]; return d.setdefault(n,len(d)+1)
def cle(x,y): return (math.floor(y/PAS+1e-9),math.floor(x/PAS+1e-9))
def local(k,xy): return np.clip(np.round(np.column_stack([(xy[:,0]/PAS-k[1])*U,(xy[:,1]/PAS-k[0])*U])),-32000,32000).astype(np.int32)
def delta(P): return np.vstack([P[:1],np.diff(P,axis=0)])
def cases(g):
    b=shapely.bounds(g); a,o=cle(b[0],b[1]); c,p=cle(b[2],b[3]); return [(i,j) for i in range(a,c+1) for j in range(o,p+1)]
def morceaux(g,ligne=False):
    c=cases(g)
    if len(c)==1: yield c[0],g; return
    for k in c:
        h=shapely.clip_by_rect(g,k[1]*PAS,k[0]*PAS,(k[1]+1)*PAS,(k[0]+1)*PAS)
        if not h.is_empty: yield k,h
OV_BAT={**dict.fromkeys(['apartments','dormitory','residential_block'],IMMEUBLE),**dict.fromkeys(['commercial','retail','supermarket','kiosk','office','service','car_repair'],COMMERCE),**dict.fromkeys(['industrial','warehouse','hangar','factory','barn','farm_auxiliary','stable','cowshed','farm','storage_tank','silo','digester','sty','slurry_tank','transformer_tower'],USINE),
  **dict.fromkeys(['school','university','college','kindergarten','sports_hall','sports_centre','library','public','civic','stadium','community_centre'],ECOLE),**dict.fromkeys(['church','chapel','cathedral','monastery','religious','shrine','presbytery'],EGLISE),'mosque':MOSQUEE,'temple':TEMPLE,'hindu_temple':TEMPLE,'hotel':HOTEL,'hospital':HOPITAL,'government':MAIRIE,'train_station':GARE,'transportation':GARE,'castle':CHATEAU,
  **dict.fromkeys(['garage','garages','shed','hut','carport','boathouse'],ANNEXE),'greenhouse':SERRE,'roof':ABRI,'shelter':ABRI,'grandstand':GRADIN}
OV_RUE={'motorway':(AUTOROUTE,10.5),'trunk':(RAPIDE,7.5),'primary':(PRINC,7),'secondary':(SECOND,6.2),'tertiary':(TERT,5.8),'residential':(RESID,5),'unclassified':(RESID,4.6),'living_street':(ZONE30,4.6),'service':(SERVICE,3.3),'unknown':(SERVICE,3.2),'pedestrian':(PIETON,4),'track':(CHEMIN,2.8),'path':(SENTIER,1.2),'bridleway':(SENTIER,1.5),'footway':(TROTTOIR,1.7),'cycleway':(CYCLE,2.4),'steps':(ESCALIER,2),'standard_gauge':(RAIL,2.6),'narrow_gauge':(RAIL,2),'light_rail':(TRAM,2.6),'tram':(TRAM,2.6),'monorail':(TRAM,2.6)}
# surfaces : 0 herbe 1 pré 2 champ 3 vigne 4 verger 5 canne 6 bois feuillu 7 conifères 8 lande 9 terrain de sport 10 aire de jeux 11 parc 12 cimetière 13 parking 14 place pavée 15 sable 16 roche 17 eau 18 mer 19 piscine 20 marais 21 golf 22 quartier habité 23 zone d'activité 24 bananeraie 25 stade 26 jardin
SURF={('managed','grass'):0,('agriculture','meadow'):1,('grass','grassland'):1,('grass','grass'):0,('agriculture','farmland'):2,('horticulture','vineyard'):3,('horticulture','orchard'):4,('forest','wood'):6,('forest','forest'):6,('shrub','scrub'):8,('shrub','heath'):8,('shrub','shrubbery'):8,('recreation','pitch'):9,('recreation','track'):25,('recreation','playground'):10,('park','park'):11,('cemetery','cemetery'):12,('transit','parking'):13,
  ('pedestrian','pedestrian'):14,('pedestrian','plaza'):14,('sand','beach'):15,('sand','sand'):15,('rock','bare_rock'):16,('rock','scree'):16,('rock','shingle'):16,('wetland','wetland'):20,('golf','fairway'):21,('golf','green'):21,('golf','tee'):21,('golf','bunker'):15,('residential','residential'):22,('developed','industrial'):23,('developed','retail'):23,('developed','commercial'):23,('horticulture','garden'):26,('horticulture','allotments'):26,('horticulture','flowerbed'):26,('human_made','swimming_pool'):19}
# objets ponctuels : 0 feuillu 1 conifère 2 palmier 3 lampadaire 4 banc 5 arrêt de bus 6 borne incendie 7 feu tricolore 8 poteau électrique 9 pylône 10 passage piéton 11 stop 12 cédez 13 corbeille 14 croix 15 antenne 16 fontaine 17 barrière 18 boîte aux lettres 19 éolienne
PTS={'tree':0,'street_lamp':3,'bench':4,'bus_stop':5,'fire_hydrant':6,'traffic_signals':7,'power_pole':8,'catenary_mast':8,'power_tower':9,'crossing':10,'stop':11,'give_way':12,'waste_basket':13,'wayside_cross':14,'communication_tower':15,'mobile_phone_tower':15,'fountain':16,'post_box':18}
# lignes : 0 haie 1 mur 2 clôture 3 mur de soutènement 4 glissière 5 alignement d'arbres 6 ligne électrique
LIG={'hedge':0,'wall':1,'fence':2,'retaining_wall':3,'guard_rail':4,'city_wall':1,'tree_row':5,'power_line':6,'minor_line':6}
def faire(zone):
    t0=time.time(); I=Z[zone]; O=lire_overture(zone); T=Tuiles(); B=I['b']; la=(B[1]+B[3])/2; r=I['r']; France=None; lit=None; rues=[]; lieux=[]
    if I['bd']:
        lit=ouvrir_ign(zone); D,dn=lit('select geometrie,code_insee from departement'); France=shapely.union_all(shapely.simplify(shapely.make_valid(D),.0003)); shapely.prepare(France)
    if I['dep']: garde=shapely.buffer(D[[x[0] for x in dn].index(I['dep'])],.012); shapely.prepare(garde)
    else: garde=None
    dedans=lambda k:garde is None or shapely.intersects(garde,shapely.box(k[1]*PAS,k[0]*PAS,(k[1]+1)*PAS,(k[0]+1)*PAS))
    memo={}
    def ok(k):
        if k not in memo: memo[k]=B[0]<=(k[1]+.5)*PAS<=B[2] and B[1]<=(k[0]+.5)*PAS<=B[3] and dedans(k)
        return memo[k]
    # ---- bâtiments
    def bat(G,infos):
        P=shapely.get_parts(G,return_index=True) if (shapely.get_type_id(G)==6).any() else (G,np.arange(len(G))); G=P[0]; ix=P[1]; k_=shapely.get_type_id(G)==3; G=G[k_]; ix=ix[k_]
        G=shapely.simplify(shapely.get_exterior_ring(G),2.2e-6); c=shapely.centroid(G); X,Y=shapely.get_x(c),shapely.get_y(c); A=aire_m2(shapely.polygons(G),la); n=0
        for g,i,x,y,a in zip(G,ix,X,Y,A):
            if a<5: continue
            k=cle(x,y)
            if not ok(k): continue
            xy=shapely.get_coordinates(g)[:-1]
            if len(xy)<3: continue
            if len(xy)>250: xy=xy[::len(xy)//250+1]
            t,h,rh,toit,mur=infos(i,a,x,y); T.d[k]['B'].append((len(xy),t,int(min(255,max(4,round(h*4)))),int(min(255,round(rh*10))),toit,mur,delta(local(k,xy)))); n+=1
        return n
    ob=O['bat']; oc=[OV_BAT.get(c) for c in ob['class']]; spe=[i for i,c in enumerate(oc) if c in(ECOLE,MOSQUEE,TEMPLE,HOTEL,HOPITAL,MAIRIE,GARE,CHATEAU,COMMERCE)]; arb=STRtree(ob['geometry'][spe]) if spe else None
    if lit:
        G,A=lit("select geometrie,nature,usage_1,construction_legere,nombre_de_logements,nombre_d_etages,materiaux_des_murs,materiaux_de_la_toiture,hauteur,altitude_minimale_toit,altitude_maximale_toit from batiment where etat_de_l_objet='En service'")
        qi,qj=arb.query(shapely.centroid(G),predicate='within') if arb else ([],[]); vu={int(i):oc[spe[int(j)]] for i,j in zip(qi,qj)}
        c1=lambda s:next((int(q) for q in (s or '') if q in '12345679'),0)
        def inf(i,a,x,y):
            n,u,leg,lo,et,mm,mt,h,t0_,t1_=A[i]; h=h or (et*2.9+.6 if et else 3.2 if a<60 else 4.5); v=vu.get(i)
            if v is not None: t=v
            elif n in('Eglise','Chapelle'): t=EGLISE
            elif n=='Serre': t=SERRE
            elif n=='Tribune': t=GRADIN
            elif n in('Château',): t=CHATEAU
            elif n in('Tour, donjon','Silo','Moulin à vent'): t=TOUR
            elif leg: t=ABRI if a<120 else USINE
            elif u=='Commercial et services': t=COMMERCE
            elif n=='Industriel, agricole ou commercial' or u in('Industriel','Agricole'): t=USINE
            elif u=='Sportif': t=ECOLE
            elif u=='Annexe' or a<28: t=ANNEXE
            elif (lo or 0)>=4 or h>11 or a>700: t=IMMEUBLE
            else: t=MAISON
            return t,h,(max(0,min(12,t1_-t0_)) if t0_ is not None and t1_ is not None else 0),c1(mt),c1(mm)
        print(zone,'bâtiments IGN',bat(G,inf),'%.0fs'%(time.time()-t0),flush=True)
        dehors=~shapely.contains(France,shapely.centroid(ob['geometry'])); 
    else: dehors=np.ones(len(ob['geometry']),bool)
    H=None
    if zone=='maurice': H=hauteurs()
    J=np.nonzero(dehors)[0]
    def inf2(i,a,x,y):
        i=J[i]; c=ob['class'][i]; t=oc[i]; h=ob['height'][i]; f=ob['num_floors'][i]; u=abs(hash((round(x*1e5),round(y*1e5))))%1000/1000
        if not h and f: h=f*3+.4
        if not h and H: h=H(x,y)
        if not h: h={None:3.3 if a<55 else 4+u*3.2 if a<260 else 6+u*4}.get(t,3 if t in(ANNEXE,ABRI) else 9+u*7 if t==IMMEUBLE else 6+u*3)
        if t is None: t=ANNEXE if a<28 else IMMEUBLE if h>10.5 or a>900 else MAISON
        return t,min(h,63),0,(4 if r==1 and u<.72 else 9 if r==1 else 0),0
    print(zone,'bâtiments Overture',bat(ob['geometry'][J],inf2),'%.0fs'%(time.time()-t0),flush=True)
    # ---- rues
    def ligne(g,t,w,fl,nom,sec='R',haut=None):
        pont=sec=='R' and fl&4; Zp=None
        if pont: # altitude du tablier : celle de l'IGN, sinon d'une rive à l'autre
            c=shapely.get_coordinates(g); L=shapely.length(g); c0,c1=c[0],c[-1]
            if haut is not None and len(haut)>1 and min(v for _,v in haut)>-20: hx=[a for a,_ in haut]; hy=[v for _,v in haut]
            else: hx=[0,L]; hy=[alti(zone,*c0),alti(zone,*c1)]
            Zp=lambda q:np.interp(shapely.line_locate_point(g,shapely.points(q)),hx,hy)
        for k,h in morceaux(g):
            if not ok(k): continue
            for p in shapely.get_parts(h):
                xy=shapely.get_coordinates(p)
                if len(xy)<2: continue
                for q in range(0,len(xy)-1,200): T.d[k][sec].append((min(201,len(xy)-q),t,int(min(255,max(1,round(w*10)))),fl,T.nom(k,nom),delta(local(k,xy[q:q+201])),np.round(Zp(xy[q:q+201])*10) if Zp else None))
    nr=0
    if lit:
        G,A=lit("select geometrie,nature,importance,position_par_rapport_au_sol,nombre_de_voies,largeur_de_chaussee,sens_de_circulation,urbain,coalesce(nullif(nom_voie_ban_gauche,''),nullif(nom_voie_ban_droite,''),nullif(nom_collaboratif_gauche,''),cpx_numero) from troncon_de_route where fictif=0 and nature<>'Bac ou liaison maritime'",True)
        G2=shapely.simplify(G,1.5e-6)
        for g,g0,g3,(n,im,pos,nv,la_,se,ur,nom) in zip(G2,G,lit.z,A):
            t={'Type autoroutier':AUTOROUTE,'Route à 2 chaussées':RAPIDE,'Bretelle':TERT,'Route empierrée':EMPIERREE,'Chemin':CHEMIN,'Sentier':SENTIER,'Escalier':ESCALIER}.get(n)
            if t is None: t={'1':RAPIDE,'2':PRINC,'3':SECOND,'4':TERT}.get(im,RESID if nom else SERVICE)
            w=la_ or {SENTIER:1.1,CHEMIN:2.6,EMPIERREE:3.2,ESCALIER:1.8,SERVICE:3.2}.get(t,4.2); w=max(w,{SENTIER:1.1,ESCALIER:1.6}.get(t,2.6))
            fl=(1 if se=='Sens direct' else 2 if se=='Sens inverse' else 0)|(4 if pos in('1','2','3') else 8 if pos in('-1','-2') else 0)|(16 if n=='Rond-point' else 0)|(64 if ur else 0); ht=None
            if fl&4 and shapely.get_type_id(g)==1:
                q=shapely.get_coordinates(g0); z=shapely.get_coordinates(g3,include_z=True)[:,2]; d=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(q,axis=0).T))]); d*=shapely.length(g)/(d[-1] or 1); ht=list(zip(d,z))
            ligne(g,t,w,fl,nom,haut=ht); nr+=1
        rd=~shapely.contains(France,O['rue']['geometry'])
    else: rd=np.ones(len(O['rue']['geometry']),bool)
    R=O['rue']
    for i,g in enumerate(R['geometry']):
        c=R['class'][i]; d=OV_RUE.get(c)
        if not d or not rd[i] and d[0] not in(TROTTOIR,CYCLE,PIETON,RAIL,TRAM,ESCALIER): continue
        fv={v for f in (R['road_flags'][i] or []) for v in f['values'] if not f.get('between') or f['between'][1]-f['between'][0]>.5}; sf=(R['road_surface'][i] or [{}])[0].get('value'); t,w=d
        if R['width_rules'][i]: w=R['width_rules'][i][0]['value'] or w
        se=0
        for a in R['access_restrictions'][i] or []:
            wh=a.get('when') or {}
            if a.get('access_type')=='denied' and wh.get('heading')=='backward' and not wh.get('mode'): se=1
        ligne(g,t,w,se|(4 if 'is_bridge' in fv else 0)|(8 if 'is_tunnel' in fv else 0)|(32 if sf in('unpaved','gravel','dirt') else 0)|(64 if r==1 and t in(RESID,ZONE30) else 0),(R['names'][i] or {}).get('primary')); nr+=1
    print(zone,'rues',nr,'%.0fs'%(time.time()-t0),flush=True)
    # ---- surfaces
    def surface(g,t):
        for k,h in morceaux(g):
            if not ok(k): continue
            for p in shapely.get_parts(h):
                if shapely.get_type_id(p)!=3 or p.area<2e-10: continue
                for j,a in enumerate([p.exterior,*p.interiors]):
                    xy=shapely.get_coordinates(a)[:-1]
                    if len(xy)>2: T.d[k]['S'].append((len(xy),t|(128 if j else 0),delta(local(k,xy))))
    ns=0
    for s in('usage','nature','eau','infra'):
        for g,a,b in zip(O[s]['geometry'],O[s]['subtype'],O[s]['class']):
            ty=shapely.get_type_id(g)
            if ty in(3,6):
                t=SURF.get((a,b)); t=18 if b in('ocean','lagoon') else 17 if s=='eau' and t is None and a not in('physical','spring') and b not in('swimming_pool',) else t
                if t is None: continue
                if t==6 and lit and shapely.intersects(France,g): continue
                surface(shapely.simplify(g,3e-6),t); ns+=1
            elif ty in(1,5):
                t=LIG.get(b)
                if t is not None:
                    ligne(shapely.simplify(g,2e-6),t,1,0,None,'L')
                elif s=='eau' and a in('stream','river','canal'): ligne(shapely.simplify(g,3e-6),20 if a=='stream' else 21,1.6 if a=='stream' else 6 if a=='river' else 3,0,None,'L')
            elif ty==0:
                t=PTS.get(b)
                if t is not None:
                    x,y=g.x,g.y;k=cle(x,y)
                    if ok(k): T.d[k]['P'].append((2 if t==0 and r<2 and abs(hash((round(x*1e6),1)))%3==0 else t,)+tuple(local(k,np.array([[x,y]]))[0]))
    if lit:
        G,A=lit("select geometrie,nature from zone_de_vegetation")
        for g,(n,) in zip(shapely.simplify(shapely.make_valid(G),4e-6),A):
            t={'Haie':6,'Vigne':3,'Verger':4,'Canne à sucre':5,'Bananeraie':24,'Lande ligneuse':8,'Forêt fermée de conifères':7,'Forêt fermée mixte':7}.get(n,6); surface(g,t); ns+=1
        G,A=lit("select geometrie,nature from surface_hydrographique where nature<>'Ravine'")
        for g in shapely.simplify(shapely.make_valid(G),3e-6): surface(g,17); ns+=1
        G,A=lit("select geometrie,nature from terrain_de_sport")
        for g,(n,) in zip(G,A): surface(g,19 if n=='Bassin de natation' else 9); ns+=1
        G,A=lit("select geometrie,nature from construction_ponctuelle")
        for g,(n,) in zip(G,A):
            t={'Croix':14,'Calvaire':14,'Antenne':15,'Eolienne':19}.get(n)
            if t: 
                p=shapely.get_parts(g)[0];k=cle(p.x,p.y)
                if ok(k): T.d[k]['P'].append((t,)+tuple(local(k,np.array([[p.x,p.y]]))[0]))
        for ta,t in(('construction_lineaire',None),):
            G,A=lit("select geometrie,nature from construction_lineaire where nature in ('Mur','Mur de soutènement','Clôture','Mur anti-bruit')")
            for g,(n,) in zip(G,A): ligne(g,{'Mur':1,'Clôture':2}.get(n,3),1,0,None,'L')
    print(zone,'surfaces',ns,'%.0fs'%(time.time()-t0),flush=True)
    # ---- adresses, noms de rues, commerces
    com=lambda s:s
    if lit:
        G,A=lit("select geometrie,numero,suffixe,nom_voie,nom_commune from adresse_ban where numero is not null"); vr={}
        for g,(nu,su,vo,co) in zip(G,A):
            p=shapely.get_parts(g)[0] if shapely.get_type_id(g)>3 else g; k=cle(p.x,p.y)
            if not ok(k): continue
            T.d[k]['A'].append((min(65535,int(nu)),{'bis':1,'ter':2,'quater':3}.get((su or '').lower(),ord(su[0].upper())-60 if su and su[0].isalpha() else 0)&255,T.nom(k,vo))+tuple(local(k,np.array([[p.x,p.y]]))[0]))
            if vo: vr.setdefault((vo,co or ''),[]).append((p.x,p.y))
        G,A=lit("select geometrie,nom_voie_ban,nom_commune from voie_nommee")
        for g,(vo,co) in zip(G,A):
            if vo and (vo,co or '') not in vr and not g.is_empty:
                p=shapely.line_interpolate_point(shapely.get_parts(g)[0],.5,normalized=True) if shapely.get_type_id(g) in(1,5) else shapely.centroid(g)
                if ok(cle(p.x,p.y)): vr[(vo,co or '')]=[(p.x,p.y)]
        for (vo,co),l in vr.items(): m=l[len(l)//2]; rues.append((vo,co,m[1],m[0]))
        G,A=lit("select geometrie,toponyme from zone_d_habitation where toponyme is not null"); 
        for g,(n,) in zip(G,A):
            p=shapely.centroid(g)
            if ok(cle(p.x,p.y)): lieux.append((n,'',p.y,p.x,'quartier'))
    L=O['lieu']; loc=[((a or [{}])[0].get('locality') or '') for a in L['addresses']]
    if not lit: # commune la plus fréquente parmi les commerces voisins
        i_=[i for i,l in enumerate(loc) if l]; at=STRtree(L['geometry'][i_]); vr={}
        for g,n,c in zip(R['geometry'],R['names'],R['class']):
            if n and n.get('primary') and c in OV_RUE:
                p=shapely.line_interpolate_point(g,.5,normalized=True); co=loc[i_[int(at.nearest(p))]]; vr.setdefault((n['primary'],co),(p.x,p.y))
        for (vo,co),m in vr.items(): rues.append((vo,co,m[1],m[0]))
    CAT={'restaurant':1,'casual_eatery':1,'fast_food_restaurant':1,'pizzaria':1,'bar':2,'cafe':2,'coffee_shop':2,'bakery':3,'food_and_beverage_store':4,'convenience_store':4,'supermarket':4,'grocery_store':4,'pharmacy_and_drug_store':5,'bank_or_credit_union':6,'financial_service':6,'gas_station':7,'hotel':8,'lodging':8,'fashion_and_apparel_store':9,'personal_or_beauty_service':10,'hair_salon':10,'beauty_salon':10,'school':11,'place_of_learning':11,'education':11,'preschool':11,'specialty_school':11,'college_or_university':11,'christian_place_of_worship':12,'place_of_worship':12,'government_office':13,'post_office':14,'automotive_service':15,'auto_dealer':15,'hospital':16,'health_care':16,'doctor':16,'beach':17,'sport_or_fitness_facility':18,'gym':18,'shopping':9,'flowers_and_gifts_store':9}
    nl=0
    for g,n,c,cf_,co in zip(L['geometry'],L['names'],L['basic_category'],L['confidence'],loc):
        n=(n or {}).get('primary')
        if not n or cf_<.55 or len(n)>60: continue
        k=cle(g.x,g.y)
        if not ok(k): continue
        t=CAT.get(c,0); T.d[k]['M'].append((t,T.nom(k,n))+tuple(local(k,np.array([[g.x,g.y]]))[0])); nl+=1
        if cf_>.75 and (t in(11,12,13,16,17,8) or c in('historic_site','museum','stadium','park','shopping_mall','shopping_center','airport','library','cemetery')): lieux.append((n,co,g.y,g.x,'lieu'))
    print(zone,'commerces',nl,'rues nommées',len(rues),'%.0fs'%(time.time()-t0),flush=True)
    ecrire(zone,T,rues,lieux); print(zone,'fini %.0fs'%(time.time()-t0),flush=True)
SN={}; VER=threading.Lock()
def sol_nu(zone): # relief mondial : les toits y dépassent ; en terrain doux, on garde le sol entre les bâtiments
    from scipy import ndimage as nd
    with VER:
        if zone in SN: return SN[zone]
        b=Z[zone]['b']; m=10*(ND-1); A=range(math.floor(b[1]/PAS/10)*10,math.floor(b[3]/PAS/10)*10+1,10); O=range(math.floor(b[0]/PAS/10)*10,math.floor(b[2]/PAS/10)*10+1,10); M=np.zeros((len(A)*m+1,len(O)*m+1),np.float32); p=PAS/(ND-1)
        for i,a in enumerate(A):
            for j,o in enumerate(O): M[i*m:i*m+m+1,j*m:j*m+m+1]=terrarium(o*PAS,a*PAS,m+1,p)
        e=nd.minimum_filter(M,11); ou=nd.gaussian_filter(nd.maximum_filter(e,11),2.5); g=nd.gaussian_filter(e,7); gy,gx=np.gradient(g,23.); k=np.clip((.13-np.hypot(gx,gy))/.06,0,1); k=nd.gaussian_filter(k,3); doux=nd.gaussian_filter(M,1.2)
        R=doux+(np.minimum(ou,doux)-doux)*k; R=np.where(M<=.5,np.minimum(M,R),np.maximum(R,.6)); print(zone,'sol nu : écart moyen',float((M-R).mean()),'max',float((M-R).max()),flush=True)
        SN[zone]={(a,o):R[i*m:i*m+m+1,j*m:j*m+m+1].astype(np.float32) for i,a in enumerate(A) for j,o in enumerate(O)}; return SN[zone]
def relief(zone,a,o): # relief d'un bloc, nœuds tous les 0,01°/(ND-1)
    n=10*(ND-1)+1; p=PAS/(ND-1); x0,y0=o*PAS,a*PAS; f=f'{BRUT}/relief-{zone}-{a}-{o}.npy'
    if os.path.exists(f): return np.load(f)
    if not Z[zone]['bd']: np.save(f,sol_nu(zone)[a,o]); return SN[zone][a,o]
    if Z[zone]['bd']:
        u=f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLES=normal&CRS=EPSG:4326&BBOX={y0-p/2},{x0-p/2},{y0+.1+p/2},{x0+.1+p/2}&WIDTH={n}&HEIGHT={n}&FORMAT=image/x-bil;bits=32'
        for k in range(6):
            try: r=requests.get(u,timeout=90)
            except requests.RequestException: time.sleep(3+k*4); continue
            if r.ok and len(r.content)==n*n*4: h=np.frombuffer(r.content,'<f4').reshape(n,n)[::-1].copy(); break
            time.sleep(3+k*4)
        else: raise RuntimeError('relief '+u)
        h[(h<-50)|(h>5000)]=np.nan
        if np.isnan(h).any(): t=terrarium(x0,y0,n,p); h=np.where(np.isnan(h),t,h)
    np.save(f,h.astype(np.float32)); return h
RB={}
def alti(zone,x,y):
    a,o=math.floor(y/PAS/10+1e-9)*10,math.floor(x/PAS/10+1e-9)*10
    if (a,o) not in RB: RB[a,o]=relief(zone,a,o)
    h=RB[a,o]; m=h.shape[0]-1; return float(h[min(m,round((y/PAS-a)*(ND-1))),min(m,round((x/PAS-o)*(ND-1)))])
MT={}
def telecharge(u):
    for k in range(7):
        try:
            r=requests.get(u,timeout=60); r.raise_for_status(); return r
        except requests.RequestException as e: err=e; time.sleep(1+2*k)
    raise err
def terrarium(x0,y0,n,p,z=13):
    from PIL import Image
    from scipy import ndimage as ndi
    N=2**z; lo=x0+np.arange(n)*p; la=y0+np.arange(n)*p; X=(lo+180)/360*N*256-.5; Y=(1-np.arcsinh(np.tan(np.radians(la)))/np.pi)/2*N*256-.5; i0,i1=int(X[0]//256),int(X[-1]//256)+1; j0,j1=int(Y[-1]//256),int(Y[0]//256)+1; g=np.zeros(((j1-j0+1)*256,(i1-i0+1)*256),np.float32)
    for i in range(i0,i1+1):
        for j in range(j0,j1+1):
            if (i,j) not in MT:
                r=telecharge(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{i}/{j}.png'); a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32); MT[i,j]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
            g[(j-j0)*256:(j-j0+1)*256,(i-i0)*256:(i-i0+1)*256]=MT[i,j]
    g=ndi.gaussian_filter(np.maximum(g,0),.8); return ndi.map_coordinates(g,np.meshgrid(Y-j0*256,X-i0*256,indexing='ij'),order=1).astype(np.float32)
def hauteurs(): # Open Buildings 2.5D (Google) : hauteur mesurée au point donné
    import rasterio; from rasterio.enums import Resampling; from rasterio.warp import transform_bounds; from pyproj import Transformer
    f=f'{BRUT}/maurice-haut.npz'
    if not os.path.exists(f):
        os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5'); x0,y0,x1,y1=[int(v//2*2) for v in transform_bounds('EPSG:4326','EPSG:32740',*Z['maurice']['b'])]; R=2; W,Hh=(x1-x0)//R,(y1-y0)//R; M=np.zeros((Hh,W),np.uint8); L=[]
        for t in telecharge('https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/21_EPSG_32740_2023_06_30.json').json()['tilesets']:
            for s in t['sources']:
                a=s['affineTransform'];X,Y=a['translateX'],a['translateY'];w,h=s['dimensions']['width']*.5,s['dimensions']['height']*.5
                if X<x1 and X+w>x0 and Y>y0 and Y-h<y1: L.append((s['uris'][0],X,Y,w,h))
        def un(q):
            u,X,Y,w,h=q
            with rasterio.open('/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/21'+u) as d: a=d.read(2,out_shape=(int(h/R),int(w/R)),resampling=Resampling.average)
            return np.clip(np.nan_to_num(a)*4,0,255).astype(np.uint8),int((X-x0)//R),int((y1-Y)//R)
        with cf.ThreadPoolExecutor(5) as ex:
            for a,i,j in ex.map(un,L):
                h,w=a.shape;ia,ja=max(0,-i),max(0,-j);ib,jb=min(w,W-i),min(h,Hh-j)
                if ib>ia and jb>ja: M[j+ja:j+jb,i+ia:i+ib]=np.maximum(M[j+ja:j+jb,i+ia:i+ib],a[ja:jb,ia:ib])
        np.savez_compressed(f,h=M,o=[x0,y1,R])
    d=np.load(f); M=d['h']; x0,y1,R=[int(v) for v in d['o']]; t=Transformer.from_crs(4326,32740,always_xy=True)
    def H(x,y):
        X,Y=t.transform(x,y); i,j=int((X-x0)//R),int((y1-Y)//R); a=M[max(0,j-1):j+2,max(0,i-1):i+2]; return float(a.max())/4*1.04+.3 if a.size and a.max()>8 else None
    return H
def coder(k,d,noms,h):
    s=[]; ajoute=lambda i,b:s.append(struct.pack('<cI',i.encode(),len(b))+b)
    u8=lambda l:np.array(l,np.uint8).tobytes(); pts=lambda L:poids(np.vstack(L)) if L else b''
    B=d.get('B',[]); B.sort(key=lambda b:(b[1],b[0]))
    if B: ajoute('B',struct.pack('<I',len(B))+b''.join(u8([b[i] for b in B]) for i in range(6))+pts([b[6] for b in B]))
    for q in 'RL':
        R=d.get(q,[])
        if R: ajoute(q,struct.pack('<I',len(R))+b''.join(u8([x[i] for x in R]) for i in range(4))+np.array([x[4] for x in R],'<u2').tobytes()+pts([x[5] for x in R]))
    Zz=[x[6] for x in d.get('R',[]) if x[6] is not None]
    if Zz: ajoute('Z',poids(np.concatenate(Zz)))
    S=d.get('S',[])
    if S: ajoute('S',struct.pack('<I',len(S))+np.array([x[0] for x in S],'<u2').tobytes()+u8([x[1] for x in S])+pts([x[2] for x in S]))
    P=d.get('P',[])
    if P: ajoute('P',struct.pack('<I',len(P))+u8([p[0] for p in P])+poids(np.array([p[1:] for p in P])))
    M=d.get('M',[])
    if M: ajoute('M',struct.pack('<I',len(M))+u8([m[0] for m in M])+np.array([m[1] for m in M],'<u2').tobytes()+poids(np.array([m[2:] for m in M])))
    A=d.get('A',[])
    if A: ajoute('A',struct.pack('<I',len(A))+np.array([a[0] for a in A],'<u2').tobytes()+u8([a[1] for a in A])+np.array([a[2] for a in A],'<u2').tobytes()+poids(np.array([a[3:] for a in A])))
    if noms: ajoute('N',json.dumps(list(noms),ensure_ascii=False,separators=(',',':')).encode())
    q=np.round(np.maximum(h,-20)*10).astype(np.int32); m=int(q.min()); q=q-m; e=np.diff(q,axis=1,prepend=0); e[1:,0]=np.diff(q[:,0]); ajoute('H',struct.pack('<iH',m,ND)+np.clip(e,-32000,32000).astype('<i2').tobytes())
    return gzip.compress(b''.join(s),9,mtime=0)
def ecrire(zone,T,rues,lieux):
    os.makedirs(OUT,exist_ok=True); bl=collections.defaultdict(list)
    for k in T.d: bl[k[0]//10,k[1]//10].append(k)
    with cf.ThreadPoolExecutor(6) as ex: H=dict(zip(bl,ex.map(lambda b:relief(zone,b[0]*10,b[1]*10),bl)))
    idx={}; tot=0
    for b,l in bl.items():
        h=H[b]; E={}; D=[]; o=0
        for k in sorted(l):
            i,j=(k[0]-b[0]*10)*(ND-1),(k[1]-b[1]*10)*(ND-1); c=coder(k,T.d[k],T.noms.get(k),h[i:i+ND,j:j+ND]); E[f'{k[0]}_{k[1]}']=[o,len(c)]; o+=len(c); D.append(c)
        e=json.dumps(E,separators=(',',':')).encode(); 
        with open(f'{OUT}/{b[0]}_{b[1]}.bin','wb') as f: f.write(struct.pack('<I',len(e))+e+b''.join(D))
        idx[f'{b[0]}_{b[1]}']=len(E); tot+=o
    # cases habitées : photo plus fine
    hab=[k for k in T.d if len(T.d[k].get('B',[]))>=25]; json.dump({'zone':zone,'r':Z[zone]['r'],'b':Z[zone]['b'],'blocs':idx,'habite':[f'{a}_{o}' for a,o in hab],'cases':[f'{a}_{o}' for a,o in T.d]},open(f'{OUT}/{zone}.json','w'),separators=(',',':'))
    co=sorted({r[1] for r in rues}|{l[1] for l in lieux}); ci={c:i for i,c in enumerate(co)}
    json.dump({'c':co,'r':[[r[0],ci[r[1]],round(r[2],5),round(r[3],5)] for r in sorted(rues)],'l':[[l[0],ci[l[1]],round(l[2],5),round(l[3],5)] for l in sorted(lieux)]},open(f'{OUT}/{zone}-rues.json','w'),ensure_ascii=False,separators=(',',':'))
    print(zone,'cases',len(T.d),'habitées',len(hab),'blocs',len(bl),'%.1f Mo'%(tot/1e6),flush=True)
if __name__=='__main__':
    for z in sys.argv[1:] or Z: faire(z)
