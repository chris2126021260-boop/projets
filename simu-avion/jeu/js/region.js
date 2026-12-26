// Travailleur : charge et assemble la région autour d'un point (relief, images, pistes, taxiways, villes).
import {ShapeUtils,Vector2} from '../lib/three.js';
const D='../donnees/',{PI,sin,cos,tan,atan2,asin,acos,sqrt,min,max,abs,floor,hypot,random}=Math,rad=PI/180,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const url=u=>new URL(D+u,import.meta.url).href; const js=async u=>{const r=await fetch(url(u));if(!r.ok)throw Error(u+' '+r.status);return r.json()};
export function projection(la0,lo0){const f=la0*rad,e2=.00669438,s=1-e2*sin(f)**2,N=6378137/sqrt(s),M=6378137*(1-e2)/s**1.5,R=6371000,kx=N,ky=M,s0=sin(f),c0=cos(f);
  return{xz(la,lo){const p=la*rad,d=(lo-lo0)*rad,c=cl(s0*sin(p)+c0*cos(p)*cos(d),-1,1),a=acos(c),k=a<1e-9?1:a/sin(a);return[k*cos(p)*sin(d)*kx,-k*(c0*sin(p)-s0*cos(p)*cos(d))*ky]},
    geo(x,z){x/=kx;const y=-z/ky,r=hypot(x,y);if(r<1e-12)return[la0,lo0];const c=cos(r),s=sin(r);return[asin(cl(c*s0+y*s*c0/r,-1,1))/rad,lo0+atan2(x*s,r*c0*c-y*s0*s)/rad]},R}}
async function pixels(b,opt){const i=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=new OffscreenCanvas(i.width,i.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.height);i.close?.();return d}
const blob=(b,t='image/webp')=>new Blob([b],{type:t});
let index=null,cache=new Map(),idxG=null,idxT=null;
const ns=a=>(a<0?'S':'N')+String(abs(a)).padStart(2,'0'),ew=a=>(a<0?'W':'E')+String(abs(a)).padStart(3,'0');
async function blocs(P,W){ // tuiles d'un degré couvrant le carré de côté W
  if(!index)index=new Set(await js('monde/index.json')); const v=new Set();for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){const[la,lo]=P.geo((i/16-.5)*W*1.01,(j/16-.5)*W*1.01);v.add(floor(la)+'_'+(((floor(lo)+180)%360+360)%360-180))}
  // compléter les trous entre échantillons
  for(const k of[...v]){const[a,o]=k.split('_').map(Number);for(const[da,dO]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=(a+da)+'_'+(((o+dO+180)%360+360)%360-180);if(W>3e5||1)v.add(n)}}
  const T=new Map(),parBloc=new Map();for(const k of v){const[a,o]=k.split('_').map(Number);const n=ns(floor(a/10)*10)+ew(floor(o/10)*10);if(!index.has(n))continue;if(!parBloc.has(n))parBloc.set(n,[]);parBloc.get(n).push(k)}
  const garde=new Map();await Promise.all([...parBloc].map(async([n,l])=>{let B=cache.get(n);if(!B){const b=await(await fetch(url('monde/'+n+'.bin'))).arrayBuffer(),L=new DataView(b).getUint32(0,true);B={b,L:4+L,I:JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,L))),d:new Map()}}garde.set(n,B);
    const g2=new Map();await Promise.all(l.map(async k=>{const e=B.I[k];if(!e)return;let t=B.d.get(k);if(!t){let o=B.L+e[0];const p=[];for(const s of e.slice(1)){p.push(pixels(blob(B.b.slice(o,o+s))));o+=s}const[i,m,h]=await Promise.all(p);const H=new Float32Array(h.width*h.width);for(let j=0;j<H.length;j++)H[j]=(h.data[j*4]*256+h.data[j*4+1])*2;t={i:i.data,ni:i.width,m:m.data,nm:m.width,h:H,nh:h.width}}T.set(k,t);g2.set(k,t)}));B.d=g2}));
  cache=garde; const get=(a,o)=>T.get(a+'_'+(((o+180)%360+360)%360-180));
  // échantillonnage bilinéaire, continu d'une tuile à l'autre ; canal c (ou hauteurs)
  const bil=(la,lo,champ,taille,pas,out,nc)=>{let t0=get(floor(la),floor(lo));const n=t0?t0[taille]:(champ==='i'?384:champ==='m'?64:120);const u=(lo-floor(lo))*n-.5,v=(1-(la-floor(la)))*n-.5,x=floor(u),y=floor(v),fx=u-x,fy=v-y;for(let c=0;c<nc;c++)out[c]=0;
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){const w=(i?fx:1-fx)*(j?fy:1-fy);let X=x+i,Y=y+j,t=t0;if(X<0||Y<0||X>=n||Y>=n){t=get(floor(la)+(Y<0?1:Y>=n?-1:0),floor(lo)+(X<0?-1:X>=n?1:0));X=(X+n)%n;Y=(Y+n)%n}if(t){const a=t[champ],q=(Y*n+X)*pas;for(let c=0;c<nc;c++)out[c]+=a[q+c]*w}else if(champ==='i'){out[0]+=9*w;out[1]+=33*w;out[2]+=48*w}else if(champ==='m')out[0]+=255*w}};
  return{h(la,lo){const o=[0];bil(la,lo,'h','nh',1,o,1);return o[0]},img(la,lo,o){bil(la,lo,'i','ni',4,o,3)},mas(la,lo,o){bil(la,lo,'m','nm',4,o,3)}}}
