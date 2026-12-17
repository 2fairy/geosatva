import {clip} from './room-envelope.js';
import {mid} from './space-zones.js';
import {bottomFridge} from './space-counter-run.js';
import {cabinetPoint,sofaBox} from './space-modules.js';
import {utilityStudy} from './space-utility-plan.js';
import {activitySeed} from './space-use.js';
import {floorSweep} from './space-circulation.js';
import {rect,fromBox,strip,spec,itemAt,boundsAt,intersects,movingFloor} from './space-activities.js';

// Keep the room in its own coordinates, including homes rotated away
// from the entrance. The broad phase uses the facet's floor projection,
// the final test clips the *inclined* glazing to the oriented cabinet.
function coversPane(panes,q){
 const pad=q.h>1.2?.10:.06,w=q.w/2+pad,d=q.d/2+pad;
 const [l,r,a,b]=q.box;
 for(const t of panes){
  if(t.r<l-2*pad||t.l>r+2*pad||t.b<a-2*pad||t.a>b+2*pad)continue;
  const p=clip(clip(t.p,1,q.h+.055,-1),1,0,1).map(([x,,z])=>
   [(x-q.x)*q.u-(z-q.z)*q.v,(x-q.x)*q.v+(z-q.z)*q.u]);
  if(clip(clip(clip(clip(p,0,-w,1),0,w,-1),1,-d,1),1,d,-1).length)return true;
 }
 return false;
}

function reservations(plan,base){
 const {best:c,width}=plan,chairs=c.chairs??[];
 const fixed=[...base,c.podium?.box,c.sofaBed,c.flue?.riser,c.stove?.clear,bottomFridge(c)?.clear,
  ...chairs.flatMap(q=>q.sweeps)].filter(Boolean).map(fromBox);
 const clear=[c.dressing,c.foyer,c.wardrobe?.clear,c.work,...chairs.flatMap(q=>q.access.path),
  ...utilityStudy(plan).bays.map(q=>q.clear)];
 for(const [l,r,,b] of [c.kitchen,c.tech].filter(Boolean))clear.push([l,r,b,b+width]);
 if(c.sofa){
  const half=c.sofa.width/2;
  fixed.push(fromBox(sofaBox(c.sofa,-half,half,-.295,0)));
  // Keep the seat at the free end of the bench accessible from the
  // entry aisle, including when both chairs are standing at the table.
  const [l,r,,b]=c.lounge;
  if(c.sofa.facing!=='kitchen')clear.push([Math.min(l,plan.entry[0]),Math.max(r,plan.entry[0]),b-.59,b-.035]);
 }
 if(c.cinema){
  const {center:[x,,z],eye:[ex,,ez],width:w}=c.cinema;
  clear.push([Math.min(ex,x-w/2),Math.max(ex,x+w/2),z,ez]);
 }
 if(c.flue){
  const [,,a,b]=c.flue.points;
  fixed.push(strip([a[0],a[2]],[b[0],b[2]],.19));
 }
 const guard=[...fixed,...clear.filter(Boolean).map(fromBox),strip(plan.entry,plan.threshold,width)];
 // The nominal clear box is orthogonal. The actual drawer and sliding
 // leaves open along the normal of a scribed, usually oblique, cabinet.
 const closet=c.wardrobe;
 if(closet?.pose)guard.push(rect(...cabinetPoint(closet.pose,0,.655+width/2),closet.length,width,closet.pose.yaw));
 // Domestic paths are orthogonal and often share the whole first leg.
 const runs=new Map();
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],x=b[0]-a[0],z=b[1]-a[1],length=Math.hypot(x,z);
  if(!length)continue;
  const key=[...a,x/length,z/length].join(',');
  if((runs.get(key)?.length??0)<length)runs.set(key,{a,b,length});
 }
 const segments=[...runs.values()];
 for(const {a,b} of segments)guard.push(strip(a,b,width));
 return {guard,fixed,segments};
}

function blocked(q,list,gap=0){
 const [l,r,a,b]=q.box;
 for(const o of list){
  const box=o.box;
  if(box[0]<r+gap&&box[1]>l-gap&&box[2]<b+gap&&box[3]>a-gap&&intersects(q,o,gap))return true;
 }
 return false;
}

