import * as T from './three-runtime.js';
import {deckTop,deckGround} from './deck.js';

export const deckDrop=deckTop-deckGround;
export function stairProfile(drop=deckDrop){
 const rises=Math.max(2,Math.ceil(drop/.15)),tread=.34;
 return {rises,rise:drop/rises,tread,run:tread*(rises-1)};
}

// The last step is straight. A single ray through the centre of the door
// cannot describe the terrace under its two stringers. Split at every rim
// vertex so that each infill is a convex cut from a flat blank.
export function stairJoint(plans,cut,left,right,edge){
 const eps=1e-7;
 const fallback={crest:edge,depth:0,outlines:[]};
 const local=p=>{
  const [x,,z]=cut.local([p.x,0,p.y]);
  return [x,z];
 };
 const candidates=plans.map(plan=>plan.rim.map(local).flatMap(([x,z],i,ring)=>{
  const [u,v]=ring.at(i-1);
  if(Math.abs(x-u)<eps)return [];
  return [{left:Math.min(u,x),right:Math.max(x,u),at:t=>z+(v-z)*(t-x)/(u-x)}];
 }));
 const outward=(edges,x)=>edges.filter(line=>x>=line.left-eps&&x<=line.right+eps)
  .sort((a,b)=>b.at(x)-a.at(x))[0];
 // Only the loop at this entrance is allowed to move the stair. A second,
 // unrelated terrace farther along the ray must not extend the landing.
 const contour=candidates.find(edges=>Math.abs(outward(edges,0)?.at(0)-edge)<1e-5);
 if(!contour)return fallback;
 const breaks=[left,right,...contour.flatMap(e=>[e.left,e.right]).filter(x=>x>left&&x<right)]
  .sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>eps);
 const runs=[];
 for(let i=1;i<breaks.length;i++){
  const a=breaks[i-1],b=breaks[i],segment=outward(contour,(a+b)/2);
  if(!segment)return fallback;
  const start=segment.at(a),end=segment.at(b),slope=(end-start)/(b-a);
  const prev=runs.at(-1);
  if(prev&&Math.abs(prev.end-start)<eps&&Math.abs(prev.slope-slope)<eps){
   prev.b=b;prev.end=end;
  }else runs.push({a,b,start,end,slope});
 }
 const heights=runs.flatMap(q=>[q.start,q.end]);
 if(!heights.length)return fallback;
 const crest=Math.max(...heights),depth=crest-Math.min(...heights);
 const outlines=[];
 for(const {a,b,start,end} of runs){
  const poly=[[a,crest],[b,crest]];
  if(crest-start>eps)poly.unshift([a,start]);
  if(crest-end>eps)poly.push([b,end]);
  if(poly.length>=3)outlines.push(poly);
 }
 return {crest,depth,outlines};
}

export function stairInfill(outline,height){
 const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
 return new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false}).rotateX(-Math.PI/2);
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