function grille(P,W,n){const m=65,A=new Float32Array(m*m),O=new Float32Array(m*m);for(let j=0;j<m;j++)for(let i=0;i<m;i++){const g=P.geo((i/(m-1)-.5)*W,(j/(m-1)-.5)*W);A[j*m+i]=g[0];O[j*m+i]=g[1]}
  const lo0=O[(m*m)>>1];for(let i=0;i<O.length;i++)O[i]=lo0+((O[i]-lo0+540)%360-180);return(u,v)=>{const x=min(m-1.001,u*(m-1)),y=min(m-1.001,v*(m-1)),i=x|0,j=y|0,a=x-i,b=y-j,k=j*m+i,w=(1-a)*(1-b),s=a*(1-b),t=(1-a)*b,r=a*b;return[A[k]*w+A[k+1]*s+A[k+m]*t+A[k+m+1]*r,O[k]*w+O[k+1]*s+O[k+m]*t+O[k+m+1]*r]}}
function niveauBase(B,P,W,n,px,pm){const g=grille(P,W),h=new Float32Array((n+1)*(n+1));for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const q=g(i/n,j/n);h[j*(n+1)+i]=B.h(q[0],q[1])}
  const im=new ImageData(px,px),d=im.data,o=[0,0,0];for(let j=0,k=0;j<px;j++)for(let i=0;i<px;i++,k+=4){const q=g((i+.5)/px,(j+.5)/px);B.img(q[0],q[1],o);d[k]=o[0];d[k+1]=o[1];d[k+2]=o[2];d[k+3]=255}
  const ma=new ImageData(pm,pm),e=ma.data;for(let j=0,k=0;j<pm;j++)for(let i=0;i<pm;i++,k+=4){const q=g((i+.5)/pm,(j+.5)/pm);B.mas(q[0],q[1],o);e[k]=o[0];e[k+1]=o[1];e[k+2]=o[2];e[k+3]=255}
  return{W,n,h,im,ma}}
