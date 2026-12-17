import {area,cutBox} from './space-contours.js';
import {deckTop,mid,mirror,overlaps} from './space-zones.js';
import {deckPieces} from './space-flue.js';

const size=([l,r,a,b])=>(r-l)*(b-a);
const pad=([l,r,a,b],d)=>[l-d,r+d,a-d,b+d];
const ring=([l,r,a,b])=>[[l,a],[r,a],[r,b],[l,b]];
const inside=(poly,box)=>area(cutBox(poly,box))>=size(box)-1e-7;

function subtract(box,hole){
 if(!overlaps(box,hole))return [box];
 const [l,r,a,b]=box,[L,R,A,B]=hole,u=Math.max(l,L),v=Math.min(r,R);
 return [[l,u,a,b],[v,r,a,b],[u,v,a,Math.max(a,A)],[u,v,Math.min(b,B),b]]
  .filter(([l,r,a,b])=>r-l>1e-6&&b-a>1e-6);
}

// Keep the planner's shell-clipped outline. Each remaining rectangle
// is scribed independently against the real facets, including both hatches.
export function hammockPanels(c){
 let panels=deckPieces(c);
 for(const {box} of c.hammock?.nets??[])panels=panels.flatMap(q=>subtract(q,box));
 const hardArea=panels.reduce((total,box)=>total+area(cutBox(c.deckShape,box)),0);
 return {panels,hardArea};
}

// The same traversal drives the length readout and the Sculta instances.
// The envelope is horizontal at all four edges. Honeycomb nodes fall
// progressively towards the middle and are shared by neighbouring cells.
export function cords(net,emit,anchor){
 const {box:[L,R,A,B],pitch:s,sag}=net;
 const l=L+.019,r=R-.019,a=A+.019,b=B-.019,w=r-l,d=b-a,y=deckTop-.019;
 const at=(x,z)=>[x,y-sag*16*(x-l)*(r-x)*(z-a)*(b-z)/(w*w*d*d),z];
 let length=0;
 const line=(u,v,radius,kind)=>{
  const len=Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2]);
  if(len<.0005)return;
  length+=len;
  emit?.(u,v,radius,kind);
 };
 // Emit the first three edges of each cell only. The other three belong
 // to its neighbours. Clip partial cells to the taut perimeter line.
 const rise=s*Math.sqrt(3)/2;
 function thread(x,z,u,v){
  const dx=u-x,dz=v-z;
  let t=0,k=1;
  for(const [p,delta,low,high] of [[x,dx,l,r],[z,dz,a,b]]){
   if(Math.abs(delta)<1e-9){if(p<low||p>high)return;continue}
   const m=(low-p)/delta,n=(high-p)/delta;
   t=Math.max(t,Math.min(m,n));k=Math.min(k,Math.max(m,n));
   if(t>=k)return;
  }
  line(at(x+t*dx,z+t*dz),at(x+k*dx,z+k*dz),.0034,'web');
 }
 for(let i=-1;i<=w/(1.5*s)+1;i++)for(let j=-1;j<=d/(2*rise)+1;j++){
  const x=l+s*(1.5*i+.25),z=a+rise*(2*j+(i&1)+.35);
  thread(x+s,z,x+s/2,z+rise);
  thread(x+s/2,z+rise,x-s/2,z+rise);
  thread(x-s/2,z+rise,x-s,z);
 }
 // Two contrasting laid strands round the opening, with short bridles
 // passing from the perimeter into the rebate of the plywood frame.
 const corners=ring([l,r,a,b]);
 for(let i=0;i<4;i++){
  const [x,z]=corners[i],[u,v]=corners[(i+1)%4],len=Math.hypot(x-u,z-v);
  const tx=(u-x)/len,tz=(v-z)/len;
  const edge=(t,h=0,n=0)=>[x+t*tx+n*tz,y+h,z+t*tz-n*tx];
  const turns=Math.ceil(len/.21),steps=turns*4;
  for(const sign of [-1,1]){
   let prev=edge(0,sign*.004);
   for(let j=1;j<=steps;j++){
    const theta=j*Math.PI/2;
    const point=edge(len*j/steps,sign*.004*Math.cos(theta),sign*.004*Math.sin(theta));
    line(prev,point,.005,sign>0?'twist':'border');prev=point;
   }
  }
  const ties=Math.ceil(len/.134);
  for(let j=0;j<ties;j++){
   const t=len*(j+.5)/ties;
   const seat=edge(t,0,net.lace??.026);
   anchor?.(seat);
   line(edge(t-.026),seat,.0038,'tie');
   line(seat,edge(t+.026),.0038,'tie');
  }
 }
 return length;
}

