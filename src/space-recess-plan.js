import {area,cutBox} from './space-contours.js';
import {mirror,overlaps} from './space-zones.js';
import {clip} from './room-envelope.js';

const fits=(ring,[l,r,a,b])=>area(cutBox(ring,[l,r,a,b]))>=(r-l)*(b-a)-1e-6;
const pad=([l,r,a,b],d)=>[l-d,r+d,a-d,b+d];

export function reserved(plan,box,lo,hi){
 const [l,r,a,b]=pad(box,.045);
 for(const {key,p} of plan.shell.triangles){
  if(!key||!plan.glass?.has(key)&&!plan.entryCells?.has(key)&&key!==plan.settings?.heat&&key!==plan.settings?.supply)continue;
  const strip=clip(clip(clip(clip(p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  if(strip.length&&clip(clip(strip,1,lo-.045,1),1,hi+.045,-1).length)return true;
 }
 return false;
}

// Use a single datum for fixtures, their openings and the servicing view.
export function wetRoom(plan){
 const {sign:s,bath,jamb,tub,showerLength}=plan.best;
 const [L,R,A,B]=mirror(s,plan.best.familyBath?.hall??bath),l=L+.065,r=R-.065,a=A+.065,b=B-.065;
 const split=plan.best.familyBath?.split??Math.min(jamb-.054,r-.92);
 const dry=a+(tub?1.69:showerLength??Math.min(.82,b-a-.59));
 const radius=Math.min(.348,(split-l)/2-.048);
 return {s,L,R,A,B,l,r,a,b,split,dry,radius};
}

// The mixer panel is 455 mm wide. Fit the reveals into the *remaining*
// tile fields; allow for the screen edge, a side return and water lines.
// Depth is measured from the finished tile, not the concealed partition.
export function showerRecesses(plan){
 const c=plan.best;
 if(!c.studio||!c.bath||!c.bathBox||!plan.bands?.profile)return [];
 const {s,a,r,split}=wetRoom(plan),rail=(split+r)/2;
 const low=.984,top=1.768,board=.012,clearance=.044;
 const slots=[],shape=plan.bands.profile.clear(low-.018,top+.018);
 for(const dir of [-1,1]){
  const end=(r-split)/2-clearance,start=.249,w=Math.min(.206,end-start);
  if(w<.125)continue;
  const u=rail+dir*(start+w/2),x=s*u;
  for(const depth of [.26,.235,.21,.185,.16,.135,.115]){
   const box=[x-w/2,x+w/2,a-depth,a];
   if(box[2]-.016<c.bathBox[2]||!fits(shape,pad(box,.014))||
     reserved(plan,box,low,top))continue;
   const pitch=(top-low-board)/3;
   const shelves=[0,1,2].map(i=>low+board+i*pitch);
   slots.push({x,w,low,top,box,depth,board,shelves,start:u-w/2,end:u+w/2});
   break;
  }
 }
 return slots;
}

// The mirror pivots on the outer side of the vanity. A bare cut in the
// lining isn't a service space. Verify the entire depth behind the wall.
export function mirrorAccess(plan){
 const {best:c,bands}=plan;
 if(!c?.bath||!c.bathBox||!bands?.profile)return null;
 const {s,l,a,A,split,radius}=wetRoom(plan);
 const x=s*(l+split)/2,y=1.548,z=a+.074,w=.404,h=.374;
 if(radius<Math.hypot(w/2+.018,h/2+.018)+.012)return null;
 const ring=bands.profile.clear(y-h/2-.022,y+h/2+.022);
 for(const depth of [.25,.22,.20,.18,.16,.135,.11,.08,.06,.04]){
  const slab=[x-w/2-.018,x+w/2+.018,A-depth-.015,A];
  if(slab[2]<c.bathBox[2]||!fits(ring,slab)||reserved(plan,slab,y-h/2,y+h/2))continue;
  // 9 mm pivot pin and 3 mm clearance outside the moving rim.
  const hinge=[x-s*(radius+.012),y,a+.028];
  return {x,y,z,w,h,depth,back:A,hinge,travel:0};
 }
 return null;
}

// Only the side of the bathroom facing a real, contiguous bay may open.
// The high shelves get shallower. Unreachable volume behind them, the
// tiled return, cases, shelf thickness and hand space earn no litres.
export function recessStudy(plan,bay){
 const c=plan.best,wet=bay.name==='utility';
 if(!c.bath||!c.bathBox||!wet&&bay.name!=='laundry')return {reason:'wall'};
 const {s,L,R,r,l,a,b,dry}=wetRoom(plan),side=wet?-1:1;
 const out=side*s,nominal=s*(wet?L:R);
 if(Math.abs(bay.box[out>0?0:1]-nominal)>.001)return {reason:'wall'};
 const room=c.services?.rooms?.find(q=>q.name===bay.name&&q.access==='bath');
 const face=room?out*room.wall:s*(wet?l:r),boundary=room?out*(room.wall+.065):nominal;
 const from=Math.max(wet?Math.max(a+.545,b-.70):dry+.068,bay.box[2]+.03,(room?.opening.start??-50)+.023);
 const to=Math.min(wet?b-.179:b-.08,bay.box[3]-.035);
 const w=Math.min(wet?.478:.59,to-from),z=(from+to)/2;
 if(w<.32||b-dry<.54)return {reason:'width'};
 const start=z-w/2,end=z+w/2,low=wet?1.205:.91,top=wet?1.769:1.817;
 if(wet&&c.tank&&low<.06+c.tank.height+.075)return {reason:'tank'};
 // A 480 mm body can approach from the door without stepping into the
 // shower, the bathtub, the toilet installation or its sliding pocket.
 const stance=s*face-side*(wet?.847:.79),sz=room?(room.opening.start+room.opening.end)/2:(b+dry)/2;
 const clear=mirror(s,[stance-.24,stance+.24,sz-.24,sz+.24]);
 if(!room&&(stance-.24<l+.57||stance+.24>r)||plan.shell.ceiling(clear)<2||
  room?.blocks.some(q=>overlaps(clear,q)))return {reason:'access'};
 const rowDepth=wet?[.234,.19]:[.389,.33,.262];
 const board=.016,inside=w-2*board,pitch=(top-low-board)/rowDepth.length;
 const boxAt=d=>[Math.min(face,face+out*d),Math.max(face,face+out*d),start,end];
 const obstacles=(c.occupied??[]).filter(q=>q!==c.bathBox&&q!==bay.box);
 if(c.stove?.clear)obstacles.push(c.stove.clear);
 const rows=[];
 for(const [i,limit] of rowDepth.entries()){
  const lo=low+board+i*pitch,hi=low+(i+1)*pitch;
  let row;
  for(let d=Math.min(limit,rows.at(-1)?.depth??limit);d>=.16;d-=.025){
   const box=boxAt(d),outside=box.slice();
   outside[out>0?0:1]=boundary;
   if(!fits(bay.shape,outside)||plan.shell.ceiling(pad(box,.014))<hi+board+.012)continue;
   if(obstacles.some(o=>overlaps(o,pad(box,.012))))return {reason:'blocked'};
   if(reserved(plan,box,lo-board,hi+board))return {reason:'glazing'};
   // 55% packing assumption as for the other service cupboards.
   const litres=Math.floor(1000*.55*(inside-.024)*(d-.044)*(hi-lo-.035));
   row={lo,hi,depth:d,box,litres};break;
  }
  if(!row)return {reason:'depth'};
  rows.push(row);
 }
 const storageLitres=rows.reduce((n,q)=>n+q.litres,0);
 const view={eye:[s*stance,wet?1.47:1.4,sz],target:[face,(low+top)/2,z],fov:74};
 return {name:bay.name,wall:side,out,face,start,end,z,w,low,top,board,rows,clear,view,
  box:rows[0].box,storageLitres};
}

export function bathRecesses(plan){
 return (plan.best.bays??[]).map(b=>recessStudy(plan,b)).filter(q=>!q.reason);
}
