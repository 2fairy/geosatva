import * as T from './three-runtime.js';

// Visual section in metres, measured along each panel's own normal.
export const paneDepth=.024;
export function windowSection({p,n}){
 const axis=new T.Vector3(...n),ring=p.map(q=>new T.Vector3(...q));
 const edges=ring.map((a,i)=>ring[(i+1)%ring.length].clone().sub(a));
 const dirs=edges.map(e=>axis.clone().cross(e).normalize());
 const corners=dirs.map((d,i)=>{
  const prev=dirs.at(i-1);
  return d.clone().add(prev).divideScalar(Math.max(1e-8,1+d.dot(prev)));
 });
 // Limit the mitres on narrow clipped cells before two adjacent corners cross.
 let scale=1;
 edges.forEach((e,i)=>{
  const closing=corners[i].clone().sub(corners[(i+1)%ring.length]).dot(e);
  if(closing>0)scale=Math.min(scale,.75*e.lengthSq()/(closing*.06));
  scale=Math.min(scale,e.length()/.25);
 });
 const at=(width,z)=>ring.map((q,i)=>q.clone().addScaledVector(corners[i],width*scale).addScaledVector(axis,z*scale));
 return {at,front:at(.052,-.032),back:at(.052,-.032-paneDepth)};
}

// Closed edge band and opposite windings let the renderer show only the
// near pane from either direction. A second alpha pass would darken the view.
export function* paneTriangles(front,back){
 for(let i=2;i<front.length;i++){
  yield [front[0],front[i-1],front[i]];
  yield [back[0],back[i],back[i-1]];
 }
 for(let i=0;i<front.length;i++){
  const j=(i+1)%front.length;
  yield [front[i],back[i],front[j]];
  yield [front[j],back[i],back[j]];
 }
}

export function flatUnit(points,depth){
 const axis=new T.Triangle(...points.slice(0,3)).getNormal(new T.Vector3());
 const ring=sign=>points.map(p=>p.clone().addScaledVector(axis,sign*depth/2));
 const g=new T.BufferGeometry().setFromPoints([...paneTriangles(ring(1),ring(-1))].flat());
 g.computeVertexNormals();
 return g;
}
