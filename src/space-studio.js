// Compact homes: anchor the wet wall to the rear facets. The bed slides
// independently above it. Allocate a real lounge before measuring leftover
// floor, and share the working apron between cooking and access to storage.
import {area,cutBox,spanAt} from './space-contours.js';
import {mirror,mid,overlaps,deckTop,mattress,upperZone,fittedZones} from './space-zones.js';
import {wardrobeRun} from './space-modules.js';
import {circulation} from './space-circulation.js';
import {assignProgram,serviceBays} from './space-program.js';
import {wardrobeWidth} from './space-wardrobe-plan.js';
import {mirrorAccess,reserved} from './space-recess-plan.js';

const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const eps=1e-6;
function bounds(polygon,axis,a,b){
 const ends=[spanAt(polygon,axis,a),spanAt(polygon,axis,b)];
 if(!ends[0]||!ends[1])return;
 let l=Math.max(ends[0][0],ends[1][0]),r=Math.min(ends[0][1],ends[1][1]);
 // At a folded joint a vertex between the two corners can be limiting.
 const mid=(l+r)/2;
 for(const p of polygon)if(p[axis]>a&&p[axis]<b){
  if(p[1-axis]<mid)l=Math.max(l,p[1-axis]);
  else r=Math.min(r,p[1-axis]);
 }
 return r>l?[l,r]:null;
}
const faceRing=(ring,s)=>s===1?ring:ring.map(([x,z])=>[-x,z]);
const square=(x,z,r)=>[x-r,x+r,z-r,z+r];
const swept=(a,b,r)=>[Math.min(a[0],b[0])-r,Math.max(a[0],b[0])+r,Math.min(a[1],b[1])-r,Math.max(a[1],b[1])+r];

// Sliding the kitchen shoulder towards the centre can leave a deep
// strip behind a fixed-depth shower. Spend that strip on the wet room
// only. The front of the glass, doorway and the dry landing do not move.
function extendShower(plan,c){
 if(c.tub)return;
 const [l,r,a,b]=c.bath,limit=bounds(plan.bands.wet,0,l,r);
 if(!limit)return;
 const available=Math.floor((a-limit[0]-.018)*100);
 for(let cm=available;cm>=6;cm-=2){
  const shift=cm/100,bath=[l,r,a-shift,b];
  if(plan.shell.ceiling(bath)<2.1||reserved(plan,[l,r,a-shift,a],0,2.1))continue;
  const hatch=mirrorAccess({...plan,best:{...c,bath}});
  if(!hatch||hatch.depth<.11)continue;
  c.bath=bath;c.bathShift=shift;
  c.showerLength=Math.min(.82,b-a-.13-.59)+shift;
  break;
 }
}

// Find the first accessible tread and the farthest permissible head end
// in the whole mattress + seated-head band, not at a bounding cylinder.
function upperFit(plan,dna,s,edge){
 const {shell,bands}=plan,rect=(...v)=>mirror(s,v);
 const reach=faceRing(bands.profile.clear(0,deckTop+1.2),s);
 const access=bounds(reach,0,edge,edge+.66);
 if(!access||access[1]-access[0]<1.25)return;
 const stairZ=Math.max(access[0]+.605,plan.link?-.92:-.64);
 const stair=rect(edge,edge+.66,stairZ-.6,stairZ+.65);
 const ring=faceRing(bands.profile.clear(0,deckTop+mattress+.9),s);
 const widths=plan.settings.people>2?[1.4,1.6,1.2]:[1.6,1.4,1.2];
 for(const w of widths)for(const across of [dna.across,!dna.across]){
  const toe=edge-.71;
  const u=across?Math.min(.46,stairZ+.76):toe;
  const span=bounds(ring,across?1:0,u-w,u);
  if(!span||span[1]-span[0]<2)continue;
  const back=span[0]+.002;
  const bed=across?rect(back,back+2,u-w,u):rect(u-w,u,back,back+2);
  if(mirror(s,bed)[1]>edge-.68||shell.ceiling(bed)<deckTop+mattress+.9)continue;
  // Sleep is limited to one primary bed on the mezzanine. Do not extend
  // the platform over the room just because the household has grown.
  const front=Math.max(stairZ+.18,bed[3]+.16,dna.front-.14);
  const loft=upperZone(bands,shell,s,stairZ,bed,stair,{edge,front:front-stairZ,compact:true});
  if(!loft||overlaps(bed,loft.landing))continue;
  return {upper:true,bed,w,stair,head:shell.ceiling(bed),...loft};
 }
}

