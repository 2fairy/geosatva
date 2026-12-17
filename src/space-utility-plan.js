import {area,cutBox,spanAt} from './space-contours.js';
import {clip} from './room-envelope.js';
import {overlaps} from './space-zones.js';
import {recessStudy} from './space-recess-plan.js';

const fits=(ring,[l,r,a,b])=>area(cutBox(ring,[l,r,a,b]))>=(r-l)*(b-a)-1e-6;
const depthBox=(x,w,z,d)=>[x-w/2,x+w/2,Math.min(z,z+d),Math.max(z,z+d)];

// A slot at the end of the wardrobe cannot be operated through its side.
// Require standing height, a clear opening and a connection to the same
// reachable floor as the door. Ignore the boundary cell of the 50 mm grid.
function apron(plan,x,z,face){
 const {best:c,width,bands}=plan;
 const step=c.walk?.step??.05;
 for(const shift of [0,-.10,.10]){
  const clear=depthBox(x+shift,width,z,face*width);
  if(!fits(bands.standing,clear)||c.occupied.some(b=>overlaps(b,clear)))continue;
  if(c.stove?.clear&&overlaps(c.stove.clear,clear))continue;
  const [l,r,a,b]=clear,inner=[l+step,r-step,a+step,b-step];
  if(c.walk?.strips?.some(([u,v,w])=>overlaps(inner,[u,u+w,v,v+step])))continue;
  return clear;
 }
}

// Stop the fitted tops underneath a real window sill, including a sloped
// pane that only enters this bay near one end.
function sill(plan,bay){
 let height=bay.name==='return'?2.01:.845;
 const [l,r,a,b]=bay.box;
 for(const t of plan.shell.triangles){
  if(!plan.glass?.has(t.key)&&!plan.entryCells?.has(t.key))continue;
  const p=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  for(const [,y] of p)height=Math.min(height,y-.035);
 }
 return Math.max(0,height);
}

function hatch(plan,bay){
 const tech=plan.best.tech;
 if(!tech)return;
 const x=(tech[0]+tech[1])/2,z=bay.box[3];
 if(Math.abs(z-tech[2])>.002)return;
 const clear=apron(plan,x,tech[3],1);
 if(!clear)return;
 for(const d of [.30,.235,.17]){
  const box=depthBox(x,.414,z,-d);
  if(fits(bay.shape,box))return {box,x,w:.414,z,d,face:1,clear,access:'hatch'};
 }
}
export function filterHatch(plan,bay){
 if(sill(plan,bay)<.8)return;
 const slot=hatch(plan,bay);
 if(slot&&slot.d>=.225)return {...slot,low:.317,top:.74};
}

function endAccess(plan,bay,cap){
 const face=bay.name==='return'?-1:1;
 const z=bay.box[face===1?3:2],span=spanAt(bay.shape,1,z-face*.004);
 if(!span)return;
 for(const w of [.62,.48,.36])for(const d of [.39,.275]){
  const lo=span[0]+.018+w/2,hi=span[1]-.018-w/2;
  for(let u=lo;u<=hi+.04&&lo<=hi;u+=.04){
   const x=Math.min(u,hi),box=depthBox(x,w,z,-face*d);
   if(!fits(bay.shape,box))continue;
   const clear=apron(plan,x,z,face);
   if(!clear)continue;
   const top=Math.min(cap-.036,1.74,plan.shell.ceiling(box)-.015);
   if(top>.35)return {x,w,z,d,box,face,clear,access:'aisle',top};
  }
 }
}

// The drawing and the volume estimate use identical shelf spacing.
function shelfLayout({w,d,top,low,access}){
 const h=top-low,rows=Math.max(1,Math.floor(h/(access==='hatch'?.205:.32)));
 const inside=w-.034,pitch=(h-.017)/rows;
 const litres=Math.floor(1000*.55*inside*(d-.032)*(h-.017*(rows+1)));
 return {h,rows,inside,pitch,litres};
}

// Optional emitters use the same cuts when the renderer is present.
// Plain calculations never import the 3D assembly.
export function utilityStudy(plan,draw=null){
 const c=plan.best,data={bays:[],storageLitres:0,accessibleBays:0,recesses:[],recessLitres:0};
 for(const bay of c.bays??[]){
  if(bay.name==='pantry')continue; // Already fitted by spacePantry.
  const cap=sill(plan,bay),wet=bay.name==='utility';
  const status={name:bay.name,kind:'filler',access:'none',storageLitres:0,height:cap};
  data.bays.push(status);
  if(wet||bay.name==='laundry'){
   const q=recessStudy(plan,bay);
   if(q.reason)status.recessReason=q.reason;
   else{
    status.recess=q;data.recesses.push(q);
    data.recessLitres+=q.storageLitres;data.storageLitres+=q.storageLitres;
    draw?.recess(q);
   }
  }
  const room=c.services?.rooms?.find(q=>q.box===bay.box);
  if(room&&!(status.recessReason&&c.services.niches.some(q=>q.name===bay.name))){
   // An open room replaces both the spanning worktop and its closed end.
   // The separate low hatch in the kitchen can remain outside the room.
   Object.assign(status,{kind:'storage',access:room.access,box:room.box,clear:room.clear,
    storageLitres:room.storageLitres,view:room.view,clearArea:room.clearArea});
   draw?.room?.(room);
   const slot=wet&&hatch(plan,bay);
   if(room.filters)status.filterHatch=room.filters;
   else if(slot&&cap>.54&&!overlaps(slot.box,room.floor)){
    slot.low=.317;slot.top=Math.min(.74,cap-.036);
    const shelving=shelfLayout(slot);
    status.storageLitres+=shelving.litres;
    status.hatch=slot;draw?.storage(slot,shelving);
   }
   data.storageLitres+=status.storageLitres;
   continue;
  }
  if(cap<.15){status.kind='window';continue}
  draw?.shelf(bay,cap);
  let slot=wet?hatch(plan,bay):endAccess(plan,bay,cap);
  if(wet&&c.tank){
   const top=.06+c.tank.height;
   if(Math.max(top,.377)+.032>cap-.033){
    status.kind='window';status.tankConflict=true;continue;
   }
   draw?.water(bay,slot,top);
   status.kind='tank';status.litres=c.tank.litres;
  }else{
   if(slot){
    slot.low=wet?.317:.07;
    if(wet)slot.top=Math.min(.74,cap-.036);
    if(slot.top-slot.low<.182)slot=null;
   }
   draw?.end(bay,cap,slot);
   if(slot){
    status.kind='storage';
    const shelving=shelfLayout(slot);
    status.storageLitres=shelving.litres;
    draw?.storage(slot,shelving);
    data.storageLitres+=status.storageLitres;
   }
  }
  if(slot){
   Object.assign(status,{access:slot.access,clear:slot.clear,box:slot.box});
  }
 }
 for(const item of data.bays){
  if(item.recess&&item.access==='none'){
   const {box,clear,storageLitres}=item.recess;
   // The tank's primary access can only be the service hatch. Bathroom
   // storage above it never turns an inaccessible tank into an accessible one.
   if(item.name==='laundry')Object.assign(item,{kind:'storage',access:'bath',box,clear,storageLitres});
  }
  if(item.access!=='none'||item.recess)data.accessibleBays++;
 }
 return data;
}
