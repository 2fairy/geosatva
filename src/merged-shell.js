// One replacement envelope for two nearly coincident, congruent control domes.
// Limits measure shape fidelity in this editor; they are not building tolerances.
import {add,sub,dot,cross,mag,mul,dist,mean,unit} from './geometry.js';
import {adaptiveShell} from './modular-shell.js';
import {applyCrownSlope} from './crown-slope.js';
import {freeUnionCells} from './free-union.js';
import {analyzeDrainage} from './roof-drainage.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';

const eps=1e-7;
export const mergeLimits=Object.freeze({spacingFraction:.16,volumeFraction:.035,footprintFraction:.035,
 surfaceFraction:.035,rayFraction:.025,rayMetres:.12});
const key=p=>p.map(x=>Math.round(x/eps)).join('/');
function measure(faces){
 let volume=0,surface=0,footprint=0;
 for(const f of faces){
  let area=0;const [a]=f.p;
  for(let i=1;i<f.p.length-1;i++)area+=mag(cross(sub(f.p[i],a),sub(f.p[i+1],a)))/2;
  volume+=dot(a,f.n)*area/3;
  if(f.bottom)footprint+=area;else surface+=area
 }
 return {volume,surface,footprint}
}
function halfSpaces(body,o){return body.map(f=>[...f.n,dot(f.n,sub(f.p[0],o))])}
function radius(h,u){
 let lo=0,hi=Infinity;
 for(const [x,y,z,k] of h){
  const n=x*u[0]+y*u[1]+z*u[2];
  if(n>eps)hi=Math.min(hi,k/n);else if(n< -eps)lo=Math.max(lo,k/n);else if(k< -eps)return 0;
  if(lo>hi+eps)return 0;
 }
 return Math.max(0,hi)
}
// Origin is in both convex floor polygons. A half-ray intersects the union
// up to the farther of its two exit points. Sample also every old/new vertex
// direction, where a regular angular grid alone can miss a change of facet.
export function compareMergedShape(shells,body,center,ref=measure(freeUnionCells(shells))){
 const fit=measure(body),reference=shells.map(s=>halfSpaces(s,center)),c=halfSpaces(body,center);
 const rays=new Map(),addRay=p=>{const l=mag(p);if(l>eps){const u=mul(p,1/l);rays.set(key(u),u)}};
 for(const faces of [...shells,body])for(const f of faces)for(const p of f.p)addRay(sub(p,center));
 for(const elevation of [0,15,30,45,60,75,90]){
  const t=elevation*Math.PI/180;for(let i=0;i<32;i++){const az=i*Math.PI/16;addRay([Math.cos(t)*Math.cos(az),Math.sin(t),Math.cos(t)*Math.sin(az)])}
 }
 let maxRay=0;for(const u of rays.values())maxRay=Math.max(maxRay,Math.abs(radius(c,u)-Math.max(...reference.map(h=>radius(h,u)))));
 const relative=k=>(fit[k]-ref[k])/ref[k];
 return {volumeFraction:relative('volume'),surfaceFraction:relative('surface'),footprintFraction:relative('footprint'),maxRay,rays:rays.size}
}
function stockFits(parts,faces,edges){
 const study=buildRails({parts,faces,edges,freePlacement:true},parts[1].designStock);
 for(const r of study.rails){r.floorY=0;if(r.issues.some(e=>e!=='ends'))return false}
 const solids=buildRailSolids(study.rails);
 if(solids.some(s=>!s.valid||[s.endAContact,s.endBContact].some(e=>e?.contactArea===0)||
  [...s.endAPlanes,...s.endBPlanes].some(p=>p.neighbour!=null&&p.contactArea<=1e-6)))return false;
 return !otherRailIntersections(study.rails,solids).length
}
function compatible(a,b){
 if(!a.local.meshInfo||a.local.meshInfo.template!==b.local.meshInfo?.template)return false;
 const points=local=>new Set(local.faces.flatMap(f=>f.p.map(key))),left=points(a.local),right=points(b.local);
 return left.size===right.size&&[...left].every(k=>right.has(k))
}
function limits(faces){
 const pts=faces.flatMap(f=>f.p);
 return [0,1,2].map(k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))])
}
export function planMergedShell(parts,shells,contours){
 if(parts.length!==2||shells.length!==2)return null;
 const [a,b]=parts;
 if(a.link||!b.link||b.link.manual||b.parent!==a.id||b.dir==='top'||(b.depth??0)<=0||Math.abs(b.offset??0)>eps||
  [a,b].some(p=>Math.abs(p.y)>eps)||['w','l','h'].some(k=>Math.abs(a[k]-b[k])>eps))return null;
 const delta=[b.x-a.x,0,b.z-a.z],d=mag(delta),dir=b.link.normal,axis=Math.abs(dir[0])>.99999999?0:Math.abs(dir[2])>.99999999?2:-1;
 if(axis<0||Math.abs(delta[2-axis])>eps||d/(axis===0?a.w:a.l)>mergeLimits.spacingFraction||!compatible(a,b))return null;
 const bounds=limits(shells.flat()),span=bounds.map(([lo,hi])=>hi-lo),center=bounds.map(([lo,hi],i)=>i===1?lo:(lo+hi)/2);
 const forward=d>eps?unit(delta):dir;
 const owner=p=>dot(sub(mean(p),center),forward)>eps?b.id:a.id;
 const reference=measure(freeUnionCells(shells));
 let candidates=[],tried=new Set();
 for(const requested of [undefined,a.local.meshInfo.template]){
  if(requested&&tried.has(requested))continue;
  let shell=adaptiveShell(span[0],span[2],span[1],requested);
  tried.add(shell.meshInfo.template);
  if(a.local.crownSlope?.actualPercent>0)shell=applyCrownSlope(shell,a.local.crownSlope.requestedPercent);
  const faces=shell.faces.map((f,i)=>{const p=f.p.map(q=>add(q,center)),id=owner(p);return {...f,p,id,faceKey:id+'/merged/'+i}});
  const shelf=shell.floor.map(q=>add(q,center));
  const body=[...faces,{id:a.id,p:shelf,n:[0,-1,0],bottom:true,faceKey:a.id+'/merged/floor'}];
  if(limits(body).some(([lo,hi],k)=>Math.max(Math.abs(lo-bounds[k][0]),Math.abs(hi-bounds[k][1]))>eps))continue;
  const counts=Object.fromEntries(parts.map(part=>[part.id,faces.filter(f=>f.id===part.id).length]));
  if(Object.values(counts).some(n=>!n)||faces.some(f=>!['hex','pent','half'].includes(f.kind)||
   f.p.some(p=>Math.abs(dot(f.n,sub(p,f.p[0])))>eps)))continue;
  const shape=compareMergedShape(shells,body,center,reference);
  if(!Number.isFinite(shape.maxRay)||shape.maxRay>Math.min(mergeLimits.rayMetres,mergeLimits.rayFraction*Math.min(span[0],span[2]))||
   ['volumeFraction','surfaceFraction','footprintFraction'].some(k=>Math.abs(shape[k])>mergeLimits[k]))continue;
  candidates.push({body,faces,info:{kind:'merged',template:shell.meshInfo.template,shape,counts,spacing:d,panels:faces.length}})
 }
 // Prefer the closer profile; use the standard adaptive template on a tie.
 for(const c of candidates.sort((a,b)=>a.info.shape.maxRay-b.info.shape.maxRay)){
  const edges=contours(c.faces);if(!edges.some(e=>e.seam))continue;
  const water=analyzeDrainage({faces:c.faces}).counts;
  if(water.basins||a.local.crownSlope?.actualPercent>0&&water.flatFaces)continue;
  if(stockFits(parts,c.faces,edges))return {body:c.body,info:c.info}
 }
 return null
}
