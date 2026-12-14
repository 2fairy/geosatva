import {MathUtils} from 'three';
import {relief} from './terrain.js';
import {pondRadius} from './estate-pond.js';

const clamp=MathUtils.clamp,smooth=MathUtils.smoothstep;
function track(points,width){
 const lines=points.slice(1).map(([x,z],i)=>{
  const dx=points[i][0]-x,dz=points[i][1]-z;
  return {x,z,dx,dz,inv:1/Math.max(.001,dx*dx+dz*dz)};
 });
 return (x,z)=>{
  let min=Infinity;
  for(const p of lines){
   const u=x-p.x,v=z-p.z,t=clamp((u*p.dx+v*p.dz)*p.inv,0,1);
   min=Math.min(min,(u-t*p.dx)**2+(v-t*p.dz)**2);
  }
  return Math.sqrt(min)-width;
 };
}
function dimensions(model,plans){
 const [[left,right],,[back,front]]=model.bounds;
 let x0=left,x1=right,z0=back,z1=front;
 for(const p of plans??[])for(const v of p.rim){
  x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);z0=Math.min(z0,v.y);z1=Math.max(z1,v.y);
 }
 return {x0,x1,z0,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,w:(x1-x0)/2,d:(z1-z0)/2};
}
function campsite(b,entry){
 const {w,d,cx,cz}=b,placements=[],roads=[],groves=[];
 // Irregular clearings in metres. Do not pack more tents into a smaller design.
 const radius=Math.hypot(w,d),gap=Math.max(27,2*radius+8);
 const plots=[[-26,-16,.67],[27,-9,-.88],[-40,-45,.45],[-7,-44,.53],[29,-46,-.72]];
 const origin=[cx,cz],junction=[cx+14,cz+12],bend=[cx+9,cz-24];
 const samples=[];
 function path(points,width=.68){
  const curve=[points[0]];
  for(let i=1;i<points.length-1;i++){
   const a=points[i-1],b=points[i],c=points[i+1];
   // Round bends without moving either end of a shared trail.
   for(let j=0;j<=4;j++){
    const t=j/4,u=.24*(1-t)**2,v=.24*t*t;
    curve.push(b.map((n,k)=>n+(a[k]-n)*u+(c[k]-n)*v));
   }
  }
  curve.push(points.at(-1));
  roads.push(track(curve,width));
  for(let i=1;i<curve.length;i++){
   const [x,z]=curve[i-1],dx=curve[i][0]-x,dz=curve[i][1]-z,len=Math.hypot(dx,dz);
   if(len<.01)continue;
   samples.push([x+dx*.5-dz*(width+.46)/len,z+dz*.5+dx*(width+.46)/len]);
  }
 }
 path([[cx+7,61],[cx+12,cz+32],[cx+10,cz+20],junction,[cx+11,cz+5],[cx+12,cz-2],[cx+17,cz-11],bend],.83);
 path([origin,[cx+1,cz+d+3],[cx+5,cz+d+3.8],[cx+8,cz+d+6],junction]);
 for(const [dx,dz,yaw] of plots){
  const x=cx+dx,z=cz+dz;
  if(Math.max(Math.abs(x),Math.abs(z))+radius>64||Math.hypot(dx,dz)<gap||
     placements.some(p=>Math.hypot(p.cx-x,p.cz-z)<gap))continue;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const approach=entry?.userData?.approach;
  if(approach){
   const angle=entry.rotation.y,ax=Math.sin(angle),az=Math.cos(angle);
   const ex=entry.position.x+az*approach.offset,ez=entry.position.z-ax*approach.offset;
   const run=entry.children.find(o=>o.userData.path)?.userData.path.at(-1).z??2;
   const t=clamp((x-ex)*ax+(z-ez)*az,0,approach.start+run+1.5);
   if(Math.hypot(x-ex-t*ax,z-ez-t*az)<radius+2)continue;
  }
  placements.push({cx:x,cz:z,yaw,x:x-c*cx-s*cz,y:relief(x,z),z:z+s*cx-c*cz});
  const foot=[x+s*(d+3),z+c*(d+3)];
  const fork=dz<-30?bend:dx<0?[cx-11,cz+10]:junction;
  path([[x,z],foot,[(foot[0]+fork[0])/2+2,(foot[1]+fork[1])/2-2],fork]);
  if(dx<0&&dz>-30)path([fork,[cx-6,cz+d+5],[cx+1,cz+d+3]]);
 }
 function margin(x,z,p){return Math.hypot(x-p.cx,z-p.cz)-radius}
 function distance(x,z){
  let min=Infinity;
  for(const f of roads)min=Math.min(min,f(x,z));
  return min;
 }
 // Staggered screens across sight lines, keeping the foreground open.
 for(const [x,z] of [[-14,-6],[17,2],[5,-16],[-6,-24],[-24,-32],[17,-29],[-23,-46],[9,-45],[38,-26]]){
  for(let i=0;i<18;i++){
   const a=i*2.4,r=2.7*Math.sqrt(i);
   groves.push([cx+x+r*Math.cos(a),cz+z+r*Math.sin(a)]);
  }
 }
 const picnic={x:cx-w-1.15,z:cz+d+.6};
 const clearing=(x,z)=>Math.hypot(x-picnic.x+.9,z-picnic.z+1.2)-3.4;
 const lamps=[];
 for(const [x,z] of samples){
  if(clearing(x,z)<0||Math.abs(z)>55||Math.hypot(x-cx,z-cz)<radius+2||distance(x,z)<.23||
     placements.some(p=>margin(x,z,p)<1)||lamps.some(([u,v])=>Math.hypot(x-u,z-v)<7))continue;
  lamps.push([x,z]);
 }
 return {kind:'camp',placements,distance,groves,lamps,picnic,
  space(x,z){let v=Math.min(distance(x,z),clearing(x,z));for(const p of placements)v=Math.min(v,margin(x,z,p));return v},
  ground(x,z,h){
   for(const p of placements){
    const edge=margin(x,z,p);
    if(edge<2)return MathUtils.lerp(p.y,h,smooth(edge,.15,2));
   }
   return MathUtils.lerp(relief(picnic.x,picnic.z),h,smooth(clearing(x,z),-.4,.9));
  },
  blocked(x,z){
   return lamps.some(([u,v])=>(x-u)**2+(z-v)**2<.09)||placements.some(p=>{
    const u=x-p.cx,v=z-p.cz,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    return Math.abs(c*u-s*v)<w+.2&&Math.abs(s*u+c*v)<d+.2;
   });
  },
  view:[cx+5,Math.max(17,d*2.35),cz+Math.max(29,d*4.5),cx,0,cz-12]
 };
}
function residence(b){
 const {cx,cz,x1,z0,z1}=b;
 const house={x:cx-7.5,z:z0-16,y:.48},pond={x:x1+9,z:cz-4,y:-.39};
 const fence=Math.min(61,Math.max(35,Math.abs(pond.x)+13,Math.abs(house.z)+13));
 const radius=(x,z)=>pondRadius(z-pond.z,pond.x-x);
 const dock=6.5/pondRadius(0,6.5);
 const jetty=(x,z)=>Math.abs(z-pond.z)<.77&&pond.x-x>dock-2.8&&pond.x-x<dock+1.12;
 const trail=track([[cx,z1],[cx+.5,z1+1.6],[cx+3,z1+2.6],[x1+.5,z1+2.2],[x1+2,z1+.5],[x1+2.4,cz+2],[pond.x-dock-1,pond.z],
  [x1+1.5,z0-2],[cx+3,z0-5.3],[cx-.4,z0-6.2],[house.x,house.z+6]],.72);
 const drive=track([[house.x,house.z+6],[house.x-9,house.z+7],[house.x-15,house.z+13],[house.x-16,cz+6],[house.x-12,fence]],1.52);
 const distance=(x,z)=>Math.min(trail(x,z),drive(x,z));
 const lounge=(x,z)=>Math.hypot(x-pond.x+4.4,z-pond.z-9.7)-2.15;
 const manor=(x,z)=>Math.max(Math.abs(x-house.x)-9.6,Math.abs(z-house.z)-5.6);
 const groves=[[pond.x+7,pond.z+7],[pond.x+8,pond.z+11],[house.x-6,house.z+11],[house.x-4,house.z+13]];
 for(let i=0;i<12;i++){
  const t=(i+1)/13;
  groves.push([pond.x-6+t*18,pond.z-13-3*Math.sin(t*7)]);
  groves.push([house.x-14,house.z+6+t*16]);
 }
 return {kind:'estate',house,pond,fence,radius,distance,groves,
  space(x,z){return Math.min(lounge(x,z),distance(x,z),manor(x,z),6*(radius(x,z)-1.04))},
  ground(x,z,h){
   if(lounge(x,z)<.6)return MathUtils.lerp(pond.y+.37,h,smooth(lounge(x,z),-.4,.6));
   const r=radius(x,z);
   if(r<1.53)return MathUtils.lerp(pond.y+clamp((r-1)*1.6,-1.2,.38),h,smooth(r,1.22,1.53));
   return MathUtils.lerp(house.y,h,smooth(manor(x,z),0,3));
  },
  deck(x,z){return jetty(x,z)?pond.y+.36:null},
  blocked(x,z){return Math.max(Math.abs(x),Math.abs(z))>fence-.5||manor(x,z)<.18||(!jetty(x,z)&&radius(x,z)<1.02)},
  view:[cx+5,Math.max(12,b.d*1.6),z1+Math.max(22,b.d*2.7),cx+5,.3,cz-5]
 };
}
export function settingPlan(kind,model,plans,entry){
 if(!model||!['estate','camp'].includes(kind))return null;
 const b=dimensions(model,plans);
 return kind==='camp'?campsite(b,entry):residence(b);
}
