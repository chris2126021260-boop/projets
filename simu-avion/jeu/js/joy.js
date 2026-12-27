// Cadre de l'écran et joysticks : partagés par le jeu et par la télécommande.
const {max,min,abs,sign,hypot}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x;
// toujours en largeur, quitte à tourner la page sur un téléphone tenu droit
export function mesure(app,mobile){const a=innerWidth,b=innerHeight,tourne=mobile&&b>a,LW=tourne?b:a,LH=tourne?a:b;app.style.width=LW+'px';app.style.height=LH+'px';app.style.setProperty('--vw',LW/100+'px');app.style.setProperty('--vh',LH/100+'px');app.classList.toggle('tourne',tourne);app.classList.toggle('portrait',LH>LW);app.classList.toggle('bas',LW>LH&&LH<430);return[tourne,LW,LH]}
// joystick : on pose le pouce dessus ; tant qu'on reste dedans le socle ne bouge pas, au-delà il suit le doigt
export function joystick(el,f,{app,PX,PY,dim,debut}){const b=el.firstElementChild,k=b.querySelector('i');let cx=0,cy=0,bx=0,by=0,id=null; // centre d'origine, décalage du socle
  const bouge=e=>{const[LW,LH]=dim(),R=b.offsetWidth*.42,B=b.offsetWidth/2+4;let dx=PX(e)-cx-bx,dy=PY(e)-cy-by;const n=hypot(dx,dy);if(n>R){const s=(n-R)/n;bx=cl(cx+bx+dx*s,B,LW-B)-cx;by=cl(cy+by+dy*s,B,LH-B)-cy;dx*=R/n;dy*=R/n;b.style.transform=`translate(${bx}px,${by}px)`}
    k.style.transform=`translate(${dx}px,${dy}px)`;const z=v=>{const a=max(0,abs(v)-.08)/.92;return sign(v)*a*(.5+.5*a)};f(z(dx/R),z(dy/R))};
  el.addEventListener('pointerdown',e=>{if(id!==null)return;id=e.pointerId;try{el.setPointerCapture(id)}catch{}debut?.();e.preventDefault();let x=0,y=0;for(let n=b;n&&n!==app;n=n.offsetParent){x+=n.offsetLeft;y+=n.offsetTop}cx=x+b.offsetWidth/2;cy=y+b.offsetHeight/2;bx=by=0;b.classList.add('on');bouge(e)});
  el.addEventListener('pointermove',e=>{if(e.pointerId===id)bouge(e)});
  const fin=e=>{if(e.pointerId!==id)return;id=null;f(0,0);k.style.transform=b.style.transform='';b.classList.remove('on')};el.addEventListener('pointerup',fin);el.addEventListener('pointercancel',fin)}
// manette des gaz : position du doigt de 0 (en haut) à 1 (en bas)
export function levier(el,f,tourne,fin){let id=null;const mv=e=>{const b=el.getBoundingClientRect();f(cl(tourne()?(b.right-e.clientX)/b.width:(e.clientY-b.top)/b.height,.05,.95))};el.addEventListener('pointerdown',e=>{id=e.pointerId;try{el.setPointerCapture(id)}catch{}mv(e);e.preventDefault()});el.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});for(const n of['pointerup','pointercancel'])el.addEventListener(n,e=>{if(e.pointerId===id){id=null;fin?.()}})}
