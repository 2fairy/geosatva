// Adapt the workshop's fixed templates to the selected dome. All output is in metres.
import {assemble,kitDefaults} from './kit.js';
import {sub,cross,unit,add} from './geometry.js';
export const MAX_BAYS=5;
const BASE=6, STEP=2.8;
export const bayStep=node=>node.l*STEP/BASE;
export const totalLength=node=>node.l+(node.bays?node.bays-1:0)*bayStep(node);
let master;
function hull(points){
 const pts=[...new Map(points.map(p=>[p.map(x=>Math.round(x*1e8)).join('/'),p])).values()].sort((a,b)=>a[0]-b[0]||a[2]-b[2]);
 const chain=ps=>{const out=[];for(const p of ps){while(out.length>=2){const a=out.at(-2),b=out.at(-1);if((b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0])>1e-12)break;out.pop()}out.push(p)}return out.slice(0,-1)};
 return [...chain(pts),...chain([...pts].reverse())]
}
export function sectionShell(w,l,h,bays){
 if(!Number.isInteger(bays)||bays<1||bays>MAX_BAYS)throw RangeError('Количество секций вне диапазона');
 if(!master){const panels=assemble(kitDefaults).panels;master=['Л','С','П'].map(prefix=>panels.filter(f=>f.id.startsWith(prefix)))}
 const span=(bays-1)*STEP, zones=[[0,-span/2],...Array.from({length:bays},(_,i)=>[1,i*STEP-span/2]),[2,span/2]];
 const cells=zones.map(([zone,dz])=>{
 const faces=master[zone].map(f=>{const p=f.p.map(([x,y,z])=>[x*w/6000,y*h/3200,(z/1000+dz)*l/BASE]);
 return {p,n:unit(p.reduce((a,v,i)=>add(a,cross(sub(v,p[0]),sub(p[(i+1)%p.length],p[0]))),[0,0,0]))}});
 const floor=hull(faces.flatMap(f=>f.p.filter(p=>Math.abs(p[1])<1e-9)));
 // Virtual slab ends close the clipping solid only. They are never emitted as panels.
 const caps=[];for(const side of [-1,1])if((side<0&&zone!==0)||(side>0&&zone!==2)){
 const z=(side>0?Math.max:Math.min)(...floor.map(p=>p[2]));caps.push({n:[0,0,side],p:[[0,0,z]],virtual:true})}
 return {faces,floor,caps}
 });
 return {cells,faces:cells.flatMap(c=>c.faces),floor:hull(cells.flatMap(c=>c.floor))};
}
