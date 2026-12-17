import {singleLoop} from './panel-outline.js';
import {sheet,fittedSheets} from './entry-sheets.js';
import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three';
import {panelDepth} from './panel-lining.js';
import {facadeProfile} from './facade-profile.js';

import {sub,mag,cross} from './geometry.js';

// Keep each cassette face flat. Transfer changes of depth at the wall to
// the edge return, rather than pulling the middle of a sheet into a fan.
export function referenceLining(panels,seat,returns,span,width){
 const parts=[],trim=[];
 const back=([x,y,z])=>[x,y,z-(Math.abs(z-seat)<1e-6 ? .037 : panelDepth)];
 const head=panels.find(p=>p.kind==='Добор над фрамугой');
 const raised=!!head;
 const level=raised?Math.min(...head.edges.flatMap(e=>[e.a[1],e.b[1]])):Infinity;
 // The raised head meets both sloping D sheets at the transom level.
 // Interpolate on that edge so the inside head cannot double back on itself.
 const reach=e=>Math.max(Math.abs(e.a[0]),Math.abs(e.b[0]));
 const slope=panels.find(p=>p.kind==='Д1').edges.reduce((a,b)=>reach(a)<reach(b)?a:b);
 const depthAt=y=>slope.a[2]+(slope.b[2]-slope.a[2])*(y-slope.a[1])/(slope.b[1]-slope.a[1])-panelDepth;
 const sides=new Map();
 for(const panel of panels){
  const [a,b,c]=panel.triangles[0].points;
  const ring=singleLoop(panel.edges,cross(sub(b,a),sub(c,a)));
  const inner=ring.map(back);
  if(panel===head)for(const p of inner)if(Math.abs(p[1]-level)<1e-7)p[2]=depthAt(level);
  // The inside reveal runs along the room-facing edge of the jamb.
  // Bridge from the cassette back to that plane with a separate flat strip.
  // At a raised belt the head infill already closes the upper triangle.
  if(panel.kind.startsWith('Щека фрамуги'))continue;
  const side=panel.kind.match(/^Откос ([ДЕМ])([12])/);
  if(side){
   // Allow 2 mm at the inside face of the post for the mitred tie.
   const left=side[2]==='1',clear=width/2+.002,x=left?span[0]+clear:span[1]-clear;
   const kind='Откос '+side[1]+side[2];
   if(!sides.has(kind))sides.set(kind,{kind,triangles:[]});
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;
    if([ring[i],ring[j]].some(p=>Math.abs(p[2]-seat)<1e-6))continue;
    const r=inner[i],s=inner[j];
    for(const p of [r,s])if(p[1]>level){p[1]=level;p[2]=depthAt(level)}
    parts.push(sheet('Добор '+side[1]+side[2],[r.slice(),s.slice(),[x,s[1],s[2]],[x,r[1],r[2]]]));
   }
   for(const p of inner){p[0]=x;if(p[1]>level){p[1]=level;p[2]=depthAt(level)}}
   sides.get(kind).triangles.push(...sheet(kind,inner).triangles);
  }else parts.push(sheet(panel.kind,inner));
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length,u=ring[i],v=ring[j],r=inner[i],s=inner[j];
   if(panel.kind===(raised?'Добор над фрамугой':'Над фрамугой')&&
      Math.max(u[1],v[1])<=Math.min(...ring.map(p=>p[1]))+1e-6){
    parts.push(sheet('Торец над фрамугой',[u,v,s,r]));
   }
  }
 }
 for(const side of sides.values())parts.push(...fittedSheets(side));
 // The perimeter is mitred to the neighbouring lining. Keep its exact
 // intermediate stations as a separate strip, including changes of slope.
 const ends=[];
 for(let i=0;i<returns.length;i+=18){
  const [r,s,p,q]=[0,3,6,12].map(j=>returns.slice(i+j,i+j+3));
  const a=back(p),b=back(q);
  ends.push(...a,...b,...p,...b,...q,...p);
  trim.push(...r,...s,...a,...s,...b,...a);
 }
 return {parts,trim,returns:ends};
}

const area=(a,b,c)=>mag(cross(sub(b,a),sub(c,a)))/2;
export function liningArea(points){
 let sum=0;
 for(let i=0;i<points.length;i+=9)sum+=area(points.slice(i,i+3),points.slice(i+3,i+6),points.slice(i+6,i+9));
 return sum;
}

// The interior follows each finished sheet outline, without fan diagonals.
export function cassetteProfile(panels,material){
 const faces=panels.map(panel=>{
  const [a,b,c]=panel.triangles[0].points,n=cross(sub(b,a),sub(c,a));
  return {p:panel.edges.map(e=>e.a),n:n.map(v=>v/mag(n)),borders:panel.edges.map(()=>true)};
 });
 return facadeProfile(faces,new Set(),material,new Set(),[],true);
}

// The texture runs along U. Project gravity onto the plane, using the
// same east-west reference for flat ceilings and horizontal returns.
export function veneerAxes(normal){
 const n=new Vector3().copy(normal).normalize();
 const u=Math.abs(n.y)>.985?new Vector3(1,0,0):new Vector3(0,1,0);
 u.addScaledVector(n,-n.dot(u)).normalize();
 const v=new Vector3().crossVectors(n,u).normalize();
 return [u.multiplyScalar(.8),v.multiplyScalar(.8)];
}

// Stable grain axes across all the triangles of a cut panel. The scale
// matches the plywood on the main shell, including horizontal soffits.
export function liningGeometry(points){
 const g=new BufferGeometry(),uv=[];
 const position=new Float32BufferAttribute(points,3);
 g.setAttribute('position',position);g.computeVertexNormals();
 const p=new Vector3(),n=new Vector3();
 for(let i=0;i<position.count;i+=3){
  n.fromBufferAttribute(g.attributes.normal,i);
  const [u,v]=veneerAxes(n);
  for(let j=0;j<3;j++){
   p.fromBufferAttribute(position,i+j);uv.push(p.dot(u),p.dot(v));
  }
 }
 return g.setAttribute('uv',new Float32BufferAttribute(uv,2));
}
