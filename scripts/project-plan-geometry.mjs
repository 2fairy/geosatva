export const ink='#343631',lead='#5b5b54',stone='#928f83',ash='#c7c4b8',mist='#e2dfd5',
 paper='#ffffff',warm='#f6f4ee',wood='#ece8de',green='#276c50',sage='#8ba991',leaf='#e3efe5',
 blue='#81a59e',water='#e1eeec';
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
