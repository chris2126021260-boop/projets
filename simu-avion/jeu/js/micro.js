// Prend le son du jeu et le met en 16 bits stéréo pour le projecteur. Rien ne sort sur le téléphone.
registerProcessor('relais',class extends AudioWorkletProcessor{
  constructor(){super();this.b=new Int16Array(2048);this.n=0;this.port.onmessage=e=>{this.p=e.ports[0]}}
  process([e]){const g=e[0];if(!this.p||!g)return true;const d=e[1]||g;for(let i=0;i<g.length;i++){this.b[this.n++]=Math.max(-1,Math.min(1,g[i]))*32767;this.b[this.n++]=Math.max(-1,Math.min(1,d[i]))*32767}
    if(this.n>=2048){this.p.postMessage(this.b.buffer,[this.b.buffer]);this.b=new Int16Array(2048);this.n=0}return true}});
