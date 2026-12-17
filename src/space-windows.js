import {sofaStorage} from './space-sofa-storage.js';
import {furnishHome} from './space-home-mix.js';
import {loftFit,loftPlan} from './space-loft-plan.js';
import {assignFlue,accountFlue} from './space-flue.js';
import {clip,section} from './room-envelope.js';
import {canopyPlan} from './space-canopy.js';
import {hammockPanels} from './space-hammock-plan.js';
import {serviceStudy} from './space-service-plan.js';
import {chairPlan} from './space-chair-plan.js';
import {teaPlan} from './space-tea-plan.js';
import {circulation} from './space-circulation.js';
import {rect} from './space-footprint.js';
import {publicWCShade} from './space-public-wc-plan.js';
import {area,cutBox,pointInside} from './space-contours.js';
import {mid,overlaps,glazingBands,deckTop,soffit,upperZone} from './space-zones.js';
import {spacePlan,spaceSettings} from './space-plan.js';
import {referenceGlazing} from './reference-glazing.js';
import {faceArea,fullPanel,connectPanels,facadeWindows,shellWindows,duoBays} from './space-daylight.js';

// The facade remains a set of original face keys. No new hole, broken
// panel or fictitious straight strip is added to the construction model.
const centroid=p=>p.reduce((a,v)=>a.map((x,i)=>x+v[i]/p.length),p[0].map(()=>0));
const upholsteryGap=.012;
function blockers(room,equipment=false,shadeWalls=false){
 const items=[];
 const add=(box,lo,hi,pad=.055,shape)=>{
  if(!box)return;
  const [l,r,a,b]=box;
  items.push([l-pad,r+pad,a-pad,b+pad,lo-.04,hi+(shape?pad:.04),shape]);
 };
 const c=room.best;
 // Daylight may pass through the planting zone. A physical appliance may not.
 for(const item of c?.items??[])if(equipment||item.purpose!=='garden'||item.kind==='divider'){
  if(shadeWalls&&item.kind==='wall'&&item.role!=='atlas'){
   // A tall bookcase can hide a pane across the tapering gap between
   // its back and the glazing. Cast its actual width onto the lining.
   const {x,z,w,d,u,v,yaw}=item;
   const edge=Math.max(...room.shell.floor.map(([a,b])=>(x-a)*v+(z-b)*u));
   const extra=Math.max(0,edge-d/2),back=rect(x-extra*v/2,z-extra*u/2,w,d+extra,yaw);
   add(back.box,0,item.h,.043,back.shape);
  }else add(item.box,0,item.h,.043,item.shape);
 }
 if(c?.publicWC){
  // The return meets the lining on every system, including hexa.
  const q=publicWCShade(c.publicWC,room.shell.floor);
  add(q.box,0,c.publicWC.h,.043,q.shape);
 }
 if(c?.sauna?.section){
  const s=c.sauna;
  add(s.box,0,s.h,.043,s.shape);
 }else if(c?.sauna){
  // Local +Z faces the entrance. The OUTER SIDE of the cabin faces the
  // shell. Follow that normal across the tapering gap to the floor edge,
  // keeping the adjacent facets and the space above the roof available.
  const s=c.sauna,side=Math.sign(s.x*s.u-s.z*s.v);
  const edge=Math.max(...room.shell.floor.map(([x,z])=>side*((x-s.x)*s.u-(z-s.z)*s.v)));
  const extra=Math.max(0,edge-s.w/2),shift=side*extra/2;
  const shade=rect(s.x+shift*s.u,s.z-shift*s.v,s.w+extra,s.d,s.yaw);
  add(shade.box,0,s.h,.043,shade.shape);
 }
 if(equipment&&c?.gantry){
  const {columns,trays,rings}=c.gantry;
  for(const q of columns)add(q.box,0,rings[0].y+.18,.05,q.shape);
  for(const q of trays)add(q.box,q.service,rings[q.level].y+.18,.045,q.shape);
 }
 if(c?.activity)return items;
 if(!c){
  for(const part of [...room.regions,...room.returns])add(part.box,0,part.name==='sofa'?.78:part.height);
 }else{
  add(c.bathBox,0,soffit,.12);
  for(const wing of c.familyBath?.wings??[])add(wing.box,0,soffit,.12);
  add(c.kitchenBox,0,2.1);add(c.wingBox,0,.92);add(c.tech,0,2.1);
  add(c.stove?.box,0,4,.16);
  for(const q of c.flue?.sweeps??[])add(q.box,q.lo,q.hi,.01);
  if(c.podium){
   add(c.podium.mount,.35,c.podium.mountTop+.02,.045);add(c.podium.hook,.84,1.35,.04);
  }
  add(c.stair,0,deckTop+.85);
  for(const post of c.loft?.posts??[])add(post.box,0,soffit);
  if(c.secondary)add(c.secondary.box,0,1.114);
  if(c.wardrobe?.sections?.length){
   for(const part of c.wardrobe.sections)add(part.box,0,c.wardrobe.height);
  }else add(c.storage.length?c.storageBox:null,0,c.wardrobe?2.01:.91);
  for(const bay of c.bays??[])add(bay.box,0,bay.name==='return'?2.01:bay.name==='pantry'?2.1:.88);
  // Only the wall bench has a scribed sill to the facets. With the
  // sofa facing the kitchen the space beside its end stays open.
  if(c.sofa?.facing!=='kitchen')add(c.seatBox,0,.45);
  if(c.sofa?.modules?.length){
   for(const {shape} of c.sofa.modules){
    const xs=shape.map(p=>p[0]),zs=shape.map(p=>p[1]);
    add([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],0,.84,upholsteryGap,shape);
   }
  }else if(c.sofa?.facing==='kitchen')add(c.seatBox,0,.84,upholsteryGap);
  else{
   const [l,r,a,b]=c.lounge;
   add(c.livingSide===1?[r-.56,r,a,b]:[l,l+.56,a,b],0,.84,.012);
  }
  add(c.bed,c.upper?deckTop:0,(c.upper?deckTop:0)+.72);
  for(const bed of c.extraBeds)add(bed,deckTop,deckTop+.55);
 }
 return items;
}

