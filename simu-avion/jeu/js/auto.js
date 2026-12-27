// Vol automatique : choix de la piste, chemin jusqu'à elle, relief évité. Aucun affichage ici.
import {d180,n360,KT} from './vol.js';
const {sin,cos,tan,atan,atan2,max,min,abs,hypot}=Math,rad=Math.PI/180,versCap=(x,z)=>n360(atan2(x,-z)/rad);
// cap le plus proche du cap voulu qui passe au-dessus du relief ; m : pente que l'avion sait tenir
export function capSur(v,h,cap,m=.05,sur=null){const p=v.pos,G=v.a.gh,V=max(v.vsol,60),R=V*V/(9.8*.38),r0=v.vsol>30?v.route:v.cap;let b=cap,bm=1e9;
  for(const e of[0,15,-15,30,-30,45,-45,65,-65,90,-90,120,-120,150,-150,180,-180]){let r=d180(cap+e-r0),c=r0*rad,x=p[0],z=p[2],k=-1;if(abs(e)>100&&abs(r)>20&&r*e<0)r+=e<0?-360:360;r*=rad;
    for(let s=0;s<15000&&k<bm;){const u=s<5000?300:700,w=r<0?max(r,-u/R):min(r,u/R);c+=w;r-=w;x+=sin(c)*u;z-=cos(c)*u;s+=u;k=max(k,(h(x,z)+G+170-p[1])/s)}
    if(k<=m){if(sur)sur.k=k;return n360(cap+e)}if(k<bm){bm=k;b=cap+e}}if(sur)sur.k=bm;return n360(b)}
const haut=(h,x,z,X,Z)=>{const n=Math.ceil(hypot(X-x,Z-z)/500)+1;let m=-1e9;for(let i=0;i<=n;i++){const a=x+(X-x)*i/n,b=z+(Z-z)*i/n,k=900/(hypot(X-x,Z-z)||1);m=max(m,h(a,b),h(a-(Z-z)*k,b+(X-x)*k)-90,h(a+(Z-z)*k,b-(X-x)*k)-90)}return m};
// distance pour aller de p (cap c, rayon R) au point q ; infini s'il est à l'intérieur du virage
function aller(p,c,q,R){const dx=q[0]-p[0],dz=q[1]-p[1],D=hypot(dx,dz),k=versCap(dx,dz),t=d180(k-c),s=t<0?-1:1;if(abs(t)>4&&hypot(q[0]-p[0]-cos(c*rad)*s*R,q[1]-p[1]-sin(c*rad)*s*R)<R*1.05)return null;return{D:D+R*rad*abs(t)*.8,k}}
/* L : pistes possibles {x,z,u,w,cap,alt,L,pente,...,bonus}. Rend la meilleure avec son chemin :
   via, points de passage jusqu'à l'axe ; hc, hauteur de croisière du chemin. */
