import {Vector2} from './three-runtime.js';
const eps=1e-7;
const next=(p,i)=>p[(i+1)%p.length];
const point=(p,t)=>p.origin.clone().addScaledVector(p.speed,t);
const length=(a,b,u)=>b.clone().sub(a).dot(u);

// Parallel offsets retain the mitre at each corner. At a re-entrant joint
// a short edge can disappear before the full overhang is reached. Stop its
// sector there and recompute the two neighbouring mitres for the next band.
export function terraceLayout(ring,width){
 let edges=ring.map((a,i)=>{
  const u=next(ring,i).clone().sub(a).normalize();
  return {a,u,n:new Vector2(u.y,-u.x),sector:i+1};
 });
 const strips=[];
 function corner(a,b){
  const k=a.u.cross(b.u);
  const speed=a.n.clone().add(b.n).divideScalar(Math.max(1e-8,1+a.n.dot(b.n)));
  const origin=Math.abs(k)<1e-8?b.a.clone():a.a.clone().addScaledVector(a.u,b.a.clone().sub(a.a).cross(b.u)/k);
  return {origin,speed};
 }
 let depth=0;
 while(edges.length>=3){
  const corners=edges.map((b,i)=>corner(edges.at(i-1),b));
  let end=width;
  const times=edges.map(({u},i)=>{
   const a=corners[i],b=next(corners,i),rate=length(a.speed,b.speed,u);
   if(rate>=-eps)return Infinity;
   const hit=-length(a.origin,b.origin,u)/rate;
   end=Math.min(end,Math.max(depth,hit));return hit;
  });
  const rim=corners.map(p=>point(p,end));
  if(end>depth+eps)edges.forEach(({sector,u},i)=>{
   const a=point(corners[i],depth),b=point(next(corners,i),depth);
   strips.push({sector,u,a,b,c:next(rim,i),d:rim[i],start:depth,end});
  });
  if(end>=width-eps)return {rim,strips};
  edges=edges.filter((_,i)=>times[i]>end+eps);depth=end;
 }
 return {rim:ring,strips:[]};
}

export function plankRows(width){
 if(width<=eps)return [];
 const step=.166,gap=.005;
 // Work in from the outside so the visible edge always lands on the rim.
 // Leave a small reveal at the wall. Split a narrow rip between both edges.
 const count=Math.max(1,Math.ceil((width-.015+gap-1e-9)/step));
 const remaining=width-(count-1)*step,split=count>1&&remaining<.06;
 let x=Math.max(0,remaining-.161);
 return Array.from({length:count},(_,i)=>{
  const start=x;
  const w=split&&(i===0||i===count-1)?(remaining+.161)/2:i===0?Math.min(.161,remaining):.161;
  x+=w+gap;
  return {start,end:start+w,row:i+1};
 });
}

export function terraceBoards(layout,width){
 const rows=plankRows(width),boards=[];
 for(const {a,b,c,d,start,end,u,sector} of layout.strips){
  const along=(x,y,t)=>x.clone().lerp(y,(t-start)/(end-start));
  for(const row of rows){
   const lo=Math.max(row.start,start),hi=Math.min(row.end,end);
   if(hi-lo<eps)continue;
   const left=along(a,d,lo),right=along(b,c,lo),outer=along(b,c,hi),inner=along(a,d,hi);
   const p=[];
   for(const [x,y,sign] of [[left,right,1],[outer,inner,-1]]){
    const l=length(x,y,u)*sign;
    if(l>.005)p.push(x.addScaledVector(u,sign*.0025),y.addScaledVector(u,-sign*.0025));
    else p.push(x.lerp(y,.5));
   }
   if(p.length>=3)boards.push({p,u,sector,row:row.row,width:hi-lo});
  }
 }
 return boards;
}
