import {area,cutBox,spanAt} from './space-contours.js';
import {floorSweep} from './space-circulation.js';
import {mirror,overlaps,deckTop,soffit} from './space-zones.js';
import {hammockPlan} from './space-hammock-plan.js';
import {familyLoft} from './space-loft-family.js';

const size=([l,r,a,b])=>(r-l)*(b-a);
const within=(ring,box)=>area(cutBox(ring,box))>=size(box)-1e-7;
const pad=([l,r,a,b],d)=>[l-d,r+d,a-d,b+d];

// Keep the full roof of the wet and service bays. Only take back the free
// front edge. The 160 mm includes the moving bed screen and the deck rail.
// The shaft deduction still belongs to accountFlue, after glazing selection.
function plateFit(plan,c,extension){
 if(!c?.upper)return null;
 const {bands}=plan,{bed,landing,deckBox,deck}=c;
 const beds=[bed,...c.extraBeds??[]];
 const front=extension?.front??Math.min(deckBox[3],Math.max(
  landing[3]+.16,c.kitchen[3]+.12,...beds.map(b=>b[3]+.16),
  (c.cinema?.projector?.[2]??-Infinity)+.133,
  (c.services?.panel?.box[3]??-Infinity)+.10,(c.flue?.hole?.[3]??-Infinity)+.12
 ));
 const box=[deckBox[0],deckBox[1],deckBox[2],front];
 const deckShape=cutBox(bands.slab,box);
 const usable=cutBox(bands.upperSeat,box),high=cutBox(bands.upperStand,box);
 let upperArea=area(usable),highArea=area(high);
 for(const b of beds){
  upperArea+=size(b)-area(cutBox(usable,b));
  highArea-=area(cutBox(high,b));
 }
 const level=c.level==='standing'&&highArea<1?'loft':c.level;
 return {deck:[deck[0],deck[1],deck[2],front],deckBox:box,deckShape,
  usable,high,upperArea,highArea:Math.max(0,highArea),level};
}

// Keep the full geometric envelope for the guard, panel reveals and
// service fittings. Only seated and standing intersections with the hole
// reduce the already height-qualified floor areas.
function floorAreas(plan,c,fit,loft){
 const hammock=hammockPlan(plan,{...c,...fit,loft});
 if(!hammock)return {...fit,hammock:null};
 const highArea=Math.max(0,fit.highArea-hammock.highLoss);
 return {...fit,hammock,upperArea:Math.max(0,fit.upperArea-hammock.usableLoss),
  highArea,level:fit.level==='standing'&&highArea<1?'loft':fit.level};
}

export function loftFit(plan,c=plan.best){
 const fit=plateFit(plan,c,c?.loft?.extension);
 return fit&&floorAreas(plan,c,fit,c.loft);
}

function reservations(plan,c){
 const boxes=[...c.occupied,c.lounge,c.dressing,c.wardrobe?.clear,c.sofaBed,c.stove?.clear,
  c.secondary?.bed,c.secondary?.clear,c.flue?.riser,c.services?.riser?.box,c.services?.panel?.box,
  ...c.chairs?.flatMap(chair=>[chair.open.box,chair.folded.box])??[]].filter(Boolean);
 const r=plan.width/2;
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  boxes.push(pad([Math.min(x,u),Math.max(x,u),Math.min(z,v),Math.max(z,v)],r));
 }
 // Keep the entire front of the removable technical cabinet unobstructed.
 if(c.tech)boxes.push([c.tech[0],c.tech[1],c.tech[3],c.tech[3]+plan.width]);
 return boxes;
}

