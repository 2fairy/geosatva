import {props} from './site-props.js';

// Concept assembly in the room's X/Z frame, with Y up. Use Sculta stock
// for the removable casing, service face, guides and visible route sleeves.
export function serviceModel(u,extended=false){
 const {part,build}=props('Под полом · подводы и съёмный бак');
 const metal=0x485554,water=0x288eaf;
 function run(points){
  for(let i=1;i<points.length;i++){
   const [x,y,z]=points[i-1],[a,b,c]=points[i],len=Math.hypot(a-x,b-y,c-z);
   if(len<.0001)continue;
   part('stock',water,(x+a)/2,(y+b)/2,(z+c)/2,.048,.048,len+.014,-Math.asin((b-y)/len),Math.atan2(a-x,c-z));
  }
 }
 for(const lane of u.lanes)run(lane);
 const q=u.reservoir;
 if(q){
  if(!extended)run(q.connector);
  const [l,r,a,b]=q.box,axis=q.axis===0;
  const w=axis?b-a:r-l,d=axis?r-l:b-a,y=q.top-q.h/2;
  const x=(l+r)/2,z=(a+b)/2,s=q.sign*(extended?q.slide:0);
  const box=(color,u,v,k,W,H,D)=>part('stock',color,x+(axis?k:u),y+v,z+(axis?u:k),axis?D:W,H,axis?W:D);
  for(const side of [-1,1])box(metal,side*(w/2-.022),-.01,0,.044,q.h-.04,d);
  box(water,0,0,s,w-.10,q.h-.075,d-.12);
  box(metal,0,0,s+q.sign*(d/2-.04),w-.10,q.h-.02,.036);
  box(0xe4c375,0,.01,s+q.sign*(d/2-.014),w*.45,.026,.025);
  box(water,0,0,s-q.sign*(d/2-.03),.05,.05,.06);
 }
 return build();
}
