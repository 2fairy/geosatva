import {portalStrips} from './portal-rails.js';
import * as T from './three-runtime.js';

// Walk the real base polygon clockwise, starting on its front facade.
export function perimeter(plan){
 const {ring}=plan;
 let length=0;
 const edges=ring.map((a,i)=>{
  const b=ring[(i+1)%ring.length],start=length,size=a.distanceTo(b);
  length+=size;
  return {a,b,start,size};
 });
 function nearest(p){
  let best=Infinity,at=0;
  for(const {a,b,start,size} of edges){
   if(!size)continue;
   const t=T.MathUtils.clamp(p.clone().sub(a).dot(b.clone().sub(a))/(size*size),0,1);
   const d=a.clone().lerp(b,t).distanceToSquared(p);
   if(d<best){best=d;at=start+t*size}
  }
  return {at,best};
 }
 const bounds=new T.Box2().setFromPoints(ring);
 const origin=nearest(new T.Vector2(bounds.getCenter(new T.Vector2()).x,bounds.max.y)).at;
 function point(distance){
  const n=T.MathUtils.euclideanModulo(origin-distance,length);
  const e=edges.find(e=>e.size&&e.start+e.size>=n);
  return e.a.clone().lerp(e.b,(n-e.start)/e.size);
 }
 return {length,point,project(p){
  const {at,best}=nearest(p);
  return {position:T.MathUtils.euclideanModulo(origin-at,length)*100/length,best};
 }};
}
export function locateEntry(plans,p){
 return plans.map((plan,loop)=>({...perimeter(plan).project(p),loop})).sort((a,b)=>a.best-b.best)[0];
}

// Convex aperture in the vertical plane of the threshold. Only the near wall is cut.
export function aperture(anchor,faceted,margin=0,options={}){
 const {point,axis}=anchor;
 const local=([x,y,z])=>[(x-point.x)*axis.y-(z-point.y)*axis.x,y,(x-point.x)*axis.x+(z-point.y)*axis.y];
 const width=options.openingWidth??1.04,height=options.openingHeight??2.16;
 const half=width/2+margin,top=height+(faceted?.2:0)+margin,diagonal=height+width/2+margin*Math.SQRT2;
 const planes=[p=>p[0]+half,p=>half-p[0],p=>p[1]+.09,p=>top-p[1]];
 if(faceted)planes.push(p=>diagonal-p[0]-p[1],p=>diagonal+p[0]-p[1]);
 planes.push(p=>p[2]+1.85,p=>.85-p[2]);
 const bevel=faceted?half+top-diagonal:0;
 return {local,planes,top,half,height,bevel,lengths:[top-bevel,top-bevel,0,2*(half-bevel),Math.SQRT2*bevel,Math.SQRT2*bevel]};
}
function split(poly,plane){
 const inside=[],outside=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],u=plane(a),v=plane(b);
  (u>=0?inside:outside).push(a);
  if((u<0)!==(v<0)){
   const t=u/(u-v),q=a.map((x,j)=>x+(b[j]-x)*t);
   inside.push(q);outside.push(q);
  }
 }
 return [inside,outside];
}
// The top of a sloping facade can sit several metres behind its sill.
// Project the front-facing triangles into the framed opening, then follow
// only the connected depth interval at the threshold. This avoids clipping
// a remote shell across an internal courtyard or the opposite wall.
export function fitApertureDepth(faces,inner,outer,depth){
 const profile=outer.planes.slice(0,-2),ranges=[];
 for(const face of faces){
  if(face.bottom)continue;
  const points=face.p.map(outer.local);
  if(profile.some(f=>points.every(p=>f(p)<0)))continue;
  for(let i=1;i<points.length-1;i++){
   const [a,b,c]=[points[0],points[i],points[i+1]];
   if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=1e-10)continue;
   let polygon=[a,b,c];
   for(const f of profile)polygon=split(polygon,f)[0];
   if(polygon.length<3)continue;
   const zs=polygon.map(p=>p[2]);
   ranges.push([Math.min(...zs),Math.max(...zs)]);
  }
 }
 const spans=[];
 for(const [a,b] of ranges.sort((l,r)=>l[0]-r[0])){
  const last=spans.at(-1);
  if(last&&a<last[1]+1e-6)last[1]=Math.max(last[1],b);
  else spans.push([a,b]);
 }
 const span=spans.find(([a,b])=>a<=1e-6&&b>=-1e-6);
 if(!span)return false;
 const padding=Math.max(depth,outer.half-inner.half)+.005;
 const lo=span[0]-padding,hi=span[1]+padding;
 for(const cut of [inner,outer]){
  cut.planes.splice(-2,2,p=>p[2]-lo,p=>hi-p[2]);
  cut.depthRange=[lo,hi];
 }
 return true;
}
// The HD6 lower jamb is vertical below the starter course and slopes
// above it. Linear clipping is exact only within one of those bands.
function bands(poly,{breakHeight:h}){
 if(!(h>0)||!poly.some(p=>p[1]<h-1e-8)||!poly.some(p=>p[1]>h+1e-8))return [poly];
 return split(poly,p=>p[1]-h);
}
function cutSegments(faces,cut){
 const {planes,local}=cut,segments=[];
 for(const face of faces){
  const points=face.p.map(local);
  for(let i=1;i<points.length-1;i++){
   for(let poly of bands([points[0],points[i],points[i+1]],cut)){
    for(const plane of planes)poly=split(poly,plane)[0];
    for(let j=0;j<poly.length;j++){
     const a=poly[j],b=poly[(j+1)%poly.length];
     const side=planes.findIndex(f=>Math.abs(f(a))<1e-6&&Math.abs(f(b))<1e-6);
     if(side>=0&&Math.hypot(a[0]-b[0],a[1]-b[1])>1e-7)segments.push({a,b,side,faceKey:face.faceKey??face});
    }
   }
  }
 }
 return segments;
}
export function reveals(faces,cut){
 const segments=cutSegments(faces,cut).filter(s=>s.side!==2),{planes}=cut;
 // Reject truncated or ambiguous openings instead of leaving an unsupported doorway.
 for(let i=0;i<planes.length;i++){
  if(i===2)continue;
  const sum=segments.filter(s=>s.side===i).reduce((n,{a,b})=>n+Math.hypot(a[0]-b[0],a[1]-b[1]),0);
  const expected=cut.lengths[i]??0;
  if(Math.abs(sum-expected)>.002)return null;
 }
 return segments;
}

