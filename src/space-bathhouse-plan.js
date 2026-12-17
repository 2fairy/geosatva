import {activitySeed} from './space-use.js';
import {rect,strip,inside} from './space-footprint.js';
import {pointInside,spanAt} from './space-contours.js';
import {fitSauna} from './space-sauna-plan.js';

const k=Math.sqrt(3)/2,minRadius=1.55;
const sides=[[-1,0],[-.5,-k],[.5,-k],[1,0],[.5,k],[-.5,k]];
// A recessed visual study. No exterior flight, no raised deck. The rim
// and towel stack are the only parts standing above the finished floor.
const basin={sunken:true,rim:.312,bottom:-1.028,base:-.98,top:.042,water:-.07,seat:-.53,
 tread:0,count:0,innerTread:.245,innerCount:4,benchWidth:.905,benchDepth:.37};

function frontLimit(boundary,left,right){
 let stop=Math.min(spanAt(boundary,0,left)?.[1]??0,spanAt(boundary,0,right)?.[1]??0);
 for(const [x,z] of boundary)if(x>left&&x<right&&z>0)stop=Math.min(stop,z);
 return stop;
}

// The facade and a rear diagonal of the basin share their normal. Reserve
// full headroom over the entrance and a lower band over the upper bench.
// The rear lining, cut to the individual shell facets, comes from fitSauna.
function cabins(plan,side,radius){
 const yaw=-side*Math.PI/3,u=.5,v=-side*k,h=2.19,d=1.55;
 const rotate=ring=>ring.map(([x,z])=>[x*u-z*v,-x*v-z*u]);
 const high=rotate(plan.bands.profile.clear(0,h));
 if(!high.length)return [];
 const low=rotate(plan.bands.profile.clear(0,.86)),out=[];
 // Gain usable bench length along the shell, keeping the same dry depth.
 // The 2.50 m face leaves room to park one complete door leaf.
 const width=Math.max(2.50,Math.min(2.85,Math.round(radius*13.5)/20));
 for(const shift of [0,.205,-.205]){
  const offset=side*shift,w=shift===0?width:Math.max(2.50,width-.10);
  const a=offset-w/2-.025,b=offset+w/2+.025;
  const normal=Math.min(frontLimit(high,a,b)-1.08,frontLimit(low,a,b)-d)-.043;
  if(normal<1.17)continue;
  const point=distance=>[u*offset-v*distance,-v*offset-u*distance];
  const pose=rect(...point(normal+d/2),w,d,yaw);
  const s=fitSauna(plan,{...pose,h,clear:.8,outward:[-v,-u],normal,
   door:point(normal),approach:point(normal-.65)});
  if(s&&!plan.link?.blocks(s.box))out.push(s);
 }
 return out;
}

function bowlFits(wet,x,z,r){
 // Both the six corners and inward creases between them matter.
 for(const [u,v] of sides)if(!pointInside(wet,x+u*r,z+v*r))return false;
 for(const [a,b] of wet){
  const u=Math.abs(a-x),v=Math.abs(b-z);
  if(v<k*r&&k*u+.5*v<k*r)return false;
 }
 return true;
}

function landing(plan,x,withdraw){
 const {width:w,entry:[ex,ez]}=plan,half=w/2,ring=plan.bands.standing;
 const pad=Math.max(1.02,w+.12),broad=Math.max(1.14,w+.12);
 const level=Math.min(ez-.028,frontLimit(ring,x-broad/2,x+broad/2)-pad/2-.035,
  frontLimit(ring,Math.min(x,ex)-half,Math.max(x,ex)+half)-half-.035)-withdraw;
 const target=[x,level],lobby=[ex,level],apron=rect(x,level,broad,pad);
 const route=strip(lobby,target,w);
 if(level<.72||!inside(ring,apron)||!inside(ring,route)||!inside(ring,strip(plan.entry,lobby,w)))return;
 return {lobby,target,route,apron,front:level-pad/2-.038};
}

function routes(plan,dry,s,side,x,z,r){
 const {width:w,bands}=plan,{lobby,target}=dry,paths=[[plan.entry,lobby,target]];
 const reach=r+(w/2+.023)/k;
 if(!s){
  // On the pool-only plan the whole perimeter is a usable dry walk.
  const start=[x,z+k*reach],loop=[4,3,2,1,0,5].map(i=>[x+sides[i][0]*reach,z+sides[i][1]*reach]);
  return [...paths,[target,start,...loop,start]];
 }
 // Offset the two front facets by the true walking radius. Each segment
 // lies on or outside one offset half-plane, including the last turn
 // parallel to the sauna facade. Keep the whole strip inside the lining.
 const path=[lobby,[x+side*reach/2,z+k*reach],[x+side*reach,z],s.approach];
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i];
  if(side*k*a-.5*b>s.normal-w/2-.015||
    !inside(bands.standing,strip(path[i-1],path[i],w)))return;
 }
 paths.push(path);
 return paths;
}

// Keep the chosen bowl and its landing fixed. Where the dome is wide
// enough, centre the two end bays about the radial door axis and use the
// space behind the minimum dry aisle. No widening at the cost of a path.
function pairedCabin(plan,s,side,x,dry,choice,radius,sweep){
 if(!s||radius<4.05)return;
 const {r,z}=choice,{u,v,d,h,yaw,clear,outward,normal}=s;
 const point=t=>[-v*t,-u*t];
 const pose=rect(...point(normal+d/2),Math.min(4.4,Math.round(20.8*radius)/20),d,yaw);
 const room=fitSauna(plan,{...pose,h,clear,outward,normal,paired:true,
  door:point(normal),approach:point(normal-.65)});
 if(!room||plan.link?.blocks(room.box))return;
 const paths=routes(plan,dry,room,side,x,z,r);
 if(!paths)return;
 const outer=sides.map(([a,b])=>[x+a*r,z+b*r]);
 const walk=sweep({occupied:[],shapes:[outer,room.shape]});
 if(walk.unusable||walk.stranded||walk.enclosed||walk.reachable<=.9)return;
 return {s:room,walk,paths};
}

