import {rect,strip,inside,intersects,polar} from './space-footprint.js';
import {spanAt,pointInside} from './space-contours.js';
import {cabin,publicWCShade} from './space-public-wc-plan.js';
import {furnishPool} from './space-lounger-plan.js';
import {floorSweep} from './space-circulation.js';
import {reserved} from './space-recess-plan.js';
import {poolTowelBay,hangingLinen} from './space-pool-towels.js';

const distance2=([x,z],[u,v])=>(x-u)**2+(z-v)**2;
function closest([x,z],[a,b],[u,v]){
 const dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
 return [a+t*dx,b+t*dz];
}
const side=([a,b],[x,z],[u,v])=>(x-a)*(v-b)-(z-b)*(u-a);

// Exact clearance along a whole segment, including both round ends.
// The bent back of the lounger and the wings of the sauna are polygons.
function clips(a,b,shape,r){
 const limit=(r-1e-6)**2;
 let c=shape.at(-1),s=side(a,b,c);
 for(const d of shape){
  const t=side(a,b,d);
  if(s*t<0&&side(c,d,a)*side(c,d,b)<0||
     distance2(c,closest(c,a,b))<limit||distance2(a,closest(a,c,d))<limit||
     distance2(b,closest(b,c,d))<limit)return true;
  c=d;s=t;
 }
 return false;
}
function overlaps(a,b,gap){
 return pointInside(a,...b[0])||pointInside(b,...a[0])||a.some((p,i)=>clips(a.at(i-1),p,b,gap));
}
function clear(a,b,standing,shapes,r){
 return pointInside(standing,...b)&&!clips(a,b,standing,r)&&
  !shapes.some(p=>pointInside(p,...b)||clips(a,b,p,r));
}

// The centre of a pool is not a circulation hub. Start the new branch
// on a real, reachable dry path and leave the full landing unobstructed.
function branch(plan,to,segments,solids){
 const {standing}=plan.bands,r=plan.width/2;
 const anchors=segments.flatMap(([a,b])=>[closest(to,a,b),a,b]);
 anchors.sort((a,b)=>distance2(a,to)-distance2(b,to));
 for(const from of anchors){
  if(clear(from,to,standing,solids,r))return [from,to];
 }
}

// Work in the tangent/normal frame of each wall bay. Check the two
// outer corners and every crease between them at full cabin height.
function wallBay(plan,ring,yaw,d,h){
 const w=1.90,u=Math.cos(yaw),v=Math.sin(yaw),half=w/2+.03;
 const local=ring.map(([x,z])=>[x*u-z*v,x*v+z*u]);
 let back=Math.min(spanAt(local,0,-half)?.[1]??0,spanAt(local,0,half)?.[1]??0);
 for(const [x,z] of local)if(z>0&&Math.abs(x)<half)back=Math.min(back,z);
 if(back<d+plan.width)return;
 const [x,z]=polar(yaw,back-d/2-.03),angle=yaw+Math.PI;
 if(!inside(ring,rect(x,z,w+.058,d+.058,angle)))return;
 return {...rect(x,z,w,d,angle),h,radial:true};
}

function wallSearch(plan){
 const {width,entry,threshold}=plan;
 const portal=strip(entry,threshold??entry,width),cache=new Map();
 let reason='headroom';
 function bay(degrees,d,h){
  const id=[degrees,d,h].join('/');
  if(!cache.has(id)){
   const q=wallBay(plan,plan.bands.profile.clear(0,h),degrees*Math.PI/180,d,h);
   if(q&&reason==='headroom')reason='entry';
   if(!q||intersects(portal,q,.03)||plan.link?.blocks(q.box))cache.set(id,null);
   else{
    reason='clearance';
    cache.set(id,q);
   }
  }
  return cache.get(id);
 }
 function* options(sign){
  // The wall facing a diagonal bowl facet is usually the nearest free
  // bay. Refine the angles there for a wider passage beside the sauna.
  // Use the same search order for the reflected arrangements.
  for(const [d,h] of [[1.25,2.18],[1.19,2.14]]){
   for(let delta=0;delta<=180;delta+=delta<5?1:5)for(const step of delta&&delta<180?[delta,-delta]:[delta]){
    const q=bay((360+sign*(60+step))%360,d,h);
    if(q)yield q;
   }
  }
 }
 return {options,get reason(){return reason}};
}
function solidShapes(c){
 return [c.pool.outer,c.pool.parts.stairs?.shape,c.sauna?.shape,c.lounger?.shape].filter(Boolean);
}
function blocksLink(plan,shape){
 if(!plan.link||!shape?.length)return false;
 const xs=shape.map(p=>p[0]),zs=shape.map(p=>p[1]);
 return plan.link.blocks([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]);
}
function fit(plan,c,search,sweep){
 const solids=solidShapes(c),r=plan.width/2;
 const segments=c.paths.flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]));
 const sign=c.items[0].side*(c.sauna?1:-1);
 const blocked=shape=>segments.some(([a,b])=>clips(a,b,shape,r+.01))||
  solids.some(p=>overlaps(shape,p,.035))||overlaps(shape,c.pool.landing,.03)||
  c.sauna&&clips(c.sauna.door,c.sauna.approach,shape,r);
 for(const q of search.options(sign)){
  // Reject blocked bays before cutting the fitted return to the shell.
  if(blocked(q.shape))continue;
  const wc=cabin(q,plan.width,plan),outline=wc.builtInShape??wc.shape;
  if(wc.serviceShape?.length&&(blocked(wc.serviceShape)||blocksLink(plan,wc.serviceShape)||
     clips(plan.entry,plan.threshold??plan.entry,outline,r+.03)))continue;
  if(plan.shell?.triangles&&(reserved(plan,q.box,0,q.h)||
     plan.glass?.size&&reserved({...plan,entryCells:null},publicWCShade(q,plan.shell.floor).box,0,q.h)))continue;
  if(!clear(wc.door.center,wc.approach,plan.bands.standing,solids,r))continue;
  const path=branch(plan,wc.approach,segments,[...solids,outline]);
  if(!path)continue;
  const walk=sweep({occupied:c.occupied,shapes:[...solids,outline]});
  if(walk.unusable||walk.enclosed||walk.stranded||walk.reachable<=.9)continue;
  return {publicWC:wc,paths:[...c.paths,path],lounger:c.lounger,walk};
 }
}

