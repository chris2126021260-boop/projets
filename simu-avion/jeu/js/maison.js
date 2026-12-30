// Maison réglée par le joueur : fenêtres, porte, terrasse, toit, couleurs, portail et portillon. Les réglages restent sur l'appareil.
import * as T from '../lib/three.js'; import {rectangles} from './ville-t.js';
const {PI,sin,cos,min,max,abs,floor,ceil,round,hypot,atan2}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,CLE='pleinciel-maisons';
export const COUL=[['Blanc','#f4f2ec'],['Crème','#ece0c4'],['Beige','#d6c2a0'],['Gris clair','#c6c7c5'],['Gris','#92969b'],['Gris foncé','#4e545b'],['Noir','#23272b'],['Jaune','#e9c766'],['Ocre','#c98f45'],['Orange','#d9783f'],['Rose','#dd9f93'],['Rouge','#a5382e'],['Bleu clair','#9fc3d8'],['Bleu','#2f6296'],['Vert clair','#a9c49a'],['Vert','#3c7250'],['Marron','#6e4a30']];
// réglages : clé, titre, choix (n : nombre ; m, t, v, c : couleurs, -1 = celle d'aujourd'hui)
export const REG=[['n','Fenêtres devant',7],['v','Volets',['Sans','Avec']],['p','Porte',['Sans','Porte','Baie vitrée']],['d','La porte est',['Devant','Sur la terrasse']],['q','Place de la porte',['À gauche','Milieu gauche','Au milieu','Milieu droite','À droite']],
  ['t','Terrasse',['Sans','Côté droit','Côté gauche','Devant','Devant à droite','Devant à gauche']],['w','Fenêtres sur la terrasse',7],['c','Au-dessus de la terrasse',['Rien','Un toit']],['s','Taille de la terrasse',['Petite','Moyenne','Grande']],['g','Bord de la terrasse',['Ouvert','Barreaux','Muret']],['u','Portillon en haut des marches',['Sans','Avec']],
  ['r','Toit',['Plat','Deux pentes','Pointe devant','Quatre pentes']],['a','Portail',['Barreaux','Plein','Tôle, coulissant']],['z','Largeur du portail',['Comme avant','Grand']],['o','Portillon sur la rue',['Sans','À gauche du portail','À droite du portail']],['m','Couleur des murs',0],['l','Couleur du toit',0],['k','Couleur des volets et de la porte',0],['e','Couleur du portail',0]];
const NEUF={n:2,v:1,p:1,d:1,q:2,t:1,w:2,c:1,s:1,g:1,u:1,r:2,a:2,z:1,o:0,m:4,l:-1,k:-1,e:-1};
// maisons livrées avec le jeu : elles prennent leur forme quand on cherche la bonne adresse. Seule l'empreinte de l'adresse est ici ; V1 : réglages de départ de la version d'avant
const LIVREES=['c3f3061c8efc0765fe461586de8c9aa5'],VL=1,V1={n:2,v:1,p:1,d:1,q:2,t:1,w:2,c:1,s:1,g:1,r:2,m:4,l:-1,k:-1,e:-1};
export async function empreinte(s){const S=globalThis.crypto?.subtle;if(!S)return'';const E=new TextEncoder(),k=await S.importKey('raw',E.encode(s),'PBKDF2',false,['deriveBits']);return[...new Uint8Array(await S.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:E.encode('plein-ciel'),iterations:1500000},k,128))].map(x=>x.toString(16).padStart(2,'0')).join('')}
const lin=(h,f=1)=>[1,3,5].map(k=>(parseInt(h.slice(k,k+2),16)/255)**2.2*f),teinte=(i,d,f)=>COUL[i]?lin(COUL[i][1],f):d,teinteH=i=>[1,3,5].map(e=>parseInt((COUL[i]?.[1]||'#c0c2c4').slice(e,e+2),16));
/* matières : 0 crépi 1 vitre 2 tôle 3 peint 4 carrelage 5 persienne 6 barreaux 7 tuiles */
export const VS_MAI=`attribute vec3 cou;attribute vec2 au;attribute float ma;varying vec3 vR,vN,vC;varying vec2 vU;flat varying float vK;void main(){vC=cou;vU=au;vK=ma;vN=normal;vR=loc(position);gl_Position=ecran(vR);}`;
export const FS_MAI=`varying vec3 vR,vN,vC;varying vec2 vU;flat varying float vK;void main(){float d=length(vR);vec3 v=vR/d,N=normalize(vN),c=vC;if(dot(N,v)>0.)N=-N;float re=0.,em=0.;vec2 w=fwidth(vU);float lo=clamp(1.3-w.x*7.,0.,1.),ly=clamp(1.3-w.y*9.,0.,1.),n=texture2D(uBruit,vU/7.).g,n2=texture2D(uBruit,vU/41.).r;
 if(vK<.5)c*=(.86+.28*n)*(.88+.24*n2)*mix(.72,1.,smoothstep(-.2,1.5,vU.y));
 else if(vK<1.5){c=mix(c,c*2.6+.02,smoothstep(.3,.7,n)*.5);re=.75;em=.55;}
 else if(vK<2.5){c*=(1.+.20*sin(vU.x*6.283/.19)*lo)*(1.-.22*smoothstep(.985,1.,fract(vU.y/2.4))*ly)*(.82+.36*n);re=.05;}
 else if(vK<3.5)c*=.94+.12*n;
 else if(vK<4.5){vec2 q=abs(fract(vU/.40)-.5);c*=(1.-.30*smoothstep(.475,.49,max(q.x,q.y))*lo)*(.84+.32*n);re=.04;}
 else if(vK<5.5)c*=1.-.34*smoothstep(.3,0.,fract(vU.y/.085))*ly;
 else if(vK<6.5){float e=abs(fract(vU.x/.13)-.5)*.13;if(w.x<.05?e>.011:mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),4.)>.5)discard;}
 else{float r=vU.y/.31,k=fract(r),x=fract(vU.x/.24+floor(r)*.5);c*=(1.-ly*(.40*smoothstep(.16,.0,k)+.18*smoothstep(.12,.0,min(x,1.-x))))*(.78+.44*n);}
 float sh=ombre(vR,N);vec3 am=mix(vec3(dot(uAmb,vec3(.3,.59,.11))),uAmb,.35)*(1.25+1.55*(1.-uNuit)),l=am*(.70+.30*N.y)+uSunC*.80*max(dot(N,uSun),0.)*(1.-uCouv*.85)*sh,R=reflect(v,N);float fr=.05+.95*pow(1.-max(dot(N,-v),0.),5.);vec3 ci=mix(vec3(.16,.155,.14)*(uAmb+uSunC*.35),mix(uHor,uZen,sqrt(clamp(R.y,0.,1.))),smoothstep(-.02,.16,R.y));
 vec3 o=c*(l*.74+phare(vR)*.9)+re*ci*min(.16+fr,.85)+re*uSunC*pow(max(dot(R,uSun),0.),180.)*sh*(1.-uCouv)*2.+vec3(1.,.80,.52)*em*uNuit*.85+c*vec3(1.,.74,.42)*uNuit*.10;gl_FragColor=vec4(brume(o,vR),1.);`;
