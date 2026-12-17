import {wetRoom} from './space-recess-plan.js';
import {pointInside} from './space-contours.js';

const eps=1e-8,seatFromWall=.317;
const distance=([x,z],[u,v])=>Math.hypot(u-x,v-z);
const mix=([x,z],[u,v],k)=>[x+(u-x)*k,z+(v-z)*k];
function projection([x,z],[u,v],[p,q],pad=0){
 const a=u-x,b=v-z;
 const t=((p-x)*a+(q-z)*b)/(a*a+b*b||1);
 return Math.min(1-pad,Math.max(pad,t));
}
const nearSegment=(a,b,{x,z,radius})=>distance([x,z],mix(a,b,projection(a,b,[x,z])))<=radius+eps;
// Two arms from the junction in the same direction would retrace each
// other, e.g. draw the basin branch through the centre of the WC.
const retraced=(a,node,b)=>distance(a,b)<=Math.abs(distance(a,node)-distance(b,node))+eps;
// Prefer both arms arriving from the house side of the junction. Count
// any distance doubled back along the outlet direction in the score.
function reverse([x,z],[a,b],[u,v]){
 const dx=u-a,dz=v-b;
 return Math.max(0,((x-a)*dx+(z-b)*dz)/Math.hypot(dx,dz));
}

// Reject every early crossing, including at a re-entrant vertex of a Duo.
// The final point alone may be on the house perimeter.
function crosses(ring,[x,z],[u,v]){
 const dx=u-x,dz=v-z;
 return ring.some(([p,q],i)=>{
  const [a,b]=ring.at(i-1),ex=p-a,ez=q-b,det=dx*ez-dz*ex;
  if(Math.abs(det)<eps)return false;
  const t=((a-x)*ez-(b-z)*ex)/det,k=((a-x)*dz-(b-z)*dx)/det;
  return t>=-eps&&t<1-eps&&k>=-eps&&k<=1+eps;
 });
}

function fixtures(plan){
 const c=plan?.best;
 if(!c||plan.error||plan.canopy)return null;
 const room=c.familyBath??c.publicWC;
 // The local +X of the public cabin runs from the installation towards
 // the pan. In the family wing wallWC() faces opposite the wing side.
 if(room?.wcCenter)return {kind:c.familyBath?'family':'public',wc:room.wcCenter,basin:room.basinCenter,
  forward:c.familyBath?[c.sign,0]:[room.u,-room.v]};
 if(c.activity||!c.bath||plan.settings?.purpose!=='home')return null;
 // Match vanity() and wallWC() in space-bath.js. The service wing can
 // move the installation behind the nominal left face of the room.
 const {s,l,a,b,split}=wetRoom(plan);
 const bay=c.services?.rooms?.find(q=>q.name==='utility'&&q.access==='bath');
 return {kind:'home',wc:[s*((bay?-bay.wall:l)+seatFromWall),b-.318],basin:[s*(l+split)/2,a+.266],forward:[s,0]};
}

function projections(base,floor){
 const supports=[];
 for(const part of [base,base?.terrace]){
  for(const [i,pile] of (part?.piles??[]).entries()){
   const {id,x,z}=pile,cap=part.caps?.[i];
   const radius=Math.max(...[...pile.p,...(cap?.p??[])].map(([u,,v])=>Math.hypot(u-x,v-z)));
   const support={id,x,z,radius};
   if(pointInside(floor,x,z)||floor.some((p,j)=>nearSegment(p,floor.at(j-1),support)))supports.push(support);
  }
 }
 return supports;
}

function gap(p,ring){
 let best=Infinity;
 for(let i=0;i<ring.length;i++){
  const a=ring.at(i-1),b=ring[i];
  best=Math.min(best,distance(p,mix(a,b,projection(a,b,p))));
 }
 return best;
}
const spaceTo=(p,ring)=>pointInside(ring,...p)?0:gap(p,ring);

function drops(q,base,pool,f,world){
 const {floor,supports,basin,issues}=q;
 // Only test vertical point projections here. Floorboards and finish
 // still require openings. The vertical fit of the runs remains unknown.
 const parts=base?.parts??[...(base?.joists??[]),...(base?.beams??[]),...(base?.braces??[]),...(base?.sleepers??[])];
 const solids=parts.filter(p=>!['board','layer','pile','cap'].includes(p.kind)).map(p=>p.p.map(([x,,z])=>[x,z]));
 if(pool.length)solids.push(pool);
 if(basin){
  if(supports.some(o=>nearSegment(basin,basin,o)))issues.push('basin-support');
  else if(solids.some(r=>spaceTo(basin,r)<=eps))issues.push('basin-drop');
 }
 if(!(Math.abs(Math.hypot(...f.forward)-1)<eps)){issues.push('wc-drop');return}
 // wallWC() places the seat axis 317 mm from its wall. Search inside
 // the 130 mm deep rear reservation and the 530 mm wide back panel.
 // The 5 mm sample grid ranks plan space, without sizing any opening.
 const [u,v]=f.forward,[x,z]=f.wc;
 const depth=.13,mid=depth/2,side=.53/2;
 const at=(d,s)=>world([x+(d-seatFromWall)*u-s*v,z+(d-seatFromWall)*v+s*u]);
 const centre=at(mid,0);
 const nearby=solids.filter(r=>spaceTo(centre,r)<=Math.hypot(mid,side)+mid);
 let best=0,bias=Infinity,underCap=true;
 function consider(d,s){
  let room=Math.min(d,depth-d,side-Math.abs(s));
  const offset=(d-mid)**2+s*s;
  if(room<best-eps||(room<=best+eps&&offset>=bias))return;
  const p=at(d,s);
  for(const o of supports)room=Math.min(room,Math.hypot(p[0]-o.x,p[1]-o.z)-o.radius);
  if(room<=eps)return;
  underCap=false;
  if(!pointInside(floor,...p))return;
  room=Math.min(room,gap(p,floor));
  for(const r of nearby)room=Math.min(room,spaceTo(p,r));
  if(room<=eps||room<best-eps||(room<=best+eps&&offset>=bias))return;
  best=room;bias=offset;q.drop=p;
 }
 consider(mid,0);
 if(best<mid-eps){
  const step=5;
  for(let d=step;d<depth*1000;d+=step)for(let s=step-side*1000;s<side*1000;s+=step)consider(d/1000,s/1000);
 }
 if(!q.drop)issues.push(underCap?'wc-support':'wc-drop');
}