function keepOut(c){
 const boxes=[c.services?.riser?.box,c.services?.panel?.box,c.flue?.hole,
  ...c.extraBeds??[],...c.loft.posts.map(q=>q.box),...c.loft.beams.map(q=>q.box)];
 if(c.flue?.kind==='gas'){
  const [[x,,z],[u,,v],[a,,b]]=c.flue.points.slice(4,7);
  boxes.push(pad([Math.min(x,u,a),Math.max(x,u,a),Math.min(z,v,b),Math.max(z,v,b)],.125));
 }
 if(c.cinema){
  const {center:[x,,z],width,projector}=c.cinema,w=width/2+.058;
  boxes.push([x-w,x+w,z-.017,z+.037]);
  if(projector){
   const [u,,v]=projector;
   boxes.push([u-.15,u+.15,v-.12,v+.12]);
  }
 }
 return boxes.filter(Boolean);
}

// The usable recess is alongside the mattress or, in a deep room, at
// its foot. The full stair-side approach and rear service bay remain solid.
// Dimensions below describe a visual layout, not load or occupancy limits.
export function hammockPlan(plan,c=plan.best){
 if(!c?.upper||plan.settings?.railMode!=='net'||!c.loft?.beams?.length)return null;
 const side=-c.sign,curtain=pad(c.bed,.12);
 if(c.loft.extension){
  const {net:box,seat,view}=c.loft.extension;
  if(c.loft.posts.length!==3||c.loft.beams.length!==2||!inside(c.deckShape,pad(box,.06))||
   [curtain,c.landing,c.stair,...keepOut(c)].some(q=>overlaps(q,pad(box,.06))))return null;
  const net={box,shape:ring(box),seat,sag:Math.min(.135,.119*(box[3]-box[2])),pitch:.058,lace:.044};
  return measuredHammock(c,net,view,curtain,area(cutBox(c.usable,box)));
 }
 if(c.loft.posts?.length!==2)return null;
 const [left,right,,foot]=mirror(side,curtain);
 const front=Math.min(c.deckBox[3]-.124,c.loft.beams[0].box[2]-.056);
 const wall=Math.max(...c.deckShape.map(([x])=>side*x))-.06;
 const back=c.z+.065;
 const viable=([l,r,a,b])=>r-l>=.74&&b-a>=.70&&Math.max(r-l,b-a)>=1.04;
 let options=[[right+.014,wall,back,front],[left+.15,wall,Math.max(back,foot+.014),front]].filter(viable);
 for(const box of keepOut(c)){
  const blocked=pad(mirror(side,box),.052),[L,R,A,B]=blocked;
  options=options.flatMap(q=>{
   if(!overlaps(q,blocked))return [q];
   const [l,r,a,b]=q;
   return [[l,L,a,b],[R,r,a,b],[l,r,a,A],[l,r,B,b]].filter(viable);
  });
 }
 let best;
 for(const [l,r,a,b] of options){
  const rect=x=>mirror(side,[l,x,a,b]);
  const fits=x=>{
   const box=rect(x);
   return inside(c.deckShape,pad(box,.052))&&plan.shell.ceiling(box)>=deckTop+.54;
  };
  let lo=l,hi=Math.min(r,l+2.42);
  if(fits(hi))lo=hi;
  else for(let j=0;j<10;j++){
   const x=(lo+hi)/2;
   if(fits(x))lo=x;else hi=x;
  }
  const box=rect(lo),usableLoss=area(cutBox(c.usable,box));
  if(!viable(box)||usableLoss<.46||overlaps(box,c.landing)||overlaps(box,curtain))continue;
  // A long thin strip of headroom under a rising facet is not a seat.
  const seat=mirror(side,[l+.018,l+.538,b-.57,b-.02]);
  if(!inside(c.usable,seat))continue;
  const total=size(box),score=total+.32*usableLoss;
  if(best&&best.score>=score)continue;
  const eyeX=side*(l+.07),eyeZ=b-.067;
  const head=plan.shell.ceiling([eyeX-.032,eyeX+.032,eyeZ-.032,eyeZ+.032]);
  const eye=[eyeX,Math.min(head-.12,deckTop+1.48),eyeZ];
  if(eye[1]<deckTop+.72)continue;
  const [x,z]=mid(box),target=[x,deckTop-.08,z];
  const sag=Math.min(.135,.119*Math.min(lo-l,b-a));
  const net={box,shape:ring(box),seat,sag,pitch:Math.max(.071,Math.sqrt(total/330))};
  best={score,net,usableLoss,view:{eye,target,fov:79}};
 }
 if(!best)return null;
 const {net,view,usableLoss}=best;
 return measuredHammock(c,net,view,curtain,usableLoss);
}

function measuredHammock(c,net,view,curtain,usableLoss){
 const anchors=net.lace?[]:null;
 const hammock={nets:[net],area:size(net.box),curtain,usableLoss,view,
  highLoss:area(cutBox(c.high,net.box)),cordMetres:cords(net,null,anchors?s=>anchors.push(s):null)};
 if(anchors)net.anchors=anchors;
 return {...hammock,...hammockPanels({...c,hammock})};
}
