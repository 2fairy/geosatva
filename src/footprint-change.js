// Compare unions on a common grid. Rigid translation of the whole design is
// irrelevant, so align the centres of the two ground bounding boxes.
import {layout} from './composition.js';
function footprint(c){
 const rings=layout(c).filter(p=>p.dir!=='top').map(p=>p.local.floor.map(([x,,z])=>[x+p.x,z+p.z]));
 const [w,l]=[0,1].map(k=>{
  const a=rings.flat().map(p=>p[k]),lo=Math.min(...a),hi=Math.max(...a);
  for(const r of rings)for(const p of r)p[k]-=(lo+hi)/2;
  return hi-lo
 });
 return {w,l,rings}
}
function inside(r,x,z){
 let odd=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[i],[c,d]=r[j];
  if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))odd=!odd
 }
 return odd
}
export function footprintChange(before,after){
 const a=footprint(before),b=footprint(after),w=Math.max(a.w,b.w),l=Math.max(a.l,b.l),n=180;
 let lost=0,gained=0,kept=0;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const x=w*((i+.5)/n-.5),z=l*((j+.5)/n-.5);
  const p=a.rings.some(r=>inside(r,x,z)),q=b.rings.some(r=>inside(r,x,z));
  if(p&&q)kept++;else if(p)lost++;else if(q)gained++
 }
 const area=w*l/(n*n);
 return {lost:lost*area,gained:gained*area,kept:kept*area}
}
