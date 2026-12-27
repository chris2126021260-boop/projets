// Générateur 3D des avions. Repère : x droite, y haut, z arrière ; origine au centre de gravité, dans l'axe du fuselage.
import * as T from '../lib/three.js';
import {LIVREES} from './avions.js';
import {motif} from './motifs.js';
const {PI,sin,cos,sqrt,max,min,abs,floor,round,atan2,tan,pow}=Math, rad=PI/180;
const lerp=(a,b,t)=>a+(b-a)*t, cl=(x,a=0,b=1)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
/* ---------- profils de nez : [s, haut, bas, demi-largeur] en unités de hauteur de fuselage ---------- */
const NEZ={
 A:[[0,-.11,-.11,0],[.04,.0,-.19,.10],[.15,.075,-.275,.195],[.35,.155,-.36,.295],[.58,.232,-.42,.375],[.82,.345,-.457,.425],[1.05,.43,-.48,.458],[1.35,.477,-.494,.483],[1.7,.497,-.5,.497],[2,.5,-.5,.5]],
 B:[[0,-.15,-.15,0],[.04,-.065,-.225,.085],[.2,.03,-.325,.195],[.45,.11,-.41,.31],[.68,.185,-.455,.385],[.86,.325,-.475,.42],[1.05,.42,-.487,.455],[1.4,.48,-.497,.486],[1.8,.5,-.5,.5]],
 W:[[0,-.12,-.12,0],[.04,-.035,-.2,.09],[.2,.065,-.31,.215],[.5,.175,-.415,.345],[.75,.295,-.457,.412],[1,.40,-.482,.453],[1.4,.475,-.496,.486],[1.9,.5,-.5,.5]],
 8:[[0,-.13,-.13,0],[.04,-.03,-.21,.10],[.2,.095,-.32,.225],[.5,.235,-.42,.35],[.8,.345,-.466,.42],[1.2,.437,-.49,.468],[1.7,.488,-.5,.495],[2.1,.5,-.5,.5]],
 7:[[0,-.11,-.11,0],[.04,-.02,-.2,.09],[.22,.095,-.33,.22],[.5,.21,-.42,.335],[.8,.34,-.462,.415],[1.1,.44,-.483,.457],[1.5,.49,-.497,.488],[2,.5,-.5,.5]],
 3:[[0,-.16,-.16,0],[.04,-.075,-.24,.09],[.2,.04,-.345,.215],[.45,.16,-.42,.335],[.7,.285,-.46,.41],[.95,.39,-.484,.453],[1.3,.466,-.497,.487],[1.7,.5,-.5,.5]],
 C:[[0,-.17,-.17,0],[.04,-.08,-.25,.10],[.15,.0,-.33,.19],[.35,.09,-.40,.3],[.52,.17,-.44,.37],[.68,.31,-.465,.42],[.86,.42,-.482,.455],[1.2,.482,-.497,.487],[1.6,.5,-.5,.5]],
 O:[[0,-.02,-.02,0],[.04,.09,-.13,.12],[.15,.19,-.23,.22],[.4,.32,-.36,.35],[.7,.42,-.45,.44],[1.1,.485,-.495,.485],[1.5,.5,-.5,.5]]};
function lit(tab,s,k){ let i=0; while(i<tab.length-2&&s>tab[i+1][0]) i++; const a=tab[i],b=tab[i+1],h=b[0]-a[0]; if(s>=b[0]) return b[k];
  const pente=j=>{const p=tab[max(0,j-1)],q=tab[min(tab.length-1,j+1)];return (q[k]-p[k])/(q[0]-p[0])}; const t=cl((s-a[0])/h);
  if(i===0) return a[k]+(b[k]-a[k])*sqrt(t);           // pointe arrondie
  const m0=pente(i),m1=pente(i+1),t2=t*t,t3=t2*t; return (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*h*m1; }
export function forme(a){ // fonctions géométriques du fuselage
  const H=a.h,W=a.w,L=a.L*.985,tab=NEZ[a.nez],lt=a.cargo?a.L*.42:min(a.L*.36,H*(a.nez==='O'?2.6:3.4)),s0=L-lt,scg=a.cg*a.L;
  const base=s=>{ let t,b,w; const n=s/H;
    if(n<2.2){t=lit(tab,n,1);b=lit(tab,n,2);w=lit(tab,n,3)}else{t=.5;b=-.5;w=.5}
    if(s>s0){const u=cl((s-s0)/lt); if(a.cargo){t=.5-.16*u*u;b=-.5+.76*pow(u,1.35);w=.5*(1-.86*pow(u,1.9))}else{t=.5-.13*u*u;b=-.5+.80*pow(u,1.55);w=.5*(1-.93*pow(u,1.75))}
      const f=u>.97?sqrt(cl((1-u)/.03)):1; const m=(t+b)/2; t=m+(t-m)*f;b=m+(b-m)*f;w*=f;}
    return [t*H,b*H,w*W]; };
  const lobe=s=>{ // second lobe : bosse du 747, soute géante des Beluga et Dreamlifter
    if(a.baleine){const R=a.baleine,d=a.fam==='b747'?a.h*1.25:a.h*1.02,e=ss(d,d+R*1.9,s),f=1-ss(L*.60,L*.93,s); const r=R*(.35+.65*pow(e,.6))*pow(max(f,0),.7); if(e<=0||f<=0) return null; return [min(H*.5+R*.42,lerp(H*.02,H*.5+R*.42,pow(e,.7)))*(.35+.65*f),r]}
    if(a.bosse){const e=ss(H*.42,H*1.6,s),f=1-ss(a.bosse-1,a.bosse+6.5,s); if(e<=0||f<=0) return null; const h=pow(e,.75)*pow(f,.9); return [lerp(H*.0,H*.335,h),lerp(H*.03,H*.37,h)]}
    return null; };
  const rayon=(s,th)=>{ // th=0 en haut, sens horaire vu de l'arrière ; renvoie [x,y]
    const [t,b,w]=base(s),m=(t+b)/2,h=(t-b)/2,sx=sin(th),cy=cos(th); if(h<1e-4||w<1e-4) return [0,m];
    let x=sx*w,y=m+cy*h; if(a.ponts===2||a.haut){const e=.9;x=Math.sign(sx)*pow(abs(sx),e)*w;y=m+Math.sign(cy)*pow(abs(cy),e)*h}
    const l=lobe(s); if(l){const [c,r]=l,q=c-m,px=x,py=y-m,n=Math.hypot(px,py)||1,ux=px/n,uy=py/n,B=uy*q,D=B*B-q*q+r*r; if(D>0){const k=B+sqrt(D); if(k>n) {x=ux*k;y=m+uy*k}}}
    return [x,y]; };
  return {H,W,L,s0,lt,scg,base,lobe,rayon,z:s=>s-scg};
}
/* ---------- outils de géométrie ---------- */
function geo(pos,uv,idx){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(idx)g.setIndex(idx);g.computeVertexNormals();return g}
function propre(g){g=g.index?g:g.clone();for(const k of Object.keys(g.attributes)) if(!['position','normal','uv'].includes(k)) g.deleteAttribute(k); if(!g.attributes.uv) g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2)); if(!g.index){const n=g.attributes.position.count,i=[];for(let k=0;k<n;k++)i.push(k);g.setIndex(i)} return g}
export function fusion(l){l=l.filter(Boolean).map(propre); return l.length===1?l[0]:T.mergeGeometries(l,false)}
const M4=()=>new T.Matrix4(), V3=(x,y,z)=>new T.Vector3(x,y,z);
function miroir(g){g=g.clone();const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){p.setX(i,-p.getX(i));n.setX(i,-n.getX(i))}const k=g.index.array;for(let i=0;i<k.length;i+=3){const t=k[i];k[i]=k[i+2];k[i+2]=t}return g}
const deux=g=>{g=propre(g);return fusion([g,miroir(g)])};
const tr=(g,x,y,z)=>g.translate(x,y,z), cyl=(r1,r2,h,n=14)=>new T.CylinderGeometry(r1,r2,h,n,1);
function barre(p,q,r,n=10,r2=r){const d=q.clone().sub(p),g=cyl(r2,r,d.length(),n);g.applyMatrix4(M4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V3(0,1,0),d.clone().normalize())));const m=p.clone().add(q).multiplyScalar(.5);return tr(g,m.x,m.y,m.z)}
const boite=(x,y,z,a,b,c)=>tr(new T.BoxGeometry(a,b,c),x,y,z);
const tour=(pts,n=28)=>{const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),n);g.rotateX(PI/2);return g}; // axe z
/* ---------- voilures ---------- */
// station : y envergure, s bord d'attaque, c corde, th épaisseur relative, tw vrillage(°), z hauteur
function au(st,y){let i=0;while(i<st.length-2&&y>st[i+1].y)i++;const a=st[i],b=st[i+1],t=cl((y-a.y)/(b.y-a.y||1)),o={};for(const k in a)o[k]=lerp(a[k],b[k],t);return o}
const ep=(x,t)=>5*t*(.2969*sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1036*x*x*x*x), cam=x=>.022*(1-pow(2*x-1,2))*(.6+.6*x);
function pt(o,x,haut,scg,gros=1){const c=o.c,e=ep(x,o.th)*gros,yc=cam(x)*(o.cam??1),X=(x-.35)*c,Y=(yc+(haut?e:-e))*c,w=-o.tw*rad; // vrillage autour de 35 % de la corde
  const zz=X*cos(w)-Y*sin(w)*-1*0-0, yy=Y+X*sin(w); return [o.y,o.z+yy,o.s+.35*c+zz-scg]}
