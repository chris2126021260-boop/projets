"""Tous les aéroports du monde avec piste (OurAirports, domaine public) -> donnees/aeroports.json"""
import csv,sys,json,math,collections,re
d=sys.argv[1]; f=lambda s:float(s) if s else 0.
R=collections.defaultdict(list)
for r in csv.DictReader(open(d+'/runways.csv')):
    if r['closed']=='0': R[r['airport_ident']].append(r)
DUR=re.compile('asp|con|bit|pem|tar|pav|conc|cem|bet|mac|hard|sealed|paved|psp|composite',re.I)
T={'small_airport':0,'medium_airport':1,'large_airport':2}; O=[]
def dist(a,b,c,e): return math.hypot((c-a)*111000,(e-b)*111320*math.cos(math.radians(a)))
for a in csv.DictReader(open(d+'/airports.csv')):
    if a['type'] not in T or a['ident'] not in R: continue
    la,lo=f(a['latitude_deg']),f(a['longitude_deg']); P=[]; sans=0
    for r in R[a['ident']]:
        L=f(r['length_ft'])*.3048; W=f(r['width_ft'])*.3048
        if re.match('H',r['le_ident'] or '') : continue
        p=[f(r[k]) for k in('le_latitude_deg','le_longitude_deg','he_latitude_deg','he_longitude_deg')]
        D=dist(*p) if all(p) else 0
        if not(D>250 and (not L or .6<D/L<1.5) and dist(la,lo,p[0],p[1])<15000):
            if L<250: continue
            h=r['le_heading_degT']; m=re.match(r'\d+',r['le_ident'] or ''); h=f(h) if h else (int(m[0])*10 if m else 90)
            h=math.radians(h); k=math.cos(math.radians(la)) or 1e-6; ox=sans*180; sans+=1   # piste sans coordonnées : centrée, orientée d'après son numéro
            cx,cy=ox*math.cos(h),-ox*math.sin(h); dx,dy=math.sin(h)*L/2,math.cos(h)*L/2
            p=[la+(cy-dy)/111000,lo+(cx-dx)/111320/k,la+(cy+dy)/111000,lo+(cx+dx)/111320/k]
        s=r['surface']; dur=1 if (DUR.search(s) if s else L>1500) else 0
        he=r['he_ident']; le=r['le_ident']
        P.append([le,he]+[round(v,5) for v in p]+[round(min(90,W) or (45 if L>1800 else 23)),dur])
    if P: P.sort(key=lambda p:-dist(*p[2:6])); O.append([a['ident'],a['iata_code'],a['name'],a['municipality'],a['iso_country'],round(la,4),round(lo,4),round(f(a['elevation_ft'])*.3048),T[a['type']],1 if a['scheduled_service']=='yes' else 0,P])
O.sort(key=lambda a:(-a[8],-a[9],a[2]))
json.dump(O,open('../jeu/donnees/aeroports.json','w'),ensure_ascii=False,separators=(',',':')); print(len(O),'aéroports',sum(len(a[10]) for a in O),'pistes')
