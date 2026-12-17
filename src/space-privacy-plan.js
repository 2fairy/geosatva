import {deckTop,overlaps} from './space-zones.js';
import {spanAt,cutBox,area} from './space-contours.js';

// Coordinates are in the main room's door frame, metres above its floor.
// Each run has its own horizontal slide axis U and perpendicular depth V.
const clamp=n=>Math.min(1,Math.max(0,n));
const position=(leaf,t)=>leaf.open+(leaf.closed-leaf.open)*clamp(t);
export const curtainSpan=(run,t)=>run.packed+run.clearWidth*clamp(t);
function runAt(origin,axis){
 const [u,v]=axis;
 return {origin,axis,yaw:Math.atan2(-v,u),leaves:[],fixed:[]};
}
function point(run,u,y,v){
 const [x,z]=run.origin,[c,s]=run.axis;
 return [x+c*u-s*v,y,z+s*u+c*v];
}
function bedScreen(plan){
 const c=plan.best;
 if(!c.bed||c.activity||!c.upper&&!c.sleepBox)return;
 const {bed:[l,r,a,b],upper}=c,side=upper?c.sign:-c.sign;
 const lo=upper?deckTop:0,cap=lo+(upper?1.48:1.88);
 const obstacles=upper?[c.landing,c.stair,c.flue?.riser,...c.extraBeds??[],...(c.hammock?.nets??[]).map(q=>q.box)]:
  [...c.occupied.filter(q=>q!==c.sleepBox),c.foyer,c.stove?.clear,c.sofaBed];
 let runs=[],best=-1;
 const blocked=box=>obstacles.some(o=>o&&overlaps(o,box))||(!upper&&plan.link?.blocks(box));
 function rail(start,end,role,trim){
  const [x,z]=start,[u,v]=end,length=Math.hypot(u-x,v-z);
  if(length<.82)return;
  const box=[Math.min(x,u),Math.max(x,u),Math.min(z,v),Math.max(z,v)];
  const k=x===u?0:2;
  box[k]-=trim;box[k+1]+=trim;
  box[2-k]-=.009;box[3-k]+=.009; // sockets at both ends of the cord
  if(blocked(box))return;
  if(upper){
   const [L,R,A,B]=c.deckBox;
   // Stay behind the existing 58 mm guard, including the end returns.
   if(box[0]<L+.069||box[1]>R-.069||box[2]<A+.069||box[3]>B-.069)return;
  }
  const hi=Math.min(cap,plan.shell.ceiling(box)-.045);
  if(hi-lo<(upper?.86:1.07))return;
  const run=runAt(start,[(u-x)/length,(v-z)/length]);
  const packed=Math.min(.325,length*.21);
  return Object.assign(run,{role,box,lo,hi,length,packed,trim,clearWidth:length-packed,
   folds:Math.min(32,Math.max(7,Math.round(length/(trim*3.5)))),drops:[]});
 }
 // On a narrow landing use more, shallower pleats. The outer envelope
 // always stays within 72 mm of the seam, including a gathered curtain.
 // The three independently drawn cords meet at the two front corners.
 for(const trim of [.035,.022,.013]){
  const gap=trim+.002,near=side<0?l-gap:r+gap,far=side<0?r+gap:l-gap,front=b+gap;
  const trial=[rail([near,a+.024],[near,front],'access',trim),
   rail([far,front],[near,front],'foot',trim)];
  if(upper)trial.push(rail([far,a+.024],[far,front],'return',trim));
  const valid=trial.filter(Boolean);
  const score=valid.length*4+(trial[0]?2:0)+(trial[1]?1:0);
  if(score>best){runs=valid;best=score}
  if(valid.length===trial.length)break;
 }
 if(!runs.length)return;
 // At a corner one pendant supports both cords, even when the two
 // facets provide different headroom. There is no track on the floor.
 const drops=new Map();
 for(const run of runs)for(const u of [0,run.length]){
  const [x,,z]=point(run,u,0,0),key=Math.round(x*1e5)+'/'+Math.round(z*1e5);
  if(drops.has(key)&&drops.get(key).run.hi<=run.hi)continue;
  const top=plan.shell.ceiling([x-.009,x+.009,z-.009,z+.009]);
  if(top>=run.hi)drops.set(key,{run,u,top});
 }
 for(const {run,u,top} of drops.values())run.drops.push({u,top});
 return {key:'sleep',kind:upper?'loft':'wall',clearWidth:runs[0].clearWidth,runs};
}

// In the annex frame the real cut is parallel to X at portal.z. Keep the
// pockets clear of a fitted wall unit or a rotated activity station.
function pocketLimit(annex,reach){
 const {portal,regions=[],returns=[],best}=annex;
 if(!portal)return reach;
 const {x,z}=portal;
 for(const q of [...regions,...returns,...best?.items??[]]){
  let l,r;
  if(q.shape?.length){
   const strip=cutBox(q.shape,[x-6,x+6,z-.105,z]);
   if(area(strip)<1e-8)continue;
   const points=strip.map(p=>p[0]);
   l=Math.min(...points);r=Math.max(...points);
  }else if(q.box){
   if(q.box[3]<z-.105||q.box[2]>=z)continue;
   [l,r]=q.box;
  }else continue;
  reach=Math.min(reach,Math.max(l-x,x-r)-.012);
 }
 return reach;
}

