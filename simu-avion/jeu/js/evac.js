// Évacuation d'urgence : portes, toboggans gonflables qui épousent le terrain, passagers soumis à la gravité, camions de pompiers.
// Portes : repère de l'avion (x droite, y haut, z arrière). Toboggans, passagers, camions : repère du monde, relatif à l'endroit où l'avion s'est arrêté.
import * as T from '../lib/three.js'; import {sorties} from './modele.js';
const {PI,sin,cos,asin,atan2,min,max,abs,floor,hypot,sqrt}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const HAB=['#2f4a6d','#7b2d33','#d8d4c8','#3c5a44','#1e2126','#b98a3c','#5b6f86','#8d3f62','#e6e8ea','#44506b'],PEAU=['#f0c8a4','#d9a27a','#a8714b','#6d4630'];
function fond(l){const p=[],n=[],c=[],i=[];for(const[g,col]of l){const G=g.index?g:g,b=p.length/3,k=new T.Color(col);p.push(...G.attributes.position.array);n.push(...G.attributes.normal.array);for(let j=0;j<G.attributes.position.count;j++)c.push(k.r,k.g,k.b);for(const j of G.index.array)i.push(b+j)}const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setAttribute('normal',new T.Float32BufferAttribute(n,3));o.setAttribute('color',new T.Float32BufferAttribute(c,3));o.setIndex(i);return o}
const bt=(x,y,z,l,h,p)=>new T.BoxGeometry(l,h,p).translate(x,y,z);
const NT=16,RG=.27,LMAX=1.42;
/* ---------- un toboggan : poutre gonflable accrochée à la porte, qui tombe jusqu'au sol puis en suit la forme ---------- */
class Toboggan{
  constructor(ev,o,mat){Object.assign(this,o);this.ev=ev;this.g=0;this.n=0;this.p=new Float32Array((NT+1)*3);this.th=new Float32Array(NT+1);this.sol=new Float32Array(33);this.A=[0,0,0];this.d=[1,0];this.ouvert=false;this.pente=.6;
    const w=this.w,T8=8,tub=[[-w/2,-.10],[w/2,-.10],[-w/2,.26],[w/2,.26]];if(w>1.7)tub.push([0,.08]);this.tub=tub;const nv=(NT+1)*T8*tub.length+(NT+1)*2+T8*2*3,P=this.P=new Float32Array(nv*3),N=this.N=new Float32Array(nv*3),C=new Float32Array(nv*3),I=[];let b=0;const cj=new T.Color('#e8b62c'),cg=new T.Color('#c9ccc8');
    for(let q=0;q<tub.length;q++){for(let k=0;k<=NT;k++)for(let j=0;j<T8;j++){const m=b+k*T8+j,m2=b+k*T8+(j+1)%T8;C.set([cj.r,cj.g,cj.b],m*3);if(k<NT)I.push(m,m2,m+T8,m2,m2+T8,m+T8)}const f=b+NT*T8;for(let j=1;j<T8-1;j++){I.push(f,f+j,f+j+1);I.push(b,b+j+1,b+j)}b+=(NT+1)*T8}
    for(let k=0;k<=NT;k++){for(const q of[0,1])C.set([cg.r,cg.g,cg.b],(b+k*2+q)*3);if(k<NT)I.push(b+k*2,b+k*2+1,b+k*2+2,b+k*2+1,b+k*2+3,b+k*2+2)}b+=(NT+1)*2;
    for(let q=0;q<3;q++){for(let j=0;j<T8*2;j++)C.set([cj.r,cj.g,cj.b],(b+j)*3);for(let j=0;j<T8;j++){const n=(j+1)%T8;I.push(b+j,b+n,b+T8+j,b+n,b+T8+n,b+T8+j)}b+=T8*2}
    const G=this.G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(P,3).setUsage(T.DynamicDrawUsage));G.setAttribute('normal',new T.BufferAttribute(N,3).setUsage(T.DynamicDrawUsage));G.setAttribute('color',new T.BufferAttribute(C,3));G.setIndex(I);this.m=new T.Mesh(G,mat);this.m.castShadow=true;this.m.receiveShadow=true;this.m.frustumCulled=false;this.m.visible=false;ev.monde.add(this.m)}
  // accroche et profil du terrain devant la porte
  situer(){const e=this.ev,A=e.versMonde(this.x,this.y,this.z,this.A),B=e.versMonde(this.x+this.dir[0],this.y,this.z+this.dir[1]);let u=B[0]-A[0],v=B[2]-A[2];const l=hypot(u,v)||1;this.d=[u/l,v/l];this.pas=this.L/32;for(let i=0;i<=32;i++)this.sol[i]=e.h(A[0]+this.d[0]*i*this.pas,A[2]+this.d[1]*i*this.pas)}
  hs(s){const u=cl(s/this.pas,0,31.999),i=u|0;return this.sol[i]+(this.sol[i+1]-this.sol[i])*(u-i)}
  // pour une longueur gonflée L : la poutre bascule jusqu'à toucher ; renvoie [angle, point de contact, touche]
  chute(L){const y=this.A[1],e=.30,t=th=>{const c=cos(th),s=sin(th);for(let k=2;k<=NT;k++){const l=L*k/NT;if(y-s*l<this.hs(c*l)+e*min(1,l/1.2))return k}return 0};let a=-.12,b=a,k=t(a);if(k)return[a,k,1];while(b<LMAX){b+=.06;k=t(b);if(k)break;a=b}if(!k)return[LMAX,NT,0];for(let i=0;i<6;i++){const m=(a+b)/2,q=t(m);if(q){b=m;k=q}else a=m}return[a,k,1]}
  // place les points de la poutre ; g : gonflage 0..1
  poser(g,t){const L=this.L*(.12+.88*(1-pow(1-g,2.6))),[th,kc,ok]=this.chute(L),ds=L/NT,p=this.p;this.len=L;const br=(1-g)*.10*sin(t*9);let X=0,Y=this.A[1],a=th+br;p[0]=0;p[1]=Y;this.th[0]=a;
    for(let k=1;k<=NT;k++){if(k>kc){const s=(this.hs(X+ds)-this.hs(X))/ds,v=-Math.atan(s);a+=cl(v-a,-.22,.13)}let x=X+cos(a)*ds,y=Y-sin(a)*ds;const m=this.hs(x)+.28;if(y<m){y=m;const f=max(.05,1-pow((y-Y)/ds,2));x=X+sqrt(f)*ds}this.th[k]=atan2(Y-y,x-X);X=x;Y=y;p[k*3]=X;p[k*3+1]=Y}
    this.th[0]=this.th[1];this.pente=atan2(this.A[1]-p[NT*3+1],p[NT*3]);this.raide=0;for(let k=1;k<=NT;k++)this.raide=max(this.raide,this.th[k]);this.touche=ok;this.dessiner(.2+.8*ss(.15,.95,g)*(1+.06*sin(g*19)*(1-g)))}
  juger(){this.situer();const[th,k,ok]=this.chute(this.L);this.ouvert=!!ok&&th>-.10&&th<1.0&&this.A[1]>this.hs(.4)-.25;return this.ouvert}
  // point de la glissière à la distance s de la porte, décalé de lat ; r reçoit [x,y,z,pente]
  point(s,lat,r){const u=cl(s/this.len*NT,0,NT-.001),k=u|0,f=u-k,p=this.p,X=p[k*3]+(p[k*3+3]-p[k*3])*f,Y=p[k*3+1]+(p[k*3+4]-p[k*3+1])*f;r[0]=this.A[0]+this.d[0]*X-this.d[1]*lat;r[1]=Y;r[2]=this.A[2]+this.d[1]*X+this.d[0]*lat;r[3]=this.th[k+1];return r}
  // hauteur de la glissière au-dessus d'un point du monde, ou null
  dessus(x,z,b=.1){const dx=x-this.A[0],dz=z-this.A[2],u=dx*this.d[0]+dz*this.d[1],l=dz*this.d[0]-dx*this.d[1],p=this.p;if(u<-.35||u>p[NT*3]+.1||abs(l)>this.w/2+b)return null;for(let k=1;k<=NT;k++)if(u<=p[k*3]||k===NT){const a=p[k*3-3],c=p[k*3]-a;this.sU=(k-1+cl((u-a)/(c||1)))*this.len/NT;return p[k*3-2]+(p[k*3+1]-p[k*3-2])*cl((u-a)/(c||1))}return null}
  dessiner(r){const{P,N,p,tub,A,d}=this,T8=8;let b=0;const V=(n,X,Y,lat,nx,ny,nl)=>{P[n*3]=A[0]+d[0]*X-d[1]*lat;P[n*3+1]=Y;P[n*3+2]=A[2]+d[1]*X+d[0]*lat;N[n*3]=d[0]*nx-d[1]*nl;N[n*3+1]=ny;N[n*3+2]=d[1]*nx+d[0]*nl};
    for(const[lat,hh]of tub){for(let k=0;k<=NT;k++){const a=(this.th[k]+this.th[min(NT,k+1)])/2,s=sin(a),c=cos(a),fin=k===0||k===NT?.72:1;for(let j=0;j<T8;j++){const f=j/T8*2*PI,co=cos(f),si=sin(f),n=hh*r+si*RG*r*fin;V(b++,p[k*3]+s*n,p[k*3+1]+c*n,lat+co*RG*r*fin,s*si,c*si,co)}}}
    for(let k=0;k<=NT;k++){const a=this.th[k];for(const q of[-1,1])V(b++,p[k*3],p[k*3+1],q*this.w/2,sin(a),cos(a),0)}
    for(const k of[0,NT>>1,NT]){const a=this.th[k],s=sin(a),c=cos(a);for(const q of[-1,1])for(let j=0;j<T8;j++){const f=j/T8*2*PI,n=-.16*r+sin(f)*.2*r,m=cos(f)*.2*r;V(b++,p[k*3]+s*n+c*m,p[k*3+1]+c*n-s*m,q*(this.w/2+.05),s*sin(f)+c*cos(f),c*sin(f)-s*cos(f),0)}}
    this.G.attributes.position.needsUpdate=this.G.attributes.normal.needsUpdate=true;this.m.visible=true}
}
export class Evacuation{
  // g : groupe de l'avion ; sc : scène centrée sur l'avion ; v : vol (position et attitude en direct) ; sol(x,z) → {h,t} ; mur(q) : repousse un piéton hors des bâtiments
  constructor(g,sc,v,a,{eau=false,bloque=()=>false,sol,mur,son,couleur='#eef0f2',lent=1}){Object.assign(this,{g,sc,v,a,eau,son,solM:sol,mur,lent});this.t=0;this.att=0;this.pret=false;this.O=[...v.pos];this.grp=new T.Group();g.add(this.grp);this.monde=new T.Group();sc.add(this.monde);this.jet=[];this.R=[0,0,0,0];
    const S=this.S=sorties(a),nb=max(6,(a.pax||0)+max(4,round(a.pax/45))+2),larg=a.w>4.6&&a.L>46?2:1;this.nb=nb;this.dehors=0;this.voies=[];this.tob=[];this.portes=[];
    const mt=(c,o={})=>{const m=new T.MeshStandardMaterial({color:c,roughness:.7,...o});this.jet.push(m);return m},ge=x=>{this.jet.push(x);return x};this.mt=mt;this.ge=ge;
    const mT=mt('#ffffff',{vertexColors:true,roughness:.5,side:T.DoubleSide}),mP=mt(couleur),mN=mt('#0a0c0f',{roughness:1,side:T.DoubleSide}),mF=mt('#c0271d',{roughness:.5});
    // longueur de série : celle qui donne environ 36° quand l'avion est debout sur son train ; elle ne change pas ensuite
    const lon=y=>eau?8.5:max(2.4,(y+a.gh-.28)/sin(.63));let n=0;
    for(const p of S.portes)for(const q of[1,-1]){const z=p.z;if(eau&&(p.haut||p.z>a.L*.12))continue;const feu=bloque(q*p.x),t0=2.2+(n++%5)*.28+(p.haut?.5:0),sy=p.y-p.h/2+.03;
      const trou=new T.Mesh(ge(new T.PlaneGeometry(p.w,p.h)),mN);trou.rotation.set(0,q*PI/2,0);trou.visible=false;const inc=new T.Group();inc.position.set(q*(p.xm+.03),p.y,z);inc.rotation.z=q*p.inc;inc.add(trou);this.grp.add(inc);const por=new T.Mesh(ge(new T.BoxGeometry(.12,p.h,p.w)),mP);por.castShadow=true;inc.add(por);
      const wd=p.haut&&a.fam!=='a380'?1:larg,o=new Toboggan(this,{x:q*(p.xm+.15),y:sy,z,dir:[q,0],w:1.05*wd,L:lon(sy),t0:t0+.7,feu,radeau:eau},mT);this.tob.push(o);this.portes.push({por,trou,q,w:p.w,t0,o,feu});
      for(let k=0;k<wd;k++)this.voies.push({t0:t0+(eau?6:4.6),o,lat:wd>1?(k-.5)*1.02:0,q,z,radeau:eau,wd})}
    // issues au-dessus de l'aile : on marche sur l'aile, puis on glisse derrière (ou l'on reste dessus après un amerrissage)
    for(const p of S.ailes)for(const q of[1,-1]){const feu=bloque(q*p.x),inc=new T.Group();inc.position.set(q*(p.x+.03),p.y,p.z);const trou=new T.Mesh(ge(new T.PlaneGeometry(p.w,p.h)),mN);trou.rotation.y=q*PI/2;trou.visible=false;inc.add(trou);this.grp.add(inc);const por=new T.Mesh(ge(new T.BoxGeometry(.1,p.h,p.w)),mP);inc.add(por);const b=p.bf,t0=2.6;let o=null;
      if(!eau){o=this.tob.find(k=>k.aileQ===q);if(!o){o=new Toboggan(this,{x:q*b[0],y:b[1],z:b[2],dir:[0,1],w:1.7,L:lon(b[1]),t0:t0+.9,feu,aileQ:q},mT);this.tob.push(o)}}
      this.portes.push({por,trou,q,w:p.w,aile:1,t0,o,feu});this.voies.push({t0:t0+4.4,aile:p,q,z:p.z,o,lat:p===S.ailes[0]?-.4:.4,feu,surAile:eau?S.surAile:null})}
    const corps=fond([[bt(0,1.12,0,.44,.62,.25),'#ffffff'],[bt(-.11,.42,0,.17,.84,.2),'#2b2f38'],[bt(.11,.42,0,.17,.84,.2),'#2b2f38'],[bt(-.29,1.1,0,.12,.58,.14),'#e9e9e9'],[bt(.29,1.1,0,.12,.58,.14),'#e9e9e9']]),tete=ge(new T.IcosahedronGeometry(.145,1).translate(0,1.6,0));ge(corps);
    const mk=(G,m)=>{const o=new T.InstancedMesh(G,m,nb);o.frustumCulled=false;o.castShadow=true;o.instanceMatrix.setUsage(T.DynamicDrawUsage);this.monde.add(o);return o};this.co=mk(corps,mt('#ffffff',{vertexColors:true}));this.te=mk(tete,mt('#ffffff'));const c=new T.Color(),M0=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<nb;i++){this.co.setColorAt(i,c.set(eau?'#f2a81d':HAB[(i*7)%HAB.length]));this.te.setColorAt(i,c.set(PEAU[(i*5)%PEAU.length]));this.co.setMatrixAt(i,M0);this.te.setMatrixAt(i,M0)}
    this.P=[];this.cam=[];this.vus=0;this.sg=0;this.fini=false;this.situer() }
  // repère de l'avion → monde relatif
  versMonde(x,y,z,r=[0,0,0]){const v=this.v,V=Evacuation.V1??=new T.Vector3(),Q=Evacuation.Q1??=new T.Quaternion();V.set(x,y,z).applyQuaternion(Q.set(...v.q));r[0]=V.x+v.pos[0]-this.O[0];r[1]=V.y+v.pos[1]-this.O[1];r[2]=V.z+v.pos[2]-this.O[2];return r}
  solR(x,z){return this.solM(x+this.O[0],z+this.O[2])}
  h(x,z){return this.solM(x+this.O[0],z+this.O[2]).h-this.O[1]}
  situer(){const v=this.v;this.monde.position.set(this.O[0]-v.pos[0],this.O[1]-v.pos[1],this.O[2]-v.pos[2])}
  // l'avion est immobile : l'équipage regarde dehors, choisit les sorties utilisables et partage les passagers
  repartir(){const{a,eau}=this;for(const o of this.tob){o.juger();if(o.feu)o.ouvert=false}let V=this.voies.filter(v=>v.surAile?!v.feu:v.o?.ouvert);
    if(!V.length){const o=this.tob.filter(o=>!o.feu).sort((x,y)=>abs(x.chute(x.L)[0]-.6)-abs(y.chute(y.L)[0]-.6))[0];if(o){for(let k=0;k<9&&!o.juger();k++)o.L*=o.chute(o.L)[0]<0?.8:1.18;o.ouvert=true;V=this.voies.filter(v=>v.o===o)}}if(!V.length)V=[this.voies[0]],V[0].o&&(V[0].o.ouvert=true);this.vo=V;
    // points de rassemblement : au sec, à la hauteur de l'avion, loin des ailes
    const G=[];for(const q of[1,-1])for(const s of[-1,1]){let b=null;for(const[k,j]of[[1,1],[.75,1.15],[1.35,1],[1,1.5],[.5,1.6],[1.7,.6]]){const p=this.versMonde(q*(a.S/2+16)*k,0,(s<0?-a.cg*a.L*.72:(1-a.cg)*a.L*.8)*j),l=this.solR(p[0],p[2]);if(l.t==='eau')continue;const c=abs(l.h-this.O[1]+a.gh)+(k===1&&j===1?0:2);if(!b||c<b.c)b={x:p[0],z:p[2],c,q,s,n:0};if(c<4)break}if(b)G.push(b)}this.G=G;
    const cad=1.9*this.lent,file=V.map(v=>v.t0);for(let i=0;i<this.nb;i++){let k=0;for(let j=1;j<file.length;j++)if(file[j]<file[k])k=j;const v=V[k],t=file[k],lent=v.o&&v.o.chute(v.o.L)[0]<.3?1.15:1;file[k]+=(v.aile?2.3:cad)*lent*(.8+Math.random()*.45);let pl=null,B=null;
      if(v.radeau){const c=this.nP=(this.nP||0)+1;pl=[1.3+(c*.618034%1)*6.6,((c*.754878%1)-.5)*(v.o.w-.4)]}else if(v.surAile){const c=this.nP=(this.nP||0)+1;pl=v.surAile(.10+(c*.618034%1)*.62,.22+(c*.754878%1)*.42)}
      else{const s=v.aile?1:v.z<0?-1:1;const g=G.length?G.reduce((m,x)=>{const c=(x.q!==v.q?10:0)+(x.s!==s?4:0)+x.n/200;return !m||c<m.c?{x,c}:m},null).x:null;if(g){const r=.62*sqrt(++g.n),f=g.n*2.39996;B={x:g.x+cos(f)*r,z:g.z+sin(f)*r,q:g.q}}}
      this.P.push({v,t,vi:2.7+Math.random()*1.5,B,pl,ph:Math.random()*6,e:0,s:0,vs:0,x:0,y:0,z:0,vy:0,cap:0,k:i})}
    this.duree=0;
    // pompiers : devant le nez et derrière la queue, jamais au pied d'un toboggan
    if(!eau){const{ge,mt}=this,gr=ge(fond([[bt(0,1.75,.6,2.7,1.9,7.2),'#c3161c'],[bt(0,1.7,-3.9,2.7,1.9,1.9),'#c3161c'],[bt(0,2.1,-4.86,2.4,.9,.06),'#101820'],[bt(1.37,2.1,-3.9,.04,.8,1.3),'#101820'],[bt(-1.37,2.1,-3.9,.04,.8,1.3),'#101820'],[bt(0,1.1,0,2.74,.22,9.4),'#f2f2f2'],[bt(0,2.95,-3.4,.35,.4,2.2),'#d9dde0'],...[-3.4,1.1,3.2].flatMap(z=>[-1,1].map(s=>[new T.CylinderGeometry(.62,.62,.45,12).rotateZ(PI/2).translate(s*1.15,.62,z),'#15171a']))])),m=mt('#ffffff',{vertexColors:true,roughness:.4}),gy=ge(bt(0,2.95,-4.2,1.7,.22,.35)),nez=-a.cg*a.L-13,qu=(1-a.cg)*a.L+13;
      for(const[i,x,z,dx,dz]of[[0,7,nez,120,-150],[1,-8,nez-2,-130,-140],[2,6,qu,120,170]]){const A=this.versMonde(x,0,z),D=this.versMonde(x+dx,0,z+dz);if([0,.25,.5,.75,1].some(k=>this.solR(lerp(A[0],D[0],k),lerp(A[2],D[2],k)).t==='eau'))continue;const o=new T.Mesh(gr,m);o.castShadow=true;const f=new T.Mesh(gy,new T.MeshBasicMaterial({color:'#3b7dff'}));this.jet.push(f.material);o.add(f);this.monde.add(o);o.visible=false;this.cam.push({o,f,de:D,a:A,t0:13+i*3.5,T:15})}}
    this.pret=true }
  // l'avion bouge-t-il encore ?
  bouge(){const v=this.v;return hypot(...v.vit)>.12||hypot(...v.w)>.012}
  maj(dt){const s=this.son,v=this.v;this.situer();if((this.sgn=(this.sgn||0)-dt)<=0&&this.t<13){this.sgn=1.05;s?.evac()}
    if(!this.pret){this.att+=dt;if(this.att<.4||this.bouge()&&this.att<9)return false;this.O=[...v.pos];this.situer();this.repartir()}
    this.t+=dt;const t=this.t;
    for(const[k,q]of this.eau?[[.9,'evacuate'],[4.6,'raft'],[13,'unfasten'],[19,'raft']]:[[.9,'evacuate'],[4.2,'unfasten'],[9,'jump'],[14,'jump'],[20,'unfasten'],[27,'jump'],[36,'evacuate']])if(t>=k&&t-dt<k&&this.dehors<this.nb)s?.consigne(q);
    // l'avion s'est déplacé (il s'affaisse, il flotte) : les toboggans se replacent
    const cle=v.pos[0]*3+v.pos[1]*7+v.pos[2]*5+v.q[0]*90+v.q[1]*70+v.q[2]*110,mv=abs(cle-(this.cle??1e9))>.06;if(mv)this.cle=cle;
    for(const e of this.portes){if(e.feu||e.o&&!e.o.ouvert)continue;const{por,trou,q,w,aile}=e,p=ss(e.t0-.2,e.t0+.8,t);if(p>0){trou.visible=true;por.position.set(q*(.08+.5*min(1,p*2)),aile?-p*.4:0,aile?p*.9:-w*1.12*ss(.35,1,p));if(aile&&p>=1)por.visible=false}}
    for(const o of this.tob){if(!o.ouvert)continue;const g=cl((t-o.t0)/3.1);if(t<o.t0)continue;if(mv||!o.vu)o.situer();if(g<1||mv||o.g<1){o.g=g;o.poser(g,t)}o.vu=1}
    this.gens(dt,t);
    for(const c of this.cam){const u=cl((t-c.t0)/c.T);c.o.visible=u>0;if(!u)continue;c.f.material.color.set((t*3.2+c.t0)%1<.5?'#5b9bff':'#0a1c40');if(c.fin)continue;const k=1-(1-u)*(1-u),x=lerp(c.de[0],c.a[0],k),z=lerp(c.de[2],c.a[2],k),L=hypot(c.a[0]-c.de[0],c.a[2]-c.de[2]),f=[(c.a[0]-c.de[0])/L,(c.a[2]-c.de[2])/L],H=(i,j)=>this.h(x+f[0]*i-f[1]*j,z+f[1]*i+f[0]*j),av=H(3.4,0),ar=H(-3.4,0),ga=H(0,-1.2),dr=H(0,1.2);c.o.position.set(x,(av+ar+ga+dr)/4,z);c.o.rotation.set(atan2(av-ar,6.8),atan2(-f[0],-f[1]),atan2(dr-ga,2.4),'YXZ');if(u>=1)c.fin=1}
    if(!this.fini&&this.duree&&t>this.duree+7){this.fini=true;return true}return false }
  // chaque passager : marche sur l'aile, glisse selon la pente réelle, puis court sur le terrain, soumis à la gravité
  gens(dt,t){const M=Evacuation.M??=new T.Matrix4(),Q=Evacuation.Q??=new T.Quaternion(),E=Evacuation.E??=new T.Euler(0,0,0,'YXZ'),V=Evacuation.V??=new T.Vector3(),U=Evacuation.U??=new T.Vector3(),r=this.R,cp=this.v.cap*PI/180;let d=0,maj=false;this.img=(this.img||0)+1;
    for(const p of this.P){if(t<p.t)continue;const v=p.v,o=v.o;if(p.e===9){d++;continue}let pen=0,ro=0,hc=1,f=0;maj=true;
      if(p.e===0){p.e=v.aile?1:2;p.t1=t}
      if(p.e===1){const e=v.aile,u=t-p.t1,fx=v.surAile?v.q*p.pl[0]:o.x-v.lat,fz=v.surAile?p.pl[2]:o.z,fy=v.surAile?p.pl[1]:o.y,x0=v.q*e.x,k=cl(u*1.5/hypot(fx-x0,fz-e.z));this.versMonde(lerp(x0,fx,k),lerp(e.y-e.h/2,fy,min(1,k*3)),lerp(e.z,fz,k),r);p.x=r[0];p.y=r[1];p.z=r[2];p.cap=-cp+atan2(-(fx-x0),-(fz-e.z));ro=k<1?sin(u*7+p.ph)*.05:0;if(k>=1){if(v.surAile){f=1;p.cap=p.ph}else p.e=2}}
      if(p.e===2){if(!o.len){p.t1=t;continue}
        if(v.radeau){p.s=min(p.pl[0],p.s+1.6*dt);const k=p.s/p.pl[0];o.point(p.s,p.pl[1]*k,r);p.x=r[0];p.y=r[1]-(k<1?0:.38);p.z=r[2];p.cap=k<1?atan2(-o.d[0],-o.d[1]):p.ph;hc=k<1?1:.78;f=1}
        else{o.point(p.s,v.lat,r);const th=r[3],glisse=th>.34;p.vs+=((glisse?9.81*(sin(th)-.36*cos(th)):(2.1-p.vs)*4))*dt;p.vs=cl(p.vs,1.5,7.5);p.s+=p.vs*dt;o.point(p.s,v.lat,r);p.x=r[0];p.z=r[2];const a=cl((th-.2)/.25)*min(1,p.s*2);p.y=r[1]-.30*a;pen=lerp(-.12,.9-.25*th,a);hc=1-.2*a;p.cap=atan2(-o.d[0],-o.d[1]);if(p.s>=o.len){p.e=3;p.y=r[1]-.2;p.vy=-.5;p.vh=min(p.vs*.7,3);p.dx=o.d[0];p.dz=o.d[1];const l=7+(p.k*7%5),c=((p.k*.618%1)-.5)*3.5;p.W=[[p.x+p.dx*l-p.dz*c,p.z+p.dz*l+p.dx*c]];
          if(!p.B)p.B={x:p.W[0][0]+p.dx*(4+p.k%6),z:p.W[0][1]+p.dz*(4+p.k%6),q:v.q};if(p.B.q!==v.q){const a=this.a,z=v.z<0?-a.cg*a.L-9:(1-a.cg)*a.L+9;for(const q of[v.q,-v.q]){const w=this.versMonde(q*(a.w/2+5),0,z);p.W.push([w[0],w[2]])}}p.W.push([p.B.x,p.B.z])}}}
      if(p.e===3){d++;const w=p.W[0],X=w[0]-p.x,Z=w[1]-p.z,D=hypot(X,Z),sol=p.au!==false;if(D<(p.W.length>1?1.5:.25)){p.W.shift();if(!p.W.length){p.e=8;p.t1=t}}
        else{const k=min(1,dt*5);p.dx+=(X/D-p.dx)*k;p.dz+=(Z/D-p.dz)*k;const n=hypot(p.dx,p.dz)||1;p.vh+=((p.W.length===1?min(p.vi,.8+D):p.vi)-p.vh)*(sol?min(1,dt*2.5):0);const N=[p.x+p.dx/n*p.vh*dt,p.y,p.z+p.dz/n*p.vh*dt];if(this.mur&&(this.img+p.k)%3===0){N[0]+=this.O[0];N[1]+=this.O[1];N[2]+=this.O[2];this.mur(N);N[0]-=this.O[0];N[2]-=this.O[2]}p.x=N[0];p.z=N[2];p.cap=atan2(-p.dx,-p.dz);pen=-.16*cl(p.vh/3);ro=sin(t*9+p.ph)*.07}}
      if(p.e===8){d++;p.cap=atan2(p.x-this.v.pos[0]+this.O[0],p.z-this.v.pos[2]+this.O[2])+sin(p.ph)*.6;if(t-p.t1>1.5)p.e=9}
      if(p.e>=3){const g=this.solR(p.x,p.z),h=g.h-this.O[1]-(g.t==='eau'?1.15:0);if(p.y>h+(p.au?.4:.02)){p.vy-=9.81*dt;p.y+=p.vy*dt;p.au=false}else{p.au=true;p.vy=0}if(p.au||p.y<=h){p.y=h;p.au=true;p.vy=0}}
      d+=f;const pas=p.e===3&&p.au?abs(sin(t*9+p.ph))*.07:0;E.set(pen,p.cap,ro);Q.setFromEuler(E);M.compose(V.set(p.x,p.y+pas,p.z),Q,U.set(1,hc,1));this.co.setMatrixAt(p.k,M);this.te.setMatrixAt(p.k,M)}
    if(maj)this.co.instanceMatrix.needsUpdate=this.te.instanceMatrix.needsUpdate=true;this.dehors=d=min(d,this.nb);if(d>=this.nb&&!this.duree)this.duree=t }
  detruire(){this.g.remove(this.grp);this.sc.remove(this.monde);this.co.dispose();this.te.dispose();for(const o of this.tob)o.G.dispose();for(const j of this.jet)j.dispose()}}
const pow=Math.pow,round=Math.round;
