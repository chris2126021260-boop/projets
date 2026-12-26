// Le pilote automatique réfléchit : il trace beaucoup d'approches possibles, vole les meilleures « dans sa tête »
// avec un double de l'avion (même modèle de vol, même vent, même relief), et garde la première qui se pose bien.
import {d180,KT} from './vol.js';import {engager,guide} from './auto.js';import {Alertes} from './alertes.js';
const {sin,cos,tan,atan2,asin,sqrt,max,min,abs,hypot,floor,ceil,PI}=Math,rad=PI/180,G=9.8,tour=a=>{a%=2*PI;if(a<0)a+=2*PI;return a>2*PI-.012?0:a};
// chemin « virage, ligne droite, virage » entre deux positions orientées ; s1, s2 : 1 à droite, -1 à gauche
function virages(p,c,q,d,R1,R2,s1,s2){const x1=p[0]+s1*R1*cos(c),z1=p[1]+s1*R1*sin(c),x2=q[0]+s2*R2*cos(d),z2=q[1]+s2*R2*sin(d),X=x2-x1,Z=z2-z1,D=hypot(X,Z),e=s2*R2-s1*R1;if(D<1||abs(e)>D)return null;
  const h=atan2(X,-Z)-asin(e/D),a=tour(s1*(h-c)),b=tour(s2*(d-h)),l=sqrt(D*D-e*e);return{a,b,l,h,L:R1*a+l+R2*b,s1,s2,R1,R2,x1,z1,x2,z2}}
// points tous les 60 m, avec la distance restante jusqu'au seuil
function points(p,W,b,dv){const P=[],arc=(x,z,R,s,h0,a)=>{const n=max(1,ceil(R*a/60));for(let i=0;i<n;i++){const h=h0+s*a*i/n;P.push([x-s*R*cos(h),z-s*R*sin(h)])}};
  for(const w of W||[]){if(w.a>0)arc(w.x1,w.z1,w.R1,w.s1,w.h-w.s1*w.a,w.a);const x=w.x1-w.s1*w.R1*cos(w.h),z=w.z1-w.s1*w.R1*sin(w.h),n=max(1,ceil(w.l/60));for(let i=0;i<n;i++)P.push([x+sin(w.h)*w.l*i/n,z-cos(w.h)*w.l*i/n]);if(w.b>0)arc(w.x2,w.z2,w.R2,w.s2,w.h,w.b)}if(!W)P.push([p[0],p[1]]);
  const n=ceil(dv/60);for(let i=0;i<=n;i++)P.push([b.x-b.u*dv*(1-i/n),b.z-b.w*dv*(1-i/n)]);let r=0;for(let i=P.length-1;i>=0;i--){if(i<P.length-1)r+=hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]);P[i][2]=r}return P}
const DV=[2000,2600,3300,4200,5400,7000,9000,12000];
/* toutes les approches imaginables, de la plus courte à la plus longue. L : pistes, comme planPiste */
export function candidats(v,L,vent=[0,0]){const C=[],p=[v.pos[0],v.pos[2]],rt=(v.vsol>30?v.route:v.cap)*rad,Va=v.vitesses().vapp,V=max(v.vsol,Va);
  for(const b of L){const ar=vent[0]*b.u+vent[1]*b.w,tp=tan(b.pente*rad),H=v.pos[1]-v.a.gh-b.alt,dx=p[0]-b.x,dz=p[1]-b.z,d=-(dx*b.u+dz*b.w),lat=dx*-b.w+dz*b.u,ec=d180(rt/rad-b.cap);if(hypot(dx,dz)>70000)continue;
    const vise=d>1500&&d<30000&&abs(ec)<40&&abs(lat)<d*.45?-2500:0,fixe=(b.bonus||0)+vise+max(0,ar-2.5)*1500+(ar>7.7?25000:0),aj=(k,r,dv,tr)=>{if(H/(r+300)>.14)return;C.push({b,k,dv,d:r,c:r+fixe+tr*400+max(0,H/(r+300)-.09)*30000})};
    if(d>1300&&d<40000&&abs(lat)<60+d*.05&&abs(ec)<25)aj(null,hypot(d,lat),d,0);
    for(const dv of DV)for(const s1 of[1,-1])for(const s2 of[1,-1])for(const f of[1.15,1.35]){const w=forme(v,b,[s1,s2,f],dv);if(w&&w.a+w.b<6.7&&w.L+dv<90000)aj([s1,s2,f],w.L+dv,dv,w.a+w.b)}
    // à peu près dans l'axe mais trop près ou trop haut : un S pour rallonger
    if(d>3500&&d<22000&&abs(lat)<4000&&abs(ec)<50)for(const dv of[2000,2800])for(const o of[-3200,-2200,-1400,-800,800,1400,2200,3200])for(const q of[.45,.6]){const W=serpent(v,b,[o,q*(d-dv)+dv],dv);if(W)aj(W.k,W.L+dv,dv,W.A)}}
  return C.sort((a,b)=>a.c-b.c)}
