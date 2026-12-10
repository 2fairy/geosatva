import {add,sub,dot,mul,mean} from './geometry.js';

// Keep positive source IDs (including gaps from removed rails). Additional
// members live in a separate range, independent of the number of cut pieces.
const cache=new WeakMap();
export function frameMembers(m){
 if(cache.has(m))return cache.get(m);
 const result=new Map(m.rails.rails.map(r=>[r.index,r]));
 const members=m.opening?.members??[],posts=m.postStudy?.posts??[];
 function attach(q,i,post){
  const index=-(i+1),surfaces=q.surfaces,points=surfaces.flat();
  if(!points.length)return;
  const [u,side,n]=q.axes??[[0,1,0],[1,0,0],[0,0,1]];
  const origin=mean(points);
  const span=axis=>{
   const t=points.map(p=>dot(sub(p,origin),axis));
   return [Math.min(...t),Math.max(...t)];
  };
  const extent=axis=>{const [a,b]=span(axis);return (b-a)*1000};
  const [lo,hi]=span(u);
  const owner=q.owner??m.parts.reduce((best,p)=>Math.hypot(p.x-origin[0],p.z-origin[2])<Math.hypot(best.x-origin[0],best.z-origin[2])?p:best).id;
  result.set(index,{index,mark:post?'С'+(i-members.length+1):'В'+(i+1),name:q.name??'Опорная стойка',owners:[owner],
   a:add(origin,mul(u,lo)),b:add(origin,mul(u,hi)),frame:{u,side,n},width:extent(side),depth:extent(n),stockLength:(hi-lo)*1000,
   volume:q.volume,solid:{valid:hi>lo&&points.every(p=>p.every(Number.isFinite)),surfaces,pieces:q.pieces??[surfaces],endAPlanes:[],endBPlanes:[]}});
 }
 members.forEach((q,i)=>attach(q,i,false));
 posts.forEach((q,i)=>attach(q,i+members.length,true));
 cache.set(m,result);return result;
}
