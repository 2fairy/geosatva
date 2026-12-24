import {clip} from './room-envelope.js';
import {area,profiles} from './space-contours.js';
import {partTriangles} from './timber-mesh.js';

const tolerance=1e-5;
const slice=(p,k,a,b)=>clip(clip(p,k,a,1),k,b,-1);
export function surfaces(model){
 return [...model.panels,...model.beams].flatMap(part=>partTriangles(part).map(p=>({p,part})));
}

// Sweep a rectangle through the actual triangles. Measure height at the
// requested width and width at the requested height independently.
export function clearance({name,from,to,width,height},triangles){
 const k=from[0]===to[0]?2:0,w=2-k,center=from[w],y=from[1];
 if(to[w]!==center||to[1]!==y)throw Error('Нужен прямой горизонтальный проход');
 let left=Infinity,right=Infinity,head=Infinity;
 const hits=new Set();
 const a=Math.min(from[k],to[k]),b=Math.max(from[k],to[k]);
 for(const {part,p} of triangles){
  if(p.every(v=>v[1]<=y+tolerance)||p.every(v=>v[k]<a)||p.every(v=>v[k]>b))continue;
  const span=slice(clip(p,1,y+tolerance,1),k,a,b);
  if(!span.length)continue;
  for(const v of slice(span,w,center-width/2+tolerance,center+width/2-tolerance)){
   head=Math.min(head,v[1]-y);
   if(v[1]<y+height-tolerance)hits.add(part.id+' '+part.name);
  }
  const front=clip(span,1,y+height-tolerance,-1);
  if(!front.length)continue;
  const min=Math.min(...front.map(v=>v[w]-center)),max=Math.max(...front.map(v=>v[w]-center));
  if(min<=0)left=Math.min(left,Math.max(0,-max));
  if(max>=0)right=Math.min(right,Math.max(0,min));
 }
 return {name,width,height,clearWidth:left+right,clearHeight:head,hits:[...hits]};
}

// Mirror only the cut side of the actual half shell for the existing radial
// section solver. Keep all protruding ribs over the first two metres. The
// fictitious half and the rectangular extension never enter the area.
export function wingStudy(model,triangles=surfaces(model)){
 const {floor,openings}=model.levels;
 const halves=[];
 for(const {p,part} of triangles){
  if(part.kind==='floor'||p.every(v=>v[0]<=1e-7)||p.every(v=>v[1]<=floor+1e-6)||p.every(v=>v[1]>floor+2))continue;
  const right=clip(p,0,0,1);
  halves.push({p:right},{p:right.map(([x,y,z])=>[-x,y,z])});
 }
 const ring=profiles({triangles:halves},{peak:model.config.height+floor}).clear(floor+.00001,floor+2);
 const standing=area(ring)/2;
 const joint=clearance(model.levels.transition??openings[1],triangles);
 return {standing,extension:Math.max(0,20-standing),joint};
}

export function stairStudy(levels,triangles){
 let minHead=Infinity,maxError=0,samples=0;
 const paths=levels.accessPaths??levels.stairPaths.map(centres=>({centres,across:[1,0,0]}));
 for(const {centres,across} of paths)for(const [x,y,Z] of centres)for(const side of [-1,0,1]){
  const off=side*(levels.clearWidth/2-.001),X=x+off*across[0],z=Z+off*across[2];
  let below=-Infinity,above=Infinity;
  for(const {p:[a,b,c]} of triangles){
   if(X<Math.min(a[0],b[0],c[0])||X>Math.max(a[0],b[0],c[0])||z<Math.min(a[2],b[2],c[2])||z>Math.max(a[2],b[2],c[2]))continue;
   const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
   if(Math.abs(det)<1e-12)continue;
   const u=((b[2]-c[2])*(X-c[0])+(c[0]-b[0])*(z-c[2]))/det;
   const v=((c[2]-a[2])*(X-c[0])+(a[0]-c[0])*(z-c[2]))/det;
   if(Math.min(u,v,1-u-v)<-1e-7)continue;
   const hit=u*a[1]+v*b[1]+(1-u-v)*c[1];
   if(hit<=y+tolerance)below=Math.max(below,hit);
   else above=Math.min(above,hit);
  }
  minHead=Math.min(minHead,above-y);
  maxError=Math.max(maxError,y-below);
  samples++;
 }
 return {samples,minHead,maxError};
}

// Integrate horizontal intervals in 10 mm bands. Project clipped structural
// triangles over the first 2 m onto the actual floor polygons. A gap at an
// open doorway stays usable. Furniture and exterior planks do not add area.
export function standingStudy(model,triangles=surfaces(model),step=.01){
 const {floor}=model.levels;
 const decks=model.panels.filter(f=>f.kind==='floor'&&f.name!=='Входная площадка'&&f.p.every(p=>Math.abs(p[1]-floor)<1e-6));
 const zs=decks.flatMap(f=>f.p.map(p=>p[2]));
 if(!zs.length)return null;
 const start=Math.min(...zs),end=Math.max(...zs);
 const count=Math.ceil((end-start)/step);
 const dz=(end-start)/count;
 const rows=Array.from({length:count},()=>[]);
 function project(ring,isFloor){
  const z=ring.map(p=>p[2]);
  const first=Math.max(0,Math.ceil((Math.min(...z)-start)/dz-.5));
  const last=Math.min(count,Math.ceil((Math.max(...z)-start)/dz-.5));
  for(let i=first;i<last;i++){
   const h=start+dz*(i+.5),xs=[];
   for(let j=0;j<ring.length;j++){
    const a=ring.at(j-1),d=ring[j];
    if((a[2]>h)!==(d[2]>h))xs.push(a[0]+(d[0]-a[0])*(h-a[2])/(d[2]-a[2]));
   }
   xs.sort((a,b)=>a-b);
   for(let j=1;j<xs.length;j+=2){
    rows[i].push([xs[j-1],isFloor?1:0,isFloor?0:1],[xs[j],isFloor?-1:0,isFloor?0:-1]);
   }
  }
 }
 for(const f of decks)project(f.p,true);
 const ignored=new Set(['floor','linen','fabric','furniture','plant','deck','water']);
 for(const {part,p} of triangles){
  if(ignored.has(part.kind)||p.every(q=>q[1]<=floor+tolerance)||p.every(q=>q[1]>=floor+2))continue;
  const ring=slice(p,1,floor+tolerance,floor+2);
  if(ring.length>=3)project(ring,false);
 }
 let footprint=0,standing=0;
 for(const row of rows){
  let base=0,obstacle=0,prev;
  for(const [x,a,b] of row.sort((a,b)=>a[0]-b[0])){
   if(base>0){
    footprint+=(x-prev)*dz;
    if(!obstacle)standing+=(x-prev)*dz;
   }
   base+=a;obstacle+=b;prev=x;
  }
 }
 return {footprint,standing,step:dz};
}