// Storage is optional. It may use only an already inaccessible corner,
// never a smaller pool, a reduced aisle, or a new isolated floor pocket.
function fitTowels(plan,c,sweep){
 const bay=poolTowelBay(plan,c);
 if(!bay)return;
 const {shape}=bay,wc=c.publicWC,r=plan.width/2;
 const segments=c.paths.flatMap(path=>path.slice(1).map((b,i)=>[path[i],b]));
 const solids=solidShapes(c),linen=hangingLinen(c.sauna);
 if(blocksLink(plan,shape)||solids.some(p=>overlaps(shape,p,.03))||
    overlaps(shape,c.pool.landing,.03)||linen&&overlaps(shape,linen,.01)||
    segments.some(([a,b])=>clips(a,b,shape,r+.01))||
    clips(c.sauna.door,c.sauna.approach,shape,r)||clips(wc.door.center,wc.approach,shape,r))return;
 const shapes=[...solids,wc.builtInShape??wc.shape,shape];
 const path=branch(plan,bay.approach,segments,linen?[...shapes,linen]:shapes);
 if(!path)return;
 const walk=sweep({occupied:c.occupied,shapes});
 if(walk.unusable||walk.enclosed||walk.stranded||walk.reachable<c.walk.reachable)return;
 return {bay,path,walk};
}

// If the original recliner occupies the only bay, continue the dry
// path past the sauna to the next offset corner. Refit the full
// recliner there without moving the sauna, the bowl or their doors.
function rearRest(plan,c,sweep){
 const {sauna,pool,lounger}=c,q=c.items[0];
 if(!sauna||!lounger)return;
 const [x,z]=pool.outer[q.side>0?2:1],r=plan.width/2,gap=r+.026;
 const corner=[x+q.side*gap/Math.sqrt(3),z-gap];
 const route=[sauna.approach,corner];
 const solids=[pool.outer,sauna.shape];
 if(!clear(...route,plan.bands.standing,solids,r))return;
 const paths=c.paths.filter(path=>path.at(-1)!==lounger.approach);
 const rest=furnishPool(plan,q,[...paths,route],sweep);
 if(!rest)return;
 const [from]=rest.path;
 const via=distance2(from,closest(from,...route))<1e-10;
 paths.push(via?[sauna.approach,...rest.path]:rest.path);
 return {...c,lounger:rest.seat,paths};
}

export function poolWCPlan(layout,settings,plan=layout){
 const requested=settings.cover==='panels'&&!plan.dayAnnex;
 let search,sweep;
 for(const c of layout.variants){
  if(!requested){c.wcStatus='not-applicable';continue}
  if(!c.pool){c.wcStatus='no-fit';c.wcReason='programme';continue}
  search??=wallSearch(plan);
  sweep??=floorSweep(plan);
  let choice=fit(plan,c,search,sweep);
  if(!choice){
   const other=rearRest(plan,c,sweep);
   if(other)choice=fit(plan,other,search,sweep);
  }
  if(!choice){c.wcStatus='no-fit';c.wcReason=search.reason;continue}
  const shelf=c.sauna&&fitTowels(plan,{...c,...choice},sweep);
  if(shelf){
   choice.publicWC.towels=shelf.bay;
   choice.paths.push(shelf.path);
   choice.walk=shelf.walk;
  }
  const {walk,publicWC,lounger}=choice;
  Object.assign(c.items[0],{publicWC,lounger});
  Object.assign(c,choice,{wcStatus:'placed',openArea:walk.reachable+walk.pockets,
   score:walk.reachable*.032-walk.pockets*.07});
 }
 const {best}=layout;
 if(best?.walk){
  layout.openArea=best.openArea;
  layout.useArea=plan.standingArea-best.walk.pockets;
 }
 return layout;
}
