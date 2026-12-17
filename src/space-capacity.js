import {activities,movingFloor,strip,fromBox,intersects} from './space-activities.js';
import {programmes} from './space-duo.js';
import {downstairsBed} from './space-downstairs.js';
import {overlaps} from './space-zones.js';

const list=n=>Array.from({length:Math.max(n,0)},(_,i)=>i+1);
function spareBerths(plan,c){
 const current=c.secondary?.places??0;
 if(plan.pair||!c.upper||!c.studio||current>=2)return 0;
 // Only the installed mattress is being replaced. The loft posts,
 // fitted storage and the rest of the day/night layout stay in place.
 const base=c.occupied.filter(box=>box!==c.secondary?.box);
 if(c.tea?.box)base.push(c.tea.box);
 const items=c.items??[];
 const occupied=[...base,c.podium?.box,c.flue?.riser,...(c.chairs??[]).flatMap(q=>q.sweeps),
  ...items.map(q=>q.box)].filter(Boolean);
 const next=downstairsBed(plan,{...c,occupied},2);
 if(!next||next.places<=current)return 0;
 const bed=fromBox(next.box),entry=strip(next.route[0],next.route[1],plan.width);
 if(occupied.some(box=>overlaps(box,entry.box))||c.wardrobe?.clear&&overlaps(next.box,c.wardrobe.clear)||
    items.some(q=>q.route&&intersects(q.route,bed)))return 0;
 const walk=movingFloor(plan,items,[...base,next.box]);
 return walk.unusable||walk.reachable<.9?0:next.places-current;
}

// Only one guest berth is deployable in the lounge. A secondary bed is
// proposed only after checking its full footprint and the long-side aisle.
export function householdCapacity(plan){
 const c=plan?.best;
 if(!c||c.activity)return {residents:[],guests:[0]};
 const extra=plan.annex?.capacity??0;
 const count=c.permanent+extra+spareBerths(plan,c);
 return {residents:list(count),guests:c.sofaBed?[0,1]:[0]};
}

// Replay the same floor solver, including the split of mixed programmes,
// without rebuilding the frame, glazing or a single piece of furniture.
// The active plan and any linked annex stay immutable.
function fits(plan,settings){
 const rooms=plan.pair?programmes(settings):[settings];
 return rooms.every((input,i)=>{
  const room=i?plan.annex:plan;
  if(input.purpose==='home'||input.purpose==='empty')return true;
  if(!room?.best?.activity)return false;
  // On a failed fit the solver can return its input with an error.
  // Never let an earlier successful count stand in for the new trial.
  const trial=activities({...room,best:null,variants:[],tested:0,settings:input},input);
  const c=trial.best;
  return !trial.error&&!!c&&!c.walk.unusable&&c.places===input.places&&!c.absent?.length;
 });
}
export function activityCapacity(plan){
 const o=plan?.settings;
 if(!plan?.best||plan.error||plan.annex?.error||!o||o.purpose==='empty')return [];
 if(o.purpose==='pool')return plan.best.pool?[2]:[];
 const main=o.purpose==='home'?(plan.pair&&o.mix[0]):o.purpose;
 if(!main)return [];
 const values=main==='tea'?[2,4,6]:[1,2,3,4,6];
 const choices=[];
 const placed=plan.totals?.places??plan.best.places;
 const absent=plan.best.absent?.length||plan.annex?.best?.absent?.length;
 for(const n of values){
  if(n===o.places&&placed===n&&!absent&&!plan.best.walk.unusable){choices.push(n);continue}
  if(fits(plan,{...o,variant:0,places:n}))choices.push(n);
 }
 return choices;
}
export function withCapacity(plan){
 if(plan?.best)plan.presets={...householdCapacity(plan),places:activityCapacity(plan)};
 return plan;
}
