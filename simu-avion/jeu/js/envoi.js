// Envoie le son à l'application, à part du jeu pour ne pas hacher quand une image prend du temps.
onmessage=e=>{const u=e.data;let w;const o=()=>{w=new WebSocket(u);w.onclose=()=>setTimeout(o,1000)};o();e.ports[0].onmessage=m=>{if(w.readyState===1&&w.bufferedAmount<65536)w.send(m.data)}};
