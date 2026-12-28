// Voitures : carrosseries, conduite, voitures garées et circulation dans les rues.
import * as T from '../lib/three.js';
const {PI,sin,cos,tan,atan2,sqrt,hypot,abs,min,max,floor,exp,sign,random}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,tour=a=>atan2(sin(a),cos(a));
/* ---------- carrosseries : l'avant vers -z, mètres réels ---------- */
// L longueur, l largeur, h hauteur, e empattement, av porte-à-faux avant, r rayon de roue, p profil du capot au toit : [z depuis l'avant, hauteur de ceinture], v vitres [bas pare-brise, haut, fin du toit, bas lunette]
export const MODELES=[
  {n:'Citadine',L:4.05,l:1.74,h:1.45,e:2.56,av:.80,r:.31,v:[1.02,1.72,3.42,3.92],c:.90,cap:.74,mal:.95,vmax:47,acc:3.6},
  {n:'Berline',L:4.62,l:1.80,h:1.44,e:2.70,av:.88,r:.33,v:[1.25,2.05,3.45,4.22],c:.90,cap:.76,mal:.98,vmax:56,acc:4.4},
  {n:'SUV',L:4.42,l:1.84,h:1.66,e:2.66,av:.88,r:.36,v:[1.12,1.82,3.72,4.26],c:1.04,cap:.92,mal:1.08,vmax:50,acc:3.9},
  {n:'Ludospace',L:4.40,l:1.83,h:1.83,e:2.74,av:.86,r:.32,v:[.92,1.68,4.22,4.34],c:1.05,cap:.88,mal:1.08,vmax:45,acc:3.2},
  {n:'Fourgon',L:5.40,l:2.04,h:2.38,e:3.45,av:.92,r:.35,v:[.62,1.34,5.30,5.36],c:1.28,cap:1.05,mal:1.3,vmax:42,acc:2.6,util:1}];