// A rectangular bound around a sloped module would close a perfectly
// clear window. Clip the lining to the actual six sides of the cushion.
function touchesModule(strip,shape){
 const [u,v]=centroid(shape);
 for(let i=0;i<shape.length&&strip.length;i++){
  const [a,b]=shape.at(i-1),[x,z]=shape[i];
  const side=(p,q)=>(x-a)*(q-b)-(z-b)*(p-a);
  const sign=Math.sign(side(u,v)),gap=upholsteryGap*Math.hypot(x-a,z-b);
  strip=clip(strip.map(([p,y,q])=>[p,y,q,sign*side(p,q)]),3,-gap,1);
 }
 return strip.length>0;
}
function occupied(triangles,boxes){
 for(const [l,r,a,b,low,high,shape] of boxes)for(const t of triangles){
  if(t.r<l||t.l>r||t.b<a||t.a>b)continue;
  const strip=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  const slab=clip(clip(strip,1,low,1),1,high,-1);
  if(slab.length&&(!shape||touchesModule(slab,shape)))return true;
 }
 return false;
}
// Segment against the same padded volumes as the glazing test. The
// planner stores floor coordinates first, so rays here use [x,z,y].
function visible(boxes,from,to){
 return !boxes.some(box=>{
  let low=0,high=1;
  for(let i=0;i<3;i++){
   const a=from[i],d=to[i]-a,l=box[2*i],r=box[2*i+1];
   if(Math.abs(d)<1e-8){
    if(a<l||a>r)return false;
    continue;
   }
   const t=(l-a)/d,u=(r-a)/d;
   low=Math.max(low,Math.min(t,u));high=Math.min(high,Math.max(t,u));
   if(low>high)return false;
  }
  return true;
 });
}

