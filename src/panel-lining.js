import {add,sub,mul,dot} from './geometry.js';

// HD6 sheets 16 and 18 give 10.3 cm for the assembled starter modules.
// Use that nominal build-up on other cells until their sections are known.
export const panelDepth=.103;
export function liningFaces(faces,depth=panelDepth,minimum=0){
 const nodes=new Map();
 const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
 for(const {p,n} of faces)for(const q of p){
  const k=key(q);
  if(!nodes.has(k))nodes.set(k,{q,sum:[0,0,0],count:0,normals:[]});
  const node=nodes.get(k);
  if(minimum){
   if(node.normals.some(v=>dot(n,v)>1-1e-8))continue;
   node.normals.push(n);
  }
  node.sum=add(node.sum,n);node.count++;
 }
 // One mitre per shared vertex. Preserve the threshold plane, and bound
 // the offset at re-entrant joints where normals may nearly cancel.
 for(const node of nodes.values()){
  const normal=mul(node.sum,1/node.count);
  const sill=Math.abs(node.q[1])<1e-6;
  if(sill)normal[1]=0;
  let shift=mul(normal,depth/Math.max(.5,dot(normal,normal)));
  // An acute ridge needs a longer bisector than the standard HD6 mitre.
  // Constrain the shift perpendicular to each face, not along the bisector.
  // A floor node can move horizontally only. Leave HD6's default unchanged.
  if(minimum){
   const planes=node.normals.map(n=>sill?[n[0],0,n[2]]:n);
   for(let i=0;i<32;i++){
    let done=true;
    for(const n of planes){
     const gap=minimum-dot(n,shift),size=dot(n,n);
     if(gap<1e-7||size<1e-8)continue;
     shift=add(shift,mul(n,gap/size));
     done=false;
    }
    if(done)break;
   }
  }
  node.point=sub(node.q,shift);
 }
 return faces.map(f=>({...f,p:f.p.map(q=>nodes.get(key(q)).point)}));
}
