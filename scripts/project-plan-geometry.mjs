export const ink='#090909',lead='#282828',stone='#5d5d5d',ash='#a5a5a5',mist='#dfdfdf',
 paper='#ffffff',warm='#f8f8f8',wood='#f1f1f1',green='#161616',sage='#454545',leaf='#ececec',
 blue='#494949',water='#f3f3f3';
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
