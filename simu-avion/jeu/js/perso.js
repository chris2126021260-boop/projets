// Le personnage : un commandant de bord que l'on fait marcher, courir, sauter, glisser sur le toboggan et nager.
import * as T from '../lib/three.js'; import {volume} from './modele.js';
const {PI,sin,cos,tan,atan2,min,max,abs,hypot,exp,random}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,rad=PI/180,tour=a=>atan2(sin(a),cos(a));
const V=new T.Vector3(),W=new T.Vector3(),Q=new T.Quaternion();
/* ---------- le corps : articulations emboîtées, 1,78 m ---------- */
function corps(eau,jet){
  const g=new T.Group(),M=(c,r=.75,o={})=>{const m=new T.MeshStandardMaterial({color:c,roughness:r,...o});jet.push(m);return m},G=x=>{jet.push(x);return x};
  const peau=M('#d9a27a',.6),che=M('#f4f6f8',.8),pan=M('#1a2233',.85),noir=M('#0e1013',.35),or=M('#d8ae45',.35,{metalness:.7}),cra=M('#141a28',.6),chev=M('#2b1c12',.9),gil=M('#f2a01d',.55),blanc=M('#ffffff',.4),iris=M('#2c1d12',.3);
  const pose=(p,geo,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{const o=new T.Mesh(G(geo),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;p.add(o);return o},cap=(r,l)=>new T.CapsuleGeometry(r,l,5,14),sph=(r,a=18,b=14)=>new T.SphereGeometry(r,a,b),art=(p,x,y,z)=>{const o=new T.Group();o.position.set(x,y,z);p.add(o);return o};
  const bassin=art(g,0,.93,0),dos=art(bassin,0,.06,0),cou=art(dos,0,.50,0);
  pose(bassin,sph(.165),pan,0,-.01,0,1.02,.78,.74);pose(bassin,new T.CylinderGeometry(.157,.160,.045,20),noir,0,.075,0,1,1,.74);pose(bassin,new T.BoxGeometry(.05,.036,.012),or,0,.075,-.119);
  // torse
  pose(dos,new T.CylinderGeometry(.178,.152,.36,20),che,0,.20,0,1,1,.66);pose(dos,sph(.178),che,0,.38,0,1.02,.50,.66);pose(dos,new T.BoxGeometry(.036,.27,.012),cra,0,.255,-.119).rotation.x=.06;pose(dos,new T.BoxGeometry(.05,.034,.02),cra,0,.405,-.105);
  pose(dos,new T.BoxGeometry(.075,.006,.012),or,-.085,.315,-.112).rotation.y=-.35; // ailes de pilote
  for(const s of[-1,1]){pose(dos,new T.BoxGeometry(.10,.014,.062),cra,s*.155,.452,0).rotation.z=-s*.30;for(let i=0;i<4;i++)pose(dos,new T.BoxGeometry(.008,.005,.064),or,s*(.128+i*.018),.4685-i*.0055,0).rotation.z=-s*.30}
  if(eau){for(const s of[-1,1])pose(dos,cap(.062,.24),gil,s*.088,.24,-.115);pose(dos,new T.TorusGeometry(.105,.045,10,20).rotateX(PI/2),gil,0,.455,-.01)}
  // tête, casquette
  pose(cou,new T.CylinderGeometry(.052,.058,.11,14),peau,0,-.005,0);const t=art(cou,0,.13,0);pose(t,sph(.105,24,18),peau,0,.03,0,.90,1.16,1);pose(t,sph(.062),peau,0,-.055,-.030,1,.72,1);pose(t,sph(.018,10,8),peau,0,.012,-.104,.8,1.25,1.1);
  pose(t,new T.SphereGeometry(.111,22,12,0,2*PI,0,PI*.56),chev,0,.035,.012,.92,1.08,1);
  for(const s of[-1,1]){pose(t,sph(.021,10,8),peau,s*.095,.018,.008,.45,1.2,.9);pose(t,sph(.0135,12,10),blanc,s*.036,.036,-.088);pose(t,sph(.0072,10,8),iris,s*.036,.036,-.0985);pose(t,new T.BoxGeometry(.032,.006,.01),chev,s*.037,.062,-.096).rotation.z=-s*.08}
  pose(t,new T.BoxGeometry(.036,.0055,.006),M('#a8604c'),0,-.042,-.088);
  const k=art(t,0,.098,0);k.rotation.x=.10;pose(k,new T.CylinderGeometry(.110,.104,.045,24),cra,0,0,0);pose(k,new T.CylinderGeometry(.1115,.1085,.014,24),or,0,.002,0);pose(k,new T.CylinderGeometry(.142,.110,.040,24),cra,0,.040,.004);pose(k,new T.CylinderGeometry(.128,.142,.014,24),cra,0,.066,.004);pose(k,new T.CylinderGeometry(.108,.112,.008,20,1,false,PI*.72,PI*.56),noir,0,-.022,-.035,1,1,1.15);pose(k,sph(.015,10,8),or,0,.036,-.128,1,1.1,.5);
  // bras et jambes : [épaule ou hanche, coude ou genou]
  const bras=[-1,1].map(s=>{const a=art(dos,s*.205,.405,0),b=art(a,0,-.27,0);pose(a,sph(.062),che,0,-.012,0);pose(a,cap(.049,.17),che,0,-.125,0);pose(b,cap(.041,.17),che,0,-.105,0);pose(b,new T.CylinderGeometry(.043,.043,.022,14),blanc,0,-.215,0);pose(b,sph(.042),peau,0,-.268,-.004,.62,1.2,.95);pose(b,cap(.0115,.03),peau,-s*.016,-.262,-.034);return[a,b]});
  const jambes=[-1,1].map(s=>{const a=art(bassin,s*.088,-.055,0),b=art(a,0,-.415,0);pose(a,cap(.076,.28),pan,0,-.20,0);pose(b,cap(.058,.27),pan,0,-.18,0);const p=art(b,0,-.405,0);pose(p,cap(.045,.13).rotateX(PI/2),noir,0,-.008,-.052,1,.88,1);pose(p,new T.BoxGeometry(.088,.022,.245),noir,0,-.044,-.05);return[a,b,p]});
  return{g,bassin,dos,cou,tete:t,bras,jambes}}
/* ---------- escalier d'accès, posé contre la porte (repère de l'avion) ---------- */
function escalier(R,larg,jet){const g=new T.Group(),mk=(geo,c,o={})=>{const m=new T.MeshStandardMaterial({color:c,roughness:.6,...o}),x=new T.Mesh(geo,m);x.castShadow=x.receiveShadow=true;jet.push(geo,m);g.add(x);return x},L=cos(R.ang)*R.len,H=sin(R.ang)*R.len,n=max(3,Math.round(H/.19)),P=1.1;
  g.position.set(R.X0,R.sy,R.z);g.rotation.y=R.q>0?0:PI;const st=new T.InstancedMesh(new T.BoxGeometry(L/n*1.12,.05,larg),new T.MeshStandardMaterial({color:'#9aa4ad',roughness:.7,metalness:.3}),n),M=new T.Matrix4();jet.push(st.geometry,st.material);for(let i=0;i<n;i++)st.setMatrixAt(i,M.makeTranslation(P+(i+.5)*L/n,-(i+.75)*H/n,0));st.castShadow=true;st.frustumCulled=false;g.add(st);
  mk(new T.BoxGeometry(P+.1,.08,larg),'#8b959e').position.set(P/2,-.05,0);for(const s of[-1,1]){const d=mk(new T.BoxGeometry(R.len,.34,.06),'#e9edf0');d.position.set(P+L/2,-H/2-.10,s*(larg/2+.03));d.rotation.z=-R.ang;for(const[y,c]of[[.95,'#2d6fb0'],[.52,'#c8d0d6']]){const b=mk(new T.CylinderGeometry(.025,.025,R.len,8).rotateZ(PI/2),c);b.position.set(P+L/2,-H/2+y,s*(larg/2+.03));b.rotation.z=-R.ang;const h=mk(new T.CylinderGeometry(.025,.025,P,8).rotateZ(PI/2),c);h.position.set(P/2,y,s*(larg/2+.03))}for(let i=0;i<=4;i++){const p=mk(new T.CylinderGeometry(.02,.02,.95,6),'#c8d0d6');p.position.set(P+L*i/4,-H*i/4+.475,s*(larg/2+.03))}}
  // base roulante
  const b=mk(new T.BoxGeometry(L*.72,.34,larg*.9),'#2d6fb0');b.position.set(P+L*.44,-H+.42,0);for(const x of[.14,.74])for(const s of[-1,1]){const r=mk(new T.CylinderGeometry(.27,.27,.2,14).rotateX(PI/2),'#16181b');r.position.set(P+L*x,-H+.27,s*larg*.42)}for(const s of[-1,1]){const v=mk(new T.CylinderGeometry(.07,.07,max(.5,H-.6),10),'#7d8890');v.position.set(P*.7,-.1-max(.5,H-.6)/2,s*larg*.36);const e=mk(new T.BoxGeometry(L*.35,.12,.12),'#7d8890');e.position.set(P+L*.12,-H+.36,s*larg*.36)}
  return g}
export class Perso{
  // sc : scène centrée sur l'avion ; g : groupe de l'avion ; v : vol ; evac : évacuation en cours ou null
  constructor({sc,g,a,v,monde,son,evac,portes,ailes,moteurs=[],seul}){Object.assign(this,{sc,ga:g,a,v,monde,son,evac,moteurs});this.jet=[];this.vol=volume(a);this.eau0=!!v.flotte;const c=this.c=corps(this.eau0,this.jet);this.o=new T.Group();this.o.add(c.g);if(monde.nuit>.3)for(const m of this.jet)if(m.isMaterial){m.emissive.copy(m.color);m.emissiveIntensity=.09*monde.nuit}sc.add(this.o);
    // ombre douce sous les pieds
    const n=64,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++)d[(y*n+x)*4+3]=255*Math.pow(cl(1-hypot(x-31.5,y-31.5)/31),1.4);const t=new T.DataTexture(d,n,n);t.needsUpdate=true;const G=new T.PlaneGeometry(1.15,1.15).rotateX(-PI/2),m=new T.MeshBasicMaterial({map:t,color:'#000',transparent:true,opacity:.5,depthWrite:false});this.jet.push(t,G,m);this.om=new T.Mesh(G,m);sc.add(this.om);
    this.p=[0,0,0];this.vit=[0,0,0];this.cap=0;this.ph=0;this.al=0;this.sau=0;this.nage=0;this.pl=[];this.pasT=0;this.t=0;this.inc=0;
    if(seul){this.seul=1;this.etat='libre';this.t0=0;this.p=[seul[0],monde.sol(seul[0],seul[1],seul[3]).h,seul[1]];this.cap=seul[2]}
    else if(evac){this.etat='porte';this.R=null;const w=evac.portes.find(x=>!x.aile&&!x.feu&&!x.o.eteint)||evac.portes[0];this.w=w;this.seuil();this.cap=v.cap*rad+w.q*PI/2}
    else{const l=portes.filter(p=>!p.haut),p=l[0]||{xm:a.w/2,y:0,h:1.9,z:-a.L*.3,w:.9},sy=p.y-p.h/2+.03,q=-1,X0=q*(p.xm+.10),hs=(x,z)=>{const[X,,Z]=this.monter(x,0,z);return monde.sol(X,Z).h-v.pos[1]},H=max(.4,sy-hs(X0+q*8,p.z)),ang=.60,len=H/sin(ang);this.R={X0,sy,z:p.z,q,ang,len,larg:1.25,palier:1.1};this.pl.push(this.R);this.esc=escalier(this.R,1.3,this.jet);g.add(this.esc);
      const por=this.porte=new T.Mesh(new T.PlaneGeometry(p.w,p.h),new T.MeshStandardMaterial({color:'#0a0c0f',roughness:1,side:T.DoubleSide}));const c1=this.vol.coque(p.z-p.w/2),c2=this.vol.coque(p.z+p.w/2),fu=c1&&c2?atan2(c2[2]-c1[2],p.w):0;por.rotation.set(0,q*(PI/2-fu),0);const gi=new T.Group();gi.position.set(q*(p.xm+.05),p.y,p.z);gi.rotation.z=q*(p.inc||0);gi.add(por);this.jet.push(por.geometry,por.material);g.add(gi);this.porte=gi;this.etat='libre';this.t0=0;this.poser(X0+q*.5,sy,p.z);this.cap=v.cap*rad+q*PI/2}
    this.camAz=this.cap;this.solY=this.p[1]}
  // debout sur le seuil de la porte, en attendant le toboggan
  seuil(){const w=this.w,o=w.o;if(o&&!w.aile)this.poser(o.x-w.q*.2,o.y,o.z);else if(o)this.poser(o.x,o.y+.05,o.z-.6);else this.poser(w.por.parent.position.x+w.q*.5,w.por.parent.position.y-.4,w.por.parent.position.z)}
  surT(o,s){const r=o.point(s,0,this._r??=[0,0,0,0]),O=this.evac.O;this.p=[r[0]+O[0],r[1]+O[1],r[2]+O[2]];return r[3]}
  // repère de l'avion → monde, et retour
  monter(x,y,z){const v=this.v;V.set(x,y,z).applyQuaternion(Q.set(...v.q));return[V.x+v.pos[0],V.y+v.pos[1],V.z+v.pos[2]]}
  descendre(P){const v=this.v;W.set(P[0]-v.pos[0],P[1]-v.pos[1],P[2]-v.pos[2]).applyQuaternion(Q.set(...v.q).invert());return W}
  poser(x,y,z){this.p=this.monter(x,y,z)}
  // hauteur du support le plus haut sous les pieds : sol, escalier, radeau, toboggan ou aile
  appui(P,marche){const s=this.monde.sol(P[0],P[2],P[1]);let h=s.h,t=s.t,r=null;if(t==='eau')h-=1.22;if(this.seul)return{h,t,r};const l=this.descendre(P),x=l.x,y=l.y,z=l.z,v=this.v,lim=P[1]+marche+(t==='eau'?1.7:0),essai=(ly,n,R)=>{const H=this.monter(x,ly,z)[1];if(H<=lim&&H>h){h=H;t=n;r=R}};
    if(this.evac)for(const o of this.evac.tob){if(!o.ouvert||o.g<1)continue;const O=this.evac.O,y=o.dessus(P[0]-O[0],P[2]-O[2]);if(y!==null&&y+O[1]<=lim&&y+O[1]>h){h=y+O[1];t=o.radeau?'radeau':'toboggan';r=o;this.sU=o.sU}}if(abs(x)>this.a.S||abs(z)>this.a.L)return{h,t,r};for(const R of this.pl){const u=(x-R.X0)*R.q,L=cos(R.ang)*R.len+(R.palier||0);if(u>-.3&&u<L+.1&&abs(z-R.z)<R.larg/2+.05)essai(R.sy-max(0,u-(R.palier||0))*tan(R.ang),R.rad?'radeau':R.glisse?'toboggan':'metal',R)}
    const w=this.vol.aile(x,z);if(w!==null)essai(w,'metal',null);return{h,t,r}}
  // l'avion est solide : fuselage, train, moteurs
  avion(P){if(this.seul)return;const l=this.descendre(P),v=this.v,a=this.a;let{x,y,z}=l,b=false;if(abs(z)>a.L||abs(x)>a.S)return;const c=this.vol.coque(z),bas=y,haut=y+1.75;if(c&&haut>c[1]+.1&&bas<c[0]-.2){const m=c[2]+.38,ya=(haut+bas)/2,ym=(c[0]+c[1])/2,k=max(.25,Math.sqrt(max(0,1-Math.pow(cl((haut<ym?haut-ym:bas>ym?bas-ym:0)/((c[0]-c[1])/2),-1,1),2)))),M=c[2]*k+.38;if(abs(x)<M){x=(x<0?-1:1)*M;b=true}}
    const rond=(X,Z,r,lz=r)=>{const dx=x-X,dz=(z-Z)*r/lz,d=hypot(dx,dz);if(d<r+.3){const k=(r+.3)/(d||.01);x=X+(d?dx:.01)*k;z=Z+dz*k*lz/r;b=true}};if(v.train>.5&&!v.casse&&bas<-a.gh+2.2){rond(0,v.zn,.35);for(const s of[-1,1])rond(s*v.xt,v.zm,.5,a.L>45?1.6:.7)}
    for(const m of this.moteurs)if(haut>m.y-a.nd/2&&bas<m.y+a.nd/2)rond(m.x,m.z+a.nl*.45,a.nd/2,a.nl*.55);if(b){const q=this.monter(x,y,z);P[0]=q[0];P[2]=q[2]}}
  // e : {x, y (avant positif), court, saut} ; az : direction de la caméra (rad)
  maj(dt,e,az){this.t+=dt;if(this.elan>0){this.elan-=dt;if(hypot(e.x,e.y)>.3)this.elan=0;else{e={x:0,y:.8,court:0,saut:false};az=this.capE}}const c=this.c,v=this.v;let P=this.p,n=min(1,hypot(e.x,e.y)),but=0,mode='sol';
    if(this.etat==='porte'){const E=this.evac;this.seuil();this.solY=P[1];n=0;if(E.pret){if(!this.R){const l=E.portes.filter(x=>x.o?x.o.ouvert:x.aile&&!x.feu),w=l.filter(x=>!x.aile).sort((x,y)=>x.o.t0-y.o.t0)[0]||l[0]||this.w;this.w=w;this.R=w.o||w;this.seuil();this.cap=w.aile?v.cap*rad+PI:v.cap*rad+w.q*PI/2}
        const o=this.w.o;if(!o||E.t>4&&!o.ouvert)this.etat='libre';else if(o.g>=1){if(o.radeau||o.pente<.32){this.etat='libre';this.surT(o,.5);this.p[1]+=.05}else{this.etat='glisse';this.u=0;this.vg=1.2;this.son?.plouf?.(.12)}}}P=this.p}
    if(this.etat==='glisse'){const w=this.R,th=this.surT(w,min(this.u,w.len));this.vg=cl(this.vg+(9.81*(sin(th)-.34*cos(th)))*dt,1.4,8);this.u+=this.vg*dt;P=this.p;P[1]+=.05;this.cap=atan2(w.d[0],-w.d[1]);this.solY=P[1];mode='glisse';if(this.u>=w.len){this.etat='libre';this.elan=1.9;this.capE=this.cap;this.vit=[sin(this.cap)*3,1.2,-cos(this.cap)*3];this.air=.1;this.son?.pas(false,1)}n=0}
    if(this.etat==='libre'){
      const S=this.appui(P,.55),au=P[1]<=S.h+.06,nage=S.t==='eau'&&P[1]<S.h+.35;this.nageur=nage;
      if(n>.05){but=az+atan2(e.x,e.y);this.cap+=tour(but-this.cap)*(1-exp(-dt*(nage?5:12)))}
      const vm=nage?(n>.75||e.court?2.7:1.5)*n:n<.62&&!e.court?1.75*n/.62:lerp(1.75,6.2,cl((n-.62)/.3)),d=n>.05?but:this.cap,k=1-exp(-dt*(au||nage?11:2.2));this.vit[0]+=(sin(d)*vm-this.vit[0])*k;this.vit[2]+=(-cos(d)*vm-this.vit[2])*k;
      if(e.saut&&(au||nage)&&this.sau<=0){this.vit[1]=nage?2.6:5;this.sau=.35;if(!nage)this.son?.pas(false,.7)}this.sau-=dt;
      const N=[P[0]+this.vit[0]*dt,P[1],P[2]+this.vit[2]*dt];this.monde.repousse(N);this.avion(N);
      // on ne marche pas au travers de la rampe de l'escalier
      const S2=this.appui(N,.55);P[0]=N[0];P[2]=N[2];
      this.vit[1]-=(nage&&this.vit[1]<=0?0:13)*dt;P[1]+=this.vit[1]*dt;
      if(S2.t==='eau'&&P[1]<S2.h+.05){if(!this.nage0&&this.vit[1]<-1.5)this.son?.plouf(.45);this.nage0=1;const y=S2.h+.05*sin(this.t*1.7);P[1]+=(y-P[1])*(1-exp(-dt*5));if(this.vit[1]<0)this.vit[1]*=exp(-dt*9)}
      else if(P[1]<=S2.h||au&&this.vit[1]<=0&&P[1]-S2.h<.42){const mont=S2.h-P[1];P[1]=mont>.02?lerp(P[1],S2.h,1-exp(-dt*22)):S2.h;if(this.vit[1]<-6)this.son?.pas(false,1.2);this.vit[1]=0;this.air=0;this.nage0=0;if(S2.t==='toboggan'&&S2.r&&this.evac&&S2.r.pente>.32){this.etat='glisse';this.R=S2.r;this.u=max(0,this.sU);this.vg=1.5}}
      else this.air=(this.air||0)+dt;
      this.sousT=S2.t;this.solY+=(max(S2.t==='eau'?S2.h+1.22:S2.h,P[1]-6)-this.solY)*1;mode=nage||S2.t==='eau'&&P[1]<S2.h+.3?'nage':this.air>.12?'air':'sol'}
    this.anime(dt,mode);this.v0=hypot(this.vit[0],this.vit[2])}
  anime(dt,mode){const c=this.c,vh=this.etat==='libre'?hypot(this.vit[0],this.vit[2]):0,k=1-exp(-dt*12),co=cl((vh-1.6)/3.6),am=cl(vh/1.3),A=this.A??={},m=(n,x)=>A[n]=(A[n]??x)+(x-(A[n]??x))*k;
    const pas=lerp(.74,1.32,co),p0=this.ph;this.ph+=mode==='nage'?dt*(vh>.4?4.6:2.4):vh/pas*PI*dt;const f=this.ph,s=sin(f),q=cos(f),t=this.t;
    if((mode==='sol'&&vh>.3||mode==='nage'&&vh>.4)&&Math.floor(f/PI+.5)!==Math.floor(p0/PI+.5))this.son?.pas(mode==='nage',mode==='nage'?.5:.35+co*.6);
    let J=[],B=[],pen=0,ty=0,tor=0,ti=0;
    if(mode==='nage'){const av=cl(vh/1.2);pen=m('pen',-1.32*av-.12);ty=m('ty',lerp(.02,1.06,av));for(const i of[0,1]){const g=i?1:-1,a=f+(i?PI:0);J.push([lerp(.35+.3*sin(a),.28*sin(a*2),av),-lerp(.7+.3*sin(a),.18+.15*sin(a*2),av),.4]);B.push([lerp(.5,a,av)*1,lerp(.7,.5+.4*sin(a),av),lerp(g*(.9+.25*sin(t*2.6)),g*.12,av)])}ti=m('ti',lerp(.05,.95,av))}
    else if(mode==='air'){for(const i of[0,1]){J.push([i?.75:.1,i?-1.0:-.5,.3]);B.push([i?-.5:.6,.6,(i?1:-1)*.55])}pen=m('pen',-.06);ty=m('ty',0);ti=m('ti',0)}
    else if(mode==='glisse'){for(const i of[0,1]){J.push([1.35,-.1,.1]);B.push([1.25,.35,(i?-1:1)*.25])}pen=m('pen',.35);ty=m('ty',-.78);ti=m('ti',-.1)}
    else{for(const i of[0,1]){const g=i?-1:1,S=s*g,C=q*g,ha=lerp(.46,.92,co)*am;J.push([S*ha+co*.18*am,-am*(lerp(.12,.35,co)+max(0,C)*lerp(.85,1.75,co)),am*max(-.25,-S*.35)]);B.push([-S*lerp(.42,.95,co)*am,lerp(.16,1.55,co)*am+.12*(1-am),(i?1:-1)*lerp(.08,.16,co)+(1-am)*(i?1:-1)*.015*sin(t*1.6)])}pen=m('pen',-lerp(0,.20,co)*am);ty=m('ty',am*(abs(q)*lerp(.028,.075,co)-lerp(.025,.06,co)));tor=s*lerp(.07,.16,co)*am;ti=m('ti',lerp(0,.12,co))}
    for(const i of[0,1]){const j=c.jambes[i],b=c.bras[i],K=mode==='nage'?1-exp(-dt*14):1-exp(-dt*22);const v=(o,a,x)=>{o.rotation[a]+=(x-o.rotation[a])*K};v(j[0],'x',J[i][0]);v(j[1],'x',J[i][1]);v(j[2],'x',J[i][2]);if(mode==='nage'&&vh>.6)b[0].rotation.x=-((f+(i?PI:0))%(2*PI));else{b[0].rotation.x=tour(b[0].rotation.x);v(b[0],'x',B[i][0])}v(b[1],'x',B[i][1]);v(b[0],'z',B[i][2])}
    c.g.rotation.x=pen;c.g.position.y=ty;c.dos.rotation.y=tor;c.bassin.rotation.y=-tor*.7;c.dos.rotation.x=mode==='sol'?-.02*sin(t*1.6)*(1-am):0;c.tete.rotation.set(ti,-tor*.4+(1-am)*.16*sin(t*.45),0);
    // place dans la scène centrée sur l'avion
    const v=this.v,P=this.p;this.o.position.set(P[0]-v.pos[0],P[1]-v.pos[1],P[2]-v.pos[2]);this.o.rotation.y=-this.cap;const ho=P[1]-this.solY;this.om.visible=mode!=='nage'&&ho<5;this.om.position.set(this.o.position.x,this.solY-v.pos[1]+.035,this.o.position.z);this.om.material.opacity=.5*cl(1-ho/5)}
  // assez près de l'escalier pour remonter à bord ?
  bord(){if(this.evac||!this.esc||this.etat!=='libre')return false;const R=this.R,l=this.descendre(this.p),u=(l.x-R.X0)*R.q,L=cos(R.ang)*R.len+1.1;return u>-.5&&u<L+3.5&&abs(l.z-R.z)<3}
  detruire(){this.sc.remove(this.o,this.om);if(this.esc)this.ga.remove(this.esc);if(this.porte)this.ga.remove(this.porte);for(const j of this.jet)j.dispose()}
}
