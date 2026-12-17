import {add,sub,mul,dist,mean,mag,unit,dot} from './geometry.js';
import {deckTop,overlaps,mid} from './space-zones.js';
import {area,cutBox} from './space-contours.js';

// A spatial reservation for the section view. No catalogue pipe size,
// installation clearance, roof flashing or combustion analysis is implied.
// The centring convention is the same six-node mean as hd6-reference.js.
function radius(points,center){
 return Math.min(...points.map((a,i)=>{
  const v=sub(points.at(i-1),a),r=dot(v,v);
  const t=r?Math.max(0,Math.min(1,dot(sub(center,a),v)/r)):0;
  return dist(add(a,mul(v,t)),center);
 }));
}
const square=([x,,z],r)=>[x-r,x+r,z-r,z+r];
const vertical=[0,1,0];
// Datums of the scene's stove model, relative to floor and slot centre.
export const stoveOutlet={height:1.076,behind:.086};

function* sockets(model,plan,blocked){
 const {shell}=plan;
 const panels=new Map();
 for(const t of shell.triangles){
  if(t.virtual||t.fragment)continue;
  if(!panels.has(t.key))panels.set(t.key,[...t.p]);
  else panels.get(t.key).push(t.p[2]);
 }
 for(const f of model.faces){
  const key=f.faceKey,lining=panels.get(key);
  if(f.kind!=='hex'||f.p.length!==6||lining?.length!==6||f.bottom||f.skirt||
     blocked.has(key)||plan.glass.has(key)||plan.entryCells.has(key)||
     key===plan.settings.supply||key===plan.settings.heat)continue;
  const [X,y,Z]=mean(f.p),[a,b]=shell.local(X,Z),outer=[a,y,b],inner=mean(lining);
  if(inner[1]<2.52||mag(sub(outer,inner))<.04)continue;
  const margin=Math.min(radius(f.p,[X,y,Z]),radius(lining,inner));
  const axis=unit(sub(outer,inner));
  if(margin<.205||axis[1]<.385)continue;
  const neck=add(inner,mul(axis,-.196));
  yield {f,key,inner,outer,axis,margin,lining,neck};
 }
}

function finish(plan,socket,run){
 const {f,key,inner,outer,axis,margin,lining,neck}=socket;
 const outlet=add(outer,mul(axis,.23)),tip=add(outlet,mul(vertical,.482));
 const points=[...run.points,neck,inner,outer,outlet,tip];
 return {...run,key,points,inner,outer,axis,margin,lining,roof:f.p.map(([x,y,z])=>{
  const [u,v]=plan.shell.local(x,z);return [u,y,v];
 })};
}

const sweep=([x,y,z],[u,h,v],r)=>({
 box:[Math.min(x,u)-r,Math.max(x,u)+r,Math.min(z,v)-r,Math.max(z,v)+r],
 lo:Math.min(y,h)-r,hi:Math.max(y,h)+r
});

// A single bounding rectangle can include a corner outside the lining
// even though a diagonal connector is entirely inside. Subdivide only
// failed boxes. Every subinterval retains the full original clearance.
function fitsRun(shell,a,b,r=.073,depth=4){
 const {box}=sweep(a,b,r);
 if(shell.ceiling(box)>=Math.max(a[1],b[1])+.075)return true;
 if(!depth)return false;
 const m=mul(add(a,b),.5);
 return fitsRun(shell,a,m,r,depth-1)&&fitsRun(shell,m,b,r,depth-1);
}

function woodFlue(plan,c,ports){
 const {stove}=c,[x,z]=mid(stove.box),[nx,nz]=stove.face;
 const {height,behind}=stoveOutlet;
 const base=[x-nx*behind,height,z-nz*behind],riser=square(base,.135);
 // The studio reserves an outboard hearth. It never needs a second
 // penetration in the loft, the stair landing or the movable screens.
 const keep=[c.stair,c.landing,c.bed,...c.extraBeds??[],c.secondary?.bed,c.secondary?.box,
  c.upper&&c.deckBox,c.services?.panel?.box,c.services?.riser?.box].filter(Boolean);
 const obstructions=[...c.loft?.posts??[],...c.loft?.beams??[],
  ...(c.occupied??[]).filter(box=>box!==stove.box).map(box=>({box,lo:0,hi:2.1}))];
 const blocked=({box,lo,hi})=>keep.some(b=>overlaps(b,box))||plan.link?.blocks(box)||
  obstructions.some(q=>lo<q.hi&&hi>(q.lo??0)&&overlaps(box,q.box));
 if(blocked({box:riser,lo:height,hi:2.1}))return null;
 const collar=add(base,[0,.245,0]);
 let best;
 for(const socket of ports){
  const {neck,inner,axis}=socket;
  const reach=Math.hypot(neck[0]-base[0],neck[2]-base[2]);
  // Prefer a short offset above the vertical portion. The cap and
  // socket follow the two panel centres even on a rotated plan.
  const cost=reach+.10*neck[1]+.12*(1-axis[1]);
  if(reach>1.38||best&&best.cost<=cost)continue;
  const y=Math.max(2.15,neck[1]-Math.max(.38,reach*1.1));
  const shoulder=[base[0],y,base[2]];
  if(neck[1]-y<.18||dot(sub(neck,shoulder),axis)<0)continue;
  const sweeps=[sweep(base,shoulder,.083),sweep(shoulder,neck,.075),
   sweep(neck,inner,.075),sweep(inner,inner,.175)];
  if(sweeps.some(blocked)||!fitsRun(plan.shell,base,shoulder,.083)||
     !fitsRun(plan.shell,shoulder,neck,.075))continue;
  best=finish(plan,socket,{kind:'wood',cost,riser,hole:null,sweeps,points:[base,collar,shoulder]});
 }
 return best??null;
}

