import {rect,fromBox,inside,strip,polar,intersects,activityTouch as boxTouch} from './space-footprint.js';
import {poolPlan,poolTouch} from './space-pool-plan.js';
import {poolWCPlan} from './space-pool-wc.js';
import {floorSweep} from './space-circulation.js';
import {gardenGantry} from './space-garden.js';
import {readingCabinPlan,readingEndCase} from './space-public-wc-plan.js';
import {activityWCSearch,matRow} from './space-activity-wc-plan.js';
import {wcIntersects} from './space-wc-lining.js';
export {intersects};
export function activityTouch(q,x,z,r,saunaOpen=1){
 return q.pool?poolTouch(q,x,z,r,saunaOpen):boxTouch(q,x,z,r);
}
import {activitySeed} from './space-use.js';

const tau=2*Math.PI;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const closest=(a,v,b)=>Math.max(a,Math.min(v,b));
// Different equipment envelopes, without turning a reference table into
// a fifth reader or a booth into an extra place behind the mixer.
const studioGear=[
 {role:'console',w:2.36,d:1.94,h:1.93},
 {role:'drums',w:2.02,d:1.88,h:1.93},
 {role:'vocal',w:1.72,d:1.56,h:1.93}
];
const folios={role:'atlas',w:2.66,d:1.14,h:1.38};

function spec(purpose,kind,k,seed,index){
 const wall=kind==='wall',garden=purpose==='garden',yoga=purpose==='yoga',tea=purpose==='tea';
 // Include the serving tray and jug in the window and shell clearance.
 const [w,d,h]=wall&&tea?[1+.55*k,.38+.08*k,.72+.16]:
  wall?[1+.55*k,.46+.16*k,garden?1.52:1.75]:
  garden?[1.15+.39*k,.83+.27*k,k>.45?2.16:1.73]:yoga?[.87+.13*k,2.01+.19*k,.36]:
  tea?[1.46+.33*k,1.08+.28*k,.82]:
  purpose==='music'?[1.43+.22*k,1.36+.16*k,1.86]:
  purpose==='art'?[1.24+.25*k,1.4+.12*k,1.95]:
  purpose==='library'?[1.22+.26*k,1.28+.18*k,1.75]:
  [1.32+.31*k,1.29+.17*k,1.80];
 const height=wall?h:garden?h:2;
 return {purpose,kind,w,d,h,height,seed,index,low:yoga&&!wall,seats:tea&&!wall?2:garden||wall?0:1};
}
function itemAt(item,x,z,yaw){
 return {...item,...rect(x,z,item.w,item.d,wrap(yaw))};
}
function boundsAt(plan,q,edge=.048){
 const limit=plan.bands.profile.clear(0,q.height);
 return inside(limit,rect(q.x,q.z,q.w+edge*2,q.d+edge*2,q.yaw));
}
function movingFloor(plan,items,base=[],sweep=floorSweep(plan)){
 if(items.length===1&&items[0].pool){
  const {pool,sauna}=items[0],shapes=[pool.outer];
  if(pool.parts.stairs)shapes.push(pool.parts.stairs.shape);
  if(sauna)shapes.push(sauna.shape);
  if(items[0].lounger)shapes.push(items[0].lounger.shape);
  if(items[0].publicWC)shapes.push(items[0].publicWC.builtInShape??items[0].publicWC.shape);
  if(items[0].publicWC?.towels)shapes.push(items[0].publicWC.towels.shape);
  return sweep({occupied:base,shapes});
 }
 return sweep({occupied:base,shapes:items.filter(i=>!i.low).map(i=>i.builtInShape??i.shape)});
}
function border(plan){
 return Math.max(...plan.shell.floor.map(([u,v])=>Math.hypot(u,v)));
}

