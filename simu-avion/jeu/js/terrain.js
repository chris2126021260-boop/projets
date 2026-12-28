// Terrassement : relief lissé, routes posées à plat avec des pentes douces, rampes jusqu'aux ponts et passage dégagé dessous.
const {hypot,abs,min,max,floor,round,ceil,sqrt}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const CHEMIN=10,RAIL=15;
// relief de la case élargi de quatre points pris chez les voisines : la surface se raccorde exactement d'une case à l'autre
export const BORD=4;
export function elargir(T,V){const N=T.nd,M=N+2*BORD,g=new Float32Array(M*M);for(let j=-BORD;j<N+BORD;j++)for(let i=-BORD;i<N+BORD;i++){const a=i<0?-1:i>=N?1:0,b=j<0?-1:j>=N?1:0,h=(a||b)&&V?.(b,a);g[(j+BORD)*M+i+BORD]=h?h[(j-b*(N-1))*N+i-a*(N-1)]:T.h[cl(j,0,N-1)*N+cl(i,0,N-1)]}return{g,M,N}}
// surface courbe (spline cubique) : plus de facettes ni de cassures tous les vingt mètres
const B3=t=>{const s=1-t;return[s*s*s/6,(3*t*t*t-6*t*t+4)/6,(3*s*s*s-6*s*s+4)/6,t*t*t/6]};
export function courbe(E){const{g,M,N}=E;return(u,v)=>{const x=cl(u*(N-1)+BORD,1,M-2.001),y=cl(v*(N-1)+BORD,1,M-2.001),i=floor(x),j=floor(y),A=B3(x-i),B=B3(y-j);let s=0;for(let b=0;b<4;b++){const k=(j+b-1)*M+i-1;s+=B[b]*(g[k]*A[0]+g[k+1]*A[1]+g[k+2]*A[2]+g[k+3]*A[3])}return s}}
// routes : tronçons {p mètres, t genre, w largeur, f drapeaux, z altitude du tablier} ; base(x,z) altitude naturelle
export function profil(L,base){const X=[],Z=[],Y=[],W=[],TY=[],PO=[],S0=[],E=[],bouts=new Map(),tr=[];
  const noeud=(x,z,po,y,w,t)=>{const i=round(x),j=round(z);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const k of bouts.get((i+a)+'_'+(j+b))||[])if(hypot(X[k]-x,Z[k]-z)<.7){if(po){PO[k]|=1;Y[k]=PO[k]&4?max(Y[k],y):y;PO[k]|=4}else PO[k]|=2;W[k]=max(W[k],w);return k}const k=pt(x,z,y,w,t,po?5:2);(bouts.get(i+'_'+j)||bouts.set(i+'_'+j,[]).get(i+'_'+j)).push(k);return k},pt=(x,z,y,w,t,po)=>{X.push(x);Z.push(z);const s=base(x,z);S0.push(s);Y.push(y??s);W.push(w);TY.push(t);PO.push(po);return X.length-1};
  for(const r of L){const po=!!(r.f&4);if(r.f&8||!po&&r.t>CHEMIN&&r.t<RAIL)continue;const p=r.p,n=p.length/2;if(n<2)continue;const ids=[],d=[0],pas=po?4:5;for(let k=1;k<n;k++)d.push(d[k-1]+hypot(p[2*k]-p[2*k-2],p[2*k+1]-p[2*k-1]));const l=d[n-1];if(l<.3)continue;
    for(let k=0;k<n;k++){const bo=k===0||k===n-1,y=po?r.z?.[k]:undefined;ids.push(bo?noeud(p[2*k],p[2*k+1],po,y,r.w,r.t):pt(p[2*k],p[2*k+1],y,r.w,r.t,po?1:0));if(k<n-1){const m=ceil((d[k+1]-d[k])/pas);for(let q=1;q<m;q++){const e=q/m;ids.push(pt(p[2*k]+(p[2*k+2]-p[2*k])*e,p[2*k+1]+(p[2*k+3]-p[2*k+1])*e,po&&r.z?r.z[k]+(r.z[k+1]-r.z[k])*e:undefined,r.w,r.t,po?1:0))}}}
    // un sentier ou un trottoir sur pont ne modifie pas le terrain : il rejoint la rive tel quel
    const o={r,ids,po,pied:po&&r.t>CHEMIN&&r.t<RAIL};tr.push(o);for(let k=0;k+1<ids.length;k++){const a=ids[k],b=ids[k+1];if(a!==b)E.push([a,b,max(.5,hypot(X[a]-X[b],Z[a]-Z[b])),po?1:0,o.pied?1:0])}}
  const n=X.length,V=Array.from({length:n},()=>[]);E.forEach(([a,b,l,po,pi],k)=>{V[a].push([b,l,po,pi]);V[b].push([a,l,po,pi])});
  // distance à la rive le long des ponts
  const rive=new Float32Array(n).fill(1e9);{const F=[];for(let k=0;k<n;k++)if((PO[k]&3)===3||PO[k]&1&&V[k].length===1){rive[k]=0;F.push(k)}for(let q=0;q<F.length;q++){const k=F[q];for(const[b,l,po]of V[k])if(po&&rive[k]+l<rive[b]-.01){rive[b]=rive[k]+l;F.push(b)}}}
  // l'altitude donnée pour un tablier est parfois fausse : un bout de pont ne peut pas être sous la route qui y mène
  {const F=[];for(let k=0;k<n;k++)if((PO[k]&3)===3){const d=new Map([[k,0]]),q=[k],l=[];for(let i=0;i<q.length;i++)for(const[b,e,po]of V[q[i]])if(!po&&!(PO[b]&1)&&!d.has(b)&&d.get(q[i])+e<42){d.set(b,d.get(q[i])+e);q.push(b);if(d.get(b)>9)l.push(S0[b])}if(!l.length)continue;l.sort((a,b)=>a-b);const m=l[l.length>>1],c=Y[k]<m-1?m-Y[k]:Y[k]>m+8?m+8-Y[k]:0;F.push([k,c])}
    // pont court dont on connaît tous les bouts : décalage interpolé ; sinon il s'efface en douceur, pour tomber juste au bord de la case voisine
    const FM=new Map(F),fait=new Uint8Array(n);for(const[k0]of F){if(fait[k0])continue;const l=[k0],C=[];fait[k0]=1;let lo=0,tous=true;for(let i=0;i<l.length;i++){const a=l[i];let g=0;for(const[b,e,po]of V[a])if(po){g++;lo+=e/2;if(!fait[b]){fait[b]=1;l.push(b)}}if(FM.has(a)){if(FM.get(a)||1)C.push([a,FM.get(a)])}else if(g<2)tous=false}
      if(!C.some(c=>c[1]))continue;const court=tous&&lo<110,s=new Map(),q=new Map();for(const[k,c]of C){const L=court?1e9:cl(abs(c)*12,20,95),d=new Map([[k,0]]),f=[k];for(let i=0;i<f.length;i++){const a=f[i],e=d.get(a);if(e>L)continue;const w=court?1/(e+.01)**2:1-ss(0,L,e);s.set(a,(s.get(a)||0)+w*c);q.set(a,(q.get(a)||0)+w);for(const[b,m,po]of V[a])if(po&&!d.has(b)){d.set(b,e+m);f.push(b)}}}for(const[a,v]of s)Y[a]+=v/(court?q.get(a):max(1,q.get(a)))}}
  // écarts à rattraper : hauteur du tablier à la rive, passage sous un pont
  const src=[];for(let k=0;k<n;k++)if((PO[k]&3)===3&&!V[k].every(e=>e[3]||!e[2])){const c=Y[k]-S0[k];if(abs(c)>.04&&abs(c)<16)src.push([k,c])}
  const cases=new Map(),C=16,ranger=(o,a,b)=>{const w=o.r.w/2+8;for(let i=floor((min(X[a],X[b])-w)/C);i<=floor((max(X[a],X[b])+w)/C);i++)for(let j=floor((min(Z[a],Z[b])-w)/C);j<=floor((max(Z[a],Z[b])+w)/C);j++){const c=i*8192+j;(cases.get(c)||cases.set(c,[]).get(c)).push([a,b,o])}};for(const o of tr)if(o.po)for(let k=0;k+1<o.ids.length;k++)ranger(o,o.ids[k],o.ids[k+1]);
  // tablier le plus bas au-dessus d'un point ; pour chaque pont, seul compte son morceau le plus proche
  const dessus=(x,z,g=0)=>{const li=cases.get(floor(x/C)*8192+floor(z/C));if(!li)return null;const B=new Map();for(const[a,b,o]of li){const u=X[b]-X[a],v=Z[b]-Z[a],l=u*u+v*v||1e-6,t=cl(((x-X[a])*u+(z-Z[a])*v)/l),d=hypot(x-X[a]-u*t,z-Z[a]-v*t);if(d>o.r.w/2+g||d>=(B.get(o)?.d??1e9)-1e-6)continue;const y=Y[a]+(Y[b]-Y[a])*t,e=o.rampe?0:min(rive[a]+t*sqrt(l),rive[b]+(1-t)*sqrt(l));B.set(o,{y,e,o,d})}let m=null;for(const q of B.values())if(!m||q.y<m.y)m=q;return m};
  for(const o of tr)if(!o.po)for(const k of o.ids){if(PO[k]&1)continue;const m=dessus(X[k],Z[k],1);if(!m||m.e<7||m.y-S0[k]<2)continue;const c=m.y-(o.r.t>=RAIL?5.2:4.6)-S0[k];if(c<-.05&&c>-7)src.push([k,c])}
  const A=new Float32Array(n),D=new Float32Array(n);
  for(const[k,c]of src){const R=cl(abs(c)*15,18,95);D.fill(1e9);D[k]=0;const F=[k];for(let q=0;q<F.length;q++){const a=F[q];for(const[b,l,po]of V[a])if(!po&&D[a]+l<D[b]-.01&&D[a]+l<R){D[b]=D[a]+l;F.push(b)}}for(const a of new Set(F)){if(a!==k&&PO[a]&1)continue;const e=c*(1-ss(0,1,D[a]/R));if(abs(e)>abs(A[a]))A[a]=e}}
  for(let k=0;k<n;k++)if(!(PO[k]&1))Y[k]=S0[k]+A[k];
  // pentes adoucies : diffusion le long du réseau, à travers les carrefours
  let y=Float64Array.from(Y),y2=new Float64Array(n);const PW=V.map(l=>{let s=0;for(const e of l)s+=1/e[1];return s});for(let q=0;q<44;q++){for(let k=0;k<n;k++){const l=V[k];if(l.length<2){y2[k]=y[k];continue}let s=0;for(const e of l)s+=y[e[0]]/e[1];y2[k]=y[k]*.45+s/PW[k]*.55}[y,y2]=[y2,y]}
  for(let k=0;k<n;k++)Y[k]=y[k];
  // rampe surélevée qui longe une rue plus basse : murs de soutènement au lieu d'un talus
  const ra=new Uint8Array(n),G=new Map(),g=(k,t)=>{const c=floor(X[k]/14)*8192+floor(Z[k]/14);(G.get(c)||G.set(c,[]).get(c)).push([k,t])};for(const o of tr)if(!o.po&&o.r.t<=CHEMIN)for(const k of o.ids)g(k,o);const F=[];
  for(const o of tr)if(!o.po&&o.r.t<=7)for(const k of o.ids){if(ra[k]||Y[k]-S0[k]<1.6||A[k]<.8&&!(PO[k]&1))continue;const a=floor(X[k]/14),b=floor(Z[k]/14);let c=false;for(let i=-1;i<2&&!c;i++)for(let j=-1;j<2&&!c;j++)for(const[q,t]of G.get((a+i)*8192+b+j)||[])if(Y[k]-Y[q]>1.6&&hypot(X[k]-X[q],Z[k]-Z[q])<(o.r.w+t.r.w)/2+8){c=true;break}if(c){ra[k]=1;F.push(k)}}
  for(let q=0;q<F.length;q++)for(const[b,,po]of V[F[q]])if(!po&&!ra[b]&&(Y[b]-S0[b]>.3&&A[b]>.15||PO[b]&1)&&TY[b]<=7){ra[b]=1;if(!(PO[b]&1))F.push(b)}
  const rampes=[];for(const o of tr){if(o.po||o.r.t>7)continue;let d=-1;for(let k=0;k<=o.ids.length;k++){const ok=k<o.ids.length&&ra[o.ids[k]];if(ok&&d<0)d=k;if(!ok&&d>=0){if(k-d>1){const e={r:o.r,ids:o.ids.slice(d,k),po:0,rampe:1};rampes.push(e);for(let i=0;i+1<e.ids.length;i++)ranger(e,e.ids[i],e.ids[i+1])}d=-1}}}
  const R={X,Z,Y,W,tr,rive,S0,dessus,E,ra,rampes,deg:V.map(l=>l.length)};return R}
