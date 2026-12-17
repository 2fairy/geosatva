import {area,cutBox,spanAt} from './space-contours.js';
import {floorSweep} from './space-circulation.js';
import {deckTop,landingMin,mid,mirror,overlaps,seatHead,soffit,standingHead} from './space-zones.js';

const size=([l,r,a,b])=>(r-l)*(b-a);
const within=(poly,box)=>area(cutBox(poly,box))>=size(box)-1e-7;
const pad=([l,r,a,b],d)=>[l-d,r+d,a-d,b+d];

// The front header bears on a new shoe by the landing. At the opposite
// end a triangular bracket returns to the existing wall post, above the
// fixed window bench. Do not put a column through the sofa or the joint.
function bracket(plan,c,post,beam,end){
 const [x]=mid(post.box),rear=beam.box[3],width=.052,clearance=.038;
 const [u,z]=end,y=soffit-width/2;
 const low=seatHead+.05;
 const shape=plan.bands.profile.clear(low-clearance,soffit);
 const cabinet=c.tech&&[c.tech[0],c.tech[1],c.tech[3],c.tech[3]+plan.width];
 const keep=[c.lounge,c.sofaBed,c.stove?.clear,c.wardrobe?.box,c.flue?.riser,
  ...c.occupied.filter(box=>box!==c.seatBox)].filter(Boolean);
 // Check the whole swept profile, including the corners of the square
 // stock. Short intervals avoid testing an empty corner of the long AABB.
 const member=(from,to)=>({from,to,width});
 function fits({from:[x0,y0,z0],to:[x1,y1,z1]}){
  const count=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0)/.048));
  for(let i=0;i<count;i++){
   const a=x0+(x1-x0)*i/count,b=x0+(x1-x0)*(i+1)/count;
   const box=pad([Math.min(a,b),Math.max(a,b),z0+(z1-z0)*i/count,z0+(z1-z0)*(i+1)/count],clearance);
   if(!within(shape,box)||keep.some(q=>overlaps(q,box))||plan.link.blocks(box))return false;
   if(cabinet&&Math.min(y0,y1)-clearance<standingHead&&overlaps(cabinet,box))return false;
  }
  return true;
 }
 const tie=member([x,y,rear],[u,y,z]);
 if(!fits(tie))return;
 const foot=[x,low,post.box[3]-.006],head=[u,beam.lo,z];
 const diagonal=member(foot,head);
 if(fits(diagonal))return [tie,diagonal];
 if(!cabinet)return;
 // A mirrored entrance can bring the utility doors further forward.
 // Fold the lower chord past their apron and triangulate the new joint.
 const station=cabinet[3]+.10,t=(station-rear)/(z-rear);
 if(t<=0||t>=1)return;
 const knee=[x,low+(beam.lo-low)*t,station];
 const truss=[member(foot,knee),member(knee,head),member(knee,[x+(u-x)*t,y,station])];
 if(truss.every(fits))return [tie,...truss];
}

// Two uninterrupted side trimmers run from header to header. The
// transverse members close the four sides of the net opening. The
// remaining short joists carry the solid landing and foot passage.
function framing(rear,front,[l,r,a,b],side){
 const left=Math.max(rear[0],front[0]),right=Math.min(rear[1],front[1]);
 const from=rear[3],to=front[2],rim=.06;
 if(l-rim<left||r+rim>right||a-rim<from||b+rim>to)return;
 const members=[[l-rim,l,from,to],[r,r+rim,from,to],[l,r,a-rim,a],[l,r,b,to]];
 function fill(x0,x1,z0,z1){
  const count=Math.ceil((x1-x0)/.39);
  for(let i=1;i<count;i++){
   const x=x0+(x1-x0)*i/count;
   members.push([x-.019,x+.019,z0,z1]);
  }
 }
 members.push(side>0?[left,left+.043,from,to]:[right-.043,right,from,to]);
 fill(left+(side>0?.043:0),l-rim,from,to);
 fill(r+rim,right-(side<0?.043:0),from,to);
 fill(l,r,from,a-rim);
 return members;
}

