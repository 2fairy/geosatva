// Convex transition panels in world metres. The union removes buried faces.
import {add,sub,mul,dot,cross,mag,unit,mean,dist} from './geometry.js';
import {planGap} from './docking.js';

const EPS=1e-8;
const MAX_BELTS=8;
const origin=part=>[part.x,part.y,part.z];
const world=(part,points)=>points.map(p=>add(p,origin(part)));

function hullPolygon(points,normal){
 const o=points[0],along=unit(sub(points[1],o)),across=cross(normal,along);
 const projected=points.map(p=>{
  const v=sub(p,o);
  return {p,x:dot(v,along),y:dot(v,across)};
 }).sort((a,b)=>a.x-b.x||a.y-b.y);
 function chain(order){
  const out=[];
  for(const p of order){
   while(out.length>=2){
    const [a,b]=out.slice(-2),ux=b.x-a.x,uy=b.y-a.y,vx=p.x-b.x,vy=p.y-b.y;
    if(ux*vy-uy*vx>EPS*Math.max(Math.hypot(ux,uy),Math.hypot(vx,vy)))break;
    out.pop();
   }
   out.push(p);
  }
  return out.slice(0,-1).map(v=>v.p);
 }
 return [...chain(projected),...chain(projected.toReversed())];
}

function bridgeHull(groups,rings,{id,owners,floorY,kind}){
 const vertices=[];
 for(const [side,ring] of groups.entries())for(const p of ring){
  const old=vertices.find(v=>dist(v.p,p)<=EPS);
  if(old)old.sides|=1<<side;
  else vertices.push({p,sides:1<<side});
 }
 if(vertices.length<4)return null;
 const points=vertices.map(v=>v.p),faces=new Map(),center=mean(points);
 // There are only five or six vertices per panel. Group supporting planes by
 // their coplanar vertices, then keep one convex polygon per plane.
 for(let i=0;i<points.length-2;i++)for(let j=i+1;j<points.length-1;j++)for(let k=j+1;k<points.length;k++){
  const o=points[i],u=sub(points[j],o),v=sub(points[k],o),raw=cross(u,v),length=mag(raw);
  if(length<=EPS*Math.max(mag(u),mag(v)))continue;
  let n=mul(raw,1/length),positive=false,negative=false;
  const indices=[];
  for(const [at,p] of points.entries()){
   const d=dot(sub(p,o),n);
   if(d>EPS)positive=true;
   else if(d< -EPS)negative=true;
   else indices.push(at);
   if(positive&&negative)break;
  }
  if(positive===negative)continue;
  if(positive)n=mul(n,-1);
  const key=indices.join('-');
  if(faces.has(key))continue;
  const p=hullPolygon(indices.map(at=>points[at]),n);
  if(p.length<3)continue;
  const bottom=Number.isFinite(floorY)&&p.every(q=>Math.abs(q[1]-floorY)<=EPS)&&n[1]<0;
  const cap=kind==='inset'
   ? rings.some(r=>p.every(q=>r.some(v=>dist(v,q)<=EPS)))
   : [1,2].some(side=>indices.every(at=>vertices[at].sides&side));
  faces.set(key,{p,n,id,owners,faceKey:id+'/'+key,kind:'transition',bottom,role:bottom?'base':cap?'cap':'side'});
 }
 if(faces.size<4)return null;
 const volume=[...faces.values()].reduce((sum,{p})=>{
  const a=sub(p[0],center);
  return sum+p.slice(2).reduce((v,q,i)=>v+dot(a,cross(sub(p[i+1],center),sub(q,center)))/6,0);
 },0);
 if(!(volume>EPS**3))return null;
 return {id,pair:owners,kind,rings,faces:[...faces.values()],volume,belts:1};
}

function ringNormal(ring){
 const o=ring[0];
 return unit(ring.slice(1,-1).reduce((n,p,i)=>add(n,cross(sub(p,o),sub(ring[i+2],o))),[0,0,0]));
}

function splitAt(polygon,signed){
 const before=[],after=[];
 for(const [i,p] of polygon.entries()){
  const q=polygon[(i+1)%polygon.length],a=signed(p),b=signed(q);
  if(a<=EPS)before.push(p);
  if(a>=-EPS)after.push(p);
  if(a< -EPS&&b>EPS||a>EPS&&b< -EPS){
   const cut=add(p,mul(sub(q,p),a/(a-b)));
   before.push(cut);
   after.push(cut);
  }
 }
 return [before,after];
}

function withBelts(solid){
 const [a,b]=solid.rings,normal=ringNormal(a),alignment=Math.abs(dot(normal,ringNormal(b)));
 if(alignment<1-EPS||solid.faces.some(f=>f.role==='side'&&f.p.length!==4))return solid;
 const centerSpan=sub(mean(b),mean(a)),depth=dot(centerSpan,normal),axis=depth<0?mul(normal,-1):normal;
 const lengths=[a,b].flatMap(r=>r.map((p,i)=>dist(p,r[(i+1)%r.length]))).sort((a,b)=>a-b);
 const middle=Math.floor(lengths.length/2),target=(lengths[middle]+lengths[Math.floor((lengths.length-1)/2)])/2;
 if(!(target>EPS)||mag(cross(centerSpan,axis))>target/2)return solid;
 // Symmetric stations are spaced near the median edge of the two openings.
 const wanted=Math.round(Math.abs(depth)/target),belts=Math.min(MAX_BELTS,wanted);
 if(belts<2)return solid;
 const pitch=Math.abs(depth)/belts;
 const faces=solid.faces.flatMap(face=>{
  if(face.role==='cap')return [face];
  const bands=[];
  let rest=face.p;
  for(let i=1;i<belts;i++){
   const [before,after]=splitAt(rest,p=>dot(sub(p,a[0]),axis)-i*pitch);
   bands.push({...face,p:before,faceKey:face.faceKey+'/belt-'+i});
   rest=after;
  }
  bands.push({...face,p:rest,faceKey:face.faceKey+'/belt-'+belts});
  return bands;
 });
 if(faces.some(f=>f.p.length<3))return solid;
 return {...solid,faces,belts,beltSpacing:pitch,beltLimit:wanted>MAX_BELTS};
}