function aile(st,ys,x0,x1,n,scg,{gros=1,ferme=1}={}){ // tronçon entre deux cordes relatives
  const G=[],U=[],I=[]; const bande=(xs,h,inv)=>{const b=G.length/3; ys.forEach((y,j)=>{const o=au(st,y);xs.forEach((x)=>{const p=pt(o,x,h===2?undefined:h,scg,gros);G.push(...p);U.push(y/20,x)})}); const m=xs.length; for(let j=0;j<ys.length-1;j++)for(let i=0;i<m-1;i++){const a=b+j*m+i,c=a+m;inv?I.push(a,a+1,c,a+1,c+1,c):I.push(a,c,a+1,a+1,c,c+1)}};
  const xs=[];for(let i=0;i<=n;i++){const t=i/n;xs.push(x0===0?lerp(0,x1,1-cos(t*PI/2)):lerp(x0,x1,t))}
  bande(xs,true,false);bande(xs,false,true);
  const ligne=(x,inv)=>{const b=G.length/3;ys.forEach(y=>{const o=au(st,y);G.push(...pt(o,x,true,scg,gros),...pt(o,x,false,scg,gros));U.push(0,0,0,0)});for(let j=0;j<ys.length-1;j++){const a=b+2*j;inv?I.push(a,a+1,a+2,a+1,a+3,a+2):I.push(a,a+2,a+1,a+1,a+2,a+3)}};
  if(x1<1)ligne(x1,false); if(x0>0)ligne(x0,true);
  if(ferme)for(const [y,inv] of[[ys[0],true],[ys[ys.length-1],false]]){const b=G.length/3,o=au(st,y);xs.forEach(x=>{G.push(...pt(o,x,true,scg,gros),...pt(o,x,false,scg,gros));U.push(0,0,0,0)});for(let i=0;i<xs.length-1;i++){const a=b+2*i;inv?I.push(a,a+2,a+1,a+1,a+2,a+3):I.push(a,a+1,a+2,a+1,a+3,a+2)}}
  return geo(G,U,I); }
const pas=(a,b,d)=>{const n=max(1,Math.ceil((b-a)/d)),r=[];for(let i=0;i<=n;i++)r.push(a+(b-a)*i/n);return r};
export function planform(a){ // voilure : corde et kink déduits de la surface et de l'envergure
  const f=forme(a),yr=a.haut?0:a.w*.28,ext=a.ail==='r'?.93:a.ail==='F'?.9:1,b=a.b*({s:.955,b:.96,S:.965,c:.96,a:.95,w:.96}[a.ail]??1)*ext;
  const droit=a.fl<10, k=droit?.45:.37, ct=(a.A/a.S)*(droit?.5:.40), cm=a.A/2; // corde au saumon
  const le=tan((a.fl+(droit?.5:3))*rad), te=droit?0:tan(max(0,a.fl-11)*rad);
  // bord de fuite interne presque droit : c(k)=ck, c(0)=cr
  const yk=k*b, ck_=cr=>droit?lerp(cr,ct,k):max(ct*1.25,cr-yk*(le-.07)); let lo=1,hi=30; for(let i=0;i<40;i++){const cr=(lo+hi)/2,ck=ck_(cr),A=(cr+ck)/2*yk+(ck+ct)/2*(b-yk);A<cm?lo=cr:hi=cr}
  const cr=(lo+hi)/2,ck=ck_(cr),mac=a.A/a.S*1.08; let sx=0,A=0;for(let i=0;i<60;i++){const y=(i+.5)/60*b,c=y<yk?lerp(cr,ck,y/yk):lerp(ck,ct,(y-yk)/(b-yk));sx+=(y*le+.25*c)*c;A+=c}
  const s0=f.scg-.02*mac-sx/A, zr=a.haut?a.h*(a.fam==='b52'?.42:.47):-a.h*(a.w>5?.30:.31), dz=tan(a.di*rad);
  const mk=(y,c,th,tw)=>({y,s:s0+y*le,c,th,tw,z:zr+(y-(a.haut?0:yr))*dz,cam:1});
  const st=[mk(0,cr,.145,3.2),mk(yk,ck,.115,1.4),mk(b,ct,.10,-1.2)]; return {st,b,yk,yr,cr,ck,ct,le,mac,s0,zr,dz,f};
}
function bout(a,P){ // dispositifs de bout d'aile, prolongement de la dernière station
  const e=P.st[2],scg=P.f.scg,r=[],B=a.b,ct=e.c; const suite=(l)=>{const st=[{...e}];for(const [dy,ds,c,dz,th] of l)st.push({y:e.y+dy,s:e.s+ds,c,th:th??.09,tw:-1,z:e.z+dz,cam:.6});return st};
  const loft=st=>{ // loft le long d'une courbe quelconque : la normale suit la courbe
    const G=[],U=[],I=[],n=9,m=2*n+1; st.forEach((o,j)=>{const p=st[max(0,j-1)],q=st[min(st.length-1,j+1)],d=atan2(q.z-p.z,q.y-p.y),nx=-sin(d),ny=cos(d);for(let i=0;i<=2*n;i++){const h=i<=n,t=h?1-i/n:(i-n)/n,x=1-cos(t*PI/2),k=(h?1:-1)*ep(x,o.th)*o.c;G.push(o.y+nx*k,o.z+ny*k,o.s+x*o.c-scg);U.push(o.y/20,x)}});
    for(let j=0;j<st.length-1;j++)for(let i=0;i<m-1;i++){const p=j*m+i,c=p+m;I.push(p,p+1,c,p+1,c+1,c)} const b=(st.length-1)*m;for(let i=1;i<m-2;i++)I.push(b,b+i,b+i+1); const g=geo(G,U,I);return g};
  const arc=(R,h,w,sw,cf,ang=78)=>{const l=[];for(let i=1;i<=5;i++){const t=ang*rad*i/5;l.push([R*sin(t),R*sin(t)*.7+ (i/5)*.15*ct,ct*lerp(1,.8,i/5),R*(1-cos(t))])}const u=l[4],t=ang*rad;for(let i=1;i<=3;i++){const v=i/3;l.push([u[0]+cos(t)*h*v,u[1]+sw*h*v,lerp(ct*.8,ct*cf,v),u[3]+sin(t)*h*v])}return suite(l)};
  switch(a.ail){
   case's':r.push(loft(arc(.55,1.75,0,.62,.32)));break; case'b':r.push(loft(arc(.7,a.S>45?2.7:2.0,0,.66,.30)));break; case'c':r.push(loft(arc(.6,1.9,0,.75,.42,62)));break;
   case'w':r.push(loft(arc(.35,1.7,0,.85,.38,66)));break; case'a':r.push(loft(arc(2.1,1.6,0,1.05,.16,80)));break;
   case'S':r.push(loft(arc(.5,2.1,0,.7,.28,72)));r.push(loft(suite([[.35,.5,ct*.62,-.12],[.62,.95,ct*.42,-.55],[.78,1.35,ct*.2,-1.1]])));break;
   case'f':{const h=a.S>70?1.5:a.S>40?.95:.8;for(const q of[1,-1])r.push(loft(suite([[.04,.05*ct,ct*.92,q*.05],[.06,.42*ct,ct*.6,q*h*.55],[.08,.85*ct,ct*.22,q*h]])));break}
   case'r':case'F':{const w=B-e.y,l=[];for(let i=1;i<=6;i++){const v=i/6;l.push([w*v,w*v*(P.le+v*.75),ct*lerp(1,.16,pow(v,1.25)),w*v*P.dz+(a.ail==='r'?.5*v*v:0)])}r.push(loft(suite(l)));break}
   default:{const l=[];l.push([.12,.12*P.le+.06*ct,ct*.86,.01,.06],[.2,.3*ct,ct*.55,.015,.03]);r.push(loft(suite(l)))}}
  return fusion(r);
}
/* ---------- textures ---------- */
const toile=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
function tex(c,srgb=1){const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.generateMipmaps=true;return t}
export function hublots(a){ // rangées [y(m, depuis l'axe), s début, s fin]
  if(!a.pax&&!a.mil&&!a.baleine||a.cargo_||a.baleine||(a.mil&&!['p8'].includes(a.id)))return[]; const L=a.L,H=a.h,d=min(H*1.75,L*.16),e=L-H*(a.arr?3.9:2.15);
  if(a.ponts===2)return[[-.02*H-.35,d,e],[H*.245,d*.95,e-3]]; if(a.fam==='b747')return[[.045*H,d*.85,e],[.045*H+2.62,H*1.72,a.bosse+1.5]]; if(a.fam==='b377')return[[.18*H,d*.7,e+2],[-.30*H,L*.32,L*.44]];
  return[[a.h>5?.07*H:.105*H,d,e]]; }
export function portesDe(a){ // [station, hauteur du centre, largeur, hauteur, pont supérieur]
  const rows=hublots(a),H=a.h,yh=rows[0]?rows[0][0]:.08*H,portes=[];const dp=(s,y,w=1.05,h=1.9,u=0)=>portes.push([s,y,w,h,u]);
  // nombre réel de portes ; près de l'aile, on les place juste devant ou juste derrière (sauf la porte centrale des très longs avions)
  const cinq=/^(a388|a346|b773|b77w|b779)$/.test(a.id)||a.fam==='b747'&&a.L>60,tr4=/^(a321|a21n|a21x|b752)$/.test(a.id),ra=au(planform(a).st,a.w*.5),av=ra.s-2.5,ar=ra.s+ra.c+1.5,hors=s=>s>av&&s<ar?(s-av<ar-s?av:ar):s;
  rows.forEach(([y,s0,s1],r)=>{ if(a.fam==='b377'&&r)return; const n=a.ponts===2&&r?2:cinq?4:a.id==='a310'?2:a.L>50||tr4?3:1; const haut=y-.45; if(a.fam==='b747'&&r)dp(a.bosse-3,haut,1,1.7,1); else for(let i=0;i<=round(n);i++){const s=lerp(s0-1.2,s1+1.2,i/n);dp(r&&i===1?av-4.6:r||i===0||n>1&&n%2===0&&i===n/2?s:hors(s),haut,1.05,1.9,r)}; });
  if(!rows.length)a.baleine?dp(H*1.5,-H*.14):dp(H*1.55,yh-.45);
  if(a.L<50&&rows.length&&!tr4&&a.id!=='a310')for(const d of[0,1.6])dp(a.cg*a.L-1+d,yh-.05,.55,1.05);
  return portes }
