import {props} from './site-props.js';
import {ink} from './space-capsule.js';

// Two bypass tracks consume the existing front-grip allowance. Both
// leaves, including their pulls, remain inside the column at all times.
export const channel=.027;
const moving=new WeakMap();
const nameFor=name=>'Фасады · '+name;

export function utilityHandles(root,name){
 return root?.getObjectByName(nameFor(name))?.userData.handles??[];
}

export function setUtilityDoors(root,name,value=0){
 const doors=root?.getObjectByName(nameFor(name)),batch=moving.get(doors);
 if(!batch)return;
 const t=Number.isFinite(value)?Math.min(1,Math.max(-1,value)):0;
 if(doors.userData.amount===t)return;
 const {mesh,tracks}=batch,buffer=mesh.instanceMatrix;
 for(const [i,{x,z,u,v,sign}] of tracks.entries()){
  const amount=Math.max(0,sign*t);
  buffer.array[i*16+12]=x+amount*u;
  buffer.array[i*16+14]=z+amount*v;
 }
 buffer.needsUpdate=true;
 mesh.boundingBox=mesh.boundingSphere=null;
 doors.userData.amount=t;
}

// One Sculta instance batch for all stepped columns, including a return
// perpendicular to the main run. Handle coordinates stay at the opening.
export function utilityDoors(unit,room,niche,wood){
 const kit=props(nameFor(room.name)),tracks=[],handles=[];
 function pair(x,z,yaw,width,lo,hi){
  if(width<.11||hi-lo<.1)return;
  const c=Math.cos(yaw),s=Math.sin(yaw),w=width-.004,h=hi-lo-.004;
  const leaf=w/2+.005,travel=w-leaf,mid=(lo+hi)/2;
  const grip=Math.min(.126,h*.32),y=Math.max(lo+.08,Math.min(1.11,hi-.11));
  kit.at(x,0,z,yaw,()=>{
   for(const sign of [1,-1]){
    const home=-sign*travel/2,depth=sign>0?-.007: -.020;
    const u=home-sign*Math.min(.066,leaf*.19);
    const panel=(color,a,b,d,W,H,D)=>{
     kit.part('stem',color,a,b,d,W,H,D);
     tracks.push({sign,u:sign*c*travel,v:-sign*s*travel});
    };
    panel(wood,home,mid,depth,leaf,h,.009);
    panel(ink,u,y,depth+.005,.012,grip,.001);
    handles.push([x+c*u,y,z-s*u]);
   }
  });
 }
 const cols=[];
 for(const {box:[l,r,,front],lo,hi} of room.rows){
  const prior=cols.find(q=>q.l===l&&q.r===r&&q.front===front&&Math.abs(q.hi-lo)<.001);
  if(prior)prior.hi=hi;
  else cols.push({l,r,front,lo,hi});
 }
 for(const {l,r,front,lo,hi} of cols)pair((l+r)/2,front,0,r-l-.032,lo,hi);
 if(room.shoes){
  const [l,r,a,b]=room.shoes,s=room.side,front=s===1?r:l;
  const wrap=(u,v,lo,hi)=>pair(front,(u+v)/2,s*Math.PI/2,v-u,lo,hi);
  wrap(a+.018,b-.018,.047,.847);
  if(niche){
   wrap(a+.018,niche.start-.018,.854,1.926);
   wrap(niche.end+.018,b-.018,.854,1.926);
  }
 }
 if(!tracks.length)return;
 const doors=kit.build(),mesh=doors.children[0],matrices=mesh.instanceMatrix.array;
 for(const [i,track] of tracks.entries()){
  track.x=matrices[i*16+12];track.z=matrices[i*16+14];
 }
 mesh.userData.finish='WOOD';mesh.userData.skipDensity=true;
 doors.userData={handles,amount:0};
 moving.set(doors,{mesh,tracks});
 unit.add(doors);
}
