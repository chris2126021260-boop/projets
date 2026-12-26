// Alarmes sonores et vocales du poste (GPWS, décrochage, annonces d'altitude). Chaque règle rend un code de voix.
import {KT,FT,d180} from './vol.js';
const {abs,max,min,tan,PI}=Math;
export class Alertes{
  constructor(v){this.v=v;this.airbus=v.a.c==='A';this.raz()}
  raz(){this.file=[];this.der={};this.ra0=null;this.taux=0;this.dit={};this.maxRa=0;this.maxAlt=0;this.mode=[];this.decision=200;this.v1d=false}
  dire(k,rep=0,prio=5){const t=this.v.t;if(this.der[k]!==undefined&&(rep===0||t-this.der[k]<rep))return;this.der[k]=t;this.file.push([prio,k]);this.file.sort((a,b)=>a[0]-b[0])}
  suivant(){return this.file.shift()?.[1]}
  maj(dt){ const v=this.v,A=this.airbus,ra=v.ra/FT,fpm=v.vz/FT*60,ias=v.ias/KT,L=[],P=v.pa; const S=v.vitesses(); this.S=S;
    const cr=this.ra0===null?0:(this.ra0-ra)/dt*60;this.ra0=ra;this.taux+=(cr-this.taux)*min(1,dt*1.2);const atterro=v.volets>.6&&v.train>.95,pres=this.pRa??ra;this.pRa=ra;
    // décrochage
    const marge=v.as*.93;v.stick=false;if(!v.sol&&ra>10&&(v.alpha>marge||v.dec)&&v.va>25){L.push(['STALL','r']);v.stick=true;this.dire('stall',A?1.0:1.5,0)}
    if(v.etat!=='vol'){this.mode=[];return}
    // mode 1 : taux de chute
    let gp=0;if(!v.sol&&ra>10&&ra<2450&&fpm<-900){const s=-fpm;if(s>1482&&ra<-1620+1.1133*s){gp=2}else if(ra<-572+.6035*s){gp=1}}
    // mode 2 : rapprochement du relief
    if(!v.sol&&!gp&&!atterro&&this.taux>2300&&ra<min(1650,-1579+.7895*this.taux)&&ra>30)gp=3;
    // relief devant (carte embarquée)
    if(!v.sol&&!gp&&v.vsol>50&&ra<4500&&!(P.gs||P.loc)&&!this.presAero()){for(const s of[12,24,38]){const x=v.pos[0]+v.vit[0]*s,z=v.pos[2]+v.vit[2]*s,h=v.env.sol(x,z).h,y=v.pos[1]+min(v.vit[1],0)*s;if(y-h<(s<30?60:25)){gp=s<30?2:4;break}}}
    if(gp===2){L.push(['PULL UP','r']);this.dire('pullup',1.5,0)}if(gp===1){L.push(['SINK RATE','a']);this.dire('sinkrate',3,1)}if(gp===3){L.push(['TERRAIN','r']);this.dire(this._t=(this._t==='terrain'?'pullup':'terrain'),2,0)}if(gp===4){L.push(['TERRAIN AHEAD','a']);this.dire('terrainahead',5,1)}
    // mode 3 : perte d'altitude après décollage
    if(v.sol){this.maxAlt=v.pos[1];this.dec=true;if(v.vsol<20){this.dit={}}}else{this.maxAlt=max(this.maxAlt,v.pos[1]);this.maxRa=max(this.maxRa,ra);if(ra>1500)this.dec=false;if(this.dec&&ra>50&&!atterro&&(this.maxAlt-v.pos[1])/FT>10+ra*.09){L.push(["DON'T SINK",'a']);this.dire('dontsink',3.5,2)}}
    // mode 4 : configuration
    if(!v.sol&&!this.dec&&!gp&&ra>30&&fpm<-100){if(ra<500&&v.train<.95&&ias<190){L.push(['TOO LOW GEAR','r']);this.dire('toolowgear',3,1)}else if(ra<245&&v.volets<.6&&ias<170){L.push(['TOO LOW FLAPS','a']);this.dire('toolowflaps',3,1)}else if(ra<700&&ias>=190&&(v.train<.95||v.volets<.3)){L.push(['TOO LOW TERRAIN','r']);this.dire('toolowterrain',3,1)}}
    // mode 5 : sous le plan de descente
    const E=v.E;if(E&&!v.sol&&ra<1000&&ra>30&&E.d>300&&E.d<20000&&abs(E.loc)<3&&abs(d180(v.cap-v.ils.cap))<45&&v.train>.9&&E.gs<-.5){L.push(['GLIDE SLOPE','a']);this.dire('glideslope',3.5,3)}
    // inclinaison
    const bi=abs(v.inc);if(!v.sol&&ra>5&&bi>(ra<150?10+ra*.17:ra<2450?36:46)){L.push(['BANK ANGLE','a']);this.dire('bankangle',3,2)}
    // vitesses
    this.surv=!v.sol&&(v.ias>S.vmo+4*KT||(v.volets>.02&&v.ias>S.vfe+4*KT));if(this.surv){L.push(['OVERSPEED','r']);if(!A)this.dire('overspeed',4,2)}
    if(A&&!v.sol&&!v.stick&&v.ias<S.vls-6*KT&&ra>100&&ra<2500&&v.volets>.1&&!P.thr){L.push(['SPEED','a']);this.dire('speed',5,2)}
    if(v.env.cisaillement>.5&&ra<1500&&!v.sol){L.push(['WINDSHEAR','r']);this.dire('windshear',6,0)}
    // annonces au décollage
    if(v.sol&&v.gazCmd>.6&&!v.revOn&&v.vsol>10){const dire=(k,s)=>{if(ias>=s&&!this.dit[k]){this.dit[k]=1;this.dire(k,.1,4)}};dire(A?'hundredkt':'eighty',A?100:80);dire('v1',S.v1/KT);dire('rotate',S.vr/KT)}
    if(!v.sol&&this.dit.rotate&&!this.dit.pos&&ra>25&&fpm>200){this.dit.pos=1;this.dire('positiverate',.1,4);if(v.trainCmd)this.dire('gearup',.1,5)}
    // annonces d'altitude en descente
    if(!v.sol&&fpm<-60&&this.maxRa>300){for(const h of A?[2500,1000,500,400,300,200,100,50,40,30,20,10,5]:[2500,1000,500,400,300,200,100,50,40,30,20,10])if(pres>h&&ra<=h&&!gp){if(h===20&&A&&!(P.gs==='FLARE'))continue;this.dire(''+h,1,h<=50?1:3)}
      const dh=this.decision;if(E||P.app){if(pres>dh+100&&ra<=dh+100)this.dire(A?'hundredabove':'approachingmin',3,2);if(pres>dh&&ra<=dh)this.dire('minimums',3,2)}
      if(A&&v.gaz>.03&&((!P.on&&ra<=20)||(P.on&&ra<=10))&&ra>1)this.dire('retard',1.1,1)}
    if(v.sol&&this.maxRa>300&&v.spoil>.7&&v.vsol>25&&!this.dit.sp){this.dit.sp=1;this.dire('spoilers',1,4)}if(v.sol&&v.rev>.8&&v.vsol>25&&!this.dit.rv){this.dit.rv=1;this.dire('reverse',1,5)}if(!v.sol&&ra>300)this.dit.sp=this.dit.rv=0;
    for(let i=0;i<v.a.ne;i++)if(v.panne[i]){L.push([(v.panne[i]===2?'ENG FIRE ':'ENG FAIL ')+(i+1),'r']);if(!this.dit['p'+i]){this.dit['p'+i]=1;this.dire(v.panne[i]===2?'engfire':'engfail',1,1)}}
    if(v.carb<v.carbMax*.03)L.push(['FUEL LOW','r']);
    this.mode=L; }
  presAero(){const v=this.v,p=v.env.piste?.(v.pos[0],v.pos[2]);return p&&v.train>.5&&v.ra<900}
}