// Vt : vitesse prévue pendant le tour, si elle est plus basse que la vitesse actuelle
export function planPiste(v,L,h,vent=[0,0],Vt=0){const p=v.pos,G=v.a.gh,V=Vt||max(v.vsol,v.vitesses().vapp*1.25),R=V*V/(9.8*.38),rt=v.vsol>30?v.route:v.cap,eh=Vt?max(0,v.va*v.va-V*V)/19.6:0;let m=null; // eh : hauteur que vaut la vitesse en trop
  for(const b of L){const tp=tan(b.pente*rad),dx=p[0]-b.x,dz=p[2]-b.z,d=-(dx*b.u+dz*b.w),lat=dx*-b.w+dz*b.u,H=p[1]-G-b.alt,ec=b.bonus+(Vt?max(0,b.pente-4)*30000:0)-min(0,vent[0]*-b.u+vent[1]*-b.w)*2500;
    const gl=s=>b.alt+(s+300)*tp,libre=D=>{for(let s=1500;s<=D;s+=400)if(h(b.x-b.u*s,b.z-b.w*s)+45>gl(s))return false;return true};
    // déjà dans l'axe, assez loin et pas trop haut
    if(d>4000&&d<36000&&abs(lat)<d*.10&&abs(d180(rt-b.cap))<40&&H+eh<(d+300)*tp*1.12+30+(Vt?60:0)&&libre(d)){const c=hypot(d,lat)+ec;if(!m||c<m.c)m={b,c,d:hypot(d,lat),via:[],hc:max(b.alt+G+400,min(p[1],b.alt+G+(d+300)*tp-60))};continue}
    for(const dv0 of[9000,13000,18000,24000,30000]){let ok=false;const P=[b.x-b.u*dv0,b.z-b.w*dv0];
      if(!libre(dv0+1500))continue;const hg=gl(dv0-1800);
      for(const ch of[[],...[1,-1].flatMap(s=>[[1,2.6],[1,5],[-1.5,3],...(Vt?[[4,4],[2,9]]:[])].map(([k,l])=>[[P[0]-b.u*k*R+-b.w*s*l*R,P[1]-b.w*k*R+b.u*s*l*R]]))]){
        let q=[p[0],p[2]],c=rt,D=0,hm=-1e9;const T=[...ch,P];let bon=true;for(const t of T){const a=aller(q,c,t,R);if(!a){bon=false;break}D+=a.D;c=a.k;hm=max(hm,haut(h,q[0],q[1],t[0],t[1]));if(t!==P)for(let i=0;i<16;i++){const r=i%2?R:R*.5;hm=max(hm,h(t[0]+r*sin(i*rad*22.5),t[1]+r*cos(i*rad*22.5))-60)}q=t}
        if(!bon)continue;const a2=abs(d180(b.cap-c));if(a2>75)continue;D+=dv0+R*rad*a2*.5;const hc=max(hm+300,b.alt+450)+G,hd=max(hc,min(hc+250,hg+G+100));
        const trop=max(0,hc-G-hg),des=max(0,p[1]+eh-hc-(D-(Vt?dv0*.5:0))*(Vt?.058:.075))*(Vt?80:9),co=D+ec+des+trop*60;if(trop>330)continue;if(!m||co<m.c){m={b,c:co,d:D,via:T,hc:hm-b.alt>250?hd:hc}}if(!Vt||des<2400)ok=true}
      if(ok)break}}
  return m}
// à chaque image pendant l'atterrissage automatique : points de passage, axe, volets, train, freins ; refaire() si l'approche est ratée
export function guide(v,refaire,h){const P=v.pa,c=v.ils,E=v.E;if(v.sol){if(P.gs==='ROUL'&&!v.a.prop)v.revOn=v.vsol>32;return}v.revOn=false;if(c.ch)return suivreChemin(v);
  if(c.via){const dx=c.via[0]-v.pos[0],dz=c.via[1]-v.pos[2],D=hypot(dx,dz);let r=D,q=c.via;for(const s of c.suite){r+=hypot(s[0]-q[0],s[1]-q[1]);q=s}c.reste=13000+max(0,r-9000);const dern=!c.suite.length;
    if(D<v.vsol*(dern?14:9)||dern&&E?.face&&abs(E.loc)<2&&E.d>4000)c.via=c.suite.shift()||null;else{const k=versCap(dx,dz);c.n=(c.n||0)+1;if(c.n%12===1){const o={};c.ev=d180(capSur(v,h,k,.05,o)-k);monter(v,o.k,.05)}P.cap=n360(k+(c.ev||0))}}
  else if(E&&!P.loc){P.cap=n360(c.cap+max(-40,min(40,-E.lat*.02)));if(E.d<3500&&refaire('Mal aligné'))return}
  if(E&&!c.via&&E.d<3800&&E.d>700&&(!P.gs&&E.gs>1.2&&refaire('Trop haut')||E.d<2600&&!v.casse&&(!v.trainCmd||v.cran<v.crans.length-2)&&refaire('Pas prêt à temps')))return;
  if(!c.via||c.reste<20000)v.prepare();else{const f=v.cran?v.crans[v.cran].vfe*KT-6*KT:1e9;P.vit=min(max(P.vit,v.vitesses().vls+5),f,250*KT);if(v.cran&&v.ias>v.vs(v.crans[v.cran-1].v)*1.32&&abs(v.crans[v.cran].v-v.volets)<.02)v.cran--;v.spoilCmd=v.ias>P.vit+8&&v.vz<-3?.6:0}lent(v)}
