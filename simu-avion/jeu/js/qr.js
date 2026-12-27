// QR code, calculé ici même (octets, correction M, versions 1 à 6). Rend un tableau de lignes de 0 et de 1.
const BL=[[16,1,10],[28,1,16],[44,1,26],[32,2,18],[43,2,24],[27,4,16]]; // octets de données par bloc, blocs, octets de correction
const EXP=[],LOG=[];for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x>255)x^=285}
const mul=(a,b)=>a&&b?EXP[(LOG[a]+LOG[b])%255]:0;
function correction(d,n){let g=[1];for(let i=0;i<n;i++){const h=[...g,0];for(let j=0;j<g.length;j++)h[j+1]^=mul(g[j],EXP[i]);g=h}const r=[...d,...Array(n).fill(0)];for(let i=0;i<d.length;i++){const k=r[i];if(k)for(let j=0;j<g.length;j++)r[i+j]^=mul(g[j],k)}return r.slice(d.length)}
const MASQ=[(r,c)=>(r+c)%2,r=>r%2,(r,c)=>c%3,(r,c)=>(r+c)%3,(r,c)=>((r>>1)+(c/3|0))%2,(r,c)=>r*c%2+r*c%3,(r,c)=>(r*c%2+r*c%3)%2,(r,c)=>((r+c)%2+r*c%3)%2];
export function qr(texte){const T=[...new TextEncoder().encode(texte)],v=BL.findIndex(([d,b])=>T.length<=d*b-2)+1;if(!v)throw Error('texte trop long');const[nd,nb,ne]=BL[v-1],N=17+4*v;
  // données, puis correction bloc par bloc, entrelacées
  let bits='0100'+T.length.toString(2).padStart(8,'0')+T.map(x=>x.toString(2).padStart(8,'0')).join('')+'0000';bits=bits.padEnd(Math.ceil(bits.length/8)*8,'0');const D=bits.match(/.{8}/g).map(x=>parseInt(x,2));for(let i=0;D.length<nd*nb;i++)D.push(i%2?17:236);
  const B=Array.from({length:nb},(_,i)=>D.slice(i*nd,(i+1)*nd)),E=B.map(b=>correction(b,ne)),F=[];for(let i=0;i<nd;i++)for(const b of B)F.push(b[i]);for(let i=0;i<ne;i++)for(const e of E)F.push(e[i]);
  // motifs fixes
  const M=Array.from({length:N},()=>Array(N).fill(null)),oeil=(r,c)=>{for(let i=-1;i<8;i++)for(let j=-1;j<8;j++)if(M[r+i]?.[c+j]!==undefined){const k=Math.max(Math.abs(i-3),Math.abs(j-3));M[r+i][c+j]=k!==2&&k<4?1:0}};oeil(0,0);oeil(0,N-7);oeil(N-7,0);
  for(let i=8;i<N-8;i++)M[6][i]=M[i][6]=1-i%2;if(v>1)for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)M[N-7+i][N-7+j]=Math.max(Math.abs(i),Math.abs(j))===1?0:1;
  const forme=(m,Q)=>{let f=m,x=f<<10;for(let i=4;i>=0;i--)if(x>>(i+10)&1)x^=0x537<<i;const b=(f<<10|x)^0x5412,k=i=>b>>i&1;for(let i=0;i<6;i++)Q[i][8]=k(i);Q[7][8]=k(6);Q[8][8]=k(7);Q[8][7]=k(8);for(let i=9;i<15;i++)Q[8][14-i]=k(i);for(let i=0;i<8;i++)Q[8][N-1-i]=k(i);for(let i=8;i<15;i++)Q[N-15+i][8]=k(i);Q[N-8][8]=1};forme(0,M);
  const libre=M.map(l=>l.map(x=>x===null)),S=F.flatMap(x=>[7,6,5,4,3,2,1,0].map(i=>x>>i&1));let n=0;for(let c=N-1,haut=1;c>0;c-=2,haut^=1){if(c===6)c--;for(let i=0;i<N;i++){const r=haut?N-1-i:i;for(const q of[c,c-1])if(libre[r][q])M[r][q]=S[n++]||0}}
  // le masque le plus lisible
  let mieux=null,mp=1e9;for(let m=0;m<8;m++){const Q=M.map((l,r)=>l.map((x,c)=>libre[r][c]&&!MASQ[m](r,c)?1-x:x));forme(m,Q);let p=0;for(const L of[Q,Q[0].map((_,c)=>Q.map(l=>l[c]))])for(const l of L){const s=l.join('');for(const x of s.match(/0{5,}|1{5,}/g)||[])p+=x.length-2;for(let i=0;i<=N-11;i++){const w=s.slice(i,i+11);if(w==='10111010000'||w==='00001011101')p+=40}}
    for(let r=0;r<N-1;r++)for(let c=0;c<N-1;c++)if(Q[r][c]===Q[r][c+1]&&Q[r][c]===Q[r+1][c]&&Q[r][c]===Q[r+1][c+1])p+=3;p+=Math.floor(Math.abs(Q.flat().reduce((a,b)=>a+b)*100/N/N-50)/5)*10;if(p<mp){mp=p;mieux=Q}}
  return mieux}
export const svg=t=>{const q=qr(t),n=q.length+8;return`<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${q.map((l,r)=>l.map((x,c)=>x?`M${c+4} ${r+4}h1v1h-1z`:'').join('')).join('')}"/></svg>`};