export function makeBridgeSolid(ringA,ringB,{id='bridge',owners=[],floorY}={}){
 const rings=[ringA,ringB];
 const solid=bridgeHull(rings,rings,{id,owners,floorY,kind:'loft'});
 return solid&&withBelts(solid);
}

function sameRing(a,b){
 return a.length===b.length&&a.every(p=>b.some(q=>dist(p,q)<=EPS));
}
function diameter(ring){
 return Math.max(...ring.flatMap((p,i)=>ring.slice(i).map(q=>dist(p,q))));
}

function support(ring,face,floor,distance){
 const center=mean(floor),depth=dot(sub(ring[0],center),unit(face.n));
 if(!(depth>EPS))return null;
 const fraction=Math.min(.25,distance/depth);
 return ring.map(p=>add(p,mul(sub(center,p),fraction)));
}

function entersSurface(source,other){
 return source.some(({p})=>{
  let rest=p;
  for(const {p:face,n} of other){
   const signed=q=>dot(sub(q,face[0]),n),distances=rest.map(signed);
   if(!distances.some(d=>d< -EPS))return false;
   if(distances.some(d=>d>EPS))rest=splitAt(rest,signed)[0];
   if(rest.length<3)return false;
  }
  return rest.slice(1,-1).some((q,i)=>mag(cross(sub(q,rest[0]),sub(rest[i+2],rest[0])))>EPS**2);
 });
}

export function elevatedOverlap(a,b,floorA,floorB){
 const top=part=>part.y+Math.max(...part.local.faces.flatMap(f=>f.p.map(p=>p[1])));
 if(top(a)<=b.y+EPS||top(b)<=a.y+EPS)return false;
 if(planGap(floorA,floorB)>=-EPS)return false;
 const solid=(part,floor)=>[
  ...part.local.faces.map(f=>({p:world(part,f.p),n:f.n})),
  {p:floor,n:[0,-1,0]}
 ];
 const cellsA=solid(a,floorA),cellsB=solid(b,floorB);
 // With different base heights the solids cannot coincide. Overlap gives a
 // positive-area patch of one boundary strictly inside the other solid.
 return entersSurface(cellsA,cellsB)||entersSurface(cellsB,cellsA);
}

export function buildFreeBridge(parent,child){
 const link=child.link;
 if(!link||link.parent!==parent.id||link.child!==child.id)return null;
 const faceA=parent.local.faces[link.parentFace],faceB=child.local.faces[link.childFace];
 if(!faceA||!faceB)return null;
 const floorA=world(parent,parent.local.floor),floorB=world(child,child.local.floor);
 const floorY=Math.abs(parent.y-child.y)<=EPS?parent.y:undefined;
 // At a shared base level, overlapping convex footprints imply a positive
 // volume above that base. A requested panel pair can still form a transition.
 if(!link.manual&&(Number.isFinite(floorY)
  ?planGap(floorA,floorB)< -EPS
  :elevatedOverlap(parent,child,floorA,floorB)))return null;
 const opts={id:'bridge-'+parent.id+'-'+child.id,owners:[parent.id,child.id],floorY};
 if(child.dir==='top'&&!link.manual){
  // Outside the roof seat, try a complete roof module facing the upper base.
  // Both rings must be supporting faces of the loft. Otherwise a convex hull
  // would connect only part of the footprint or penetrate the parent shell.
  const center=mean(floorB),baseY=child.y;
  let best=null,score=Infinity;
  for(const [index,f] of parent.local.faces.entries()){
   if(f.n[1]<=EPS)continue;
   const ring=world(parent,f.p);
   if(ring.some(p=>p[1]>baseY+EPS)||floorB.some(p=>dot(sub(p,ring[0]),f.n)<-EPS))continue;
   const distance=dist(mean(ring),center);
   if(distance<score-EPS){best={ring,index};score=distance}
  }
  if(!best)return null;
  const solid=makeBridgeSolid(best.ring,floorB,opts);
  return solid&&{...solid,roofModule:best.index}
 }
 const a=world(parent,faceA.p),b=world(child,faceB.p);
 if(sameRing(a,b))return null;
 const loft=makeBridgeSolid(a,b,opts);
 if(loft)return loft;
 // Coplanar mismatched openings have zero span. Extend their rims inward
 // towards actual dome interiors, keeping floor vertices on the ground.
 const distance=Math.min(diameter(a),diameter(b))*.2;
 const insetA=support(a,faceA,floorA,distance),insetB=support(b,faceB,floorB,distance);
 if(!insetA||!insetB)return null;
 return bridgeHull([a.concat(insetA),b.concat(insetB)],[insetA,insetB],{...opts,kind:'inset'});
}