// au ras du relief on ralentit, comme un vrai équipage : le GPWS reste muet
function lent(v){const P=v.pa;if(!v.plane&&v.ils?.via&&!P.gs&&v.ra<680&&v.ra>60)P.vit=min(P.vit,max(v.vitesses().vls+5,212*KT))}
const lentA=(v,c)=>{if(v.ra<640&&v.ra>60&&(c.via||v.E.d>9000))v.pa.vit=min(v.pa.vit,max(v.vitesses().vls+5,205*KT))};
// relief trop proche dans toutes les directions : monter au mieux
export function monter(v,k,m){if(k<=m)return;const P=v.pa;P.alt=max(P.alt,v.pos[1]+500);P.vit=min(P.vit,max(v.vitesses().vert,v.vitesses().vls+8));v.spoilCmd=0}
/* ---------- plan suivi par l'avion ---------- */
// m : résultat de planPiste (points de passage) ou de tracer (chemin complet m.ch)
export function engager(v,m){const b=m.b,P=v.pa,V=v.vitesses(),q=m.ch;v.ils={x:b.x,z:b.z,alt:b.alt,cap:b.cap,L:b.L,pente:b.pente,nom:b.nom,ap:b.ap,...(b.champ?{champ:true,eau:b.eau}:{}),...(b.urg?{urg:true}:{}),via:q?[b.x-b.u*m.dv,b.z-b.w*m.dv]:m.via[0]||null,suite:q?[]:m.via.slice(1),auto:1};if(q)Object.assign(v.ils,{ch:q,k:0,h0:m.hc,dv:m.dv,reste:m.d,tot:m.d,ec:0,...(m.pl||{})});
  Object.assign(P,{on:true,thr:true,deco:0,lat:'HDG',cap:q||m.via.length?P.cap:b.cap,vert:'ALT',alt:m.hc,altV:0,app:true,loc:false,gs:false,vite:true,vit:max(V.vls+5,min(max(v.ias,V.vapp*1.25),250*KT))});v.revOn=false;v.spoilCmd=0;v.parc=false;v.autofrein=max(v.autofrein,2);v.calc();v.E=v.ecartIls()}
// hauteur prévue sur le chemin, à s mètres de l'entrée ; en vol plané : une pente douce, puis la pente finale
export const prevu=(c,s)=>{const tp=tan(c.pente*rad),r=c.rf;return c.alt+(r&&s>r?(r+300)*tp+(c.hd-(r+300)*tp)*(s-r)/max(1,c.tot-r):(max(0,s)+300)*tp)};
// suit un chemin tracé : virages, descente continue, vitesse, volets et train
function suivreChemin(v){const P=v.pa,c=v.ils,E=v.E,C=c.ch,n=C.length,V=max(v.vsol,50),p=v.pos;let b=1e18,k=c.k;for(let i=c.k;i<min(n,c.k+20);i++){const d=(C[i][0]-p[0])**2+(C[i][1]-p[2])**2;if(d<b){b=d;k=i}}c.k=k;c.ec=Math.sqrt(b);const r=c.reste=C[k][2],G=v.a.gh,cib=s=>G+prevu(c,s),ex=p[1]-cib(r);c.ex=ex;
  if(c.via&&E&&E.d>0&&E.d<c.dv+900&&abs(E.lat)<(v.plane?220:130)&&abs(d180(v.route-c.cap))<22&&r<c.dv+900)c.via=null;
  if(!P.loc){const L=V*5+150;let j=k;while(j<n-1&&C[j][2]>r-L)j++;const dx=C[j][0]-p[0],dz=C[j][1]-p[2],e=d180(versCap(dx,dz)-v.route),a=2*V*V*sin(max(-1.5,min(1.5,e*rad)))/max(hypot(dx,dz),L*.5);/* près du sol on monte d'abord, on tourne après */const bk=15.5*max(0,min(1,(v.ra-25)/70));P.cap=n360(v.route+max(-bk,min(bk,atan(a/9.8)/.028)))}
  if(!P.gs){P.alt=min(max(c.h0,p[1]<c.h0?c.h0:0),cib(r-V*9));P.vite=true}
  // sans moteur : la hauteur est la seule réserve. Trop haut, les aérofreins ; trop bas, rien qui freine
  if(v.plane){const V_=v.vitesses(),tr=v.trainCmd,cr=v.cran;v.prepare();const bon2=min(2,v.crans.length-1);if(v.cran>max(cr,bon2)||v.cran>cr&&(ex<-25&&r>1500||cr>=bon2&&ex<25))v.cran=cr;if(!c.eau&&!v.casse)v.trainCmd=tr||r<2300||r<9000&&ex>90&&v.ias<235*KT?1:0;P.vit=max(V_.vls,v.cran?v.vs()*1.36:v.vs(0)*1.34)+max(0,min(14,(ex-120)*.05));v.spoilCmd=r>500?max(0,min(1,max((ex-20)/110,v.ias>P.vit+9?.4:0)))*(v.ias>P.vit-4?1:.3):0;return}
  if(c.sp){c.sp=0;v.spoilCmd=0}v.prepare();lent(v);const vls=v.vitesses().vls,vite=v.ias-P.vit;
  // trop haut ou trop vite : aérofreins, et train sorti tôt
  if(v.ra>60&&v.ias>vls*1.1&&v.gazCmd<.12&&r<16000&&(vite>(c.sq?3:8)||!P.gs&&ex>45)){c.sp=c.sq=1;v.spoilCmd=1;if(!v.casse&&!c.eau&&r<14000)v.trainCmd=1}else c.sq=0;
  if(!v.casse&&!c.eau&&r<16000&&v.ra<340&&v.ias<235*KT)v.trainCmd=1}