// Branch directly off one of the checked paths. The whole approach
// must fit at standing height, not just a point in front of the item.
function spaces(plan,segments,fixed,available,q){
 const reach=q.kind==='wall'?.54:plan.width;
 const front=reach/2+.033+q.d/2;
 // Even a rounded-off module must contain this disc. Stop each search
 // ray at its last possible centre, before the exact faceted-shell test.
 const rim=plan.bands.profile.clear(0,q.height);
 const limit=Math.max(...rim.map(([x,z])=>Math.hypot(x,z)))-Math.min(q.w,q.d)/2-.048;
 if(!(limit>0))return [];
 const picks=[];
 for(const {a:[x,z],b:[u,v],length} of segments){
  const count=Math.ceil(length/.10),normal=Math.atan2(v-z,x-u);
  for(let i=0;i<=count;i++){
   const at=[x+(u-x)*i/count,z+(v-z)*i/count];
   for(const side of [-1,1])for(const offset of [0,.28,-.28,.56,-.56]){
    const yaw=normal+offset,dx=side*Math.sin(yaw),dz=side*Math.cos(yaw);
    const dot=at[0]*dx+at[1]*dz;
    const end=Math.sqrt(dot*dot+limit**2-at[0]**2-at[1]**2)-dot-front;
    for(let d=0;d<=end;d+=.135){
     const a=at[0]+dx*d,b=at[1]+dz*d;
     const item=itemAt(q,a+dx*front,b+dz*front,yaw+(side===1?Math.PI:0));
     if(!available(item))continue;
     const approach=[a,b],route=strip(at,approach,reach);
     if(blocked(route,fixed)||!boundsAt(plan,{...route,height:2},0))break;
     if(intersects(item,route))continue;
     const radius=Math.hypot(item.x,item.z);
     const score=radius+1.4*Math.abs(item.x-plan.entry[0])-.18*d-.13*Math.abs(offset);
     picks.push({score,item:{...item,approach,route,angle:Math.atan2(item.x,item.z)}});
    }
   }
  }
 }
 return picks;
}

// Every screen must actually intercept a sight line from the outside
// to a bed, a sofa or a new occupation. Preserve the occupied zone's
// approach rather than dropping a free-standing panel into a spare gap.
function partitions(plan,items,available){
 const {best:c,threshold:[x,z],seed}=plan;
 const aims=[];
 if(!c.upper&&c.bed)aims.push(mid(c.bed));
 if(c.sofa)aims.push(mid(c.sofaBed??c.lounge));
 for(const q of items)if(q.kind==='station')aims.push([q.x,q.z]);
 const picks=[];
 for(const [u,v] of aims){
  const axis=Math.atan2(x-u,z-v),line=strip([x,z],[u,v],.015,0);
  for(const w of [1.73,1.35,1.035]){
   const panel={purpose:'home',kind:'divider',w,h:1.88,d:.226,height:1.88,index:0,seed};
   for(const turn of [0,.23,-.23,.46,-.46,.69,-.69,.86,-.86]){
    const yaw=axis+turn;
    for(let t=.2;t<.9;t+=.04)for(const lateral of [0,-.2,.2,-.37,.37]){
     const a=x+t*(u-x)+Math.cos(yaw)*lateral,b=z+t*(v-z)-Math.sin(yaw)*lateral;
     const item=itemAt(panel,a,b,yaw);
     if(!available(item)||!intersects(item,line))continue;
     const score=w*Math.cos(turn)-.6*Math.abs(lateral)-Math.abs(.52-t);
     picks.push({score,item});
    }
   }
  }
 }
 return picks;
}

export function furnishHome(plan){
 const {best:c,settings}=plan;
 if(!c||c.activity||settings.purpose!=='home'||plan.pair||plan.link||plan.annex)return plan;
 const {mix,screens,seed}=settings;
 const screen=screens==='private'||screens==='auto'&&plan.standingArea>39;
 const items=[];
 Object.assign(c,{items,absent:[],dividers:0});
 if(!mix.length&&!screen)return plan;
 const base=[...c.occupied,c.tea?.box].filter(Boolean);
 const {guard,fixed,segments}=reservations(plan,base);
 const panes=plan.shell.triangles.filter(t=>plan.glass.has(t.key)||plan.entryCells.has(t.key)||
  t.key===settings.supply||t.key===settings.heat);
 const available=q=>!blocked(q,guard,.025)&&boundsAt(plan,q)&&!coversPane(panes,q);
 let walk=c.walk,sweep;
 function accept(picks){
  for(const {item} of picks.sort((a,b)=>b.score-a.score).slice(0,12)){
   const next=item.low?walk:movingFloor(plan,[...items,item],base,sweep??=floorSweep(plan));
   if(next.unusable||next.reachable<.9)continue;
   items.push(item);guard.push(item);fixed.push(item);
   if(item.route)guard.push(item.route);
   walk=next;
   return true;
  }
  return false;
 }
 // Give both activities a chance at a full station before using an
 // unfilled corner for display or storage. A shelf never earns a place.
 const random=activitySeed(seed,59);
 for(const kind of ['station','wall'])for(const purpose of kind==='station'?mix:c.absent){
  const sizes=[.15+.65*random(),0].map(size=>spec(purpose,kind,size,seed,0));
  // The reading lamp follows the back edge. Moving it forward 13 cm
  // keeps the full chair and table, with 21 cm in front of the cushion
  // before the independent full-width approach begins.
  if(kind==='station'&&purpose==='library')sizes.push({...sizes[1],d:1.02});
  const fitted=sizes.some(q=>accept(spaces(plan,segments,fixed,available,q)));
  if(!fitted&&kind==='station')c.absent.push(purpose);
 }
 if(screen&&accept(partitions(plan,items,available)))c.dividers=1;
 if(items.length&&walk!==c.walk){
  c.walk=walk;
  c.openArea=plan.openArea=walk.reachable+walk.pockets;
  plan.useArea=plan.standingArea-walk.pockets+c.upperArea;
 }
 return plan;
}
