import {constructionBase} from './construction-base.js';
import {deckGround} from './deck.js';
import {relief} from './terrain.js';
import {TERRAIN_SIZE,TERRAIN_SEGMENTS,traceTerrainSegment} from './forest-terrain.js';
import {area,cutBox,pointInside} from './space-contours.js';
import {mid,overlaps,mirror} from './space-zones.js';
import {counterRun} from './space-counter-run.js';

// Sketch envelopes, not pipe diameters, invert gradients or service clearances.
const width=.12,height=.10,access=.06,reserveWidth=width+2*access,r=reserveWidth/2;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const boxAt=([x,z],w,d=w)=>[x-w/2,x+w/2,z-d/2,z+d/2];
const corners=([l,h,a,b])=>[[l,a],[h,a],[h,b],[l,b]];
const bounds=poly=>{
 const x=poly.map(p=>p[0]),z=poly.map(p=>p[1]);
 return [Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)];
};
const hits=(poly,box)=>area(cutBox(poly,box))>1e-10;
const step=TERRAIN_SIZE/TERRAIN_SEGMENTS,half=TERRAIN_SIZE/2;

// terrain.js samples the triangular lattice at (worldX + 4, worldZ).
// On each triangle the maximum over a clipped polygon is at a vertex:
// check the polygon boundary crossings and enclosed lattice vertices.
function groundMax(shell,poly){
 const ring=poly.map(p=>{const [x,z]=shell.world(...p);return [x+4,z]});
 const [l,h,a,b]=bounds(ring);
 const ground=(x,z)=>deckGround+relief(x-4,z);
 const nodes=ring.map(([x,z])=>({x,z,y:ground(x,z)}));
 let top=-Infinity;
 for(let i=0;i<nodes.length;i++)
  for(const p of traceTerrainSegment(nodes.at(i-1),nodes[i],ground))top=Math.max(top,p.y);
 const first=x=>Math.ceil((x+half)/step)*step-half;
 for(let x=first(l);x<=h;x+=step)for(let z=first(a);z<=b;z+=step)
  if(pointInside(ring,x,z))top=Math.max(top,ground(x,z));
 return top;
}

// A merged stage.deck no longer contains per-member IDs. Reproduce the same
// constructionBase inputs as ExteriorStage.syncDeck. Never infer piles from
// just the terrace support ring, which omits all house piles and their caps.
const cache=new WeakMap();
export function underfloorBase(stage){
 const {model,plans,accessories,deck,entryPreview}=stage;
 if(!model||!plans?.[0]?.ring?.length||!deck?.children?.some(o=>o.name==='base-beam'))return;
 const prev=cache.get(deck);
 if(prev?.model===model&&prev.plans===plans&&prev.accessories===accessories&&prev.entryPreview===entryPreview)return prev.base;
 const base=constructionBase(model,{...accessories,deck:plans[0].width},plans,entryPreview?.userData);
 cache.set(deck,{model,plans,accessories,entryPreview,base});
 return base;
}
function localPart(part,shell){
 const poly=part.p.map(([x,,z])=>shell.local(x,z));
 return {poly,box:bounds(poly),id:part.id,top:part.top,bottom:part.bottom,kind:part.kind};
}
function supportData(base,shell){
 return [base,base.terrace].flatMap(b=>b.piles.map(({id,x,z,top,bottom,central,terrace},i)=>{
  const cap=b.caps[i],[u,v]=shell.local(x,z);
  return {id,x:u,z:v,radius:distance([x,z],[b.piles[i].p[0][0],b.piles[i].p[0][2]]),
   top,bottom,central:!!central,terrace:!!terrace,headY:cap.top,headBottom:cap.bottom,
   headRadius:distance([x,z],[cap.p[0][0],cap.p[0][2]])};
 }));
}
const obstructed=(parts,box)=>parts.some(p=>overlaps(box,p.box)&&hits(p.poly,box));
function terminal([l,h,a,b],target,parts){
 // Stop against the underside of the boards. No hole is cut through the
 // boards or finish. The riser may shift within its assigned wet zone.
 const samples=(lo,hi,p)=>{
  const min=lo+r+.01,max=hi-r-.01,values=[];
  if(min>max)return values;
  values.push(Math.max(min,Math.min(p,max)),max);
  for(let u=min;u<max;u+=.05)values.push(u);
  return values;
 };
 const xs=samples(l,h,target[0]),zs=samples(a,b,target[1]);
 const choices=xs.flatMap(x=>zs.map(z=>[x,z]));
 choices.sort((u,v)=>distance(u,target)-distance(v,target));
 return choices.find(p=>!obstructed(parts,boxAt(p,reserveWidth)));
}