function forme(v,b,k,dv){const V=max(v.vsol,60),Vf=max(v.vitesses().vapp*k[2],min(V,90)*.8);return virages([v.pos[0],v.pos[2]],(v.vsol>30?v.route:v.cap)*rad,[b.x-b.u*dv,b.z-b.w*dv],b.cap*rad,V*V/(G*.37),Vf*Vf/(G*.34),k[0],k[1])}
// S : décalage sur le côté, puis retour sur l'axe
function serpent(v,b,s,dv){const M=[b.x-b.u*s[1]-b.w*s[0],b.z-b.w*s[1]+b.u*s[0]],p=[v.pos[0],v.pos[2]],c=(v.vsol>30?v.route:v.cap)*rad,V=max(v.vsol,60),Vm=max(v.vitesses().vapp*1.2,V*.88),R=V*V/(G*.37),Rm=Vm*Vm/(G*.36);let W=null;for(const i of[1,-1]){const a=virages(p,c,M,b.cap*rad,R,Rm,i,-i),z=virages(M,b.cap*rad,[b.x-b.u*dv,b.z-b.w*dv],b.cap*rad,Rm,Rm*.92,s[0]>0?-1:1,s[0]>0?1:-1);if(!a||!z)continue;const A=a.a+a.b+z.a+z.b,L=a.L+z.L;if(A<4.5&&(!W||L<W.L))W={W:[a,z],A,L,k:{s}}}return W}
/* chemin précis depuis la position actuelle, relief vérifié ; null s'il ne passe pas */
export function tracer(v,c,h){const b=c.b,g=v.a.gh,tp=tan(b.pente*rad),se=c.k?.s?serpent(v,b,c.k.s,c.dv):null,w=se?se.W[0]:c.k&&!c.k.s?forme(v,b,c.k,c.dv):null;if(c.k&&!w)return null;const dv=c.k?c.dv:-((v.pos[0]-b.x)*b.u+(v.pos[2]-b.z)*b.w);if(dv<900)return null;const P=points([v.pos[0],v.pos[2]],se?se.W:w&&[w],b,dv),H=v.pos[1]-g;
  let hc=max(H,b.alt+330);for(let i=0;i<P.length;i+=4){const[x,z,r]=P[i],fin=b.alt+(r+300)*tp,s=max(h(x,z),h(x+400,z)-60,h(x-400,z)-60,h(x,z+400)-60,h(x,z-400)-60);if(r>dv+300){if(s+170>hc){if(s+170>H+(P[0][2]-r)*.06||s+170>fin+260)return null;hc=s+170}if(s+110>fin)return null}else if(r>700&&h(x,z)+35>min(fin,hc))return null}
  const t=w?(w.a+w.b)/rad:0;return{b,d:P[0][2],ch:P,dv,hc:hc+g,via:[],nom:se?'virage en S':!w||t<50?'approche directe':t<200?`virage court ${(w.b>.6?w.s2:w.s1)>0?'à droite':'à gauche'}`:'petit tour',cand:c}}
/* le plan marche-t-il ? rend la raison sinon */
export function juger(v){const P=v.pa,c=v.ils,E=v.E,pl=v.plane,pi=!c.champ,n=v.crans.length-1;if(!E)return'';
  if(P.gs==='FLARE'||v.ra<15&&E.d<200)return!pl&&!c.eau&&v.ra>2&&c.L+E.d<(pi?v.vsol**2/7:0)?'Plus assez de piste devant':'';
  if(c.via)return c.ch&&c.ec>700?'Vent ou vitesse trop forts':'';
  if(E.d<-150)return pi?'Piste dépassée':'Endroit dépassé';if(pl||E.d<=0)return'';
  if(P.gs?E.d<4500&&E.h-E.hT>22+E.d*.03:E.d<(c.ch?2000:4500)&&E.gs>1.3)return'Trop haut';if(E.d<(c.ch?1300:2500)&&!P.loc||E.d<1500&&abs(E.lat)>(pi?45:110))return'Mal aligné';
  if(c.ch&&v.ra<70&&v.ra>25&&v.vz<-(v.vsol*tan(c.pente*rad)+8))return'Descente trop rapide';if(E.d<1600&&v.ra>40&&v.ias>v.vitesses().vapp*(c.ch&&E.d>900?1.5:1.35))return'Trop vite';if(E.d<1100&&!c.eau&&!v.casse&&(v.train<.9||v.cran<n-1))return'Pas prêt à temps';return''}
