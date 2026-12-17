import {sofaBox} from './space-modules.js';
import {sofaStorage} from './space-sofa-storage.js';

// Local +Z faces the room. sofaBox measures depth d along -Z. There
// are three identical crates: in daytime they stack 1 + 2. At night
// each fits in a separate cassette under the guest mattress.
export const BASE=Object.freeze({count:3,inset:.007,gap:.003,z:-.09,depth:.884,top:.158,skin:.018,bottom:.006});
export const CELL=Object.freeze({height:.094,board:.012,pad:.036});
export const TABLE=Object.freeze({width:.75,leaf:.432,gap:.003,axisY:.525,axisZ:-.552,top:.537,mountTop:.998});
export const basePitch=width=>(width-2*BASE.inset)/BASE.count;
const corners=([l,r,a,b])=>[[l,a],[r,a],[r,b],[l,b]];
const sqrt3=Math.sqrt(3);
export function basePanels(width){
 const pitch=basePitch(width),front=-BASE.z-BASE.depth/2,back=front+BASE.depth;
 // Only remove the two exposed tips. Leave at least 6 mm beyond each
 // edge of a centred 1920 mm guest mattress, even in a narrow room.
 const room=(width-.014-BASE.gap)/2-.966;
 const cut=room>.025?Math.min(.18,room):0;
 return Array.from({length:BASE.count},(_,i)=>{
  const x=(i-1)*pitch,w=pitch-BASE.gap,l=x-w/2,r=x+w/2;
  const side=cut?i-1:0,c=side?cut:0,d=c*sqrt3;
  const outline=corners([l,r,front,back]);
  if(side<0){outline[0][0]+=c;outline.push([l,front+d])}
  if(side>0)outline.splice(1,1,[r-c,front],[r,front+d]);
  return {x,side,w,l,r,front,back,cut:c,run:d,outline,area:w*BASE.depth-c*d/2};
 });
}

export function podiumUnits(width,seed){
 const pitch=basePitch(width);
 // Keep at least 50 mm between a crate and the moving tabletop.
 const radius=Math.min(.287,(width-.89)/4-.018,(pitch-BASE.gap-2*BASE.skin-.016)/2);
 const high=seed%2===0?1:-1;
 const cells=[-1,1].map(side=>{
  const x=side*(.425+radius),d=.08+side*high*.028,count=side===high?2:1;
  const outline=Array.from({length:6},(_,i)=>[x+radius*Math.cos(i*Math.PI/3),d+radius*Math.sin(i*Math.PI/3)]);
  return {x,d,radius,count,outline,top:BASE.top+count*CELL.height+CELL.pad};
 });
 return {pitch,radius,cells};
}
export function podiumLayout(plan){
 const {sofa:s,podium:q}=plan.best;
 if(!q||!s)return null;
 const {width,side,center,line}=s,across=s.facing==='kitchen';
 const at=([u,d])=>across?[center-u,line+d]:[side*(line+d),center+side*u];
 const local=([x,z])=>across?[center-x,z-line]:[side*(z-center),side*x-line];
 const outline=box=>corners(box).map(local);
 const panel=(l,r,a,b)=>({outline:corners([l,r,a,b]),box:sofaBox(s,l,r,a,b)});
 const {pitch,cells,radius}=podiumUnits(width,plan.seed),front=-BASE.z-BASE.depth/2,back=front+BASE.depth;
 const bases=basePanels(width).map(b=>({...b,box:sofaBox(s,b.l,b.r,front,back)}));
 const leaves=[0,1].map(i=>{
  const d=-TABLE.axisZ-i*TABLE.leaf;
  return panel(-TABLE.width/2,TABLE.width/2,d-TABLE.leaf,d);
 });
 const seats=cells.map(cell=>({...cell,shape:cell.outline.map(at)}));
 const mount=sofaBox(s,-.396,.396,.6075,.6205);
 const cheeks=[-1,1].map(side=>sofaBox(s,side*.387-.012,side*.387+.012,.535,.6075));
 const leg=-TABLE.axisZ-TABLE.leaf-.403;
 const legs=[-1,1].map(side=>sofaBox(s,side*.343-.017,side*.343+.017,leg-.011,leg+.011));
 const chest=sofaStorage(plan,{podium:true});
 const bays=(chest?.bays??[]).map(bay=>{
  const points=[[bay.l,.536],...bay.profile,[bay.r,.536]];
  return {...bay,outline:points,shape:points.map(at)};
 });
 return {q,front,back,pitch,radius,bases,leaves,seats,chest,bays,at,outline,mount,cheeks,legs};
}

// Projected cut areas of shown sheets, with no fastening allowance,
// kerf, nesting or price assumption. Keep the primary kit separate
// from wall scribes, loose cushions, hardware and loft construction.
export function podiumStock(plan){
 const q=podiumLayout(plan);
 if(!q)return null;
 const {pitch,radius,seats}=q;
 const {count,inset,skin,bottom,top,depth,gap}=BASE,w=pitch-gap,web=top-skin-bottom;
 const {board,height}=CELL,side=radius-2*board/sqrt3-.002;
 const hexagon=r=>1.5*sqrt3*r*r;
 const {cut,run,area}=q.bases[0],clipped=cut>0;
 const caseParts=[
  ['lid',clipped?1:count,w,depth,skin],['bottom',clipped?1:count,w,depth,bottom],
  ['side',clipped?4:6,depth,web,skin],['end',clipped?4:6,w-2*skin,web,skin]
 ];
 if(clipped)caseParts.push(
  ['cutLid',2,w,depth,skin,area],['cutBottom',2,w,depth,bottom,area],
  ['shortSide',2,depth-run,web,skin],['shortEnd',2,w-cut-2*skin,web,skin],
  ['corner',2,Math.hypot(cut,run),web,skin]
 );
 const rows=[...caseParts,
  ['cell',count*6,side,height-2*board,board],
  ['hex',count*2,2*radius,sqrt3*radius,board,hexagon(radius)],
  ['leaf',2,TABLE.width,TABLE.leaf-TABLE.gap,.023]
 ].map(([key,count,width,depth,thickness,each=width*depth])=>({key,count,width,depth,thickness,area:count*each}));
 const covers=2*hexagon(radius-.009);
 return {rows,area:rows.reduce((a,b)=>a+b.area,0),covers,inset,levels:[top,...seats.map(s=>s.top).sort((a,b)=>a-b)]};
}