// issues de secours, dans le repère de l'avion : portes à toboggan et trappes au-dessus de l'aile
export function posMoteurs(a){if(a.haut)return[];if(a.arr){const f=forme(a),s=f.L-f.lt*.98-a.nl*.25-f.scg,x=a.w*.5+a.nd*.62;return[[x,a.h*.2,s],[-x,a.h*.2,s]]}const st=planform(a).st,b=planform(a).b,scg=forme(a).scg;return a.ey.flatMap(k=>{const y=k*b,o=au(st,y),yE=max(o.z-a.nd*(a.plat?.52:.60)-.32,-a.gh+.42+a.nd/2*(a.plat?.82:1)),z=o.s-a.nl*(a.plat?.80:.70)+.12*o.c-scg;return[y,-y].flatMap(x=>a.jum?[x-a.nd*.56,x+a.nd*.56].map(q=>[q,yE,z]):[[x,yE,z]])})}
export function sorties(a){const f=forme(a),P=planform(a),scg=f.scg,st=P.st,cote=(s,y)=>{let lo=0,hi=PI;for(let i=0;i<22;i++){const m=(lo+hi)/2;f.rayon(s,m)[1]>y?lo=m:hi=m}return f.rayon(s,lo)[0]};const r=au(st,a.w*.5),te=r.s+r.c,portes=[],ailes=[];
  for(const[s,y,w,h,u]of portesDe(a)){const xm=cote(s,y);if(w<.8){ailes.push({x:xm,y,z:s-scg,w,h});continue}if(!u&&!a.haut&&s>r.s-1.6&&s<te+.6&&portes.length){ailes.unshift({x:xm,y,z:s-scg,w,h});continue}const x1=cote(s,y-h/2),x2=cote(s,y+h/2);portes.push({x:xm,xm:(x1+x2)/2*.35+xm*.65,y,z:s-scg,w,h,inc:atan2(x1-x2,h),haut:!!u})}
  const yb=a.w*.5+1.7,b=au(st,yb);for(const p of ailes)p.bf=[yb,b.z+.05*b.c*.2,b.s+b.c*.97-scg];
  return{portes,ailes,surAile:(u,v)=>{const y=lerp(a.w*.55,P.b*.9,u),o=au(st,y);return[y,o.z+.055*o.c,o.s+o.c*v-scg]}}}
