// Alarmes du poste. Seules les alarmes qui existent sur l'avion réel sonnent ; les annonces du copilote sont à part (option).
// Seuils de l'alarme de proximité du sol : ceux du calculateur EGPWS, relevés dans la documentation publique et vérifiés
// avec le projet libre FlyByWire A32NX (github.com/flybywiresim/aircraft). Le code ci-dessous est original.
import {KT,FT,d180} from './vol.js';
const {abs,max,min}=Math;
const entre=(x,xs,ys)=>{if(x<=xs[0])return ys[0];for(let i=1;i<xs.length;i++)if(x<=xs[i])return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);return ys[ys.length-1]};
export const cdve=a=>a.c==='A'&&!/^(a300|c295)$/.test(a.fam); // commandes de vol électriques : la loi normale empêche le décrochage
export class Alertes{
  constructor(v,copi=false){this.v=v;this.airbus=v.a.c==='A';v.cdve=cdve(v.a);this.copi=copi;this.raz()}
  raz(){this.file=[];this.der={};this.et={};this.ra0=null;this.pRa=null;this.taux=0;this.dit={};this.maxRa=0;this.maxAlt=0;this.mode=[];this.decision=200;this.crc=false;this.coup=0;this.accord=0;this.coupe={};this.pAlt=null;this.fl=0;this.pn={}}
  dire(k,rep=.5,prio=5){const t=this.v.t;if(this.der[k]!==undefined&&t-this.der[k]<rep)return;this.der[k]=t;this.file.push([prio,k]);this.file.sort((a,b)=>a[0]-b[0])}
  suivant(){return this.file.shift()?.[1]}
  // condition tenue pendant « conf » secondes, oubliée 3 s après sa fin
  tenue(k,c,dt,conf=.8){const e=this.et[k]??={t:0,h:0,val:null,td:-99};if(c){e.t+=dt;e.h=0}else{e.h+=dt;if(e.h>.3)e.t=0;if(e.h>3)e.val=null}return c&&e.t>=conf}
  // une voix se dit une fois, puis se tait tant que la situation ne s'est pas aggravée de 20 %
  voix(k,val,prio=1){const e=this.et[k];if(e.val===null||val<e.val*.8){e.val=val;this.dire(k,1.2,prio)}}
  annule(){for(const m of this.mode)if(/FIRE|CONFIG|GEAR NOT/.test(m[0]))this.coupe[m[0]]=1} // bouton MASTER WARN
  maj(dt){ const v=this.v,A=this.airbus,ra=v.ra/FT,fpm=v.vz/FT*60,ias=v.ias/KT,L=[],P=v.pa,S=v.vitesses(),T=(k,c,d)=>this.tenue(k,c,dt,d);this.S=S;
    const cr=this.ra0===null?0:max(-9000,min(9000,(this.ra0-ra)/dt*60));this.ra0=ra;this.taux+=(cr-this.taux)*min(1,dt*.9);
    const nz=v.crans.length-1,volA=v.volets>=v.crans[max(1,nz-1)].v-.02,trainB=v.train>.97,pres=this.pRa??ra;this.pRa=ra;
    // décrochage : en loi normale, un Airbus à commandes électriques ne peut pas l'atteindre
    const normale=v.o.protec;v.stick=T('stall',!v.sol&&ra>30&&ias>60&&!normale&&(v.alpha>v.as*.95||v.dec),.25);if(v.stick){L.push(['STALL','r']);if(A)this.dire('stall',1.9,0)}
    if(v.etat!=='vol'){this.mode=[];this.crc=false;return}
    if(v.sol){this.dec=true;this.maxAlt=v.pos[1];if(v.vsol<20)this.dit={}}else{this.maxAlt=max(this.maxAlt,v.pos[1]);this.maxRa=max(this.maxRa,ra);if(ra>1500)this.dec=false}
    const vol=!v.sol&&!v.stick,E=v.E,pp=this.presAero(),atterro=volA&&trainB,axe=E&&E.face&&abs(E.loc)<3&&abs(E.gs)<1.2&&E.d>0;
    // mode 1 : taux de chute
    const gl=v.plane&&P.on&&v.ils?.ch,m1=vol&&!gl&&ra>10&&ra<2450&&fpm<-964&&entre(fpm,[-5007,-964],[2450,10])>=ra,m1p=vol&&!gl&&ra>10&&ra<2450&&fpm<-1482&&entre(fpm,[-7125,-1710,-1482],[2450,284,10])>=ra;
    // mode 2 : le relief monte vers l'avion
    const haut2=atterro||axe||this.dec?789:max(1650,min(2450,1650+8.9*(ias-220))),bas2=atterro?entre(fpm,[-1000,-400],[600,200]):30,m2=vol&&this.taux>2038&&ra>bas2&&ra<haut2&&entre(this.taux,[2038,3545,9800],[30,1220,2450])>=ra;
    // relief devant (base de données) : prudence vers 60 s, alarme vers 30 s ; il faut un vrai relief ; coupé près des pistes
    const solI=v.pos[1]-v.ra;let dv=0;if(vol&&v.vsol>50&&ra<6000&&!pp&&!axe&&!P.loc&&!P.gs){const vy=v.vit[1]>0?v.vit[1]*.8:min(0,v.vit[1])*.8;for(const s of[10,20,30,45,58]){const x=v.pos[0]+v.vit[0]*s,z=v.pos[2]+v.vit[2]*s,h=v.env.sol(x,z).h;if(h>solI+40&&v.pos[1]+vy*s-h<(s<=30?30:45)){dv=s<=30?2:1;break}}}
    // mode 3 : l'avion redescend après le décollage
    const perte=(this.maxAlt-v.pos[1])/FT,m3=vol&&this.dec&&ra>30&&ra<1500&&fpm<0&&!atterro&&perte>8&&ra<entre(perte,[8,143],[30,1500]);
    // mode 4 : train ou volets oubliés
    const m4=vol&&!gl&&!this.dec&&ra>30&&!atterro,l4=trainB?min(volA?245:1000,entre(ias,[159,250],[245,1000])):min(volA?500:1000,entre(ias,[190,250],[500,1000])),bas4=m4&&ra<l4&&fpm<0;
    // mode 5 : sous le plan de descente (écart en points)
    const pt=E&&axe&&trainB&&ra<1000&&ra>30?-E.gs/.36:0,k5=ra<150?(150-ra)/100*1.4:0,m5=vol&&!P.gs&&pt>0&&abs(d180(v.cap-v.ils.cap))<45&&pt>1.3+k5;
    const etats=[['pullup','PULL UP','r',T('pullup',m1p,.4)],['terrain','TERRAIN','r',T('terrain',m2)],['terrainpu','TERRAIN AHEAD','r',T('terrainpu',dv===2,1)],
      ['toolowterrain','TOO LOW TERRAIN','a',T('toolowterrain',bas4&&!volA&&ias>=(trainB?159:190))],['toolowgear','TOO LOW GEAR','a',T('toolowgear',bas4&&!trainB&&(volA||ias<190))],['toolowflaps','TOO LOW FLAPS','a',T('toolowflaps',bas4&&trainB&&!volA&&ias<159)],
      ['sinkrate','SINK RATE','a',T('sinkrate',m1)],['dontsink',"DON'T SINK",'a',T('dontsink',m3)],['terrainahead','TERRAIN AHEAD','a',T('terrainahead',dv===1,2)],['glideslope','GLIDE SLOPE','a',T('glideslope',m5)]];
    const gp=v.ils?.champ?null:etats.find(e=>e[3]); // atterrissage en campagne : l'équipage coupe l'alarme de proximité du sol
    if(gp){const[k,n,c]=gp;L.push([n,c]);
      if(k==='pullup'||k==='terrainpu')this.dire(k,k==='pullup'?1.5:3,0);else if(k==='terrain'){const e=this.et.terrain;if(e.val===null||atterro)this.voix(k,ra,0);else if(e.t>2.6)this.dire('pullup',1.5,0)}else this.voix(k,k==='sinkrate'?ra/-fpm:k==='glideslope'?1/pt:ra,k==='glideslope'?3:1)}
    // Boeing : inclinaison (cette voix n'existe pas sur les A320, A330 et A340)
    if(T('bankangle',!A&&vol&&ra>5&&abs(v.inc)>(ra<150?10+ra*.17:36),.5)){L.push(['BANK ANGLE','a']);this.voix('bankangle',1/abs(v.inc),2)}
    // survitesse : 4 kt au-dessus de la limite
    this.surv=T('surv',!v.sol&&(v.ias>S.vmo+4*KT||v.volets>.02&&v.ias>S.vfe+4*KT),.6);if(this.surv)L.push(['OVERSPEED','r']);
    // Airbus : énergie faible, volets sortis, entre 100 et 2 000 pieds
    if(T('speed',cdve(v.a)&&vol&&ra>100&&ra<2000&&v.volets>.3&&v.ias<S.vls-7*KT&&v.gaz<.85,.8)){L.push(['SPEED','a']);this.dire('speed',5,2)}
    if(v.env.cisaillement>.5&&ra<1300&&ra>50&&!v.sol){L.push(['WINDSHEAR','r']);this.dire('windshear',15,0)}
    // configuration de décollage, train non sorti
    const cfg=v.sol&&!v.revOn&&v.gazCmd>.6&&v.vsol<41&&this.maxRa<50?(v.volets<.02&&v.crans.length>1?'CONFIG FLAPS':v.parc?'CONFIG PARK BRK':v.spoil>.1?'CONFIG SPD BRK':0):0;if(T('cfg',!!cfg,.4))L.push([cfg,'r']);
    if(T('train',!v.sol&&!this.dec&&!v.ils?.eau&&ra<750&&v.train<.03&&!v.trainCmd&&volA,1))L.push(['GEAR NOT DOWN','r']);
    for(let i=0;i<v.a.ne;i++)if(v.panne[i]){const feu=v.panne[i]===2;L.push([(feu?'ENG FIRE ':'ENG FAIL ')+(i+1),feu?'r':'a']);if(!this.pn[i]){this.pn[i]=1;if(!feu)this.coup++}}
    if(v.carb<v.carbMax*.03){L.push(['FUEL LOW','a']);if(!this.fl){this.fl=1;this.coup++}}
    for(const k in this.coupe)if(!L.some(m=>m[0]===k))delete this.coupe[k];
    const rang=m=>/STALL|PULL|WINDS/.test(m[0])?0:m[1]==='r'?1:2;L.sort((a,b)=>rang(a)-rang(b));this.crc=L.some(m=>/OVERSPEED|FIRE|CONFIG|GEAR NOT/.test(m[0])&&!this.coupe[m[0]]);
    // altitude choisie : l'accord sonne quand on l'approche ou qu'on la quitte, jamais en approche ni train sorti
    const ea=abs(P.alt-v.pos[1])/FT;if(P.altV&&!v.sol&&!v.trainCmd&&!P.gs&&!P.app){if(this.pAlt===P.alt){if(ea<200)this.cap_=1;if(!P.on&&this.ea>=750&&ea<750||this.cap_&&this.ea<=200&&ea>200){this.accord++;if(ea>200)this.cap_=0}}else this.cap_=0;this.pAlt=P.alt;this.ea=ea}
    // annonces d'altitude en descente (celles du réglage d'usine, plus « one hundred »)
    if(!v.sol&&fpm<-60&&this.maxRa>300){const n=A?[2500,1000,400,100,50,40,30,20,10,5]:[2500,1000,500,100,50,40,30,20,10],auto=P.on&&P.gs||v.aid?.m==='atter',lent=v.gaz>.03;
      for(const h of n)if(pres>h&&ra<=h&&!(gp&&h>50)){if(A&&h<20&&lent&&!auto)continue;this.dire(''+h,1,h<=50?1:3);if(A&&(auto?h===10:h===20)){this.dire('retard',.5,1);this.tr=v.t}}
      const dh=this.decision;if(axe||P.app){if(pres>dh+100&&ra<=dh+100)this.dire(A?'hundredabove':'approachingmin',3,2);if(pres>dh&&ra<=dh)this.dire(A?'minimum':'minimums',3,2)}
      if(A&&lent&&ra<(auto?10:20)&&ra>1&&v.t-(this.tr??0)>1.3){this.tr=v.t;this.dire('retard',1.1,1)}}
    // annonces du copilote : une personne les dit, pas l'avion. Coupées par défaut.
    if(this.copi){const d=(k,c,z,p=4)=>{if(c&&!this.dit[z]){this.dit[z]=1;this.dire(k,.1,p)}},roule=v.sol&&v.gazCmd>.6&&!v.revOn&&v.vsol>10;
      d(A?'hundredkt':'eighty',roule&&ias>=(A?100:80),'k');d('v1',roule&&v.ias>=S.v1,'v1');d('rotate',roule&&v.ias>=S.vr,'rot');d('positiverate',!v.sol&&this.dit.rot&&ra>25&&fpm>200,'pos');
      d('spoilers',v.sol&&this.maxRa>300&&v.spoil>.7&&v.vsol>25,'sp');d('reverse',v.sol&&v.rev>.8&&v.vsol>25,'rv',5);if(!v.sol&&ra>300)this.dit.sp=this.dit.rv=0}
    this.mode=L; }
  presAero(){const v=this.v,p=v.env.piste?.(v.pos[0],v.pos[2]);return p&&v.ra<900}
}