// The shortest altitude of a rendered triangle must exceed one micron.
// Use the positions rounded for the preview, never the nominal stock.
export function previewTriangle(triangle){
 const {a,b,c}=triangle;
 return 2*triangle.getArea()>1e-6*Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a));
}

// Keep the original buffers for moving or removing the entrance. Carry UVs, colours and pick IDs through every split.
export function cutMesh(obj,cut){
 const data=obj.userData;
 if(data.uncut){
  obj.geometry.dispose();
  obj.geometry=data.uncut.geometry;
  if(data.uncut.key)data[data.uncut.key]=data.uncut.ids;
  delete data.uncut;
 }
 if(!cut)return;
 const geometry=obj.geometry,attrs=Object.entries(geometry.attributes);
 const key=data.cells?'cells':data.edgeIds?'edgeIds':null,ids=data[key];
 const pos=geometry.attributes.position;
 const out=attrs.map(()=>[]),picked=[],affected=new Set();
 const {local,planes}=cut;
 const vertex=i=>local([pos.getX(i),pos.getY(i),pos.getZ(i)]);
 // Splits can leave two numerically different points on the same panel edge.
 // Test the actual Float32 positions before emitting either a triangle or its pick ID.
 const offsetXYZ=attrs.slice(0,attrs.findIndex(([name])=>name==='position'))
  .reduce((offset,[,a])=>offset+a.itemSize,3);
 const tri=new T.Triangle();
 const rounded=(point,v)=>point.set(Math.fround(v[offsetXYZ]),Math.fround(v[offsetXYZ+1]),Math.fround(v[offsetXYZ+2]));
 const polyOut=(poly,i)=>{
  rounded(tri.a,poly[0]);
  for(let k=1;k+1<poly.length;k++){
   rounded(tri.b,poly[k]);
   rounded(tri.c,poly[k+1]);
   if(!previewTriangle(tri))continue;
   for(const v of [poly[0],poly[k],poly[k+1]]){
    let offset=3;
    for(let n=0;n<attrs.length;n++){
     for(let j=0;j<attrs[n][1].itemSize;j++)out[n].push(v[offset++]);
    }
   }
   if(ids)picked.push(ids[i/3]);
  }
 };
 const ranges=[];
 for(let i=0;i<pos.count;i+=3){
  if(pos.getY(i)>cut.top&&pos.getY(i+1)>cut.top&&pos.getY(i+2)>cut.top)continue;
  let polygon=[vertex(i),vertex(i+1),vertex(i+2)];
  if(planes.some(f=>polygon.every(v=>f(v)<0)))continue;
  polygon.forEach((v,j)=>{for(const [,a] of attrs)for(let k=0;k<a.itemSize;k++)v.push(a.array[(i+j)*a.itemSize+k])});
  const fragments=[];
  let clipped=false;
  for(let piece of bands(polygon,cut)){
   for(const plane of planes){
    const [inside,outside]=split(piece,plane);
    if(outside.length>=3)fragments.push(outside);
    piece=inside;
    if(!piece.length)break;
   }
   if(piece.length>=3)clipped=true;
  }
  if(!clipped)continue;
  ranges.push({i,fragments});
  if(key==='edgeIds')affected.add(ids[i/3]);
 }
 if(!ranges.length)return affected;
 let start=0;
 const copy=end=>{
  attrs.forEach(([,a],n)=>{for(let k=start*a.itemSize;k<end*a.itemSize;k++)out[n].push(a.array[k])});
  if(ids)for(let j=start/3;j<end/3;j++)picked.push(ids[j]);
 };
 for(const {i,fragments} of ranges){
  copy(i);
  for(const polygon of fragments)polyOut(polygon,i);
  start=i+3;
 }
 copy(pos.count);
 data.uncut={geometry,key,ids};
 obj.geometry=new T.BufferGeometry();
 attrs.forEach(([name,a],i)=>obj.geometry.setAttribute(name,new T.Float32BufferAttribute(out[i],a.itemSize)));
 if(key)data[key]=picked;
 return affected;
}