// Use the centre of the inner lining. Check a 240 mm study patch with
// 300 mm of free depth and a sightline from the occupied room. These
// points do not certify an appliance, duct route or installation.
function serviceCells(plan,items){
 const centers=new Map(),c=plan.best,boxes=items.slice();
 const wet=new Set(c.sauna?.section?.patches.map(q=>q.key));
 for(const {key,p,fragment,virtual} of plan.shell.triangles){
  if(virtual||fragment||wet.has(key))continue;
  // Recover the ordered perimeter of the lining fan without weighting
  // the first corner once for each triangle.
  if(!centers.has(key))centers.set(key,[p[0],p[1]]);
  centers.get(key).push(p[2]);
 }
 if(c.upper)boxes.push([...c.deckBox,soffit,deckTop+.56]);
 if(!c.activity&&c.sofa?.facing!=='kitchen')boxes.push([...c.seatBox,0,1.55]);
 const clear=[c.stove?.clear,c.wardrobe?.clear].filter(Boolean).map(mid);
 const poses=(c.activity?c.paths.flat():[mid(c.lounge),mid(c.dressing),...c.paths[1],...c.paths[2],...clear]).map(p=>[...p,1.52]);
 return plan.cells.flatMap(({key})=>{
  const patch=centers.get(key);
  if(!patch)return [];
  const [x,y,z]=centroid(patch),reach=1-.30/Math.max(.30,Math.hypot(x,z));
  const l=Math.min(x,x*reach)-.12,r=Math.max(x,x*reach)+.12;
  const a=Math.min(z,z*reach)-.12,b=Math.max(z,z*reach)+.12;
  if(boxes.some(([L,R,A,B,lo,hi])=>lo<y+.12&&hi>y-.12&&l<R&&r>L&&a<B&&b>A))return [];
  if(!poses.some(p=>visible(boxes,p,[x,z,y])))return [];
  return [{key,p:[x,z],y}];
 });
}

// Check the glass at seated eye height, not just its centroid. Sample
// three positions along the bench and reject rays through tall joinery.
function seatView(c,triangles,boxes){
 if(!c||c.activity)return false;
 const eye=1.15,line=section(triangles,1,eye);
 if(line.length<2)return false;
 let span=0,x,z;
 for(const [a,,b] of line)for(const [u,,v] of line){
  const d=Math.hypot(u-a,v-b);
  if(d>span){span=d;x=(a+u)/2;z=(b+v)/2}
 }
 if(span<.3)return false;
 const [l,r,a,b]=c.seatBox,s=c.livingSide,across=c.sofa?.facing==='kitchen';
 // Turning the sofa swaps the seat axis. A person looking towards
 // the kitchen can turn to either side for a view past the sofa end.
 return [.5,.2,.8].some(t=>{
  const u=across?l+(r-l)*t:(s>0?l:r)+s*.28;
  const v=across?a+.28:a+(b-a)*t;
  if(!across&&s*(x-u)<.05)return false;
  return Math.hypot(x-u,z-v)<=3&&visible(boxes,[u,v,eye],[x,z,eye]);
 });
}

