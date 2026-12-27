// La tête du pilote automatique : un travailleur à part. Il garde une copie du relief et de l'avion, et vole
// des dizaines d'atterrissages en imagination sans jamais ralentir l'image.
import {Vol} from './vol.js';import {Reflexion,Essai} from './penser.js';import {ventA,pisteA,surPisteA,reliefA} from './air.js';
let R=null,tour=0;const h=(x,z)=>reliefA(R.N,x,z);
function avion(d,M){const v=Object.assign(Object.create(Vol.prototype),d),w={cis:0};v.evt=null;v.env={sol:(x,z)=>{const p=surPisteA(R.P,x,z);return p?{h:p.alt,t:'piste'}:{h:h(x,z),t:'champ'}},piste:(x,z)=>pisteA(R.P,x,z),vent:P=>ventA(w,M,M.h0,M.mic,P),get cisaillement(){return w.cis},turb:0,obstacle:null};v.calc();return v}
onmessage=async({data:m})=>{
  if(m.t==='carte'){R=m;return}if(m.t==='stop'){tour++;return}if(!R)return;const moi=++tour,souffle=()=>new Promise(k=>setTimeout(k,0));
  try{const v=avion(m.v,m.M);
    if(m.t==='verifier'){const e=new Essai(v,null,h);while(!e.avancer(30)){await souffle();if(moi!==tour)return}return postMessage({id:m.id,bon:e.bon,raison:e.raison,t:e.t})}
    const r=new Reflexion(v,m.L,h,m.M.vent,m.plan,m.o);while(!r.fini){r.avancer(30);if(!r.fini){await souffle();if(moi!==tour)return}}
    const q=r.res;postMessage({id:m.id,res:q&&{...q,sur:!r.moins||r.moins!==q},vus:r.vus,n:r.n,ms:r.ms,log:m.log?r.log:0})}catch(e){postMessage({id:m.id,res:null,erreur:e.message+' '+(e.stack||'').slice(0,300),vus:0,n:0})}};