// Sweep the full square around a segment, including both ends and bends.
function sweep([x,z],[u,v]){
 if(x>u)return sweep([u,v],[x,z]);
 if(x===u||z===v)return corners([x-r,u+r,Math.min(z,v)-r,Math.max(z,v)+r]);
 const m=v>z?r:-r;
 return [[x-r,z-m],[x+r,z-m],[u+r,v-m],[u+r,v+m],[u-r,v+m],[x-r,z+m]];
}
function route(a,b,site){
 const {shell,posts,y}=site;
 const direct=sweep(a,b),blockers=posts.filter(p=>hits(direct,p.box));
 const options=[[a,b],[a,[a[0],b[1]],b],[a,[b[0],a[1]],b]];
 for(const {box:[l,h,m,n]} of blockers){
  const gap=r+.018;
  for(const corner of corners([l-gap,h+gap,m-gap,n+gap]))options.push([a,corner,b]);
 }
 const length=path=>path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0);
 for(const path of options.sort((u,v)=>length(u)-length(v))){
  const points=path.filter((p,i)=>!i||distance(path[i-1],p)>1e-8);
  const strips=points.slice(1).map((p,i)=>sweep(points[i],p));
  if(strips.some(poly=>posts.some(p=>overlaps(bounds(poly),p.box)&&hits(poly,p.box))))continue;
  const ground=Math.max(...strips.map(poly=>groundMax(shell,poly)));
  if(ground+aboveTerrain<=y-height/2)return {points,strips,ground,length:length(points)};
 }
}

// Exterior stub below the wall, possibly still under the terrace. It does
// not represent a known connection to a municipal network or a well.
function feeds(ring,point){
 const sign=Math.sign(ring.reduce((s,[x,z],i)=>s+x*ring.at(i-1)[1]-z*ring.at(i-1)[0],0));
 const out=[];
 for(let i=0;i<ring.length;i++){
  const [x,z]=ring.at(i-1),u=ring[i][0]-x,v=ring[i][1]-z,len=Math.hypot(u,v);
  if(len<1e-6)continue;
  const t=((point[0]-x)*u+(point[1]-z)*v)/(len*len);
  for(const k of [Math.min(.94,Math.max(.06,t)),.5,.25,.75]){
   const q=[x+k*u-sign*.26*v/len,z+k*v+sign*.26*u/len];
   if(!pointInside(ring,...q)&&!hits(ring,boxAt(q,reserveWidth)))out.push(q);
  }
 }
 return out.sort((a,b)=>distance(a,point)-distance(b,point));
}

