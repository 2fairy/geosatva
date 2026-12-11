// Dimensions in a vertical wall plane: X follows the exterior edge, Y is the
// absolute height above finished floor. Works for either polygon winding.
import {dot,sub} from './geometry.js';

export function wallProjection(face){
 const n=face.n;
 const axis=[n[2],0,-n[0]];
 const length=Math.hypot(...axis);
 const u=axis.map(v=>v/length),start=Math.min(...face.p.map(p=>dot(p,u)));
 const a=face.p[0],x0=dot(a,u)-start;
 const origin=[a[0]-x0*u[0],0,a[2]-x0*u[2]];
 const project=p=>[dot(sub(p,origin),u),p[1]];
 return {axis:u,origin,project,outline:face.p.map(project)};
}

function clip(poly,distance){
 const out=[];
 for(const [i,a] of poly.entries()){
  const b=poly[(i+1)%poly.length],da=distance(a),db=distance(b);
  if(da>=0)out.push(a);
  if((da<0)!==(db<0))out.push(a.map((x,j)=>x+(b[j]-x)*da/(da-db)));
 }
 return out;
}

function sectionAt(poly,y){
 const xs=[];
 for(const [i,a] of poly.entries()){
  const b=poly[(i+1)%poly.length];
  if(Math.abs(y-a[1])<1e-8)xs.push(a[0]);
  if((a[1]-y)*(b[1]-y)<0)xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
 }
 return [Math.min(...xs),Math.max(...xs)];
}

function clearRectangle(poly,reserve){
 if(poly.length<3)return null;
 const ys=poly.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys);
 if(hi-lo<1e-6)return null;
 const levels=new Set([...ys,...Array.from({length:25},(_,i)=>lo+(hi-lo)*i/24)]);
 for(const y of [...levels])if(y+reserve<=hi)levels.add(y+reserve);
 const slices=[...levels].sort((a,b)=>a-b).map(y=>({y,x:sectionAt(poly,y)}));
 let best=null,area=0,fit=false;
 for(const [i,a] of slices.entries())for(let j=i+1;j<slices.length;j++){
  const b=slices[j],left=Math.max(a.x[0],b.x[0]),right=Math.min(a.x[1],b.x[1]);
  if(right-left<=1e-6)continue;
  const h=b.y-a.y,ok=h>=reserve-1e-8,size=h*(right-left);
  if((ok&&!fit)||(ok===fit&&size>area)){
   best={left,right,bottom:a.y,top:b.y};area=size;fit=ok;
  }
 }
 return best;
}

export function wallClearBox(layout,rails,reserve){
 const {outline,project}=layout;
 const winding=Math.sign(outline.reduce((sum,[x,y],i)=>{
  const [u,v]=outline[(i+1)%outline.length];return sum+x*v-y*u;
 },0));
 let free=outline;
 for(const [i,a] of outline.entries()){
  const b=outline[(i+1)%outline.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<1e-8)return null;
  const along=p=>((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length;
  const inward=p=>winding*((p[1]-a[1])*dx-(p[0]-a[0])*dy)/length;
  let inset=0,covered=0;const spans=[];
  for(const r of rails){
   const ends=[project(r.a),project(r.b)];
   if(ends.some(p=>Math.abs(inward(p))>1e-6))continue;
   const [start,end]=ends.map(along).sort((a,b)=>a-b);
   if(end<=1e-6||start>=length-1e-6)continue;
   if(!r.solid.valid||r.clashes.length)return null;
   spans.push([start,end]);
   for(const face of r.solid.surfaces)for(const p of face)inset=Math.max(inset,inward(project(p)));
  }
  for(const [start,end] of spans.sort((a,b)=>a[0]-b[0])){
   if(start>covered+1e-6)return null;
   covered=Math.max(covered,end);
  }
  if(covered<length-1e-6)return null;
  free=clip(free,p=>inward(p)-inset);
 }
 return clearRectangle(free,reserve);
}
