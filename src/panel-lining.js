import {add,sub,mul,dot} from './geometry.js';

// HD6 sheets 16 and 18 give 10.3 cm for the assembled starter modules.
// Use that nominal build-up on other cells until their sections are known.
export const panelDepth=.103;
export function liningFaces(faces){
 const nodes=new Map();
 const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
 for(const {p,n} of faces)for(const q of p){
  const k=key(q);
  if(!nodes.has(k))nodes.set(k,{q,sum:[0,0,0],count:0});
  const node=nodes.get(k);
  node.sum=add(node.sum,n);node.count++;
 }
 // One mitre per shared vertex. Preserve the threshold plane, and bound
 // the offset at re-entrant joints where normals may nearly cancel.
 for(const node of nodes.values()){
  const normal=mul(node.sum,1/node.count);
  if(Math.abs(node.q[1])<1e-6)normal[1]=0;
  node.point=sub(node.q,mul(normal,panelDepth/Math.max(.5,dot(normal,normal))));
 }
 return faces.map(f=>({...f,p:f.p.map(q=>nodes.get(key(q)).point)}));
}