// volumes pour marcher autour de l'avion : fuselage [haut, bas, demi-largeur] et dessus de l'aile, à l'abscisse z du repère de l'avion
export function volume(a){const f=forme(a),P=planform(a),sc=f.scg;return{coque:z=>{const s=z+sc;return s<.2||s>f.L?null:f.base(s)},aile:(x,z)=>{const y=abs(x);if(y<a.w*.4||y>P.b*.97)return null;const o=au(P.st,y),u=(z+sc-o.s)/o.c;return u<.01||u>.97?null:o.z+.055*o.c*min(1,u*7)*(u>.45?1-(u-.45)*1.5:1)}}}
function peinture(a,f,liv,Q){ // texture du fuselage : u = s/L, v = angle (0 haut → droite → bas → gauche → 1 haut)
  const W=Q>1?4096:2048,Hh=Q>1?1024:512,[c,x]=toile(W,Hh),[ce,xe]=toile(W/2,Hh/2),L=f.L,px=W/L,C=liv; xe.fillStyle='#000';xe.fillRect(0,0,W,Hh);
  // angle correspondant à une hauteur y sur le flanc droit, à la station s
  const ang=(s,y)=>{let lo=0,hi=PI;for(let i=0;i<22;i++){const m=(lo+hi)/2;f.rayon(s,m)[1]>y?lo=m:hi=m}return lo}; const vy=(s,y)=>ang(s,y)/(2*PI)*Hh, pxv=(s)=>Hh/(PI*(f.W+f.H)); // px par mètre vertical (approx.)
  x.fillStyle=C.f;x.fillRect(0,0,W,Hh);
  const courbe=(fn,s0,s1,n=90)=>{const r=[];for(let i=0;i<=n;i++){const s=lerp(s0,s1,i/n);r.push([s*px,vy(s,fn(s))])}return r};
  const cotes=dessin=>{dessin(false);x.save();x.translate(0,Hh);x.scale(1,-1);dessin(true);x.restore()};
  const poly=p=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath()};
  const H=f.H,rows=hublots(a),yh=rows[0]?rows[0][0]:.08*H,mil=C.n==='Militaire';
  // ventre
  if(!mil){cotes(()=>{const b=courbe(s=>f.base(s)[1]+(H*.17)*(s<L*.62?1:1+2.6*pow((s-L*.62)/(L*.38),1.4)),0,L);poly([...b,[W,Hh/2],[0,Hh/2]]);x.fillStyle=C.v;x.fill()});
  // vague de couleur vers la queue
  if(C.suite!==0)cotes(()=>{const A=courbe(s=>lerp(-.62*H,.66*H,pow(cl((s-L*.60)/(L*.30)),1.25)),L*.60,L*.93);poly([[L*.60*px,Hh/2],...A,[L*.93*px,0],[W,0],[W,Hh/2]]);x.fillStyle=C.q;x.fill();
    const B=courbe(s=>lerp(-.62*H,.66*H,pow(cl((s-L*.575)/(L*.30)),1.25)),L*.575,L*.905),Z=courbe(s=>lerp(-.62*H,.66*H,pow(cl((s-L*.592)/(L*.30)),1.25)),L*.592,L*.922).reverse();poly([...B,...Z]);x.fillStyle=C.r;x.fill()});}
  if(a.gouv){cotes(()=>{x.fillStyle='#f5f6f6';x.fillRect(0,0,W,Hh/2);poly([...courbe(s=>-.03*H,0,L),...courbe(s=>-.13*H,0,L).reverse()]);x.fillStyle='#c9a54a';x.fill();poly([...courbe(s=>-.13*H,0,L),[W,Hh/2],[0,Hh/2]]);x.fillStyle='#8fb9d6';x.fill();poly([[0,0],...courbe(s=>.62*H-(s/H>1.6?(s/H-1.6)*.5*H:0)-.75*H,0,H*2.6),[H*2.9*px,0]]);x.fillStyle='#2c6fa6';x.fill()})}
  // tôles
  x.lineWidth=max(1,Hh/900);x.strokeStyle=C.f==='#10151d'?'rgba(255,255,255,.07)':'rgba(20,30,45,.10)';for(let s=H*1.2;s<L;s+=a.L>45?3.1:2.4){x.beginPath();x.moveTo(s*px,0);x.lineTo(s*px,Hh);x.stroke()}
  for(const v of[.06,.17,.31,.42,.58,.69,.83,.94]){x.beginPath();x.moveTo(H*px,v*Hh);x.lineTo(W*.86,v*Hh);x.stroke()}
  const pv=pxv(),fonce=C.f==='#10151d'?'rgba(255,255,255,.35)':'rgba(25,35,50,.55)';
  // hublots
  const pm=a.fam==='b787'?.6:.535,hw=(a.fam==='b787'?.29:.25)*px,hh=(a.fam==='b787'?.48:.36)*pv; let gr=7;const al=()=>(gr=(gr*16807)%2147483647)/2147483647;
  const portes=portesDe(a);
  cotes(b=>{
   rows.forEach(([y,s0,s1])=>{for(let s=s0;s<s1;s+=pm){if(portes.some(p=>abs(p[0]-s)<p[2]*.72&&abs(p[1]+.45-y)<1.4))continue;const X=s*px,Y=vy(s,y);
     x.fillStyle=mil?'#30363d':'#aeb6bf';x.beginPath();x.roundRect(X-hw*.68,Y-hh*.66,hw*1.36,hh*1.32,hw*.6);x.fill();x.fillStyle='#141a22';x.beginPath();x.roundRect(X-hw/2,Y-hh/2,hw,hh,hw*.45);x.fill();
     if(al()<.72){xe.fillStyle=al()<.5?'#ffdca0':'#fff0cf';const yy=b?Hh-Y:Y;xe.fillRect((X-hw/2)/2,(yy-hh/2)/2,hw/2,hh/2)}}});
   x.strokeStyle=fonce;x.lineWidth=max(1.2,Hh/620);
   portes.forEach(([s,y,w,h])=>{const X=s*px,Y=vy(s,y);x.beginPath();x.roundRect(X-w/2*px,Y-h/2*pv,w*px,h*pv,.18*px);x.stroke();if(h>1.5){x.fillStyle='#141a22';x.beginPath();x.roundRect(X-hw*.45,Y-h*.27*pv,hw*.9,hh*.8,hw*.4);x.fill();x.fillStyle=fonce;x.fillRect(X+w*.2*px,Y,.18*px,.07*pv)}});
   if(!b)for(const s of[L*.27,L*.70]){const w=a.w>5?2.7:1.4,X=s*px,Y=vy(s,-.27*H);x.beginPath();x.roundRect(X-w/2*px,Y-.8*pv,w*px,1.5*pv,.15*px);x.stroke()}
   if(a.cargo_||a.baleine&&0){const X=L*.22*px,Y=vy(L*.22,.12*H);x.beginPath();x.roundRect(X-1.8*px,Y-1.5*pv,3.6*px,3*pv,.2*px);x.stroke()}
   // vitres du poste
   const g=vitres(a,f);g.forEach(q=>{poly(q.map(([s,y])=>[s*px,s<0?0:vy(max(s,.02),y)]));x.fillStyle='#0c1218';x.fill();x.strokeStyle='#59636e';x.lineWidth=max(1.5,.055*px);x.lineJoin='round';x.stroke()});
   if(a.masque){const o=[];g.forEach(q=>q.forEach(p=>o.push(p)));const s0=min(...o.map(p=>p[0])),s1=max(...o.map(p=>p[0]));x.strokeStyle='#0c1218';x.lineWidth=.2*px;x.lineJoin='round';g.forEach(q=>{poly(q.map(([s,y])=>[s*px,vy(s,y)]));x.stroke()})}
  });
  // nom de l'appareil et cocarde ; écrits dans le bon sens des deux côtés
  const ecris=(t,s,y,m,col,g=700)=>{const Y=vy(s,y);x.fillStyle=col;x.textBaseline='middle';x.textAlign='left';const fo=`${g} ${m*pv}px "Helvetica Neue",Arial,sans-serif`; const e=px/pv;
     x.save();x.translate(s*px,Hh-Y);x.scale(e,1);x.scale(1,-1);x.scale(-1,1);x.scale(-1,1);x.font=fo;x.restore();
     x.font=fo; const w=x.measureText(t).width*e;
     x.save();x.translate(s*px+w,Y);x.scale(-e,1);x.fillText(t,0,0);x.restore();          // flanc droit (l'avant est à droite pour l'observateur)
     x.save();x.translate(s*px,Hh-Y);x.scale(e,-1);x.fillText(t,0,0);x.restore(); return w/px};
  const court=a.fam==='b377'?'STRATOCRUISER':a.gouv?'UNITED STATES OF AMERICA':(a.marque==='Boeing'&&/^7/.test(a.nom)?a.nom:a.nom).replace(/ \(.*/,'').toUpperCase();
  if(C.cie){const nom=C.n.toUpperCase(),hy=(a.fam==='b747'?.30:a.ponts===2?.06:.27)*H,s0=a.fam==='b747'?H*2.9:H*(L<36?1.75:2.1);let m=a.ponts===2?1.35:a.baleine?1.9:H*.27;const lm=nom.length*m*.72,mx=L*.40;if(lm>mx)m*=mx/lm;ecris(nom,a.baleine?L*.30:s0,a.baleine?.62*H:hy,m,C.t,800);ecris(court,L*.60,-.17*H,.42,C.t,600)} else if(mil)ecris(court.split(' ')[0],L*.62,.02*H,.55,'#3b4147'); else if(a.baleine)ecris(court,L*.30,.62*H,1.9,C.t); else ecris(court,a.fam==='b747'?H*2.9:H*(a.L<36?1.75:2.1),(a.fam==='b747'?.30:a.ponts===2?.06:.285)*H,a.gouv?.8:a.ponts===2?.95:H*.18,a.gouv?'#1f3552':C.t);
  ecris(a.marque==='Airbus'?'F-W'+a.id.toUpperCase().slice(0,3):'N'+(700+a.an%100)+a.id.toUpperCase().slice(-2),L*.735,(a.arr?-.12:.0)*H+(rows[0]&&!a.arr?-.17*H:0),.42,mil?'#3b4147':C.suite===0||C.q===C.f?C.t:clair(C.q)?'#1c2530':'#ffffff',600);
  // salissures sous le ventre
  const d=x.createLinearGradient(L*.42*px,0,L*.75*px,0);d.addColorStop(0,'rgba(40,40,40,0)');d.addColorStop(.3,'rgba(40,40,40,.10)');d.addColorStop(1,'rgba(40,40,40,0)');x.fillStyle=d;x.fillRect(L*.42*px,Hh*.40,L*.33*px,Hh*.2);
  // (le canvas est lu en v inversé par three : flipY)
  return [tex(c),tex(ce)];
}
const clair=h=>{const c=new T.Color(h);return c.r*.3+c.g*.6+c.b*.1>.45};
export function vitres(a,f){ // polygones [s,y] du flanc droit ; y mesuré depuis l'axe
  const H=f.H,n=a.nez; const y=(s,k)=>k*H; let P;
  if(n==='A')P=[[[.585,.232],[.80,.337],[.86,.21],[.63,.118]],[[.835,.325],[1.08,.33],[1.09,.185],[.89,.20]],[[1.13,.325],[1.30,.30],[1.36,.20],[1.13,.185]]];
  else if(n==='B')P=[[[.70,.205],[.86,.322],[.90,.20],[.735,.115]],[[.89,.318],[1.13,.315],[1.14,.17],[.925,.19]],[[1.17,.312],[1.36,.285],[1.40,.19],[1.17,.17]]];
  else if(n==='W')P=[[[.60,.232],[.80,.32],[.88,.185],[.66,.108]],[[.835,.312],[1.07,.315],[1.10,.165],[.91,.18]],[[1.11,.312],[1.30,.285],[1.36,.185],[1.14,.165]]];
  else if(n==='8')P=[[[.52,.243],[.86,.355],[.99,.20],[.60,.098]],[[.90,.35],[1.20,.33],[1.38,.19],[1.03,.19]]];
  else if(n==='7'){P=[[[.965,.395],[1.09,.50],[1.13,.405],[1.0,.33]],[[1.11,.50],[1.25,.505],[1.27,.39],[1.155,.405]],[[1.28,.505],[1.39,.485],[1.44,.40],[1.295,.39]]];}
  else if(n==='3')P=[[[.60,.235],[.80,.325],[.87,.21],[.65,.125]],[[.83,.318],[1.00,.315],[1.02,.19],[.90,.202]],[[1.03,.312],[1.16,.29],[1.20,.20],[1.04,.186]]];
  else if(n==='C')P=[[[.545,.19],[.68,.305],[.71,.17],[.58,.075]],[[.71,.30],[.88,.31],[.89,.12],[.74,.15]],[[.915,.31],[1.06,.29],[1.08,.13],[.92,.115]]];
  else P=[[[.20,.215],[.42,.325],[.46,.20],[.25,.10]],[[.46,.33],[.68,.34],[.70,.19],[.50,.19]],[[.73,.345],[.95,.34],[.96,.2],[.74,.19]]];
  {const yh=P[0][1][1]; let s=P[0][0][0]; while(s<2&&f.rayon(s*H,0)[1]/H<yh+.012)s+=.01; P[0]=[[P[0][0][0],.95],[max(s,P[0][0][0]+.06),.95],...P[0].slice(1)];} // la vitre avant rejoint l'axe
  return P.map(q=>q.map(([s,k])=>[s*H,k*H])); }
let texRoue,texFan,texAile;
function texturePneu(){if(texRoue)return texRoue;const[c,x]=toile(128,128);x.fillStyle='#15171a';x.fillRect(0,0,128,128);x.fillStyle='#b9bfc6';x.beginPath();x.arc(64,64,34,0,7);x.fill();x.fillStyle='#70777f';for(let i=0;i<9;i++){x.beginPath();x.arc(64+24*cos(i*.698),64+24*sin(i*.698),4.5,0,7);x.fill()}x.fillStyle='#dfe3e7';x.beginPath();x.arc(64,64,12,0,7);x.fill();return texRoue=tex(c)}
function textureAile(){if(texAile)return texAile;const[c,x]=toile(512,512);x.fillStyle='#c9ced4';x.fillRect(0,0,512,512);x.strokeStyle='rgba(40,50,65,.20)';x.lineWidth=2;for(let i=0;i<=512;i+=64){x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.stroke()}for(const y of[60,190,330,370,440]){x.beginPath();x.moveTo(0,y);x.lineTo(512,y);x.stroke()}for(let i=0;i<220;i++){x.fillStyle=`rgba(${i%2?255:60},${i%2?255:70},${i%2?255:80},.035)`;x.fillRect((i*97)%512,(i*53)%512,60,22)}x.fillStyle='#dfe3e7';x.fillRect(0,0,512,26);x.fillRect(0,490,512,22);const t=tex(c);t.wrapS=t.wrapT=T.RepeatWrapping;return texAile=t}
/* ---------- moteurs ---------- */
function reacteur(a,Q){ // axe z, entrée vers -z, origine au centre de l'entrée
  const R=a.nd/2,l=a.nl,g={nac:[],met:[],noir:[]},n=Q>1?40:24, long=a.vieux||a.id==='a342'||a.id==='a343'; const lc=long?l*.93:l*.66;
  const c=a.chev===1; let ex=tour([[R*.88,-.0],[R*.93,.05],[R*.985,.28],[R,.9*l*.3],[R*1.0,lc*.5],[R*(long?.82:.93),lc*.86],[R*(long?.62:.84),lc]],n);
  if(c){const p=ex.attributes.position;for(let i=0;i<p.count;i++)if(abs(p.getZ(i)-lc)<.01){const t=atan2(p.getY(i),p.getX(i));p.setZ(i,lc+.16*R*(abs(((t/PI*n/4)%1+1)%1-.5)*2-.5))}ex.computeVertexNormals()}
  g.nac.push(ex); g.met.push(tour([[R*.80,.56],[R*.792,.3],[R*.815,.12],[R*.83,.05],[R*.88,-.012],[R*.935,.05],[R*.972,.2]],n));               // lèvre
  if(a.plat){for(const q of[...g.nac,...g.met]){const p=q.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),z=p.getZ(i);if(y<-R*.80&&z<l*.5)p.setY(i,-R*.80-(abs(y)-R*.8)*.18)}q.computeVertexNormals()}}
  g.noir.push(tour([[R*.80,.55],[R*.79,1.0],[R*.79,lc*.98],[R*(long?.60:.82),lc]],n)); g.noir[0].index.array.reverse();
  g.noir.push(tour([[R*.28,l*.3],[R*.80,l*.301]],n));
  if(!long)g.met.push(tour([[R*.60,lc*.8],[R*.55,l*.82],[R*.42,l*.93],[R*.40,l*.93]],n)); g.met.push(tour(long?[[R*.42,l*.8],[R*.25,l*.98],[.01,l*1.06]]:[[R*.30,l*.9],[R*.2,l*1.0],[.01,l*1.12]],18));
  // soufflante
  const nb=a.vieux?30:a.nd>3.2?20:a.nd>2.4?20:26,G=[],I=[];for(let i=0;i<nb;i++){const t=i/nb*2*PI;for(let k=0;k<=5;k++){const r=lerp(R*.24,R*.785,k/5),w=lerp(.55,.95,k/5)*2*PI*r/nb*.62,pas=lerp(.35,1.05,k/5),sw=.16*pow(k/5,2)*(a.vieux?0:1);for(const q of[-1,1]){const th=t+q*w/r*.9+sw;G.push(cos(th)*r,sin(th)*r,q*w*(1.5-pas)*.9)}}const b=i*12;for(let k=0;k<5;k++){const p=b+k*2;I.push(p,p+1,p+2,p+1,p+3,p+2)}}
  const fan=geo(G,null,I); const cone=tour([[.005,-R*.36],[R*.07,-R*.31],[R*.15,-R*.18],[R*.215,-R*.02],[R*.25,.08]],20);
  // spirale peinte sur le cône
  const sG=[],sI=[];for(let i=0;i<=24;i++){const t=i/24,th=t*5.2,r=lerp(R*.05,R*.2,t),z=lerp(-R*.335,-R*.06,t);for(const w of[0,.055*R]){sG.push(cos(th)*(r+w)*1.02,sin(th)*(r+w)*1.02,z-.012+(w?.02*R:0))}if(i<24){const p=i*2;sI.push(p,p+2,p+1,p+1,p+2,p+3)}}
  return {nac:fusion(g.nac),met:fusion(g.met),noir:fusion(g.noir),fan,cone,spi:geo(sG,null,sI)}; }
