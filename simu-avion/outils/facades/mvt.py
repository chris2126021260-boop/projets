import struct
def var(b,i):
    r=s=0
    while 1:
        c=b[i];i+=1;r|=(c&127)<<s;s+=7
        if c<128:return r,i
def ch(b):
    i=0;n=len(b)
    while i<n:
        t,i=var(b,i);w=t&7
        if w==0:v,i=var(b,i)
        elif w==2:l,i=var(b,i);v=b[i:i+l];i+=l
        elif w==1:v=b[i:i+8];i+=8
        else:v=b[i:i+4];i+=4
        yield t>>3,v
zz=lambda n:(n>>1)^-(n&1)
def val(b):
    for f,v in ch(b):
        if f==1:return v.decode()
        if f==2:return struct.unpack('<f',v)[0]
        if f==3:return struct.unpack('<d',v)[0]
        if f==6:return zz(v)
        if f==7:return bool(v)
        return v if v<2**63 else v-2**64
def pack(b):
    i=0;o=[]
    while i<len(b):v,i=var(b,i);o.append(v)
    return o
def lire(b,couche):
    out=[]
    for f,v in ch(b):
        if f!=3:continue
        L=list(ch(v));nom=[x for k,x in L if k==1][0].decode()
        if nom!=couche:continue
        K=[x.decode() for k,x in L if k==3];V=[val(x) for k,x in L if k==4];E=next((x for k,x in L if k==5),4096)
        for k,x in L:
            if k!=2:continue
            T=G=()
            for a,c in ch(x):
                if a==2:T=pack(c)
                if a==4:G=pack(c)
            out.append(({K[T[i]]:V[T[i+1]] for i in range(0,len(T),2)},zz(G[1])/E,zz(G[2])/E))
    return out