// Work in a mirrored frame with the landing on the left. Return every
// box and camera in room coordinates so the worker, drawings and scene
// consume one layout. Never extend the floor if a support cannot land.
export function familyLoft(plan,c,frame,reserved){
 if(!frame.beams.length||c.extraBeds?.length||c.cinema||!plan.link)return;
 const side=-c.sign,rect=(...v)=>mirror(side,v),[stair,wall]=frame.posts,[rear]=frame.beams;
 const [postX]=mid(stair.box),[bedL,bedR,,foot]=mirror(side,c.bed);
 const [edge,inside,,exit]=mirror(side,c.landing);
 const start=inside+.085,back=foot+.65;
 const {upperSeat,slab,windows,wet}=plan.bands;
 const cross=rect(edge+.066,Math.min(bedR+.54,start+2.1),foot+.12,back);
 if(!within(upperSeat,cross)||bedL-.12-edge-.066<.52)return;
 const sweep=floorSweep(plan);
 for(const depth of [1.15,1.10,1.05,1,.96]){
  // The opening ends against the inner rim, then the 76 mm header.
  // Seat the front guard over the header, leaving a 27 mm lip.
  const end=back+depth,z=end+.100,front=z+.065;
  const box=[...c.deckBox.slice(0,3),front];
  if(front<=frame.fit.deckBox[3]||windows.some(w=>overlaps(w,box)))continue;
  // The door and the connecting chord can rotate relative to one
  // another. Slide along the header rather than narrowing the link.
  const shoe=[0,.12,.24,.36,.42].map(d=>{
   const x=postX+side*d;
   return pad([x,x,z,z],.042);
  }).find(b=>!plan.link.blocks(b)&&within(wet,b)&&within(slab,b)&&!reserved.some(o=>overlaps(b,o)));
  if(!shoe)continue;
  const span=spanAt(slab,1,z+.042);
  if(!span)continue;
  const far=side>0?span[1]-.08:span[0]+.08;
  const header=[Math.min(postX,far)-.042,Math.max(postX,far)+.042,z-.038,z+.038];
  if(!within(slab,header)||[c.wardrobe?.box,c.flue?.riser,c.stove?.box,c.services?.panel?.box]
   .some(b=>b&&overlaps(b,header)))continue;
  const braces=bracket(plan,c,wall,rear,[far,header[2]]);
  if(!braces)continue;
  const access=rect(edge+.066,bedL-.12,exit-.05,end-.035);
  if(!within(upperSeat,access)||!overlaps(c.landing,access)||!overlaps(cross,access))continue;
  const posts=[...frame.posts,{kind:'landing',box:shoe,hi:rear.lo}];
  const walk=sweep({occupied:[...c.occupied,...posts.map(q=>q.box)]});
  if(walk.unusable||walk.reachable<.9)continue;
  for(const length of [2.28,2.22,2.16,2.10]){
   const net=rect(start,start+length,back,end);
   const seat=rect(start+.04,start+.64,back+.04,back+.64);
   const headroom=plan.shell.ceiling(net)-deckTop;
   if(headroom<1||!within(upperSeat,seat)||!within(slab,pad(net,.06)))continue;
   const members=framing(rear.box,header,net,side);
   if(!members||!members.every(q=>within(slab,q)))continue;
   if([c.landing,c.stair,pad(c.bed,.12),c.flue?.riser,c.services?.panel?.box,c.services?.riser?.box]
    .some(q=>q&&overlaps(pad(net,.06),q)))continue;
   const [x,v]=mid(access),eyeZ=Math.max(back-.3,v),eyeY=Math.min(deckTop+1.41,plan.shell.ceiling(pad([x,x,eyeZ,eyeZ],.035))-.10);
   if(eyeY<deckTop+landingMin-.10)continue;
   const [u,w]=mid(net),view={eye:[x,eyeY,eyeZ],target:[u,deckTop-.07,w],fov:79};
   return {...frame,walk,posts,beams:[rear,{box:header,lo:rear.lo,hi:soffit}],
    projection:front-c.bath[3],trim:0,overhang:front-z,footprint:frame.footprint+size(shoe),
    extension:{front,net,access,cross,seat,braces,members,view,headroom}};
  }
 }
}
