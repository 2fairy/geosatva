// Coordinates in the sofa joinery are [u,d]. Positive d points from the
// front edge of the seat towards the lining, i.e. local Three -Z.
import {area,cutBox,spanAt} from './space-contours.js';
import {mirror,overlaps} from './space-zones.js';
import {reserved} from './space-recess-plan.js';
import {sofaBox} from './space-modules.js';
import {TABLE} from './space-podium-dimensions.js';

const fits=(ring,b)=>area(cutBox(ring,b))>=(b[1]-b[0])*(b[3]-b[2])-1e-8;

function frame(c){
 const sofa=c.sofa,{facing,center,line,side}=sofa,across=facing==='kitchen';
 const at=(u,y,d)=>across?[center-u,y,line+d]:[side*(line+d),y,center+side*u];
 const local=([x,z])=>across?[center-x,z-line]:[side*(z-center),side*x-line];
 const end=(across?c.seatBox[3]:mirror(side,c.seatBox)[1])-line;
 const bed=c.secondary?.bed;
 const other=bed?.box??bed;
 const limit=Array.isArray(other)&&other.length===4?other:null;
 return {at,local,end,limit};
}

// Check the actual support, not the table swing in front of it. The
// latter belongs to the podium solver together with its floor seating.
export function podiumSupport(plan){
 const c=plan?.best;
 if(!c?.sofa||c.sofa.width<.846||!c.seatBox||!plan.bands?.counter)return false;
 const {end,limit}=frame(c);
 const box=sofaBox(c.sofa,-.402,.402,.536,.622);
 return end>=.622&&fits(plan.bands.counter,box)&&
  !(limit&&overlaps(limit,box))&&!reserved(plan,box,.358,TABLE.mountTop+.027);
}

function spanLimit(ring,l,r){
 let reach=Math.min(spanAt(ring,0,l)?.[1]??0,spanAt(ring,0,r)?.[1]??0);
 for(const [u,d] of ring)if(u>l&&u<r&&d>.1)reach=Math.min(reach,d);
 return reach;
}

// Vary both ends of a lid independently. At a facet corner the safest
// full-width rectangle may be zero while a short, deep chest still fits.
function fitOpening(plan,ring,m,front,end,top){
 const s=plan.best.sofa;
 let best;
 for(let i=0;i<6;i++)for(let j=0;j+i<6;j++){
  const l=m.l+.029+i*m.width/10,r=m.r-.029-j*m.width/10;
  if(r-l<.293)continue;
  const max=Math.min(spanLimit(ring,l-.018,r+.018)-.049,end-.027,front+.407);
  for(let rear=max;rear-front>=.161;rear-=.025){
   const score=(r-l)*(rear-front);
   if(best&&score<=best.score)break;
   const box=sofaBox(s,l,r,front,rear);
   if(reserved(plan,box,.033,top+rear-front+.019))continue;
   best={l,r,front,rear,score,box};break;
  }
 }
 return best;
}

// Keep the cup and book on the fixed return. They never sit on the
// lifting leaf, the lamp post or a triangular corner too narrow for them.
function ledge(plan,bays,ring){
 for(const w of [.274,.121])for(const bay of bays){
  const {l,r,opening,profile,back}=bay;
  for(let i=0;i<11;i++){
   const x=l+.024+w/2+(r-l-.048-w)*i/10;
   const u=x-w/2,v=x+w/2;
   if(opening&&v>opening.l-.024&&u<opening.r+.024)continue;
   const depth=t=>back[0]+(back[1]-back[0])*(t-l)/(r-l);
   const a=Math.max(depth(u),depth(v))+.048;
   const b=Math.min(bay.stop-.025,spanLimit(ring,u,v)-.025,
    ...profile.filter(([k])=>k>=u&&k<=v).map(p=>p[1]-.015));
   if(b-a<.101||a>1.17)continue;
   const box=sofaBox(plan.best.sofa,u,v,a,a+.101);
   if(reserved(plan,box,.45,.569))continue;
   return {x,w,d:a+.05};
  }
 }
}

export function sofaStorage(plan,{podium=!!plan?.best?.podium}={}){
 const c=plan?.best,s=c?.sofa;
 if(!s?.modules?.length||!plan.bands?.counter||!c.seatBox)return null;
 const {at,local,end,limit}=frame(c);
 const ring=plan.bands.counter.map(local);
 const cap=podium?.360:.45,table=podium&&podiumSupport(plan);
 const bays=[],boxes=[];
 let litres=0,best;
 for(const [i,m] of s.modules.entries()){
  let stop=end;
  if(limit&&overlaps(sofaBox(s,m.l,m.r,.53,end),limit)){
   const [l,r,a,b]=limit;
   stop=Math.min(stop,local([l,a])[1]-.015,local([r,b])[1]-.015);
  }
  if(stop<.549)continue;
  const edge=u=>Math.min(stop,spanAt(ring,0,u)?.[1]??0)-.008;
  const points=[m.l,m.r,...ring.filter(([u,d])=>u>m.l&&u<m.r&&d>.53).map(p=>p[0])].sort((a,b)=>a-b);
  const profile=points.map(u=>[u,edge(u)]);
  const bay={i,l:m.l,r:m.r,profile,back:m.back,stop};
  bays.push(bay);
  const front=podium?(m.l<.406&&m.r>-.406?.643:.573):Math.max(...m.back)+.046;
  const opening=fitOpening(plan,ring,m,front,stop,cap);
  if(!opening)continue;
  const {l,r,rear,score}=opening;
  // The sleeve below the foam, sloping tips and the service ledge
  // are intentionally excluded. Count just the unobstructed opening.
  const w=r-l-.01,d=rear-front-.016,h=cap-.049-.024-.018;
  const volume=Math.floor(w*d*h*1000);
  const handle=sofaBox(s,l,r,podium?front:Math.max(.26,Math.min(...m.back)-.235),front+.061);
  const item={i,...opening,handle,w,d,h,litres:volume};
  boxes.push(item);bay.opening=item;litres+=volume;
  if(!best||score>best.score)best=item;
 }
 const view=best&&{eye:at((best.l+best.r)/2,1.77,.135),
  target:at((best.l+best.r)/2,cap-.045,best.front+.064),fov:67};
 return {bays,boxes,view,litres,cap,table,podium,ledge:podium?null:ledge(plan,bays,ring)};
}

// A fixed upper panel must either remain behind the open lid or stop
// beside it. Preserve an unobstructed view down into every chest.
export function sofaPanel(plan,study){
 if(!study?.bays.length||study.podium)return;
 const {local}=frame(plan.best),ring=plan.bands.seated.map(local);
 const ends=new Set(study.bays.flatMap(m=>[m.l,m.r]));
 for(const {l,r} of study.boxes){ends.add(l-.021);ends.add(r+.021)}
 let best;
 for(const l of ends)for(const r of ends){
  if(r-l<.328||best&&best.width>=r-l)continue;
  const bays=study.bays.filter(m=>m.l<r&&m.r>l);
  if(bays.some((m,i)=>i&&m.l>bays[i-1].r+.001))continue;
  const end=Math.min(...bays.map(m=>m.stop));
  const depth=Math.min(spanLimit(ring,l,r),end)-.012;
  if(depth<.543||study.boxes.some(q=>q.l<r&&q.r>l&&depth<q.rear+.113))continue;
  best={l,r,width:r-l,depth,end};
 }
 return best;
}
