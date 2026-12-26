// La télécommande : le téléphone montre les boutons du jeu qui tourne sur la télé, et renvoie ce que l'on touche.
import {mesure,joystick,levier} from './joy.js';
const $=s=>document.querySelector(s),app=$('#app'),{hypot,max}=Math;
let tourne=false,LW=0,LH=0;const cadre=()=>{if(tourne&&document.activeElement?.type==='search')return;[tourne,LW,LH]=mesure(app,matchMedia('(pointer:coarse)').matches)};cadre();addEventListener('resize',cadre);
const PX=e=>tourne?e.clientY:e.clientX,PY=e=>tourne?innerWidth-e.clientX:e.clientY;
let ws=null,tele=false,code=location.hash.slice(1).toUpperCase(),infos=null,refus=0,perdu=false;
const dire=(...m)=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))},frappe=()=>navigator.vibrate?.(8);
/* ---------- copie des boutons de la télé : on ne change que ce qui a changé, pour garder le clavier ouvert et la liste en place ---------- */
function accorder(a,b){const A=[...a.childNodes],B=[...b.childNodes];B.forEach((n,i)=>{const o=A[i];if(!o)return void a.append(n);if(o.nodeType!==n.nodeType||o.nodeName!==n.nodeName||o.id!==n.id)return void o.replaceWith(n);if(n.nodeType!==1){if(o.data!==n.data)o.data=n.data;return}
    const v0=o.getAttribute('value'),c0=o.hasAttribute('checked');for(const{name}of[...o.attributes])if(!n.hasAttribute(name))o.removeAttribute(name);for(const{name,value}of n.attributes)if(o.getAttribute(name)!==value)o.setAttribute(name,value);
    if(o.nodeName==='INPUT'&&o!==document.activeElement){if(o.getAttribute('value')!==v0)o.value=o.getAttribute('value')??'';if(o.hasAttribute('checked')!==c0)o.checked=!c0}accorder(o,n)});for(const o of A.slice(B.length))o.remove()}
let gazTenu=false,onglet='';const LIB=new Set(['menu','hud','charge','carte','onglets','volet','resume','voler','haut','fcu','cmd','pied','msg','alarme','mini','etape']);
function recevoir(l){for(const[k,x,y,h]of l){if(k==='gaz'){if(!gazTenu){$('#gaz i').style.top=x;$('#gazv').textContent=y}continue}if(!LIB.has(k))continue;const e=$('#'+k);e.hidden=!!x;if(k!=='voler'||y)e.className=y;if(h!==null&&h!==undefined){const t=document.createElement('template');t.innerHTML=h;accorder(e,t.content)}}
  const o=$('#onglets .on')?.dataset.t;if(o&&o!==onglet){onglet=o;const v=$('#volet');v.scrollTop=0;v.querySelector('.on[data-av]')?.scrollIntoView({block:'center'})}}