// Let the existing loft fitter stop at a reveal only when it costs no
// usable headroom, landing or sleeping space. Keep the chosen plan and
// seed. A deep cut or a loft with additional berths is left untouched.
function reveal(room,windows){
 const c=room.best;
 if(!c?.studio||!c.upper||room.pair||c.extraBeds.length)return;
 const z=c.stair[2]+.6;
 let loft=upperZone({...room.bands,windows},room.shell,c.sign,z,c.bed,c.stair,
  {edge:c.edge,front:c.deckBox[3]-z,compact:true});
 const fit=loft&&c.loft&&loftFit(room,{...c,...loft});
 if(fit)loft={...loft,...fit};
 if(!loft||loft.level!==c.level||Math.abs(loft.upperArea-c.upperArea)>1e-8||
    Math.abs(loft.highArea-c.highArea)>1e-8||area(c.deckShape)-area(loft.deckShape)>.25)return;
 if(!fit)return loft;
 const covered=([l,r,a,b])=>area(cutBox(fit.deckShape,[l,r,a,b]))>=(r-l)*(b-a)-1e-7;
 if(c.flue?.hole){
  const [l,r,a,b]=c.flue.hole;
  if(!covered(c.flue.hole)||l<fit.deckBox[0]+.12||r>fit.deckBox[1]-.12||
     a<fit.deckBox[2]||b>fit.deckBox[3]-.12)return;
 }
 if(c.cinema){
  const {center:[x,,z],width,projector}=c.cinema,w=width/2+.058;
  if(!covered([x-w,x+w,z-.017,z+.037]))return;
  if(projector){
   const [u,,v]=projector;
   if(!covered([u-.15,u+.15,v-.12,v+.12]))return;
  }
 }
 const frame=c.loft;
 if([...frame.posts,...frame.beams].every(q=>covered(q.box)))return {...loft,loft:{...frame,fit}};
 // Re-seat the complete frame on the new slab. Only accept the change
 // if the original route, floor coverage and all support shoes survive.
 const old=new Set(frame.posts.map(q=>q.box));
 const occupied=c.occupied.filter(box=>!old.has(box));
 const next=loftPlan(room,{...c,...loft,occupied});
 if(!next||next.posts.length!==frame.posts.length||next.beams.length!==frame.beams.length||
    next.walk.unusable||next.walk.pockets!==c.walk.pockets||next.walk.reachable!==c.walk.reachable||
    Math.abs(next.footprint-frame.footprint)>1e-8)return;
 next.trim+=frame.trim;
 return {...loft,loft:next,walk:next.walk,occupied:[...occupied,...next.posts.map(q=>q.box)]};
}

function viewPair(room,candidate,goal,byKey){
 let best,score=Infinity;
 for(const a of candidate){
  if(!a.seated)continue;
  for(const b of a.neighbors){
   if(!b.seated||b.id<a.id)continue;
   const windows=[...a.conflicts,...b.conflicts];
   const cost=Math.hypot(a.x-goal.x,a.z-goal.z)+Math.hypot(b.x-goal.x,b.z-goal.z)+(windows.length?10:0);
   if(cost>=score)continue;
   const loft=windows.length?reveal(room,windows):null;
   if(windows.length&&!loft)continue;
   const items=[a,b];
   const revised=loft?.occupied&&blockers({...room,best:{...room.best,...loft}});
   if(revised&&items.some(v=>occupied(byKey.get(v.id),revised)||
      !seatView(room.best,byKey.get(v.id),revised)))continue;
   best={items,loft,revised};score=cost;
  }
 }
 return best;
}
function targets(room){
 const c=room.best;
 const target=(kind,box,y)=>{const [x,z]=mid(box);return {kind,x,y,z}};
 if(c?.activity){
  const first=c.items.filter(q=>q.kind==='station').slice(0,4);
  return first.length?first.map(q=>({kind:q.purpose,x:q.x,y:q.purpose==='garden'?1.94:1.43,z:q.z})):
   [{kind:'day',x:0,y:1.86,z:-1}];
 }
 if(!c)return room.regions.filter(r=>['desk','library','sofa','bed'].includes(r.name))
  .map(r=>target(r.name,r.box,r.name==='bed'?1.62:1.45)).slice(0,3);
 const [x,z]=mid(c.lounge),[k]=mid(c.kitchen);
 // Seek a seated view, a lateral working light and a high view for the
 // sleeper. These are geometric priorities, not lux or a sun study.
 return [{kind:'living',x:x+c.livingSide*.65,y:1.39,z},
  {kind:'kitchen',x:k-c.sign*.32,y:1.62,z:c.z+1.24},
  target('sleep',c.bed,c.upper?deckTop+1.24:1.43)];
}
// Orthographic sky openings, not a light level. Intersect the actual
// faces with the vertical projection of the planting lips. A high side
// window may look close to a tray and still contribute no top light.
function skyArea(room,f){
 const garden=room.best?.gantry;
 if(!garden||!f||f.bottom)return 0;
 const surface=f.p.map(([x,y,z])=>[...room.shell.local(x,z),y]);
 let lit=0;
 for(const t of garden.trays){
  const u=t.w/2-.02,v=t.d/2-.02;
  const projected=clip(surface,2,t.bottom+t.h,1).map(([x,z])=>[
   (x-t.x)*t.u-(z-t.z)*t.v,(x-t.x)*t.v+(z-t.z)*t.u]);
  lit+=area(cutBox(projected,[-u,u,-v,v]));
 }
 return lit;
}