class Mes{constructor(){this.p=[];this.n=[];this.c=[];this.k=[];this.u=[];this.i=[]}
  // face de 3 ou 4 points
  f(Q,k,c,u){const b=this.p.length/3,[A,B,C]=Q,a=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[a[1]*e[2]-a[2]*e[1],a[2]*e[0]-a[0]*e[2],a[0]*e[1]-a[1]*e[0]],l=hypot(...n)||1;Q.forEach((q,j)=>{this.p.push(...q);this.n.push(n[0]/l,n[1]/l,n[2]/l);this.c.push(...c);this.k.push(k);this.u.push(...(u?u[j]:[0,0]))});this.i.push(b,b+1,b+2);if(Q.length>3)this.i.push(b,b+2,b+3)}
  // boîte dans le repère r : s le long, e vers l'avant
  b(r,s0,s1,e0,e1,y0,y1,k,c,g=y0){const P=(s,y,e)=>[r.x+r.a*s+r.n*e,y,r.z+r.b*s+r.m*e],F=(q,u)=>this.f(q,k,c,u),v0=y0-g,v1=y1-g;for(const e of[e1,e0])F([P(s0,y0,e),P(s1,y0,e),P(s1,y1,e),P(s0,y1,e)],[[s0,v0],[s1,v0],[s1,v1],[s0,v1]]);for(const s of[s0,s1])F([P(s,y0,e0),P(s,y0,e1),P(s,y1,e1),P(s,y1,e0)],[[e0,v0],[e1,v0],[e1,v1],[e0,v1]]);for(const y of[y1,y0])F([P(s0,y,e0),P(s1,y,e0),P(s1,y,e1),P(s0,y,e1)],k===0?[[s0,2],[s1,2],[s1,2],[s0,2]]:[[s0,e0],[s1,e0],[s1,e1],[s0,e1]])}
  geo(){const G=new T.BufferGeometry(),a=(k,l,n)=>G.setAttribute(k,new T.Float32BufferAttribute(l,n));a('position',this.p,3);a('normal',this.n,3);a('cou',this.c,3);a('ma',this.k,1);a('au',this.u,2);G.setIndex(this.i);G.computeBoundingSphere();return G}}
