import {overlaps} from './space-zones.js';
import {sofaBox} from './space-modules.js';

// Local +Z points from the person towards the tabletop. A flat chair
// comes out between the two leg frames, then turns clear of the rim.
const half=.208,flat=.210,depth=.234,offset=.316;
const floor=.045,pitch=.186,turn=Math.hypot(half,flat);
const sweep=([x,z],[u,v],d)=>[Math.min(x,u)-d,Math.max(x,u)+d,Math.min(z,v)-d,Math.max(z,v)+d];
function box({x,z,yaw},size){
 const s=Math.abs(Math.sin(yaw)),c=Math.abs(Math.cos(yaw));
 const w=half*c+size*s,d=half*s+size*c;
 return [x-w,x+w,z-d,z+d];
}
const join=(a,b)=>a.map((v,i)=>i%2?Math.max(v,b[i]):Math.min(v,b[i]));

// One clear side needs to lead back to a checked through-route. The
// standing strip may share the aisle, the chair and its pull-out cannot.
function approach(plan,open,obstacles){
 const {x,z,yaw}=open,side=half+.27;
 const free=rect=>!obstacles.some(b=>overlaps(b,rect))&&plan.shell.ceiling(rect)>=1.9;
 for(const d of [side,-side]){
  const u=x+Math.cos(yaw)*d,v=z-Math.sin(yaw)*d,target=[u,v];
  if(!free(sweep(target,target,.25)))continue;
  for(const path of plan.best.paths)for(let i=1;i<path.length;i++){
   const [l,r,a,b]=sweep(path[i-1],path[i],0);
   const X=Math.max(l,Math.min(r,u)),Z=Math.max(a,Math.min(b,v));
   for(const via of [[X,v],[u,Z]]){
    const legs=[sweep([X,Z],via,.25),sweep(via,target,.25)];
    if(legs.every(free))return {at:target,path:legs};
   }
  }
 }
}

function table(c){
 const [l,r,a,b]=c.coffeeBox,across=c.sofa.facing==='kitchen';
 const width=across?r-l:b-a,d=across?b-a:r-l;
 // Match teaTable's 6 mm edge allowance and the actual steel sleds.
 const rail=Math.min((width-.012)*.29,.232)-.011;
 return {x:(l+r)/2,z:(a+b)/2,yaw:across?0:c.livingSide*Math.PI/2,width,d,rail};
}

export function chairPlan(plan){
 const c=plan?.best;
 if(!c?.coffeeBox||!c.sofa)return [];
 const {x,z,yaw,width,d,rail}=table(c);
 if(rail<half+.01||d<2*flat+.018)return [];
 const at=(u,v)=>({x:x+u*Math.cos(yaw)+v*Math.sin(yaw),z:z+v*Math.cos(yaw)-u*Math.sin(yaw),yaw});
 const drawer=sofaBox(c.sofa,-c.sofa.width/2,c.sofa.width/2,-.295,0);
 const fixed=[...c.occupied,drawer,c.sofaBed,c.stove?.clear,c.dressing,c.foyer,c.wardrobe?.clear].filter(Boolean);
 const lanes=c.paths.flatMap(path=>path.slice(1).map((p,i)=>sweep(path[i],p,plan.width/2)));
 const keep=[...fixed.filter(b=>b!==c.coffeeBox),...lanes];
 const clear=rect=>!keep.some(b=>overlaps(b,rect))&&!plan.link?.blocks(rect)&&plan.shell.ceiling(rect)>=.86;
 const folded=at(0,0),pull=at(0,-d/2-offset);
 folded.box=box(folded,flat);
 const exit=join(folded.box,box(pull,flat));
 if(!clear(exit))return [];
 function location(end){
  const u=end*(width/2+offset),corner=at(u,-d/2-offset);
  const open=end?at(u,0):{...pull};
  open.yaw-=end*Math.PI/2;open.y=0;
  open.box=box(open,depth);
  const sweeps=[exit];
  if(end){
   const p=[open.x,open.z];
   sweeps.push(join(box(pull,flat),box(corner,flat)),join(box(corner,flat),box(open,flat)),sweep(p,p,turn));
  }
  sweeps.push(open.box);
  if(plan.shell.ceiling(open.box)<1.55||sweeps.slice(1).some(q=>!clear(q)||overlaps(q,c.coffeeBox)))return;
  return {end,folded:{...folded},open,pull,corner,sweeps};
 }
 const primary=location(0),s=c.sofa.facing==='kitchen'?c.livingSide:-c.livingSide;
 const ends=[location(s),location(-s)].filter(Boolean);
 const pair=(plan.settings?.people??2)+(plan.settings?.guests??0)>1;
 const choices=primary&&pair?ends.map(q=>[primary,q]):[];
 for(const group of [...choices,...[primary,...ends].filter(Boolean).map(q=>[q])]){
  // The upper chair is deployed first. Its final spot must stay out of
  // the lower chair's path for the full travel in both directions.
  if(group.length>1&&group[0].sweeps.some(b=>overlaps(b,group[1].open.box)))continue;
  const obstacles=[...fixed,...group.map(q=>q.open.box)];
  const result=group.map((q,i)=>({...q,folded:{...q.folded,y:floor+i*pitch},access:approach(plan,q.open,obstacles)}));
  if(result.every(q=>q.access))return result;
 }
 return [];
}

export {box as chairBounds,table as chairTable,depth,flat,floor,pitch};