function chooseSkylights(room,available,canTake,take,groups,settings,linked=false){
 const g=room.best?.gantry;
 if(!g)return;
 const top=available.filter(q=>q.sky>.001&&canTake(q)).sort((a,b)=>b.sky-a.sky);
 const limit=Math.ceil(g.trays.length*(settings.windows==='wide'?1.65:.92));
 if(linked&&top.length){
  // On the triangular grid several productive roof cells only touch at
  // a vertex. Complete a short path along shared edges across the crown.
  const items=[top[0]],wanted=new Set(top.slice(0,limit));
  take(top[0]);wanted.delete(top[0]);
  const crown=room.bands.profile.peak*.71;
  while(wanted.size){
   const queue=[...items],prev=new Map(items.map(v=>[v,null]));
   let target;
   for(const v of queue){
    if(wanted.has(v)){target=v;break}
    for(const n of v.neighbors)if(!prev.has(n)&&canTake(n)&&n.y>crown){
     prev.set(n,v);queue.push(n);
    }
   }
   if(!target)break;
   const path=[];
   for(let v=target;prev.get(v);v=prev.get(v))path.push(v);
   if(items.length+path.length>limit*2)break;
   for(const v of path.reverse()){
    if(!canTake(v))break;
    take(v);items.push(v);wanted.delete(v);
   }
  }
  groups.push({goal:{kind:'skylight'},items});return;
 }
 const picked=new Set();
 for(const q of top){
  if(picked.size>=limit)break;
  if(!canTake(q))continue;
  take(q);picked.add(q);
 }
 while(picked.size){
  const items=[picked.values().next().value];
  picked.delete(items[0]);
  for(const q of items)for(const other of q.neighbors)if(picked.delete(other))items.push(other);
  groups.push({goal:{kind:'skylight'},items});
 }
}

// A view across the basin, a second course above the view and a compact
// skylight over water. Never extend the row through the sauna to fill a quota.
function poolWindows(room,available,canTake,take,groups,settings){
 const {pool,sauna}=room.best,[x,z]=pool.center,[ex,ez]=room.entry;
 const distance=Math.hypot(x-ex,z-ez)||1,peak=room.bands.profile.peak;
 const dx=(x-ex)/distance+.12*(sauna?.v??0),dz=(z-ez)/distance+.12*(sauna?.u??0);
 const view=q=>-((q.x-x)*dx+(q.z-z)*dz)/(Math.hypot(q.x-x,q.z-z)||1)+.06*Math.abs(q.y-1.42);
 const low=available.filter(v=>v.y<2.1).sort((a,b)=>view(a)-view(b));
 const middle=available.filter(v=>v.y>=2.1&&v.y<=peak*.7).sort((a,b)=>view(a)-view(b));
 const above=v=>Math.hypot(v.x-x,v.z-z)-.28*v.y;
 const top=available.filter(v=>v.sky).sort((a,b)=>above(a)-above(b));
 const wall=[],sky=[];
 function extend(items,candidates,count){
  while(count-->0){
   const next=candidates.find(v=>canTake(v)&&(!items.length||items.some(n=>n.neighbors.has(v))));
   if(!next)break;
   take(next);items.push(next);
  }
 }
 const plunge=pool.mode==='plunge';
 extend(wall,low,plunge?3:5);
 extend(wall,middle,plunge?2:4);
 extend(sky,top,plunge?1:3);
 if(settings.windows==='wide'){
  extend(wall,low,2);extend(wall,middle,2);extend(sky,top,2);
 }
 if(wall.length)groups.push({goal:{kind:'pool'},items:wall});
 if(sky.length)groups.push({goal:{kind:'skylight'},items:sky});
}

