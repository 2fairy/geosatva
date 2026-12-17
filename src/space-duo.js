import {envelope} from './room-envelope.js';
import {splitPair} from './space-pair.js';
import {spaceBands} from './space-zones.js';
import {wardrobeCapacity} from './space-program.js';
import {annexPlan} from './space-annex.js';
import {area,cutBox} from './space-contours.js';
import {circulation} from './space-circulation.js';
import {familyBath} from './space-family-bath.js';
import {fluePlan} from './space-flue.js';

// Each half retains its world orientation. Its origin is the centre of
// the parent dome. The virtual seam is only used for clipping geometry.
export function place(shell,[u,v]){
 const {local,world}=shell;
 shell.local=(x,z)=>local(x-u,z-v);
 shell.world=(x,z)=>{const [a,b]=world(x,z);return [u+a,v+b]};
}
export const blocksStrip=strip=>box=>area(cutBox(strip,box))>1e-7;
export const annexToMain=(first,annex)=>([x,z])=>first.shell.local(...annex.world(x,z));
export function connection(shell,{x,z,yaw,width}){
 const cs=Math.cos(yaw),sn=Math.sin(yaw),half=width/2;
 const at=(u,v)=>shell.local(u*cs+v*sn,v*cs-u*sn);
 // Leave a full width from the centre to the connecting chord. A floor
 // piece can block the passage even when its centre lies outside it.
 const l=Math.min(0,x)-half,r=Math.max(0,x)+half;
 const strip=[at(l,0),at(r,0),at(r,z),at(l,z)];
 const end=at(x,z);
 return {strip,end,width,blocks:blocksStrip(strip)};
}

// Divide one request, never duplicate it in both domes. A tea table is
// indivisible and a secondary programme needs at least one real station.
export function programmes(settings){
 const {purpose,places,mix:[second,...extra]}=settings;
 const main={...settings,mix:[]};
 if(purpose==='home'){
  if(second)return [main,{...settings,purpose:second,mix:extra}];
  return [{...main,people:Math.min(2,settings.people),guests:Math.min(1,settings.guests)}];
 }
 if(purpose==='empty')return [main,main];
 if(purpose==='pool')return [main,{...main,purpose:'empty'}];
 const step=purpose==='tea'?2:1;
 let count=Math.min(places,Math.ceil(places/(2*step))*step);
 if(second&&places>1)count=Math.min(count,places-1);
 if(second==='tea'&&(places-count)%2&&count>1)count--;
 main.places=count;
 const rest=places-count;
 return [main,{...settings,purpose:second??(rest?purpose:'empty'),places:Math.max(1,rest),mix:extra}];
}

function programme(room){
 const {purpose,mix}=room.settings,c=room.best;
 const requested=c.activity&&purpose!=='empty'?room.settings.places:0;
 const places=c.places??0;
 return {purpose,mix,requested,places,unplaced:Math.max(0,requested-places),absent:c.absent??[]};
}

function dayRoom(room,settings,entry,single){
 const {portal,model}=room;
 // activities() guards the straight centre line. In an unequal pair the
 // seam is off axis, so reserve the full chord including its lateral jog.
 const guard={...portal,x:0,width:portal.width+2*Math.abs(portal.x)};
 const plan=single(model,settings,{...entry,connection:guard,waterUsers:0});
 if(!plan.error)plan.link=connection(plan.shell,portal);
 return plan;
}

function dayAnnex(room,settings,single){
 const {portal}=room,{x,z,width}=portal;
 const plan=dayRoom(room,settings,{...portal,dayAnnex:true},single);
 if(plan.error)return plan;
 // Keep the walk/view/diagram contract of a residential annex. The
 // threshold is the open joint, not the standing pose behind the joint.
 const half=width/2,aisle=[Math.min(0,x)-half,Math.max(0,x)+half,-half,z-.0001];
 if(!(plan.shell.ceiling(aisle)>=2))return {error:'fit'};
 const route=[[x,z],[x,0]];
 if(x!==0)route.push([0,0]);
 const focus=plan.best.items.filter(q=>q.kind==='station').sort((a,b)=>a.z-b.z)[0];
 const target=focus?[focus.x*.65,Math.min(1.1,.35+focus.h*.5),focus.z*.75]:[0,.85,0];
 const view={eye:[x,1.47,Math.min(plan.entry[1],2.06)],target,fov:77};
 return Object.assign(plan,{portal,route,aisles:[aisle],mode:settings.purpose,view,walk:plan.best.walk,
  regions:[],returns:[],beds:[],capacity:0,required:0,unplaced:0});
}