export const TEINTES=[[.80,.81,.82],[.80,.81,.82],[.04,.04,.045],[.30,.31,.33],[.30,.31,.33],[.52,.54,.56],[.035,.07,.17],[.36,.025,.025],[.10,.20,.36],[.30,.27,.20],[.06,.13,.09],[.55,.20,.04],[.62,.50,.08]];
// matières : 0 peinture 1 vitre 2 plastique noir 3 métal 4 phare 5 feu arrière 6 plaque 7 pneu 8 intérieur 9 feu orange
export function carrosserie(m,fin){const P=[],N=[],M=[],I=[],W=m.l/2,z0=-m.av-m.e*.5+0,Z=z=>z+z0,bas=.17;
  const tri=(a,b,c,k,lis)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=lis||[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=hypot(...n)||1;for(const p of[a,b,c]){P.push(...p);N.push(n[0]/l*127,n[1]/l*127,n[2]/l*127,0);M.push(k)}},quad=(a,b,c,d,k)=>{tri(a,b,c,k);tri(a,c,d,k)},sq=s=>s>0?(a,b,c,d,k)=>quad(d,c,b,a,k):quad;
  // caisse : sections régulières le long de la voiture
  const roue=[m.av,m.av+m.e],ce=z=>{const A=m.v[0],B=m.v[3];return z<A?lerp(m.cap-.16,m.c,Math.pow(cl(z/A),.42)):z>B?lerp(m.c+.03,m.mal-.10,cl((z-B)/(m.L-B))**2):lerp(m.c,m.c+.03,(z-A)/(B-A))};
  const la=z=>W*(z<.75?lerp(.80,1,sqrt(cl(z/.75))):z>m.L-.6?lerp(.86,1,sqrt(cl((m.L-z)/.6))):1),ns=fin?26:9,S=[];
  for(let i=0;i<=ns;i++){let z=m.L*i/ns;const y=ce(z),w=la(z),b=z<.5?lerp(.26,bas,z/.5):z>m.L-.5?lerp(.32,bas,(m.L-z)/.5):bas,fl=z<.12?.05:0;S.push([[w*.90,b],[w*.985,b+.10],[w,lerp(b,y,.45)],[w*.985,lerp(b,y,.80)],[w*.93,y],[w*.55,y+.035],[0,y+.045]].map(p=>[p[0],p[1],Z(z)]))}
  // sommets partagés pour un aspect lisse
  {const b0=P.length/3,q=S[0].length,all=[];for(const s of S){const g=[...s.map(p=>[-p[0],p[1],p[2]]),...s.slice(0,-1).reverse()];all.push(g)}const w=all[0].length,no=all.flat().map(()=>[0,0,0]),F=[];for(let i=0;i<ns;i++)for(let j=0;j<w-1;j++){const a=i*w+j,b=a+1,c=a+w,d=c+1;F.push([a,c,b],[b,c,d])}const pl=all.flat();for(const f of F){const[a,b,c]=f.map(k=>pl[k]),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const k of f)for(let x=0;x<3;x++)no[k][x]+=n[x]}const s0=no[Math.floor(ns/2)*w+q-1][1]<0?-1:1;for(const f of F){const g=s0<0?[f[0],f[2],f[1]]:f;for(const k of g){const l=hypot(...no[k])||1;P.push(...pl[k]);N.push(no[k][0]/l*127*s0,no[k][1]/l*127*s0,no[k][2]/l*127*s0,0);M.push(0)}}
    // faces avant et arrière
    for(const[g,k]of[[all[0],-1],[all[ns],1]]){const c=[0,(g[0][1]+g[q-1][1])/2,g[0][2]];for(let j=0;j<w-1;j++)tri(...(k<0?[g[j],g[j+1],c]:[g[j+1],g[j],c]),0,[0,.05,k]);tri(...(k<0?[g[w-1],g[0],c]:[g[0],g[w-1],c]),0,[0,0,k])}}
  // habitacle : vitres, montants, toit bombé
  const[a,b,c,d]=m.v,y0=m.c+.01,y1=m.h-.045,wb=W*.90,wt=W*(m.util?.90:.76),q=(x,y,z)=>[x,y,Z(z)],yr=z=>m.h-.05*Math.pow(abs((z-(b+c)/2)/((c-b)/2)),2.4),kv=m.util?2.2:c;
  quad(q(-wb,y0,a),q(wb,y0,a),q(wt,y1,b),q(-wt,y1,b),1);quad(q(wb*.97,y0+.02,d),q(-wb*.97,y0+.02,d),q(-wt,y1,c),q(wt,y1,c),m.util?0:1);
  const nt=fin?8:3,nl=fin?4:2;for(let i=0;i<nt;i++)for(let j=0;j<nl;j++){const z=lerp(b,c,i/nt),z2=lerp(b,c,(i+1)/nt),u=lerp(-1,1,j/nl),u2=lerp(-1,1,(j+1)/nl),f=(u,z)=>q(u*wt,yr(z)-.035*u*u-(abs(u)>.99?.012:0),z);quad(f(u,z),f(u2,z),f(u2,z2),f(u,z2),0)}
  for(const s of[-1,1]){const pt=(z,t)=>q(s*lerp(wb,wt,t),lerp(y0,y1,t),z),zb=t=>lerp(a,b,t),zc=t=>lerp(d,c,t),f=sq(s),vit=(z1,z2,z3,z4,k)=>f(pt(z1,0),pt(z2,0),pt(z4,1),pt(z3,1),k);const mi=(a+d)/2+.08,m1=mi-.05,m2=mi+.05,ar=d-(m.util?0:.28),ac=c-(m.util?0:.22);
    if(m.util){vit(a+.12,2.05,b+.10,2.05,1);vit(2.05,d,2.05,c,0);vit(a,a+.12,b,b+.10,0)}else{vit(a,a+.10,b,b+.08,0);vit(a+.10,m1,b+.08,m1,1);vit(m1,m2,m1,m2,2);vit(m2,ar,m2,ac,1);vit(ar,d,ac,c,0)}
    if(fin){// arches de roue, bas de caisse, jonc, rétroviseurs, poignées, joints de portes
      for(const zr of roue){const R=m.r+.07,x=s*(W+.004),n=14;for(let i=0;i<n;i++){const t=PI*i/n,u=PI*(i+1)/n;f(q(x,.20,zr),q(x,.20,zr),q(x,m.r+sin(u)*R,zr-cos(u)*R),q(x,m.r+sin(t)*R,zr-cos(t)*R),2)}}
      const x=s*(W+.003),barre=(z1,z2,ya,yb,k,dx=0)=>f(q(x+s*dx,ya,z1),q(x+s*dx,ya,z2),q(x+s*dx,yb,z2),q(x+s*dx,yb,z1),k);barre(roue[0]+m.r+.10,roue[1]-m.r-.10,.17,.29,2,.004);for(const z of[a+.12,mi,min(d-.15,roue[1]-.02)])barre(z-.005,z+.005,.32,m.c-.03,2,.001);for(const z of[mi-.22,min(d-.15,roue[1])-.12])barre(z-.09,z+.09,m.c-.13,m.c-.10,3,.012);
      const rx=s*(W+.10),rz=a+.42,ry=m.c+.07;for(const[A,B,C,D,k]of[[[rx-.09,ry-.06,rz-.05],[rx+.09,ry-.06,rz-.05],[rx+.08,ry+.07,rz-.05],[rx-.09,ry+.07,rz-.05],0],[[rx+.09,ry-.06,rz+.05],[rx-.09,ry-.06,rz+.05],[rx-.09,ry+.07,rz+.05],[rx+.08,ry+.07,rz+.05],1],[[rx-.09,ry+.07,rz-.05],[rx+.08,ry+.07,rz-.05],[rx+.08,ry+.07,rz+.05],[rx-.09,ry+.07,rz+.05],0],[[rx+s*.085,ry-.06,rz-.05],[rx+s*.085,ry-.06,rz+.05],[rx+s*.08,ry+.07,rz+.05],[rx+s*.08,ry+.07,rz-.05],0]])quad(...[A,B,C,D].map(p=>q(...p)),k)}}
  // avant et arrière : calandre, phares, feux, plaques
  {const zf=-.012,zr=m.L+.012,wA=W*.80,yf=m.cap-.18,F=(x1,x2,ya,yb,k,z=zf)=>quad(q(x2,ya,z),q(x1,ya,z),q(x1,yb,z),q(x2,yb,z),k),R=(x1,x2,ya,yb,k)=>quad(q(x1,ya,zr),q(x2,ya,zr),q(x2,yb,zr),q(x1,yb,zr),k);F(-wA*.50,wA*.50,yf-.16,yf-.03,2);F(-wA*.62,wA*.62,.27,.40,2);for(const s of[-1,1]){const e=(a,b)=>s>0?[a,b]:[-b,-a];F(...e(wA*.56,wA*.97),yf-.15,yf+.0,4,zf-.004);F(...e(wA*.74,wA*.92),.31,.38,4,zf-.002);R(...e(W*.60,W*.845),m.mal-.40,m.mal-.17,5);const x=s*la(.30)*1.006,g=s*la(m.L-.2)*1.006;sq(s)(q(s*wA*1.0,yf-.13,.0),q(x,yf-.12,.34),q(x,yf+.0,.34),q(s*wA*1.0,yf+.0,.0),4);sq(s)(q(g,m.mal-.38,m.L-.26),q(s*W*.863,m.mal-.40,m.L+.004),q(s*W*.863,m.mal-.17,m.L+.004),q(g,m.mal-.18,m.L-.26),5)}F(-.26,.26,.42,.53,6,zf-.006);R(-.26,.26,m.util?.55:m.mal-.38,m.util?.66:m.mal-.27,6);R(-W*.78,W*.78,.26,.40,2)}
  // dessous sombre
  quad(q(-W*.9,bas+.02,.2),q(W*.9,bas+.02,.2),q(W*.9,bas+.02,m.L-.2),q(-W*.9,bas+.02,m.L-.2),2);
  // intérieur visible par les vitres : sièges, tableau de bord, volant
  if(fin&&!m.util){const bo=(x,y,z,w,h,p)=>{const A=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2,z+j*p/2]);for(let i=0;i<4;i++){const u=A[i],v=A[(i+1)%4];quad(q(v[0],y,v[1]),q(u[0],y,u[1]),q(u[0],y+h,u[1]),q(v[0],y+h,v[1]),8)}quad(...A.map(p=>q(p[0],y+h,p[1])).reverse(),8)};for(const s of[-1,1]){bo(s*.36,.42,1.98,.48,.72,.16);bo(s*.36,1.16,2.0,.24,.15,.09)}bo(0,.45,2.85,1.15,.62,.16);bo(0,.70,a+.45,W*1.6,.20,.35)}
  if(!fin)for(const zr of roue)for(const s of[-1,1]){const n=8,x=s*(W+.01),C=q(x,m.r,zr);for(let i=0;i<n;i++){const t=2*PI*i/n,u=2*PI*(i+1)/n,A=q(x,m.r+sin(t)*m.r,zr+cos(t)*m.r),B=q(x,m.r+sin(u)*m.r,zr+cos(u)*m.r);s>0?tri(C,B,A,7):tri(C,A,B,7);const g=.58,A2=q(x+s*.004,m.r+sin(t)*m.r*g,zr+cos(t)*m.r*g),B2=q(x+s*.004,m.r+sin(u)*m.r*g,zr+cos(u)*m.r*g),C2=q(x+s*.004,m.r,zr);s>0?tri(C2,B2,A2,3):tri(C2,A2,B2,3)}}
  const G=new T.InstancedBufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(new Int8Array(N),4,true));G.setAttribute('m',new T.BufferAttribute(new Uint8Array(M),1));return G}