// un double de l'avion, sans effet sur le vrai
function double(v){const d=Object.create(Object.getPrototypeOf(v));for(const k of Object.keys(v)){const x=v[k];d[k]=Array.isArray(x)&&k!=='crans'?x.slice():x}const e=v.env;d.env={sol:e.sol,piste:e.piste,vent:(P,t)=>e.vent(P,t),turb:0,obstacle:null};d.pa={...v.pa};d.surf={...v.surf};d.evt=null;d.reve=1;return d}
/* un atterrissage volé en imagination, par petits morceaux */
export class Essai{constructor(v,m,h){this.v=double(v);this.m=m;this.h=h;this.t=0;this.n=0;this.fini=false;this.raison='';this.max=m.d/55+150;this.dc=620+min(380,(v.env.turb||0)*330); /* air agité : prêt plus tôt */engager(this.v,m);this.al=new Alertes(this.v);this.al.dec=false;this.bruit='';this.bas=v.ra<300 /* remise de gaz : le début est normal */}
  avancer(ms){const v=this.v,f=performance.now()+ms,G_=v.a.gh;for(;;){v.pas(.05);this.t+=.05;this.n++;let r='';guide(v,x=>{r=r||x;return true},this.h);if(!r&&this.n%5===0){this.al.maj(.25);this.al.file.length=0;if(!this.bruit&&this.t>(this.bas?14:2)){const q=this.al.mode.find(q=>!/^ENG|^FUEL|SINK$/.test(q[0])||q[0]==='SINK RATE');if(q)this.bruit=q[0]}r=juger(v);const c=v.ils,E=v.E,P=v.pa;if(v.etat!=='vol')r='relief';else if(this.t>this.max)r='trop long';else if(v.ra<(c.via?105:0)&&this.t>15&&(v.vz<2||this.t>40)&&E&&(E.d>c.dv||E.d<0))r='relief';else if(v.ias>v.vitesses().vmo+3)r='vitesse';
      else if(E&&!c.via&&E.d<this.dc&&E.d>0){r=P.loc&&P.gs&&abs(E.lat)<14&&abs(E.gs)<.7&&v.vz>-6.5&&abs(v.inc)<8&&(v.casse||v.train>.95)&&v.cran===v.crans.length-1&&abs(v.volets-v.crans[v.cran].v)<.2&&v.ias<v.vitesses().vapp*1.14+2?'ok':'instable'}}
    if(r){this.fini=true;this.raison=r;return true}if(this.n%20===0&&performance.now()>f)return false}}
  get bon(){return this.raison==='ok'}get net(){return this.bon&&!this.bruit}}
/* cherche la meilleure approche ; plan : solution prudente déjà connue (planPiste), gardée si rien de mieux */
export class Reflexion{constructor(v,L,h,vent,plan){this.ms=0;this.v=v;this.h=h;this.plan=plan;this.C=candidats(v,L,vent);this.vus=this.C.length;this.i=0;this.n=0;this.rate=new Map();this.res=null;this.fini=false;this.lim=plan?plan.d*1.03:1e9;this.sur=null}
  // une approche sans alarme si possible ; sinon la première qui se pose quand même
  avancer(ms){const d=performance.now();this.chercher(d+ms);this.ms+=performance.now()-d;if(!this.fini&&this.ms>2500&&(this.moins||this.plan))this.fini=true;if(this.fini&&!this.res)this.res=this.moins||null}
  chercher(f){while(!this.fini){if(!this.essai){const c=this.C[this.i++];if(!c||this.n>=45){if(this.lim<1e9){this.lim=1e9;this.i=0;this.sur=this.plan;this.essai=new Essai(this.v,this.plan,this.h);this.n++;this.n=min(this.n,30);this.vieux=1}else{this.fini=true;break}}
        else if(c.d>this.lim)continue;if(!this.essai){
        const q=c.b.ap+c.b.nom+c.b.cap;if(c.d<(this.rate.get(q)||0))continue;const m=tracer(this.v,c,this.h);if(!m){if(performance.now()>f)return;continue}this.essai=new Essai(this.v,m,this.h);this.n++}}
      if(this.essai.avancer(max(1,f-performance.now()))){const s=this.essai;this.essai=null;s.m.t=s.t;(this.log||=[]).push([s.m.b.nom,s.m.d|0,s.m.dv|0,s.raison,s.bruit,s.t|0]);if(s.net){this.res=s.m;this.fini=true}else if(s.bon){this.moins??=s.m;if(s.m.ch)this.rate.set(s.m.b.ap+s.m.b.nom+s.m.b.cap,s.m.d*1.02)}else if(s.m.ch)this.rate.set(s.m.b.ap+s.m.b.nom+s.m.b.cap,s.m.d*(/Trop|Pas prêt|instable/.test(s.raison)?1.09:1.01))}
      if(performance.now()>f)return}}}
