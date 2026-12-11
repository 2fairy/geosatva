// An interior point on a clipped triangle witnesses penetration of that
// surface into the convex solid. Touching a side or an edge is allowed.
import {otherRailIntersections} from '../src/rail-intersections.js';
import {add,sub,dot,cross,mag,mul,mean} from '../src/geometry.js';
const eps=1e-6;
function bounds(pts){return [0,1,2].map(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);}
function intersects(a,b){return a.every(([lo,hi],i)=>lo<=b[i][1]&&hi>=b[i][0]);}
function planes(piece){
 const centre=mean(piece.flat());
 return piece.flatMap(p=>{
  const a=p[0];let normal;
  for(let i=2;i<p.length;i++){
   normal=cross(sub(p[i-1],a),sub(p[i],a));
   if(mag(normal)>1e-10)break;
  }
  if(!normal||mag(normal)<=1e-10)return [];
  const n=mul(normal,(dot(normal,sub(centre,a))<0?-1:1)/mag(normal));
  return [v=>dot(n,sub(v,a))-eps];
 });
}
function inside(tri,planes){
 let ring=tri;
 for(const f of planes){
  const next=[];
  ring.forEach((a,i)=>{
   const b=ring[(i+1)%ring.length],x=f(a),y=f(b);
   if(x>=0)next.push(a);
   if((x<0)!==(y<0))next.push(add(a,mul(sub(b,a),x/(x-y))));
  });
  ring=next;
  if(ring.length<3)return false;
 }
 return ring.some((v,i)=>mag(cross(sub(v,ring[0]),sub(ring[(i+1)%ring.length],ring[0])))>1e-11);
}
export function skinCrossings(skins,bodies){
 const groups=skins.map(({name,tris})=>({name,b:bounds(tris.flat()),tris:tris.map(t=>({b:bounds(t),t}))})),result=[];
 for(const body of bodies){
  const b=bounds(body.surfaces.flat());
  for(const g of groups){
   if(!intersects(b,g.b))continue;
   if(body.pieces.some(piece=>{
    const box=bounds(piece.flat()),fs=planes(piece);
    return g.tris.some(q=>{
     if(!intersects(box,q.b)||!inside(q.t,fs))return false;
     const [a,b,c]=q.t;
     const normal=cross(sub(b,a),sub(c,a)),size=mag(normal);
     if(size<1e-12)return false;
     // Both open half-spaces adjacent to the skin must contain material.
     // This rejects common sharp edges where a nearly coplanar clipped
     // polygon survives numerical clipping but has no penetration.
     return [-1,1].every(sign=>{
      const top=q.t.map(p=>add(p,mul(normal,sign*.001/size)));
      const probe=[q.t,top,...q.t.map((p,i)=>[p,q.t[(i+1)%3],top[(i+1)%3],top[i]])];
      return otherRailIntersections([],[{valid:true,pieces:[piece],surfaces:piece},
       {valid:true,pieces:[probe],surfaces:probe}]).length>0;
     });
    });
   }))result.push([g.name,body.label]);
  }
 }
 return result;
}