// hauteur du terrain aux nœuds de la grille : chaussée à plat, talus vers le terrain naturel, creux sous les tabliers
export function terrasser(R,h,n,rp,cx,cz,uv,cell){const num=new Float64Array(n*n),den=new Float64Array(n*n),K=new Float32Array(n*n),{X,Z,Y,S0}=R,ux=1/(n-1);
  for(const o of R.tr){if(o.po)continue;const poi=o.r.t===6?.5:o.r.t>=8&&o.r.t<=CHEMIN?.12:1,demi=o.r.w/2+(o.r.t===CHEMIN||o.r.t>=RAIL?.8:1.02)*cell;for(let k=0;k+1<o.ids.length;k++){const a=o.ids[k],b=o.ids[k+1];if(R.ra[a]&&R.ra[b]&&o.r.t<=7)continue;const e0=max(abs(Y[a]-S0[a]),abs(Y[b]-S0[b])),tal=cl(5+e0*1.9,6,26),ri=demi+tal,A=uv(X[a],Z[a]),B=uv(X[b],Z[b]),du=ri/rp.lx,dv=ri/rp.lz,i0=max(0,ceil((min(A[0],B[0])-du)/ux)),i1=min(n-1,floor((max(A[0],B[0])+du)/ux)),j0=max(0,ceil((min(A[1],B[1])-dv)/ux)),j1=min(n-1,floor((max(A[1],B[1])+dv)/ux)),xa=A[0]*rp.lx,za=A[1]*rp.lz,u=B[0]*rp.lx-xa,v=B[1]*rp.lz-za,l=u*u+v*v||1e-6;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=i*ux*rp.lx-xa,z=j*ux*rp.lz-za,t=cl((x*u+z*v)/l),d=hypot(x-u*t,z-v*t);if(d>=ri)continue;const f=1-ss(demi,ri,d),m=j*n+i,q=poi*f/(max(0,d-o.r.w/2)+.6)**2;num[m]+=q*(Y[a]+(Y[b]-Y[a])*t);den[m]+=q;if(f>K[m])K[m]=f}}}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const m=j*n+i;if(K[m]>0)h[m]+=(num[m]/den[m]-h[m])*K[m];
    const[x,z]=rp.xz(i*ux,j*ux),t=R.dessus(x-cx,z-cz,cell*1.05);if(t&&!t.o.pied){const y=t.y-(t.o.rampe?.1:cl((t.e-cell*1.3)*.3,.03,1.5));if(h[m]>y)h[m]=y}}
  return h}