/* ---------- vol assisté : le joueur tient les joysticks, l'avion règle seul les gaz, le train, les volets, les aérofreins et les freins ----------
   v.aid.m : deco (volets, gaz, montée), vol (volets rentrés, vitesse tenue), atter (approche, arrondi, freinage), remise (gaz remis, on remonte).
   A.plan() : choisit une piste et règle v.ils ; A.dit(texte, secondes). */
export function assister(v,dt,A){const a=v.aid,P=v.pa,n=v.crans.length-1,V=v.vitesses(),c=v.ils,E=v.E,une=(k,s,d)=>{if(!a[k]){a[k]=1;A.dit(s,d)}},pret=()=>abs(v.crans[v.cran].v-v.volets)<.02;
  const serre=()=>{const x=v.crans[v.cran].vfe*KT;if(v.cran&&v.ias>x-3*KT&&pret())v.cran--};
  if(a.m==='deco'){v.revOn=false;v.spoilCmd=0;v.arme=false;if(!P.on)P.thr=false;
    if(!a.p){a.p=1;v.coupe=false;v.gazCmd=0;v.parc=true;v.cran=min(2,n)}
    if(a.p===1){if(pret()&&v.spoil<.05){a.p=2;v.parc=false;A.dit('C’est parti ! Garde l’avion au milieu de la piste.',5)}return}
    if(v.sol){if(v.frein&&!v.volé){v.aid=null;v.gazCmd=0;v.rto=true;return A.dit('Décollage arrêté, freinage maximum')}v.gazCmd=min(1,v.gazCmd+dt*.4);if(v.ias>V.vr)une('t','Tire doucement vers toi pour décoller !',4);return}
    v.gazCmd=1;if(v.ra>12&&v.vz>1&&!v.casse)v.trainCmd=0;
    if(v.ra>300||v.ra>60&&v.ias>max(V.v2+30*KT,v.crans[v.cran].vfe*KT-10*KT)){a.m='vol';A.dit('Bien joué ! Monte tranquillement, je rentre les volets.',5)}return}
  if(a.m==='vol'){if(v.sol){a.m='atter';return}if(!v.casse&&v.ra>40&&v.vz>-3)v.trainCmd=0;v.revOn=false;
    if(v.cran){P.vit=min(V.vert,v.crans[v.cran].vfe*KT-8*KT);serre();if(pret()&&v.ias>min(v.vs(v.crans[v.cran-1].v)*1.3,max(P.vit-6*KT,v.vs(v.crans[v.cran-1].v)*1.16)))v.cran--}
    else if(!P.on)P.vit=max(V.vert,min((v.pos[1]<3050?250:300)*KT,V.vmo*.85,v.a.md*.93*v.ias/max(v.mach,.05)));
    P.thr=true;if(!P.on)v.spoilCmd=v.ias>P.vit+15*KT&&v.gazCmd<.05?.6:0;return}
  if(P.on)return; // le pilote auto tient l'avion : l'aide reprend quand le joueur reprend la main
  if(a.m==='remise'){P.thr=false;v.gazCmd=1;v.revOn=false;v.spoilCmd=0;v.arme=false;v.cran=min(v.cran,max(1,n-2));serre();if(v.sol&&v.solT>2&&v.ias<V.vr*.8){a.m='atter';return}if(v.vz>1&&!v.casse)v.trainCmd=0;if(v.ra>250&&!A.plan())a.m='vol';return}
  // atterrissage
  if(v.sol&&v.solT>.15){P.thr=false;v.gazCmd=0;v.autofrein=max(v.autofrein,2);v.spoilCmd=1;v.revOn=!v.a.prop&&v.vsol>32&&!v.casse&&!v.ventre;if(v.volé||v.vsol<3)une('s','Posé ! Je freine, reste au milieu de la piste.',4);if(v.vsol<3){v.parc=true;v.revOn=v.arme=false;v.spoilCmd=0;if(!v.flotte)v.cran=0;v.aid=null}return}
  if(!c||!E){P.thr=true;if((a.x=(a.x||0)+dt)>3){a.x=0;if(!A.plan())a.m='vol'}return}
  const urg=!c.aide;v.revOn=false;
  if(!urg){if(c.via){const D=hypot(c.via[0]-v.pos[0],c.via[1]-v.pos[2]),der=!c.suite.length;let r=D,q=c.via;for(const s of c.suite){r+=hypot(s[0]-q[0],s[1]-q[1]);q=s}c.reste=13000+max(0,r-9000);
      if(D<v.vsol*(der?14:9)||D<v.vsol*32&&D>(c.mieux||1e9)+60||der&&E.face&&abs(E.loc)<3&&E.d>4000){c.via=c.suite.shift()||null;c.mieux=0;if(!c.via)a.dv=v.t}
      else if(D<(c.mieux||1e9))c.mieux=D;else if(D>c.mieux+3000&&A.plan())return}
    else{const loin=E.d>0&&(!E.face||abs(E.loc)>60);a.l=loin?(a.l||0)+dt:0;if(a.l>(v.t-(a.dv??-99)<50?35:6)){a.l=0;if(A.plan())return}
      // trop loin sur la piste, ou à côté tout près du seuil : on recommence
      const r=E.d<-c.L*(v.ra>12?.3:.5)?'Piste dépassée':E.d<1300&&E.d>-c.L*.3&&v.ra>25&&abs(E.lat)>max(90,E.d*.16)?'Mal aligné':E.d<700&&E.d>-300&&v.ra>20&&(v.ias>V.vapp+30*KT||v.cran<n-1)?'Trop vite':'';if(r&&!v.plane){a.m='remise';a.f=0;a.rt=v.t;return A.dit(r+' : je remets les gaz. Tire pour remonter !',6)}}}
  if(!c.via||c.reste<20000){const t=v.trainCmd;v.prepare();if(t&&!c.eau&&!v.casse&&!v.plane)v.trainCmd=1}else if(v.cran){P.vit=min(max(P.vit,V.vls+5),v.crans[v.cran].vfe*KT-6*KT);if(pret()&&v.ias>v.vs(v.crans[v.cran-1].v)*1.32)v.cran--}
  if(!c.eau&&!v.casse&&!v.plane&&v.ra<340&&v.ias<235*KT&&(!c.via||c.reste<17000))v.trainCmd=1;lentA(v,c);
  // trop haut et trop vite : le train sorti tôt freine l'avion
  if(!c.eau&&!v.casse&&!v.plane&&v.ias<247*KT&&v.ias>P.vit+18*KT&&(c.via?c.reste<18000&&v.pos[1]>(c.hc||1e9)+150:E.d>0&&E.d<16000&&E.gs>.4))v.trainCmd=1;
  serre();const vite=v.ias-P.vit,haut=!c.via&&E.d>1500&&E.gs>.7;
  if(!v.plane)v.spoilCmd=v.ra>60&&v.gazCmd<.1&&v.ias>V.vls*1.08&&(vite>(v.spoilCmd?3:10)||haut&&v.vz<-1)?.6:0;
  const hf=8+max(0,-v.vz)*1.6;const long=!c.eau&&!v.casse&&E.d<-120&&v.ra<34;if(!a.f&&(v.ra<hf&&E.d<1500||long))a.f=1;else if(a.f&&v.ra>hf+14&&v.vz>0&&!long)a.f=0;
  if(a.f){P.thr=false;v.gazCmd=max(0,v.gazCmd-dt*.3);une('a','Tire doucement pour arrondir',3)}else P.thr=true}