function groundFit(plan,s,edge,z){
 const {shell,bands}=plan;
 const ring=faceRing(bands.profile.clear(0,1.22),s);
 for(const w of [1.6,1.4,1.2]){
  const span=bounds(ring,0,edge+.03,edge+.03+w);
  if(!span||span[1]-span[0]<2.005)continue;
  // The head is nearest the low facets. Keep the aisle at the long side.
  const a=span[0]+.002;
  const bed=mirror(s,[edge+.03,edge+.03+w,a,a+2]);
  const head=shell.ceiling(bed);
  if(head>=1.22&&bed[3]>z+.65)return {upper:false,bed,w,head,level:'ground',upperArea:0,highArea:0};
 }
}

function wardrobeFit(plan,side,first,obstacles){
 const ring=faceRing(plan.bands.profile.clear(0,2.01),side),r=plan.width/2;
 const front=Math.max(side*plan.entry[0]+r+.8,1.03);
 const far=front+.655,ends=bounds(ring,0,front,far);
 if(!ends)return;
 const a=Math.max(ends[0]+.004,first+.012),b=Math.min(ends[1]-.004,a+wardrobeWidth(plan.settings));
 if(b-a<.9)return;
 const box=mirror(side,[front,far,a,b]);
 const clear=mirror(side,[front-plan.width,front,a,b]);
 if(obstacles.some(o=>overlaps(o,box)||overlaps(o,clear))||plan.shell.ceiling(box)<2.01||
  plan.shell.ceiling(clear)<2)return;
 return wardrobeRun(plan,side,box,clear,ring,bounds);
}

// A cold space reservation only. It cannot certify a flue route, safe wall
// construction, combustion-air supply or permit installation of a stove.
function stoveFit(plan,c,obstacles){
 if(!c.stair)return;
 const s=c.sign,left=c.edge+.70;
 for(const shift of [.18,.04,-.10,.32]){
  const end=c.stair[3]-shift;
  const box=mirror(s,[left,left+.76,end-.72,end]);
  const clear=mirror(s,[left,left+Math.max(.76,plan.width),end,end+1.02]);
  if(plan.shell.ceiling(box)<2.12||plan.shell.ceiling(clear)<2)continue;
  if(obstacles.some(o=>overlaps(box,o)||overlaps(clear,o)))continue;
  if(c.deckBox&&overlaps(box,c.deckBox))continue;
  return {box,face:[0,1],clear};
 }
}

// Select the largest actual seating bay. The two dimensions are independent:
// favour a proper sofa over a deep one-seat alcove of similar floor area.
function loungeFit(plan,side,base,free){
 const near=side*plan.entry[0]+plan.width/2+.03;
 const ring=faceRing(plan.bands.seated,side);
 let best;
 for(const w of [2.65,2.45,2.25,2.1,2.0,1.9,1.8,1.72,1.62,1.55,1.46,1.4,1.3,1.2]){
  const span=bounds(ring,0,near,near+w);
  if(!span)continue;
  const start=Math.max(base,span[0]+.003);
  const d=Math.floor(Math.min(2.42,span[1]-start-.003)*100)/100;
  if(d<1)continue;
  const box=mirror(side,[near,near+w,start,start+d]);
  if(free.some(o=>overlaps(box,o))||plan.shell.ceiling(box)<1.55)continue;
  const score=Math.min(d,2.1)*2.1+w*d+(d>=1.8?1.6:0)+(w>=1.72?.9:0);
  if(!best||score>best.score)best={score,box};
 }
 return best?.box;
}