// A removable-floor hypothesis only. It never credits storage or edits
// floor members. A successful envelope still intersects the listed decking
// and, on a wet floor, the finish and potentially unmodelled heating circuits.
function lockerStudy(plan,base,members,strips){
 const c=plan.best,{shell}=plan;
 if(!c.dressing||!c.paths||!c.occupied)return null;
 const blocked=[...c.occupied,c.sofaBed,c.stove?.clear,c.work].filter(Boolean);
 const paths=c.paths.flatMap(path=>path.slice(1).map(([x,z],i)=>{
  const [u,v]=path[i],a=plan.width/2;
  return [Math.min(u,x)-a,Math.max(u,x)+a,Math.min(v,z)-a,Math.max(v,z)+a];
 }));
 const feet=box=>!blocked.some(p=>overlaps(p,box))&&
  area(cutBox(plan.bands.standing,box))>=(box[1]-box[0])*(box[3]-box[2])-1e-7;
 const [cx,cz]=mid(c.dressing);
 const sites=[];
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)sites.push([cx+i*.05,cz+j*.05]);
 sites.sort((p,q)=>distance(p,[cx,cz])-distance(q,[cx,cz]));
 for(const [w,d] of [[.5,.4],[.4,.5],[.4,.32],[.32,.4],[.30,.26],[.26,.30]]){
  for(const [x,z] of sites){
   const box=boxAt([x,z],w,d);
   if(box[0]<c.dressing[0]||box[1]>c.dressing[1]||box[2]<c.dressing[2]||box[3]>c.dressing[3])continue;
   if(paths.some(p=>overlaps(p,box))||!feet(box))continue;
   const margin=boxAt([x,z],w+.03,d+.03);
   if(obstructed(members,margin)||strips.some(p=>hits(p,margin)))continue;
   const stand=[[x-w/2-.30,z],[x+w/2+.30,z],[x,z-d/2-.30],[x,z+d/2+.30]].find(p=>{
    const foot=boxAt(p,.55);
    return feet(foot)&&paths.some(a=>overlaps(a,foot));
   });
   if(!stand)continue;
   // Compare an assumed 400 mm deep case with a 100 mm ground reserve.
   const ground=groundMax(shell,corners(margin)),depth=Math.min(.40,-ground-.10);
   if(depth<.20)continue;
   const affected=parts=>parts.filter(p=>hits(localPart(p,shell).poly,box)).map(p=>p.id);
   const cutBoards=affected(base.boards),cutLayers=affected(base.layers);
   if(!cutBoards.length)continue;
   return {hypothesis:true,box,depth,stand,cutBoards,cutLayers,ground,
    litres:Math.floor((w-.036)*(d-.036)*(depth-.05)*1000)};
  }
 }
 return null;
}

// Visual study only. The same removable unit fits either below a perimeter
// beam or behind the pantry shutters. Its box includes the moving cover.
const sharedHeat=plan=>['shared-wood','shared-gas'].includes(plan?.settings?.boiler)&&
 plan.best&&!plan.best.activity&&!plan.best.boiler&&!plan.best.stove&&!plan.best.flue&&!plan.canopy;
function cassetteSite(kind,x,y,z,yaw){
 const co=Math.cos(yaw),si=Math.sin(yaw),outside=kind==='underfloor';
 const at=(u,h,v)=>[x+co*u+si*v,y+h,z-si*u+co*v];
 const shape=corners([-.22,.22,-.13,.36]).map(([u,v])=>[x+co*u+si*v,z-si*u+co*v]);
 return {kind,origin:[x,y,z],yaw,shape,box:bounds(shape),point:at(0,.021,.159),
  view:{eye:outside?at(.205,.27,1.14):at(.086,.29,.97),target:at(0,0,.19),fov:outside?42:46}};
}

// Keep the full movement behind the closed tambour plane. The other
// inspection hatch and the pull-out tray below the appliance stay usable.
export function heatCassettePlan(plan){
 if(!sharedHeat(plan))return null;
 if(plan.underfloor?.heat)return plan.underfloor.heat;
 const c=plan.best;
 if(!c.tech||!plan.bands?.standing)return null;
 const [l,h,a,b]=c.tech,x=(l+h)/2;
 if(h-l<.60-1e-6||b-a<.60-1e-6)return null;
 const clear=[x-.28,x+.28,b+.002,b+.622];
 const obstacles=[...(c.occupied??[]),c.sofaBed,c.tea?.box,...(c.items??[]).map(q=>q.box),
  ...(c.chairs??[]).flatMap(q=>q.sweeps)];
 if(area(cutBox(plan.bands.standing,clear))<.56*.62-1e-6||
    obstacles.some(p=>p&&overlaps(clear,p))||plan.link?.blocks?.(clear))return null;
 const step=c.walk?.step??.05,feet=[x-.225,x+.225,b+.065,b+.55];
 if(c.walk?.strips?.some(([u,v,w])=>overlaps(feet,[u,u+w,v,v+step])))return null;
 return {...cassetteSite('cabinet',x,1.041,a+.17,0),clear};
}