export function fluePlan(model,plan,c=plan.best,blocked=new Set()){
 if(!c||model.system!=='hexa'||plan.settings.cover&&plan.settings.cover!=='panels')return null;
 const ports=sockets(model,plan,blocked);
 if(plan.settings.boiler==='wood')return c.stove?woodFlue(plan,c,ports):null;
 if(!c.boiler||!c.tech||plan.settings.boiler!=='gas')return null;
 const {shell}=plan,back=c.tech[2];
 const [x]=mid(c.tech),z=back+.15;
 const pipe=[x,1.755,z],turn=[x,1.898,z],rear=[x,1.898,back-.126];
 const keep=[...c.extraBeds,c.bed,c.secondary?.bed,c.landing,c.stair].filter(Boolean);
 const acceptable=q=>shell.ceiling(square(q,.074))>=q[1]+.074;
 if(!acceptable(turn)||!acceptable(rear))return null;
 let best;
 for(const socket of ports){
  // The vertical part rises from the rear service volume.
  const {neck,axis}=socket,[i,h,exit]=neck;
  const j=Math.min(back-.152,exit);
  const foot=[i,1.898,j],riser=square(foot,.135);
  // Finish any lateral offset above the slab. This keeps the shaft
  // behind the appliance with a rotated kitchen, clear of its top.
  const bend=[i,deckTop+.145,j];
  if(h<bend[1]+.085||exit-j>.49||-c.sign*i<1.79||dist(foot,rear)>1.38)continue;
  if(c.sign===1?riser[1]>c.bath[0]-.55:riser[0]<c.bath[1]+.55)continue;
  if(keep.some(q=>overlaps(riser,q))||plan.link?.blocks(riser))continue;
  if(!acceptable(foot)||!acceptable(neck)||!acceptable(bend)||dist(foot,rear)<.02)continue;
  const upper=[i-.115,i+.115,Math.min(j,exit)-.115,Math.max(j,exit)+.115];
  if(keep.some(q=>overlaps(upper,q))||shell.ceiling(upper)<bend[1]+.08)continue;
  if(c.upper&&overlaps(riser,c.deckBox)){
   if(riser[0]<c.deckBox[0]+.12||riser[1]>c.deckBox[1]-.12||riser[3]>c.deckBox[3]-.12)continue;
   if(shell.ceiling(riser)<deckTop+.024)continue;
  }
  // Validate the full span of the service connector, including seams
  // in the lining and changes in slope. It remains behind the wet core.
  if(!fitsRun(shell,rear,foot))continue;
  const cost=dist(rear,foot)+.22*(h-2.28)+.18*(1-axis[1]);
  if(best&&best.cost<cost)continue;
  best=finish(plan,socket,{kind:'gas',cost,riser,points:[pipe,turn,rear,foot,bend],
   hole:c.upper&&overlaps(riser,c.deckBox)?riser:null});
 }
 return best??null;
}

export function assignFlue(model,plan,blocked){
 for(const c of plan.variants)c.flue=fluePlan(model,plan,c,blocked);
 if(plan.best.flue)blocked.add(plan.best.flue.key);
}

export function accountFlue(plan){
 for(const c of plan.variants){
  const f=c.flue;
  if(!f?.hole)continue;
  // The sleeve reduces usable loft area if it falls in a clear height
  // band. Occupation of that hole must not win points in shape search.
  c.upperArea=Math.max(0,c.upperArea-area(cutBox(c.usable,f.hole)));
  c.highArea=Math.max(0,c.highArea-area(cutBox(c.high,f.hole)));
 }
 const main=plan.best.flue;
 if(main){
  plan.useArea=plan.standingArea-plan.best.walk.pockets+plan.best.upperArea;
  if(plan.totals)plan.totals.use=plan.useArea+area(plan.annex.bands.standing)-plan.annex.walk.pockets;
 }
}

// Decompose the slab around the sleeve. The common clipping routine
// still meets the actual lining at the four outside edges.
export function deckPieces(c){
 let pieces=[c.deckBox];
 for(const hole of [c.flue?.hole,c.services?.panel?.box]){
  if(!hole)continue;
  const [u,v,i,j]=hole,parts=[];
  for(const q of pieces){
   if(!overlaps(hole,q)){parts.push(q);continue}
   const [l,r,a,b]=q,x=Math.max(l,u),z=Math.min(r,v);
   parts.push([l,x,a,b],[z,r,a,b],[x,z,a,Math.min(i,b)],[x,z,Math.max(j,a),b]);
  }
  pieces=parts.filter(q=>q[0]+1e-6<q[1]&&q[2]+1e-6<q[3]);
 }
 return pieces;
}
