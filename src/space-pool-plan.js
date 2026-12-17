import {activitySeed} from './space-use.js';
import {area,cutBox,pointInside} from './space-contours.js';
import {floorSweep} from './space-circulation.js';
import {rect,strip,inside,activityTouch} from './space-footprint.js';
import {bathhouseCandidates} from './space-bathhouse-plan.js';
import {loungerTouch,furnishPool} from './space-lounger-plan.js';
import {saunaTouch} from './space-sauna-plan.js';

// All distances are metres. The six panels form a regular prism with a
// horizontal waterline. Benches and steps are closed, displacing solids.
const sqrt3=Math.sqrt(3);
export const plunge=Object.freeze({
 rim:.128,base:.096,top:.756,water:.664,seat:.35,handrail:1.624,
 stairWidth:.844,tread:.262,count:4,innerWidth:.596,innerTread:.219,innerCount:2,
 benchWidth:.662,benchDepth:.345
});
const run=plunge.tread*plunge.count;
const hexagon=(x,z,r)=>[[-1,0],[-.5,-1],[.5,-1],[1,0],[.5,1],[-.5,1]].map(
 ([u,v])=>[x+u*r,z+v*r*sqrt3/2]);

// Drawings are in the room frame. Build the solids from the same
// rectangles, translated back into the module frame at render time.
export function poolGeometry(x,z,r,profile=plunge){
 const {rim,base,top,seat,water,benchDepth,benchWidth,stairWidth,tread,count,innerTread,innerWidth,innerCount}=profile;
 const run=tread*count;
 const a=r*sqrt3/2,b=a-rim,innerRadius=2*b/sqrt3;
 const center=[x,z],outer=hexagon(x,z,r),inner=hexagon(x,z,innerRadius);
 const benches=[-1,1].map(s=>{
  const yaw=s*2*Math.PI/3,reach=b-benchDepth/2;
  return {...rect(x+Math.sin(yaw)*reach,z+Math.cos(yaw)*reach,benchWidth,benchDepth,yaw),top:seat};
 });
 const steps=Array.from({length:count},(_,i)=>({
  ...rect(x,z+a+run-tread*(i+.5),stairWidth,tread),top:top*(i+1)/count
 }));
 const inside=Array.from({length:innerCount},(_,i)=>({
  ...rect(x,z+b-(i+.5)*innerTread,innerWidth,innerTread),top:top-(top-base)*(i+1)/(innerCount+1)
 }));
 const stairs=count?rect(x,z+a+run/2,stairWidth,run):null;
 const waterDepth=water-base,waterArea=area(inner);
 const lost=[...benches,...inside].reduce((n,m)=>n+area(m.shape)*(Math.min(water,m.top)-base),0);
 const volume=waterDepth*waterArea-lost;
 const shapes=list=>list.map(q=>q.shape);
 return {center,outer,inner,rim,mode:profile.mode??'plunge',sunken:!!profile.sunken,bottom:profile.bottom??0,
  benches:shapes(benches),steps:shapes(steps),inside:shapes(inside),
  parts:{benches,steps,inside,stairs},diameter:2*r,across:2*a,innerRadius,top,base,seatY:seat,
  waterY:water,waterDepth,waterArea,volume,litres:Math.round(volume*1000)};
}

export function poolTouch(q,x,z,r=.24,saunaOpen=1){
 if(loungerTouch(q.lounger,x,z,r))return true;
 if(q.sauna&&saunaTouch(q.sauna,x,z,r,saunaOpen))return true;
 if(!activityTouch(q,x,z,r))return false;
 const {outer,parts}=q.pool;
 if((parts.stairs&&activityTouch(parts.stairs,x,z,r))||pointInside(outer,x,z))return true;
 const gap=(r-1e-6)**2;
 for(let i=0;i<6;i++){
  const [a,b]=outer.at(i-1),[u,v]=outer[i],dx=u-a,dz=v-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-t*dx)**2+(z-b-t*dz)**2<gap)return true;
 }
 return false;
}