// The service face is reached from outside. Leave the structural floor
// intact and reserve the swept volume, sightline and a place to crouch.
// Prefer the actual outer terrace course over a hidden house beam.
function exteriorCassette(stage,plan,base,members,strips,locker){
 const {shell,best:c}=plan,goal=mid(c.tech??c.kitchen);
 const beams=base.terrace.width>0?base.terrace.beams:base.beams;
 const rims=stage.plans.map(p=>(p.rim??p.ring).map(v=>shell.local(v.x,v.y)));
 const entry=stage.entryPreview,approach=entry?.userData?.approach;
 const pos=entry?.position,entryYaw=entry?.rotation?.y??0;
 const anchor=pos?shell.local(pos.x,pos.z):plan.threshold;
 const axis=pos?shell.local(pos.x+Math.sin(entryYaw),pos.z+Math.cos(entryYaw)):plan.entry;
 const options=[];
 for(const beam of beams){
  const [u,v]=shell.local(beam.a[0],beam.a[2]),[a,b]=shell.local(beam.b[0],beam.b[2]);
  const len=Math.hypot(a-u,b-v);
  for(const t of [.5,.26,.74]){
   if(Math.min(t,1-t)*len<.31)continue;
   const x=u+(a-u)*t,z=v+(b-v)*t;
   options.push({x,z,beam,yaw:Math.atan2(v-b,a-u),distance:distance(goal,[x,z])});
  }
 }
 for(const {x,z,beam,yaw} of options.sort((a,b)=>a.distance-b.distance)){
  if(anchor&&axis){
   const d=distance(anchor,axis),s=(axis[0]-anchor[0])/d,n=(axis[1]-anchor[1])/d;
   const facing=pos?1:-1;
   if(facing*((x-anchor[0])*s+(z-anchor[1])*n)>-1&&
      Math.abs(facing*((x-anchor[0])*n-(z-anchor[1])*s)-(approach?.offset??0))<
       (approach?.width??stage.accessories?.rampWidth??1.2)/2+1.5)continue;
  }
  for(const angle of [yaw,yaw+Math.PI]){
   const co=Math.cos(angle),si=Math.sin(angle);
   const local=([u,v])=>[(u-x)*co-(v-z)*si,(u-x)*si+(v-z)*co];
   const outlines=rims.map(p=>p.map(local));
   if(!outlines.some(p=>pointInside(p,0,-.10))||
      outlines.some(p=>hits(p,[-.35,.35,.30,1.24])))continue;
   const top=beam.bottom,low=top-.24;
   const site=cassetteSite('underfloor',x,top-.12,z,angle);
   if((locker&&overlaps(locker.box,site.box))||strips.some(p=>hits(p,site.box)))continue;
   const clear=corners([-.35,.35,-.145,1.24]).map(([u,v])=>[x+co*u+si*v,z-si*u+co*v]);
   const box=bounds(clear);
   if(members.some(p=>p.top>low-.035&&p.bottom<top-1e-7&&overlaps(box,p.box)&&hits(p.poly,box)))continue;
   const ground=groundMax(shell,clear);
   if(ground+.05>low)continue;
   return {...site,clear:box,ground,beam:beam.id};
  }
 }
 return null;
}

// Start with a low, continuous run. If a slope comes too close to the
// perimeter beam, cross it on the downhill side, then rise into a clear
// bay below the joists. Never move a support or lower the allowance.
const overhead=.04,aboveTerrain=.05;
function traceServices(shell,members,kitchen,bath,options,ceiling,stepped){
 const bottom=kind=>Math.min(...members.filter(p=>p.kind===kind).map(p=>p.bottom));
 const high=stepped?Math.min(bottom('joist'),bottom('brace')):ceiling;
 const low=stepped?bottom('beam'):ceiling;
 if(!Number.isFinite(high)||!(low<=high)||stepped&&low===high)return;
 const y=high-overhead-height/2,entryY=low-overhead-height/2;
 const obstacles=(top,bottom)=>members.filter(p=>p.top>bottom-height&&p.bottom<top-1e-8);
 const site={shell,y,posts:obstacles(high,y)};
 const link=route(kitchen,bath,site);
 if(!link)return;
 const lower=stepped?obstacles(low,entryY):null;
 const crossing=stepped?obstacles(high,entryY):null;
 let trunk;
 for(const option of options){
  if(trunk&&option.d>=trunk.length)break;
  const {feed,target,d}=option;
  if(!stepped){
   const path=route(feed,target,site);
   if(path&&(!trunk||path.length<trunk.length))trunk={...path,...option};
   continue;
  }
  // Sample the rise on the inlet axis, from just inside the wall to
  // 1.2 m into the bay. Check the full square along both legs and riser.
  for(let offset=.26+reserveWidth;offset<=Math.min(d,.26+1.2);offset+=.05){
   const elbow=feed.map((v,i)=>v+(target[i]-v)*offset/d);
   if(obstructed(crossing,boxAt(elbow,reserveWidth)))continue;
   const strip=sweep(feed,elbow);
   if(lower.some(p=>hits(strip,p.box)))continue;
   const ground=groundMax(shell,strip);
   if(ground+aboveTerrain>entryY-height/2)continue;
   const path=route(elbow,target,site);
   if(!path)continue;
   const length=offset+path.length;
   if(!trunk||length<trunk.length)trunk={...path,...option,length,entryGround:ground,
    strips:[strip,...path.strips]};
   if(length<=d+1e-7)break;
  }
 }
 if(!trunk)return;
 const ground=Math.max(link.ground,trunk.ground);
 const clearHeight=Math.min(high-ground,stepped?low-trunk.entryGround:Infinity);
 return {link,trunk,y,entryY,ceiling:high,ground:Math.max(ground,trunk.entryGround??-Infinity),clearHeight};
}