function glazingOptions(model,room,skip){
 const faces=new Map(model.faces.map(f=>[f.faceKey,f])),byKey=new Map();
 // Keep complete face keys. The fitted sauna can borrow clerestory
 // light only when its entire clipped patch is above the door facade.
 const sauna=room.best?.sauna,pool=room.best?.pool,privateFaces=new Set();
 for(const {p,key} of sauna?.section?.patches??[])
  if(p.some(v=>v[2]<sauna.h))privateFaces.add(key);
 for(const t of room.shell.triangles){
  if(t.virtual||!t.key||skip.has(t.key)||privateFaces.has(t.key))continue;
  if(!byKey.has(t.key))byKey.set(t.key,[]);
  byKey.get(t.key).push(t);
 }
 const boxes=blockers(room,false,model.system!=='hexa'),candidate=[],placed=new Set();
 const level=room.best?.upper?room.best.deckBox:null;
 for(const [id,triangles] of byKey){
  const f=faces.get(id);
  if(!fullPanel(f,model.system)||triangles.some(t=>t.fragment))continue;
  const [X,y,Z]=centroid(f.p),[x,z]=room.shell.local(X,Z);
  const sky=pool?y>room.bands.profile.peak*.7&&pointInside(pool.inner,x,z):skyArea(room,f);
  const crown=model.system==='tria'&&room.best?.gantry;
  if(y<.96||y>room.bands.profile.peak*.93&&!sky&&!crown||occupied(triangles,boxes))continue;
  const seated=seatView(room.best,triangles,boxes);
  const conflicts=level?glazingBands({triangles},new Set([id])).filter(box=>overlaps(box,level)):[];
  if(conflicts.length&&!seated)continue;
  candidate.push({id,x,y,z,sky,seated,conflicts,area:faceArea(f.p)});
 }
 connectPanels(candidate,faces);
 const goals=targets(room),groups=[];
 const pair=viewPair(room,candidate,goals[0],byKey);
 if(pair?.loft)Object.assign(room.best,pair.loft);
 if(room.best)room.cells=serviceCells(room,blockers(room,true));
 // Do not spend the last two viable service panels when extending an
 // automatic group. Explicit panel assignments were excluded earlier.
 const free=new Set(room.cells?.map(v=>v.key));
 const take=v=>{placed.add(v);free.delete(v.id)};
 let reserved;
 const canTake=v=>!placed.has(v)&&!reserved?.(v)&&(free.size>2||!free.has(v.id));
 const fitsPair=items=>items.every(canTake)&&items.filter(v=>free.has(v.id)).length<=Math.max(0,free.size-2);
 const available=candidate.filter(v=>{
  if(v.conflicts.some(box=>overlaps(box,room.best.deckBox)))return false;
  if(pair?.revised){
   const triangles=byKey.get(v.id);
   if(occupied(triangles,pair.revised))return false;
   v.seated=seatView(room.best,triangles,pair.revised);
  }
  return true;
 });
 const allowed=new Set(available);
 for(const v of available)for(const other of v.neighbors)if(!allowed.has(other))v.neighbors.delete(other);
 function selected(){
  const panels=[...placed].map(({id,x,y,z,seated,area})=>({id,x,y,z,seated,area,
   outline:faces.get(id).p.map(([u,,v])=>room.shell.local(u,v))}));
  return {panels,groups:groups.map(g=>({kind:g.goal.kind,keys:g.items.map(v=>v.id)}))};
 }
 return {room,available,groups,canTake,take,selected,pool,pair,goals,fitsPair,allowed,placed,
  reserve:predicate=>{reserved=predicate}};
}

