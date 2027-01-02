// Dynamique de vol, systèmes et pilote automatique. Unités SI ; monde : x est, y haut, z sud ; avion : avant -z, droite +x.
const {PI,sin,cos,tan,atan,atan2,asin,sqrt,max,min,abs,pow,exp,sign,hypot,random}=Math; export const G=9.80665,KT=.514444,FT=.3048,rad=PI/180;
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t; export const n360=a=>((a%360)+360)%360, d180=a=>n360(a+180)-180;
export function isa(h){h=max(-500,h);let T,p;if(h<11000){T=288.15-.0065*h;p=101325*pow(T/288.15,5.25588)}else{T=216.65;p=22632*exp(-(h-11000)/6341.6)}const r=p/(287.05*T);return{T,p,r,a:sqrt(1.4*287.05*T)}}
const rot=(q,v)=>{const[x,y,z,w]=q,[a,b,c]=v,t=2*(y*c-z*b),u=2*(z*a-x*c),s=2*(x*b-y*a);return[a+w*t+y*s-z*u,b+w*u+z*t-x*s,c+w*s+x*u-y*t]}, inv=q=>[-q[0],-q[1],-q[2],q[3]];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export const quat=(cap,ass,inc)=>{const y=[0,sin(-cap/2),0,cos(-cap/2)],x=[sin(ass/2),0,0,cos(ass/2)],z=[0,0,sin(-inc/2),cos(-inc/2)];return mul(mul(y,x),z)};
export function crans(a){ // [nom, braquage 0..1, vitesse max]
  const k=sqrt(a.mlw*1000*G/(.5*1.225*a.A*2.5))/KT; const L=a.c==='A'&&a.an>1985&&!a.prop?[['0',0,0],['1',.12,1.85],['2',.38,1.62],['3',.65,1.52],['FULL',1,1.45]]:a.prop?[['0',0,0],['1',.3,1.8],['2',.6,1.6],['3',1,1.5]]:[['UP',0,0],['1',.06,2.0],['5',.22,1.85],['15',.45,1.72],['25',.75,1.58],[a.fam==='b777'||a.fam==='b787'||a.fam==='b747'||a.fam==='b757'||a.fam==='b767'?'30':'40',1,1.48]];
  return L.map(([n,v,f])=>({n,v,vfe:f?Math.round(k*f/5)*5:999})); }