// For a day pavilion the centre is shared by the different uses. Instead
// of inventing a domestic core, reserve a route from the door and orient
// each piece against the actual polygon at the height its activity needs.
function furnish(plan,settings,order,sweep,readingRoom,washroom){
 const {width,entry}=plan,seed=settings.seed,random=activitySeed(seed,order+13);
 const radius=border(plan),aisle=strip([0,0],entry,width),guard=[aisle];
 // Keep the original floor layout on the first passes. On a retry, an
 // aligned class has more room if the WC moves to a distant end bay.
 let reservedWC=readingRoom&&order>=3&&readingCabinPlan(plan,[],aisle);
 const link=plan.link;
 if(link)guard.push(strip([0,0],link.end,link.width));
 const items=[],anchors=[],requested=settings.places;
 let gantry;
 const primary=settings.purpose,secondary=settings.mix;
 const isEmpty=primary==='empty',goal=isEmpty?0:primary==='tea'?Math.ceil(requested/2):requested;
 const total=goal+secondary.length;
 const step=tau/(Math.max(3,Math.min(11,total))+.33);
 const front=Math.atan2(entry[0],entry[1]),side=random()>.5?1:-1;
 if(washroom&&order>=3&&(primary==='yoga'||primary==='art')){
  const angles=primary==='yoga'&&goal>4?[-1.62,1.62,-.46,.46,Math.PI]:[-.46,.46,-1.62,1.62,Math.PI];
  reservedWC=washroom.find(front+angles[order-3]);
  if(reservedWC)guard.push(reservedWC.route,reservedWC.landing);
 }
 const offset=front+(random()-.5)*.49;
 const all=[];
 for(let j=0;j<goal;j++)all.push({purpose:primary,ordinal:j});
 for(let j=0;j<secondary.length;j++)all.splice(Math.min((j+1)*2,all.length),0,{purpose:secondary[j],ordinal:j});
 function reserve(tower){
  if(!tower)return;
  gantry=tower;
  guard.push(...tower.columns,...tower.trays,...tower.trays.map(t=>t.access));
 }
 if(order>=3&&primary==='garden')reserve(gardenGantry(plan,[],guard,order));
 function aversion(item){
  if(reservedWC&&wcIntersects(reservedWC,item,.024))return true;
  for(const a of guard)if(intersects(item,a,.024))return true;
  for(const a of items)if(intersects(a,item,.085))return true;
  return false;
 }
 // Search a range of radii rather than projecting the centre onto a
 // nominal circle. Every foot, pot and back is checked against the wall.
 function place(which,kind,start,gear){
  const k=random(),index=items.filter(x=>x.purpose===which&&x.kind===kind).length;
  const wall=kind==='wall';
  const base=spec(which,kind,.18+k*.76,seed,index);
  const compact=spec(which,kind,0,seed,index);
  // Narrow islands leave a usable landing round the flanking uprights
  // on the last two passes. Keep full-size modules wherever they fit.
  const sizes=gear?[{...base,...gear,height:wall?gear.h:2}]:
   order>=6&&gantry&&!wall&&which==='garden'?[compact]:[base,compact];
  let pick,score=-Infinity;
  for(const [rank,q] of sizes.entries()){
   const reach=wall&&gear?.role!=='atlas' ? .54 : width;
   const ring=plan.bands.profile.clear(0,q.height);
   if(!ring.length)continue;
   const margin=wall?.043:.064;
   for(let j=0;j<(wall?9:33);j++){
    const a=wrap(start+(j%2?1:-1)*Math.ceil(j/2)*(wall?.061:.119));
    const yaw=wrap(wrap(a+Math.PI)),sn=Math.sin(a),cs=Math.cos(a);
    // Along a ray only the centre changes. The separating-axis test
    // needs extents and axes, not a fresh four-corner polygon per step.
    const {u,v,box}=rect(0,0,q.w,q.d,yaw),hx=box[1],hz=box[3];
    const probe={x:0,z:0,w:q.w,d:q.d,u,v,box};
    // Keep a working aisle at the door, but put the desk or an
    // accessible island closer than a peripheral single-seat module.
    const inset=q.role==='atlas'||q.role==='console';
    const extent=q.role==='console'?q.d/2+width+.18:
     inset?q.d/2+width*.73+.12:radius-q.d/2;
    const min=((wall&&!inset)?.99:Math.max(.63,reach*.69))+q.d/2;
    for(let d=extent;d>=min;d-=.125){
     const x=sn*d,z=cs*d;
     probe.x=x;probe.z=z;
     box[0]=x-hx;box[1]=x+hx;box[2]=z-hz;box[3]=z+hz;
     if(aversion(probe)||!inside(ring,rect(x,z,q.w+2*margin,q.d+2*margin,yaw)))continue;
     const at=polar(a,d-q.d/2-reach*.54-.023);
     let route=strip([0,0],at,reach),via,turn;
     const island=items.find(o=>o.role==='atlas'&&intersects(o,route,.023));
     if(island){
      // A direct ray is blocked. Go around the near end of the case,
      // and reserve both legs of that route before placing the next unit.
      const offset=(Math.sign(at[0])||1)*(island.w/2+.22+reach*.56);
      via=[offset*island.u,-offset*island.v];
      turn=strip([0,0],via,reach);
      route=strip(via,at,reach);
      if(reservedWC&&wcIntersects(reservedWC,turn,.023)||items.some(o=>intersects(o,turn,.023))||
       intersects(probe,turn,.023)||!inside(plan.bands.standing,turn))continue;
     }
     if(reservedWC&&wcIntersects(reservedWC,route,.023)||items.some(o=>intersects(o,route,.023))||gantry?.columns.some(o=>intersects(o,route,.023))||
      !inside(plan.bands.standing,route))continue;
     const distance=Math.abs(wrap(a-start));
     const value=3.4-difference(distance,rank)+d*.154+(random()-.5)*.08;
     if(value>score){
      score=value;pick={...q,...rect(x,z,q.w,q.d,yaw),approach:at,route,angle:a,via,turn};
     }
     break;
    }
    if(j>=4&&pick&&!rank)break;
   }
   if(pick)break;
  }
  if(!pick)return false;
  items.push(pick);guard.push(pick.route);if(pick.turn)guard.push(pick.turn);
  if(!wall)anchors.push(pick);
  return true;
 }
 function difference(angle,rank){return angle*1.25+rank*.33}
 // Reserve the inner bay first. Alternate trials leave it free on a
 // small floor, so improved furnishing never outranks actual seats.
 const library=primary==='library'&&!secondary.length&&plan.standingArea>=36;
 const sound=primary==='music'&&!secondary.length&&plan.standingArea>=29;
 const dedicated=washroom&&sound||order<6&&order!==2;
 const axis=front+Math.PI+(offset-front)*.38;
 if(library&&dedicated)place(primary,'wall',axis,folios);
 const row=reservedWC&&primary==='yoga'&&matRow(plan,guard,reservedWC,spec(primary,'station',0,seed,0));
 if(row){
  items.push(...row);anchors.push(...row);
  guard.push(...row.map(q=>q.route));
 }
 for(const [j,{purpose,ordinal}] of all.entries()){
  if(row){
   if(purpose!==primary){
    const side=Math.sign(reservedWC.x*Math.cos(front)-reservedWC.z*Math.sin(front));
    place(purpose,'station',front-side*(.83+.48*ordinal));
   }
   continue;
  }
  const aroundFeet=gantry&&all.length===4;
  // Lead the first two beds into the gap either side of the door,
  // then the two back bays. A side-on pair can trap floor at the rear.
  const angle=aroundFeet?front+side*[42,125,-125,-42][j]*Math.PI/180:offset+side*step*(j+1);
  const a=library&&dedicated&&goal===4?front+side*[.88,-.88,2.1,-2.1][j]+(random()-.5)*.11:angle+(random()-.5)*.19;
  // Make both parts of a mix usable even when the primary count is high.
  const gear=sound&&dedicated&&studioGear[ordinal];
  if(gear){
   const angle=ordinal===0?axis:axis+side*(ordinal===1?-1:1)*(2.07+random()*.18);
   if(place(purpose,'station',angle,gear))continue;
  }
  place(purpose,'station',a);
 }
 if(!gantry)reserve(gardenGantry(plan,items,guard));
 // An extra use may have only a wall cabinet in a tight layout. It must
 // be reported separately and never counted as a complete place.
 function shelves(){
  const choices=[...secondary,primary];
  const office=primary==='work'&&!secondary.length&&requested===2;
  const teaRoom=primary==='tea'&&!secondary.length;
  const count=teaRoom?1:office?2:closest(2,Math.round(plan.standingArea/(primary==='garden'?5:library?6:10)),10);
  let num=0;
  for(let j=0;j<21&&num<count;j++){
   const purpose=choices[num%choices.length];
   // Keep office storage at the two entrance returns. Start with the
   // central bay behind the desks unobstructed, then try the other walls
   // if this particular aisle cannot accommodate both cabinets.
   // Try the return beside the first pair before looking farther afield.
   const angle=teaRoom&&!j&&anchors.length?anchors[0].angle+side*.59:
    office&&j<2?front+(j?1:-1)*.58:offset+Math.PI+j*2.39996;
   const shelf=library?{w:1.37+.26*random(),d:.386,h:1.94+.14*random()}:null;
   if(place(purpose,'wall',angle,shelf))num++;
  }
 }
 // The recording booth already has two local baffles. Keep the centre
 // open by default, but still try a room divider on an explicit request.
 const studio=items.some(q=>q.role==='vocal');
 const privateStudio=studio&&settings.screens==='private';
 // Keep a selected divider ahead of optional vinyl storage.
 if(!isEmpty&&!privateStudio)shelves();
 const screens=settings.screens!=='open'&&plan.standingArea>=39&&anchors.length>1&&
  (settings.screens==='private'||secondary.length||primary==='work'||primary==='music'&&!studio);
 if(screens){
  const split=anchors.slice().sort((a,b)=>a.angle-b.angle);
  const slots=split.map((q,i)=>{
   const next=split[(i+1)%split.length],gap=(next.angle-q.angle+tau)%tau;
   return {a:q.angle+gap/2,gap,score:(next.purpose!==q.purpose?4:0)+random()+gap*.4};
  }).sort((a,b)=>b.score-a.score);
  let count=0;
  for(const q of slots){
   let placed;
   for(const w of privateStudio?[1.035,1.35]:[1.73,1.35,1.035])for(const offset of [0,.12,-.12]){
    if(placed)break;
    const a=q.a+offset;
    for(let d=radius-w/2;d>.87+w/2;d-=.155){
     const screen=itemAt({purpose:primary,kind:'divider',w,h:1.88,d:.226,height:1.88,index:count,seed},...polar(a,d),a+Math.PI/2);
     if(!aversion(screen)&&boundsAt(plan,screen)){
      if(privateStudio&&movingFloor(plan,[...items,screen],[],sweep).unusable)continue;
      items.push(screen);count++;placed=true;break;
     }
    }
   }
   if(count>=(settings.screens==='private'?2:1))break;
  }
 }
 if(privateStudio)shelves();
 let publicWC=reservedWC||readingRoom&&readingCabinPlan(plan,items,aisle);
 // On retries the WC is reserved before furnishing, so there is no
 // displaced shelf to turn. Fit the end only after the seats and their
 // routes. The optional case is then first to go if it traps floor.
 if(readingRoom&&reservedWC){
  const index=items.filter(i=>i.kind==='wall').length;
  const shelf={...spec(primary,'wall',0,seed,index),d:.34};
  const unit=readingEndCase(plan,publicWC,shelf,items,aisle)??
   readingEndCase(plan,publicWC,shelf,items,aisle,false);
  if(unit)items.push(unit);
 }
 const accessible=list=>movingFloor(plan,list.concat(gantry?.columns??[],publicWC||[]),[],sweep);
 let walk=accessible(items);
 // A panel or a shelf cannot buy a better score by walling off empty
 // floor. Remove the cause, then try another placement sequence.
 while(walk.unusable&&items.length){
  const before=walk.enclosed+walk.stranded;
  let index=-1,value=Infinity,after;
  for(let j=items.length-1;j>=0;j--){
   // Removing a station costs at least two points. It cannot beat a
   // lower penalty already found for removing a cabinet or a screen.
   if(items[j].low||(gantry||value<=2)&&items[j].kind==='station')continue;
   const candidate=accessible(items.filter((_,k)=>k!==j));
   const penalty=candidate.enclosed+candidate.stranded+(items[j].kind==='station'?2:0);
   if(penalty<value){value=penalty;index=j;after=candidate}
   if(value<1e-6)break;
  }
  // Keep the requested islands ahead of overhead capacity. If the
  // uprights alone close an aisle, fall back to a floor garden.
  if(gantry&&(index<0||value>=before-1e-6)){
   gantry=undefined;
   walk=accessible(items);
   continue;
  }
  if(index<0||before<1e-6)break;
  items.splice(index,1);walk=after;
 }
 if(washroom&&!publicWC&&items.filter(o=>o.kind==='station').length===total){
  const fit=washroom.fit(items,gantry,sweep);
  if(fit){
   publicWC=fit.wc;walk=fit.walk;gantry=fit.gantry;
   items.splice(0,items.length,...fit.kept);
  }
 }
 const main=items.filter(q=>q.purpose===primary&&q.kind==='station');
 const places=primary==='tea'?main.length*2:main.length;
 const openArea=walk.reachable+walk.pockets;
 const absent=secondary.filter(k=>!items.some(q=>q.purpose===k&&q.kind==='station'));
 const dividers=items.filter(q=>q.kind==='divider').length;
 const lost=isEmpty?0:Math.max(0,requested-places);
 const gardenValue=gantry?8+gantry.plantArea*2.5:0;
 const equipment=items.reduce((n,q)=>n+(q.role?6:0),0);
 const score=equipment-(lost+absent.length*1.6)*100+items.length*.92+dividers*2.6+walk.reachable*.032-walk.pockets*.07+gardenValue;
 return {activity:true,items,places,absent,unplaced:lost,dividers,walk,openArea,score,gantry,...publicWC&&{publicWC},
  paths:[[entry,[0,0]],...items.filter(q=>q.approach).map(q=>q.via?[[0,0],q.via,q.approach]:[[0,0],q.approach])],
  occupied:[],upper:false,upperArea:0,permanent:0,capacity:0,level:'ground'};
}
export function activities(plan,settings=plan.settings,readingRoom=false){
 if(!plan.entry||plan.error)return plan;
 if(settings.purpose==='pool')return poolWCPlan(poolPlan(plan,settings),settings,plan);
 const requested=settings.cover==='panels'&&settings.purpose!=='empty'&&!plan.dayAnnex;
 // A partial floor study may not yet have a threshold or a portal sweep.
 const washroom=requested&&!readingRoom&&plan.threshold&&activityWCSearch(plan);
 const alternatives=[],complete=[];
 const sweep=floorSweep(plan);
 const tries=settings.purpose==='empty'?1:settings.places<=6?8:3;
 for(let i=0;i<tries;i++){
  // Keep the first three alternatives unless none fulfils the programme.
  // An extra angle is often enough for one more mat beside a planter.
  const overhead=settings.purpose==='garden'&&settings.trellis!=='off'&&plan.bands.profile.peak>=3.285;
  const enough=v=>!v.unplaced&&!v.absent.length&&(!overhead||v.gantry&&(!requested||
   settings.trellis==='single'||plan.standingArea<40||v.gantry.rings.length>1));
  if(i>=3&&(readingRoom?complete.length>=3:(requested?complete:alternatives).some(enough)))break;
  const c=furnish(plan,settings,i,sweep,readingRoom,washroom);
  plan.tested++;
  if(c.walk.unusable||c.walk.reachable<=.9)continue;
  alternatives.push(c);
  c.wcStatus=c.publicWC?'placed':requested?'no-fit':'not-applicable';
  if(c.wcStatus==='no-fit')c.wcReason=washroom?.reason??'clearance';
  if(c.publicWC&&!c.unplaced&&!c.absent.length)complete.push(c);
 }
 const garden=alternatives.filter(v=>v.gantry&&!v.unplaced&&!v.absent.length);
 const tiers=Math.max(0,...garden.map(v=>v.gantry.rings.length));
 const fitted=garden.filter(v=>v.publicWC&&v.gantry.rings.length===tiers);
 const list=requested&&garden.length?(fitted.length?fitted:garden):complete.length?complete:alternatives;
 list.sort((a,b)=>b.score-a.score);
 if(!list.length)return {...plan,error:'fit'};
 list.splice(3);
 const best=list[settings.variant]??list[0];
 return Object.assign(plan,{variants:list,best,openArea:best.openArea,useArea:plan.standingArea-best.walk.pockets});
}


// Shared placement tests for the domestic programme's optional uses.
export {rect,fromBox,strip,spec,itemAt,boundsAt,movingFloor};
