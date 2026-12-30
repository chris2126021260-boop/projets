// Terrains des maisons : relief fin, murs sur la rue, portails et clôtures, d'après le cadastre et le relief au laser de l'IGN (terrains.py).
const {hypot,abs,min,max,floor,ceil,PI}=Math,U=20000,N=193;
const blocs=new Map();
async function bloc(k){let b=blocs.get(k);if(!b){b=(async()=>{const r=await fetch(new URL(`../donnees/villes/${k}.ter`,import.meta.url));if(!r.ok)return null;const f=await r.arrayBuffer(),l=new DataView(f).getUint32(0,true);return{f,o:4+l,I:JSON.parse(new TextDecoder().decode(new Uint8Array(f,4,l)))}})().catch(()=>null);blocs.set(k,b);if(blocs.size>5)blocs.delete(blocs.keys().next().value)}return b}
// F : altitudes (deux différences successives, octets bas puis hauts) ; V : vrais arbres (place, hauteur) ; L : lignes ; portails
export function lire(buf,tout=true){const D=new DataView(buf),o={h:null,L:[],P:[],V:null};let p=0;while(p<buf.byteLength){const t=String.fromCharCode(D.getUint8(p)),l=D.getUint32(p+1,true);let q=p+5;p=q+l;
    if(t==='F'){const b=D.getFloat32(q,true),A=new Uint8Array(buf,q+4,N*N*2),h=o.h=new Float32Array(N*N),R=new Int32Array(N);for(let j=0,k=0;j<N;j++){let s=0;for(let i=0;i<N;i++,k++){const z=A[k]|A[k+N*N]<<8;R[i]+=z>>1^-(z&1);s+=R[i];h[k]=b+s/20}}}
    else if(t==='V'&&tout){const n=D.getUint32(q,true),b=new Uint8Array(buf,q+4,3*n);o.V=Array.from({length:n},(_,i)=>[b[i]/(N-1),b[n+i]/(N-1),b[2*n+i]/5])}
    else if(t==='L'&&tout){const n=D.getUint32(q,true);q+=4;const np=new Uint8Array(buf,q,n),g=new Uint8Array(buf,q+n,n);q+=2*n;for(let i=0;i<n;i++){const a=new Float64Array(np[i]*2);let x=0,y=0;for(let k=0;k<np[i];k++,q+=4){x+=D.getInt16(q,true);y+=D.getInt16(q+2,true);a[2*k]=x/U;a[2*k+1]=y/U}o.L.push({g:g[i],p:a})}
      const m=D.getUint32(q,true);q+=4;for(let i=0;i<m;i++){const e=q+3*m+8*i;o.P.push({a:D.getUint16(q+2*i,true),g:D.getUint8(q+2*m+i),p:Float64Array.of(D.getInt16(e,true)/U,D.getInt16(e+2,true)/U,D.getInt16(e+4,true)/U,D.getInt16(e+6,true)/U)})}}}return o}
export async function terrain(a,o,degonfler,tout){const B=await bloc(floor(a/10)+'_'+floor(o/10)),e=B?.I[a+'_'+o];return e?lire(await degonfler(B.f.slice(B.o+e[0],B.o+e[0]+e[1])),tout):null}
// altitude naturelle : relief fin de la case et de ses voisines, sinon la surface large
export function naturel(h,vois,large){const lis=(h,u,v)=>{const x=min(u*(N-1),N-1.0001),y=min(v*(N-1),N-1.0001),i=x|0,j=y|0,a=x-i,b=y-j,k=j*N+i;return(h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+N]*(1-a)+h[k+N+1]*a)*b};
  return(u,v)=>{const i=u<0?-1:u>1?1:0,j=v<0?-1:v>1?1:0,g=i||j?vois?.(j,i):h;return g&&u-i>=0&&u-i<=1&&v-j>=0&&v-j<=1?lis(g,u-i,v-j):large(u,v)}}
