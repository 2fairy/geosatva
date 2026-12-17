import {props} from './site-props.js';
import {ash,ink,reed} from './space-capsule.js';
import {mid} from './space-zones.js';

// Each end shoe, its column and the underside of the header share the
// datums from the floor calculation. The shoes bound the entire footprint.
export function loftFrame(loft,modern){
 const {part,build}=props('Опоры антресоли');
 const wood=modern?ash:0xb58057,steel=modern?ink:0x433832;
 const metal=(x,y,z,w,h,d)=>part('stock',steel,x,y,z,w,h,d,0,0,0,'metal');
 for(const {box,hi} of loft.posts){
  const [x,z]=mid(box),w=box[1]-box[0],d=box[3]-box[2];
  const base=.055,head=.112,length=hi-base-head;
  metal(x,.008,z,w,.016,d);
  metal(x,(base+.016)/2,z,w-.006,base-.016,d-.006);
  part('stem',wood,x,base+length/2,z,w-.012,length,d-.012);
  metal(x,hi-head/2-.007,z,w-.006,head-.014,d-.006);
  metal(x,hi-.007,z,w,.014,d);
  for(const s of [-1,1]){
   for(const y of [hi-.038,hi-.085,.034])
    part('floret',0xb7ad94,x,y,z+s*(d/2-.002),.007,.003,.007,Math.PI/2,0,0,'metal');
   part('stem',reed,x+s*(w/2-.005),base+length/2,z,.002,length,.026);
  }
 }
 for(const {box,lo,hi} of loft.beams){
  const [x,z]=mid(box),w=box[1]-box[0],d=box[3]-box[2],h=hi-lo;
  part('stem',steel,x,(hi+lo)/2,z,w,h,d-.012,0,0,0,'metal');
  for(const s of [-1,1])part('stem',wood,x,(hi+lo)/2,z+s*(d/2-.003),w,h-.014,.006);
 }
 // The window bench runs all the way to the shell. Tie the projecting
 // end back to the existing wall post, above the seated clearance.
 for(const {from:[x,y,z],to:[u,v,w],width} of loft.extension?.braces??[]){
  const dx=u-x,dy=v-y,dz=w-z,length=Math.hypot(dx,dy,dz);
  part('stem',steel,(x+u)/2,(y+v)/2,(z+w)/2,width,length,width,
   Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz),0,'metal');
 }
 return build();
}

// Real openings between two sets of crossed strands avoid transparent
// sorting artefacts. Sculta's six-sided stock keeps the fine weave cheap.
export function ropeRail(part,posts,at,yaw,width,h,count,modern){
 const cord=modern?0xcbb48b:0xae956f,edge=modern?0x926543:0x77523c;
 const pitch=width/count,bottom=.036,top=h-.016;
 const post=.016,skin=modern?ash:0xc49158;
 const line=(profile,color,a,b,x,y,r,v=0)=>{
  const dx=x-a,dy=y-b,len=Math.hypot(dx,dy);
  if(len<.002)return;
  part(profile,color,...at((a+x)/2,(b+y)/2,v),r,len,r,0,yaw,Math.atan2(dy,dx)-Math.PI/2);
 };
 for(let i=0;i<=count;i++){
  const u=pitch*i-width/2;
  const [x,,z]=at(u,0,0),key=Math.round(x*1e5)+'/'+Math.round(z*1e5);
  if(posts.has(key))continue;
  posts.add(key);
  part('floret',skin,...at(u,top/2,0),post,top,post,0,yaw);
  part('floret',reed,...at(u,.008,0),.024,.016,.024,0,yaw);
  for(const y of [bottom,top-.017,top-.008,top+.001])
   part('rivet',edge,...at(u,y,0),.017,.008,.017,0,yaw);
 }
 for(let i=0;i<count;i++){
  const left=i*pitch-width/2,right=left+pitch;
  const sag=Math.min(.025,pitch*.047);
  const crown=x=>{
   const t=(x-left)/pitch;
   return top-4*sag*t*(1-t);
  };
  // Two laid hemp strands share the sag of the upper cord. Quarter
  // turns let the rope wind in depth as well as over and under itself.
  const n=4*Math.ceil(pitch/.21);
  for(const s of [-1,1]){
   let [x,y,z]=at(left,top+s*.005,0);
   for(let j=1;j<=n;j++){
    const u=left+pitch*j/n,t=j*Math.PI/2;
    const [a,b,c]=at(u,crown(u)+s*.005*Math.cos(t),s*.005*Math.sin(t));
    const dx=a-x,dy=b-y,dz=c-z;
    part('floret',s>0?cord:edge,(x+a)/2,(y+b)/2,(z+c)/2,.0065,Math.hypot(dx,dy,dz),.0065,
     Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz));
    x=a;y=b;z=c;
   }
  }
  line('rivet',edge,left,bottom,right,bottom,.005);
  // Clip each diagonal to both stanchions and to the bowed upper cord.
  const height=top-bottom,steps=Math.ceil((pitch+height)/.112);
  for(const direction of [-1,1])for(let j=1;j<steps;j++){
   const start=-height+(pitch+height)*j/steps;
   const u=Math.max(0,start);
   const x=t=>direction>0?left+t:right-t;
   let v=Math.min(pitch,start+height);
   for(let k=0;k<4;k++)v=Math.min(pitch,start+crown(x(v))-bottom);
   if(v>u)line('floret',cord,x(u),bottom+u-start,x(v),bottom+v-start,.0021,.0018*direction);
  }
 }
}