// The frame spans from the wet-room jamb along the stair stringer to the
// perimeter beyond the kitchen. Never split the working aisle with a post.
// All dimensions below describe the drawing, not structural design limits.
export function loftPlan(plan,c=plan.best){
 const fit=plateFit(plan,c);
 if(!fit)return null;
 if(plan.familyDuo&&plan.settings.railMode==='net'){
  const rear=loftFramePlan(plan,c,fit,true);
  const frame=familyLoft(plan,c,rear,reservations(plan,c));
  if(frame){
   frame.fit=floorAreas(plan,c,plateFit(plan,c,frame.extension),frame);
   if(frame.fit.hammock)return frame;
  }
 }
 const frame=loftFramePlan(plan,c,fit);
 frame.fit=floorAreas(plan,c,fit,frame);
 return frame;
}

function loftFramePlan(plan,c,fit,outerFirst=false){
 const front=fit.deckBox[3],core=c.bath[3],projection=Math.max(0,front-core);
 const base={fit,trim:c.deckBox[3]-front,projection,posts:[],beams:[],walk:c.walk,
  footprint:0,overhang:projection,span:null};
 if(projection<.90)return base;
 const axis=-c.sign,edge=mirror(axis,c.stair)[1],end=mirror(axis,c.tech??c.kitchen)[1];
 const boxes=reservations(plan,c),half=.042,lo=soffit-.078,halfDepth=.038;
 const fits=box=>within(fit.deckShape,box)&&plan.shell.ceiling(box)>=deckTop;
 const available=box=>!plan.link?.blocks(box)&&!boxes.some(b=>overlaps(b,box))&&fits(box);
 const stop=Math.max(c.kitchen[3]+.118,c.stair[2]+half);
 let start=front-.076;
 if(c.cinema?.projector){
  // The lens points towards -Z. Keep the high ray to the upper screen
  // edge below even the near face of the beam, not just its centre.
  const {projector:[,py,pz],center,top}=c.cinema;
  const lensZ=pz-.115,lensTop=py+.015;
  const fraction=(lensTop-lo+.005)/(lensTop-top);
  if(!(fraction>0&&fraction<1)||!center)return base;
  start=Math.min(start,lensZ-(lensZ-center[2])*fraction-halfDepth);
 }
 let sweep,trials=0;
 for(let z=start;z>=stop-1e-6;z-=.065){
  const seat=pad([axis*(edge+.05),axis*(edge+.05),z,z],half);
  if(!available(seat))continue;
  const slice=spanAt(fit.deckShape,1,z);
  if(!slice)continue;
  const limit=axis===1?slice[1]:-slice[0];
  // Scribe against the wet-height contour as well as the slab. The
  // dome can be narrower at ankle height than at the top of a column.
  const wet=spanAt(plan.bands.wet,1,z);
  if(!wet)continue;
  const wall=Math.min(limit,axis===1?wet[1]:-wet[0]);
  // A cut edge can leave a narrow strip beyond the service cabinet.
  // The last position still keeps the complete shoe 14 mm inside.
  for(const inset of outerFirst?[.056,.083,.132,.194,.257]:[.132,.083,.194,.257,.056]){
   const x=wall-inset;
   if(x-half<end+.004||x<limit-.35)continue;
   const outer=pad([axis*x,axis*x,z,z],half);
   if(!available(outer))continue;
   const beam=[Math.min(seat[0],outer[0]),Math.max(seat[1],outer[1]),z-halfDepth,z+halfDepth];
   if(!fits(beam)||[c.wingBox,c.wardrobe?.box,c.flue?.riser,c.services?.panel?.box,
    c.secondary?.bed,c.stove?.box].some(b=>b&&overlaps(b,beam)))continue;
   // The exact swept rectangles above are authoritative for named
   // paths. Also reject a frame if it strands a previously open pocket.
   sweep??=floorSweep(plan);
   const walk=sweep({...c,occupied:[...c.occupied,seat,outer]});
   if(!walk.unusable&&walk.reachable>=.9){
    return {...base,posts:[{kind:'stair',box:seat,hi:lo},{kind:'wall',box:outer,hi:lo}],
     beams:[{box:beam,lo,hi:soffit}],footprint:size(seat)+size(outer),walk,
     span:x-edge-.05,overhang:front-z};
   }
   if(++trials>=3)return base;
  }
 }
 return base;
}