// roue de rayon 1 et de largeur 1, axe x
export function roue(){const P=[],N=[],M=[],n=22,t3=(a,b,c,no,k)=>{for(const p of[a,b,c]){P.push(...p);N.push(...(typeof no==='function'?no(p):no).map(v=>v*127),0);M.push(k)}};const C=(r,x,t)=>[x,sin(t)*r,cos(t)*r];for(let i=0;i<n;i++){const t=2*PI*i/n,u=2*PI*(i+1)/n,R=p=>{const l=hypot(p[1],p[2]);return[0,p[1]/l,p[2]/l]};t3(C(1,-.5,t),C(1,.5,t),C(1,.5,u),R,7);t3(C(1,-.5,t),C(1,.5,u),C(1,-.5,u),R,7);for(const s of[-1,1]){const x=s*.5,f=(r0,x0,r1,x1,k,no)=>{const a=C(r0,x0,t),b=C(r0,x0,u),c=C(r1,x1,u),d=C(r1,x1,t);const o=s>0?[a,b,c,a,c,d]:[a,c,b,a,d,c];t3(o[0],o[1],o[2],no,k);t3(o[3],o[4],o[5],no,k)};f(1,x,.68,x,7,[s,0,0]);f(.68,x,.64,x-s*.12,3,[s*.7,0,0]);f(.64,x-s*.30,0,x-s*.26,2,[s,0,0])}}
  for(const s of[-1,1])for(let k=0;k<5;k++){const t=2*PI*k/5,w=.13,x=s*.36,a=C(.66,x,t-w),b=C(.66,x,t+w),c=C(.10,s*.40,t+w*2),d=C(.10,s*.40,t-w*2),o=s>0?[a,b,c,a,c,d]:[a,c,b,a,d,c];t3(o[0],o[1],o[2],[s,0,0],3);t3(o[3],o[4],o[5],[s,0,0],3)}
  const G=new T.InstancedBufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('normal',new T.BufferAttribute(new Int8Array(N),4,true));G.setAttribute('m',new T.BufferAttribute(new Uint8Array(M),1));return G}