export function bathhouseCandidates(plan,settings,sweep,geometry){
 const sauna=settings.poolMode==='sauna',random=activitySeed(settings.seed,65);
 const side0=random()<.5?1:-1,{width,bands}=plan;
 const wet=bands.wet??bands.profile.clear(0,2.1);
 if(!wet.length||!bands.standing.length)return [];
 const radius=Math.max(...wet.map(p=>Math.hypot(...p))),positions=[];
 const gap=.65+width/2+.03;
 for(const side of [side0,-side0]){
  const options=sauna?cabins(plan,side,radius):[null];
  if(!options.length)continue;
  for(let i=0;i<8;i++){
   const x=-side*((sauna?.63+i*.103:i*.061)+random()*.038);
   for(const withdraw of sauna?[0,.22,.46]:[.16,.31,.46,.61,.76]){
    const dry=landing(plan,x,withdraw);
    if(!dry)continue;
    const {front}=dry;
    // At fixed front and x a larger hexagon contains every smaller
    // one. Solve the envelope once, then impose each facade setback.
    const fits=r=>bowlFits(wet,x,front-k*r,r+.042)&&
     (sauna||bowlFits(bands.standing,x,front-k*r,r+(width+.038)/k));
    if(!fits(minRadius))continue;
    let lo=minRadius,hi=radius;
    for(let j=0;j<10;j++){
     const r=(lo+hi)/2;
     if(fits(r))lo=r;else hi=r;
    }
    for(const s of options){
     plan.tested++;
     const limit=s?(s.normal-side*k*x+front/2-gap)/(1.5*k):radius;
     const r=Math.floor(Math.min(limit,lo)*200)/200;
     if(r>=minRadius)positions.push({r,x,side,s,dry,tie:random()});
    }
   }
  }
 }
 positions.sort((a,b)=>b.r-a.r||a.tie-b.tie);
 const out=[],tested=[];
 for(const {r:max,x,side,s:compact,dry} of positions){
  if(out.length>=3&&max<=out[2].q.pool.diameter/2)break;
  if(tested.some(t=>Math.abs(t.x-x)<.055&&Math.abs(t.front-dry.front)<.18))continue;
  tested.push({x,front:dry.front});
  const sample=r=>{
   const z=dry.front-k*r;
   if(plan.link?.blocks([x-r,x+r,dry.front-2*k*r,dry.front]))return;
   const paths=routes(plan,dry,compact,side,x,z,r);
   if(!paths)return;
   const outer=sides.map(([a,b])=>[x+a*r,z+b*r]);
   const walk=sweep({occupied:[],shapes:compact?[outer,compact.shape]:[outer]});
   if(!walk.unusable&&walk.reachable>.9)return {walk,r,z,paths};
  };
  let choice=sample(max);
  if(!choice){
   // A narrow pocket can still cut off a full-size standing area.
   // Retreat by five-millimetre increments, preserving the dry landing.
   let lo=Math.round(200*(out[2]?.q.pool.diameter/2||minRadius)),hi=Math.round(200*max);
   choice=sample(lo/200);
   if(!choice)continue;
   while(hi-lo>1){
    const mid=Math.floor((hi+lo)/2),next=sample(mid/200);
    if(next){lo=mid;choice=next}else hi=mid;
   }
  }
  const {r,z}=choice,bounds=rect(x,z,2*r,2*k*r);
  const {s,walk,paths}=pairedCabin(plan,compact,side,x,dry,choice,radius,sweep)??{...choice,s:compact};
  const innerWidth=Math.min(1.45,r-basin.rim/k-.074);
  if(innerWidth<width)continue;
  // Preserve perimeter, coping and waterline. The deeper variant has
  // two more submerged treads and keeps the seats at the original level.
  const deep=settings.poolDepth===1.26;
  const base=deep?basin.water-settings.poolDepth:basin.base;
  const pool=geometry(x,z,r,{...basin,base,bottom:base-.048,
   innerCount:deep?6:basin.innerCount,mode:settings.poolMode,innerWidth});
  pool.landing=dry.apron.shape;
  const [u,lobby]=dry.lobby;
  const v=s?lobby+.57*(plan.entry[1]-lobby):lobby;
  const head=plan.shell?.ceiling?.([u-.05,u+.05,v-.05,v+.05])??2;
  // Keep the full ceramic screen in the first view, including the point
  // where it joins the dome. A basin without a sauna uses a higher eye.
  pool.view={eye:[u,Math.min(s?1.535:2.42,head-.155),v],
   target:[s?.473*x+.527*s.door[0]:x,s?1.54:.045,z-.96],fov:s?81:84};
  const q={...bounds,shape:pool.outer,purpose:'pool',kind:'station',h:.185,height:2,low:false,
   seed:settings.seed,index:0,seats:2,side,approach:dry.target,route:dry.route,pool,sauna:s};
  out.push({q,walk,paths});
  out.sort((a,b)=>b.q.pool.diameter-a.q.pool.diameter);
  if(out.length>3)out.pop();
 }
 // On a very small dome a fitted wing can isolate a single 50 mm
 // raster cell. Prefer the mirrored clear approach when available.
 const pocket=q=>q.walk.enclosed+q.walk.stranded;
 return out.sort((a,b)=>pocket(a)-pocket(b));
}