/* Coup de pouce : le joueur pilote ; quand il lâche le joystick, l'avion va doucement tout seul là où il faut, et l'arrondi est amorti.
   x, y : joystick ; but : cible d'un vol lointain. Rend l'inclinaison à ajouter (degrés), la profondeur, et la direction au sol. */
const borne=(x,a,b)=>x<a?a:x>b?b:x;
export function pouce(v,x,y,but=null){const a=v.aid,z={inc:0,y:0,p:0};if(!a||v.pa.on||v.etat!=='vol')return z;const px=1-min(1,abs(x)/.4),c=v.ils,E=v.E,V=max(v.va,40),gam=Math.asin(borne(v.vz/V,-1,1))/rad;let py=1-min(1,abs(y)/.4),e=null,g=null;
  if(v.sol){const q=!v.volé&&a.axe?a.axe:E&&!c.eau?c:null;if(q&&v.vsol>4){const u=sin(q.cap*rad),w=-cos(q.cap*rad),l=(v.pos[0]-q.x)*-w+(v.pos[2]-q.z)*u,vl=v.vit[0]*-w+v.vit[2]*u;z.p=borne((d180(q.cap-v.cap)-borne(l*.3,-6,6)-vl*.8)*.12,-.6,.6)*px}
    if(!v.volé&&a.m==='deco'){const S=v.vitesses();a.vr=v.ias>S.vr+2?(a.vr||0)+1:0;if(a.vr>70&&v.ass<9)z.y=.42*py}return z}
  if(a.m==='deco'||a.m==='remise'){e=a.axe&&v.ra<250?d180(a.axe.cap-v.route):0;const S=v.vitesses();g=v.ass>17?2:borne(4+(v.ias-S.v2)*.35,v.ra<15?1.5:.5,8)}
  else if(a.m==='atter'&&c&&E){const b=viser(v);if(b){e=b.e;g=borne(atan2(b.dy,b.D)/rad,-6,5);if((v.ra<8+max(0,-v.vz)*2&&E.d<900||E.d<-60&&v.ra<34)&&!c.via){g=Math.asin(borne(-min(.16*v.ra+.45,.07*v.ra+1.05)/V,-1,1))/rad;e=borne(d180(c.cap-v.route)-E.lat*.12,-5,5);if(y>-.6){py=1;if(!v.casse&&!c.eau)z.k=.35}v.pal=v.ra<8?borne(d180(c.cap-v.cap)*.1,-.6,.6):v.pal}}}
  else if(but){e=but.e;g=borne(atan2(but.dy,but.D)/rad,-5,7)}else if(a.m==='vol'){e=0;g=v.ra<900?4:null}
  if(e!==null)z.inc=borne(e*1.1,-24,24)*px;if(g!==null)z.y=z.k?borne((g-gam)*.22,-.3,.75)*py:borne((g-gam)*.13,-.5,.5)*py;return z}