const QUAT=`vec3 tq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}\n`;
// iP : place, iQ : orientation, iC : couleur et lumières (0 éteint, 1 feux, +2 freins)
export const VS_VOI=QUAT+`attribute float m;attribute vec3 iP;attribute vec4 iQ,iC;varying vec3 vR,vN,vP;varying vec4 vC;flat varying float vM;void main(){vP=position;vM=m;vC=iC;vN=tq(iQ,normal);vR=loc(tq(iQ,position)+iP);gl_Position=ecran(vR);}`;
export const VS_ROU=QUAT+`attribute float m;attribute vec3 iP;attribute vec4 iQ,iC;varying vec3 vR,vN,vP;varying vec4 vC;flat varying float vM;void main(){vP=vec3(0.);vM=m;vC=vec4(.3,.3,.3,0.);float c=cos(iC.z),s=sin(iC.z),d=cos(iC.w),e=sin(iC.w);vec3 p=position*vec3(iC.y,iC.x,iC.x),n=normal;p.yz=mat2(c,s,-s,c)*p.yz;n.yz=mat2(c,s,-s,c)*n.yz;p.xz=mat2(d,e,-e,d)*p.xz;n.xz=mat2(d,e,-e,d)*n.xz;vN=tq(iQ,n);vR=loc(tq(iQ,p)+iP);gl_Position=ecran(vR);}`;
export const FS_VOI=`varying vec3 vR,vN,vP;varying vec4 vC;flat varying float vM;void main(){float d=length(vR);vec3 v=vR/max(d,.01),N=normalize(vN);if(dot(N,v)>0.)N=-N;float sh=ombre(vR,N);vec3 c=vC.rgb,e=vec3(0.);float sp=.04,br=1.,feu=mod(vC.a,2.),fre=step(1.5,vC.a);
 if(vM>.5&&vM<1.5){c=vec3(.012,.016,.02);sp=.06;}else if(vM>1.5&&vM<2.5){c=vec3(.018);sp=.02;br=.25;}else if(vM>2.5&&vM<3.5){c=vec3(.42,.43,.45);sp=.25;br=.5;}else if(vM>3.5&&vM<4.5){c=vec3(.62,.66,.70);sp=.12;e=vec3(1.,.94,.80)*feu*2.2;}else if(vM>4.5&&vM<5.5){c=vec3(.36,.012,.012);sp=.08;e=vec3(1.,.03,.02)*(feu*.55+fre*1.7);}else if(vM>5.5&&vM<6.5){c=vec3(.72,.72,.70);sp=.02;br=.1;}else if(vM>6.5&&vM<7.5){c=vec3(.022);sp=.012;br=.1;}else if(vM>7.5){c=vec3(.05,.05,.055);br=0.;}
 vec3 R=reflect(v,N);float fr=sp+(1.-sp)*pow(1.-max(dot(N,-v),0.),5.)*br*.75;vec3 ci=mix(uHor,uZen,sqrt(clamp(R.y,0.,1.)));ci=mix(vec3(.11,.115,.11)*(uAmb+uSunC*max(uSun.y,0.)*.5*sh),ci,smoothstep(-.10,.12,R.y));float s=pow(max(dot(R,uSun),0.),220.)*sh*(1.-uCouv);
 vec3 l=uAmb*(.62+.38*N.y)+uSunC*max(dot(N,uSun),0.)*(1.-uCouv*.85)*sh;vec3 o=c*(l*.72+phare(vR))+ci*fr*(br>0.?1.:0.)+uSunC*s*1.3*br+e+c*vec3(1.,.78,.5)*uNuit*.10;gl_FragColor=vec4(brume(o,vR),1.);`;
