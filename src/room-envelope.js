import {liningFaces} from './panel-lining.js';
import {standingVolume} from './volume-fit.js';

// Use the same triangle fan as the displayed lining. Clip each triangle to
// a furniture footprint before taking its lowest Y, including facet crossings.
export function clip(poly,k,bound,sign){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  const u=(a[k]-bound)*sign,v=(b[k]-bound)*sign;
  if(u>=0)out.push(a);
  if((u>=0)!==(v>=0))out.push(a.map((x,j)=>j===k?bound:x+(b[j]-x)*u/(u-v)));
 }
 return out;
}

export function envelope(model,yaw=0){
 const faces=model.liningFaces??liningFaces(model.faces.filter(f=>!f.bottom)),triangles=[],floor=[];
 const shell={triangles,floor,basis:[Math.cos(yaw),Math.sin(yaw)]};
 const queries=envelopeQueries(shell),{local}=queries;
 for(const face of faces){
  const vertices=face.p.map(([x,y,z])=>{const [u,v]=local(x,z);return [u,y,v]});
  for(let i=1;i<vertices.length-1;i++){
   const p=[vertices[0],vertices[i],vertices[i+1]];
   const x=p.map(v=>v[0]),z=p.map(v=>v[2]);
   triangles.push({p,key:face.faceKey,virtual:!!face.virtual,fragment:!!face.fragment,
    l:Math.min(...x),r:Math.max(...x),a:Math.min(...z),b:Math.max(...z)});
  }
  for(const [x,y,z] of vertices)if(Math.abs(y)<1e-6&&!floor.some(([a,b])=>Math.hypot(a-x,b-z)<1e-6))floor.push([x,z]);
 }
 floor.sort(([x,z],[u,v])=>Math.atan2(z,x)-Math.atan2(v,u));
 const base=standingVolume(faces,0);
 return {...shell,...queries,area:base.area,volume:base.volume};
}

// The original basis avoids cancellation when a translated dome in a
// pair is restored after crossing the worker boundary.
export function envelopeQueries({triangles,floor,basis:[c,s]}){
 const world=(x,z)=>[x*c+z*s,z*c-x*s],local=(x,z)=>[x*c-z*s,z*c+x*s];
 function inside(x,z){
  let on=false;
  for(let i=0;i<floor.length;i++){
   const [u,v]=floor[i],[a,b]=floor[(i+1)%floor.length];
   if((v>z)!==(b>z)&&x<u+(a-u)*(z-v)/(b-v))on=!on;
  }
  return on;
 }
 function ceiling([l,r,a,b]){
  if(!inside(l,a)||!inside(r,a)||!inside(l,b)||!inside(r,b))return 0;
  let low=Infinity;
  for(const t of triangles){
   if(t.r<l||t.l>r||t.b<a||t.a>b)continue;
   const poly=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,a,1),2,b,-1);
   for(const p of poly)low=Math.min(low,p[1]);
  }
  return Number.isFinite(low)?low:0;
 }
 return {world,local,ceiling,inside};
}

// Cross section in the local frame of a convex single dome. Keep the
// triangle seams so a scribed edge meets each facet, including fan diagonals.
export function section(triangles,axis,height){
 const points=[];
 for(const {p} of triangles)for(let i=0;i<3;i++){
  const a=p[i],b=p[(i+1)%3];
  if((a[axis]<height)===(b[axis]<height))continue;
  const t=(height-a[axis])/(b[axis]-a[axis]);
  const q=a.map((v,k)=>k===axis?height:v+t*(b[k]-v));
  if(!points.some(r=>r.every((v,k)=>Math.abs(v-q[k])<1e-7)))points.push(q);
 }
 return points;
}

export function deckOutline(shell,y,front,right){
 const ring=section(shell.triangles,1,y).sort(([x,,z],[u,,v])=>Math.atan2(z,x)-Math.atan2(v,u));
 return clip(clip(ring,2,front,-1),0,right,-1);
}
