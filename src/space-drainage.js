import {wetRoom} from './space-recess-plan.js';
import {pointInside} from './space-contours.js';

const eps=1e-8;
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
 if(room?.wcCenter)return {kind:c.familyBath?'family':'public',wc:room.wcCenter,basin:room.basinCenter};
 if(c.activity||!c.bath||plan.settings?.purpose!=='home')return null;
 // Match vanity() and wallWC() in space-bath.js. The service wing can
 // move the installation behind the nominal left face of the room.
 const {s,l,a,b,split}=wetRoom(plan);
 const bay=c.services?.rooms?.find(q=>q.name==='utility'&&q.access==='bath');
 return {kind:'home',wc:[s*((bay?-bay.wall:l)+.317),b-.318],basin:[s*(l+split)/2,a+.266]};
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

function trace(q,pool){
 const {wc,floor,supports,issues}=q;
 const basin=q.basin??wc;
 const blocked=p=>supports.some(o=>nearSegment(p,p,o));
 if(blocked(wc))issues.push('wc-support');
 if(q.basin&&blocked(basin))issues.push('basin-support');
 if(issues.includes('wc-support'))return;
 const branch=!!q.basin&&!issues.includes('basin-support');
 const clear=(a,b)=>!supports.some(o=>nearSegment(a,b,o))&&!crosses(floor,a,b)&&
  (!pool.length||!crosses(pool,a,b)&&!pointInside(pool,...b));
 // Try a common junction, favouring short combined runs in plan.
 // Additional bends are drawn around projected caps, not through
 // the foundations. No pipe diameter or assumed setback is introduced.
 const middle=mix(wc,basin,.5),bends=[];
 for(const o of supports)if(nearSegment(wc,basin,o)){
  for(const sign of [-1,1])for(const side of [-1,1]){
   bends.push([o.x+sign*o.radius,o.z+side*o.radius]);
  }
 }
 let best,partial;
 for(const [i,b] of floor.entries()){
  const a=floor.at(i-1);
  if(distance(a,b)<eps)continue;
  // Avoid the exact corners of the rim, where two panels meet.
  const samples=new Set([.25,.5,.75,...[wc,basin,middle].map(p=>projection(a,b,p,.05))]);
  for(const t of samples){
   const exit=mix(a,b,t);
   if(blocked(exit)||best&&distance(wc,exit)>=best.cost)continue;
   const join=mix(wc,exit,projection(wc,exit,basin,.15));
   for(const node of [wc,join,mix(middle,exit,.25),mix(middle,exit,.5),...bends]){
    const length=distance(wc,node)+distance(node,exit);
    if((best&&length>=best.cost)||!pointInside(floor,...node))continue;
    if(node!==wc&&(retraced(wc,node,exit)||!clear(wc,node)))continue;
    if(!clear(node,exit))continue;
    const route=node===wc?[wc,exit]:[wc,node,exit];
    if(!partial||length<partial.length)partial={route,exit,length};
    const cost=length+distance(basin,node)+reverse(wc,node,exit)+reverse(basin,node,exit);
    if(!branch||node===wc||(best&&cost>=best.cost))continue;
    if(retraced(basin,node,wc)||retraced(basin,node,exit)||!clear(basin,node))continue;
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
// a hidden outlet fitting. basin marks the modelled basin drain. route
// is for the WC only when basin is null. Otherwise the route
// goes WC → floor boundary (exit), branch goes basin → route vertex.
// supports carry the enclosing radius of each pile and head in plan.
// Issues: floor or supports missing, wc-support or basin-support overlap,
// route or branch not found. Even when issues is empty,
// floor penetrations, levels, slopes and external connections are unknown.
export function drainageRoute(plan,{base,plans=[]}={},wcOnly=false){
 const f=fixtures(plan);
 if(!f)return null;
 const {shell,best}=plan,world=p=>shell.world(...p);
 const wc=world(f.wc),basin=wcOnly?null:world(f.basin);
 const rings=plans.map(p=>p.ring.map(v=>[v.x,v.y]));
 const floor=rings.find(p=>pointInside(p,...wc)&&(!basin||pointInside(p,...basin)));
 const q={hypothesis:true,kind:f.kind,floor:floor??[],wc,basin,exit:null,route:[],branch:[],supports:[],issues:[]};
 if(!floor){q.issues.push('floor');return q}
 q.supports=projections(base,floor);
 if(!q.supports.length)q.issues.push('supports');
 const pool=best.pool?.sunken?best.pool.outer.map(world):[];
 trace(q,pool);
 return q;
}
