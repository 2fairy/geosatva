import {activities} from './space-activities.js';
import {spaceSettings} from './space-settings.js';
export {spaceSettings,spaceEntry,climate} from './space-settings.js';
import {planPair,connection} from './space-duo.js';
import {spaceResources} from './space-resources.js';
import {clearRecess} from './entry-recess.js';
import {envelope} from './room-envelope.js';
import {circulation} from './space-circulation.js';
import {spaceDNA} from './space-seed.js';
import {loftPlan} from './space-loft-plan.js';
import {fluePlan} from './space-flue.js';
import {studioPlans} from './space-studio.js';
import {assignProgram} from './space-program.js';
import {area,spanAt} from './space-contours.js';
import {publicWCHeight} from './space-wc-lining.js';
import {mid,overlaps,mirror,spaceBands,upperZone,fittedZones,deckTop,mattress} from './space-zones.js';
export function spacePlan(model,input={},entry={}){
 if(model?.parts?.length===2)return planPair(model,spaceSettings(input),entry,spacePlan);
 if(!model||model.parts.length!==1||model.strictPanels?.complete===false||model.postStudy?.posts?.length)return {error:'shell'};
 const settings=spaceSettings(input),dna=spaceDNA(settings.seed);
 if(settings.purpose!=='home')return solve(model,settings,entry,dna,0);
 const storage=spaceResources(settings).storageLitres;
 let fallback,shortage=Infinity,attempts=0;
 // An attractive first angle must not displace a resident or the guest
 // if a smaller turn of the same layout can keep the requested places.
 const angles=new Set([dna.angle,Math.round(dna.angle/2),Math.round(dna.angle/4),0]);
 if(entry.connection){
  // Near zero the rounded angles can all coincide. Only after the usual
  // search fails, try shifting the furniture either side of the fixed
  // passage by about 13 or 26 cm at the HD6 Duo chord. Keep the same DNA.
  const step=dna.angle<0?-3:3;
  angles.add(step).add(-step).add(2*step).add(-2*step);
 }
 for(const angle of angles){
  const result=solve(model,settings,entry,dna,angle);
  if(angle&&result.variants?.length&&!result.variants[0].studio)continue;
  if(result.variants?.some(c=>!c.studio&&c.walk.pockets>result.standingArea*.085)){
   // Try a shallower core for this seed before accepting a stranded bay.
   const compact={...dna,left:.80+(dna.left-.80)*.20,depth:1.52+(dna.depth-1.52)*.25,
    edge:Math.min(dna.edge,1.32),returning:true};
   const alt=solve(model,settings,entry,compact,angle,result.bands);
   result.tested+=alt.tested;
   result.variants=result.variants.map(c=>{
    const other=alt.variants.find(v=>v.sign===c.sign&&v.level===c.level);
    if(!other||other.w<c.w||c.walk.pockets<=result.standingArea*.085)return c;
    return other.upperArea-other.walk.pockets>c.upperArea-c.walk.pockets+.5&&
     other.walk.reachable>c.walk.reachable?other:c;
   }).sort((a,b)=>b.score-a.score);
  }
  attempts+=result.tested??0;
  // The chosen index must not affect the search or re-order its own list.
  if(result.variants?.length){
   const first=result.variants[0];
   const missingStorage=!entry.connection&&result.standingArea>27?Math.max(0,storage-first.storageLitres)/storage:0;
   const loss=first.unplaced*10+missingStorage+(settings.cinema&&!first.cinema?1:0);
   if(loss<shortage){
    const best=result.variants[settings.variant]??first;
    fallback={...result,best,openArea:best.openArea,useArea:result.standingArea-best.walk.pockets+best.upperArea};
    shortage=loss;
   }
   if(!loss||angle===0)break;
   continue;
  }
  if(!['fit','approach'].includes(result.error))return result;
  if(angle===0){
   if(fallback)break;
   if(result.error==='approach')return {...result,error:'door'};
   if(!entry.connection)return result;
  }
 }
 if(!fallback)return {error:'fit'};
 for(const c of fallback.variants){
  // Reserve the upper gas elbow before placing a flexible floor. The
  // window pass confirms the same outlet and accounts for its sleeve.
  if(c.upper&&settings.railMode==='net'&&settings.boiler==='gas')
   c.flue=fluePlan(model,fallback,c);
  const loft=loftPlan(fallback,c);
  if(!loft)continue;
  Object.assign(c,loft.fit);
  c.loft=loft;
  c.occupied.push(...loft.posts.map(p=>p.box));
  c.walk=loft.walk;
  c.openArea-=loft.footprint;
 }
 const {best,standingArea}=fallback;
 return {...fallback,tested:attempts,openArea:best.openArea,useArea:standingArea-best.walk.pockets+best.upperArea};
}
function solve(model,input,entry,dna,rotation,cache){
 const radians=rotation*Math.PI/180,cs=Math.cos(radians),sn=Math.sin(radians);
 const shell=envelope(model,(entry.yaw??0)+radians),{ceiling,floor,local}=shell;
 if(!floor.length||!(shell.volume>0))return {error:'shell'};
 const width=[.85,.9,1].includes(input.width)?input.width:.85;
 const radius=width/2;
 const cells=model.faces.flatMap(f=>{
  if(f.bottom||entry.blocked?.has(f.faceKey))return [];
  const [x,y,z]=f.p.reduce((p,q)=>p.map((v,k)=>v+q[k]/f.p.length),[0,0,0]);
  return y>.55&&y<3.1?[{key:f.faceKey,p:local(x,z),y}]:[];
 });
 const depth=Math.max(...floor.map(p=>Math.abs(p[1]))),span=Math.max(...floor.map(p=>Math.abs(p[0])));
 const plan={shell,cells,width,rotation,seed:input.seed,settings:input,variants:[],tested:0,
  waterUsers:entry.waterUsers??input.people+input.guests,
  opening:entry.z==null?null:{width:entry.width??1,height:entry.height??2.1,side:entry.side??0,tip:entry.tip??0}};
 if(entry.dayAnnex)plan.dayAnnex=true;
 if(entry.familyDuo)plan.familyDuo=true;
 if(entry.width!=null&&entry.width<width-1e-6||entry.height!=null&&entry.height<2)return {...plan,error:'door'};
 if(depth>15||span>15)return {...plan,error:'size'};
 const fits=(rect,h)=>ceiling(rect)>=h;
 // Reserve an uninterrupted band from the actual door to the service wall.
 const along=(x,z)=>[x*cs-z*sn,x*sn+z*cs];
 const square=(x,z)=>[x-radius,x+radius,z-radius,z+radius];
 const threshold=entry.z??Math.max(...floor.map(([x,z])=>z*cs-x*sn));
 plan.threshold=along(entry.x??0,threshold);
 let approach=threshold;
 while(approach>0&&!fits(square(...along(entry.x??0,approach)),2))approach-=.025;
 if(approach<=0||entry.z!=null&&entry.z-approach>radius+.65&&
   (rotation!==0||!clearRecess(shell,entry,width,approach)))return {...plan,error:'approach'};
 const [x0,start]=plan.entry=along(entry.x??0,approach);
 const {edge,left,depth:wetDepth}=dna;
 plan.glass=entry.glass??new Set(model.faces.filter(f=>f.referenceWindow).map(f=>f.faceKey));
 plan.entryCells=entry.entryCells??new Set();
 const bands=cache??spaceBands(shell,plan.glass);
 plan.bands=bands;
 if(entry.connection)plan.link=connection(shell,entry.connection);
 plan.standingArea=area(bands.standing);
 plan.lowArea=shell.area-plan.standingArea;
 if(input.purpose!=='home'){
  if(plan.opening&&entry.frameSpan&&!entry.dayAnnex&&input.cover==='panels'){
   // A furnished day room is aligned with the actual entrance. Reserve
   // both reveals at their closest approach to the full-height WC return.
   const ring=bands.profile.clear(0,publicWCHeight);
   plan.opening.returns=entry.frameSpan.map((dx,i)=>{
    const x=plan.threshold[0]+dx+(i?.02:-.02),span=spanAt(ring,0,x);
    return span&&[x,span[1]-.02];
   });
  }
  const readingRoom=model.design==='zd8'&&model.system==='zome'&&input.purpose==='library'&&
   input.cover==='panels'&&!input.mix.length&&!entry.connection;
  return activities(plan,input,readingRoom);
 }
 plan.variants=studioPlans(plan,input,dna);
 if(!plan.variants.length&&input.bath==='tub')plan.variants=studioPlans(plan,{...input,bath:'shower'},dna);
 if(plan.variants.length)return plan;
 if(rotation!==0||plan.link)return {...plan,error:'fit'};
 const candidates=[];
 for(const sign of input.side===-1?[-1]:input.side===1?[1]:[1,-1]){
  const rect=(...args)=>mirror(sign,args);
  for(let i=-Math.floor((depth-wetDepth)*10);i<=4;i++){
   const z=i/10,bath=rect(-left,edge,z-wetDepth,z);
   if(!fits(bath,2.1))continue;
   const door=Math.max(.9,width),jamb=edge-.1-door;
   let extent=left;
   while(extent<span&&fits(rect(-extent-.05,jamb,z,z+.6),2.1))extent+=.05;
   // In a wrap-around layout the service wall becomes a peninsula.
   // Keep a full-width path around its end into the rear bay.
   const elbow=Math.max(left+.60,1.6-jamb);
   const lengthBack=[1.10,.85,.60].find(run=>
    fits(rect(-elbow-width,-elbow,z-run,z+.66+width),2)&&fits(rect(-elbow,-left,z-run,z),.9));
   const canWrap=!!lengthBack;
   for(const returning of canWrap?[true,false]:[false]){
   const end=returning?elbow:extent;
   const kitchen=rect(-end,jamb,z,z+.6);
   if(end+jamb<1.6||!fits(kitchen,2.1))continue;
   for(const upper of [true,false]){
    if(upper&&input.level==='ground')continue;
    for(const w of [1.6,1.4,1.2]){
     plan.tested++;
     const toe=edge-.70;
     const bed=upper?(dna.across?rect(toe-2,toe,z-w+.02,z+.02):rect(toe-w,toe,z-1.98,z+.02))
      :rect(edge+.03,edge+.03+w,z+.1,z+2.1);
     const stair=upper?rect(edge,edge+.66,z-.6,z+.65):null;
     const head=ceiling(bed);
     if(head<(upper?deckTop:.12)+mattress+.9)continue;
     const loft=upper?upperZone(bands,shell,sign,z,bed,stair,dna):{level:'ground',upperArea:0,highArea:0};
     if(!loft)continue;
     // Extend the worktop towards the entrance only outside both routes.
     let turn=0;
     if((end+jamb)/2>.61+radius && end-.6>Math.max(0,-sign*x0)+radius){
      while(turn<dna.turn-.01&&fits(rect(-end,-end+.6,z+.6,z+.7+turn),.9)
       &&fits(rect(-end+.6,-end+.6+width,z+.6,z+.7+turn),2))turn+=.1;
     }
     const wing=returning?rect(-elbow,-left,z-lengthBack,z):turn>=.49?rect(-end,-end+.6,z+.6,z+.6+turn):null;
     const length=end+jamb+(returning?lengthBack:wing?turn:0);
     const score=(returning===!!dna.returning?1:0)+(upper?2:0)+loft.upperArea*(dna.focus===1?1.6:1)+loft.highArea*.35+w*6+
      Math.min(length,4.2)*(dna.focus===2?2.3:1.4)-z+Math.min(head,4)+(sign===dna.prefer?1:0);
     candidates.push({returning,sign,edge,bath,kitchen,wing,door,jamb,stair,bed,upper,...loft,head,length,w,score,z});
     break;
    }
   }
   }
  }
 }
 // Test the swept rectangular clearance of each path, including every turn.
 // The kitchen and WC share a wall. The sliding door has no swing sector.
 function connect(c){
  const {sign:s,z,jamb,door,stair,upper}=c;
  const lane=z+.66+radius;
  if(lane+radius>start+.15)return;
  const goals=[[s*(jamb+door/2),z-.5], [mid(c.kitchen)[0],lane],
   upper?[mid(stair)[0],z+.66+radius]:[s*(edge+.02-radius),z+1.45]];
  if(c.returning)goals.push([-s*(mirror(s,c.wing)[0]*-1+radius),c.wing[2]+radius]);
  const paths=goals.map(([x,b])=>[[x0,start],[x0,lane],[x,lane],[x,b]]);
  for(const path of paths)for(let k=1;k<path.length;k++){
   const [x,a]=path[k-1],[u,b]=path[k];
   if(!fits([Math.min(x,u)-radius,Math.max(x,u)+radius,Math.min(a,b)-radius,Math.max(a,b)+radius],2))return;
  }
  if(!upper&&s*x0+radius>edge+.03)return;
  return paths;
 }
 for(const c of candidates.sort((a,b)=>b.score-a.score)){
  const previous=plan.variants.find(v=>v.sign===c.sign&&v.level===c.level);
  const paths=connect(c);
  if(!paths)continue;
  const foyer=square(x0,start);
  const corridors=paths.flatMap(path=>path.slice(1).map(([x,b],i)=>{
   const [u,a]=path[i];
   return [Math.min(x,u)-radius,Math.max(x,u)+radius,Math.min(a,b)-radius,Math.max(a,b)+radius];
  }));
  const obstacles=[c.bath,c.kitchen,c.wing,c.stair??c.bed].filter(Boolean);
  if(obstacles.slice(1).some(box=>corridors.some(route=>overlaps(box,route))))continue;
  // A clear sitting zone alongside the main route, never counted in its width.
  const inner=c.wing&&mirror(c.sign,c.wing)[1];
  const work=c.returning?mirror(c.sign,[mirror(c.sign,c.wing)[0]-width,mirror(c.sign,c.wing)[0],c.wing[2],c.z]):c.wing?mirror(c.sign,[inner,inner+width,c.wing[2],c.wing[3]]):null;
  if(work)obstacles.push(work);
  let lounge,dressing,hallSide,livingSide;
  const free=[...obstacles,...corridors];
  const halls=[];
  for(const side of [1,-1]){
   const near=x0+side*radius;
   for(let b=start+radius;b>=start-.001;b-=.05){
    const box=[Math.min(near,near+side*.8),Math.max(near,near+side*.8),b-.8,b];
    if(free.some(o=>overlaps(o,box))||!fits(box,2))continue;
    halls.push({box,side});break;
   }
  }
  if(!halls.length)continue;
  search:for(const [w,d] of [[2,1.8],[1.8,1.5],[1.6,1.3],[1.4,1.1],[1.2,1]]){
   for(const side of [-c.sign,c.sign])for(const hall of halls.slice().sort((a,b)=>side*(a.side-b.side))){
    const near=x0+side*(radius+.03+(hall.side===side?.8:0));
    for(let a=c.z+.66+width;a+d<=depth;a+=.1){
     const box=[Math.min(near,near+side*w),Math.max(near,near+side*w),a,a+d];
     if(free.some(o=>overlaps(box,o))||overlaps(hall.box,box)||!fits(box,1.55))continue;
     lounge=box;livingSide=side;dressing=hall.box;hallSide=hall.side;break search;
    }
   }
  }
  if(!lounge)continue;
  const fit=fittedZones({...c,lounge,dressing,livingSide,hallSide},bands,[...free,dressing,lounge]);
  const rectArea=(lounge[1]-lounge[0])*(lounge[3]-lounge[2]);
  const score=c.score+rectArea*1.5+fit.comfort+area(fit.storage)+(fit.coffeeBox?.85:0);
  if(previous&&previous.score>=score)continue;
  const v=assignProgram(plan,{...c,paths,livingSide,hallSide,lounge,foyer,dressing,work,...fit,score},input);
  v.walk=circulation(plan,v);
  if(v.walk.unusable)continue;
  v.score-=v.walk.pockets;
  if(previous&&previous.score>=v.score)continue;
  if(previous)plan.variants.splice(plan.variants.indexOf(previous),1);
  plan.variants.push(v);
 }
 plan.variants.sort((a,b)=>b.score-a.score);
 return plan.variants.length?plan:{...plan,error:'fit'};
}