// Cross sections are the actual lined arch, including any skew and extra
// vertices from the panel triangulation. Preserve the checked centre strip.
function partition(plan){
 const seam=plan.pair?.seam;
 if(!seam||!plan.annex)return;
 const {section,center:[x,z],tangent:[u,v],routeWidth}=seam;
 const origin=plan.shell.local(x,z),axis=plan.shell.local(x+u,z+v).map((q,i)=>q-origin[i]);
 const run=runAt(origin,axis);
 const head=Math.min(2.26,seam.height-.058);
 if(head<2)return;
 const heights=[...new Set([0,head,head+.054,...section.map(p=>p[1])])].sort((a,b)=>a-b);
 const spans=heights.filter(y=>y<=head+.054).map(y=>spanAt(section,1,y));
 if(spans.some(s=>!s))return;
 const reach=pocketLimit(plan.annex,Math.min(...spans.map(([l,r])=>Math.min(-l,r)))-.065);
 let count=2;
 const reveal=.078,halfFor=n=>Math.min(1.10+reveal,(reach-.09)*n/(n+1));
 if(halfFor(count)-reveal<routeWidth/2+.03)count++;
 const half=halfFor(count);
 if(half-reveal<routeWidth/2+.03)return;
 const lap=.032,width=(half+.035+(count-1)*lap)/count;
 const end=half+.014+width;
 // Positive local depth faces the main dome. Put the tracks on the annex
 // side so fitted cabinets ending at the virtual cut remain untouched.
 const back=-(.033+(count-1)*.026+.014);
 Object.assign(run,{role:'joint',lo:0,hi:head,half,end,back,clearWidth:2*(half-reveal),profile:[]});
 for(const sign of [-1,1]){
  for(let i=0;i<count;i++)run.leaves.push({
   open:sign*(half+(i===count-1?-reveal:.014)+width/2),closed:sign*((count-1-i)*(width-lap)+width/2),
   width,z:-.033-i*.026,depth:.022,lead:i===count-1?-sign:0
  });
  const extent=Math.max(...section.map(([x])=>sign*x));
  run.fixed.push({box:sign<0?[-extent,-half,-.018,0]:[half,extent,-.018,0],lo:0,hi:head});
 }
 run.fixed.push({box:[-end,end,back,0],lo:head,hi:head+.054});
 // A ruled infill from one crease to the next. Stop just short of the
 // apex instead of collapsing a Sculta blank to a zero-width edge.
 heights[heights.length-1]-=Math.min(.002,(heights.at(-1)-heights.at(-2))*.5);
 for(let i=1;i<heights.length;i++){
  const a=heights[i-1],b=heights[i];
  if(b-a<1e-6)continue;
  const [l,r]=spanAt(section,1,a),[L,R]=spanAt(section,1,b);
  if(a>=head)run.profile.push([l,r,L,R,a,b]);
  else run.profile.push([l,-half,L,-half,a,b],[half,r,half,R,a,b]);
 }
 return {key:'partition',kind:'joint',clearWidth:run.clearWidth,head,runs:[run]};
}

export function privacyPlan(plan){
 const result={};
 if(!plan?.best||plan.error||!plan.shell)return result;
 const sleep=bedScreen(plan),joint=partition(plan);
 if(sleep)result.sleep=sleep;
 if(joint)result.partition=joint;
 return result;
}

export function privacyHandles(item,amount=0){
 const handles=[];
 for(const run of item?.runs??[]){
  const h=run.lo+Math.min(1.03,(run.hi-run.lo)*.61);
  if(run.folds){
   for(const s of [-1,1])handles.push(point(run,curtainSpan(run,amount)-.007,h,s*.01));
  }else for(const leaf of run.leaves)if(leaf.lead){
   const u=position(leaf,amount)+leaf.lead*(leaf.width/2-.052);
   for(const s of [-1,1])handles.push(point(run,u,h,leaf.z+s*leaf.depth/2));
  }
 }
 return handles;
}

// Circle vs. the continuous swept interval, not sampled animation frames.
function hits(item,from,to,x,z,feet,radius,height){
 for(const run of item?.runs??[]){
  const {origin:[a,b],axis:[c,s],lo,hi}=run;
  const u=(x-a)*c+(z-b)*s,v=(z-b)*c-(x-a)*s;
  const touch=(l,r,m,n)=>Math.max(0,l-u,u-r)**2+Math.max(0,m-v,v-n)**2<=radius**2;
  // A pleated panel gathers at its fixed end. A moving curtain blocks
  // only the interval reached by its leading hem, not the entire bed.
  if(run.folds){
   if(feet<hi&&feet+height>lo+.03&&
     touch(0,curtainSpan(run,Math.max(from,to)),-run.trim,run.trim))return true;
   continue;
  }
  if(run.fixed.some(q=>feet<q.hi&&feet+height>q.lo&&touch(...q.box)))return true;
  if(feet>=hi||feet+height<=lo+.009)continue;
  for(const leaf of run.leaves){
   const A=position(leaf,from),B=position(leaf,to),w=leaf.width/2,d=leaf.depth/2;
   if(touch(Math.min(A,B)-w,Math.max(A,B)+w,leaf.z-d,leaf.z+d))return true;
  }
 }
 return false;
}
export function privacyTouch(item,amount,x,z,feet=0,radius=.23,height=1.8){
 return hits(item,amount,amount,x,z,feet,radius,height);
}
export function privacySweep(item,from,to,x,z,feet=0,radius=.23,height=1.8){
 return hits(item,from,to,x,z,feet,radius,height);
}