function groupsFor(model,settings,options){
 const {room,available,groups,canTake,take,selected,pool,pair,goals,fitsPair,allowed,placed}=options;
 if(pool){
  poolWindows(room,available,canTake,take,groups,settings);
  return selected();
 }
 if(model.system==='tria'||model.system==='zome'){
  if(pair&&pair.items.every(v=>allowed.has(v))&&fitsPair(pair.items)){
   for(const v of pair.items)take(v);
   groups.push({goal:goals[0],items:pair.items});
  }
  facadeWindows(options,{purpose:room.settings?.purpose??room.mode,floor:room.shell.area,peak:room.bands.profile.peak,
   wide:settings.windows==='wide',front:-(room.rotation??0)*Math.PI/180});
  chooseSkylights(room,available,canTake,take,groups,settings,model.system==='tria');
  return selected();
 }
 const distance=(v,g)=>Math.hypot(v.x-g.x,v.z-g.z,(v.y-g.y)*(g.kind==='living'||g.kind==='sofa'?1.65:1.24));
 for(const goal of goals){
  if(pair&&goal.kind==='living'&&fitsPair(pair.items)){
   for(const v of pair.items)take(v);
   groups.push({goal,items:pair.items});continue;
  }
  let first,best=Infinity;
  for(const v of available){
   if(!canTake(v))continue;
   const d=distance(v,goal)-Math.min(3,v.neighbors.size)*.18-(goal.kind==='living'&&v.seated?1.5:0);
   if(d<best){best=d;first=v}
  }
  if(!first)continue;
  take(first);groups.push({goal,items:[first]});
 }
 const day=Math.max(6,Math.min(12,Math.round(room.shell.area*.23)));
 const budget=settings.windows==='wide'?Math.ceil(day*1.52):day;
 while(placed.size<budget){
  let at=null,part=null,best=-Infinity;
  for(const group of groups){
   const {items,goal}=group;
   if(goal.kind==='entrance')continue;
   for(const v of available){
    if(!canTake(v))continue;
    const touch=items.filter(n=>v.neighbors.has(n)).length;
    if(!touch)continue;
    // Filling the notch between two adjacent hexes has priority over
    // lengthening a straight row around the same belt.
    const delta=items[0],change=Math.abs(v.y-delta.y)>.38;
    const notch=touch>=2?1.8:0;
    const eyeLevel=v.y<2.1&&(goal.kind==='living'||goal.kind==='sofa'||goal.kind==='kitchen');
    const value=(eyeLevel?2.45:0)+(goal.kind==='living'||goal.kind==='sofa'?1.2:0)+notch+Number(change)*.45
     -distance(v,goal)*.54-Math.hypot(delta.x-v.x,delta.z-v.z)*.36-items.length*.85;
    if(value>best){best=value;at=v;part=group}
   }
  }
  if(!part)break;
  take(at);part.items.push(at);
 }
 chooseSkylights(room,available,canTake,take,groups,settings);
 return selected();
}