// The static catalogue already has the measured foundation. In the editor
// the same parts are obtained from the live deck, including revisions.
// A horizontal pull-out envelope. Keep a clear path for the empty cassette
// all the way beyond the deck edge, not just under the building footprint.
function serviceReservoir(plan,stage,base,members,strips,ring,trunk,entryY,y,locker,heat){
 const {shell}=plan;
 const top=Math.min(...members.filter(p=>p.kind!=='pile').map(p=>p.bottom))-.035;
 const posts=members.filter(p=>p.kind==='pile');
 const rims=stage.plans.flatMap(p=>(p.rim??p.ring).map(v=>shell.local(v.x,v.y)));
 const target=trunk.feed,options=[];
 for(const sign of [-1,1])for(const axis of [0,1]){

  const outer=Math.max(...rims.map(v=>sign*v[axis]));
  const edge=Math.max(...ring.map(v=>sign*v[axis]));
  for(let lateral=-3.6;lateral<=3.61;lateral+=.2){
   const at=(u,v)=>axis?[lateral+u,sign*v]:[sign*v,lateral+u];
   for(const w of [.94,.64])for(const depth of [2.05,1.35]){
    const rect=(a,b,pad)=>bounds([at(-w/2-pad,a),at(w/2+pad,b)]);
    let front=edge-.12;
    while(front>0&&!corners(rect(front-depth,front,.025)).every(p=>pointInside(ring,...p)))front-=.2;
    if(front<=0)continue;
    const back=front-depth,box=rect(back,front,0),clear=rect(back-.035,outer+depth+.75,.065);
    if(area(cutBox(ring,box))<w*depth-.001)continue;
    if(obstructed(posts,clear)||strips.some(p=>hits(p,clear))||
     [locker?.box,heat?.clear].some(q=>q&&overlaps(q,clear)))continue;
    if(plan.threshold&&overlaps(boxAt(plan.threshold,2.6),clear))continue;
    const ground=groundMax(shell,corners(clear));
    const h=Math.min(.36,Math.floor((top-ground-.065)*100)/100);
    if(h<.16)continue;
    const port=at(0,back-.18);
    const litres=Math.floor((w-.10)*(depth-.12)*(h-.075)*1000);
    options.push({box,clear,top,ground,h,litres,axis,sign,slide:outer+.35-back,port,
     rank:litres-distance(port,target)*6});
   }
  }
 }

 options.sort((a,b)=>b.rank-a.rank);
 for(const [to,level] of [[target,entryY],...trunk.points.map(p=>[p,y])]){
 const barriers=members.filter(p=>p.top>level-.055&&p.bottom<level+.055);
 for(const q of options){
  const obstacles=[...barriers,{box:q.clear,poly:corners(q.clear)}];
  const link=route(q.port,to,{shell,y:level,posts:obstacles});
  if(!link||link.strips.some(poly=>hits(poly,q.clear)))continue;
  const [x,z]=q.port;
  const face=[x,q.top-q.h/2,z];face[q.axis*2]+=.18*q.sign;
  const join=[x,face[1],z];
  if(groundMax(shell,corners(boxAt(q.port,.18)))+.05>Math.min(level,face[1])-.025)continue;
  if(obstructed(barriers,boxAt(q.port,.28)))continue;
  return {...q,connector:[face,join,...link.points.map(([u,v])=>[u,level,v])]};
 }
 }
 return null;
}

