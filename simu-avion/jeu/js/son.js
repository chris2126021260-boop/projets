// Tout le son : moteurs et vent synthétisés, voix enregistrées, alarmes du poste.
const {min,max,abs,pow,random,PI}=Math,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export class Son{
  constructor(){this.vol=.8;this.volA=1;this.voixT={};this.fin=0;this.pret=false}
  ouvrir(){ if(this.x){this.x.resume?.();return} const X=globalThis.AudioContext||globalThis.webkitAudioContext;if(!X)return;const x=this.x=new X({latencyHint:'interactive'});this.out=x.createGain();this.out.connect(x.destination);
    // deux circuits : l'ambiance (moteurs, vent), qui s'efface quand une alarme parle, et les alarmes, toujours devant
    this.m=x.createGain();this.m.gain.value=.5*this.vol;const c=x.createDynamicsCompressor();c.threshold.value=-20;c.ratio.value=6;this.m.connect(c);c.connect(this.out);
    this.a=x.createGain();this.a.gain.value=this.volA;const li=x.createDynamicsCompressor();li.threshold.value=-4;li.knee.value=2;li.ratio.value=20;li.attack.value=.002;li.release.value=.08;this.a.connect(li);li.connect(this.out);this.pr=0;
    // iPhone : jouer même quand le bouton silencieux est actif
    try{if(navigator.audioSession)navigator.audioSession.type='playback';else if(/iPhone|iPad/.test(navigator.userAgent)){const w=new Uint8Array(844);w.set([82,73,70,70,68,3,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,64,31,0,0,64,31,0,0,1,0,8,0,100,97,116,97,32,3,0,0]);w.fill(128,44);const e=this.mu=new Audio('data:audio/wav;base64,'+btoa(String.fromCharCode(...w)));e.loop=true;e.play().catch(()=>{})}}catch{}
    const n=x.sampleRate*4,b=x.createBuffer(1,n,x.sampleRate),d=b.getChannelData(0);let p=0;for(let i=0;i<n;i++){const w=random()*2-1;p=.985*p+.15*w;d[i]=w*.45+p*.5}for(let i=0;i<4000;i++){const k=i/4000;d[i]=d[i]*k+d[n-4000+i]*(1-k)}this.br=b;
    const src=(rate=1)=>{const s=x.createBufferSource();s.buffer=b;s.loop=true;s.loopEnd=(n-4000)/x.sampleRate;s.playbackRate.value=rate;s.start(0,random()*3);return s},fil=(t,f,q=.7)=>{const g=x.createBiquadFilter();g.type=t;g.frequency.value=f;g.Q.value=q;return g},gain=(v=0)=>{const g=x.createGain();g.gain.value=v;return g},ch=(...l)=>{for(let i=0;i<l.length-1;i++)l[i].connect(l[i+1]);return l[l.length-1]};
    this.ext=fil('lowpass',18000);const amb=this.amb=gain(1);this.ext.connect(amb);amb.connect(this.m);
    this.gr={f:fil('lowpass',200),g:gain()};ch(src(.6),this.gr.f,this.gr.g,this.ext);this.so={f:fil('bandpass',900,.6),g:gain()};ch(src(1.1),this.so.f,this.so.g,this.ext);
    const osc=(t)=>{const o=x.createOscillator();o.type=t;o.start();return o};this.si=[['sine',1],['sine',1.51],['triangle',.503]].map(([t,k])=>{const o=osc(t),g=gain();ch(o,g,this.ext);return{o,g,k}});this.bz={o:osc('sawtooth'),f:fil('lowpass',900),g:gain()};ch(this.bz.o,this.bz.f,this.bz.g,this.ext);this.he={o:osc('sawtooth'),f:fil('lowpass',420),g:gain()};ch(this.he.o,this.he.f,this.he.g,this.ext);
    this.ve={f:fil('bandpass',600,.4),g:gain()};ch(src(1.3),this.ve.f,this.ve.g,this.m);this.ro={f:fil('lowpass',150),g:gain()};ch(src(.5),this.ro.f,this.ro.g,this.m);this.tr={f:fil('lowpass',420),g:gain()};ch(src(.8),this.tr.f,this.tr.g,this.m);this.pl={f:fil('highpass',2500),g:gain()};ch(src(1.4),this.pl.f,this.pl.g,this.m);
    this.hy={o:osc('sawtooth'),f:fil('bandpass',420,3),g:gain()};this.hy.o.frequency.value=205;ch(this.hy.o,this.hy.f,this.hy.g,this.m);
    this.sh={o:osc('square'),f:fil('lowpass',260),g:gain(),l:osc('square'),lg:gain(0)};this.sh.o.frequency.value=62;this.sh.l.frequency.value=21;const sg=gain(0);ch(this.sh.o,this.sh.f,sg,this.sh.g,this.a);this.sh.l.connect(this.sh.lg);this.sh.lg.gain.value=.5;this.sh.lg.connect(sg.gain);
    this.hp=fil('highpass',260);this.pk=fil('peaking',2100,.9);this.pk.gain.value=5;this.gv=gain(1.15);ch(this.hp,this.pk,this.gv,this.a);this.gain=gain;this.fil=fil;this.ch=ch;this.src=src; }
  async voix(c){this.c=c;if(!this.x||this.voixT[c])return;const r=this.voixT[c]={};for(const k of[c,'P']){if(k==='P'&&this.voixT.P)continue;const j=await(await fetch(new URL(`../donnees/voix${k}.json`,import.meta.url))).json();const o=k==='P'?(this.voixT.P={}):r;for(const e in j){try{const s=atob(j[e].split(',').pop()),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);o[e]=this.renforce(await this.x.decodeAudioData(u.buffer))}catch{}}}
    try{r.terrainpu=this.suite(r.terrainahead,r.pullup);for(const k of['stall','sinkrate','terrain','dontsink'])r[k]=this.suite(r[k],r[k])}catch{}}
  // plusieurs messages réels se composent de mots répétés : « SINK RATE, SINK RATE », « TERRAIN AHEAD, PULL UP »
  suite(...l){const x=this.x,r=l[0].sampleRate,bl=.09*r|0,out=x.createBuffer(1,l.reduce((s,b)=>s+b.length+bl,0),r),d=out.getChannelData(0);let i=0;for(const b of l){d.set(b.getChannelData(0),i);i+=b.length+bl}return out}
  renforce(b){const d=b.getChannelData(0);let q=0,n=0;for(const v of d)if(abs(v)>.02){q+=v*v;n++}const k=.30/(Math.sqrt(q/max(n,1))+1e-4);for(let i=0;i<d.length;i++)d[i]=Math.tanh(d[i]*k);return b} // même force pour toutes les voix
  joue(b,vers,g=1){if(!b||!this.x)return 0;const s=this.x.createBufferSource(),k=this.gain(g);s.buffer=b;s.connect(k);k.connect(vers||this.m);s.start();return s}
  dire(k){const b=this.voixT[this.c]?.[k];if(!b||!this.x)return false;const t=this.x.currentTime;if(t<this.fin){if(!/stall|pullup|terrainpu|minimum|^\d+$/.test(k)||this.enc===k)return false;try{this.vs?.stop()}catch{}}this.vs=this.joue(b,this.hp);this.enc=k;this.fin=t+b.duration*.96;return true}
  libre(){return !this.x||this.x.currentTime>=this.fin}
  cabine(k){const b=this.voixT.P?.[k];if(!b||!this.x)return;this.carillon([620,494],.35,.12);setTimeout(()=>this.joue(b,this.a,.7),900)}
  bip(f,t0,d,g=.15,ty='sine',f2){const x=this.x;if(!x)return;const o=x.createOscillator(),k=this.gain(0),t=x.currentTime+t0;o.type=ty;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.linearRampToValueAtTime(f2,t+d);k.gain.setValueAtTime(0,t);k.gain.linearRampToValueAtTime(g*=4,t+.006);k.gain.setValueAtTime(g,t+d*.75);k.gain.linearRampToValueAtTime(0,t+d);o.connect(k);k.connect(this.a);o.start(t);o.stop(t+d+.02)}
  carillon(l,d=.3,g=.15){l.forEach((f,i)=>{const x=this.x;if(!x)return;const o=x.createOscillator(),k=this.gain(0),t=x.currentTime+i*d*1.1;o.frequency.value=f;k.gain.setValueAtTime(g*2.4,t);k.gain.exponentialRampToValueAtTime(.001,t+d*2.6);o.connect(k);k.connect(this.a);o.start(t);o.stop(t+d*3)})}
  clic(){this.bip(1900,0,.012,.03,'square')}
  debranche(){if(this.c==='A'){[784,1047,784,1047,1319].forEach((f,i)=>this.bip(f,i*.09,.085,.13,'triangle'))}else for(let i=0;i<4;i++)this.bip(560,i*.26,.24,.13,'sawtooth',1150)}
  choc(f){if(!this.x)return;const x=this.x,s=this.src(.45),g=this.gain(0),l=this.fil('lowpass',130+f*60),t=x.currentTime;g.gain.setValueAtTime(cl(.25+f*.35,0,2),t);g.gain.exponentialRampToValueAtTime(.001,t+.5+f*.15);this.ch(s,l,g,this.m);s.stop(t+1.4)}
  plouf(f){if(!this.x)return;const x=this.x,t=x.currentTime;for(const[ty,fr,g0,d]of[['lowpass',700,1.5,1.6],['highpass',1800,.5,2.2]]){const s=this.src(.9),l=this.fil(ty,fr),g=this.gain(0);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(g0*f,t+.06);g.gain.exponentialRampToValueAtTime(.001,t+d*Math.min(1,.4+f));this.ch(s,l,g,this.m);s.stop(t+d+.2)}}
  pas(eau,f=1){if(!this.x)return;const x=this.x,t=x.currentTime,s=this.src(eau?1.1:.7+Math.random()*.3),l=this.fil(eau?'bandpass':'lowpass',eau?900:620+Math.random()*300),g=this.gain(0),d=eau?.35:.09;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime((eau?.5:.75)*f,t+(eau?.08:.008));g.gain.exponentialRampToValueAtTime(.001,t+d);this.ch(s,l,g,this.m);s.stop(t+d+.05)}
  crisse(){if(!this.x)return;const x=this.x,t=x.currentTime,s=this.src(1.6),f=this.fil('bandpass',2300,7),g=this.gain(0);f.frequency.setValueAtTime(2700,t);f.frequency.exponentialRampToValueAtTime(1500,t+.35);g.gain.setValueAtTime(.9,t);g.gain.exponentialRampToValueAtTime(.001,t+.42);this.ch(s,f,g,this.m);s.stop(t+.6)}
  explose(){if(!this.x)return;const x=this.x,t=x.currentTime,s=this.src(.4),f=this.fil('lowpass',900),g=this.gain(0);f.frequency.exponentialRampToValueAtTime(60,t+2.5);g.gain.setValueAtTime(2.6,t);g.gain.exponentialRampToValueAtTime(.001,t+3.2);this.ch(s,f,g,this.m);s.stop(t+3.4)}
  muet(o){if(this.out){this.out.gain.setTargetAtTime(o?0:1,this.x.currentTime,.05);this.a.gain.value=this.volA;this.m.gain.value=.5*this.vol}}
  reveil(){if(this.x&&this.x.state!=='running')this.x.resume?.();if(this.mu?.paused)this.mu.play().catch(()=>{})}
  // sonneries. Airbus : carillon répété (CRC), carillon simple, charge de cavalerie, accord d'altitude, grillon
  crcA(){[0,.17,.34].forEach((t,i)=>{for(const[f,g]of[[1046,.11],[2093,.04],[1318,.05]])this.note(f,t,.3,g)})}
  simple(){for(const[f,g]of[[1046,.16],[2093,.05]])this.note(f,0,.9,g)}
  accordAlt(){if(this.c==='A')for(const f of[523,659,784])this.bip(f,0,1.4,.055,'triangle');else this.note(784,0,.9,.16)}
  grillon(){for(let i=0;i<4;i++)this.bip(2850,i*.05,.03,.10,'square')}
  cloche(){for(let i=0;i<8;i++)this.bip(i%2?800:950,i*.08,.075,.09,'square')}
  claquet(){for(let i=0;i<6;i++)this.bip(1250,i*.075,.02,.2,'square')}
  corne(){this.bip(420,0,.3,.09,'sawtooth')}
  evac(){for(let i=0;i<3;i++){this.bip(780,i*.24,.17,.10,'square');this.bip(1170,i*.24,.17,.04,'square')}} // signal d'évacuation
  consigne(k){const b=this.voixT.P?.[k];if(b&&this.x)this.joue(b,this.a,1)}
  note(f,t0,d,g){const x=this.x;if(!x)return;const o=x.createOscillator(),k=this.gain(0),t=x.currentTime+t0;o.frequency.value=f;k.gain.setValueAtTime(0,t);k.gain.linearRampToValueAtTime(g*4.6,t+.004);k.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(k);k.connect(this.a);o.start(t);o.stop(t+d+.02)}
  async essai(c,k){this.ouvrir();this.muet(false);await this.voix(c);clearInterval(this.ie);this.fin=0;const r=(f,n,p)=>{let i=0;f();this.ie=setInterval(()=>{if(++i>=n)return clearInterval(this.ie);f()},p)};
    if(k==='crc')r(()=>this.crcA(),4,620);else if(k==='simple')this.simple();else if(k==='cav')this.debranche();else if(k==='alt')this.accordAlt();else if(k==='cloche')r(()=>this.cloche(),3,800);else if(k==='claquet')r(()=>this.claquet(),4,500);else if(k==='corne')r(()=>this.corne(),4,500);
    else if(k==='manche'){const g=this.sh.g.gain,t=this.x.currentTime;g.setTargetAtTime(1.3,t,.02);g.setTargetAtTime(0,t+1.6,.03)}else{this.dire(k);if(k==='stall')r(()=>this.grillon(),4,420)}}
  // voiture : moteur à quatre temps (fréquence selon le régime), roulement des pneus, chocs
  auto(v,dt,t){const x=this.x;if(!x)return;let e=this.vo;if(!e){const os=(ty)=>{const o=x.createOscillator();o.type=ty;o.start();return o};e=this.vo={a:os('sawtooth'),b:os('triangle'),c:os('sawtooth'),f:this.fil('lowpass',500,1.1),g:this.gain(0),r:this.fil('lowpass',420),rg:this.gain(0),h:this.gain(0)};const k=this.gain(.55),m=this.gain(.8),n=this.gain(.35);this.ch(e.a,k,e.f);this.ch(e.b,m,e.f);this.ch(e.c,n,e.f);this.ch(e.f,e.g,this.m);this.ch(this.src(.7),e.r,e.rg,this.m)}
    const T=x.currentTime,s=(p,w,k=.06)=>p.setTargetAtTime(w,T,k),R=v?750+v.regime*4600:750,f=R/60*2,ga=v?v.gaz||0:0,V=v?abs(v.v):0;s(e.a.frequency,f);s(e.b.frequency,f*.5);s(e.c.frequency,f*1.505);s(e.f.frequency,220+R*.13+ga*520);s(e.g.gain,v?.085+.07*ga+.05*v.regime:0,.1);s(e.r.frequency,260+V*26);s(e.rg.gain,v?cl(V/34)*(t==='piste'||t==='route'?.55:.9):0,.1)}
  tole(k){const x=this.x;if(!x)return;const b=x.createBufferSource(),f=this.fil('bandpass',380+random()*300,.8),g=this.gain(0),t=x.currentTime;b.buffer=this.br;f.connect(g);b.connect(f);g.connect(this.m);g.gain.setValueAtTime(k*2.6,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);b.start(t,random()*3,.4);this.bip(150+random()*60,0,.09,.05*k,'square',70)}
  klaxon(g=1,f=1){this.bip(415*f,0,.42,.05*g,'sawtooth');this.bip(520*f,0,.42,.05*g,'sawtooth')}
  // état continu ; dedans : vue cockpit ; dist : distance de la caméra (m)
  maj(v,al,dedans,dist,dt){ const x=this.x;if(!x)return;const T=x.currentTime,s=(p,val,k=.08)=>p.setTargetAtTime(val,T,k),a=v.a,al_=!this.libre()||al.crc||v.stick,n=v.n1.reduce((p,q)=>p+q,0)/v.n1.length,k=cl((n-14)/86),at=dedans?.55:1/(1+pow(dist/110,1.25)),big=cl(a.T*a.ne/1300,.15,1);
    s(this.m.gain,.5*this.vol*(al_?.32:1),al_?.03:.35);s(this.ext.frequency,dedans?1500:cl(16000/(1+dist/350),500,16000));s(this.gr.f.frequency,90+k*380);s(this.gr.g.gain,(.10+1.5*k*k)*(.6+.5*big)*at*(v.rev>.5?1.35:1));s(this.so.f.frequency,350+k*1500);s(this.so.g.gain,(.03+.55*pow(k,2.4))*at);
    const f=a.prop?0:(a.vieux?2900:1500+500*(1-big))*(.12+.88*k);for(const e of this.si){s(e.o.frequency,max(20,f*e.k));s(e.g.gain,a.prop?0:(a.vieux?.05:.026)*(.35+.65*k)*at*(e.k>1?.5:1))}s(this.bz.o.frequency,55+k*62);s(this.bz.g.gain,a.prop||a.vieux?0:cl((k-.72)*4)*.13*at);s(this.he.o.frequency,a.prop?max(12,n*(a.an<1960?1.15:.95)):20);s(this.he.g.gain,a.prop?(.12+.36*k)*at:0);
    const q=cl(v.ias/170,0,1.6);s(this.ve.f.frequency,300+q*900);s(this.ve.g.gain,q*q*(dedans?.20:.10)*(1+v.spoil*.5+v.train*.35*(v.sol?0:1)));s(this.ro.g.gain,v.sol?cl(v.vsol/75)*(dedans?1.1:.5):0);const mv=(v.train>.01&&v.train<.99);s(this.tr.g.gain,mv?.55*(dedans?1:.5):0);const mf=abs(v.crans[v.cran].v-v.volets)>.004;s(this.hy.g.gain,(mf?.05:0)+(mv?.035:0));s(this.hy.o.frequency,mv?150:225);if(this._mv&&!mv)this.choc(.35);this._mv=mv;s(this.pl.g.gain,v.env.pluie?.10+.16*q:0);
    // alarmes entretenues
    const A=a.c==='A',ko=v.etat!=='vol',vib=v.stick&&!ko&&(!A||!v.cdve);s(this.sh.g.gain,vib?1.3:0,.02);if(ko)return;
    if(A&&v.stick&&(this.tc=(this.tc||0)-dt)<=0){this.tc=.42;this.grillon()}
    if(al.crc&&(this.tm=(this.tm||0)-dt)<=0){const e=al.mode.map(m=>m[0]).join();if(A){this.tm=.62;this.crcA()}else if(/FIRE/.test(e)){this.tm=.8;this.cloche()}else if(/OVERSPEED/.test(e)){this.tm=.5;this.claquet()}else{this.tm=.5;this.corne()}}
    if(al!==this._al){this._al=al;this._co=al.coup;this._ac=al.accord}if(al.coup>this._co)this.simple();this._co=al.coup;if(al.accord>this._ac)this.accordAlt();this._ac=al.accord;
    if(this._pa&&!v.pa.on&&!v.sol)this.debranche();this._pa=v.pa.on;
    if(this.libre()){const c=al.suivant();if(c)this.dire(c)}else if(al.file.length>4)al.file.length=4; const w=al.file[0];if(w&&w[0]===0&&!this.libre()&&!/stall|pullup|terrainpu|windshear/.test(this.enc)){al.file.shift();this.dire(w[1])} }
}