export function planPair(model,settings,entry,single){
 if(settings.cover!=='panels')return {error:'pair',reason:'canopy'};
 const pair=splitPair(model,entry);
 if(pair.error)return pair;
 const [a,b]=pair.rooms;
 const [main,second]=programmes(settings);
 const home=settings.purpose==='home';
 // In a doorless study choose a radial approach clear of the junction.
 const door={...a.entry,connection:a.portal,yaw:a.entry.yaw??a.portal.yaw+Math.PI*.30,
  waterUsers:settings.people+settings.guests};
 if(home&&!second&&model.design==='twins'&&settings.second==='kids')door.familyDuo=true;
 const first=home?single(a.model,main,door):dayRoom(a,main,door,single);
 if(first.error)return first.error==='fit'?{error:'pair',reason:'access'}:first;
 const c=first.best;
 let annex;
 if(second)annex=dayAnnex(b,second,single);
 else{
  const additional=Math.max(0,settings.people-c.permanent,settings.people+settings.guests-c.capacity);
  const shell=envelope(b.model,b.portal.yaw),bands=spaceBands(shell,b.portal.glass);
  annex=annexPlan(shell,bands,{...settings,additional},b.portal);
 }
 if(annex.error)return {error:'pair',reason:'annex'};
 const {shell,bands}=annex;
 const theta=door.yaw+first.rotation*Math.PI/180;
 place(first.shell,a.origin);place(shell,b.origin);
 const delta=b.portal.yaw-theta,offset=first.shell.local(...b.origin);
 const toMain=annexToMain(first,shell);
 first.pair=pair;first.annex=annex;
 first.annexTransform={delta,offset,toMain};
 annex.entryCells=b.entry.entryCells;
 annex.storageLitres=0;
 if(annex.wardrobe)annex.storageLitres=wardrobeCapacity(annex.wardrobe);
 if(!second){
  const occupied=[...annex.regions,...annex.returns].map(q=>q.box);
  annex.walk=circulation({bands,width:first.width,entry:[b.portal.x,b.portal.z-first.width/2-.035]},{occupied});
 }
 const standing=area(bands.standing),permanent=c.permanent+annex.capacity,capacity=c.capacity+annex.capacity;
 first.totals={floor:first.shell.area+shell.area,volume:first.shell.volume+shell.volume,
  standing:first.standingArea+standing,open:first.openArea+annex.openArea,
  reachable:c.walk.reachable+annex.walk.reachable,pockets:c.walk.pockets+annex.walk.pockets,
  use:first.useArea+standing-annex.walk.pockets,permanent,capacity,
  unplaced:home?Math.max(0,settings.people-permanent,settings.people+settings.guests-capacity):0};
 if(second){
  first.programme=programme(first);
  annex.programme=programme(annex);
  const uses=[first.programme,annex.programme].filter(q=>!['home','empty'].includes(q.purpose));
  const sum=key=>uses.reduce((n,q)=>n+q[key],0);
  Object.assign(first.totals,{programmes:uses,places:sum('places'),
   requestedPlaces:sum('requested'),unplacedPlaces:sum('unplaced')});
 }
 // Retain the project inputs for a resize, seed change or serialisation.
 first.settings=settings;
 if(first.familyDuo)for(const variant of first.variants){
  // Use world-aligned casing and duct positions, after placing both shells.
  variant.flue=fluePlan(model,first,variant);
  const bath=familyBath(first,variant);
  if(!bath)continue;
  variant.familyBath=bath;
  // The footprint remains reserved. The new cabins replace the original
  // low service cabinets, including their contents and storage allowance.
  variant.bays=variant.bays.filter(q=>!bath.wings.some(wing=>wing.box===q.box));
 }
 return first;
}