// Form the collar from the shell itself. Each triangle contributes only the
// strip between the clear opening and the outer cut where the rails end.
export function portalGeometry(faces,inner,outer,depth){
 const cells=new Set(),strips=portalStrips(inner,split);
 for(const face of faces){
  const p=face.p.map(outer.local);
  if(outer.planes.some(plane=>p.every(q=>plane(q)<0)))continue;
  for(let i=1;i<p.length-1;i++){
   let poly=[p[0],p[i],p[i+1]];
   for(const plane of outer.planes)poly=split(poly,plane)[0];
   if(poly.length<3)continue;
   strips.collect(poly);
   // Reserve every cut cell, including those wholly inside the opening.
   cells.add(face.faceKey);
  }
 }
 if(!reveals(faces,inner)||!reveals(faces,outer))return null;
 return {cells,frame:material=>strips.build(depth,material)};
}

// Inner and outer cut contours have different breakpoints. Split at the
// union of both sets before joining them, including the HD6 sloping head.
export function revealDepth(outer,inner,cut){
 const back=cutSegments(inner,cut),points=[],seen=new Set();
 for(const {a,b,side} of cutSegments(outer,cut)){
  const axis=Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1])?0:1;
  const at=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*(t-p[axis])/(q[axis]-p[axis]));
  for(const {a:c,b:d,side:id} of back){
   if(id!==side)continue;
   const lo=Math.max(Math.min(a[axis],b[axis]),Math.min(c[axis],d[axis]));
   const hi=Math.min(Math.max(a[axis],b[axis]),Math.max(c[axis],d[axis]));
   if(hi-lo<1e-8)continue;
   const [u,v]=a[axis]<b[axis]?[lo,hi]:[hi,lo];
   const p=at(a,b,u),q=at(a,b,v),r=at(c,d,u),s=at(c,d,v);
   // Adjacent source facets may contribute the same boundary.
   const key=[p,q,r,s].map(v=>v.map(x=>Math.round(x*1e6)).join()).sort().join('/');
   if(seen.has(key))continue;
   seen.add(key);
   points.push(...r,...s,...p,...s,...q,...p);
  }
 }
 return points;
}