function trace(q,pool){
 const {drop:start,floor,supports,issues}=q;
 const branch=!!q.basin&&!issues.includes('basin-support')&&!issues.includes('basin-drop');
 const basin=branch?q.basin:start;
 const blocked=p=>supports.some(o=>nearSegment(p,p,o));
 const clear=(a,b)=>!supports.some(o=>nearSegment(a,b,o))&&!crosses(floor,a,b)&&
  (!pool.length||!crosses(pool,a,b)&&!pointInside(pool,...b));
 // Try a common junction, favouring short combined runs in plan.
 // Additional bends are drawn around projected caps, not through
 // the foundations. No pipe diameter or assumed setback is introduced.
 const middle=mix(start,basin,.5),bends=[];
 for(const o of supports)if(nearSegment(start,basin,o)){
  for(const sign of [-1,1])for(const side of [-1,1]){
   bends.push([o.x+sign*o.radius,o.z+side*o.radius]);
  }
 }
 let best,partial;
 for(const [i,b] of floor.entries()){
  const a=floor.at(i-1);
  if(distance(a,b)<eps)continue;
  // Avoid the exact corners of the rim, where two panels meet.
  const samples=new Set([.25,.5,.75,...[start,basin,middle].map(p=>projection(a,b,p,.05))]);
  for(const t of samples){
   const exit=mix(a,b,t);
   if(blocked(exit)||best&&distance(start,exit)>=best.cost)continue;
   const join=mix(start,exit,projection(start,exit,basin,.15));
   for(const node of [start,join,mix(middle,exit,.25),mix(middle,exit,.5),...bends]){
    const length=distance(start,node)+distance(node,exit);
    if((best&&length>=best.cost)||!pointInside(floor,...node))continue;
    if(node!==start&&(retraced(start,node,exit)||!clear(start,node)))continue;
    if(!clear(node,exit))continue;
    const route=node===start?[start,exit]:[start,node,exit];
    if(!partial||length<partial.length)partial={route,exit,length};
    const cost=length+distance(basin,node)+reverse(start,node,exit)+reverse(basin,node,exit);
    if(!branch||node===start||(best&&cost>=best.cost))continue;
    if(retraced(basin,node,start)||retraced(basin,node,exit)||!clear(basin,node))continue;
    best={cost,exit,route,branch:[basin,node]};
   }
  }
 }
 const path=best??partial;
 if(!path){issues.push('route');return}
 q.exit=path.exit;
 q.route=path.route;
 if(best)q.branch=best.branch;
 else if(branch)issues.push('branch');
}

// All points are world [X,Z] in metres, including translated annexes.
// floor is the house ring without terrace. wc marks the pan centre, not
// a hidden outlet fitting. drop is a possible crossing of the floor
// behind the pan. route goes drop → floor boundary (exit). The basin
// branch starts at its modelled drain and is omitted in WC-only mode.
// supports carry the enclosing radius of each pile and head in plan.
// Issues: floor or supports missing, *-support for caps, *-drop for a
// blocked or unknown penetration, route or branch not found. Even when issues is empty,
// floor penetrations, levels, slopes and external connections are unknown.
export function drainageRoute(plan,{base,plans=[]}={},wcOnly=false){
 const f=fixtures(plan);
 if(!f)return null;
 const {shell,best}=plan,world=p=>shell.world(...p);
 const wc=world(f.wc),basin=wcOnly?null:world(f.basin);
 const rings=plans.map(p=>p.ring.map(v=>[v.x,v.y]));
 const floor=rings.find(p=>pointInside(p,...wc)&&(!basin||pointInside(p,...basin)));
 const q={hypothesis:true,kind:f.kind,floor:floor??[],wc,drop:null,basin,exit:null,route:[],branch:[],supports:[],issues:[]};
 if(!floor){q.issues.push('floor');return q}
 q.supports=projections(base,floor);
 if(!q.supports.length){q.issues.push('supports');return q}
 const pool=best.pool?.sunken?best.pool.outer.map(world):[];
 drops(q,base,pool,f,world);
 if(q.drop)trace(q,pool);
 return q;
}
