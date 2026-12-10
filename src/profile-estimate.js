import {dist} from './geometry.js';

// Comparison only. One hollow section per geometric edge, not the cut
// lengths or multiple timber blanks at a valley. Ideal square corners.
export const tubeSizes=['40×40×2','60×40×2','80×40×3','100×50×3'];
export function profileEstimate(rails,kind,size){
 if(!['steel','aluminium'].includes(kind)||!tubeSizes.includes(size))return null;
 const [w,h,t]=size.split('×').map(Number);
 const area=w*h-(w-2*t)*(h-2*t);
 const density=kind==='steel'?7850:2700;
 const perMetre=area*density/1e6;
 const length=rails.reduce((total,r)=>total+dist(r.a,r.b),0);
 return {area,density,perMetre,length,mass:perMetre*length};
}
