// Stable grain, fibre, weave and stone noise, shared with the rendering fallback.
export function weave(n){
 const data=new Uint8Array(n*n*4);
 let seed=3419;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
 const grid=Float32Array.from({length:n*n},random);
 function noise(x,y,k){
  const i=Math.floor(x),j=Math.floor(y),mask=k-1;
  let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
  const a=(j&mask)*n,b=((j+1)&mask)*n,l=i&mask,r=(i+1)&mask;
  return (grid[a+l]*(1-u)+grid[a+r]*u)*(1-v)+(grid[b+l]*(1-u)+grid[b+r]*u)*v;
 }
 const tau=2*Math.PI;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i/n,y=j/n,k=(j*n+i)*4;
  const u=x+.029*noise(x*8,y*8,8)+.004*noise(x*32,y*32,32);
  const grain=75*u+1.6*noise(x*4,y*4,4);
  const fiber=noise(u*256,y*16,16),nap=random();
  data[k]=133+34*noise(x*16,y*16,16)+56*fiber-57*Math.pow(.5+.5*Math.cos(tau*grain),6)+21*nap;
  const weft=Math.cos(tau*x*96),warpY=Math.cos(tau*y*96);
  data[k+1]=130+24*(weft+warpY)+44*Math.sin(tau*x*48)*Math.sin(tau*y*48)+51*nap;
  let stone=0;
  for(let f=4,w=56;f<=256;f*=2,w*=.77)stone+=w*noise(x*f,y*f,f);
  data[k+2]=128+stone+27*nap;
  data[k+3]=128+nap*244;
 }
 return data;
}
