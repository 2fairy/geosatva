import {rect,intersects,strip,polar} from './space-footprint.js';
import {area} from './space-contours.js';
import {circulation} from './space-circulation.js';

// This is a geometric envelope, not a load calculation. Footprints include
// the whole mast including clamps. Nothing attaches to glazing or ribs.
const step=Math.PI/3,feet=[0,2,4],col=.21;
const narrow=(a,b,t)=>Math.max(a,Math.min(t,b));
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const between=(a,b,t=.5)=>a.map((v,i)=>v+(b[i]-v)*t);
const around=(a,b,d)=>[Math.min(a[0],b[0])-d,Math.max(a[0],b[0])+d,
 Math.min(a[1],b[1])-d,Math.max(a[1],b[1])+d];
const points=(angle,r)=>Array.from({length:6},(_,i)=>polar(angle+step*i,r));

// During maintenance the visitor may have to raise the tray to get
// back to another bed. Never subtract this temporary effect from the
// reported floor area of the normal (raised) arrangement.
const impact=new WeakMap();
export function serviceAccess(room,index){
 const {items,gantry:g}=room.best,tray=g?.trays[index];
 if(!tray)return;
 if(!impact.has(tray)){
  const shapes=[...items.filter(q=>!q.low),...g.columns,tray].map(q=>q.shape);
  if(room.best.publicWC)shapes.push(room.best.publicWC.shape);
  const {unusable,stranded,enclosed,reachable}=circulation(room,{occupied:[],shapes});
  impact.set(tray,{unusable,stranded,enclosed,reachable});
 }
 return impact.get(tray);
}

// Start with the actual seams near the crown. Each alternate corner of
// the hexagon can take a foot, so the structural period here is 120°.
function direction(plan){
 let top=-Infinity,angle=0;
 for(const {p,virtual} of plan.shell.triangles){
  if(virtual)continue;
  for(const [x,y,z] of p){
   if(y<=top||Math.hypot(x,z)<.06)continue;
   top=y;angle=Math.atan2(x,z);
  }
 }
 return angle;
}

function maximum(plan,a,b){
 // A short sequence of overlapping boxes bounds an entire inclined
 // lattice chord. ceiling() clips each real lining triangle to each box.
 const n=Math.max(1,Math.ceil(near(a,b)/.45));
 let h=Infinity,start=a;
 for(let j=1;j<=n;j++){
  const end=between(a,b,j/n);
  h=Math.min(h,plan.shell.ceiling(around(start,end,.112)));
  start=end;
 }
 return h;
}
function ringAt(plan,angle,r,lo,hi,outer){
 const p=points(angle,r);
 for(let i=0;i<6;i++){
  hi=Math.min(hi,maximum(plan,p.at(i-1),p[i])-.27);
  if(hi<lo)return null;
  if(outer){
   const start=outer.points[i];
   // Height on the sloping bridges also changes as the dome narrows.
   for(let j=0;j<4;j++){
    const t=(j+1)/4;
    const h=plan.shell.ceiling(around(between(start,p[i],j/4),between(start,p[i],t),.112));
    hi=Math.min(hi,outer.y+(h-.27-outer.y)/t);
    if(hi<lo)return null;
   }
  }
 }
 return {points:p,r,y:Math.max(lo,Math.floor(hi*100)/100)};
}

function traysAt(plan,ring,level,blocked,seed){
 const trays=[],{r,y,points:p}=ring;
 const d=narrow(.31,.43,r*.245),h=level?.59:.65;
 for(let j=0;j<6;j++){
  const a=p[j],b=p[(j+1)%6],[x,z]=between(a,b);
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const size=Math.min(1.65,r-.36);
  // A free aisle under a raised basket is not enough. Reserve the full
  // descent, preserving the entrance and the link even during servicing.
  for(const w of new Set([size,size*.73,.55])){
   if(w<.55||w>size+1e-6)continue;
   const body=rect(x,z,w,d,yaw);
   const bottom=y-h-.16;
   if(blocked.some(q=>intersects(body,q,.047))||trays.some(q=>intersects(body,q,.034)))continue;
   const scale=1-(d/2+.39)/Math.hypot(x,z);
   const reach=[x*scale,z*scale];
   const access=strip([0,0],reach,.54);
   if(blocked.some(q=>(q.mast||q.kind)&&intersects(q,access)))continue;
   if(plan.shell.ceiling(body.box)<bottom+h+.08)continue;
   trays.push({...body,edge:j,level,seed,h,bottom,service:.825,reach,access});
   break;
  }
 }
 return trays;
}
function gantry(plan,angle,r,columns,limits,seed){
 const outer=ringAt(plan,angle,r,3.015,3.48);
 if(!outer)return;
 const obstacles=limits.concat(columns);
 const lower=traysAt(plan,outer,0,obstacles,seed);
 if(lower.length<3)return;
 const rings=[outer],trays=[...lower];
 if(plan.settings.trellis!=='single'&&r>=1.53){
  const inner=ringAt(plan,angle,Math.min(r*.58,1.26),outer.y+.92,outer.y+1.32,outer);
  if(inner){
   const high=traysAt(plan,inner,1,obstacles.concat(lower),seed);
   if(high.length>=2){rings.push(inner);trays.push(...high)}
  }
 }
 const plantArea=trays.reduce((sum,t,i)=>{
  t.index=i;
  // Outside footprint of the lip, not soil area or extra floor.
  return sum+(t.w-.04)*(t.d-.04);
 },0);
 return {rings,feet,columns,trays,plantArea,footArea:columns.reduce((s,q)=>s+area(q.shape),0),
  clearance:Math.min(...trays.map(t=>t.bottom)),height:rings.at(-1).y+.18};
}

export function gardenGantry(plan,items,guard,pass=0){
 if(plan.settings.purpose!=='garden'||plan.settings.trellis==='off'||plan.bands.profile.peak<3.285)return;
 const obstacles=items.concat(guard);
 const limits=items.concat(guard.slice(0,plan.link?2:1));
 // In a small dome a bed placed first may leave no strip for a column.
 // Try a tripod astride the doorway and let the island search fit around
 // it. Keep the two physical aisles and all tray clearances unchanged.
 if(pass>=3){
  const fraction=[.5,.46,.54,.43,.57][pass-3]??.5;
  const r=narrow(1.15,2,Math.sqrt(plan.standingArea/Math.PI)*fraction);
  const yaw=Math.atan2(plan.entry[0],plan.entry[1])+step;
  const columns=feet.map(j=>({...rect(...polar(yaw+step*j,r),col,col),mast:true}));
  if(columns.some(q=>obstacles.some(item=>intersects(q,item,.032))))return;
  return gantry(plan,yaw,r,columns,limits,plan.seed);
 }
 const angle=direction(plan),radius=Math.min(2.24,Math.sqrt(plan.standingArea/Math.PI)*.65);
 let best,value=0;
 // Search from the largest plausible span inwards. Reserve actual planted
 // islands first. A decorative shelf may be omitted to let the trays move.
 for(let r=radius;r>.967;r-=.1){
  for(let i=0;i<40;i++){
   const yaw=angle+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/60;
   const columns=feet.map(j=>({...rect(...polar(yaw+step*j,r),col,col),mast:true}));
   if(columns.some(q=>obstacles.some(item=>intersects(q,item,.032))))continue;
   const candidate=gantry(plan,yaw,r,columns,limits,plan.seed);
   if(!candidate)continue;
   const score=candidate.plantArea+.1*candidate.trays.length-.004*i;
   if(score>value){best=candidate;value=score}
  }
  if(best&&r<best.rings[0].r-.12)break;
 }
 return best;
}