const hauteurs=(p)=>{const n=p.width-1,h=new Float32Array(p.width*p.width);for(let i=0;i<h.length;i++)h[i]=(p.data[i*4]*256+p.data[i*4+1])/4;return{n,h}};
const double=({n,h})=>{const N=n*2,o=new Float32Array((N+1)*(N+1));for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=min(n-1,i>>1),y=min(n-1,j>>1),a=i/2-x,b=j/2-y,k=y*(n+1)+x;o[j*(N+1)+i]=(h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+n+1]*(1-a)+h[k+n+2]*a)*b}return{n:N,h:o}};
const lisH=(L,x,z)=>{const n=L.n,u=cl((x/L.W+.5)*n,0,n-.001),v=cl((z/L.W+.5)*n,0,n-.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*(n+1)+i,h=L.h;return(h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+n+1]*(1-a)+h[k+n+2]*a)*b};
const dSeg=(x,z,a,b,c,d)=>{const u=c-a,v=d-b,l=u*u+v*v,t=l?cl(((x-a)*u+(z-b)*v)/l):0;return hypot(x-a-u*t,z-b-v*t)};
async function charger({lat,lon,code,A,aeros,q}){
  const P=projection(lat,lon),W=[40960,163840,655360],N=[]; let det=null; const gr=q<1;
  if(!idxG){[idxG,idxT]=await Promise.all([js('grands/index.json').then(l=>new Set(l)).catch(()=>new Set()),js('taxis/index.json').then(l=>new Set(l)).catch(()=>new Set())])}
  const bitmap=(b,s)=>createImageBitmap(b,{imageOrientation:'none',...(gr&&s?{resizeWidth:s,resizeHeight:s,resizeQuality:'medium'}:{})});
  if(A){ det=await js(A+'.json'); await Promise.all([0,1,2].map(async i=>{const f=async(e)=>(await fetch(url(`${A}_${i}${e}`))).blob();const[a,m,h]=await Promise.all([f('.webp'),f('m.webp'),f('h.png')]);const H=hauteurs(await pixels(h)),mp=await pixels(m);N[i]={W:W[i],...H,img:await bitmap(a,i?1024:2048),ma:mp}})) }
  else{ const B=await blocs(P,W[2]); postMessage({etape:.35}); N[2]=niveauBase(B,P,W[2],256,gr?1024:2048,256);postMessage({etape:.6});N[1]=niveauBase(B,P,W[1],256,1024,256);postMessage({etape:.7});
    if(code&&idxG.has(code)){const b=await(await fetch(url('grands/'+code+'.bin'))).arrayBuffer(),s=new Uint32Array(b,0,3);let o=12;const p=[];for(const k of s){p.push(blob(b.slice(o,o+k)));o+=k}N[0]={W:W[0],...double(hauteurs(await pixels(p[2]))),img:await bitmap(p[0],0),ma:await pixels(p[1])}}
    else N[0]=niveauBase(B,P,W[0],512,1024,256); }
  /* aéroports et pistes de la zone détaillée */
  const AE=[],noy=(b)=>parseInt(b)||0; const M111=()=>{const f=lat*rad,s=1-.00669438*sin(f)**2;return[6378137/sqrt(s)*cos(f)*rad,6378137*(1-.00669438)/s**1.5*rad]},[mx,mz]=M111();
  for(const a of aeros){const c=P.xz(a[5],a[6]);if(abs(c[0])>19000||abs(c[1])>19000)continue;const e={id:a[0],nom:a[2],x:c[0],z:c[1],pistes:[],t:a[8]};
    if(det&&a[0]===code){for(const p of det.pistes){if(p.poly||!/\//.test(p.n)||/grass|unpaved|ground/.test(p.s)||hypot((p.p[0]+p.p[2])/2,(p.p[1]+p.p[3])/2)>7500||hypot(p.p[2]-p.p[0],p.p[3]-p.p[1])<1200)continue;let[n1,n2]=p.n.split('/'),q=p.p.slice();const h=(atan2(q[2]-q[0],-(q[3]-q[1]))/rad+360)%360;if(abs(((h-noy(n1)*10+540)%360)-180)>90)q=[q[2],q[3],q[0],q[1]];e.pistes.push({n:[n1,n2],p:q,w:cl(p.l||45,30,60),dur:1})}}
    if(!e.pistes.length)for(const p of a[10]){const u=P.xz(p[2],p[3]),v=P.xz(p[4],p[5]);e.pistes.push({n:[p[0]||'',p[1]||''],p:[...u,...v],w:max(12,p[6]),dur:p[7]})}
    if(e.pistes.length)AE.push(e)}
  const princ=AE.find(e=>e.id===code)||null; let taxi=[],aires=[],term=[],boites=[],polys=[];
  if(det){taxi=det.taxi.filter(t=>hypot(t[1],t[2])<9000).map(t=>[t[0]?1:0,...t.slice(1)]);aires=det.aires.filter(a=>hypot(a[0],a[1])<9000);boites=det.bat;polys=det.poly}
  else for(const e of AE){const a=aeros.find(k=>k[0]===e.id),n=ns(floor(a[5]/10)*10)+ew(floor(a[6]/10)*10);if(!idxT.has(n))continue;const T=(charger.T??=new Map());if(!T.has(n)){if(T.size>3)T.clear();T.set(n,await js('taxis/'+n+'.json'))}const t=T.get(n)[e.id];if(!t)continue;const sx=mx/(111320*cos(a[5]*rad)),sz=mz/111000,m=(l,d)=>l.map((v,i)=>i<d?v:((i-d)&1)?v*sz+e.z:v*sx+e.x);for(const x of t.t)taxi.push(m(x,1));for(const x of t.a)aires.push(m(x,0));for(const x of t.b){const y=m(x,2);polys.push([y[0],...y.slice(2)])}}
  postMessage({etape:.8});
  /* terrain : masque d'eau, aplanissement des aéroports, raccords entre niveaux */
  const eauAt=(L,x,z)=>{const n=L.ma.width,i=cl(floor((x/L.W+.5)*n),0,n-1),j=cl(floor((z/L.W+.5)*n),0,n-1);return L.ma.data[(j*n+i)*4]};
  const L0=N[0],n0=L0.n,c0=L0.W/n0;for(let j=0;j<=n0;j++)for(let i=0;i<=n0;i++){const x=(i/n0-.5)*L0.W,z=(j/n0-.5)*L0.W;if(eauAt(L0,x,z)>200&&L0.h[j*(n0+1)+i]<14)L0.h[j*(n0+1)+i]=0}
  for(const e of AE){let s=0,k=0;for(const p of e.pistes)for(let i=0;i<=20;i++){const h=lisH(L0,p.p[0]+(p.p[2]-p.p[0])*i/20,p.p[1]+(p.p[3]-p.p[1])*i/20);s+=h;k++}e.alt=max(2,s/k);const S=e.pistes.map(p=>p.p);const dehors=hypot(e.x,e.z)>300||!princ;if(!dehors||AE.length===1)for(const t of taxi)for(let i=1;i+3<t.length;i+=6)S.push([t[i],t[i+1],t[i+2],t[i+3]]);
    const R=1300,xs=S.flatMap(q=>[q[0],q[2]]),zs=S.flatMap(q=>[q[1],q[3]]),g=v=>cl(floor((v/L0.W+.5)*n0),0,n0);const i0=g(min(...xs)-R),i1=g(max(...xs)+R),j0=g(min(...zs)-R),j1=g(max(...zs)+R);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=(i/n0-.5)*L0.W,z=(j/n0-.5)*L0.W;let d=1e9;for(const q of S){const v=dSeg(x,z,q[0],q[1],q[2],q[3]);if(v<d){d=v;if(d<80)break}}if(d>R)continue;const w=j*(n0+1)+i,eau=eauAt(L0,x,z)>128;const f=eau?1-ss(110,190,d):1-ss(330,R,d);L0.h[w]=L0.h[w]*(1-f)+e.alt*f}}
  for(const[a,b]of[[N[1],N[2]],[N[0],N[1]]]){const n=a.n,m=n>300?26:14;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const d=min(i,j,n-i,n-j);if(d>=m)continue;const x=(i/n-.5)*a.W,z=(j/n-.5)*a.W,k=j*(n+1)+i,t=1-ss(0,m,d);
    // même interpolation triangulaire que le maillage grossier
    const u=cl((x/b.W+.5)*b.n,0,b.n-.001),v=cl((z/b.W+.5)*b.n,0,b.n-.001),I=u|0,J=v|0,fa=u-I,fb=v-J,q=J*(b.n+1)+I,h00=b.h[q],h10=b.h[q+1],h01=b.h[q+b.n+1],h11=b.h[q+b.n+2];const hh=fa+fb<=1?h00+(h10-h00)*fa+(h01-h00)*fb:h11+(h01-h11)*(1-fa)+(h10-h11)*(1-fb);a.h[k]=a.h[k]*(1-t)+hh*t}}
  /* revêtement dur (grille de 12 m) */
  const GD=1600,cg=12,cv=new OffscreenCanvas(GD,GD),x=cv.getContext('2d',{willReadFrequently:true});x.translate(GD/2,GD/2);x.scale(1/cg,1/cg);x.strokeStyle=x.fillStyle='#f00';x.lineCap='butt';for(const e of AE)for(const p of e.pistes){if(!p.dur)continue;x.lineWidth=p.w+18;x.beginPath();x.moveTo(p.p[0],p.p[1]);x.lineTo(p.p[2],p.p[3]);x.stroke()}x.lineWidth=36;x.lineJoin='round';for(const t of taxi){x.beginPath();for(let i=1;i<t.length;i+=2)i===1?x.moveTo(t[1],t[2]):x.lineTo(t[i],t[i+1]);x.stroke()}for(const a of aires){x.beginPath();for(let i=0;i<a.length;i+=2)i?x.lineTo(a[i],a[i+1]):x.moveTo(a[0],a[1]);x.fill()}
  const gd=x.getImageData(0,0,GD,GD).data,dur=new Uint8Array(GD*GD);for(let i=0;i<dur.length;i++)dur[i]=gd[i*4]>100?1:0;const estDur=(X,Z)=>{const i=floor(X/cg+GD/2),j=floor(Z/cg+GD/2);return i>=0&&j>=0&&i<GD&&j<GD?dur[j*GD+i]:0};
  /* surfaces : aires et taxiways → triangles */
  const altDe=(X,Z)=>{let b=null,d=1e9;for(const e of AE){const v=hypot(X-e.x,Z-e.z);if(v<d){d=v;b=e}}return b&&d<9000?b.alt:lisH(L0,X,Z)};
  const Sp=[],Si=[],Sc=[];const sommet=(X,Z,c,y=0)=>{Sp.push(X,altDe(X,Z)+y,Z);Sc.push(c);return Sp.length/3-1};
  for(const a of aires){const pt=[];for(let i=0;i<a.length;i+=2)pt.push(new Vector2(a[i],a[i+1]));if(pt.length>3&&pt[0].distanceTo(pt[pt.length-1])<.5)pt.pop();if(pt.length<3)continue;const f=ShapeUtils.triangulateShape(ShapeUtils.isClockWise(pt)?pt.reverse():pt,[]),b=Sp.length/3;pt.forEach(p=>sommet(p.x,p.y,.62));for(const t of f)Si.push(b+t[0],b+t[2],b+t[1])}
  const ruban=(t,l,c,y,s=1)=>{let pr=null;const n=(t.length-s)/2;for(let i=0;i<n;i++){const X=t[s+2*i],Z=t[s+2*i+1],a=max(0,i-1),b=min(n-1,i+1);let u=t[s+2*b]-t[s+2*a],v=t[s+2*b+1]-t[s+2*a+1];const h=hypot(u,v)||1;u/=h;v/=h;const g=sommet(X+v*l,Z-u*l,c,y),d=sommet(X-v*l,Z+u*l,c,y);if(pr)Si.push(pr[0],pr[1],g,pr[1],d,g);pr=[g,d]}};
  for(const t of taxi)ruban(t,t[0]?11.5:9,.42,0); const nb=Si.length; for(const t of taxi)ruban(t,.28,2,0);
  /* bâtiments, ville procédurale, arbres, avions garés */
  const mL=L0.ma,mn=mL.width,mas=(X,Z,c)=>{const i=floor((X/L0.W+.5)*mn),j=floor((Z/L0.W+.5)*mn);return i<0||j<0||i>=mn||j>=mn?0:mL.data[(j*mn+i)*4+c]};
  let gr_=12345;const al=()=>(gr_=(gr_*48271)%2147483647)/2147483647; const pres=(X,Z,m)=>{for(const e of AE)for(const p of e.pistes){const q=p.p;if(dSeg(X,Z,...q)<m)return true;const u=q[2]-q[0],v=q[3]-q[1],l=hypot(u,v),a=((X-q[0])*u+(Z-q[1])*v)/l,b=abs((X-q[0])*-v+(Z-q[1])*u)/l;if(b<70+max(0,max(-a,a-l))*.06&&a>-3500&&a<l+3500)return true}return false};
  if(!det){const nv=gr?5000:9000;for(let k=0,e=0;k<nv&&e<nv*14;e++){const r=700+13500*al()**.8,t=al()*2*PI,X=cos(t)*r,Z=sin(t)*r;if(mas(X,Z,2)<(mn>300?130:45)||mas(X,Z,0)>70||estDur(X,Z)||pres(X,Z,260))continue;const cx=floor(X/900),cz=floor(Z/900),an=((cx*37+cz*91)%9)*20,u=al(),dense=mas(X,Z,2)/255;let gv=0;for(const[a,b]of[[1500,0],[-1500,0],[0,1500],[0,-1500],[2600,2600],[-2600,-2600]])gv+=mas(X+a,Z+b,2)>150?1:0;const ta=u<.84-gv*.03?[9+al()*8,8+al()*6,4+al()*4]:u<.985-gv*.006?[18+al()*28,13+al()*18,6+al()*(4+gv)]:[22+al()*22,20+al()*14,10+gv*2+al()*al()*(gv>4?95:8)*dense];boites.push([X,Z,...ta,an]);k++}}
  const boi=new Float32Array(boites.length*7);let nbB=0;for(const b of boites){if(gr&&nbB>7000)break;if(det&&b[4]<40&&estDur(b[0],b[1])&&hypot(b[0],b[1])<6000&&pres(b[0],b[1],60))continue;boi.set([b[0],lisH(L0,b[0],b[1]),b[1],b[2],b[3],b[4],b[5]*rad],nbB++*7)}
  // bâtiments à contour exact, extrudés
  const Bp=[],Bn=[],Bi=[],Bu=[];for(const p of polys){const h=p[0],pt=[];for(let i=1;i+1<p.length;i+=2)pt.push(new Vector2(p[i],p[i+1]));if(pt.length>3&&pt[0].distanceTo(pt[pt.length-1])<.3)pt.pop();if(pt.length<3)continue;if(ShapeUtils.isClockWise(pt))pt.reverse();let y=1e9;for(const q of pt)y=min(y,lisH(L0,q.x,q.y));const f=ShapeUtils.triangulateShape(pt,[]);let b=Bp.length/3;for(const q of pt){Bp.push(q.x,y+h,q.y);Bn.push(0,1,0);Bu.push(q.x,q.y,0)}for(const t of f)Bi.push(b+t[0],b+t[2],b+t[1]);let s=0;for(let i=0;i<pt.length;i++){const a=pt[i],c=pt[(i+1)%pt.length],l=a.distanceTo(c)||.1,nx=(c.y-a.y)/l,nz=-(c.x-a.x)/l;b=Bp.length/3;Bp.push(a.x,y,a.y,c.x,y,c.y,a.x,y+h,a.y,c.x,y+h,c.y);for(let k=0;k<4;k++)Bn.push(nx,0,nz);Bu.push(s,0,1,s+l,0,1,s,h,1,s+l,h,1);Bi.push(b,b+2,b+1,b+1,b+2,b+3);s+=l}}
  const arb=[];const na=gr?2500:7000;for(let e=0;arb.length<na*4&&e<na*10;e++){const r=500+9500*al()**.75,t=al()*2*PI,X=cos(t)*r,Z=sin(t)*r;const m=mas(X,Z,1),v=mas(X,Z,2);if(!(m>120||v>120&&al()<.12)||mas(X,Z,0)>80||estDur(X,Z)||pres(X,Z,110))continue;arb.push(X,lisH(L0,X,Z),Z,7+al()*9)}
  const gar=[];if(princ){const bouts=new Map(),cle=(a,b)=>floor(a/4)+'_'+floor(b/4);for(const t of taxi){const l=t.length;for(const[a,b]of[[t[1],t[2]],[t[l-2],t[l-1]]]){const k=cle(a,b);bouts.set(k,(bouts.get(k)||0)+1)}}
    const terml=polys.filter(p=>p[0]>6);for(const t of taxi){if(t[0]&&det)continue;const l=t.length;for(const[a,b,c,d]of[[t[1],t[2],t[3],t[4]],[t[l-2],t[l-1],t[l-4],t[l-3]]]){if(bouts.get(cle(a,b))>1||hypot(a-c,b-d)<8||pres(a,b,130)||gar.some(g=>hypot(g[0]-a,g[1]-b)<52)||!estDur(a,b))continue;const dd=terml.some(p=>{for(let i=1;i<p.length;i+=2)if(hypot(p[i]-a,p[i+1]-b)<120)return true;return false});if(!dd&&terml.length)continue;gar.push([a,b,atan2(a-c,-(b-d))])}}
    // quand la carte n'a pas de postes : le long des terminaux
    if(gar.length<4)for(const p of terml.slice(0,12)){for(let i=1;i+3<p.length&&gar.length<14;i+=2){const l=hypot(p[i+2]-p[i],p[i+3]-p[i+1]);if(l<45)continue;for(let s=25;s<l-20&&gar.length<14;s+=52){const u=(p[i+2]-p[i])/l,v=(p[i+3]-p[i+1])/l;for(const g of[1,-1]){const X=p[i]+u*s-v*g*34,Z=p[i+1]+v*s+u*g*34;if(estDur(X,Z)&&!pres(X,Z,130)&&!gar.some(q=>hypot(q[0]-X,q[1]-Z)<50)){gar.push([X,Z,atan2(v*g,u*g)]);break}}}}}
    gar.sort((a,b)=>hypot(a[0],a[1])-hypot(b[0],b[1]))}
  const niv=[],tr=[];for(const L of N){const im=L.img||await createImageBitmap(L.im),mb=await createImageBitmap(L.ma);niv.push({W:L.W,n:L.n,h:L.h,img:im,mas:mb,eau:Uint8Array.from({length:L.ma.width**2},(_,i)=>L.ma.data[i*4]),ne:L.ma.width});tr.push(im,mb,L.h.buffer)}
  const F=a=>{const f=new Float32Array(a);tr.push(f.buffer);return f},U=a=>{const f=new Uint32Array(a);tr.push(f.buffer);return f};tr.push(boi.buffer,dur.buffer);
  postMessage({fini:1,lat,lon,code,detail:!!A||idxG.has(code)?1:0,niv,aeros:AE,surf:{p:F(Sp),c:F(Sc),i:U(Si)},boi,nbB,poly:{p:F(Bp),n:F(Bn),u:F(Bu),i:U(Bi)},arb:F(arb),gar:gar.slice(0,gr?10:26),dur,GD,cg},tr);
}
if(typeof WorkerGlobalScope!=='undefined')onmessage=async e=>{try{await charger(e.data)}catch(x){postMessage({erreur:String(x.stack||x)})}};
