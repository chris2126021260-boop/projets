// Motifs de dérive, dessinés pour le jeu. Repère 512×512 : avant à gauche, haut de la dérive en haut, inclinée vers l'arrière.
export function motif(x,C){
  const W=512,R=C.R||[C.r],c=i=>R[i%R.length]; x.fillStyle=C.q;x.fillRect(0,0,W,W);
  const P=(p,f)=>{x.fillStyle=f;x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath();x.fill()}, O=(a,b,r,f)=>{x.fillStyle=f;x.beginPath();x.arc(a,b,r,0,7);x.fill()};
  const cx=300,cy=225, etoile=(a,b,r,n,k,f)=>{const p=[];for(let i=0;i<2*n;i++){const t=-Math.PI/2+i*Math.PI/n,d=i%2?r*k:r;p.push([a+d*Math.cos(t),b+d*Math.sin(t)])}P(p,f)};
  switch((C.mo||'V')[0]){
  case'B':{const n=R.length>1?R.length:1;let y=40;const L=R.length===1?[[c(0),70],[c(0),46],[c(0),28]]:R.length===2?[[c(0),62],[c(0),50],[c(0),36],[c(1),30]]:R.map(r=>[r,72]);L.forEach(([f,h])=>{P([[0,y+330],[W,y-60],[W,y-60+h],[0,y+330+h]],f);y+=h+34});break}
  case'C':O(cx,cy,104,c(0));if(R[1])O(cx,cy,62,c(1));else O(cx,cy,78,C.q),O(cx+10,cy-6,46,c(0));if(R[2])O(cx,cy,30,c(2));break;
  case'P':P([[0,W],[W,W],[W,440],[0,500]],c(0));if(R[1])P([[0,440],[W,370],[W,410],[0,480]],c(1));break;
  case'V':R.forEach((r,i)=>{x.fillStyle=r;x.beginPath();x.moveTo(0,W-i*95);x.bezierCurveTo(160,470-i*95,240,250-i*60,512,190-i*85);x.lineTo(512,110-i*85);x.bezierCurveTo(230,170-i*60,130,360-i*95,0,430-i*95);x.fill()});break;
  case'T':{const l=[C.q,...R],h=W/l.length;l.forEach((f,i)=>{x.fillStyle=f;x.fillRect(0,i*h*.8+40,W,h+30)});break}
  case'X':x.fillStyle=c(0);x.fillRect(cx-34,cy-110,68,220);x.fillRect(cx-110,cy-34,220,68);break;
  case'H':if(C.mo==='H8'){for(let i=0;i<11;i++){const y=30+i*44;P([[0,y+14],[W,y-20],[W,y+6],[0,y+40]],i%2?'#dfe4e8':i<5?c(1):c(0))}}else{x.fillStyle=c(0);x.fillRect(0,185,W,115)}break;
  case'E':if(C.mo==='E4'){P([[90,W],[300,0],[W,0],[W,120],[330,W]],c(1));P([[250,W],[420,60],[W,60],[W,250],[430,W]],c(2));P([[0,W],[0,300],[210,0],[330,0],[110,W]],c(0));break}etoile(cx,cy,125,5,.42,c(0));if(R[1])etoile(cx,cy,66,5,.42,c(1));break;
  case'S':etoile(cx,cy,135,12,.62,c(0));O(cx,cy,66,c(1)||C.q);if(!R[1])O(cx,cy,50,c(0));break;
  case'O':R.forEach((r,i)=>{x.fillStyle=r;x.beginPath();x.moveTo(110+i*46,330+i*44);x.bezierCurveTo(230,250+i*40,300,120+i*50,470,96+i*62);x.bezierCurveTo(390,170+i*52,360,210+i*50,420,236+i*52);x.bezierCurveTo(320,226+i*48,250,290+i*44,110+i*46,330+i*44);x.fill()});break;
  case'D':R.forEach((r,i)=>P([[120+i*150,W],[400+i*110,0],[W+i*110,0],[W+i*110,W]],r));break;
  case'M':for(let a=0;a<6;a++)for(let b=0;b<7;b++)if((a+b)%2===0){const s=1-b*.1;x.fillStyle=c(a+b>>1);x.save();x.translate(95+a*82+b*9,470-b*70);x.rotate(.78);x.fillRect(-30*s,-30*s,60*s,60*s);x.restore()}break;
  case'F':for(let i=0;i<5;i++){const t=-1.57+i*1.2566;x.save();x.translate(cx,cy);x.rotate(t);x.fillStyle=c(i%R.length);x.beginPath();x.ellipse(72,0,66,34,0,0,7);x.fill();x.restore()}O(cx,cy,24,'#ffe27a');break;
  case'L':for(let i=-2;i<=2;i++){x.save();x.translate(cx,cy+70);x.rotate(-1.57+i*.62);x.fillStyle=c(Math.abs(i)%R.length);x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(80,-46,170-Math.abs(i)*28,0);x.quadraticCurveTo(80,46,0,0);x.fill();x.restore()}x.fillStyle=c(0);x.fillRect(cx-6,cy+60,12,80);break;
  case'G':x.strokeStyle=c(0);x.lineWidth=9;for(const k of[1,.62,.22]){x.beginPath();x.ellipse(cx,cy,120*k,120,0,0,7);x.stroke()}for(const y of[-62,0,62]){x.beginPath();x.ellipse(cx,cy+y,Math.sqrt(14400-y*y),13,0,0,7);x.stroke()}if(R[1])O(cx+70,cy-74,17,c(1));break;
  case'R':x.fillStyle=c(0);for(const[a,b,r]of[[300,150,17],[262,170,13],[338,170,13],[300,120,8],[300,178,10]])O(a,b,r,c(0));P([[225,195],[262,215],[300,190],[338,215],[375,195],[360,250],[240,250]],c(0));x.fillRect(238,262,124,20);break;
  }}
