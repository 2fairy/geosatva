import * as T from './three-runtime.js';
import {deckTop,deckGround} from './deck.js';

export const deckDrop=deckTop-deckGround;
export function stairProfile(drop=deckDrop){
 const rises=Math.max(2,Math.ceil(drop/.15)),tread=.34;
 return {rises,rise:drop/rises,tread,run:tread*(rises-1)};
}

// Integrate a half-cosine grade at either end. The middle grade compensates
// for the eased landings, so both endpoints stay at the specified levels.
export function rampProfile(run){
 const blend=Math.min(.85,.12*run),grade=deckDrop/(run-blend);
 const ease=z=>grade*(z-blend*Math.sin(Math.PI*z/blend)/Math.PI)/2;
 const level=z=>z<blend?deckTop-ease(z):z>run-blend?deckGround+ease(run-z):deckTop-grade*(z-blend/2);
 const n=Math.max(48,Math.ceil(run/.10)),path=[];
 for(let i=0;i<=n;i++){
  const z=run*i/n;
  path.push({z,y:level(z)});
 }
 const length=path.slice(1).reduce((s,b,i)=>s+Math.hypot(b.z-path[i].z,b.y-path[i].y),0);
 return {path,grade,length};
}

export function addRamp(group,run,width,start,x,boards,beam){
 const slope=new T.Group(),angle=Math.atan2(deckDrop,run);
 slope.position.set(x,deckTop,start);slope.rotation.x=angle;group.add(slope);
 const {path,grade,length}=rampProfile(run);
 slope.userData={path,grade,length};
 // Work in the ramp's local axes. Each cross-section has one shared
 // height, including the last tapered board where it meets the ground.
 const point=(x,y,z)=>new T.Vector3(x,y-deckTop,z).applyAxisAngle(new T.Vector3(1,0,0),-angle);
 function strip(left,right,up,down,material){
  const pos=[],uv=[];
  const section=({z,y})=>{
   const high=y+up*Math.min(1,(y-deckGround)/.12,(deckTop-y)/.12);
   const low=Math.max(deckGround,y-down);
   return [point(left,high,z),point(right,high,z),point(right,low,z),point(left,low,z)];
  };
  const quad=(a,b,c,d,w,h,v=0)=>{
   for(const p of [a,b,c,a,c,d])pos.push(p.x,p.y,p.z);
   uv.push(0,v,0,v+h,w,v+h,0,v,w,v+h,w,v);
  };
  let a=section(path[0]);
  quad(a[0],a[1],a[2],a[3],down,right-left);
  for(let i=1;i<path.length;i++){
   const b=section(path[i]);
   for(let j=0;j<4;j++){
    const k=(j+1)%4;
    quad(a[j],b[j],b[k],a[k],a[j].distanceTo(a[k]),path[i].z-path[i-1].z,path[i-1].z);
   }
   a=b;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);
  mesh.castShadow=mesh.receiveShadow=true;slope.add(mesh);
 }
 const half=width/2;
 strip(-half+.055,half-.055,0,.1,boards);
 strip(-half,-half+.055,.045,.1,beam);
 strip(half-.055,half,.045,.1,beam);
}