/* ---------- conduite ---------- */
const X=new T.Vector3(),Y=new T.Vector3(),Zv=new T.Vector3(),M4=new T.Matrix4();
// orientation d'une voiture posée sur le terrain : hauteur sous les quatre roues
export function poser(sol,x,z,cap,m,q,y0){const s=sin(cap),c=cos(cap),e=m.e/2,w=m.l*.42,h=(a,b)=>sol(x+s*a+c*b,z-c*a+s*b,y0),A=h(e,-w),B=h(e,w),C=h(-e,-w),D=h(-e,w),av=(A+B)/2,ar=(C+D)/2,ga=(A+C)/2,dr=(B+D)/2;Zv.set(-s*m.e,ar-av,c*m.e).normalize();X.set(c*2*w,dr-ga,s*2*w).normalize();Y.crossVectors(Zv,X).normalize();X.crossVectors(Y,Zv);M4.makeBasis(X,Y,Zv);q.setFromRotationMatrix(M4);return(av+ar)/2}
export class Voiture{
  constructor(k,teinte,x,z,cap,sol){this.k=k;this.m=MODELES[k];this.c=teinte;this.p=[x,0,z];this.cap=cap;this.v=0;this.br=0;this.q=new T.Quaternion();this.rou=0;this.roul=0;this.tang=0;this.p[1]=poser(sol,x,z,cap,this.m,this.q);this.vy=0;this.air=0;this.choc=0;this.regime=.15}
  // e : {x tourner, y accélérer ou freiner, frein à main}
  maj(dt,e,sol,repousse,sousT,surface){const m=this.m,g=9.81;let v=this.v;const y=e.y,a0=m.acc*(1-cl(abs(v)/m.vmax)**1.6);let a=0;this.frein=false;
    if(y>.05)a=v<-.5?8:a0*y*(surface==='route'?1:.72);else if(y<-.05){if(v>.6){a=8.2*y;this.frein=true}else a=-2.6*-y*(1-cl(-v/9))}else a=-sign(v)*min(abs(v)/dt,.55+abs(v)*.018);if(e.saut){a=-sign(v)*min(abs(v)/dt,7);this.frein=true}
    const pe=X.set(0,0,1).applyQuaternion(this.q).y;a+=g*pe*(abs(v)>.3||y?1:0);if(y>.05&&pe<0&&v>-.5)a-=g*max(pe,-.42)*.85*y*cl(1.25-abs(v)/m.vmax);else if(y<-.05&&v<=.6&&pe>0)a-=g*min(pe,.42)*.85*-y;else if(!e.saut&&abs(y)<=.05&&sign(pe)===sign(v))a-=g*pe*.55;a-=sign(v)*min(abs(v)/dt,.10+v*v*.00042+(surface==='route'?0:.9)+(sousT==='eau'?12:0));if(!y&&abs(v)<.3&&!e.saut){a=0;v=0}v+=a*dt;
    // braquage : large à basse vitesse, limité par l'adhérence quand on roule vite
    const adh=surface==='route'?7.8:5,bm=min(.60,Math.atan(m.e*adh/max(4,v*v))),but=cl(e.x,-1,1)*bm;this.br+=cl(but-this.br,-dt*(e.x?1.5:2.6),dt*(e.x?1.5:2.6));const w=v/m.e*tan(this.br);this.cap+=w*dt;const s=sin(this.cap),c=cos(this.cap);
    const P=[this.p[0]+s*v*dt,this.p[1],this.p[2]-c*v*dt];
    // trois cercles le long de la caisse contre les murs, les autres voitures et les arbres
    let px=0,pz=0;for(const k of[m.L*.5-.86,0,-m.L*.5+.86]){const q=[P[0]+px+s*k,P[1]+.05,P[2]+pz-c*k],x=q[0],z=q[2];repousse(q,.86);const ex=q[0]-x,ez=q[2]-z;if(abs(ex)+abs(ez)>1e-5){px+=ex;pz+=ez;if(abs(k)>.1){const la=ex*c+ez*s;this.cap+=cl(la/k*.55,-.06,.06)}}}
    if(px||pz){const n=hypot(px,pz),vn=(s*px-c*pz)/n*v;if(vn<0){const dv=abs(vn);if(dv>1.4&&this.choc<=0){this.bruit=cl(dv/14,.1,1);this.choc=.5}v*=max(0,1-abs(vn/(abs(v)||1))*(1.12))}P[0]+=px;P[2]+=pz}this.choc-=dt;
    const q=this._q??=new T.Quaternion(),y1=poser(sol,P[0],P[2],this.cap,m,q,P[1]);if(y1-P[1]-max(0,this.vy)*dt>.7&&abs(v)>.5){v=-v*.15;this.bruit=.4;this.v=v;return}
    this.p[0]=P[0];this.p[2]=P[2];const vb=this.vy-g*dt,yb=P[1]+vb*dt;
    if(yb>y1+(this.air?.02:.16)){this.air=1;this.vy=vb;this.p[1]=yb}else{if(this.air&&vb<-2.5)this.bruit=cl(-vb/16,.05,.8);const pr=P[1]+X.set(0,0,-1).applyQuaternion(q).y*v*dt,n=lerp(pr,y1,1-exp(-dt*22));this.vy=this.air?0:this.vy+(cl((n-P[1])/dt,-14,14)-this.vy)*(1-exp(-dt*14));this.air=0;this.p[1]=n}
    this.q.slerp(q,1-exp(-dt*12));this.v=v;this.rou+=v/m.r*dt;const kk=1-exp(-dt*7);this.roul+=(cl(v*w*.0062,-.055,.055)-this.roul)*kk;this.tang+=(cl(a*.0042,-.03,.03)-this.tang)*kk;
    const vi=[0,8,16,25,36,60],av=abs(v);let r_=1;while(r_<5&&av>vi[r_]*.92)r_++;this.vitesse=v<-.2?'R':av<.2?'N':r_;this.regime+=(cl(.16+(av/vi[r_])*.72+(y>0?.12:0))-this.regime)*(1-exp(-dt*6));this.gaz=max(0,y)}
}
/* ---------- circulation ---------- */
// rues d'une case : {p points, i [début, nb, type, drapeaux, nom, largeur×10]…} ; réseau relié par les extrémités
export class Reseau{constructor(){this.t=new Map();this.b=new Map()}
  cle(x,z){return Math.round(x/3)+'_'+Math.round(z/3)}
  ajouter(k,r,cx,cz){const L=[];for(let j=0;j<r.i.length;j+=6){const[o,n,t,f,,w]=r.i.slice(j,j+6);if(t>7||t===0||f&8||n<2)continue;const p=new Float64Array(n*2);let l=0;for(let i=0;i<n;i++){p[2*i]=r.p[o+2*i]+cx;p[2*i+1]=r.p[o+2*i+1]+cz;if(i)l+=hypot(p[2*i]-p[2*i-2],p[2*i+1]-p[2*i-1])}if(l<4)continue;const a={p,l,t,f,w:w/10,k};L.push(a);for(const e of[0,1]){const x=p[e?2*n-2:0],z=p[e?2*n-1:1],c=this.cle(x,z);(this.b.get(c)||this.b.set(c,[]).get(c)).push([a,e])}}this.t.set(k,L)}
  oter(k){const L=this.t.get(k);if(!L)return;this.t.delete(k);for(const a of L)a.mort=1;for(const[c,l]of this.b){const n=l.filter(x=>x[0].k!==k);n.length?this.b.set(c,n):this.b.delete(c)}}
  suivants(a,e){const p=a.p,n=p.length,x=p[e?n-2:0],z=p[e?n-1:1],i=Math.round(x/3),j=Math.round(z/3),o=[];for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(const[b,f]of this.b.get((i+u)+'_'+(j+v))||[]){if(b===a)continue;const q=b.p,m=q.length;if(hypot(q[f?m-2:0]-x,q[f?m-1:1]-z)<2.5&&!((b.f&1)&&f||(b.f&2)&&!f))o.push([b,f])}return o}
  hasard(P,r0,r1){const L=[];for(const l of this.t.values())for(const a of l)if(a.t>=1&&a.t<=5&&a.l>25){const m=a.p.length>>2<<1,d=hypot(a.p[m]-P[0],a.p[m+1]-P[2]);if(d>r0&&d<r1)L.push(a)}return L.length?L[floor(random()*L.length)]:null}}
