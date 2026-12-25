import {floorRoom} from './space-floor-plan.js';
import {area,cutBox} from './space-contours.js';
import {downstairsBed} from './space-downstairs.js';
import {mirror,overlaps} from './space-zones.js';
import {cinemaPlan} from './space-cinema-plan.js';
import {sofaRun} from './space-modules.js';
import {kitchenPrep} from './space-counter-run.js';

export {householdSettings} from './space-settings.js';

function sofaBed(c){
 if(c.sofa.facing==='kitchen'){
  const {center,width,line}=c.sofa;
  return width>=1.94?[center-.96,center+.96,line-.32,line+.53]:null;
 }
 const [line,end,a,b]=mirror(c.livingSide,c.seatBox);
 if(b-a<1.94||end-line<.54)return null;
 const center=(a+b)/2;
 return mirror(c.livingSide,[line-.32,line+.53,center-.96,center+.96]);
}

// Reserve service bays to the nearest actual wall. These are fitted low
// volumes, not a fictional extension of the standing or habitable floor.
export function serviceBays(plan,c,settings){
 const s=c.sign,bays=[],ring=plan.bands.counter;
 function bay(name,box,minimum){
  const shape=cutBox(ring,box),m2=area(shape);
  if(m2<minimum||c.occupied.some(o=>overlaps(o,box)))return;
  const value={name,box,shape,area:m2};
  c.occupied.push(box);bays.push(value);
  c.openArea-=area(cutBox(plan.bands.standing,box));
  return value;
 }
 const [l,r]=mirror(s,c.bath);
 if(c.tech){
  const [edge]=mirror(s,c.tech);
  bay('pantry',mirror(s,[-50,edge,c.z,c.z+.6]),.005);
 }
 const wet=bay('utility',mirror(s,[-50,l,-50,c.z]),.13);
 if(c.stair||c.sleepBox){
  // On the ground floor the bed head meets the same wall as the stair
  // in the loft arrangement. Open the storage from the bathroom side.
  const end=c.stair?Math.min(c.stair[2],c.stove?.box[2]??c.stair[2]):Math.min(c.z,c.sleepBox[2]);
  bay('laundry',mirror(s,[r,50,-50,end]),.24);
 }
 for(const section of c.wardrobe?.pose?[]:c.wardrobe?.sections??[]){
  const [,back,a,b]=mirror(s,section.box);
  bay('return',mirror(s,[back,50,a,b]),.06);
 }
 c.bays=bays;
 if(['mains','underfloor'].includes(settings.waterSource)||!wet||!c.tech)return;
 // Geometric envelope only. Keep 20% for the case and service space.
 const required=settings.waterSource==='reserve'?60:plan.waterUsers*settings.water*settings.days;
 const capacity=Math.floor(wet.area*.71*.80*1000);
 const litres=Math.min(capacity,required);
 const height=litres/(wet.area*.8*1000);
 c.tank={box:wet.box,shape:wet.shape,required,capacity,litres,height};
}

export function wardrobeCapacity(wardrobe){
 // Exclude back, tracks, plinth and gables. Keep allowance for
 // clearances around hangers and stacks. Never count wall infills.
 return Math.floor((wardrobe.sections??[wardrobe]).reduce((total,part)=>{
  const {box:[l,r,a,b],face,height}=part;
  const length=part.length??(face[0]?b-a:r-l),partitions=2*Math.ceil(length/2.08)-1;
  return total+Math.max(0,length-.064-.022*partitions)*.55*(height-.106)*.62*1000;
 },0));
}

export function assignProgram(plan,c,settings){
 c.prep=kitchenPrep(c);
 c.sofa=sofaRun(c,settings.seatCm);
 c.sofaBed=sofaBed(c);
 c.podium=settings.loungeMode==='podium'?floorRoom(plan,c):null;
 c.classic=settings.loungeMode==='classic';
 if(c.classic||c.podium)c.sofa={...c.sofa,litres:0};
 if(c.podium&&c.coffeeBox){
  c.openArea+=area(cutBox(plan.bands.standing,c.coffeeBox));
  c.occupied=c.occupied.filter(o=>o!==c.coffeeBox);
  c.coffeeBox=null;
 }
 c.cinema=settings.cinema?cinemaPlan(c):null;
 const main=c.w>=1.4?2:1,guest=c.sofaBed?1:0;
 const needed=Math.max(settings.people-main,settings.people+settings.guests-main-guest);
 // Older project files contained extra loft pads. Keep the array empty
 // for the diagram/transfer contract, and charge every new bed to the floor.
 c.extraBeds=[];
 c.secondary=downstairsBed(plan,c,needed);
 if(c.secondary){
  c.occupied.push(c.secondary.box);
  c.openArea-=area(cutBox(plan.bands.standing,c.secondary.box));
  c.paths.push(c.secondary.route);
 }
 c.permanent=main+(c.secondary?.places??0);
 c.capacity=c.permanent+guest;
 c.unplaced=Math.max(0,settings.people-c.permanent,settings.people+settings.guests-c.capacity);
 c.storageLitres=c.wardrobe?wardrobeCapacity(c.wardrobe):0;
 return c;
}