export function referenceCells(model,entry){
 const standard=referenceGlazing(model);
 const keys=new Set(model.faces.filter(f=>standard?standard.has(f.faceKey):
  f.referenceWindow??(!f.skirt&&f.n?.[2]>.7&&f.n[1]<.72)).map(f=>f.faceKey));
 for(const key of entry.entryCells??[])keys.delete(key);
 return keys;
}
export function spaceStudy(model,input={},entry={}){
 const settings=spaceSettings(input),faceted=model.system==='tria'||model.system==='zome';
 const light=settings.cover!=='panels';
 if(light)entry={...entry,manual:false,glass:new Set(),entryCells:new Set(),x:0,z:undefined,width:1.04,height:2.05};
 const auto=!light&&(model.system==='hexa'||faceted)&&!entry.manual&&settings.windows!=='reference';
 const glass=light?new Set():entry.manual?new Set(entry.glass):auto?new Set():referenceCells(model,entry);
 const skip=new Set(entry.entryCells??[]);
 for(const id of skip)glass.delete(id);
 const plan=spacePlan(model,settings,{...entry,glass,blocked:new Set([...glass,...skip])});
 for(const id of [settings.heat,settings.supply])if(id)skip.add(id);
 if(!plan.best){
  if(auto&&faceted)plan.windows=shellWindows(model,settings,entry,skip);
  return plan;
 }
 if(light)plan.canopy=canopyPlan(model,plan);
 const cells=new Set(glass),groups=[],panels=[];
 if(!plan.best.activity)assignFlue(model,plan,skip);
 const rooms=plan.annex?[plan,plan.annex]:[plan];
 const joint=auto&&!faceted&&plan.annex?.mode==='kids'?rooms.map(r=>glazingOptions(model,r,skip)):null;
 if(joint)duoBays(joint[0],joint[1],entry.yaw??0,settings.windows==='wide');
 for(const [index,room] of rooms.entries()){
  const study=auto?groupsFor(model,settings,joint?.[index]??glazingOptions(model,room,skip)):{groups:[],panels:[]};
  if(auto){
   room.glass=new Set(study.panels.map(f=>f.id));
   room.bands.windows=glazingBands(room.shell,room.glass);
   for(const id of room.glass){skip.add(id);cells.add(id)}
  }else{
   for(const f of model.faces)if(room.glass.has(f.faceKey)){
    const [X,y,Z]=centroid(f.p),[x,z]=room.shell.local(X,Z);
    study.panels.push({id:f.faceKey,x,y,z,area:faceArea(f.p),
     outline:f.p.map(([u,,v])=>room.shell.local(u,v))});
   }
  }
  if(room!==plan){
   room.windows={auto,manual:!!entry.manual,cells:room.glass,groups:study.groups,area:study.panels.reduce((s,v)=>s+v.area,0)};
   if(room.best?.activity){
    if(!auto)room.cells=serviceCells(room,blockers(room,true));
    room.cells=room.cells.filter(v=>!cells.has(v.key));
   }
  }
  if(room.best?.gantry&&!light){
   const g=room.best.gantry,keys=[];
   let projected=0;
   for(const f of model.faces)if(room.glass.has(f.faceKey)){
    const coverage=skyArea(room,f);
    if(coverage>1e-7){keys.push(f.faceKey);projected+=coverage}
   }
   g.daylight={keys,projected,fraction:Math.min(1,projected/g.plantArea)};
  }
  room.windowPanels=study.panels;panels.push(...study.panels);groups.push(...study.groups);
 }
 if(!plan.best.activity)accountFlue(plan);
 if(light)plan.cells=[];
 else if(!auto)plan.cells=serviceCells(plan,blockers(plan,true));
 plan.cells=plan.cells.filter(v=>!cells.has(v.key)&&v.key!==plan.best.flue?.key);
 plan.windows={auto,manual:!!entry.manual,cells,groups,area:panels.reduce((s,v)=>s+v.area,0)};
 for(const c of plan.variants){
  if(c.activity)continue;
  c.services=serviceStudy({...plan,best:c});
  if(c.hammock)Object.assign(c.hammock,hammockPanels(c));
  c.chestLitres=sofaStorage({...plan,best:c})?.litres??0;
  c.chairs=chairPlan({...plan,best:c});
  if(c.podium)continue;
  const tea=teaPlan(plan,c);
  if(!tea)continue;
  const walk=circulation(plan,{occupied:[...c.occupied,tea.box]});
  if(walk.unusable||walk.reachable<.9)continue;
  c.tea=tea;
  const loss=area(cutBox(plan.bands.standing,tea.box));
  c.openArea-=loss;
  if(plan.best===c){
   plan.openArea=c.openArea;
   plan.useArea+=c.walk.pockets-walk.pockets;
   if(plan.totals){
    plan.totals.open-=loss;
    plan.totals.reachable+=walk.reachable-c.walk.reachable;
    plan.totals.pockets+=walk.pockets-c.walk.pockets;
    plan.totals.use+=c.walk.pockets-walk.pockets;
   }
  }
  c.walk=walk;
 }
 if(!plan.best.activity&&!plan.pair){
  furnishHome(plan);
  if(plan.best.items.length)plan.cells=serviceCells(plan,blockers(plan,true));
 }
 return plan;
}