export function studioPlans(plan,input,dna){
 const {width,shell,bands,entry:[x,start]}=plan;
 const radius=width/2,foyer=square(x,start,radius);
 const door=Math.max(.9,width);
 const list=[],fittings=new Map();
 // The wall chord only depends on the side and first available station.
 // Reuse it for each depth of the wet core, checking every obstruction.
 const fitted=(s,first,obstacles)=>{
  const key=s+'/'+first;
  if(!fittings.has(key))fittings.set(key,wardrobeFit(plan,s,first,[]));
  const result=fittings.get(key);
  if(result&&!obstacles.some(b=>overlaps(b,result.clear)||overlaps(b,result.box)))return result;
 };
 const edge=clamp(1.11+(dna.edge-1.26)*.65,1.08,1.29);
 const left=1.02+(dna.left-.8)*.52;
 const tub=input.bath==='tub';
 const wetDepth=tub?1.65+.15+Math.max(.85,width):1.52+(dna.depth-1.52)*.5;
 const jamb=edge-.10-door;
 for(const s of input.side?[input.side]:[1,-1]){
  const rect=(...args)=>mirror(s,args),wet=faceRing(bands.wet,s);
  const reach=bounds(wet,0,-left,edge);
  if(!reach)continue;
  const loft=input.level==='ground'?null:upperFit(plan,dna,s,edge);
  const first=Math.ceil((reach[0]+wetDepth+.004)*40)/40;
  for(let i=0;i<5;i++){
   const z=first+.095*i;
   if(z+.6+width>start)continue;
   const wall=bounds(wet,1,z,z+.6);
   if(!wall)continue;
   const bath=rect(-left,edge,z-wetDepth,z);
   if(shell.ceiling(bath)<2.1)continue;
   const extent=Math.min(-wall[0]-.009,4.6);
   const services=extent+jamb>=2.62;
   const end=extent-(services?.60:0);
   const kitchen=rect(-end,jamb,z,z+.6);
   if(end+jamb<1.6||shell.ceiling(kitchen)<2.1)continue;
   const tech=services?rect(-extent,-end,z,z+.60):null;
   const boiler=services&&['gas','electric'].includes(input.boiler)?{box:rect(-extent,-end,z,z+.34),face:[0,1]}:null;
   // One apron reaches preparation, the door and the utility cabinet.
   const lane=z+(input.cinema?.635:.61)+radius;
   const leftLimit=Math.max(-extent+radius,-end+.025+radius);
   const apron=rect(leftLimit-radius,jamb,z+.60,lane+radius);
   if(shell.ceiling(apron)<2)continue;
   const ground=groundFit(plan,s,edge,z);
   for(const sleep of [loft,ground]){
    if(!sleep)continue;
    plan.tested++;
    const {stair,bed,upper}=sleep;
    const stairEnd=stair?stair[3]:bed[3]-width;
    const approach=stairEnd+.015+radius;
    const stops=[[s*(jamb+door/2),z-.5,lane],[s*leftLimit,lane,lane],
     upper?[mid(stair)[0],approach,approach]:[s*(edge-radius),bed[3]-.41,lane]];
    const paths=stops.map(([u,v,k])=>[[x,start],[x,k],[u,k],[u,v]]);
    const routes=paths.flatMap(path=>path.slice(1).map((p,j)=>swept(path[j],p,radius)));
    if(routes.some(box=>shell.ceiling(box)<2))continue;
    const fixed=[kitchen,tech,stair??bed].filter(Boolean);
    if(fixed.some(box=>routes.some(r=>overlaps(r,box)))||!upper&&overlaps(bed,bath))continue;
    // Standing in front of sliding doors can share a circulation strip.
    // The closed cabinet itself must stay out of it.
    let wardrobe=fitted(s,upper?approach+radius:bed[3]+.36,[...fixed,bath]);
    if(wardrobe&&(plan.link?.blocks(wardrobe.box)||routes.some(r=>overlaps(r,wardrobe.box))))wardrobe=null;
    const hallEdge=s*x+radius;
    let dressing;
    for(let b=start+radius;b>=start-.72;b-=.05){
     const box=rect(hallEdge,hallEdge+.80,b-.80,b);
     if(shell.ceiling(box)>=2&&![...fixed,bath,...routes,wardrobe?.box].some(r=>r&&overlaps(box,r))){dressing=box;break}
    }
    if(!dressing)continue;
    const free=[...fixed,bath,dressing,wardrobe?.box,wardrobe?.clear,...routes].filter(Boolean);
    const lounge=loungeFit(plan,-s,lane+radius+.009,free);
    if(!lounge)continue;
    if(tub&&(lounge[3]-lounge[2]<1.9||end+jamb<2.25))continue;
    if(upper&&(input.people>2||input.people+input.guests>3)){
     // Move the closed storage toward the opposite end of the lounge.
     // Its actual oblique footprint and both door leaves stay clear.
     const other=fitted(-s,lounge[3]+.03,[...fixed,bath,lounge,dressing,foyer]);
     wardrobe=other&&!plan.link?.blocks(other.box)&&!routes.some(r=>overlaps(r,other.box))?other:null;
    }
    const v={studio:true,tub,frontSeat:input.cinema&&lounge[1]-lounge[0]>=1.94&&lounge[3]-lounge[2]>1.71,sign:s,z,bath,kitchen,wing:null,edge,door,jamb,returning:false,
     ...sleep,length:end+jamb,lounge,livingSide:-s,foyer,dressing,hallSide:s,paths,wardrobe,boiler,tech};
    v.stove=input.boiler==='wood'?stoveFit(plan,v,[...free.filter(o=>!routes.includes(o)),lounge]):null;
    if(v.stove&&plan.link?.blocks(v.stove.box))v.stove=null;
    Object.assign(v,fittedZones(v,bands,[...free,lounge,v.stove?.box].filter(Boolean)));
    // The shallow entry cabinet is optional. A cupboard cannot seal
    // the only accessible path into the second dome.
    if(plan.link&&!v.wardrobe&&v.storage.length&&plan.link.blocks(v.storageBox)){
     v.occupied=v.occupied.filter(box=>box!==v.storageBox);
     v.openArea+=area(cutBox(bands.standing,v.storageBox));v.storage=[];
    }
    const extras=[v.stove?.box,tech].filter(Boolean);
    v.occupied.push(...extras);
    for(const box of extras)v.openArea-=area(cutBox(bands.standing,box));
    serviceBays(plan,v,input);
    if(v.occupied.some((a,i)=>v.occupied.slice(i+1).some(b=>overlaps(a,b))))continue;
    if(v.occupied.some(o=>o!==v.bathBox&&routes.some(r=>overlaps(r,o))))continue;
    if(plan.link&&v.occupied.some(plan.link.blocks))continue;
    assignProgram(plan,v,input);
    if(v.sofaBed&&plan.link?.blocks(v.sofaBed)){
     v.sofaBed=null;v.capacity=v.permanent;
     v.unplaced=Math.max(0,input.people+input.guests-v.permanent);
    }
    const seat=v.sofa.width;
    const closet=wardrobe?.length??0;
    const social=(lounge[1]-lounge[0])*(lounge[3]-lounge[2]);
    // The overlap of routes is intentional. A square metre of passage
    // earns no bonus over space for two people to eat, sit or sleep.
    v.score=(v.frontSeat?8:0)+(upper?10:0)+sleep.w*6+(seat>=1.9?6:seat>=1.8?4:0)+social*2.15+v.comfort*.51+
     Math.min(v.length,3.8)*2.1+(closet?4+closet*1.35:0)+(v.stove?2:0)+(v.boiler?2:0)+
     (v.podium?9:v.coffeeBox?1:0)+(s===dna.prefer?.85:0)+sleep.upperArea*.42-v.unplaced*48+
     (v.tank&&v.tank.litres===v.tank.required?2:0);
    const previous=list.find(q=>q.sign===s&&q.level===v.level);
    if(previous&&previous.score>v.score)continue;
    v.walk=circulation(plan,v);
    if(v.walk.reachable<.9||v.walk.unusable)continue;
    v.score-=Math.min(3,v.walk.pockets)*.6;
    if(previous&&previous.score>=v.score)continue;
    if(previous)list.splice(list.indexOf(previous),1);
    list.push(v);
   }
  }
 }
 for(const candidate of list)extendShower(plan,candidate);
 return list.sort((a,b)=>b.score-a.score);
}
