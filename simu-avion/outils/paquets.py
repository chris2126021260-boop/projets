"""Version en ligne : allège et regroupe monde/, taxis/ et grands/ en paquets d'environ 4 Mo (l'hébergement limite le total à 256 Mo).
usage : paquets.py <dossier de sortie> [--entier]  ->  <dossier>/*.bin et index.json {dossier: {nom: [paquet, début, longueur, 1 si gzip]}}
--entier garde la qualité de l'application. Sinon : images du monde 256 px/degré, relief 90 points/degré, grands aéroports 768 px."""
import os,sys,json,gzip,struct,io,multiprocessing as mp,numpy as np
from PIL import Image
D='../jeu/donnees'; T=4<<20; ENTIER='--entier' in sys.argv
def webp(i,**k): b=io.BytesIO(); i.save(b,'WEBP',method=5,**k); return b.getvalue()
def image(b,s,q): i=Image.open(io.BytesIO(b)).convert('RGB'); return webp(i.resize((s,s),Image.LANCZOS) if i.size[0]>s else i,quality=q)
def relief(b,s,pas,coins): # hauteurs sur deux octets ; coins : points aux bords (grands) ou au centre des mailles (monde)
    a=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32); z=a[...,0]*256+a[...,1]; n=len(z)
    if s<n:
        if coins:
            t=np.linspace(0,n-1,s); i=np.minimum(t.astype(int),n-2); f=(t-i).astype(np.float32); z=z[i]*(1-f)[:,None]+z[i+1]*f[:,None]; z=z[:,i]*(1-f)+z[:,i+1]*f
        else: z=np.asarray(Image.fromarray(z).resize((s,s),Image.BOX))
    k=(np.round(z/pas)*pas).astype(int); return webp(Image.fromarray(np.dstack([k>>8,k&255,k*0]).astype(np.uint8)),lossless=True,quality=95)
def lit(a):
    d,n,ext=a; b=open(f'{D}/{d}/{n}{ext}','rb').read()
    if d=='taxis': return n,gzip.compress(b,9)
    if ENTIER: return n,b
    if d=='grands':
        s=struct.unpack('<3I',b[:12]); o=12; p=[]
        for k in s: p.append(b[o:o+k]); o+=k
        q=[image(p[0],768,42),image(p[1],256,45),relief(p[2],97,4,True)]; return n,struct.pack('<3I',*map(len,q))+b''.join(q)
    L=struct.unpack('<I',b[:4])[0]; I=json.loads(b[4:4+L]); J={}; c=b''
    for k,e in I.items():
        o=4+L+e[0]; p=[]
        for s in e[1:]: p.append(b[o:o+s]); o+=s
        q=[image(p[0],256,40),image(p[1],64,40),relief(p[2],90,4,False)]; J[k]=[len(c)]+[len(x) for x in q]; c+=b''.join(q)
    j=json.dumps(J,separators=(',',':')).encode(); return n,struct.pack('<I',len(j))+j+c
def morton(la,lo):
    x,y=int((lo+180)/360*1023),int((la+90)/180*1023); return sum(((x>>i&1)<<2*i)|((y>>i&1)<<2*i+1) for i in range(10))
def bloc(n): return (int(n[1:3])*(1 if n[0]=='N' else -1)+5,int(n[4:7])*(1 if n[3]=='E' else -1)+5)
def main():
    O=sys.argv[1]; os.makedirs(O,exist_ok=True); A={a[0]:a for a in json.load(open(D+'/aeroports.json'))}; ix={}; tot=0
    with mp.Pool(4) as P:
        for d,ext in(('taxis','.json'),('monde','.bin'),('grands','.bin')):
            N=[f[:-len(ext)] for f in os.listdir(f'{D}/{d}') if f.endswith(ext) and f!='index.json' and (d!='grands' or ENTIER or A[f[:-len(ext)]][8]==2)]
            N.sort(key=lambda n:morton(*(A[n][5:7] if d=='grands' else bloc(n)))); ix[d]={}; k=0; b=b''; s=0
            for n,x in P.imap(lit,[(d,n,ext) for n in N],chunksize=2):
                if b and len(b)+len(x)>T: open(f'{O}/{d}{k}.bin','wb').write(b); k+=1; b=b''
                ix[d][n]=[f'{d}{k}',len(b),len(x)]+([1] if d=='taxis' else []); b+=x; s+=len(x)
            open(f'{O}/{d}{k}.bin','wb').write(b); tot+=s; print(d,len(N),'->',k+1,'paquets',s>>20,'Mo',flush=True)
    json.dump(ix,open(O+'/index.json','w'),separators=(',',':')); print('total',tot>>20,'Mo')
if __name__=='__main__': main()
