import {area,cutBox,spanAt} from './space-contours.js';
import {mirrorAccess,bathRecesses,showerRecesses,wetRoom,reserved} from './space-recess-plan.js';
import {overlaps,mirror,deckTop} from './space-zones.js';
import {utilityRooms} from './space-utility-rooms.js';
import {filterHatch} from './space-utility-plan.js';

const fits=(shape,box)=>area(cutBox(shape,box))>=(box[1]-box[0])*(box[3]-box[2])-1e-6;
const pad=([l,r,a,b],d)=>[l-d,r+d,a-d,b+d];

// Access above the water service bay only. Check both the equipment and
// the access from above, including the actual loft + bedding / pipe shaft.
// Nothing pierces the ground floor or changes a house fabrication layer.
function accessAbove(plan,bay,items,room){
 const c=plan.best;
 if(!bay||!c.upper||!c.deckShape?.length)return;
 const obstructions=[c.bed,c.landing,c.flue?.hole,...c.extraBeds,...items.flatMap(u=>u.rows.map(q=>q.box))].filter(Boolean);
 if(room)obstructions.push(pad(room.floor,.075),...room.rows.map(q=>q.box),...(room.machine?[room.machine.box]:[]));
 const shape=plan.bands.profile.clear(.84,deckTop+.50);
 const [l]=mirror(c.sign,c.bath);
 for(const [w,d] of [[.54,.48],[.45,.42],[.4,.34]])for(let k=0;k<14;k++)for(let i=0;i<14;i++){
  const right=l-.084-.08*k,front=c.z-.068-.076*i;
  const box=mirror(c.sign,[right-w,right,front-d,front]),clear=pad(box,.032);
  if(!fits(bay.shape,clear)||!fits(c.deckShape,clear)||!fits(shape,clear))continue;
  if(obstructions.some(b=>overlaps(clear,b)))continue;
  if(c.flue){
   const [, ,p,q]=c.flue.points;
   if(overlaps(clear,[Math.min(p[0],q[0])-.094,Math.max(p[0],q[0])+.094,Math.min(p[2],q[2])-.094,Math.max(p[2],q[2])+.094]))continue;
  }
  return {box,w,d};
 }
}

function waterRiser(plan,q){
 if(!q||q.depth<.08)return;
 const {x,back,depth}=q,z=back-depth+Math.min(.063,depth*.53);
 const top=q.y-q.h/2-.012,low=.017;
 const box=[x-.171,x+.171,z-.026,back];
 if(box[2]<plan.best.bathBox[2]||!fits(plan.bands.seated,box)||reserved(plan,box,low,top))return;
 return {box,x,z,low,top,back};
}

// Report the whole space behind the finished partition, separately from
// storage. Only shelves opened through a real aperture ever earn litres.
export function serviceStudy(plan){
 const c=plan.best;
 if(!c.studio)return null;
 const [l,r,a]=c.familyBath?.hall??c.bath,back=[l,r,c.bathBox[2],a];
 const rear=cutBox(plan.bands.counter,back),q=mirrorAccess(plan);
 const widths=rear.map(([x])=>a-(spanAt(plan.bands.counter,0,x)?.[0]??a));
 const bays=(c.bays??[]).filter(o=>o.name==='utility'||o.name==='laundry');
 const shift=c.bathShift??0;
 // Neither the washer nor its clear turning floor should follow the
 // rear wall. Preserve the returns at the chosen kitchen shoulder.
 const original=shift?{...plan,best:{...c,bath:[l,r,a+shift,c.bath[3]],showerLength:undefined}}:plan;
 const rooms=utilityRooms(original,bays),clearArea=rooms.reduce((sum,o)=>sum+o.clearArea,0);
 const niches=bathRecesses({...plan,best:{...c,services:{rooms}}});
 const bay=bays.find(q=>q.name==='utility');
 const wash=rooms.find(q=>q.name==='utility'),panel=accessAbove(plan,bay,niches,wash);
 // A floor-access hatch must never open into a person or their shelving.
 // The lower through-opening in the technical cabinet is the alternative.
 if(wash&&!panel)wash.filters=filterHatch(plan,bay);
 const showerNiches=c.familyBath?[]:showerRecesses(plan),riser=waterRiser(plan,q);
 const wet=wetRoom(plan),rail=wet.s*(wet.split+wet.r)/2;
 const showerView=c.familyBath?.showerView??{eye:[rail,1.435,wet.b-.277],target:[rail,1.24,wet.a+.023],fov:77};
 const gainedArea=shift*(wet.r-wet.l);
 const result={back,rear,area:area(rear),niches,mirror:q,panel,rooms,clearArea,
  shift,gainedArea,gainedVolume:gainedArea*(2.065-.025),showerNiches,showerView,riser,
  min:Math.max(0,Math.min(...widths)),max:Math.max(0,...widths),
  sides:bays.map(b=>({name:b.name,area:b.area,shape:b.shape,
   niche:niches.find(v=>v.name===b.name)?.storageLitres??0}))};
 // A projection that is not even deep enough for the selected passage
 // is an installation gap, never a secret room or extra standing area.
 result.room=result.max>=plan.width&&area(cutBox(plan.bands.standing,back))>=plan.width**2;
 return result;
}
