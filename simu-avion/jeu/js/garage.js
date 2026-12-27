// Roulage automatique jusqu'à une porte : réseau des voies de circulation, plus court chemin, puis suivi du chemin.
const {sin,cos,atan2,sqrt,max,min,abs,hypot,PI}=Math,ang=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a},cl=(x,a,b)=>x<a?a:x>b?b:x;
function reseau(R){const N=[],V=[],cle=new Map(),gr=new Map(),k=(x,z)=>Math.round(x/3)+'_'+Math.round(z/3),g=(x,z)=>Math.floor(x/60)+'_'+Math.floor(z/60);
  const nd=(x,z,p)=>{const c=(p?'p':'')+k(x,z);let i=cle.get(c);if(i===undefined){i=N.length;cle.set(c,i);N.push([x,z,p]);V.push([]);const q=g(x,z);gr.has(q)?gr.get(q).push(i):gr.set(q,[i])}return i};
  const lien=(a,b,f)=>{if(a===b)return;const d=hypot(N[a][0]-N[b][0],N[a][1]-N[b][1])*f;V[a].push([b,d]);V[b].push([a,d])};
  const ligne=(P,p,f)=>{let u=-1;for(let i=0;i+1<P.length;i+=2){if(i){const L=hypot(P[i]-P[i-2],P[i+1]-P[i-1]),n=Math.ceil(L/40);for(let j=1;j<n;j++){const w=nd(P[i-2]+(P[i]-P[i-2])*j/n,P[i-1]+(P[i+1]-P[i-1])*j/n,p);lien(u,w,f);u=w}}const w=nd(P[i],P[i+1],p);if(u>=0)lien(u,w,f);u=w}};
  const pres=(x,z,r)=>{const l=[],m=Math.ceil(r/60),a=Math.floor(x/60),b=Math.floor(z/60);for(let i=-m;i<=m;i++)for(let j=-m;j<=m;j++)for(const n of gr.get((a+i)+'_'+(b+j))||[]){const d=hypot(N[n][0]-x,N[n][1]-z);if(d<=r)l.push([n,d])}return l};
  for(const t of R.taxi||[])ligne(t.slice(1),0,1);const nt=N.length;
  for(const e of R.aeros)for(const p of e.pistes)if(p.dur)ligne(p.p,1,1.5);
  // bouts de voie presque jointifs, puis pistes et voies
  for(let i=0;i<nt;i++)if(V[i].length<2)for(const[j,d]of pres(N[i][0],N[i][1],26))if(j!==i&&!N[j][2]&&!V[i].some(v=>v[0]===j))lien(i,j,1.5);
  for(let i=nt;i<N.length;i++)for(const[j]of pres(N[i][0],N[i][1],62))if(!N[j][2])lien(i,j,1.3);
  return{N,V,pres}}
const cout=(a)=>{a=abs(a);return a>2.1?1500:a>1.65?260:a>1?40:a*12};
/* v : avion (pos, cap, a) ; dur(x,z) : sol revêtu ; taille(k) : envergure de l'avion garé d'indice k. Rend {pts, porte, d} */
export function cheminPorte(v,R,dur,taille){const G=R._net||=reseau(R),{N,V,pres}=G,a=v.a,x0=v.pos[0],z0=v.pos[2],c0=v.cap*PI/180;
  const T=[],tas=[],pousse=(d,s)=>{let i=tas.length;tas.push([d,s]);while(i){const p=(i-1)>>1;if(tas[p][0]<=d)break;tas[i]=tas[p];i=p}tas[i]=[d,s]},tire=()=>{const r=tas[0],l=tas.pop();if(tas.length){let i=0;for(;;){let c=2*i+1;if(c>=tas.length)break;if(c+1<tas.length&&tas[c+1][0]<tas[c][0])c++;if(tas[c][0]>=l[0])break;tas[i]=tas[c];i=c}tas[i]=l}return r};
  // un état = un point et le cap d'arrivée
  const ouvert=(d,n,h,p)=>{const l=T[n]||=[];for(const s of l)if(abs(ang(s.h-h))<.3&&s.d<=d+.01)return;const s={d,n,h,p,f:0};l.push(s);pousse(d,s)};
  const libre=(ax,az,bx,bz)=>{const n=Math.ceil(hypot(bx-ax,bz-az)/8);for(let i=0;i<=n;i++)if(!dur(ax+(bx-ax)*i/n,az+(bz-az)*i/n))return false;return true};
  let dep=pres(x0,z0,160).filter(q=>q[1]>a.L*.3);if(!dep.length)dep=pres(x0,z0,600).sort((p,q)=>p[1]-q[1]).slice(0,12);for(const[n,d]of dep){const h=atan2(N[n][0]-x0,-(N[n][1]-z0));ouvert(d*1.2+cout(ang(h-c0))+(libre(x0,z0,N[n][0],N[n][1])?0:900),n,h,null)}
  let nb=0;while(tas.length&&nb++<4e5){const[d,s]=tire();if(s.f||(T[s.n].some(o=>o!==s&&o.f&&abs(ang(o.h-s.h))<.3&&o.d<=d)))continue;s.f=1;for(const[m,l]of V[s.n]){const h=atan2(N[m][0]-N[s.n][0],-(N[m][1]-N[s.n][1]));ouvert(d+l+cout(ang(h-s.h)),m,h,s)}}
  let m=null;for(const g of R.gar){const h=g[2],f=[sin(h),-cos(h)],gx=g[7]-f[0]*a.cg*a.L,gz=g[8]-f[1]*a.cg*a.L,ds=taille(g[3])-a.S,co=ds<0?-ds*45:ds*12;
    for(const k of[a.L*.55+8,a.L*.9+14,a.L*1.3+24]){const A=[gx-f[0]*k,gz-f[1]*k];if(!libre(A[0],A[1],gx,gz))break;
      for(const[n,d]of pres(A[0],A[1],110))for(const s of T[n]||[]){if(!s.f)continue;const t=d<3?h:atan2(A[0]-N[n][0],-(A[1]-N[n][1])),c=s.d+d*1.4+k+co+cout(ang(t-s.h))+cout(ang(h-t))*1.5;if(m&&c>=m.c||d>3&&!libre(N[n][0],N[n][1],A[0],A[1]))continue;m={c,s,A,g:[gx,gz,h],porte:g}}}}
  if(!m)return null;const P=[];for(let s=m.s;s;s=s.p)P.unshift(N[s.n].slice(0,2));P.unshift([x0,z0]);if(hypot(P.at(-1)[0]-m.A[0],P.at(-1)[1]-m.A[1])>3)P.push(m.A);P.push([m.g[0],m.g[1]]);
  return{...profil(P,m.g[2],v.vsol),porte:m.porte,g:m.g}}
