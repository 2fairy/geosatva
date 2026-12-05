// Adapt the workshop's fixed templates to the selected dome. All output is in metres.
import {clipZ} from './kit.js';
import {build,defaults,shape,sub,cross,unit,add} from './geometry.js';
export const MAX_BAYS=5;
const BASE=6, STEP=2.8;
export const bayStep=node=>node.l*STEP/BASE;
export const totalLength=node=>node.l+(node.bays?node.bays-1:0)*bayStep(node);
// One centre bay is already present in the base dome. Only count added inserts in the UI.
export function lengthControl(node){
 const size=node.size||1,added=(node.bays||1)-1;
 return {added,base:node.l*size,step:bayStep(node)*size,length:totalLength(node)*size,canShorten:added>0,canExtend:added<MAX_BAYS-1};
}
export function stepLength(node,delta){
 const bays=(node.bays||1)+delta;if(![-1,1].includes(delta)||bays<1||bays>MAX_BAYS)return false;
 if(bays===1)delete node.bays;else node.bays=bays;
 return true
}
// Put the midpoint of two adjacent icosahedral vertices at the crown. X and Z
// are then both reflection axes of the same original, uncut planar mesh.
const a=Math.atan2(2,Math.sqrt(5)+1),cs=Math.cos(a),sn=Math.sin(a);
export const symmetricShape=shape.map(face=>face.map(([x,y,z])=>[cs*x-sn*y,sn*x+cs*y,z]));
let master;
function hull(points){
 const pts=[...new Map(points.map(p=>[p.map(x=>Math.round(x*1e8)).join('/'),p])).values()].sort((a,b)=>a[0]-b[0]||a[2]-b[2]);
 const chain=ps=>{const out=[];for(const p of ps){while(out.length>=2){const a=out.at(-2),b=out.at(-1);if((b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0])>1e-12)break;out.pop()}out.push(p)}return out.slice(0,-1)};
 return [...chain(pts),...chain([...pts].reverse())]
}
export function sectionShell(w,l,h,bays){
 if(!Number.isInteger(bays)||bays<1||bays>MAX_BAYS)throw RangeError('Количество секций вне диапазона');
 if(!master){master=[[],[],[]];const half=STEP*500;
 for(const f of build(defaults,symmetricShape).panels){
 const slabs=[clipZ(f.p,-half,-1),clipZ(clipZ(f.p,-half,1),half,-1),clipZ(f.p,half,1)];
 slabs.forEach((p,i)=>{if(p.length>=3)master[i].push({p,source:f.id})})
 }}
 const span=(bays-1)*STEP, zones=[[0,-span/2],...Array.from({length:bays},(_,i)=>[1,i*STEP-span/2]),[2,span/2]];
 const cells=zones.map(([zone,dz],j)=>{
 const faces=master[zone].map(f=>{const p=f.p.map(([x,y,z])=>[x*w/6000,y*h/3200,(z/1000+dz)*l/BASE]);
 return {p,panelId:Math.max(1,Math.min(j,bays))+'/'+f.source,n:unit(p.reduce((a,v,i)=>add(a,cross(sub(v,p[0]),sub(p[(i+1)%p.length],p[0]))),[0,0,0]))}});
 const floor=hull(faces.flatMap(f=>f.p.filter(p=>Math.abs(p[1])<1e-9)));
 // Virtual slab ends close the clipping solid only. They are never emitted as panels.
 const caps=[];for(const side of [-1,1])if((side<0&&zone!==0)||(side>0&&zone!==2)){
 const z=(side>0?Math.max:Math.min)(...floor.map(p=>p[2]));caps.push({n:[0,0,side],p:[[0,0,z]],virtual:true})}
 return {faces,floor,caps}
 });
 return {cells,faces:cells.flatMap(c=>c.faces),floor:hull(cells.flatMap(c=>c.floor))};
}
