// Vent et pistes : les mêmes règles pour le vrai monde et pour l'avion que le pilote automatique imagine.
const {max,min,hypot,exp,abs}=Math;
// M : météo, h0 : altitude de l'aéroport, mic : endroit de la rafale descendante. w.cis passe à 1 dans la rafale
export function ventA(w,M,h0,mic,P){const h=max(2,P[1]-(h0||0)),k=min(1.6,.55+.18*Math.log10(h/2+1)*1.4);let x=M.vent[0]*k,y=0,z=M.vent[1]*k;w.cis=0;if(M.cis&&mic){const dx=P[0]-mic[0],dz=P[2]-mic[1],d=hypot(dx,dz),R=1100;w.cis=d<R*1.6&&h<900?1:0;if(d<R*3){const o=16*(d/R)*exp(1-d/R)*exp(-h/500);x+=dx/(d||1)*o;z+=dz/(d||1)*o;y=-9*exp(-(d/R)*(d/R))*min(1,h/250)}}return[x,y,z]}
export function pisteA(L,x,z){for(const p of L){const[a,b,c,d]=p.p,u=(c-a)/p.L,v=(d-b)/p.L,s=(x-a)*u+(z-b)*v,t=abs((x-a)*-v+(z-b)*u);if(s>-6000&&s<p.L+6000&&t<900+max(0,max(-s,s-p.L))*.12)return p}return null}
export function surPisteA(L,x,z){for(const p of L){const[a,b,c,d]=p.p,u=(c-a)/p.L,v=(d-b)/p.L,s=(x-a)*u+(z-b)*v,t=abs((x-a)*-v+(z-b)*u);if(s>-60&&s<p.L+60&&t<p.w/2+4)return p}return null}
// hauteur du relief dans les trois grilles emboîtées N : [{W, n, h}]
export function reliefA(N,x,z){let L=N[2];const a=max(abs(x),abs(z));if(a<N[0].W/2)L=N[0];else if(a<N[1].W/2)L=N[1];const n=L.n,q=(e)=>{const r=(e/L.W+.5)*n;return r<0?0:r>n-.001?n-.001:r},u=q(x),v=q(z),i=u|0,j=v|0,A=u-i,B=v-j,k=j*(n+1)+i,h=L.h;return A+B<=1?h[k]+(h[k+1]-h[k])*A+(h[k+n+1]-h[k])*B:h[k+n+2]+(h[k+n+1]-h[k+n+2])*(1-A)+(h[k+1]-h[k+n+2])*(1-B)}