/* murs et clôtures : genre 0 rue (maison), 1 rue (immeuble, école), 2 entre voisins, 3 fond du terrain */
const VEG=0,GRI=2,MUR=7;
export function clotures(C,{W,Hl,r,murs,adr,route}){const P=[],Nn=[],Cc=[],I=[],G={p:[],u:[],h:[],i:[]},por=[],pl=[];
  const quad=(Q,n,t)=>{const b=P.length/3;for(const k of Q){P.push(k[0],k[1],k[2]);Nn.push(n[0]*127,n[1]*127,n[2]*127,0);Cc.push(t)}I.push(b,b+1,b+2,b,b+2,b+3)};
  // un pan : a et b = [x, z, bas, haut] ; mince (une face) ou épais (deux faces et le dessus)
  const pan=(a,b,e,t)=>{const l=hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)return;const nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l,f=(s,k)=>[k[0]+nx*e/2*s,k[1]+nz*e/2*s];for(const s of e?[1,-1]:[1]){const p=f(s,a),q=f(s,b);quad([[p[0],a[2],p[1]],[p[0],a[3],p[1]],[q[0],b[3],q[1]],[q[0],b[2],q[1]]],[nx*s,0,nz*s],t)}
    if(e){const p=f(1.15,a),q=f(1.15,b),m=f(-1.15,a),n=f(-1.15,b);quad([[p[0],a[3]+.02,p[1]],[q[0],b[3]+.02,q[1]],[n[0],b[3]+.02,n[1]],[m[0],a[3]+.02,m[1]]],[0,1,0],t)}};
  // hauteur du sol des deux côtés, en suivant la pente sans marches
  const suivre=(p,haut,f)=>{const n=p.length/2,pt=[];for(let k=0;k+1<n;k++){const x=p[2*k],z=p[2*k+1],u=p[2*k+2]-x,v=p[2*k+3]-z,l=hypot(u,v);if(l<.05)continue;const nx=v/l*.7,nz=-u/l*.7,c=ceil(l/2.4),S=[];for(let i=0;i<=c;i++){const X=x+u*i/c,Z=z+v*i/c,a=Hl(X+nx,Z+nz),b=Hl(X-nx,Z-nz);S.push([X,Z,min(a,b)-.35,max(a,b)+(abs(a-b)>.7?min(haut,1):haut)])}
      // un seul morceau tant que le sol reste droit
      let i=0;while(i<c){let j=c;for(;j>i+1;j--){let ok=true;for(let q=i+1;q<j&&ok;q++){const t=(q-i)/(j-i);if(abs(S[i][3]+(S[j][3]-S[i][3])*t-S[q][3])>.07||abs(S[i][2]+(S[j][2]-S[i][2])*t-S[q][2])>.25)ok=false}if(ok)break}pt.push([S[i],S[j]]);i=j}}
    for(const[a,b]of pt)f(a,b)};
  const dur=(a,b)=>murs.push(a[0],a[1],b[0],b[1],min(a[2],b[2]),(a[3]+b[3])/2);
  let k=0;for(const{g,p:uv}of C.L){const p=W(uv),s=(k++*7919+abs(p[0]*13|0))%100;
    if(g===0){if(r===2){if(s<30)suivre(p,1.35,(a,b)=>{pan(a,b,.6,VEG);dur(a,b)});else suivre(p,.65,(a,b)=>{pan(a,b,.2,MUR);if(s<72)pan([a[0],a[1],a[3],a[3]+.65],[b[0],b[1],b[3],b[3]+.65],0,GRI);dur(a,b)})}else suivre(p,1.55,(a,b)=>{pan(a,b,.2,MUR);dur(a,b)})}
    else if(g===1)suivre(p,.55,(a,b)=>{pan(a,b,.22,MUR);const c=[a[0],a[1],a[3],a[3]+1.15],d=[b[0],b[1],b[3],b[3]+1.15];pan(c,d,0,GRI);dur([a[0],a[1],a[2],c[3]],[b[0],b[1],b[2],d[3]])});
    else{const h=r===2?1.15:g===2?1.5:1.35,t=r===2||g===3?GRI:MUR;suivre(p,h,(a,b)=>{pan(a,b,0,t);dur(a,b)})}}
  // portails : deux piliers, un ou deux battants qui s'ouvrent vers la cour quand on approche
  for(const{a,p:uv,g}of C.P){const p=W(uv),l=hypot(p[2]-p[0],p[3]-p[1]);if(l<.7)continue;const u=(p[2]-p[0])/l,v=(p[3]-p[1])/l,mx=(p[0]+p[2])/2,mz=(p[1]+p[3])/2;let nx=v,nz=-u;if(route(mx+nx*1.6,mz+nz*1.6)>route(mx-nx*1.6,mz-nz*1.6)){nx=-nx;nz=-nz}
    const y=[Hl(p[0],p[1]),Hl(p[2],p[3])],hp=r===2?1.35:1.85,A=adr[a];for(const i of[0,1]){const x=p[2*i]+(i?1:-1)*u*.17,z=p[2*i+1]+(i?1:-1)*v*.17,q=.17,b=[x-u*q,z-v*q,y[i]-.4,y[i]+hp],c=[x+u*q,z+v*q,y[i]-.4,y[i]+hp];pan(b,c,.34,MUR);for(const s of[1,-1]){const X=x+u*q*s,Z=z+v*q*s;quad([[X-nx*q,b[2],Z-nz*q],[X-nx*q,b[3],Z-nz*q],[X+nx*q,b[3],Z+nz*q],[X+nx*q,b[2],Z+nz*q]],[u*s,0,v*s],MUR)}dur(b,c)}
    const nb=l<1.7?1:2,H=hp-.25,bas=max(...y)+.06;for(let i=0;i<nb;i++){const x=i?p[2]:p[0],z=i?p[3]:p[1],s=i?-1:1,w=l/nb-.03,b=G.p.length/3,sens=(nx*-v+nz*u>0?-1:1)*s;for(const[e,h]of[[0,0],[0,1],[1,1],[1,0]]){G.p.push(x+u*s*w*e,bas+H*h,z+v*s*w*e);G.u.push(w*e,H*h,w,H);G.h.push(x,z,sens)}G.i.push(b,b+1,b+2,b,b+2,b+3)}
    por.push(mx,mz,nx,nz,l,A?A[0]:1e9,A?A[1]:1e9);if(A&&A[2]){const x=p[2]+u*.17+nx*.2,z=p[3]+v*.17+nz*.2;pl.push(x,y[1]+hp-.45,z,nx,nz,A[2])}}
  const{i:J,car}=carres(P,I,280);
  return{p:P,n:Nn,c:Cc,i:J,car,G,por,pl}}
// triangles rangés par carrés : le jeu ne dessine que ceux qui sont devant le joueur, ou près de lui
export function carres(P,I,t,m){const M=new Map(),n=m?x=>max(-m,min(m,floor(x/t+.5))):x=>floor(x/t);for(let q=0;q<I.length;q+=3){const b=I[q]*3,k=n(P[b])*4096+n(P[b+2]);(M.get(k)||M.set(k,[]).get(k)).push(q)}
  const J=new Array(I.length),car=[];let w=0;for(const l of M.values()){const w0=w;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;for(const q of l)for(let e=0;e<3;e++){const b=I[q+e]*3;J[w++]=I[q+e];x0=min(x0,P[b]);x1=max(x1,P[b]);y0=min(y0,P[b+1]);y1=max(y1,P[b+1]);z0=min(z0,P[b+2]);z1=max(z1,P[b+2])}car.push(w0,w-w0,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,hypot(x1-x0,y1-y0,z1-z0)/2)}return{i:J,car}}
