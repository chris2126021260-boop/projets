"""Regroupe monde/, taxis/ et grands/ en paquets d'environ 4 Mo pour la version en ligne (moins de fichiers à envoyer).
usage : paquets.py <dossier de sortie>  ->  <dossier>/*.bin et index.json {dossier: {nom: [paquet, début, longueur, 1 si gzip]}}"""
import os,sys,json,gzip,math
D='../jeu/donnees'; O=sys.argv[1]; os.makedirs(O,exist_ok=True); T=4<<20
A={a[0]:a for a in json.load(open(D+'/aeroports.json'))}
def morton(la,lo):
    x,y=int((lo+180)/360*1023),int((la+90)/180*1023); return sum(((x>>i&1)<<2*i)|((y>>i&1)<<2*i+1) for i in range(10))
def bloc(n): return (int(n[1:3])*(1 if n[0]=='N' else -1)+5,int(n[4:7])*(1 if n[3]=='E' else -1)+5)
ix={}
for d,ext,gz,t in(('monde','.bin',0,0),('taxis','.json',1,0),('grands','.bin',0,2),('grands','.bin',0,1)): # grands aéroports, puis moyens
    N=[f[:-len(ext)] for f in os.listdir(f'{D}/{d}') if f.endswith(ext) and f!='index.json' and (not t or (A[f[:-len(ext)]][8]==2)==(t==2))]; F=d+'m'*(t==1)
    N.sort(key=lambda n:morton(*(A[n][5:7] if d=='grands' else bloc(n)))); ix.setdefault(d,{}); k=0; b=b''
    def ecrit():
        global b,k
        if b: open(f'{O}/{F}{k}.bin','wb').write(b); k+=1; b=b''
    for n in N:
        x=open(f'{D}/{d}/{n}{ext}','rb').read()
        if gz: x=gzip.compress(x,9)
        if b and len(b)+len(x)>T: ecrit()
        ix[d][n]=[f'{F}{k}',len(b),len(x)]+([1] if gz else []); b+=x
    ecrit(); print(F,len(N),'->',k,'paquets',sum(v[2] for v in ix[d].values())>>20,'Mo')
json.dump(ix,open(O+'/index.json','w'),separators=(',',':'))
