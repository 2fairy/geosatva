import {canopySeat} from './canopy-contact.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {portalCells} from './frame-audit.js';
import {add,sub,dot,mag,cross,unit,mul,mean} from './geometry.js';
import {solidMeasure} from './timber.js';

// The rectangular stock in the preview gives the axes. Mitre coincident ends
// first. At a butt joint, use a real bearing plane of the receiving timber.
function axis(q){
 const [u,side,n]=q.axes,w=q.width/2,d=q.height/2;
 const a=add(q.center,mul(u,-q.length/2)),b=add(q.center,mul(u,q.length/2));
 return {a,b,frame:{u,side,n},floorY:0,width:w*2000,depth:d*2000,section:[[-w,-d],[w,-d],[w,d],[-w,d]]};
}
function bearingCut(q,body,tool,half){
 const origin=mean(tool.flat()),u=q.axes[0],pts=body.flat();
 const length=pts.map(p=>dot(p,u)),mid=(Math.min(...length)+Math.max(...length))/2;
 let best=null,loss=Infinity;
 for(const f of tool){
  let n=cross(sub(f[1],f[0]),sub(f[2],f[0]));
  if(mag(n)<1e-10)continue;
  n=unit(n);if(dot(n,sub(origin,f[0]))>0)n=mul(n,-1);
  // A longitudinal clash requires different framing, not a deep notch.
  if(Math.abs(dot(n,u))<.32)continue;
  const signed=p=>dot(n,sub(p,f[0])),outside=pts.filter(p=>signed(p)<-1e-7);
  if(!outside.length||outside.some(p=>(dot(p,u)-mid)*dot(n,u)>0))continue;
  const waste=Math.max(...outside.map(p=>-signed(p)))/Math.abs(dot(n,u));
  if(waste>=loss||waste>Math.max(q.width,q.height)*2.5)continue;
  const cut=half(body,signed);
  if(cut.length>=4&&solidMeasure(cut).volume>1e-9){best=cut;loss=waste}
 }
 return best;
}
export function fitEntryTimber(members,rails,cut,half,subtract,clip,faces,roof=[]){
 const seat=members.some(q=>q.name.startsWith('Козырёк'))?canopySeat(faces,cut,half,clip):null;
 const boards=members.filter(q=>q.portalSide==null&&q.length>0&&q.width>0&&q.height>0);
 const solids=buildRailSolids(boards.map(axis));
 const tools=rails.filter(r=>r.solid.valid).map(r=>r.solid);
 for(const band of members.filter(q=>q.portalSide!=null||!q.length)){
  const pieces=band.pieces??portalCells(band.surfaces,cut.local);
  if(pieces.length)tools.push({valid:true,pieces,surfaces:band.surfaces});
 }
 const offset=tools.length;
 for(const [i,q] of boards.entries()){
  const raw=solids[i]?.valid?solids[i].surfaces:q.surfaces;
  const {a,b}=axis(q);
  let body=q.name.startsWith('Козырёк')?seat(raw,[a,b]):raw;
  // Rip the head ties and infill uprights back to the edge of the
  // adjacent D sheet before fitting the other joints to these bodies.
  if(cut.cassetteLimit&&/^(Связь входа|Добор) ·/.test(q.name)){
   const sign=Math.sign(cut.local(q.center)[0]);
   const inside=p=>{
    const [x,y]=cut.local(p);
    return cut.cassetteLimit(y)-sign*x;
   };
   if(body.some(f=>f.some(p=>inside(p)<-1e-8)))body=half(body,inside);
  }
  tools.push({valid:true,pieces:[body],surfaces:body});
 }
 const pairs=otherRailIntersections([],tools);
 for(const [a,b] of pairs){
  const first=Math.max(a,b),second=Math.min(a,b);
  if(first<offset)continue;
  for(const [i,j] of [[first,second],[second,first]]){
   if(i<offset)continue;
   const body=tools[i],q=boards[i-offset];
   for(const tool of tools[j].pieces){
    if(!otherRailIntersections([],[body,{valid:true,pieces:[tool],surfaces:tool}]).length)continue;
    // A full-width header carries both head ties. Notch a crossing
    // canopy member instead of shortening the header past a jamb.
    const trimmed=q.name==='Вход · перемычка'&&boards[j-offset]?.name.startsWith('Козырёк')?
     null:bearingCut(q,body.surfaces,tool,half);
    if(trimmed){body.surfaces=trimmed;body.pieces=[trimmed]}
   }
   if(!otherRailIntersections([],[tools[i],tools[j]]).length)break;
  }
 }
 for(const [a,b] of pairs){
  for(const [i,j] of [[a,b],[b,a]]){
   if(i<offset)continue;
   for(const tool of tools[j].pieces){
    if(otherRailIntersections([],[tools[i],{valid:true,pieces:[tool],surfaces:tool}]).length)
     cope(tools[i],tool,subtract,clip);
   }
  }
 }
 // The underside is piecewise planar. A bevel may only trim the stock
 // within that facet's projected footprint, particularly across roof folds.
 const cutters=roof.flatMap(triangle=>{
  const [a,b,c]=triangle;
  const n=cross(sub(b,a),sub(c,a));
  if(Math.abs(n[1])<1e-10)return [];
  const top=triangle.map(p=>add(p,[0,1,0]));
  const prism=[triangle,top,...triangle.map((p,i)=>[p,triangle[(i+1)%3],top[(i+1)%3],top[i]])];
  return [{valid:true,pieces:[prism],surfaces:prism}];
 });
 for(const [i,q] of boards.entries()){
  const body=tools[i+offset];
  for(const tool of cutters){
   if(otherRailIntersections([],[body,tool]).length)cope(body,tool.surfaces,subtract,clip,true);
  }
 }
 // At a folded abutment a bevel can expose a shorter final end. Trim the
 // remaining positive-volume overlap against the finished receiving piece.
 for(const [a,b] of otherRailIntersections([],tools)){
  const i=Math.max(a,b),j=Math.min(a,b);
  if(i<offset)continue;
  for(const tool of tools[j].pieces){
   if(otherRailIntersections([],[tools[i],{valid:true,pieces:[tool],surfaces:tool}]).length)
    cope(tools[i],tool,subtract,clip,true);
  }
 }
 for(const [i,q] of boards.entries()){
  const surfaces=tools[i+offset].surfaces,ts=surfaces.flat().map(p=>dot(p,q.axes[0]));
  const pieces=tools[i+offset].pieces,measures=pieces.map(solidMeasure);
  const volume=measures.reduce((s,p)=>s+p.volume,0);
  const center=measures.reduce((s,p)=>add(s,mul(p.center,p.volume/volume)),[0,0,0]);
  Object.assign(q,{surfaces,pieces,length:Math.max(...ts)-Math.min(...ts),volume,center});
 }
}
// A canopy tie can cross a facet rib obliquely. Subtract the actual convex
// stock, keeping only outer faces in the drawing and closed cells for checks.
export function planesFor(body){
 const centre=mean(body.flat()),planes=[];
 for(const face of body){
  const a=face[0];
  let n;
  for(let i=2;i<face.length;i++){
   const v=cross(sub(face[i-1],a),sub(face[i],a));
   if(mag(v)>1e-10){n=unit(v);break}
  }
  if(!n)continue;
  if(dot(n,sub(centre,a))<0)n=mul(n,-1);
  if(!planes.some(p=>dot(p.n,n)>1-1e-12&&Math.abs(p.f(a))<1e-8))planes.push({n,f:v=>dot(n,sub(v,a))});
 }
 return planes.map(p=>p.f);
}
function cope(body,tool,subtract,clip,roofSeat=false){
 const planes=planesFor(tool);
 let cells=[];
 const cuts=[];
 for(const piece of body.pieces){
  const pieces=subtract(piece,planes,true);
  if(pieces[0]===piece){cells.push(piece);continue}
  cells.push(...pieces.filter(q=>solidMeasure(q).volume>1e-11));
  const inside=planesFor(piece);
  for(const f of tool){
   let p=f;
   for(const test of inside){p=clip(p,test);if(!p.length)break}
   if(p.length&&!inside.some(test=>p.every(v=>Math.abs(test(v))<1e-8)))cuts.push(p.toReversed());
  }
 }
 if(!cells.length||(!roofSeat&&cells.length>48))return;
 // Never turn disconnected offcuts into a single scheduled board.
 const components=[];
 const remaining=new Set(cells);
 while(remaining.size){
  const first=remaining.values().next().value,component=new Set([first]);
  remaining.delete(first);
  for(const a of component)for(const b of remaining){
   if(a.some(f=>b.some(g=>sharedFace(f,g)))){component.add(b);remaining.delete(b)}
  }
  components.push(component);
 }
 if(!roofSeat&&components.length>1)return;
 let surfaces=body.surfaces.flatMap(f=>subtract([f],planes,false).flat()).concat(cuts);
 if(components.length>1){
  const size=group=>Array.from(group).reduce((sum,piece)=>sum+solidMeasure(piece).volume,0);
  components.sort((a,b)=>size(b)-size(a));
  cells=[...components[0]];
  for(const group of components.slice(1))for(const offcut of group){
   const boundary=planesFor(offcut);
   surfaces=surfaces.flatMap(f=>subtract([f],boundary,false).flat());
  }
 }
 if(surfaces.length&&(roofSeat||cuts.length)){body.surfaces=surfaces;body.pieces=cells}
}
function sharedFace(f,g){
 const n=cross(sub(f[1],f[0]),sub(f[2],f[0]));
 if(mag(n)<1e-12||g.some(p=>Math.abs(dot(n,sub(p,f[0])))>1e-7*mag(n)))return false;
 for(const p of [f,g])for(const [i,a] of p.entries()){
  const d=cross(n,sub(p[(i+1)%p.length],a));if(mag(d)<1e-14)continue;
  const u=unit(d),x=f.map(q=>dot(u,q)),y=g.map(q=>dot(u,q));
  if(Math.min(Math.max(...x),Math.max(...y))-Math.max(Math.min(...x),Math.min(...y))<1e-7)return false;
 }
 return true;
}