// virages arrondis, points tous les 2 m, vitesse permise à chaque point
function profil(P,h,v0){let Q=P;for(let n=0;n<4;n++){const o=[Q[0]];for(let i=1;i<Q.length-1;i++){const a=Q[i-1],b=Q[i],c=Q[i+1],r=[a,c].map(q=>{const d=hypot(q[0]-b[0],q[1]-b[1])||1,k=min(.25*d,n?1e9:22)/d;return[b[0]+(q[0]-b[0])*k,b[1]+(q[1]-b[1])*k]});o.push(r[0],r[1])}o.push(Q.at(-1));Q=o}
  const p=[Q[0]];let r=0;for(let i=1;i<Q.length;i++){const[a,b]=[Q[i-1],Q[i]],L=hypot(b[0]-a[0],b[1]-a[1]);let s=2-r;for(;s<=L;s+=2)p.push([a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L]);r=L-(s-2)}p.push(Q.at(-1));
  const n=p.length,w=p.map((q,i)=>{const a=p[max(0,i-6)],c=p[min(n-1,i+6)],t=abs(ang(atan2(c[0]-q[0],q[1]-c[1])-atan2(q[0]-a[0],a[1]-q[1])));return i<6||i>n-7?18:cl(sqrt(1.1*12/max(t,.01)),3.2,18)});w[n-1]=.35;for(let i=n-2;i>=0;i--)w[i]=min(w[i],sqrt(w[i+1]**2+2*.55*2));
  return{p,w,i:0,h,d:n*2}}
// une image de roulage ; rend true quand l'avion est à sa place
export function rouler(v,R,dt){const p=R.p,n=p.length;let b=1e9,k=R.i;for(let i=R.i;i<min(n,R.i+30);i++){const d=hypot(p[i][0]-v.pos[0],p[i][1]-v.pos[2]);if(d<b){b=d;k=i}}R.i=k;R.d=(n-1-k)*2;
  const V=v.vsol,c=v.cap*PI/180,L=max(7,V*1.5+5),j=min(n-1,k+Math.round(L/2)),t=p[j],dx=t[0]-v.pos[0],dz=t[1]-v.pos[2],D=hypot(dx,dz),fin=(p[n-1][0]-v.pos[0])*sin(R.h)-(p[n-1][1]-v.pos[2])*cos(R.h);
  let e=j<n-1||D>6?ang(atan2(dx,-dz)-c):ang(R.h-c);const al=abs(e)>1.2?2.2:R.w[k];R.V=(R.V??V)+cl(min(al,18)-(R.V??V),-2.2*dt,.9*dt);if(k>=n-3&&fin<.25||k===n-1){v.vit[0]=v.vit[2]=0;v.w[2]=0;return true}
  const y=cl(2*max(R.V,1)*sin(cl(e,-1.4,1.4))/max(L,D*.8),-.22,.22);R.y=(R.y||0)+cl(y-(R.y||0),-.25*dt,.25*dt);v.w[2]=R.y;v.vit[0]=sin(c)*R.V;v.vit[2]=-cos(c)*R.V;v.mx=cl(R.y*4,-1,1);v.my=0;return false}
