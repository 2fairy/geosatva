export const ink='#090a08',lead='#282a24',stone='#5d5f56',ash='#a5a69c',mist='#dfdfd8',
 paper='#ffffff',warm='#f8f8f5',wood='#f2f2eb',green='#161912',sage='#454b3e',leaf='#eceee5',
 blue='#494f48',water='#f2f3ee';
export const decimal=(n,d=2,en=false)=>n.toFixed(d).replace('.',en?'.':',');
export const size=([l,r,a,b])=>decimal(r-l)+' × '+decimal(b-a)+' м';
export const box=([l,r,a,b])=>[[l,a],[r,a],[r,b],[l,b]];
export const center=p=>[0,1].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length);
export const lerp=([x,z],[a,b],t)=>[x+(a-x)*t,z+(b-z)*t];
export function bounds(points){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 return [Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
}
export function oval([x,z],rx,rz=rx,n=24){
 return Array.from({length:n},(_,i)=>{
  const t=i*Math.PI*2/n;
  return [x+rx*Math.cos(t),z+rz*Math.sin(t)];
 });
}
