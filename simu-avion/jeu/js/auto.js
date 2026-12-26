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
export function planPiste(v,L,h,vent=[0,0]){const p=v.pos,G=v.a.gh,V=max(v.vsol,v.vitesses().vapp*1.25),R=V*V/(9.8*.38),rt=v.vsol>30?v.route:v.cap;let m=null;
  for(const b of L){const tp=tan(b.pente*rad),dx=p[0]-b.x,dz=p[2]-b.z,d=-(dx*b.u+dz*b.w),lat=dx*-b.w+dz*b.u,H=p[1]-G-b.alt,ec=b.bonus-min(0,vent[0]*-b.u+vent[1]*-b.w)*2500;
    const gl=s=>b.alt+(s+300)*tp,libre=D=>{for(let s=1500;s<=D;s+=400)if(h(b.x-b.u*s,b.z-b.w*s)+45>gl(s))return false;return true};
    // déjà dans l'axe, assez loin et pas trop haut
    if(d>4000&&d<36000&&abs(lat)<d*.10&&abs(d180(rt-b.cap))<40&&H<(d+300)*tp*1.12+30&&libre(d)){const c=hypot(d,lat)+ec;if(!m||c<m.c)m={b,c,d:hypot(d,lat),via:[],hc:max(b.alt+G+400,min(p[1],b.alt+G+(d+300)*tp-60))};continue}
    for(const dv0 of[9000,13000,18000,24000,30000]){let ok=false;const P=[b.x-b.u*dv0,b.z-b.w*dv0];
      if(!libre(dv0+1500))continue;const hg=gl(dv0-1800);
      for(const ch of[[],...[1,-1].flatMap(s=>[[1,2.6],[1,5],[-1.5,3]].map(([k,l])=>[[P[0]-b.u*k*R+-b.w*s*l*R,P[1]-b.w*k*R+b.u*s*l*R]]))]){
        let q=[p[0],p[2]],c=rt,D=0,hm=-1e9;const T=[...ch,P];let bon=true;for(const t of T){const a=aller(q,c,t,R);if(!a){bon=false;break}D+=a.D;c=a.k;hm=max(hm,haut(h,q[0],q[1],t[0],t[1]));if(t!==P)for(let i=0;i<16;i++){const r=i%2?R:R*.5;hm=max(hm,h(t[0]+r*sin(i*rad*22.5),t[1]+r*cos(i*rad*22.5))-60)}q=t}
        if(!bon)continue;const a2=abs(d180(b.cap-c));if(a2>75)continue;D+=dv0+R*rad*a2*.5;const hc=max(hm+300,b.alt+450)+G,hd=max(hc,min(hc+250,hg+G+100));
        const trop=max(0,hc-G-hg),des=max(0,p[1]-hc-D*.075)*9,co=D+ec+des+trop*60;if(trop>330)continue;if(!m||co<m.c){m={b,c:co,d:D,via:T,hc:hm-b.alt>250?hd:hc}}ok=true}
      if(ok)break}}
  return m}
// à chaque image pendant l'atterrissage automatique : points de passage, axe, volets, train, freins ; refaire() si l'approche est ratée
export function guide(v,refaire,h){const P=v.pa,c=v.ils,E=v.E;if(v.sol){if(P.gs==='ROUL'&&!v.a.prop)v.revOn=v.vsol>32;return}v.revOn=false;
  if(c.via){const dx=c.via[0]-v.pos[0],dz=c.via[1]-v.pos[2],D=hypot(dx,dz);let r=D,q=c.via;for(const s of c.suite){r+=hypot(s[0]-q[0],s[1]-q[1]);q=s}c.reste=13000+max(0,r-9000);const dern=!c.suite.length;
    if(D<v.vsol*(dern?14:9)||dern&&E?.face&&abs(E.loc)<2&&E.d>4000)c.via=c.suite.shift()||null;else{const k=versCap(dx,dz);c.n=(c.n||0)+1;if(c.n%12===1){const o={};c.ev=d180(capSur(v,h,k,.05,o)-k);monter(v,o.k,.05)}P.cap=n360(k+(c.ev||0))}}
  else if(E&&!P.loc){P.cap=n360(c.cap+max(-40,min(40,-E.lat*.02)));if(E.d<3500&&refaire('Mal aligné'))return}
  if(E&&!c.via&&E.d<3800&&E.d>700&&(!P.gs&&E.gs>1.2&&refaire('Trop haut')||E.d<2600&&!v.casse&&(!v.trainCmd||v.cran<v.crans.length-2)&&refaire('Pas prêt à temps')))return;
  if(!c.via||c.reste<20000)v.prepare();else{const f=v.cran?v.crans[v.cran].vfe*KT-6*KT:1e9;P.vit=min(max(P.vit,v.vitesses().vls+5),f,250*KT);if(v.cran&&v.ias>v.vs(v.crans[v.cran-1].v)*1.32&&abs(v.crans[v.cran].v-v.volets)<.02)v.cran--;v.spoilCmd=v.ias>P.vit+8&&v.vz<-3?.6:0}}
// relief trop proche dans toutes les directions : monter au mieux
export function monter(v,k,m){if(k<=m)return;const P=v.pa;P.alt=max(P.alt,v.pos[1]+500);P.vit=min(P.vit,max(v.vitesses().vert,v.vitesses().vls+8));v.spoilCmd=0}