// relief devant dans les secondes qui viennent, sur la route actuelle ou dans le virage en cours
export function danger(v,h,T=16,mg=0){const V=max(v.vsol,50),Z=mg?max(v.vz,6):v.vz,w=v.sol?0:9.8*tan(borne(v.inc,-60,60)*rad)/V;let c=v.route*rad,x=v.pos[0],z=v.pos[2];for(let t=1;t<=T;t++){if(t<9)c+=w; // juste après une remise de gaz, seul un vrai relief compte
    x+=sin(c)*V;z-=cos(c)*V;if(h(x,z)+v.a.gh+(mg||(t<5?25:55))>v.pos[1]+(Z<0?Z:Z*.7)*t&&!(mg&&t<4))return t}return 0}
// vitesse du tour de piste assisté
export const vTour=v=>{const V=v.vitesses();return max(V.vls+5,V.vapp*1.25)};
// où viser pour suivre le chemin de l'atterrissage : point à quelques kilomètres devant, et écart de cap (degrés, à droite +)
export function viser(v){const c=v.ils,E=v.E,p=v.pos;if(!c||!E)return null;const G=v.a.gh,tp=tan(c.pente*rad),u=sin(c.cap*rad),w=-cos(c.cap*rad),L=max(700,v.vsol*14);let x,z,y;
  if(c.via){[x,z]=c.via;const D=hypot(x-p[0],z-p[2])||1,k=min(1,max(L,1500)/D);x=p[0]+(x-p[0])*k;z=p[2]+(z-p[2])*k;const h=c.hc||p[1],s=D*k*.09;y=max(p[1]-s,min(p[1]+s,h))}
  else{let s=E.d-max(L,min(6000,abs(E.lat)*2.2));if(E.d>300)s=max(s,-300);x=c.x-u*s;z=c.z-w*s;y=min(c.alt+G+max(0,s+300)*tp,max(p[1],c.hc||0))}
  return{x,y,z,e:d180(versCap(x-p[0],z-p[2])-(v.vsol>30?v.route:v.cap)),dy:y-p[1],D:hypot(x-p[0],z-p[2])}}