export function underfloorPlan(stage,plan,foundation){
 const result={hypothesis:true,lanes:[],locker:null,heat:null,width,access,height,reserveWidth,
  length:0,clearHeight:null,supports:[],reason:'base'};
 const c=plan?.best,shell=plan?.shell;
 if(!stage||!c?.kitchen||!c.bath||!shell?.world||!shell.local)return result;
 const base=foundation??underfloorBase(stage);
 if(!base?.boards.length||!base.piles.length)return result;
 result.supports=supportData(base,shell);
 const members=base.parts.filter(p=>!['board','layer'].includes(p.kind)).map(p=>localPart(p,shell));
 const ceiling=Math.min(...members.filter(p=>p.kind!=='pile').map(p=>p.bottom));
 const soffit=Math.min(...base.boards.map(p=>p.bottom));
 const lowest=ceiling-overhead-height/2;
 if(!Number.isFinite(lowest)||soffit<=lowest)return {...result,reason:'floor'};
 const barriers=members.filter(p=>p.top>lowest-height/2&&p.bottom<soffit-1e-7);
 const {sign:s}=c,[l,h,a]=mirror(s,c.bath);
 const kitchen=terminal(c.kitchen,[s*counterRun(c).sink,c.z+.328],barriers);
 if(!kitchen)return {...result,reason:'kitchen'};
 const bath=terminal(c.familyBath?.hall??c.bath,c.familyBath?.basinCenter??[s*(l+.065+Math.min(c.jamb-.054,h-.985))/2,a+.331],barriers);
 if(!bath)return {...result,reason:'bath'};
 const rings=stage.plans.map(p=>p.ring.map(v=>shell.local(v.x,v.y)));
 const ring=rings.find(p=>pointInside(p,...kitchen)&&pointInside(p,...bath));
 if(!ring)return {...result,reason:'floor'};
 const options=[['bath',bath],['kitchen',kitchen]].flatMap(([name,target])=>
  feeds(ring,target).filter(q=>rings.every(p=>p===ring||(!pointInside(p,...q)&&!hits(p,boxAt(q,reserveWidth)))))
   .map(feed=>({name,target,feed,d:distance(feed,target)})));
 options.sort((a,b)=>a.d-b.d);
 const path=traceServices(shell,members,kitchen,bath,options,ceiling,false)??
  traceServices(shell,members,kitchen,bath,options,ceiling,true);
 if(!path)return {...result,reason:'route'};
 const {trunk,link,y,entryY,ground,clearHeight}=path;
 const bathFirst=trunk.name==='bath';
 const lane=p=>[...p.map(([x,z])=>[x,y,z]),[p.at(-1)[0],soffit,p.at(-1)[1]]];
 const lanes=[lane(trunk.points),lane(bathFirst?link.points.toReversed():link.points)];
 if(entryY!==y){
  const [x,,z]=lanes[0][0];
  lanes[0].unshift([trunk.feed[0],entryY,trunk.feed[1]],[x,entryY,z]);
 }
 const length=lanes.reduce((sum,lane)=>lane.slice(1).reduce((n,[x,h,z],i)=>{
  const [u,v,w]=lane[i];
  return n+Math.hypot(u-x,v-h,w-z);
 },sum),0);
 const strips=[...trunk.strips,...link.strips],locker=lockerStudy(plan,base,members,strips);
 const heat=sharedHeat(plan)?exteriorCassette(stage,plan,base,members,strips,locker):null;
 const reservoir=plan.settings?.waterSource==='underfloor'?
  serviceReservoir(plan,stage,base,members,strips,ring,trunk,entryY,y,locker,heat):null;
 return {...result,reason:null,lanes,locker,heat,reservoir,ceiling:path.ceiling,soffit,ground,y,clearHeight,length,
  terminals:bathFirst?['bath','kitchen']:['kitchen','bath']};
}