function result(plan,q,walk,routes){
 const paths=[plan.entry,[plan.entry[0],0],[0,0]];
 const openArea=walk.reachable+walk.pockets;
 return {activity:true,items:q?[q]:[],pool:q?.pool??null,sauna:q?.sauna??null,places:q?2:0,unplaced:q?0:2,absent:[],
  dividers:0,walk,openArea,score:walk.reachable*.032-walk.pockets*.07,
  paths:routes??(q?[paths,[[plan.entry[0],q.approach[1]],q.approach]]:[paths]),
  occupied:[],upper:false,upperArea:0,permanent:0,capacity:0,level:'ground'};
}

export function poolPlan(plan,settings){
 const {width,bands,entry:[ex,ez]}=plan,half=width/2,sweep=floorSweep(plan);
 if(['basin','sauna'].includes(settings.poolMode)){
  const choices=bathhouseCandidates(plan,settings,sweep,poolGeometry).map(
   ({q,walk,paths})=>result(plan,q,walk,paths));
  if(!choices.length)choices.push(result(plan,null,sweep({occupied:[]})));
  return selectPool(plan,settings,choices);
 }
 const random=activitySeed(settings.seed,37),first=random()<.5?1:-1;
 const aisle=[Math.min(0,ex)-half,Math.max(0,ex)+half,-half,ez+half];
 const over=bands.profile.clear(0,plunge.top+2),wet=bands.wet??bands.profile.clear(0,2.1);
 const choices=[];
 const corridor=strip([ex,ez],[ex,0],width);
 const direct=inside(bands.standing,corridor)&&inside(bands.standing,strip([ex,0],[0,0],width));
 // The entry path stays open to the centre. Branch at a right angle to
 // a standing square in front of the bottom tread, never across the bowl.
 for(const r of [1.035+.062*random(),.966]){
  const a=r*sqrt3/2;
  for(const [side,shift] of [[first,.175],[-first,.195],[first,.315],[-first,.335]]){
   const x=side*(Math.max(0,side*ex)+r/2+half+.218+.053*random());
   const z=-a-shift,front=z+a+run,landing=Math.max(1,width+.08);
   const v=front+.034+landing/2;
   const body=rect(x,z,2*r+.076,2*a+.076),reserved=rect(x,z+run/2,2*r,2*a+run);
   const stepHead=rect(x,z+a+run/2-.225,plunge.stairWidth+.08,run+.56);
   const apron=rect(x,v,landing,landing),route=strip([ex,v],[x,v],width);
   plan.tested++;
   if(!direct||ez<v||!inside(wet,body)||!inside(over,stepHead)||!inside(bands.standing,apron)||
      !inside(bands.standing,route)||plan.link?.blocks(reserved.box))continue;
   const pool=poolGeometry(x,z,r);
   if(area(cutBox(pool.outer,aisle))>1e-8||area(cutBox(pool.parts.stairs.shape,aisle))>1e-8)continue;
   const walk=sweep({occupied:[],shapes:[pool.outer,pool.parts.stairs.shape]});
   if(walk.unusable||walk.reachable<=.9)continue;
   pool.landing=apron.shape;
   pool.view={eye:[ex,1.64,Math.min(ez,v+.18)],target:[x,.59,z+.21],fov:67};
   const q={...reserved,purpose:'pool',kind:'station',h:plunge.handrail,height:2,low:false,
    seed:settings.seed,index:0,seats:2,side,approach:[x,v],route,pool};
   choices.push(result(plan,q,walk));
   if(choices.length===3)break;
  }
  if(choices.length)break;
 }
 if(!choices.length)choices.push(result(plan,null,sweep({occupied:[]})));
 return selectPool(plan,settings,choices);
}
function selectPool(plan,settings,choices){
 const sweep=floorSweep(plan);
 for(const c of choices){
  const q=c.items[0];
  if(!q)continue;
  const seat=furnishPool(plan,q,c.paths,sweep);
  if(!seat)continue;
  c.paths.push(seat.path);
  c.lounger=q.lounger=seat.seat;
  if(!q.pool.sunken){
   const [x,z]=q.pool.center,[u,v]=seat.seat.centre;
   q.pool.view.target=[x+.26*(u-x),.69,z+.16*(v-z)];
  }
  c.walk=seat.walk;
  c.openArea=c.walk.reachable+c.walk.pockets;
  c.score=c.walk.reachable*.032-c.walk.pockets*.07;
 }
 const best=choices[settings.variant]??choices[0];
 return Object.assign(plan,{variants:choices,best,openArea:best.openArea,useArea:plan.standingArea-best.walk.pockets});
}
