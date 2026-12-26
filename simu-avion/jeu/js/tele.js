// Mode télé : le jeu s'affiche sur la télé sans les touches ; les touches, le menu et les joysticks sont sur le téléphone.
// La télé envoie au téléphone une copie de ses boutons, le téléphone renvoie ce que l'on touche.
import {svg} from './qr.js';
const $=s=>document.querySelector(s),COPIE=['onglets','volet','resume','voler','haut','fcu','cmd','pied','msg','alarme','mini','carte','etape'],ETAT=['menu','hud','charge'],TOUS=[...COPIE,...ETAT];
export function brancher(J){
  document.body.classList.add('tele');const zoom=()=>$('#app').style.setProperty('--z',Math.max(1,innerHeight/520).toFixed(2));zoom();addEventListener('resize',zoom);
  const o=document.createElement('div');o.id='qr';$('#app').append(o);
  let ws=null,infos=null;const M=new Map(); // télécommandes : numéro → dernier signe de vie
  const envoi=(a,m)=>{if(ws?.readyState===1)ws.send(a+'|'+JSON.stringify(m))};
  /* ---- vers le téléphone ---- */
  const sale=new Set(),lire=k=>{const e=$('#'+k);return[k,e.hidden?1:0,e.className,COPIE.includes(k)?e.innerHTML:null]},gaz=()=>['gaz',$('#gaz i').style.top,$('#gazv').textContent];
  for(const k of TOUS)new MutationObserver(()=>sale.add(k)).observe($('#'+k),{attributes:true,attributeFilter:['class','hidden','disabled','style'],...(COPIE.includes(k)?{childList:true,subtree:true,characterData:true}:{})});
  let gz='';setInterval(()=>{if(!M.size)return;const l=[...sale].map(lire);sale.clear();const g=gaz(),s=g.join();if(s!==gz){gz=s;l.push(g)}if(l.length)envoi('*',{d:l})},100);
  const tout=a=>envoi(a,{d:[...TOUS.map(lire),gaz()]});
  /* ---- depuis le téléphone ---- */
  const cible=(r,s)=>{const R=TOUS.includes(r)?$('#'+r):null;if(!R||typeof s!=='string')return null;try{return R.matches(s)?R:R.querySelector(s)}catch{return null}},appui=(e,t)=>e?.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:77}));
  let tenu=null;const lache=()=>{if(tenu){const e=tenu;tenu=null;appui(e.isConnected?e:document.body,'pointerup')}J.lache()};
  const n=x=>Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;let rx=0,ry=0;
  const F={j:([a,b,c])=>J.manche(n(a),n(b),n(c)),g:([y])=>{if(J.enVol()&&y>=0&&y<=1)J.gaz(y)},c:([r,s])=>{const e=cible(r,s);if(e&&!e.disabled)e.click()},b:([r,s])=>{lache();tenu=cible(r,s);appui(tenu,'pointerdown')},h:()=>{if(tenu){const e=tenu;tenu=null;appui(e.isConnected?e:document.body,'pointerup')}},
    i:([r,s,v])=>{const e=cible(r,s);if(!e||e.tagName!=='INPUT')return;if(e.type==='checkbox')e.checked=!!v;else e.value=String(v).slice(0,80);e.dispatchEvent(new Event('input',{bubbles:true}))},r:([x,y])=>{if(Number.isFinite(x+y)){rx+=x;ry+=y}},z:([k])=>{if(k>.3&&k<3)J.zoomer(k)},R:()=>J.recentrer(),f:lache,p:()=>{}};
  (function regard(){requestAnimationFrame(regard);if(Math.abs(rx)+Math.abs(ry)<.1)return;const x=rx*.35,y=ry*.35;rx-=x;ry-=y;J.regarder(x,y)})(); // le réseau arrive par à-coups : on lisse
  /* ---- QR code ---- */
  const relie=()=>{const v=M.size>0;if(v===o.hidden)return;o.hidden=v;if(!v){lache();J.pause()}};
  function dessine(){const i=infos,h=i.local?i.ip[0]:location.hostname;if(!h){o.innerHTML='<div><b class="logo">Plein Ciel</b><h2>La télé n’est pas sur le réseau</h2><p>Connecte-la au Wi-Fi de la maison. Le QR code apparaîtra tout seul.</p></div>';return}const a=`${h}:${i.port}/m`;
    const t=`http://${a}#${i.code}`;if(o._t===t)return;o._t=t;o.innerHTML=`<div><b class="logo">Plein Ciel</b><h2>Ton téléphone est la télécommande</h2><ol><li>Mets le téléphone sur le même Wi-Fi que la télé.</li><li>Ouvre l’appareil photo et vise le QR code.</li><li>Touche le lien qui s’affiche.</li></ol><p class="note">Pas d’appareil photo ? Ouvre ${a} et tape le code <b>${i.code}</b></p></div>${svg(t)}`}
  /* ---- liaison ---- */
  async function relier(){try{infos=await(await fetch('/infos')).json();dessine()}catch{return void setTimeout(relier,1500)}
    ws=new WebSocket(`ws://${location.host}/ws?r=tele`);ws.onclose=()=>{M.clear();relie();setTimeout(relier,1500)};
    ws.onmessage=e=>{const d=e.data;if(d[0]==='+'){M.set(d.slice(1),performance.now());tout(d.slice(1));relie();return}if(d[0]==='-'){M.delete(d.slice(1));lache();relie();return}const i=d.indexOf('|'),a=d.slice(0,i);if(!M.has(a))tout(a);M.set(a,performance.now());relie();let m;try{m=JSON.parse(d.slice(i+1))}catch{return}if(Array.isArray(m)&&Object.hasOwn(F,m[0]))F[m[0]](m.slice(1))}}
  let tic=performance.now();setInterval(()=>{const t=performance.now();if(t-tic>2500)for(const k of M.keys())M.set(k,t);tic=t; // la télé chargeait : le téléphone n'est pas parti pour autant
    for(const[k,x]of M)if(t-x>5000){M.delete(k);lache()}relie();if(ws?.readyState===1)ws.send('');if(infos?.local&&!M.size)fetch('/infos').then(r=>r.json()).then(i=>{infos=i;dessine()}).catch(()=>{})},1000);
  // sur le navigateur d'une télé, le son et le plein écran attendent un appui sur la télécommande de la télé
  if(!/PleinCiel/.test(navigator.userAgent)){const s=document.createElement('p');s.id='ok';s.textContent='Appuie sur OK sur la télécommande de la télé pour le son et le plein écran.';$('#app').append(s);const f=()=>{J.son();document.documentElement.requestFullscreen?.().catch(()=>{});s.remove();removeEventListener('keydown',f);removeEventListener('pointerdown',f)};addEventListener('keydown',f);addEventListener('pointerdown',f)}
  /* ---- son du jeu envoyé au projecteur relié directement (l'application du téléphone le transmet) ---- */
  let relais=null;globalThis.simuSon=async on=>{const s=J.sortie;s.ouvrir();const x=s.x;if(!x)return;
    if(on&&!relais)try{await x.audioWorklet.addModule(new URL('./micro.js',import.meta.url));relais=new AudioWorkletNode(x,'relais',{channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]});relais.connect(x.destination);const w=new Worker(new URL('./envoi.js',import.meta.url)),c=new MessageChannel();relais.port.postMessage(0,[c.port1]);w.postMessage(`ws://${location.host}/son?${Math.round(x.sampleRate)}`,[c.port2])}catch(e){console.log('son du projecteur : '+e);return}
    s.out.disconnect();s.out.connect(on?relais:x.destination)};if(new URLSearchParams(location.search).has('son'))simuSon(true);
  relier()}