export class Vol{
  constructor(a,env,o={}){this.a=a;this.env=env;this.o={protec:false,carb:.35,charge:.7,aide:true,...o};
    const AR=a.env,S=a.A;this.S=S;this.b=a.S;this.mac=S/a.S*1.08;this.cla=2*PI*AR/(2+sqrt(4+AR*AR*(1+pow(tan(a.fl*rad),2))))*1.06;this.K=1/(PI*AR*.80);this.cd0=a.vieux?.0215:a.cargo||a.baleine?.026:.0188;
    this.clMax=a.haut&&a.fam!=='b52'?2.75:a.vieux?2.25:a.fam==='a380'?2.35:a.fam==='b747'?2.45:2.55;this.clLisse=a.fl<10?1.5:1.38;
    this.crans=crans(a);this.vide=a.vide*1000;this.cu=(a.pax?a.pax*95:a.mtow*1000*.12)*this.o.charge;this.carbMax=max(2000,min((a.mtow-a.vide)*1000*.93,a.mtow*1000-this.vide-this.cu));this.carb=this.carbMax*this.o.carb;
    this.kx=.28*a.S/2;this.kz=.36*a.L/2;this.ky=.44*(a.S+a.L)/4;
    const scg=a.cg*a.L,sn=min(a.h*1.05+.6,a.L*.13)*(a.cargo?1.05:1);this.zn=sn-scg;this.zm=(this.mac*(a.arr?.16:.14)+.25);this.xt=a.haut?a.w*.47:a.S*(a.fam==='b377'?.10:a.S>55?.088:a.arr?.085:.107);
    const lt=a.cargo?a.L*.42:a.h*3.4;{const zq=a.L-lt*.55-scg;this.queue=[0,max(-a.h*.30,-a.gh+tan(11.6*rad)*(zq-this.zm)),zq]}
    this.pos=[0,0,0];this.vit=[0,0,0];this.q=[0,0,0,1];this.w=[0,0,0]; // w : roulis droite, cabré, lacet droite (rad/s)
    this.mx=0;this.my=0;this.pal=0;this.gaz=0;this.gazCmd=0;this.rev=0;this.revOn=false;this.n1=Array(a.ne).fill(20);this.panne=Array(a.ne).fill(0);this.poussee=Array(a.ne).fill(0);
    this.cran=0;this.volets=0;this.trainCmd=1;this.train=1;this.spoilCmd=0;this.arme=false;this.spoil=0;this.frein=0;this.parc=false;this.autofrein=0;this.freinage=0;
    this.t=0;this.sol=true;this.solT=0;this.etat='vol';this.g=1;this.comp=[0,0,0];this.toucher=null;this.air=0;this.dist=0;this.feux={nav:true,strobe:true,beacon:true,ph:true};
    this.pa={on:false,thr:false,lat:'HDG',vert:'ALT',cap:0,alt:3000*FT,vs:0,vit:150*KT,app:false,loc:false,gs:false,dv:true,deco:0};this.ils=null;this.turb=[0,0,0];this.tb=[0,0,0];this.surf={ail:0,prof:0,dir:0};this.masse();this.calc();}
  masse(){this.m=this.vide+this.cu+this.carb;return this.m}
  clm(v,out=1){return this.clLisse+(this.clMax-this.clLisse)*(v<=0?0:.42*min(1,v/.12)+.58*v)*out}
  vs(v=this.volets,m=this.m,r=1.225){return sqrt(2*m*G/(r*this.S*this.clm(v)))} // vitesse de décrochage (équivalente)
  vitesses(){const dec=this.crans[this.a.c==='A'?2:2].v,s=this.vs(dec),vr=s*1.13,v2=s*1.2,vref=max(this.vs(1)*1.25,0);return{vr,v1:vr-4*KT,v2,vref,vapp:vref+5*KT,vls:this.vs()*(this.volets>.02?1.2:1.23),vmo:min(this.a.vm*KT,this.a.mm*this.atm.a*sqrt(this.atm.r/1.225)),vfe:this.crans[this.cran].vfe*KT,vert:this.vs(0)*1.42}}
  placer(x,y,z,cap,v=0,pente=0){const ass=v>40?this.assiette(v,pente):0;this.pos=[x,y,z];this.q=quat(cap,ass,0);this.vit=[sin(cap)*cos(pente)*v,sin(pente)*v,-cos(cap)*cos(pente)*v];this.w=[0,0,0];this.calc()}
  assiette(v,p){const r=isa(this.pos[1]).r,c=2*this.m*G/(r*v*v*this.S);return cl((c-this.cl0(this.volets))/this.cla,-.05,.2)+p}
  cl0(v){return .20+1.0*v+.12*min(1,v/.12)*(1-v)}
  calc(){ // grandeurs dérivées
    this.atm=isa(this.pos[1]);const f=rot(this.q,[0,0,-1]),u=rot(this.q,[0,1,0]),d=rot(this.q,[1,0,0]);this.fwd=f;this.up=u;this.dr=d;this.cap=n360(atan2(f[0],-f[2])/rad);this.ass=asin(cl(f[1],-1,1))/rad;const c=max(1e-3,cos(this.ass*rad));this.inc=atan2(-d[1],u[1])/rad;
    this.vsol=hypot(this.vit[0],this.vit[2]);this.route=this.vsol>1?n360(atan2(this.vit[0],-this.vit[2])/rad):this.cap;this.vz=this.vit[1];
    const vt=this.env.vent?this.env.vent(this.pos,this.t):[0,0,0];this.vent=vt;const va=[0,1,2].map(i=>this.vit[i]-vt[i]-this.turb[i]);const b=rot(inv(this.q),va);this.va=hypot(...va);this.alpha=atan2(-b[1],max(-b[2],.1));this.beta=atan2(b[0],max(-b[2],5));if(this.va<8){this.alpha*=this.va/8;this.beta*=this.va/8}
    this.mach=this.va/this.atm.a;this.ias=this.va*sqrt(this.atm.r/1.225);this.vb=b;this.vaVec=va;
    this.solh=this.env.sol(this.pos[0],this.pos[2]);this.ra=max(-5,(this.pos[1]-this.a.gh-this.solh.h));const pr=this._ia;this.acc=pr===undefined?0:this.acc||0;}
  pas(dt){ if(this.etat==='crash'){if(this.cause!=='dur'||(this.epave=(this.epave||0)+dt)>60)return;this.casse=true;this.train=this.trainCmd=0;this.coupe=this.parc=true;this.pa.on=this.pa.thr=false;this.gazCmd=this.gaz=0;this.mx=this.my=this.pal=0} const n=this.ra<60?max(1,Math.ceil(dt/(this.reve?.0085:.0045))):max(1,Math.ceil(dt/(this.reve?.017:.0085)));for(let i=0;i<n;i++)this.sous(dt/n); const a=(this.ias-(this._ia??this.ias))/dt;this._ia=this.ias;this.acc=(this.acc||0)+(a-(this.acc||0))*min(1,dt*1.5); }
  sous(dt){ const a=this.a,m=this.masse(),at=this.atm;this.t+=dt;
    /* turbulence */ const tu=this.env.turb||0;for(let i=0;i<3;i++){this.tb[i]+=(-this.tb[i]*.8*dt)+tu*sqrt(dt)*(random()-.5)*5;this.turb[i]+=(this.tb[i]*(i===1?.7:1)-this.turb[i])*min(1,dt*2.5)}
    if(this.sol&&this.vsol<20)this.turb=[0,0,0];
    this.pilote(dt);
    /* moteurs */ this.gaz+=cl(this.gazCmd-this.gaz,-dt*1.2,dt*1.2);const revOk=this.revOn&&this.sol&&!a.prop0;this.rev+=cl((revOk?1:0)-this.rev,-dt,dt*.7);
    let Tt=0,My=0,ff=0;const M=this.mach,sg=at.r/1.225,n=a.ne;
    for(let i=0;i<n;i++){const mort=this.panne[i]||this.carb<=0||this.coupe;const g=this.revOn?(revOk&&this.rev>.7?.72:0):this.gaz;const idle=this.sol?20:28,cible=mort?min(14,this.va*.09):idle+(100-idle)*pow(g,.78);const N=this.n1[i],r=a.prop?.9:lerp(.22,1.15,cl((N-20)/60));this.n1[i]+=cl((cible-N)*r,-13,a.prop?25:13)*dt;
      const k=mort?-.012*sg*M:pow(cl((this.n1[i]-18)/82),1.9);let T;if(a.prop)T=a.T*1000*k*min(1,58/max(this.va,30))*pow(sg,.85)*1.0;else T=a.T*1000*k*pow(sg,.74)*max(.35,1-(a.vieux?.32:.55)*M+.18*M*M);
      if(this.rev>.5)T*=-.42;this.poussee[i]=T;Tt+=T;const y=this.yMoteur(i);My-=T*y;ff+=mort?0:abs(T)/1000*(.0098+.0075*M)*(a.vieux?1.6:1)+.00034*a.T;}
    this.ff=ff;this.carb=max(0,this.carb-ff*dt);
    /* systèmes */ if(this.casse)this.train=this.trainCmd=0; const cv=this.crans[this.cran].v;this.volets+=cl(cv-this.volets,-dt*.055,dt*.055);this.train+=cl(this.trainCmd-this.train,-dt/(a.S>70?12:8.5),dt/(a.S>70?12:8.5));if(this.arme&&this.sol&&this.air>5&&this.gaz<.15){this.spoilCmd=1}if(this.sol&&this.gaz>.5&&this.spoilCmd&&!this.revOn){this.spoilCmd=0;this.autofreine=0}this.spoil+=cl(this.spoilCmd-this.spoil,-dt*1.4,dt*1.4);
    /* aérodynamique */ const V=max(this.va,.1),qd=.5*at.r*V*V,al=this.alpha,be=this.beta,v=this.volets,c0=this.cl0(v),cm=this.clm(v),as=(cm-c0)/this.cla,neg=-(1.0+c0)/this.cla;this.as=as;this.dec=al>as; const qr=.5*1.225*pow(this.vs(v)*.92,2),e=cl(qd/qr,0,1.0);this.eff=e;
    let CL;if(al>as){const x=al-as;CL=lerp(cm,1.05*sin(2*al)*.95,cl(x/.16))-min(.25,x*2)}else if(al<neg)CL=max(-1.1,c0+this.cla*neg);else{CL=c0+this.cla*al;const pr=(al-as*.82)/(as*.18);if(pr>0)CL-=.04*pr*cm}
    const hb=max(.05,(this.ra+a.gh*.6)/a.S),ge=hb<1?pow(16*hb,2)/(1+pow(16*hb,2)):1;CL*=1+(1-ge)*.10; const sp=this.spoil;CL*=1-sp*(this.sol?.82:.30);
    let CD=this.cd0+.062*pow(v,1.25)+.0165*this.train+sp*(this.sol?.085:.045)+this.K*ge*CL*CL+(this.dec?min(.9,(al-as)*3.2):0)+(M>a.md+.012?14*pow(M-a.md-.012,2):0)+.35*be*be+this.panne.reduce((s,x)=>s+(x?.0028*2/n:0),0);
    this.CL=CL;this.LD=CL/CD;const L=qd*this.S*CL,D=qd*this.S*CD,Y=-qd*this.S*.95*be; const vh=this.vaVec.map(x=>x/V);
    // portance perpendiculaire à la vitesse, dans le plan de symétrie
    let Fx=this.fwd.map((f,i)=>f*Tt-vh[i]*D+this.dr[i]*Y); const k=this.dr,lx=[k[1]*vh[2]-k[2]*vh[1],k[2]*vh[0]-k[0]*vh[2],k[0]*vh[1]-k[1]*vh[0]],ln=hypot(...lx)||1;for(let i=0;i<3;i++)Fx[i]+=lx[i]/ln*L; // droite × avant = haut
    if(this.env.pluie&&0)Fx[0]+=0;
    /* commandes → accélérations angulaires */
    let {mx,my}=this,py=this.pal; const phi=this.inc*rad,gros=cl((m-20000)/350000),[p,q,r]=this.w; const pa=this.pa.on; let pc,qc;
    if(pa){pc=this.cp;qc=this.cq}else{const pm=lerp(20,11,gros)*rad;pc=mx*abs(mx)*.55*pm+mx*.45*pm;const nM=V>60?min(6.5*rad,(1.5*G)/V+.012):4.5*rad;qc=my*(.45+.55*abs(my))*nM;
      if(abs(mx)<.03&&!this.sol){if(abs(this.inc)>(this.o.protec?33:60))pc=-sign(phi)*(abs(this.inc)-(this.o.protec?33:60))*.02;else if(this.o.aide&&abs(this.inc)<4)pc=-phi*.6}
      if((this.o.protec||this.garde)&&!this.sol){if(abs(this.inc)>(this.garde?48:62)&&sign(mx)===sign(phi))pc=0;const lim=as*.90;if(al>lim-.03)qc=min(qc,(lim-al)*1.4);if(this.ass>27&&qc>0)qc*=cl((31-this.ass)/4);if(this.ass<-13&&qc<0)qc*=cl((16+this.ass)/3);if(this.ias>this.vitesses().vmo+3)qc=max(qc,.008);if(al>lim-.012&&this.ra>30)this.gazCmd=1}
      if(!this.sol&&V>50){const f=cl(phi,-1.05,1.05);qc+=G/V*tan(f)*sin(f)*(abs(this.inc)<70?1:0)}}
    if(this.dec){const x=al-as;qc=min(qc,0)-cl(x*5,0,.35);pc=pc*.25+(this._ds??=random()>.5?1:-1)*cl(x*2.2,0,.35)*(1+.5*sin(this.t*2.1))}else this._ds=undefined;
    const kp=lerp(3.6,1.9,gros)*e*(this.dec?.4:1),kq=lerp(3.2,1.9,gros)*e; let dp=(pc*cl(e*1.2)-p)*kp,dq=cl((qc*cl(e*1.15)-q)*kq,-.5,.5);
    if(e<.7&&!this.sol)dq-=(.7-e)*.25*max(0,cos(this.ass*rad)); // vitesse trop faible : le nez tombe
    if(this.sol){const y_=pa&&this.pa.deco?this.dm||0:my;if(pa&&this.pa.gs==='ROUL')dq-=.05*e;else dq+=max(0,y_)*.27*e*(this.comp[0]>0||this.ass<9?1:.2)-(y_<=0?.05*e:0)}
    const coord=this.sol?0:G/V*sin(phi)*cos(this.ass*rad)*(V>30?1:0);let pr_=py;if(this.o.aide&&this.sol&&!pa)pr_=cl(py+mx*.9,-1,1); let dr=(coord*e-r)*lerp(2.2,1.3,gros)*max(e,.15)+pr_*.11*min(e,1.0)+be*1.5*e*(this.sol?.25:1); if(this.o.aide&&!this.sol&&!pa&&this.panne.some(x=>x))dr-=0;
    dr+=My*.8/(m*this.ky*this.ky)*-1*(-1);this.surf.ail+=(cl(pc/(12*rad))-0)*0; this.surf.ail=lerp(this.surf.ail,cl((dp/(kp||1))/(9*rad)+ (pa?0:mx*.35),-1,1),min(1,dt*9));this.surf.prof=lerp(this.surf.prof,cl(dq*2.2+(pa?0:my*.55),-1,1),min(1,dt*9));this.surf.dir=lerp(this.surf.dir,cl(pr_+(My?cl(-My/(a.T*1000*8),-.6,.6):0),-1,1),min(1,dt*7));
    /* gravité et contacts */ Fx[1]-=m*G;let mr=dp*m*this.kx**2,mq=dq*m*this.kz**2,ml=dr*m*this.ky**2;
    const pts=[]; const tr=this.train>.9; if(tr){const y=-a.gh-.22;pts.push([0,y,this.zn,.13,0],[-this.xt,y,this.zm,.5,1],[this.xt,y,this.zm,.5,2])};
    const touche=r=>{if(this.toucher0||this.casse&&this.t-this.casseT<20&&r.s.t!=='eau')return;this.toucher0={vz:this.vit[1],ias:this.ias,g:1,t:this.t,x:this.pos[0],z:this.pos[2],inc:this.inc,cap:this.cap,s:r.s.t};this.toucher={...this.toucher0};this.evt?.('toucher',this.toucher)};
    let contact=false,coque=null;const wW=()=>rot(this.q,[this.w[1],-this.w[2],-this.w[0]]),om=wW(); const parc=this.parc?1:0; this.comp=[0,0,0];
    const appui=(P,part,j,mu)=>{const o=rot(this.q,P),x=this.pos[0]+o[0],y=this.pos[1]+o[1],z=this.pos[2]+o[2];const s=this.env.sol(x,z),pen=s.h-y;if(pen<=0)return 0;let mt=0;if(s.t==='champ'){const n=this.env.sol(x+this.vit[0]*.15,z+this.vit[2]*.15);if(n.t==='champ')mt=cl((n.h-s.h)/.15,-14,14)}
      const vp=[this.vit[0]+om[1]*o[2]-om[2]*o[1],this.vit[1]+om[2]*o[0]-om[0]*o[2]-mt,this.vit[2]+om[0]*o[1]-om[1]*o[0]];if(s.t==='eau'){ // flottaison, portance de la coque à grande vitesse, traînée de l'eau
        const hv=hypot(vp[0],vp[2]),R=a.h*.42,p=part*(mu===undefined?.4:1),pe=pen+.10*sin(this.t*.8+x*.03),k=m*G*p/R,N=cl(k*pe*(1+hv*hv/420)-2*.75*sqrt(k*m*p)*(1+hv/45)*(vp[1]-hv*.02),0,m*G*p*5),f=(.36+.3*min(1,pen/R))*N/max(hv,4),F=[-vp[0]*f,N,-vp[2]*f],T=[o[1]*F[2]-o[2]*F[1],o[2]*F[0]-o[0]*F[2],o[0]*F[1]-o[1]*F[0]],b=rot(inv(this.q),T);Fx[0]+=F[0];Fx[1]+=N;Fx[2]+=F[2];mq+=b[0]-this.w[1]*m*this.kz**2*.9*part;ml-=b[1]+this.w[2]*m*this.ky**2*.9*part;mr-=b[2]+this.w[0]*m*this.kx**2*1.2*part;return{pen,vy:vp[1],s,x,z}}
      const ref=.24,k=m*G*part/ref,cc=2*.62*sqrt(k*m*part);let N=k*pen-cc*vp[1];if(N<0)N=0;N=min(N,m*G*part*7);
      let fx=0,fz=0;const hv=hypot(vp[0],vp[2]);
      if(mu===undefined){this.comp[j]=pen/ref;let hd=this.cap*rad;if(j===0)hd+=this.roulette*rad;const lx=sin(hd),lz=-cos(hd),vl=vp[0]*lx+vp[2]*lz,vt=vp[0]*-lz+vp[2]*lx;const adh=s.t!=='piste'?.35:(this.env.pluie?.38:.62),roul=s.t==='champ'?.08:s.t!=='piste'?.05:.014;const f=j?cl(max(this.freinage,parc))*adh*.85:0;let fl=-(roul+f)*N*cl(vl/.35,-1,1),ft=-cl(vt*N*.9/max(.6,abs(vl)*.16),-N*adh,N*adh);const h=hypot(fl,ft),mx_=N*adh*1.02;if(h>mx_){fl*=mx_/h;ft*=mx_/h}fx=lx*fl-lz*ft;fz=lz*fl+lx*ft;}
      else{const f=mu*N/max(hv,.5);fx=-vp[0]*f*min(1,1);fz=-vp[2]*f}
      Fx[0]+=fx;Fx[1]+=N;Fx[2]+=fz;const F=[fx,N,fz],T=[o[1]*F[2]-o[2]*F[1],o[2]*F[0]-o[0]*F[2],o[0]*F[1]-o[1]*F[0]],b=rot(inv(this.q),T);mq+=b[0];ml-=b[1];mr-=b[2];return{pen,vy:vp[1],s,x,z}};
    const vm=this.vsol;this.roulette=cl((pa?this.roulePA||0:cl(py+(this.o.aide?mx:0),-1,1))*lerp(65,3.5,cl(vm/30))*(vm>45?.6:1),-65,65);
    if(tr)for(const P of pts){const r=appui(P.slice(0,3),P[3],P[4]);if(r){contact=true;if(this.air>1)touche(r);if(r.s.t==='eau'){if(r.vy<-10&&!this.epave){this.finir('eau',r.vy);return}this.casse=true;this.casseT=this.t;this.train=this.trainCmd=0;this.evt?.('train',r.vy);break}if(r.vy<-6.6&&this.air>.5&&!this.casse){if(r.vy<-12){this.finir('dur',r.vy);return}this.casse=true;this.casseT=this.t;this.train=this.trainCmd=0;this.vit[1]*=.2;this.toucher0=null;this.evt?.('train',r.vy);break}}}
    // coque : queue, ventre, nez, moteurs, bouts d'aile
    let flotte=false;const nx=a.arr||a.haut?null:(a.ey[a.ey.length-1]*this.b/2);const CQ=[['queue',this.queue],['ventre',[0,-a.h*.5,0]],['nez',[0,-a.h*.42,-a.cg*a.L+a.h*.9]],['aile',[-this.b*.49,this.zAile??=this.hAile(),a.L*.06+this.b*.13]],['aile',[this.b*.49,this.zAile,a.L*.06+this.b*.13]]];if(nx)CQ.push(['moteur',[-nx,this.zMot(),-a.L*.03]],['moteur',[nx,this.zMot(),-a.L*.03]]);
    if(!tr&&this.vsol<40)for(const i of[-1,1])for(const j of[-.24,.2])CQ.push(['flanc',[i*a.w*.30,-a.h*.41,a.L*j]]);
    if(this.ra<this.b*.6+5)for(const[nom,P]of CQ){const r=appui(P,nom==='flanc'?.12:nom==='queue'||nom==='nez'?.25:.35,0,nom==='moteur'?.43:.42);if(r){coque=nom;if(r.s.t==='eau'){if(!this.epave&&(r.vy<-9||nom==='aile'&&this.vsol>35&&r.pen>3||this.ias>this.vs(0)*1.7)){this.finir('eau',r.vy);return}if(nom!=='aile'){if(this.air>1)touche(r);this.coupe=true;flotte=true}contact=contact||nom!=='aile';continue}const cs=this.casse&&this.t-this.casseT<5,mou=r.s.t!=='piste',ch=(nom==='aile'?this.vit[1]:r.vy)<-(cs?11:mou?7.5:5.5)||(nom==='nez'&&r.vy<-(cs?9:mou?5.5:3))||(nom==='aile'&&this.vsol>25&&r.pen>(cs?2.5:mou?1.6:.8))||(this.vsol>30&&r.pen>(cs||mou?2.6:1.4))||mou&&this.ias>this.vs()*1.9;if(ch&&!this.epave){this.finir('sol',r.vy);return}if(!tr&&nom!=='aile'&&this.air>1)touche(r);if(nom==='queue'&&!this.tq){this.tq=1;this.evt?.('queue')}if(nom==='ventre'||nom==='moteur')this.ventre=true;contact=contact||nom!=='queue'}}
    if(this.env.obstacle&&!this.guide&&!this.epave&&this.ra<350&&this.env.obstacle(this.pos,this.fwd,a)){this.finir('obstacle',this.vit[1]);return}
    /* intégration */ const ac=Fx.map(f=>f/m);this.g=lerp(this.g,(ac[0]*this.up[0]+(ac[1]+G)*this.up[1]+ac[2]*this.up[2])/G,min(1,dt*10));if(this.toucher0&&this.t-this.toucher0.t<1){this.toucher.g=max(this.toucher.g,this.g)}
    for(let i=0;i<3;i++){this.vit[i]+=ac[i]*dt;this.pos[i]+=this.vit[i]*dt} this.w[0]+=mr/(m*this.kx**2)*dt;this.w[1]+=mq/(m*this.kz**2)*dt;this.w[2]+=ml/(m*this.ky**2)*dt;for(let i=0;i<3;i++)this.w[i]=cl(this.w[i],-1.2,1.2);
    if(contact&&this.vsol<.25&&max(this.freinage,parc)>.05&&this.gaz<.2){this.vit[0]*=.9;this.vit[2]*=.9;this.w[2]*=.9}
    const [P_,Q_,R_]=this.w,h=dt/2,dqn=mul(this.q,[Q_*h,-R_*h,-P_*h,1]),nn=hypot(...dqn);this.q=dqn.map(x=>x/nn);
    this.dist+=this.vsol*dt;const s0=this.sol;this.sol=contact;if(contact&&this.toucher0)this.toucher.pire=min(this.toucher.pire??0,s0?0:this.vit[1],this.toucher.vz);/* le plus dur des contacts, rebonds compris */if(contact){this.solT+=dt;if(this.solT>1.2){this.air=0;this.toucher0=null}}else{this.solT=0;this.air+=dt;if(this.air>4)this.volé=true}
    this.calc();this.coque=coque;this.flotte=flotte; }
  hAile(){const a=this.a;return a.haut?a.h*.45-this.b*.02:-a.h*.31+tan(a.di*rad)*(this.b*.49-a.w*.28)} zMot(){const a=this.a;return max(-a.h*.31+tan(a.di*rad)*(a.ey[0]*this.b/2-a.w*.28)-a.nd*1.1-.3,-a.gh+.42)}
  yMoteur(i){const a=this.a;if(a.arr)return i===2?0:(i?1:-1)*a.w*.8;const p=i%(a.ne/2|0),d=i<a.ne/2;/* ordre gauche→droite */const l=a.jum?[a.ey[1]+.02,a.ey[1]-.02,a.ey[0]+.02,a.ey[0]-.02]:[...a.ey].reverse();const y=l.concat([...l].reverse())[i]*this.b/2;return d?-y:y}
  finir(type,vz){if(this.etat==='crash')return;this.etat='crash';this.cause=type;this.impact=vz;this.evt?.('crash',this.cause)}
  /* ---------- pilote automatique, automanette, freinage automatique ---------- */
  ecartIls(){const i=this.ils;if(!i)return null;const dx=this.pos[0]-i.x,dz=this.pos[2]-i.z,ux=sin(i.cap*rad),uz=-cos(i.cap*rad),av=dx*ux+dz*uz,lat=dx*-uz+dz*ux,d=-av;const da=d+300,h=this.pos[1]-this.a.gh-i.alt,pente=i.pente*rad;
    return{d,lat,h,loc:atan2(lat,max(d+i.L+300,300))/rad,gs:da>50?atan2(h,da)/rad-i.pente:0,hT:max(0,da*tan(pente)),da,face:cos((this.cap-i.cap)*rad)>0,dme:hypot(dx,dz,h)/1852}}
  // plus aucun moteur : l'avion plane
  get plane(){return this.panne.every(Boolean)||this.carb<=0||!!this.coupe}
  // urgence avec le pilote auto : il règle lui-même vitesse, volets et train
  prepare(){const P=this.pa,E=this.E,i=this.ils,n=this.crans.length-1,V=this.vitesses();if(!E||this.sol||!i.via&&!E.face&&E.d<0)return;const pl=this.plane,d=(i.via?(i.reste??13000):E.d)*(i.ch&&!i.eau?(i.tot<16000?.58:.8):i.pente>4.2?3.6/i.pente:1),ok=c=>this.ias<this.crans[c].vfe*KT-(i.ch?2:4)*KT;
    let c=pl?(d<9000?min(2,n):0):d<4200?n:d<7000?n-1:d<14000?min(2,n):0;if(pl&&d<2600&&this.ias>V.vapp*.98)c=n;if(c>this.cran&&ok(this.cran+1)&&abs(this.crans[this.cran].v-this.volets)<.05)this.cran++;
    if(!this.casse)this.trainCmd=!i.eau&&d<(pl?2600:6500)?1:0;const v=c===n&&this.cran===n?V.vapp:V.vapp*(this.cran>=n-1?1.10:1.25),lo=i.pente>3.6?26000:16000,cib=d<lo?(c>this.cran?max(V.vls,min(v,this.crans[this.cran+1].vfe*KT-(i.ch?16:6)*KT)):v):P.vit;if(pl){P.vit=max(V.vls,this.cran?this.vs()*1.3:this.vs(0)*1.34);this.spoilCmd=d>600?cl((this.ias-P.vit-3)/10)*(E.gs>-.3||!P.gs?1:.4):0}else{P.vit+=cl(min(P.vit,cib)-P.vit,-.04,.04);const vf=d>700&&(P.gs==='GS'||i.ch)&&this.gazCmd<.08&&this.ias>P.vit+(this.spoilCmd===.6?3:10);if(vf&&!this.spoilCmd)this.spoilCmd=.6;else if(!vf&&this.spoilCmd===.6)this.spoilCmd=0;if(!this.arme&&d<9000)this.arme=true}}
  pilote(dt){ const P=this.pa,E=this.ecartIls(),V=max(this.va,40);this.E=E;
    // freinage : pédales, autobrake
    let fr=this.frein;if(this.autofrein&&this.sol&&this.volé&&this.gaz<.2&&this.vsol>3){const cible=[0,1.7,3,5][this.autofrein],dec=-(this.accX||0);this.af=cl((this.af||.2)+(cible-dec)*dt*.35,0,1);fr=max(fr,this.af)}else this.af=.15;if(this.rto){if(!this.sol||this.gazCmd>.3)this.rto=false;else{fr=1;if(this.vsol<.5){this.rto=false;this.parc=true}}}this.freinage+=cl(fr-this.freinage,-dt*4,dt*3);
    this.accX=lerp(this.accX||0,((this.vsol-(this._vs??this.vsol))/dt),min(1,dt*3));this._vs=this.vsol;
    if(P.on&&P.deco&&this.decolle(dt,V))return;if(P.on&&this.redresse(V))return;
    if(P.thr){if(P.gs==='FLARE'||P.gs==='ROUL'){this.gazCmd=max(0,this.gazCmd-dt*.35)}else{const er=(P.vit-this.ias);const cib=cl(er*.12,-1.1,1.1);this.gazCmd=cl(this.gazCmd+(cib-(this.acc||0))*dt*.085,0,P.clb&&this.ra>5?.97:1)}}
    if(!P.on){this.cp=this.cq=0;this.cb=undefined;return}
    const ph=this.inc*rad;let bT=0;
    // modes d'approche
    if(P.app&&E&&E.face&&!(this.ils.auto&&this.ils.via)){if(!P.loc&&abs(E.loc)<(E.d>5000?6:3)&&E.d>0){const vl=this.vlat();if(abs(E.lat)<max(150,abs(vl)*22)||abs(E.loc)<.6)P.loc=true}if(P.loc&&!P.gs&&E.gs>-.45&&E.gs<.7&&E.d>200)P.gs='GS'}
    if(P.loc&&E){const vl=this.vlat(),lim=this.ra<60?.12:.42;const vd=cl(-E.lat*(E.d<4000?.075:.05),-V*.42,V*.42);bT=cl(atan((vd-vl)*.28/G*1.6),-lim,lim);if(this.ra<9)bT*=.35}
    else{let c=P.cap;if(P.lat==='NAV'&&this.dest){c=n360(atan2(this.dest.x-this.pos[0],-(this.dest.z-this.pos[2]))/rad+(P.ev||0))}const e=d180(c-(this.vsol>30?this.route:this.cap));bT=cl(e*.028,-.44,.44)}
    this.cp=cl((bT-ph)*1.0,-.09,.09);
    // vertical
    let vT;const gam=asin(cl(this.vz/V,-1,1));
    if(P.gs==='GS'){vT=-this.vsol*tan(this.ils.pente*rad)+cl((E.hT-E.h)*(this.ils.ch?.17:.22),-4,4);const hf=8+max(0,-this.vz)*2.1*lerp(.9,1.25,cl(this.m/400000));if(this.ra<hf){P.gs='FLARE';this.evt?.('flare')}}
    if(this.plane&&P.app&&!P.gs&&E&&!this.ils.via&&E.d<2500&&this.ra<9+max(0,-this.vz)*2.3)P.gs='FLARE';
    if(P.gs==='FLARE'){vT=-max(.55,.16*this.ra+.35);if(this.sol&&this.solT>.1)P.gs='ROUL'}
    if(!P.gs){if(P.vert==='VS')vT=P.vs;else{const lim=P.deco===4?cl((this.ias-P.vit+4)*1.6,.8,12):this.ias<this.vitesses().vls+4?0:cl((this.ias-P.vit*.93)*2.6,2,this.pos[1]>9000?8:15);vT=cl((P.alt-this.pos[1])*.11,-min(P.vite?17:12,max(5,this.ra*.03)),lim)}
      if(P.vert==='VS'&&sign(P.alt-this.pos[1])===sign(P.vs)&&abs(P.alt-this.pos[1])<max(40,abs(this.vz)*9)){P.vert='ALT'}}
    if(this.plane&&!this.sol&&P.gs!=='FLARE'){const vp=(gam-((P.vit-this.ias)*.05-(this.acc||0))/G)*V;if(!P.gs)vT=vp;else if(this.ias<P.vit)vT=min(vT,vp)}
    if(P.gs==='ROUL'){this.cq=this.ass>.3?-.028:0;this.cp=-ph*.8;const vl=this.vlat();const er=d180(this.ils.cap-this.cap),rl=cl(cl(-E.lat*.9,-6,6)*.5+er*1.0-vl*.4,-12,12);this.pal=cl(rl*.13,-1,1);this.roulePA=cl(rl*.12,-1,1);return}
    const gT=asin(cl(vT/V,-.26,.35));let qT=cl((gT-gam)*(P.gs==='FLARE'?1.25:.62),-.045,.05);
    // tracé court : amortit la pente pour descendre sans à-coups
    if(this.ils?.ch&&P.gs!=='FLARE'){const d=(gam-(this.g0??gam))/max(dt,.001);this.g0=gam;this.g1=(this.g1||0)+(d-(this.g1||0))*min(1,dt*2.5);qT=cl(qT-cl(this.g1,-.04,.04)*1.0,-.045,.05)}else{this.g0=undefined;this.g1=0}
    qT+=G/V*tan(ph)*sin(ph)*.95;const lim=this.as*.86;if(this.alpha>lim)qT=min(qT,(lim-this.alpha)*.9);this.cq=qT;
    if(P.gs==='FLARE'&&this.ra<9){this.pal=cl(d180(this.ils.cap-this.cap)*.10,-.7,.7)}else this.pal=0; }
  /* décollage automatique : 1 volets et freins, 2 roulage et rotation, 3 montée, 4 volets rentrés en accélérant. P.dk : axe de la piste, h : altitude avant d'accélérer */
  decoller(b,h){const P=this.pa;Object.assign(P,{on:true,thr:false,app:false,loc:false,gs:false,deco:1,dk:{x:b.x,z:b.z,cap:b.cap,h},cap:b.cap,lat:'HDG',vert:'ALT'});this.ils=null;this.coupe=false;this.gazCmd=0;this.revOn=false;this.spoilCmd=0;this.arme=false;this.parc=true;this.cran=min(2,this.crans.length-1);this.dm=0}
  decolle(dt,V){const P=this.pa,D=P.dk,n=this.crans.length-1,ph=this.inc*rad,S_=this.vitesses(),ux=sin(D.cap*rad),uz=-cos(D.cap*rad),dx=this.pos[0]-D.x,dz=this.pos[2]-D.z,lat=dx*-uz+dz*ux,vl=this.vit[0]*-uz+this.vit[2]*ux;this.cb=undefined;
    if(P.deco===1){this.cp=this.cq=0;this.gazCmd=0;if(abs(this.crans[this.cran].v-this.volets)<.01&&this.spoil<.05){P.deco=2;this.parc=false;this.evt?.('roule')}return true}
    if(P.deco===2){this.gazCmd=min(1,this.gazCmd+dt*.4);const er=d180(D.cap-this.cap);if(this.vsol>8)D.i=cl((D.i||0)+(lat*.10+vl*.12)*dt,-7,7);const rl=cl(-lat*.30-vl*.95,-5,5)-(D.i||0)+er-this.w[2]/rad*1.1;this.pal=cl(rl*.16,-1,1);this.roulePA=cl(rl*.10,-1,1);this.cp=-ph*.8;const t=this.ias>S_.vr;this.dm=t&&this.ass<11?.55:0;this.cq=t?cl((11-this.ass)*.012,-.02,.05):0;if(!this.sol&&this.ra>4){P.deco=3;this.dm=0}return true}
    if(P.deco===3){this.gazCmd=1;this.pal=0;const e=this.ra<120?cl(-lat*.05-vl*.25,-6,6)+d180(D.cap-this.route):d180(P.cap-this.route);this.cp=cl(cl(e*.028,-(this.ra<120?.12:.42),this.ra<120?.12:.42)-ph,-.09,.09);if(this.ra>12&&this.vz>1&&!this.casse)this.trainCmd=0;
      const g=asin(cl(this.vz/V,-1,1)),vT=cl((g-((S_.v2+6-this.ias)*.05-(this.acc||0))/G)*V,this.ias<S_.v2-6?.3:1.5,20);let q=cl((asin(cl(vT/V,-.1,.30))-g)*.62,-.04,.045)+G/V*tan(ph)*sin(ph)*.95;if(this.ass>17)q=min(q,(17-this.ass)*.01);const l=this.as*.84;if(this.alpha>l)q=min(q,(l-this.alpha)*.9);if(this.ra<8&&this.ass>11)q=min(q,.004);this.cq=q;
      if(this.ra>300&&this.pos[1]>D.h||this.pos[1]>P.alt-60){P.deco=4;P.thr=true}return true}
    const c=this.cran,vf=this.crans[c].vfe*KT-8*KT;if(this.pos[1]<this.solh.h+400&&this.ra<90){P.deco=3;return true}
    if(c){P.vit=min(S_.vert,vf);if(abs(this.crans[c].v-this.volets)<.02&&this.ias>min(this.vs(this.crans[c-1].v)*1.3,max(P.vit-6*KT,this.vs(this.crans[c-1].v)*1.16)))this.cran--}else if(this.volets<.02){P.vit=max(S_.vert,min(250*KT,S_.vmo*.85));P.deco=0;this.evt?.('decolle')}return false}
  /* avion dans une position dangereuse (sur le dos, en piqué, trop cabré, décroché) : ailes à plat d'abord, puis le nez, puis le vol normal */
  redresse(V){const P=this.pa,i=abs(this.inc),a=this.ass;if(this.sol||P.gs==='FLARE'||P.gs==='ROUL'||P.deco){this.red=0;return false}
    if(!this.red){if(i<50&&a>-17&&a<27&&!(this.dec&&this.ra>40))return false;this.red=this.t||1;P.loc=P.gs=false;this.evt?.('redresse')}
    const S_=this.vitesses(),ph=this.inc*rad,gam=asin(cl(this.vz/V,-1,1)),lent=this.ias<S_.vls*1.08;
    if(i<18&&a>-7&&a<19&&!this.dec&&gam>-.05&&this.ias<S_.vmo){this.red=0;P.alt=max(P.alt,min(this.pos[1]+150,this.a.pl*FT));if(P.lat==='HDG'&&!P.app)P.cap=this.route;this.spoilCmd=0;return false}
    this.cp=cl(-ph*1.4,-.42,.42);let q;const as=this.as*.84;
    if(this.dec)q=-.06;else if(a>20)q=-.05;else if(i>72)q=a>5?-.03:.004;else{const n=min(2.3,.55*pow(this.ias/max(this.vs(),30),2));q=cl((.06-gam)*.9,-.03,max(.02,(n-1)*G/V))}
    if(!this.dec&&this.alpha>as)q=min(q,(as-this.alpha)*1.1);this.cq=q+(i<65?G/V*tan(ph)*sin(ph)*.95:0);this.pal=0;
    if(!this.plane)this.gazCmd=lent||a>15?1:gam<-.05&&this.ias>S_.vls*1.35?0:this.gazCmd;this.spoilCmd=!lent&&gam<-.12&&this.ias>S_.vmo*.82&&!this.cran?1:0;
    if(this.cran&&this.ias>this.crans[this.cran].vfe*KT-4*KT)this.cran--;return true}
  /* temps très accéléré : quand le pilote auto tient l'avion en croisière, en montée ou en descente, le même vol est calculé par grands pas */
  get calme(){const P=this.pa;if(!P.on||!P.thr||P.deco||P.loc||P.gs||this.sol||this.cran||this.volets>.005||this.train>.005||this.trainCmd||this.spoil>.02||this.spoilCmd||this.plane||this.dec||this.red||this.revOn||abs(this.inc)>28||this.ra<600||P.vert==='VS'||abs(this.beta)>.05)return false;const V=this.vitesses();return this.ias>V.vls&&this.ias<V.vmo+2}
  croise(dt){for(let k=Math.ceil(dt/.5-1e-9),d=dt/k;k--;)this.grand(d)}
  grand(dt){const a=this.a,P=this.pa,m=this.masse(),at=this.atm,sg=at.r/1.225;this.t+=dt;this.turb=[0,0,0];const w=this.vent,A=this.vit.map((x,i)=>x-w[i]);let V=max(hypot(...A),40),c=atan2(A[0],-A[2]),g=asin(cl(A[1]/V,-1,1)),ph=this.inc*rad;
    const cv=P.lat==='NAV'&&this.dest?n360(atan2(this.dest.x-this.pos[0],-(this.dest.z-this.pos[2]))/rad+(P.ev||0)):P.cap,bT=cl(d180(cv-this.route)*.028,-.44,.44);ph+=cl((bT-ph)*(1-exp(-dt)),-.09*dt,.09*dt);c+=G*tan(ph)/V*dt;
    const S_=this.vitesses(),lim=this.ias<S_.vls+4?0:cl((this.ias-P.vit*.93)*2.6,2,this.pos[1]>9000?8:15),vT=cl((P.alt-this.pos[1])*.11,-min(P.vite?17:12,max(5,this.ra*.03)),lim),gT=asin(cl(vT/V,-.26,.35));g+=cl((gT-g)*(1-exp(-dt*.62)),-.045*dt,.045*dt);
    const M=V/at.a,qd=.5*at.r*V*V,CL=m*G*cos(g)/(cos(ph)*qd*this.S),CD=this.cd0+this.K*CL*CL+(M>a.md+.012?14*pow(M-a.md-.012,2):0)+this.panne.reduce((s,x)=>s+(x?.0028*2/a.ne:0),0),D=qd*this.S*CD;
    const f=a.prop?a.T*1000*min(1,58/max(V,30))*pow(sg,.85):a.T*1000*pow(sg,.74)*max(.35,1-(a.vieux?.32:.55)*M+.18*M*M);let n=0;for(const x of this.panne)if(!x)n++;const aV=cl((P.vit-this.ias)*.12,-1.1,1.1)/sqrt(sg),k=cl((D+m*G*sin(g)+m*aV)/(n*f),.0183,1),T=k*n*f,ac=(T-D)/m-G*sin(g);
    V=max(40,V+ac*dt);const n1=18+82*pow(k,1/1.9);this.gaz=this.gazCmd=pow(cl((n1-28)/72),1/.78);let ff=0;for(let i=0;i<a.ne;i++){const x=this.panne[i];this.n1[i]=x?min(14,V*.09):n1;this.poussee[i]=x?0:k*f;ff+=x?0:k*f/1000*(.0098+.0075*M)*(a.vieux?1.6:1)+.00034*a.T}this.ff=ff;this.carb=max(0,this.carb-ff*dt);
    const v0=this.vit,v1=[sin(c)*cos(g)*V+w[0],sin(g)*V+w[1],-cos(c)*cos(g)*V+w[2]];for(let i=0;i<3;i++)this.pos[i]+=(v0[i]+v1[i])*.5*dt;this.vit=v1;this.q=quat(c,g+(CL-this.cl0(0))/this.cla*cos(ph),ph);this.w=[0,0,0];this.CL=CL;this.LD=CL/CD;this.g=1/cos(ph);this.dist+=this.vsol*dt;this.air+=dt;this.acc=ac*sqrt(sg);this.accX=0;this.pal=0;this.cp=this.cq=0;
    this.calc();this._ia=this.ias;this._vs=this.vsol}
  vlat(){const i=this.ils,ux=sin(i.cap*rad),uz=-cos(i.cap*rad);return this.vit[0]*-uz+this.vit[2]*ux}
  debranche(){const P=this.pa;P.on=P.vite=false;P.deco=0;this.dm=0;P.loc=P.gs=P.app=false;this.pal=0}
}