// désigne un bouton de la télé par ses attributs
const nom=e=>e.id?'#'+CSS.escape(e.id):e.nodeName.toLowerCase()+[...e.attributes].filter(a=>a.name.startsWith('data-')).map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join('');
const RAC='#menu,#carte,#haut,#fcu,#cmd,#pied,#alarme',touche=e=>{const b=e.target.closest('button,#alarme');return b&&b.closest(RAC)?[b.closest(RAC).id,nom(b),b]:null};
app.addEventListener('click',e=>{const t=touche(e);if(t){dire('c',t[0],t[1]);if(t[2].id==='voler')plein()}});
let tenu=null;app.addEventListener('pointerdown',e=>{const t=touche(e);if(!t)return;frappe();const d=t[2].dataset;if(d.fr!==undefined||d.r!==undefined||t[0]==='pied'){tenu=e.pointerId;try{t[2].setPointerCapture(e.pointerId)}catch{}dire('b',t[0],t[1])}});for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(e.pointerId===tenu){tenu=null;dire('h')}});
app.addEventListener('input',e=>{const t=e.target,r=t.closest('#menu,#carte');if(r)dire('i',r.id,nom(t),t.type==='checkbox'?t.checked:t.value)});
/* ---------- joysticks, gaz, regard ---------- */
const J=[0,0,0];let jv='';const C={app,PX,PY,dim:()=>[LW,LH],debut:frappe};joystick($('#zg'),(x,y)=>{J[0]=x;J[1]=y},C);joystick($('#zd'),x=>{J[2]=x},C);
let g=null,rx=0,ry=0;levier($('#gaz'),y=>{gazTenu=true;g=y;$('#gaz i').style.top=y*100+'%'},()=>tourne,()=>{setTimeout(()=>{gazTenu=false},250)});
(function boucle(){requestAnimationFrame(boucle);const s=J.map(x=>x.toFixed(3)).join();if(s!==jv){jv=s;dire('j',...J)}if(g!==null){dire('g',+g.toFixed(3));g=null}if(rx||ry){dire('r',+rx.toFixed(1),+ry.toFixed(1));rx=ry=0}})();
const P=new Map(),vue=$('#vue');let ec=0,tt=0;const ecart=()=>{const[a,b]=[...P.values()];return max(20,hypot(a.x-b.x,a.y-b.y))};
vue.addEventListener('pointerdown',e=>{if(P.size>1)return;try{vue.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,{x:PX(e),y:PY(e),n:0});if(P.size===2)ec=ecart()});vue.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p)return;const x=PX(e),y=PY(e);if(P.size===1){rx+=x-p.x;ry+=y-p.y}p.n+=hypot(x-p.x,y-p.y);p.x=x;p.y=y;if(P.size===2){const d=ecart();dire('z',ec/d);ec=d;p.n=99}});
for(const n of['pointerup','pointercancel'])vue.addEventListener(n,e=>{const p=P.get(e.pointerId);P.delete(e.pointerId);if(p&&p.n<9&&n==='pointerup'){const t=performance.now();if(t-tt<330)dire('R');tt=t}});
/* ---------- liaison ---------- */
const att=$('#attente'),mot=$('#dit');function etat(){att.hidden=!perdu&&tele&&ws?.readyState===1;if(att.hidden)return;let h;const chez=infos?.local&&infos.partage;
  if(!code)h='<p>Tape le code affiché sur la télé :</p><input type="text" id="code" maxlength="6" autocomplete="off" autocapitalize="characters">';
  else if(refus>2&&!chez)h='<p>La télé ne répond pas.</p><p class="note">Vérifie que le jeu est ouvert sur la télé et que le téléphone est sur le même Wi-Fi, puis scanne à nouveau le QR code.</p>';
  else if(perdu)h='<p>Le projecteur n’est plus relié. Le jeu est en pause.</p><p class="note">Relie-le à nouveau : la partie reprend où tu en étais.</p><button id="ecran" class="p">Choisir l’écran</button> <button id="arret">Revenir au jeu sur le téléphone</button>';
  else if(chez){const a=infos.ip[0];h='<h2>Vidéoprojecteur, ou télé avec partage d’écran</h2><p>Le téléphone fait tourner le jeu : même un appareil peu puissant suffit. Ouvre la recopie d’écran du projecteur (Miracast), puis choisis-le ici. Un câble HDMI marche aussi si ton téléphone sait sortir l’image.</p><button id="ecran" class="p">Choisir l’écran</button> <button id="arret">Revenir au jeu sur le téléphone</button>'+(a?`<h2>Télé avec navigateur Internet</h2><ol><li>Mets la télé sur le même Wi-Fi que ce téléphone.</li><li>Sur la télé, ouvre le navigateur Internet et tape :<b class="adr">${a}:${infos.port}</b></li><li>Le jeu s’ouvre sur la télé, et ici la télécommande apparaît.</li></ol><p class="note">Télé Android, Google TV ou Fire TV : c’est bien mieux avec l’application. Tape ${a}:${infos.port}/appli dans le navigateur ou dans « Downloader » pour l’installer sur la télé. Ouvre-la ensuite et scanne son QR code.</p>`:'')}
  else h='<p>Connexion à la télé…</p>';if(mot._h!==h)mot.innerHTML=mot._h=h}
mot.addEventListener('input',e=>{const v=e.target.value.trim().toUpperCase();if(v.length===6){code=v;e.target.blur();relier();etat()}});mot.addEventListener('click',e=>{if(e.target.id==='arret')location.href='/quitter';if(e.target.id==='ecran')location.href='/ecran'});
async function relier(){clearTimeout(relier.t);if(!code||ws&&ws.readyState<2)return;ws=new WebSocket(`ws://${location.host}/ws?r=m&c=${encodeURIComponent(code)}`);ws.onopen=()=>{refus=0;jv='';etat()};ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if('tele'in m){tele=!!m.tele;etat()}if(m.d)recevoir(m.d)};ws.onclose=()=>{tele=false;refus++;etat();relier.t=setTimeout(relier,1200)}}
setInterval(()=>{if(!document.hidden)dire('p');if(infos?.local&&att.hidden===false)fetch('/infos').then(r=>r.json()).then(i=>{infos=i;etat()}).catch(()=>{})},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)dire('f');else relier()});addEventListener('pagehide',()=>dire('f'));
// plein écran et écran couché : le navigateur ne le permet qu'après un appui
async function plein(){if(/PleinCiel/.test(navigator.userAgent)||document.fullscreenElement)return;try{await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation.lock('landscape')}catch{}}addEventListener('click',plein,{once:true});
globalThis.simuEcran=on=>{perdu=!on;etat()};globalThis.simuRetour=()=>{if(!$('#hud').hidden&&att.hidden){dire('c','haut','#b-pause');return true}return false};
try{infos=await(await fetch('/infos')).json();code||=infos.local?infos.code||'':''}catch{}etat();relier();