const VIT=[30,22,15,13,12.5,11,6,7];
// place prise par un obstacle vu depuis un cap : demi-longueur et demi-largeur
const emprise=(o,cap)=>{if(o.r)return[o.r,o.r];const d=o.cap-cap,a=abs(cos(d)),b=abs(sin(d));return[a*o.m.L/2+b*o.m.l/2,b*o.m.L/2+a*o.m.l/2]};
export class Circulation{constructor(n,gauche){this.n=n;this.R=new Reseau();this.v=[];this.g=gauche?-1:1;this.at=0;this.id=0;this.fixes=[]}
  // altitude demandée au sol : sur un pont on roule sur le tablier, dessous on reste dessous
  haut(c,sol){return c.a.f&132?undefined:sol(c.p[0],c.p[2],-1e9)+.3}
  maj(dt,P,sol,obst){const v=this.v;this.at-=dt;if(v.length<this.n&&this.at<=0){this.at=.25;const a=this.R.hasard(P,v.length<this.n*.4?45:110,330);if(a){const e=a.f&1?0:a.f&2?1:random()<.5?0:1,k=floor(random()*MODELES.length*.999);const c={id:++this.id,k,m:MODELES[k],c:TEINTES[floor(random()*TEINTES.length)],a,sens:e?-1:1,s:a.l*(.2+random()*.6),v:4,p:[0,0,0],cap:0,q:new T.Quaternion(),q2:new T.Quaternion(),rou:0,br:0,env:.8+random()*.3,dec:0,att:0,bloc:0,passe:0,rec:0};this.place(c);if(!obst(c.p[0],c.p[2],6)&&!v.some(o=>hypot(o.p[0]-c.p[0],o.p[2]-c.p[2])<14)){c.p[1]=poser(sol,c.p[0],c.p[2],c.cap,c.m,c.q,this.haut(c,sol));v.push(c)}}}
    const pietons=(this.joueurs||[]).map(o=>({r:max(.35,o[2]),p:[o[0],o[3]??NaN,o[1]],pieton:1}));
    for(let i=v.length;i--;){const c=v[i],d=hypot(c.p[0]-P[0],c.p[2]-P[2]);if(d>420||c.a.mort||c.fin){v.splice(i,1);continue}
      let vm=VIT[c.a.t]*c.env;// ralentir avant les virages
      const T_=[];for(let k=0;k<=7;k++)T_.push(this.point(c,k*4));const f=T_[cl(Math.round((6+c.v*1.4)/4),1,6)],da=abs(tour(f[2]-c.cap));vm*=cl(1.15-da*.75,.28,1);
      // place d'un obstacle le long de la file : [distance devant, écart à droite]
      const file=(x,z)=>{let b=null,m=1e9;for(const[k,t]of T_.entries()){const dx=x-t[0],dz=z-t[1],s=sin(t[2]),u=cos(t[2]),a=dx*s-dz*u,l=dx*u+dz*s,q=hypot(max(0,abs(a)-2.1),l);if(q<m-.01){m=q;b=[k*4+a,l]}}return b};
      const demi=c.m.L/2,larg=c.m.l/2,lat=(c.a.f&3?0:min(c.a.w*.25,1.9))*this.g,plus=c.bloc>3?1.5:c.bloc>1.2?.7:.15;let li=99,qui=null;const gene=[],stop=(a,o)=>{if(a<li){li=a;qui=o}};
      {// ce qui ne bouge pas se contourne : piéton, voiture arrêtée ou garée
        const F=[];if(d<230)for(const o of[...pietons,...this.fixes]){const x=o.p[0]-c.p[0],z=o.p[2]-c.p[2];if(abs(x)>30||abs(z)>30||abs(o.p[1]-c.p[1])>3)continue;const e=file(o.p[0],o.p[2]),[ha,hl]=emprise(o,c.cap),a=e[0]-demi-ha,l=e[1],be=hl+larg+(o.pieton?.75:.3-min(.28,(c.tot||0)*.04));if(e[0]<-demi-ha||a>20||abs(l)>be+4)continue;F.push([a,l,be,o])}
        if(F.length){const dr=c.a.w/2-lat-larg+plus,ga=-c.a.w/2-lat+larg-plus,face=(x)=>x*this.g<-.5&&v.some(o=>o!==c&&o.v>.5&&cos(o.cap-c.cap)<-.3&&(e=>e[0]>-4&&e[0]<34&&abs(e[1]-x)<2.4)(file(o.p[0],o.p[2])));let b=null,m=1e9;for(const x of[0,...F.flatMap(f=>[f[1]-f[2]-.02,f[1]+f[2]+.02])]){if(x!==0&&(x>dr||x<ga)||F.some(f=>abs(x-f[1])<f[2]))continue;const k=abs(x)+abs(x-c.dec)*.3;if(k<m&&!face(x)){m=k;b=x}}
          if(b===null){c.but=c.dec;for(const f of F)if(abs(c.dec-f[1])<f[2])stop(f[0],f[3])}else{c.but=b;for(const f of F)if(abs(c.dec-f[1])<f[2]-.12){stop(f[0]+(f[0]>.8?.6:0),f[3]);gene.push(f)}if(F.some(f=>f[0]<9&&abs(b-f[1])<f[2]+.9))vm=min(vm,F.some(f=>f[3].pieton)?4.2:6.5)}c.gene=1}else{c.but=0;c.gene=0}
        // les autres voitures : suivre, et céder le passage à tour de rôle
        for(const o of v){if(o===c||abs(o.p[0]-c.p[0])>32||abs(o.p[2]-c.p[2])>32||abs(o.p[1]-c.p[1])>3)continue;const co=cos(o.cap-c.cap);if(co<-.3){// croisement dans une rue étroite : chacun serre son côté et ralentit
            const b=(larg+o.m.l/2+.3)/2-abs(lat);if(co<-.7&&b>0&&!(c.a.f&3)&&!c.gene){const e=file(o.p[0],o.p[2]);if(e[0]>-demi&&e[0]<27&&abs(e[1])<4){c.but=this.g*b;vm=min(vm,5)}}continue}if(c.passe>0&&co<.8)continue;const e=file(o.p[0],o.p[2]),[ha,hl]=emprise(o,c.cap);if(e[0]>0&&abs(e[1]-c.dec)<hl+larg+.2)stop(e[0]-demi-ha,o)}}
      const lib=li-1.4;if(li<30)vm=min(vm,lib<=0?0:sqrt(2*3.2*lib));if(gene.length&&li>.45)vm=max(vm,1.3);
      // bloquée : elle attend son tour, recule si elle est trop près, puis fait demi-tour
      c.passe-=dt;c.tot=c.v<.3&&li<3?(c.tot||0)+dt:max(0,(c.tot||0)-dt*.25);if(c.v<.15&&li<3){c.att+=dt;c.bloc+=dt}else{c.att=0;if(li>8)c.bloc=0}
      if(qui?.a&&c.att>1.6+(c.id%3)*.5&&qui.v<.2){c.passe=3.5;c.att=0}
      if(c.rec<=0&&li<.9&&c.att>.7&&!v.some(o=>o!==c&&(dx=>dx<-1&&dx>-9)((o.p[0]-c.p[0])*sin(c.cap)-(o.p[2]-c.p[2])*cos(c.cap))&&hypot(o.p[0]-c.p[0],o.p[2]-c.p[2])<9))c.rec=4;
      if(c.rec>0){c.rec-=dt;const m_=c.dec===c.but?3.2:2.2+abs(c.but-c.dec)*2;vm=li<m_&&(c.sens>0?c.s>1:c.s<c.a.l-1)?-1.6:0;if(li>=m_||vm===0)c.rec=0}
      if(c.bloc>7&&!qui?.a){if(!(c.a.f&3)){c.sens*=-1;c.suiv=null;c.bloc=c.att=c.rec=0;c.dec=-c.dec;c.vire=2.6}else if(d>25)c.fin=1;else c.passe=2}
      if(c.tot>16&&d>45)c.fin=1;
      if(c.att>3&&li<3&&!c.klax&&qui?.pieton){c.klax=1;this.klaxon?.(c)}else if(c.v>3)c.klax=0;
      const a=cl((vm-c.v)*1.8,-8,2.1);c.v=max(c.rec>0?-1.5:0,c.v+a*dt);c.frein=a<-1.2||c.v<.2;const vd=min(1.9,.15+abs(c.v)*.62);c.dec+=cl(c.but-c.dec,-vd*dt,vd*dt);
      const s0=c.s,a_0=c.a,se0=c.sens;c.s+=c.sens*c.v*dt;while(c.s>c.a.l||c.s<0){const e=c.s>c.a.l?1:0,re=e?c.s-c.a.l:-c.s;if(c.v<0){c.s=cl(c.s,0,c.a.l);break}const o=c.suiv||this.choix(c);c.suiv=null;if(!o){if(c.a.f&3){c.fin=1;c.s=cl(c.s,0,c.a.l);break}c.sens*=-1;c.vire=2.6;c.s=e?c.a.l-re-.01:re+.01;break}c.a=o[0];c.sens=o[1]?-1:1;c.s=o[1]?o[0].l-re:re;if(re>o[0].l)break}
      const t=this.point(c,0),bx=t[0]+cos(t[2])*c.dec,bz=t[1]+sin(t[2])*c.dec;c.vire=(c.vire||0)-dt;const K=1-exp(-dt*(c.vire>0?1.6:2+abs(c.v)*.9));c.lx=c.lx===undefined?bx:c.lx+(bx-c.lx)*K;c.lz=c.lz===undefined?bz:c.lz+(bz-c.lz)*K;const ox=c.p[0],oz=c.p[2];
      // sécurité : jamais plus près d'un piéton qu'une largeur de main
      if(d<12)for(const o of pietons){if(abs(o.p[1]-c.p[1])>2.5)continue;const s_=sin(c.cap),u_=cos(c.cap),ecart=(x,z)=>{const X=o.p[0]-x,Z=o.p[2]-z;return hypot(max(0,abs(X*s_-Z*u_)-demi),max(0,abs(X*u_+Z*s_)-larg))},n=ecart(c.lx,c.lz);if(n<o.r+.3&&n<ecart(ox,oz)){c.lx=ox;c.lz=oz;c.s=s0;c.a=a_0;c.sens=se0;c.suiv=null;c.v=0;c.att+=dt;c.bloc+=dt}}
      c.p[0]=c.lx;c.p[2]=c.lz;const dep=hypot(c.p[0]-ox,c.p[2]-oz),cp=c.vire>0?t[2]:c.v>.5&&dep>1e-4?atan2(c.p[0]-ox,-(c.p[2]-oz)):c.cap,dc=tour(cp-c.cap);c.cap+=c.vire>0?cl(dc,-dt*1.9,dt*1.9):dc*(1-exp(-dt*9));c.br+=(cl(dc*4,-.5,.5)-c.br)*min(1,dt*6);
      // hauteur : la voiture suit la pente au lieu de la rattraper
      const y=poser(sol,c.p[0],c.p[2],c.cap,c.m,c.q2,c.p[1]+.5),pr=c.p[1]+X.set(0,0,-1).applyQuaternion(c.q2).y*(dt>0?dep*sign(c.v||1):0);c.p[1]=abs(y-pr)>1.5?y:lerp(pr,y,1-exp(-dt*20));c.q.slerp(c.q2,1-exp(-dt*14));c.rou+=c.v/c.m.r*dt}}
  choix(c){const e=c.sens>0?1:0,o=this.R.suivants(c.a,e);if(!o.length)return null;const p=c.a.p,n=p.length,h=e?atan2(p[n-2]-p[n-4],-(p[n-1]-p[n-3])):atan2(p[0]-p[2],-(p[1]-p[3]));let b=null,m=-1e9;for(const x of o){const q=x[0].p,k=q.length,g=x[1]?atan2(q[k-4]-q[k-2],-(q[k-3]-q[k-1])):atan2(q[2]-q[0],-(q[3]-q[1])),t=abs(tour(g-h));if(t>2.7)continue;const s=random()*1.6-t*.5-(x[0].t===6?1.2:0)-(x[0].l<15?.2:0);if(s>m){m=s;b=x}}return b}
  // point de la file, d mètres devant : [x, z, cap]
  point(c,d){let a=c.a,se=c.sens,s=c.s+se*d;if(s>a.l||s<0){c.suiv??=this.choix(c);if(c.suiv){const re=s>a.l?s-a.l:-s;a=c.suiv[0];se=c.suiv[1]?-1:1;s=c.suiv[1]?a.l-re:re}s=cl(s,0,a.l)}const p=a.p;let k=0,l=0;for(;;k+=2){l=hypot(p[k+2]-p[k],p[k+3]-p[k+1]);if(s<=l||k+4>=p.length)break;s-=l}l=l||1;const u=(p[k+2]-p[k])/l*se,w=(p[k+3]-p[k+1])/l*se,t=cl(s/l),lat=(a.f&3?0:min(a.w*.25,1.9))*this.g;return[p[k]+(p[k+2]-p[k])*t-w*lat,p[k+1]+(p[k+3]-p[k+1])*t+u*lat,atan2(u,-w)]}
  place(c){const t=this.point(c,0);c.p[0]=t[0];c.p[2]=t[1];c.cap=t[2]}}