// repère d'un mur vu de dehors : l'origine est à gauche, a et b vont vers la droite, n et m sortent du mur
const repere=(x1,z1,x2,z2)=>{const l=hypot(x2-x1,z2-z1),a=(x1-x2)/l,b=(z1-z2)/l;return{x:x2,z:z2,a,b,n:-b,m:a,l}},pt=(r,s,e)=>[r.x+r.a*s+r.n*e,r.z+r.b*s+r.m*e],plus=(r,s,e,l)=>{const[x,z]=pt(r,s,e);return{...r,x,z,l}},tourne=(r,s,e,g)=>{const[x,z]=pt(r,s,e);return{x,z,a:r.n*-g,b:r.m*-g,n:r.a*g,m:r.b*g}};
export class Maisons{
  constructor(v,mat){this.v=v;this.mat=mat;try{this.l=JSON.parse(localStorage.getItem(CLE)||'[]').filter(e=>Array.isArray(e?.p)&&(e.c||e.vl))}catch{this.l=[]}v.maisons=this}
  garder(){try{localStorage.setItem(CLE,JSON.stringify(this.l))}catch{}}
  // maison la plus proche : {t, i} ; les immeubles et les grands bâtiments ne se règlent pas
  proche(x,z,R=30){let m=R,o=null;for(const c of this.v.c.values()){const t=c.p;if(!t?.bi||hypot(t.cx-x,t.cz-z)>1500)continue;for(let i=0;i*6<t.bats.length;i++){const B=t.bats,q=i*6;if(!this.bonne(t,i))continue;const d=hypot(B[q]+t.cx-x,B[q+1]+t.cz-z)-B[q+2]*.8;if(d<m){m=d;o={t,i}}}}return o}
  bonne(t,i){const q=i*6,B=t.bats,n=(t.bi[4*i+3]-t.bi[4*i+2])/6;return(B[q+5]===0||B[q+5]===6)&&B[q+2]>2.4&&B[q+2]<17&&B[q+4]-B[q+3]<11&&n>2&&n<40}
  centre({t,i}){return[t.bats[6*i]+t.cx,t.bats[6*i+3],t.bats[6*i+1]+t.cz]}
  trace({t,i}){const[x,,z]=this.centre({t,i}),[la,lo]=this.v.proj.geo(x,z);return this.l.find(e=>hypot((e.p[0]-la)*111000,(e.p[1]-lo)*104000)<3)}
  lire(h){const e=this.trace(h);return e?.c?e:null}
  livree(s){return empreinte(s).then(x=>LIVREES.includes(x),()=>false)}
  // une seule fois par version ; ce que le joueur avait changé lui-même est gardé
  livrer(h){let e=this.trace(h);if(e?.vl>=VL)return;const c=this.neuf(h);if(e?.c){for(const k in V1)if(e.c[k]!==undefined&&e.c[k]!==V1[k])c[k]=e.c[k];c.f=e.c.f}this.regler(h,c);this.trace(h).vl=VL;this.garder()}
  murs({t,i}){const o=t.bi,M=t.murs0||t.murs,l=[];for(let k=o[4*i+2];k<o[4*i+3];k+=6)l.push({...repere(M[k],M[k+1],M[k+2],M[k+3]),o:l.length});return l}
  // côtés possibles pour la façade, dans l'ordre en tournant autour
  cotes(h){return this.murs(h).filter(w=>w.l>2.4).sort((a,b)=>atan2(a.n,-a.m)-atan2(b.n,-b.m)||a.o-b.o)}
  facade(h,az){let m=-1,o=null;for(const w of this.murs(h)){if(w.l<2)continue;const k=(w.n*sin(az)-w.m*cos(az)-.9)*12+min(w.l,14)*.05;if(!o||k>m){m=k;o=w}}return o}
  // réglages de départ : la façade est le mur qui donne sur la rue
  neuf(h){const{t,i}=h,W=t.mb.geometry.getAttribute('aW').array,v0=t.bi[4*i];const w=this.murs(h).find(w=>W[4*(v0+4*w.o)+3]&1)||this.murs(h).sort((a,b)=>b.l-a.l)[0];return{...NEUF,f:+atan2(w.n,-w.m).toFixed(3)}}
  tourner(h,c){const l=this.cotes(h);if(l.length<2)return;const w=this.facade(h,c.f),k=l.findIndex(x=>x.o===w.o);for(let j=1;j<=l.length;j++){const n=l[(k+j)%l.length],f=+atan2(n.n,-n.m).toFixed(3);if(this.facade(h,f).o!==w.o){c.f=f;return}}}
  regler(h,c){const e=this.trace(h),[x,,z]=this.centre(h);if(e)e.c=c;else{const[la,lo]=this.v.proj.geo(x,z);this.l.push({p:[+la.toFixed(6),+lo.toFixed(6)],c})}this.garder();return this.dessiner(h,c)}
  oublier(h){const e=this.trace(h);if(e?.vl)e.c=null;else if(e)this.l.splice(this.l.indexOf(e),1);this.garder();this.retirer(h)}
  appliquer(t){for(const e of this.l){if(!e.c)continue;const[x,z]=this.v.proj.xz(...e.p);if(hypot(x-t.cx,z-t.cz)>1200)continue;for(let i=0;i*6<t.bats.length;i++)if(hypot(t.bats[6*i]+t.cx-x,t.bats[6*i+1]+t.cz-z)<3&&this.bonne(t,i)){try{this.dessiner({t,i},e.c)}catch(x){console.error('maison',x)}break}}}
  /* ---------- pose et retrait ---------- */
  retirer({t,i}){const m=t.mais?.get(i);if(!m)return;t.mais.delete(i);for(const o of m.o){t.g.remove(o);o.geometry.dispose();t.J.splice(t.J.indexOf(o.geometry),1)}for(const[a,k,s]of m.r){a.array.set(s,k);a.addUpdateRange?.(k,s.length);a.needsUpdate=true}for(const[k,s]of m.arb)t.arb.set(s,k);t.bats[6*i+4]=m.top;t.trous=t.trous.filter(q=>!m.trous.includes(q));this.collisions(t);this.v.omP=null}
  // murs de collision de la case : ceux d'origine, moins les ouvertures, plus ceux des maisons réglées
  collisions(t){const L=[...t.mais?.values()||[]];t.murs0??=t.murs;t.ponts0??=t.ponts||[];if(!L.length){t.murs=t.murs0}else{const M=[...t.murs0];for(const m of L){for(const[k,a]of m.coupe)for(let q=0;q<4;q++)M[k+q]=a[q];M.push(...m.murs)}t.murs=Float32Array.from(M)}t.ponts=[...t.ponts0,...L.flatMap(m=>m.ponts)];t.gM=null;const u=t.uTr?.value;if(u)for(let k=0;k<4;k++)u[k].set(...(t.trous[k]||[1e6,1e6,1,0]))}
  dessiner(h,c){this.retirer(h);const{t,i}=h;t.mais??=new Map();t.trous??=[];const v0=t.bi[4*i],v1=t.bi[4*i+1],geo=t.mb.geometry,pos=geo.getAttribute('position'),aW=geo.getAttribute('aW').array,aC=geo.getAttribute('aC').array,m={o:[],r:[],arb:[],murs:[],ponts:[],coupe:[],trou:null,trous:[],top:t.bats[6*i+4]},r=t.r;
    const sauve=(a,k,n)=>m.r.push([a,k,a.array.slice(k,k+n)]),hs=(x,z)=>this.v.h(x+t.cx,z+t.cz)??t.bats[6*i+3];let haut=-1e9;for(let k=v0;k<v1;k++)haut=max(haut,pos.array[3*k+1]);
    // l'ancienne maison est repliée sur un point
    sauve(pos,3*v0,3*(v1-v0));const p0=pos.array.slice(3*v0,3*v0+3);for(let k=v0;k<v1;k++)pos.array.set(p0,3*k);pos.addUpdateRange?.(3*v0,3*(v1-v0));pos.needsUpdate=true;
    const G=new Mes(),B=new Mes(),L=this.murs(h),F=this.facade(h,c.f),etg=min(3,max(1,aW[4*v0])),g0=t.bats[6*i+3];
    // couleurs d'aujourd'hui, gardées tant que rien n'est choisi
    const iv=aW[4*v0+1],pal=this.v.pal?.image.data,cm=teinte(c.m,iv>=100&&pal?[0,1,2].map(k=>(pal[4*(iv-100)+k]/255)**2.2*.56):[.40,.385,.355],.56);let ct=null;for(let k=v0;k<v1&&!ct;k++)if(aW[4*k+3]&8&&aC[4*k+3]>1)ct=[0,1,2].map(q=>cl((aC[4*k+q]/255)**2.2,.02,.62));ct=teinte(c.l,ct||[.42,.42,.41],.62);const mt=aW[4*v0+2],kt=mt===1||mt===2?7:2,ck=teinte(c.k,[.66,.65,.62],.62),BL=[.68,.68,.66],GR=[.30,.31,.32];
    /* terrasse : quel mur, quelle longueur, quelle place */
    const M=t.murs0||t.murs,m0=t.bi[4*i+2],m1=t.bi[4*i+3],pres=[],cx=t.bats[6*i],cz=t.bats[6*i+1];for(let k=0;k<M.length;k+=6)if((k<m0||k>=m1)&&hypot((M[k]+M[k+2])/2-cx,(M[k+1]+M[k+3])/2-cz)<hypot(M[k]-M[k+2],M[k+1]-M[k+3])/2+30)pres.push(k);
    const libre=(w,s0,s1,d)=>{for(let s=s0;s<=s1+.01;s+=max(.3,(s1-s0)/ceil((s1-s0)/.6)))for(const k of pres){const[x,z]=pt(w,s,.05),u=M[k+2]-M[k],v=M[k+3]-M[k+1],D=w.n*v-w.m*u;if(abs(D)<1e-6)continue;const q=((M[k]-x)*v-(M[k+1]-z)*u)/D,e=((M[k]-x)*w.m-(M[k+1]-z)*w.n)/D;if(q>0&&q<d+.25&&e>=0&&e<=1)d=q-.25}return d};
    let W=null,s0=0,s1=0,D=0;if(c.t){if(c.t>2)W=F;else{const g=c.t===1?1:-1;for(const w of L)if((w.n*F.a+w.m*F.b)*g>.7&&(!W||w.l>W.l))W=w}
      if(W){for(const k of c.t>3?[.5]:[1,.75,.5]){D=[2,2.9,4][c.s];s0=0;s1=W.l;if(c.t===1||c.t===5)s1=W.l*k;else if(c.t===2||c.t===4)s0=W.l*(1-k);D=libre(W,s0,s1,D);if(D>=1.5)break}if(D<1.1){W=null;m.serre=1}}else m.serre=1}
    /* niveau du rez-de-chaussée : au-dessus du sol devant la façade et sous la terrasse */
    let ga=-1e9,gt=-1e9;for(let s=0;s<=6;s++)ga=max(ga,hs(...pt(F,F.l*s/6,.3)));if(W)for(let s=0;s<=5;s++)for(const e of[.3,D*.5,D])gt=max(gt,hs(...pt(W,s0+(s1-s0)*s/5,e)));
    const yf=max(ga+.12,min(gt+.1,ga+.7)),top=max(m.top,yf+2.6*etg),he=(top-yf)/etg;t.bats[6*i+4]=top;
    /* murs percés */
    const fen=(w,a,b,y0,y1,vo)=>{const E=-.15,P=(s,y,e)=>{const[x,z]=pt(w,s,e);return[x,y,z]};for(const s of[a,b])G.f([P(s,y0,0),P(s,y1,0),P(s,y1,E),P(s,y0,E)],3,cm);for(const y of[y0,y1])G.f([P(a,y,0),P(b,y,0),P(b,y,E),P(a,y,E)],3,cm);G.f([P(a,y0,E),P(b,y0,E),P(b,y1,E),P(a,y1,E)],1,[.045,.05,.06],[[a,y0-yf],[b,y0-yf],[b,y1-yf],[a,y1-yf]]);
      const q=.055,n=b-a>2.1?4:2;G.b(w,a,b,E,E+.05,y0,y0+q,3,BL);G.b(w,a,b,E,E+.05,y1-q,y1,3,BL);for(let k=0;k<=n;k++){const s=a+(b-a)*k/n;G.b(w,max(a,s-q*(k&&k<n?.8:1)),min(b,s+q*(k&&k<n?.8:1)),E,E+.05,y0,y1,3,BL)}
      if(y0>yf+.3)G.b(w,a-.08,b+.08,-.02,.07,y0-.07,y0,3,[.52,.51,.48]);if(vo>.2){for(const[g,d]of[[a-vo-.03,a-.03],[b+.03,b+vo+.03]])G.b(w,g,d,.015,.055,y0-.03,y1+.03,5,ck)}};
    const porte=(w,a,b,y1)=>{const E=-.12,P=(s,y,e)=>{const[x,z]=pt(w,s,e);return[x,y,z]};for(const s of[a,b])G.f([P(s,yf,0),P(s,y1,0),P(s,y1,E),P(s,yf,E)],3,BL);G.f([P(a,y1,0),P(b,y1,0),P(b,y1,E),P(a,y1,E)],3,BL);G.f([P(a,yf,E),P(b,yf,E),P(b,y1,E),P(a,y1,E)],3,ck);const k=ck.map(x=>x*.72);for(const[y,Y]of[[.18,.92],[1.06,1.92]])G.b(w,a+.14,b-.14,E,E+.02,yf+y,yf+Y,3,k);G.b(w,b-.13,b-.09,E,E+.07,yf+.98,yf+1.10,3,[.45,.43,.38]);G.b(w,a-.06,b+.06,0,.02,yf,y1+.06,3,BL);G.b(w,a,b,E,.12,yf-.06,yf+.01,4,[.36,.35,.33])};
    const largeurVolet=(a,b,gauche,droite)=>min((b-a)/2,(a-gauche)-.05,(droite-b)-.05);
    for(const w of L){const O=[],gg=[hs(...pt(w,0,.2)),hs(...pt(w,w.l,.2))],sol=s=>gg[0]+(gg[1]-gg[0])*s/w.l,yb=min(g0,gg[0],gg[1],yf)-1;const cote=W&&W.o!==F.o,surT=cote&&w.o===W.o,av=w.o===F.o;
      if(av||surT){const n=av?c.n:c.w??2,pp=c.p&&(cote&&c.d?surT:av)&&w.l>1.6,lp=c.p===2?min(2.4,w.l*.4):.95;let D0=null;if(pp){const s=cl([.12,.36,.5,.64,.88][c.q]*w.l,lp/2+.25,w.l-lp/2-.25);D0=[s-lp/2,s+lp/2];O.push([...D0,yf,yf+min(2.12,he-.3),c.p===2?2:1]);if(av)m.porte=s}
        for(let e=0;e<etg;e++){const y=yf+he*e,p=e?null:D0;if(!n)continue;// les fenêtres se partagent la place de chaque côté de la porte
          let ng=n;if(p){const g=p[0],d=w.l-p[1];ng=round(n*g/(g+d));while(ng&&g/ng<1.2)ng--;while(n-ng&&d/(n-ng)<1.2&&ng<n&&g/(ng+1)>=1.2)ng++}
          const Z=p?[[0,p[0],ng],[p[1],w.l,n-ng]]:[[0,w.l,n]];for(const[a,b,k]of Z)for(let j=0;j<k;j++){const pas=(b-a)/k,la=min(1.35,pas*.52);if(la<.45)continue;const s=a+pas*(j+.5);O.push([s-la/2,s+la/2,y+.95,y+min(2.12,he-.35),0,a+pas*j,a+pas*(j+1)])}}}
      else{const n=w.l<2?0:max(1,round(w.l/3.6)),pas=w.l/n;for(let e=0;e<etg;e++)for(let j=0;j<n;j++){const s=pas*(j+.5),y=yf+he*e,la=min(1.1,pas*.5);if(sol(s)<y+.75)O.push([s-la/2,s+la/2,y+.95,y+min(2.12,he-.35),0,pas*j,pas*(j+1)])}}
      const X=[...new Set([0,w.l,...O.flatMap(o=>[o[0],o[1]])])].sort((a,b)=>a-b),Y=[...new Set([yb,top,...O.flatMap(o=>[o[2],o[3]])])].sort((a,b)=>a-b);for(let a=0;a+1<X.length;a++)for(let b=0;b+1<Y.length;b++){const s=(X[a]+X[a+1])/2,y=(Y[b]+Y[b+1])/2;if(O.some(o=>s>o[0]&&s<o[1]&&y>o[2]&&y<o[3]))continue;const q=[[X[a],Y[b]],[X[a+1],Y[b]],[X[a+1],Y[b+1]],[X[a],Y[b+1]]];G.f(q.map(([s,y])=>{const[x,z]=pt(w,s,0);return[x,y,z]}),0,cm,q.map(([s,y])=>[s,y-sol(s)]))}
      for(const o of O)if(o[4]===1)porte(w,o[0],o[1],o[3]);else fen(w,o[0],o[1],o[2],o[3],c.v&&!o[4]?min((o[1]-o[0])/2,o[0]-o[5]-.05,o[6]-o[1]-.05):0)}
    /* toit */
    const p=[];for(const w of L){const[x,z]=pt(w,w.l,0);p.push(x,z)}let rc=c.r?rectangles(p):[];const cr=c.r===3;if(c.r===1||c.r===2)rc=rc.map(k=>(abs(k.u*F.n+k.v*F.m)>.7)===(c.r===2)?k:{x:k.x,z:k.z,u:-k.v,v:k.u,L:k.l,l:k.L});
    if(!rc.length){const V=[];for(let k=0;k<p.length;k+=2)V.push(new T.Vector2(p[k],p[k+1]));for(const q of T.ShapeUtils.triangulateShape(V,[]))G.f(q.map(k=>[V[k].x,top,V[k].y]),0,ct,q.map(k=>[V[k].x,V[k].y+500]));for(const w of L)G.b(w,-.06,w.l+.06,-.16,.06,top-.05,top+.32,0,cm,yf)}
    const pe=r===2?.75:.27;for(const k of rc){const ov=.35,A=k.L/2+ov,l=k.l/2+ov,ye=top-ov*pe,y1=top+k.l/2*pe,cp=cr?max(0,A-l*.95):A,P=(a,b,y)=>[k.x+k.u*a-k.v*b,y,k.z+k.v*a+k.u*b],H=hypot(l,y1-ye);
      for(const g of[-1,1]){for(const d of[0,-.07])G.f([P(-A,g*l,ye+d),P(A,g*l,ye+d),P(cp,0,y1+d),P(-cp,0,y1+d)],d?3:kt,d?BL:ct,[[-A,0],[A,0],[cp,H],[-cp,H]]);const R={x:P(0,g*l,0)[0],z:P(0,g*l,0)[2],a:k.u,b:k.v,n:-k.v*g,m:k.u*g};G.b(R,-A,A,-.02,.09,ye-.13,ye+.01,3,BL);
        if(cr){for(const d of[0,-.07])G.f([P(g*A,-l,ye+d),P(g*A,l,ye+d),P(g*cp,0,y1+d)],d?3:kt,d?BL:ct,[[-l,0],[l,0],[0,H]]);const q=P(g*A,0,0);G.b({x:q[0],z:q[2],a:-k.v,b:k.u,n:k.u*g,m:k.v*g},-l,l,-.02,.09,ye-.13,ye+.01,3,BL)}
        else{const x=g*(k.L/2);G.f([P(x,-k.l/2,top-.02),P(x,k.l/2,top-.02),P(x,0,y1-.06)],0,cm,[[-k.l/2,top-yf],[k.l/2,top-yf],[0,y1-yf]]);for(const e of[-1,1])G.f([P(g*A,e*l,ye-.14),P(g*A,0,y1-.14),P(g*A,0,y1+.03),P(g*A,e*l,ye+.03)],3,BL)}}
      if(kt===2)for(const g of[-1,1])G.f([P(-cp,0,y1+.05),P(cp,0,y1+.05),P(cp,g*.2,y1-.2*pe+.03),P(-cp,g*.2,y1-.2*pe+.03)],3,ct.map(x=>x*.9))}
    /* escalier droit : du haut y vers le sol, dans la direction du repère */
    const marches=(R,la,y,pal=0)=>{const g=e=>hs(...pt(R,0,e));if(y-g(pal+.3)<.16&&!pal)return 0;let n=0;while(n<16&&y-n*.17>g(pal+n*.28+.1)+.19)n++;const Lg=pal+n*.28;if(libre(R,-la/2,la/2,Lg)<Lg-.05)return-1;const dc=[.36,.35,.33];if(pal)G.b(R,-la/2,la/2,0,pal,min(g(0),g(pal))-.5,y,4,dc);for(let k=0;k<n;k++){const e=pal+k*.28;G.b(R,-la/2,la/2,e,e+.28,min(g(e),g(e+.3))-.4,y-(k+1)*.17,4,dc)}const A=pt(R,0,0),C=pt(R,0,pal),E=pt(R,0,Lg+.05);if(pal)m.ponts.push([...A,...C,y,y,la/2]);if(n)m.ponts.push([...C,...E,y,y-n*.17,la/2]);return max(Lg,.01)};
    /* dalle, marches, bord, toit de la terrasse */
    const zones=[];if(W){const y=yf-.03,w=plus(W,s0,0,s1-s0),l=w.l,dc=[.40,.38,.35];let bas=1e9;for(let s=0;s<=5;s++)for(const e of[0,D])bas=min(bas,hs(...pt(w,l*s/5,e)));{const P=(s,y,e)=>{const[x,z]=pt(w,s,e);return[x,y,z]};G.f([P(0,y,0),P(l,y,0),P(l,y,D),P(0,y,D)],4,dc,[[0,0],[l,0],[l,D],[0,D]])}
      G.b(w,.01,l-.01,.01,D-.01,bas-.5,y-.005,0,cm,bas);const A=pt(w,0,D/2),C=pt(w,l,D/2);m.ponts.push([...A,...C,y,y,D/2]);
      // bords : devant, puis les deux côtés ; les marches vont du côté de la rue si la place le permet
      const bord=[{R:plus(w,0,D),l},{R:tourne(w,0,0,-1),l:D},{R:tourne(w,l,D,1),l:D}].map(b=>({...b,R:{...b.R}}));const ordre=c.t===1?[1,0,2]:c.t===2?[2,0,1]:[0,1,2];let fait=false;for(const k of ordre){const b=bord[k],la=min(1.4,b.l-.5);if(la<.7||fait)continue;const libreS=[b.l/2,la/2+.2,b.l-la/2-.2];for(const s of libreS){const v=marches({...b.R,...(([x,z])=>({x,z}))(pt(b.R,s,0))},la,y);if(v>=0){b.trou=[s-la/2,s+la/2];fait=true;if(c.u)this.battant(h,m,B,pt(b.R,s-la/2+.03,-.065),[b.R.a,b.R.b],[-b.R.n,-b.R.m],la-.06,y+.07,.92,GR,false);break}}}
      const mur=(R,a,b,y0,y1)=>{const P=pt(R,a,0),Q=pt(R,b,0);m.murs.push(P[0],P[1],Q[0],Q[1],y0,y1)};
      for(const b of bord){mur(b.R,0,b.l,bas-1,y-.1);const q=b.trou?[[0,b.trou[0]],[b.trou[1],b.l]]:[[0,b.l]];if(c.g)for(const[a,e]of q){if(e-a<.12)continue;mur(b.R,a,e,y,y+.95);if(c.g===2)G.b(b.R,a,e,-.14,0,y,y+.9,0,cm,y-1);else{const C=GR;G.b(b.R,a,e,-.09,-.04,y+.92,y+.97,3,C);G.b(b.R,a,e,-.08,-.05,y+.08,y+.11,3,C);for(const s of[a,e-.05])G.b(b.R,s,s+.05,-.09,-.04,y,y+.95,3,C);const P=(s,y)=>{const[x,z]=pt(b.R,s,-.065);return[x,y,z]};B.f([P(a,y+.1),P(e,y+.1),P(e,y+.93),P(a,y+.93)],6,C,[[0,0],[e-a,0],[e-a,.8],[0,.8]])}}}
      if(c.c){const gab=c.r===0||rc.some(k=>!cr&&abs(k.u*w.n+k.v*w.m)>.7),y0=min(top-(gab?.12:.35*pe+.2),yf+3.1),y1=max(y0-D*.13,yf+2.12),P=(s,y,e)=>{const[x,z]=pt(w,s,e);return[x,y,z]},e1=D+.3,yy=y1-(y0-y1)*.3/D;for(const d of[0,-.06])G.f([P(-.2,y0+d,0),P(l+.2,y0+d,0),P(l+.2,yy+d,e1),P(-.2,yy+d,e1)],d?3:2,d?BL:ct,[[0,0],[l+.4,0],[l+.4,e1],[0,e1]]);G.b(plus(w,0,e1),-.2,l+.2,-.02,.02,yy-.13,yy+.03,3,BL);
        G.b(w,0,l,D-.16,D-.04,y1-.2,y1-.05,3,BL);const n=max(1,round(l/3.2));for(let k=0;k<=n;k++){const s=cl(l*k/n,.08,l-.08);if(bord[0].trou&&s>bord[0].trou[0]-.05&&s<bord[0].trou[1]+.05&&k&&k<n)continue;G.b(w,s-.06,s+.06,D-.16,D-.04,y,y1-.1,3,BL)}}
      zones.push([w,-.3,l+.3,0,D+.4])}
    // petit perron devant la porte
    if(m.porte&&!(W?.o===F.o&&m.porte>s0&&m.porte<s1)){const R=plus(F,m.porte,0),d=yf-hs(...pt(R,0,.9));if(d>.16)marches(R,1.5,yf-.02,d>.4?.9:0)}
    /* arbres plantés dans la terrasse : écartés */
    if(zones.length&&t.ma){const ip=t.ma.geometry.getAttribute('iP');for(let k=0;k<t.arb.length;k+=5){if(!zones.some(([w,a,b,e,f])=>{const x=t.arb[k]-w.x,z=t.arb[k+2]-w.z,s=x*w.a+z*w.b,q=x*w.n+z*w.m;return s>a&&s<b&&q>e&&q<f}))continue;m.arb.push([k,t.arb.slice(k,k+5)]);sauve(ip,k/5*4,4);t.arb[k]=1e6;ip.array[k/5*4]=1e6;ip.addUpdateRange?.(k/5*4,4);ip.needsUpdate=true}t.gA=null}
    this.portail(h,c,m,G,sauve,hs,M);
    const aj=(q,om)=>{if(!q.i.length)return;const x=new T.Mesh(q.geo(),this.mat());x.position.set(t.cx,0,t.cz);x.userData.d=700;const s=x.geometry.boundingSphere;x.userData.c=[s.center.x,s.center.z,s.radius];if(om){x.layers.enable(1);x.userData.om='mur'}t.g.add(x);t.J.push(x.geometry);m.o.push(x)};aj(G,1);aj(B);
    t.mais.set(i,m);this.collisions(t);this.v.omP=null;m.vue={F,yf,top,D:W?D:0};return m}
  /* ---------- portail de la maison : couleur, plein ou à barreaux, et portillon à côté ---------- */
  portail(h,c,m,G,sauve,hs,M){const{t,i}=h,P=t.por;if(!P||!t.mp)return;const x=t.bats[6*i],z=t.bats[6*i+1];let j=-1,b=1e9;for(let k=0;k<P.length;k+=7){const g=hypot(P[k]-x,P[k+1]-z);if(g>45)continue;const a=hypot(P[k+5]-x,P[k+6]-z),s=a<t.bats[6*i+2]+16?a:g+20;if(s<b&&s<45){b=s;j=k}}// un portail déjà réglé avec une autre maison reste à elle
    if([...t.mais.values()].some(x=>x.gate===j))j=-1;m.port=j>=0;if(j<0)return;m.gate=j;
    let v=0;for(let k=0;k<j;k+=7)v+=P[k+4]<1.7?4:8;const n=P[j+4]<1.7?4:8,aK=t.mp.geometry.getAttribute('aK'),q=teinteH(c.e),nx=P[j+2],nz=P[j+3],R={x:P[j],z:P[j+1],a:nz,b:-nx,n:nx,m:nz};// repère vu de la rue : s vers la droite, e vers la rue
    let D=P[j+4]/2,E=null;if(c.z)E=this.elargir(h,m,G,R,D,hs,M,sauve);const O=E||{R,D};
    sauve(aK,4*v,4*n);const cache=c.a===2||!!E;for(let k=v;k<v+n;k++)aK.array.set(cache?[0,0,0,90]:[...q,c.a?255:128],4*k);aK.addUpdateRange?.(4*v,4*n);aK.needsUpdate=true;m.large=2*O.D;
    if(cache){const y=max(...[-1,-.5,0,.5,1].map(k=>hs(...pt(O.R,k*O.D,-.1))))+.05,H=E?1.72:1.6;if(c.a===2)this.coulisse(h,m,G,O.R,O.D,y,H,q,hs,M);else for(const g of[-1,1])this.battant(h,m,null,pt(O.R,g*O.D,0),[-g*O.R.a,-g*O.R.b],[-nx,-nz],O.D-.02,y,H,q,true,c.a?255:128)}
    if(!c.o)return;
    let o=null;for(const g of c.o===1?[-1,1]:[1,-1]){for(let d=O.D+.95;d<O.D+7&&!o;d+=.2){const[X,Z]=pt(R,g*d,0);for(let k=t.mClo;k<M.length;k+=6){const u=M[k+2]-M[k],w=M[k+3]-M[k+1],l=hypot(u,w);if(l<1.3||m.coupe.some(e=>e[0]===k))continue;const s=((X-M[k])*u+(Z-M[k+1])*w)/l,e=abs((X-M[k])*w-(Z-M[k+1])*u)/l;if(e>.9||s<.62||s>l-.62||abs((u*R.a+w*R.b)/l)<.6)continue;o={k,s,l,u:u/l,w:w/l,y:M[k+5]};break}}if(o)break}
    if(!o){m.sansPortillon=1;return}const{k,s,u,w}=o,X=M[k]+u*s,Z=M[k+1]+w*s,y=max(hs(X+nx*.6,Z+nz*.6),hs(X-nx*.6,Z-nz*.6)),L=.5,A=[M[k],M[k+1],X-u*L,Z-w*L],C=[X+u*L,Z+w*L,M[k+2],M[k+3]],y0=M[k+4],y1=M[k+5];m.coupe.push([k,A]);m.murs.push(...C,y0,y1);m.trou=[X,Z,u,w];m.trous.push(m.trou);t.trous.push(m.trou);
    const f={x:X,z:Z,a:u,b:w,n:-w,m:u},H=max(y1+.12,y+1.55),mu=[.30,.29,.27];for(const g of[-1,1]){G.b(f,g>0?L-.02:-L-.2,g>0?L+.2:-L+.02,-.11,.11,y0,H,0,mu,y);G.b(f,g>0?L-.05:-L-.23,g>0?L+.23:-L+.05,-.14,.14,H,H+.06,3,mu)}
    this.battant(h,m,null,[X-u*(L-.03),Z-w*(L-.03)],[u,w],[-nx,-nz],2*L-.06,y+.07,H-y-.16,q,false,c.a?255:128)}
  /* agrandit l'ouverture : les bouts du nouveau portail restent sur les murs de clôture, les anciens piliers disparaissent */
  elargir({t,i},m,G,R,D,hs,M,sauve){const bout=(g,d)=>{let e0=null;const[X,Z]=pt(R,g*d,0);for(let k=t.mClo;k<M.length;k+=6){const u=M[k+2]-M[k],w=M[k+3]-M[k+1],l=hypot(u,w);if(l<.45)continue;const q=u*R.a+w*R.b;if(abs(q)/l<.5)continue;const f=((X-M[k])*R.a+(Z-M[k+1])*R.b)/q;if(f<0||f>1)continue;const e=(M[k]+u*f-X)*R.n+(M[k+1]+w*f-Z)*R.m;if(abs(e)<1.7&&(e0===null||abs(e)<abs(e0)))e0=e}return e0};
    const B={};for(const g of[-1,1])for(let d=2.35;d>D+.4;d-=.1){const e=bout(g,d);if(e!==null){B[g]=[g*d,e];break}}if(!B[1]&&!B[-1])return null;const A=pt(R,...(B[-1]||[-D,0])),C=pt(R,...(B[1]||[D,0])),l=hypot(C[0]-A[0],C[1]-A[1]),a=(C[0]-A[0])/l,b=(C[1]-A[1])/l;let n=-b,o=a;if(n*R.n+o*R.m<0){n=-n;o=-o}const N={x:(A[0]+C[0])/2,z:(A[1]+C[1])/2,a,b,n,m:o},L=l/2;
    // murs coupés dans l'ouverture
    let y0=1e9,y1=-1e9;for(let k=t.mClo;k<M.length;k+=6){const X=M[k]-N.x,Z=M[k+1]-N.z,U=M[k+2]-N.x,W=M[k+3]-N.z,s0=X*a+Z*b,s1=U*a+W*b,e0=X*n+Z*o,e1=U*n+W*o;if(max(s0,s1)<-L||min(s0,s1)>L||min(abs(e0),abs(e1))>.9&&e0*e1>0||max(s0,s1)-min(s0,s1)<.05&&abs(s0)>L-.05)continue;y0=min(y0,M[k+4]);y1=max(y1,M[k+5]);const P=f=>[M[k]+(M[k+2]-M[k])*f,M[k+1]+(M[k+3]-M[k+1])*f],F=s=>(s-s0)/(s1-s0),r=[];if(abs(s1-s0)>.05){const f0=F(s1>s0?-L:L),f1=F(s1>s0?L:-L);if(f0>0)r.push([...P(0),...P(min(1,f0))]);if(f1<1)r.push([...P(max(0,f1)),...P(1)])}m.coupe.push([k,r[0]||[1e6,1e6,1e6+1,1e6]]);if(r[1])m.murs.push(...r[1],M[k+4],M[k+5])}
    const T_=[N.x,N.z,a*.52/(L+.02),b*.52/(L+.02)];m.trous.push(T_);t.trous.push(T_);
    // piliers neufs, et la plaque du numéro suit le sien
    const mu=[.30,.29,.27],Y=[];for(const g of[-1,1]){const y=hs(...pt(N,g*(L+.17),0));Y.push(y);const S0=g*L-(g<0?.36:0),H=y+1.95;G.b(N,S0,S0+.36,-.18,.18,y-.5,H,0,mu,y);G.b(N,S0-.04,S0+.40,-.22,.22,H,H+.07,3,mu);const p=pt(N,g*(L+.18),0),q=[[-.18,-.18],[.18,-.18],[.18,.18],[-.18,.18]].map(([s,e])=>[p[0]+a*s+n*e,p[1]+b*s+o*e]);for(let k=0;k<4;k++)m.murs.push(...q[k],...q[(k+1)%4],y-.5,H)}
    if(t.mn){const ip=t.mn.geometry.getAttribute('iP');for(let k=0;k<ip.count;k++)if([1,-1].some(g=>{const p=pt(R,g*(D+.17),.2);return hypot(ip.array[3*k]-p[0],ip.array[3*k+2]-p[1])<.25})){const g=(ip.array[3*k]-R.x)*R.a+(ip.array[3*k+2]-R.z)*R.b>0?1:-1,p=pt(N,g*(L+.18),.20);sauve(ip,3*k,3);ip.array.set([p[0],Y[g>0?1:0]+1.45,p[1]],3*k);ip.addUpdateRange?.(3*k,3);ip.needsUpdate=true}}
    return{R:N,D:L}}
  /* portail coulissant : un grand panneau de tôle derrière le mur, son rail et son guide */
  coulisse(h,m,G,R,D,y,H,q,hs,M){const{t}=h,l=2*D+.24,e=-.27;let c=0,b=1e9;// il glisse du côté où rien ne gêne
    for(const g of[1,-1]){let n=0;for(let d=D+.4;d<D+l-.1;d+=.4){const[X,Z]=pt(R,g*d,e);for(let k=0;k<M.length;k+=6){if(m.coupe.some(o=>o[0]===k))continue;const u=M[k+2]-M[k],w=M[k+3]-M[k+1],L=u*u+w*w,f=cl(((X-M[k])*u+(Z-M[k+1])*w)/(L||1));if(hypot(X-M[k]-u*f,Z-M[k+1]-w*f)<.09)n++}n+=max(0,hs(X,Z)-y-.05)*4}if(n<b){b=n;c=g}}
    const A=pt(R,-l/2,e),u=[R.a,R.b],th=(atan2(R.b*c,R.a*c)+2*PI)%(2*PI),C=pt(R,0,0),K=round((l-.16)*10)*10+min(th,6.2831),p=[],aU=[],aH=[],k_=[],ix=[],pan=(s0,s1,y0,y1,d,al,f=1)=>{const n=p.length/3;for(const[a,b]of[[0,0],[0,1],[1,1],[1,0]]){const s=s0+(s1-s0)*a;p.push(A[0]+u[0]*s+R.n*d,y0+(y1-y0)*b,A[1]+u[1]*s+R.m*d);aU.push((s1-s0)*a,(y1-y0)*b,s1-s0,y1-y0);aH.push(C[0],C[1],K);k_.push(...q.map(x=>round(x*f)),al)}ix.push(n,n+1,n+2,n,n+2,n+3)};
    for(const d of[.022,-.022])pan(0,l,y,y+H,d,230);for(const d of[.045,-.045]){for(const Y of[[0,.09],[H-.08,H]])pan(0,l,y+Y[0],y+Y[1],d,255,.82);for(const s of[[0,.07],[l-.07,l]])pan(s[0],s[1],y,y+H,d,255,.82)}
    this.feuille(h,m,p,aU,aH,k_,ix,C,l*2+2);
    // rail au sol sur toute la course, poteau de guidage au bout de l'ouverture
    const s0=c>0?-D:-D-l+.1,s1=c>0?D+l-.1:D;for(let s=s0;s<s1-.05;s+=1.2){const a=min(s1,s+1.2),g0=max(hs(...pt(R,s,e)),hs(...pt(R,a,e)));G.b(R,s,a,e-.035,e+.035,min(y-.02,g0)-.25,min(y-.012,max(g0+.02,y-.05)),3,[.16,.16,.17])}
    G.b(R,c*(D+.32)-.03,c*(D+.32)+.03,e-.13,e-.07,y-.4,y+H+.12,3,[.20,.20,.21]);G.b(R,c*(D+.32)-.03,c*(D+.32)+.03,e-.13,e+.10,y+H+.06,y+H+.12,3,[.20,.20,.21]);m.glisse=c}
  /* battant sur un gond : u le long, v vers où il s'ouvre ; B : dessin fixe entrouvert quand la case n'a aucun portail */
  battant(h,m,B,A,u,v,l,y,H,q,grand,al=128){const{t}=h;if(!t.mp){const p=(s,Y)=>[A[0]+v[0]*s,Y,A[1]+v[1]*s];if(B)B.f([p(0,y),p(l,y),p(l,y+H),p(0,y+H)],6,q,[[0,0],[l,0],[l,H],[0,H]]);return}
    if(q[0]<=1&&q[1]<=1)q=q.map(x=>round((x/.62)**(1/2.2)*255));const sens=(v[0]*-u[1]+v[1]*u[0]>0?1:-1)*(grand?1:.5),p=[],aU=[],aH=[],K=[];for(const[e,k]of[[0,0],[0,1],[1,1],[1,0]]){p.push(A[0]+u[0]*l*e,y+H*k,A[1]+u[1]*l*e);aU.push(l*e,H*k,l,H);aH.push(A[0],A[1],sens);K.push(...q,al)}this.feuille(h,m,p,aU,aH,K,[0,1,2,0,2,3],A,l+2)}
  feuille({t},m,p,aU,aH,K,ix,C,r){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aU',new T.Float32BufferAttribute(aU,4));g.setAttribute('aH',new T.Float32BufferAttribute(aH,3));g.setAttribute('aK',new T.BufferAttribute(new Uint8Array(K),4,true));g.setIndex(ix);g.boundingSphere=new T.Sphere(new T.Vector3(C[0],p[1]+1,C[1]),r);const o=new T.Mesh(g,t.mp.material);o.position.set(t.cx,0,t.cz);o.userData.d=200;o.userData.c=[C[0],C[1],r];t.g.add(o);t.J.push(g);m.o.push(o)}
}