function helice(a){const R=a.pd/2,n=a.prop,G=[],I=[];for(let i=0;i<n;i++){const t=i/n*2*PI,b=G.length/3;for(let k=0;k<=8;k++){const u=k/8,r=lerp(R*.12,R,u),w=(a.prop>6?.16:.13)*R*sin(PI*min(1,.18+u*.8))*.8,sw=a.prop>6?.30*u*u:0,tw=lerp(1.1,.42,u);for(const q of[-1,1]){const d=q*w,th=t+sw;const cx=cos(th)*r-sin(th)*d*sin(1.57-tw),cy=sin(th)*r+cos(th)*d*sin(1.57-tw);G.push(cx,cy,d*cos(1.57-tw)*-1)}}for(let k=0;k<8;k++){const p=b+k*2;I.push(p,p+1,p+2,p+1,p+3,p+2)}}return geo(G,null,I)}
/* ---------- assemblage ---------- */
export function construire(a,{livree=0,qualite=2,simple=false}={}){
  const f=forme(a),P=planform(a),Q=simple?0:qualite,C=a.gouv?{...LIVREES[0],q:'#f5f6f6',r:'#c9a54a'}:typeof livree==='object'?livree:a.mil&&livree===0?LIVREES[7]:LIVREES[livree],scg=f.scg,L=f.L,g=new T.Group(); g.userData.a=a;
  const M=(c,r=.45,m=.05,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o}), mats={
    alu:M('#c9ced4',.38,.35),met:M('#d5dade',.18,.95),noir:M('#0d0f12',.85),gris:M('#8c949c',.5,.5),pneu:M('#17191c',.9),jante:M('#b9bfc6',.35,.7),q:M(C.q,.32,.05),r:M(C.r,.32,.05),chrome:M('#f0f3f5',.08,1),jambe:M('#cfd4d9',.4,.3),nac:M(C.m?'#c3c9cf':C.f==='#5bb8e8'?C.v:C.n==='Nuit'?C.q:C.f,.3,.12),nacq:M(C.q,.3,.1),fan:M('#4a5058',.35,.8,{side:T.DoubleSide}),blanc:M('#eef0f2',.5)};
  const S={}; g.userData.S=S; S.mats=mats; const add=(ge,m,p=g)=>{if(!ge)return null;const o=new T.Mesh(ge,m);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};
  /* fuselage */
  { const ns=simple?22:Q>1?120:72,nt=simple?14:Q>1?56:40,G=[],U=[],I=[]; const st=[];for(let i=0;i<=ns;i++){const t=i/ns;st.push(t<.35?pow(t/.35,1.8)*f.H*2.2:t<.6?lerp(f.H*2.2,f.s0,(t-.35)/.25):lerp(f.s0,L,1-pow(1-(t-.6)/.4,1.25)))}
    if(a.bosse||a.baleine)for(let i=1;i<(simple?8:24);i++)st.push(lerp(f.H*2.2,f.s0,i/(simple?8:24))); st.sort((x,y)=>x-y);
    st.forEach(s=>{for(let j=0;j<=nt;j++){const th=j/nt*2*PI,[x,y]=f.rayon(s,th);G.push(x,y,s-scg);U.push(s/L,1-j/nt)}}); const m=nt+1;for(let i=0;i<st.length-1;i++)for(let j=0;j<nt;j++){const p=i*m+j,c=p+m;I.push(p,c,p+1,p+1,c,c+1)}
    const ge=geo(G,U,I); {const n=ge.attributes.normal;for(let i=0;i<st.length;i++){const p=i*m,q=p+nt;const v=V3(n.getX(p)+n.getX(q),n.getY(p)+n.getY(q),n.getZ(p)+n.getZ(q)).normalize();n.setXYZ(p,v.x,v.y,v.z);n.setXYZ(q,v.x,v.y,v.z)}}
    let mf; if(simple)mf=M(C.f,.4); else{const[t,e]=peinture(a,f,C,Q);mf=M('#fff',C.m?.2:.28,C.m?.7:.06,{map:t,emissiveMap:e,emissive:new T.Color('#fff'),emissiveIntensity:0});S.fuselage=mf;S.liberer=()=>{t.dispose();e.dispose()}} S.corps=add(ge,mf); }
  /* karman : carénage aile-fuselage */
  if(!a.haut){const c=P.cr,g0=new T.SphereGeometry(1,simple?10:28,simple?8:16);g0.scale(a.w*.475,a.h*.20,c*.80);tr(g0,0,-a.h*.385,P.s0+a.w*.25*P.le+c*.55-scg);add(g0,simple?M(C.v,.5):M(C.v,.4,.05))}
  else{const c=P.cr,g0=new T.SphereGeometry(1,simple?10:24,12);g0.scale(a.w*.40,a.h*.13,c*.72);tr(g0,0,a.h*.485,P.s0+c*.5-scg);add(g0,M(C.f,.4));for(const q of[-1,1]){const h=new T.CapsuleGeometry(a.h*.17,a.L*.17,6,14);h.rotateX(PI/2);if(a.fam!=='b52')add(tr(h,q*a.w*.47,-a.h*.33,.05*a.L),M(C.v,.45))}}
  /* ailes */
  const st=P.st,b=P.b,mAile=simple?mats.alu:M('#ffffff',.42,.25,{map:textureAile()}), y0=a.haut?a.w*.2:P.yr;
  S.ailes=[];S.mob={volets:[],ailerons:[],spoilers:[],becs:[],prof:[],dir:[]};
  const yv1=b*.72,xv=.70,xa=.74; // volets jusqu'à 72 %, ailerons au-delà
  const d=simple?99:b/14; const fix=[aile(st,pas(y0,yv1,d),0,simple?1:xv+.03,simple?5:12,scg),aile(st,pas(yv1,b*.95,d),0,simple?1:xa,simple?5:12,scg),aile(st,pas(b*.95,b,d),0,1,simple?5:12,scg),bout(a,P)];
  if(!simple&&!a.vieux)for(const y of(a.S>55?[.2,.33,.46,.59,.70]:[.24,.42,.58,.70]).map(k=>k*b)){const o=au(st,y),e=new T.SphereGeometry(1,10,8);e.scale(.022*a.S*.35+.05,.03*a.S*.3+.06,o.c*.30);tr(e,y,o.z-o.c*.045,o.s+o.c*.86-scg);fix.push(e)} // rails de volets
  const cotes=[1,-1]; const gDemi=fusion(fix);
  for(const q of cotes){const ga=new T.Group();ga.userData.q=q;g.add(ga);S.ailes.push(ga);add(q>0?gDemi:miroir(gDemi),mAile,ga);}
  const mobile=(ge,P0,P1,liste,mat,extra={})=>{ // pièce articulée autour de l'axe P0→P1 (aile droite), dupliquée à gauche
    for(let i=0;i<2;i++){const q=cotes[i];const o=new T.Group(),h=ge.clone().translate(-P0.x,-P0.y,-P0.z);add(q>0?h:miroir(propre(h)),mat,o);o.position.set(q*P0.x,P0.y,P0.z);const ax=P1.clone().sub(P0).normalize();ax.x*=q;if(q<0)ax.multiplyScalar(-1);(extra.parent||S.ailes)[i].add(o);liste.push({o,ax,p0:o.position.clone(),q,...extra})}};
  const Pt=(y,x,h)=>{const o=au(st,y);const p=pt(o,x,h,scg);return V3(...p)};
  if(!simple){
    const vol=[[y0+(a.haut?0:a.w*.24),P.yk*.985],[P.yk*1.015,yv1*.99]];
    for(const[ya,yb]of vol){const ge=aile(st,pas(ya,yb,b/8),xv,1,6,scg,{gros:.97});const c=au(st,(ya+yb)/2).c;mobile(ge,Pt(ya,xv+.04,false),Pt(yb,xv+.04,false),S.mob.volets,mAile,{c})}
    {const ge=aile(st,pas(yv1*1.01,b*.945,b/8),xa+.005,1,5,scg);mobile(ge,Pt(yv1*1.01,xa+.01,true),Pt(b*.945,xa+.01,true),S.mob.ailerons,mAile)}
    // aérofreins : panneaux posés sur l'extrados
    const nsp=a.S>55?6:4;for(let i=0;i<nsp;i++){const ya=lerp(P.yk*.55,yv1*.96,i/nsp),yb=lerp(P.yk*.55,yv1*.96,(i+.93)/nsp),G=[],I=[0,2,1,1,2,3,4,5,6,5,7,6];for(let k=0;k<2;k++)for(const y of[ya,yb])for(const x of[.565,.715]){const p=Pt(y,x,true);G.push(p.x,p.y+(k?.012:.03),p.z)}
      const ge=geo([...G],null,[0,1,2,1,3,2,4,6,5,5,6,7]);mobile(ge,Pt(ya,.565,true),Pt(yb,.565,true),S.mob.spoilers,S.mSp||(S.mSp=M('#b9bfc6',.5,.2,{side:T.DoubleSide})),{i})}
    // becs de bord d'attaque
    if(!a.haut||a.fam==='c17')for(const[ya,yb]of[[P.yr+a.w*.3,(a.ey[0]||.36)*b*.93],[(a.ey[0]||.34)*b*1.07,b*.94]]){const ge=aile(st,pas(ya,yb,b/8),0,.13,7,scg,{gros:1.045});mobile(ge,Pt(ya,.1,false),Pt(yb,.1,false),S.mob.becs,mats.met,{c:au(st,(ya+yb)/2).c})}
  }
  /* empennages */
  const D=a.h,yTop=a.H-a.gh, sf=L-f.lt*(a.ht?.52:.60), hf=yTop-f.base(sf+f.lt*.3)[0]+D*.05; const cb=hf*(a.ht?.95:.88),ct=hf*(a.ht?.72:.36),balF=tan((a.fl<10?18:a.fam==='b52'?38:41)*rad);
  const y00=f.base(sf+cb*.5)[0]-D*.10; const sv=min(sf,L-cb*.94-(a.ht?0:0)); const fin=[{y:0,s:sv,c:cb,th:.11,tw:0,z:0,cam:0},{y:hf+D*.10,s:sv+(hf)*balF,c:ct,th:.09,tw:0,z:0,cam:0}];
  const finM=ge=>{ge.applyMatrix4(M4().set(0,-1,0,0, 1,0,0,y00, 0,0,1,0, 0,0,0,1));return ge}, yf=fin[1].y;
  const mFin=simple?mats.q:(()=>{const[c,x]=toile(512,512);x.fillStyle=C.q;x.fillRect(0,0,512,512);if(C.n==='Militaire'||a.gouv){}else motif(x,C);const t=tex(c);S.tFin=t;return M('#fff',.3,.05,{map:t})})();
  const uvFin=ge=>{const p=ge.attributes.position,u=ge.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,cl((p.getZ(i)+scg-sv)/(cb*1.5)),cl((p.getY(i)-y00)/yf));return ge};
  add(uvFin(fusion([finM(aile(fin,pas(0,yf,simple?99:yf/3),0,simple?1:.7,simple?4:10,scg)),simple?null:finM(aile(fin,[yf*.94,yf],.7,1,3,scg))])),mFin);
  if(!simple){const ge=uvFin(finM(aile(fin,pas(yf*.09,yf*.935,yf/3),.705,1,5,scg)));const A=pt(au(fin,yf*.09),.71,true,scg),B=pt(au(fin,yf*.935),.71,true,scg);const p0=V3(0,y00+A[0],A[2]),p1=V3(0,y00+B[0],B[2]);const o=new T.Group();add(ge.translate(0,-p0.y,-p0.z),mFin,o);o.position.copy(p0);g.add(o);S.mob.dir.push({o,ax:p1.sub(p0).normalize()});
    const ar=geo([.12,y00+D*.08,sv-cb*.42-scg,-.12,y00+D*.08,sv-cb*.42-scg,.14,y00+D*.06,sv+cb*.4-scg,-.14,y00+D*.06,sv+cb*.4-scg,0,y00+hf*.33,sv+hf*.33*balF+.15-scg],null,[0,4,2,1,3,4,0,1,4]);add(ar,mats.q)} // arête dorsale
  const Ah=a.A*(a.ht?.24:.235)/(a.haut&&!a.ht?1:1), bh=sqrt(Ah*4.4)/2, ch=Ah/(2*bh)*1.42, ctv=Ah/(2*bh)*.55, bal=tan(max(6,a.fl+3)*rad), zh=a.ht?y00+yf*.965:D*(a.fam==='b52'?.12:.16), sh=a.ht?fin[1].s+.05*ct:L-ch*1.42-D*.25;
  const hs=[{y:0,s:sh,c:ch,th:.10,tw:0,z:zh,cam:0},{y:bh,s:sh+bh*bal,c:ctv,th:.09,tw:0,z:zh+bh*tan((a.ht?-1:6)*rad),cam:0}]; S.stab=[];
  const y1=a.ht?.05:D*.12,gh=aile(hs,pas(y1,bh,simple?99:bh/3),0,simple?1:.69,simple?4:10,scg),ghb=simple?null:aile(hs,[bh*.95,bh],.69,1,3,scg),gH=fusion([gh,ghb]);
  for(const q of cotes){const o=new T.Group();g.add(o);S.stab.push(o);add(q>0?gH:miroir(gH),simple?mats.alu:mAile,o)}
  if(!simple){const ge=aile(hs,pas(y1+.35,bh*.945,bh/3),.695,1,5,scg);const e=(y)=>V3(...pt(au(hs,y),.70,true,scg));mobile(ge,e(y1+.35),e(bh*.945),S.mob.prof,mAile,{parent:S.stab})}
  if(a.fam==='belugaxl'||a.baleine&&a.c==='A')for(const q of cotes){const v=[{y:0,s:sh+bh*bal*.9,c:ch*.6,th:.08,tw:0,z:0,cam:0},{y:D*.75,s:sh+bh*bal*.9+D*.45,c:ch*.35,th:.08,tw:0,z:0,cam:0}];const e=aile(v,[0,D*.75],0,1,6,scg);e.applyMatrix4(M4().set(0,-1,0,q*bh*.9, 1,0,0,zh-D*.2, 0,0,1,0, 0,0,0,1));add(e,mats.q)}
  /* moteurs */
  S.fans=[];S.moteurs=[];S.inv=[];
  const e0=a.prop?null:reacteur(a,simple?1:Q), pose=(x,y,s,i,parent,pyl)=>{const o=new T.Group();o.position.set(x,y,s-scg);parent.add(o);S.moteurs.push({o,x,y,z:s-scg});
    if(a.prop){const R=a.nd/2;const n=tour([[R*.35,.02],[R*.7,.3],[R*.95,a.nl*.25],[R,a.nl*.5],[R*.75,a.nl*.85],[R*.3,a.nl*1.15]],simple?10:24);add(n,mats.nac,o);const r=new T.Group();r.position.z=-.1;o.add(r);const h=helice(a);add(h,mats.fan2||(mats.fan2=M('#24282d',.5,.2,{side:T.DoubleSide})),r);add(tour([[.01,-a.pd*.12],[a.pd*.05,-a.pd*.08],[a.pd*.075,0],[a.pd*.075,.1]],14),mats.met,r);
      const dq=new T.Mesh(new T.CircleGeometry(a.pd/2,40),new T.MeshBasicMaterial({color:'#2a2d31',transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));dq.position.z=-.1;o.add(dq);S.fans.push({r,dq,s:i%2?1:-1});return}
    add(e0.nac,a.gouv||C.m||C.n==='Militaire'||C.suite===0?mats.nac:mats.nacq,o);add(e0.met,mats.met,o);add(e0.noir,mats.noir,o);const r=new T.Group();r.position.z=min(1.1,a.nl*.2);o.add(r);add(e0.fan,mats.fan,r);add(e0.cone,mats.gris,r);if(!simple)add(e0.spi,mats.blanc,r);S.fans.push({r,s:1});
    if(!simple){const R=a.nd/2,iv=new T.Mesh(tour([[R*1.012,a.nl*.36],[R*1.0,a.nl*.52]],28),mats.noir);iv.visible=false;o.add(iv);S.inv.push(iv)}};
  const pylone=(x,yW,yE,sE,sW,ep_=.16)=>{const h=a.nd*.40;const p=[[sE+a.nl*.14,yE+h*.9],[sW-.1,yW-.05],[sW+a.nl*.42,yW-.12],[sE+a.nl*1.02,yE+h*.55],[sE+a.nl*.55,yE+h*.5]],G=[],I=[];for(const q of[1,-1])p.forEach(([s,y],i)=>G.push(x+q*ep_*(i===0?.25:1),y,s-scg));const n=5;for(let i=1;i<n-1;i++)I.push(0,i,i+1,n,n+i+1,n+i);for(let i=0;i<n;i++){const j=(i+1)%n;I.push(i,n+i,j,j,n+i,n+j)}const e=geo(G,null,I);return e.toNonIndexed()};
  const mP=M(C.m?'#c3c9cf':C.v,.4,.1,{side:T.DoubleSide});
  if(a.arr){const s=L-f.lt*.98-a.nl*.25,y=a.h*.20,x=a.w*.5+a.nd*.62;for(const q of cotes){pose(q*x,y,s,0,g);add(boite(q*(a.w*.5+a.nd*.05),y,s+a.nl*.5-scg,a.nd*.7,.22,a.nl*.6),mP)}
    if(a.ne===3){const y3=f.base(s+1)[0]+a.nd*.42;const o=reacteur({...a,nl:3.4},1);const m=add(fusion([o.nac]),mats.q);m.position.set(0,y3,s+.6-scg);const n=add(o.met,mats.met);n.position.copy(m.position);const k=add(o.noir,mats.noir);k.position.copy(m.position);const t=add(tour([[a.nd*.36,0],[a.nd*.34,1.4],[a.nd*.28,1.5]],20),mats.met);t.position.set(0,f.base(L-1.2)[0]-a.h*.12,L-1.1-scg);S.moteurs.push({x:0,y:y3,z:s-scg});}}
  else a.ey.forEach((k,i)=>{const y=k*b,o=au(st,y),cE=a.nd/2;let yE=a.prop?(a.haut?o.z-a.nd*.35:o.z):o.z-a.nd*(a.plat?.52:.60)-.32, sE=a.prop?o.s-a.nl*.62:o.s-a.nl*(a.plat?.80:.70)+.12*o.c; const sol=-a.gh+.42+cE*(a.plat?.82:1); if(!a.haut)yE=max(yE,sol+(k*b*tan(4*rad)*(a.S>60?.4:.15)));
    for(const q of cotes){const pr=q>0?S.ailes[0]:S.ailes[1]; if(a.jum){for(const d of[-1,1])pose(q*(y+d*a.nd*.56),yE,sE,i,pr)}else pose(q*y,yE,sE,i,pr); if(!a.prop){const e=pylone(q*y,o.z-.012*o.c,yE,sE,o.s+.07*o.c,a.jum?.3:.17);add(e,mP,pr)}}});
  /* détails */
  if(!simple){
    const det=[],y1=f.base(L*.3)[0],y2=f.base(L*.5)[1];for(const[s,h,c]of[[L*.24,.42,.45],[L*.45,.42,.45],[L*.62,.36,.4]]){det.push(boite(0,f.rayon(s,0)[1]+h/2,s-scg,.05,h,c))}det.push(boite(0,y2-.18,L*.36-scg,.05,.36,.42),boite(0,y2-.18,L*.6-scg,.05,.36,.42));
    for(const q of[-1,1])for(const dy of[0,.28]){const s=f.H*.62,th=PI/2+.35+dy*.5,[X,Y]=f.rayon(s,th);det.push(boite(q*(X+.09),Y,s-scg,.2,.04,.05),boite(q*(X+.17),Y,s-scg-.12,.04,.04,.28))}
    add(fusion(det),mats.gris);
    if(!a.arr||a.ne===2)add(tour([[.24*D*.3,-.1],[.2*D*.3,.32],[.13*D*.3,.33]],16).translate(0,(f.base(L-.4)[0]+f.base(L-.4)[1])/2,L-.35-scg),mats.met);
    if(a.pax>120&&a.an>1995){const e=new T.SphereGeometry(1,20,10);e.scale(.55,.28,1.6);add(tr(e,0,f.rayon(L*.56,0)[1]+.02,L*.56-scg),mats.blanc)} // radôme satcom
  }
  if(a.radar){const o=new T.Group();o.position.set(0,f.base(L*.6)[0]+3.4,L*.62-scg);const e=new T.CylinderGeometry(4.55,4.55,1.0,40);const e2=new T.SphereGeometry(4.55,40,10);e2.scale(1,.2,1);add(e2,mats.noir,o);add(new T.BoxGeometry(2.2,1.82,9),mats.blanc,o);g.add(o);S.radar=o;for(const q of[-1,1])add(barre(V3(q*.7,f.base(L*.6)[0]-.2,L*.6-scg),V3(q*.4,f.base(L*.6)[0]+3.1,L*.62-scg),.35,8),mats.gris)}
  if(a.peigne)add(boite(0,f.base(L*.55)[0]+1.5,L*.56-scg,.35,2.8,10.8),mats.gris);
  /* train d'atterrissage */
  S.train=[]; if(!simple||1) train(a,f,P,g,S,mats,M,add,simple);
  /* feux */
  if(!simple){S.feux={};const lum=(c,p,t,pr=g)=>{const s=new T.Sprite(new T.SpriteMaterial({map:halo(),color:c,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.position.copy(p);s.scale.setScalar(t);pr.add(s);return s};const e=st[2],B=V3(b*.995,e.z,e.s+e.c*.3-scg);
    S.feux.nav=[lum('#00ff50',B,1.6,S.ailes[0]),lum('#ff2010',V3(-B.x,B.y,B.z),1.6,S.ailes[1]),lum('#ffffff',V3(0,(f.base(L-.4)[0]+f.base(L-.4)[1])/2,L+.3-scg),1.3)];
    S.feux.strobe=[lum('#ffffff',B.clone().add(V3(0,.1,.2)),5,S.ailes[0]),lum('#ffffff',V3(-B.x,B.y+.1,B.z+.2),5,S.ailes[1])];
    S.feux.beacon=[lum('#ff1808',V3(0,f.rayon(L*.42,0)[1]+.25,L*.42-scg),3),lum('#ff1808',V3(0,f.base(L*.5)[1]-.3,L*.5-scg),3)];
    const R=au(st,a.w*.62);S.feux.ph=[lum('#fff6e0',V3(a.w*.62,R.z+.05,R.s-.2-scg),5),lum('#fff6e0',V3(-a.w*.62,R.z+.05,R.s-.2-scg),5)];}
  S.P=P;S.f=f;S.oeil=oeil(a,f); return g;
}
let _h; export function halo(){if(_h)return _h;const[c,x]=toile(64,64),d=x.createRadialGradient(32,32,0,32,32,32);d.addColorStop(0,'rgba(255,255,255,1)');d.addColorStop(.12,'rgba(255,255,255,.85)');d.addColorStop(.35,'rgba(255,255,255,.18)');d.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=d;x.fillRect(0,0,64,64);return _h=tex(c)}
export function oeil(a,f){const v=vitres(a,f)[0],s=v[1][0]+a.h*.16,y=(v[1][1]+v[2][1])/2+.06;return V3(-min(.53,a.w*.2),y,s-f.scg)}
/* ---------- train ---------- */
function roue(R,l,n=20){const p=new T.LatheGeometry([[R*.56,-l/2],[R*.86,-l/2],[R*.97,-l*.36],[R,-l*.15],[R,l*.15],[R*.97,l*.36],[R*.86,l/2],[R*.56,l/2]].map(q=>new T.Vector2(...q)),n);p.rotateZ(PI/2);return p}
function jante(R,l){const d=[];for(const q of[-1,1]){const c=new T.CircleGeometry(R*.6,18);const u=c.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,.5+(u.getX(i)-.5)*.54,.5+(u.getY(i)-.5)*.54);c.rotateY(q*PI/2);c.translate(q*l*.40,0,0);d.push(c)}return fusion(d)}
function train(a,f,P,g,S,m,M,add,simple){
  const [nj,nr]=a.tr,gros=a.mtow, Rw=cl(.30+.047*sqrt(gros/(nj*nr)*10)*.62,.42,.70), Rn=Rw*(gros>150?.88:.74), sol=-a.gh; const rj=cl(.055*pow(gros,.27),.09,.23);
  const jambe=(x,s,yH,R,axes,ecart,pli,nav,parent=g)=>{ // pivot en (x,yH,s) ; axes : essieux ; ecart entre roues
    const z=s-f.scg,o=new T.Group();o.position.set(x,yH,z);parent.add(o); const h=yH-sol-R, bas=new T.Group();o.add(bas); // bas = partie coulissante (amortisseur)
    add(fusion([barre(V3(0,.1,0),V3(0,-h*.55,0),rj*1.15,simple?6:14),simple?null:barre(V3(0,-h*.12,0),V3(nav?0:-Math.sign(x)*h*.45,h*.02,0),rj*.5,8),simple?null:barre(V3(0,-h*.45,0),V3(0,.0,nav?-h*.6:-h*.42),rj*.45,8),simple?null:barre(V3(0,-h*.18,rj*1.6),V3(0,-h*.5,rj*1.6),rj*.22,6)]),m.jambe,o);
    add(barre(V3(0,-h*.5,0),V3(0,-h,0),rj*.8,simple?6:14),m.chrome,bas);
    if(!simple){const c1=boite(0,-h*.62,rj*1.9,rj*.9,h*.20,rj*.35),c2=boite(0,-h*.82,rj*1.9,rj*.9,h*.20,rj*.35);c1.rotateX(0);add(fusion([c1,c2]),m.jambe,bas);const tu=[];for(const q of[-1,1])tu.push(barre(V3(q*rj*.9,-h*.1,-rj*1.1),V3(q*rj*.9,-h*.95,-rj*.9),.022,5));add(fusion(tu),m.noir,bas)}
    const bog=new T.Group();bog.position.y=-h;bas.add(bog);const pa=R*2.22,dz=i=>(i-(axes-1)/2)*pa,l=R*.72,roues=[];
    const cor=[];if(axes>1)cor.push(barre(V3(0,0,dz(0)-R*.2),V3(0,0,dz(axes-1)+R*.2),rj*.75,10));for(let i=0;i<axes;i++)cor.push(barre(V3(-ecart/2,0,dz(i)),V3(ecart/2,0,dz(i)),rj*.5,8));add(fusion(cor),m.jambe,bog);
    const gp=roue(R,l,simple?10:24),gj=jante(R,l),mj=m.jt||(m.jt=M('#fff',.4,.5,{map:texturePneu()}));const nroues=ecart>2.2?[-1,-.36,.36,1]:[-1,1];
    for(let i=0;i<axes;i++){const e=new T.Group();e.position.z=dz(i);bog.add(e);add(fusion(nroues.map(q=>gp.clone().translate(q*ecart/2,0,0))),m.pneu,e);add(fusion(nroues.map(q=>gj.clone().translate(q*ecart/2,0,0))),mj,e);roues.push(e)}
    // trappes
    const tp=[];if(!simple){const mt=m.tp||(m.tp=M(S.fuselage?'#e8ebee':'#ddd',.4,.05,{side:T.DoubleSide}));mt.color.set(m.nac.color);if(nav){const lt=h*1.1;for(const q of[-1,1]){const d=new T.Group(),yb=f.base(s)[1];const w=R*1.35;d.position.set(q*w,yb+.12,z-lt*.45);add(boite(-q*w/2,-.0,0,w,.05,lt),mt,d);parent.add(d);tp.push({d,q,ax:'z',a:1.75})}}
      else{const q=Math.sign(x)||1,d=new T.Group(),yb=f.base(s)[1]+.02,w=a.w*.24,lt=axes*pa*1.05+.4;if(!a.haut){d.position.set(q*.12,min(yb,-a.h*.335-a.h*.255),z);add(boite(q*w/2,0,0,w,.05,lt),mt,d);parent.add(d);tp.push({d,q:-q,ax:'z',a:1.45,ferme:1})}
        const e=boite(q*rj*2.2,-h*.33,0,.05,h*.55,R*2.1);add(e,mt,o)}}
    const J={o,bas,bog,roues,R,h,x,z,yH,pli,tp,nav,k:0,axes}; S.train.push(J);
    if(nav&&!simple){const s1=new T.Sprite(new T.SpriteMaterial({map:halo(),color:'#fff3d8',transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s1.position.set(0,-h*.35,-rj*3);s1.scale.setScalar(3);o.add(s1);S.taxi=s1;add(tr(new T.SphereGeometry(rj*1.1,10,8),0,-h*.35,-rj*1.6),m.chrome,o)}
    return J; };
  const sn=min(a.h*1.05+.6,a.L*.13)*(a.cargo?1.05:1),yn=f.base(sn)[1]+a.h*.12; jambe(0,sn,yn,Rn,1,Rn*1.35,'x',1);
  const ax=nr/2, sm=f.scg+P.mac*(a.arr?.16:.14)+.25;
  if(nr===3){for(const q of[-1,1])for(const d of[-1,1])jambe(q*a.w*.47,sm+d*1.45,-a.h*.30,Rw,1,Rw*3.4,'c',0)}                                     // C-17
  else if(a.fam==='b52'){for(const d of[-1,1])for(const q of[-1,1]){jambe(q*a.w*.33,sm+d*7.2-(d>0?0:0),-a.h*.34,Rw,1,Rw*1.4,'x',0)}}
  else if(a.haut){for(const q of[-1,1])jambe(q*a.w*.47,sm+.2,-a.h*.28,Rw,ax,Rw*1.5,'c',0)}
  else{const xw=a.S*(a.fam==='b377'?.10:a.S>55?.088:a.arr?.085:.107),o=au(P.st,xw); for(const q of[-1,1])jambe(q*xw,max(sm,0),o.z-.02*o.c,Rw,a.fam==='a380'?2:ax,Rw*(ax>1?1.75:1.35),'z',0);
    if(nj===3)jambe(0,sm+1.2,-a.h*.40,Rw,a.fam==='a340'&&a.id<'a345'?1:2,Rw*1.4,'x',0);
    if(nj===4)for(const q of[-1,1])jambe(q*a.w*.29,sm+(a.fam==='a380'?3.4:3.3),-a.h*.40,Rw,a.fam==='a380'?3:2,Rw*1.7,'x',0);}
  if(a.id==='a380'){} }
export function animer(g,s,dt){ // s : état des systèmes ; appelé à chaque image
  const S=g.userData.S,a=g.userData.a,q=new T.Quaternion(); const rot=(e,ang)=>e.o.quaternion.setFromAxisAngle(e.ax,ang);
  const fv=s.volets; for(const e of S.mob.volets){rot(e,fv*35*rad);e.o.position.copy(e.p0);e.o.position.z+=e.c*(.13*sqrt(max(fv,0)));e.o.position.y-=e.c*.028*fv}
  for(const e of S.mob.becs){const k=cl(fv*3);rot(e,-k*22*rad);e.o.position.copy(e.p0);e.o.position.z-=e.c*.055*k;e.o.position.y-=e.c*.03*k}
  for(const e of S.mob.ailerons)rot(e,(-e.q*s.gauch*22+fv*6)*rad*1); for(const e of S.mob.spoilers){const r=max(0,e.q*s.gauch-.15)*22*(e.i>1?1:.3);rot(e,-max(s.spoil*(s.sol?50:32),r)*rad)}
  for(const e of S.mob.prof)rot(e,-s.prof*24*rad); for(const e of S.mob.dir)e.o.quaternion.setFromAxisAngle(e.ax,s.dir*25*rad);
  S.stab.forEach(o=>{o.rotation.x=0}); const fx=(s.g-1)*(a.haut?.5:1)*(a.fam==='b787'||a.fam==='a350'?1.6:.9)*1.1; S.ailes[0].rotation.z=fx*rad*cl(s.v/60)+cl(s.v/80)*.012;S.ailes[1].rotation.z=-S.ailes[0].rotation.z;
  S.fans.forEach((e,i)=>{const n=s.n1[min(i,s.n1.length-1)]/100;e.r.rotation.z+=e.s*n*dt*(e.dq?55:42);if(e.dq){e.dq.material.opacity=cl(n*1.3)*.22;e.r.visible=true}}); for(const i of S.inv)i.visible=s.inv>.1; if(S.radar)S.radar.rotation.y+=dt*.63;
  const t=s.train; // 0 rentré → 1 sorti
  for(const J of S.train){const pr=ss(.18,.86,t),an=(1-pr); let o=J.o.rotation; o.set(0,0,0); if(J.pli==='x')o.x=-(J.nav?1:1)*an*98*rad*(J.nav?1:-1)*1; else if(J.pli==='z')o.z=-Math.sign(J.x)*an*88*rad; else {o.z=Math.sign(J.x)*an*0;J.o.position.y=J.yH+an*J.h*.9;}
    J.o.visible=t>.12; const c=s.comp?s.comp[J.nav?0:J.x>0?2:J.x<0?1:1]:0; J.k+=(c-J.k)*min(1,dt*14); J.bas.position.y=(s.sol?0:-.22*J.R/.5)+cl(J.k,-.2,.35)*0; if(!s.sol)J.bas.position.y=-.28*(J.h>1.4?1:.6);
    if(J.axes>1)J.bog.rotation.x=s.sol?0:(a.fam==='b767'||a.fam==='b777'?-1:1)*(a.fam==='b777'||a.fam==='a380'||a.fam==='b757'||a.fam==='a350'||a.fam==='a330'||a.fam==='a340'||a.fam==='b787'||a.fam==='b767'?.24:.05)*min(1,pr*pr);
    J.vr=s.sol?s.v/J.R:(J.vr||0)*pow(.55,dt);for(const w of J.roues)w.rotation.x-=J.vr*dt; if(J.nav)J.bas.rotation.y=s.sol?-s.roulette*1.1:0;
    for(const d of J.tp){let v;if(d.ferme)v=t>=1||t<=0?0:ss(0,.16,t)*(1-ss(.88,1,t));else v=ss(.02,.18,t);d.d.rotation.z=d.q*v*d.a}}
  if(S.feux){const n=s.t%1.2,be=s.t%1.05;const F=S.feux,nuit=s.nuit;F.nav.forEach(e=>{e.visible=!!s.feux.nav;e.material.opacity=.35+.65*nuit;e.scale.setScalar(.8+nuit)});F.strobe.forEach(e=>e.visible=!!s.feux.strobe&&(n<.05||n>.13&&n<.18));F.beacon.forEach(e=>e.visible=!!s.feux.beacon&&be<.12);F.ph.forEach(e=>{e.visible=!!s.feux.ph;e.scale.setScalar(2.5+2.5*nuit)});if(S.taxi)S.taxi.visible=!!s.feux.ph&&t>.95;if(S.fuselage)S.fuselage.emissiveIntensity=s.feux.nav?nuit*.95:0}
}
export function simplifier(g){ // un seul maillage coloré par sommet, pour les avions en stationnement
  g.updateMatrixWorld(true);const L=[];g.traverse(o=>{if(!o.isMesh||!o.visible)return;const e=propre(o.geometry.clone()).applyMatrix4(o.matrixWorld);const c=o.material.map?new T.Color('#8d949b'):o.material.color,n=e.attributes.position.count,A=new Float32Array(n*3);for(let i=0;i<n;i++)A.set([c.r,c.g,c.b],i*3);e.setAttribute('color',new T.BufferAttribute(A,3));e.deleteAttribute('uv');L.push(e)});return T.mergeGeometries(L,false)}
export function detruire(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!o.isSprite)o.material.dispose()});const S=g.userData.S;S.liberer?.();S.tFin?.dispose()}
