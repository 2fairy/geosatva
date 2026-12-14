import {Vector3,Float32BufferAttribute} from 'three';

function cuts(solid){
 const planes=[];
 for(const end of [solid?.endAPlanes,solid?.endBPlanes,solid?.sideContacts]){
  const fitted=(end??[]).filter(p=>p.contactArea>0&&p.normal&&p.point);
  const count=new Set(fitted.map(p=>p.neighbour)).size;
  for(const p of fitted){
   const normal=new Vector3(...p.normal).normalize(),offset=normal.dot(new Vector3(...p.point));
   planes.push({normal,offset,weight:.57+Math.min(count,4)*.105});
  }
 }
 return planes;
}

// Each component describes the edge opposite one triangle vertex. Keep the
// existing triangle order so the raycaster's faceIndex still identifies a rail.
export function markJoints(mesh,members){
 if(!mesh.isMesh||mesh.geometry.attributes.jointEdges)return;
 if(mesh.geometry.index){
  const indexed=mesh.geometry;mesh.geometry=indexed.toNonIndexed();indexed.dispose();
 }
 const g=mesh.geometry,p=g.attributes.position;
 const edges=new Float32Array(p.count*3),bary=new Float32Array(p.count*3);
 const cache=new Map(),seen=new Map(),pts=[new Vector3(),new Vector3(),new Vector3()];
 for(let i=0;i<p.count;i+=3){
  const id=mesh.userData.edgeIds?.[i/3]??mesh.userData.frameIndex;
  if(!cache.has(id))cache.set(id,cuts(members.get(id)?.solid));
  const planes=cache.get(id);
  const keys=pts.map((q,k)=>{
   q.fromBufferAttribute(p,i+k);
   return q.toArray().map(v=>Math.round(v*1e6)).join(',');
  });
  const normal=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
  for(let k=0;k<3;k++){
   const j=(k+1)%3,l=(k+2)%3,a=pts[j],b=pts[l];
   // Interpolate perpendicular distances in metres for the broader
   // rebate shade. Derivatives below keep the hairline legible at zoom.
   const edge=b.clone().sub(a);
   bary[(i+k)*3+k]=pts[k].clone().sub(a).cross(edge).length()/Math.max(1e-10,edge.length());
   const key=id+':'+(keys[j]<keys[l]?keys[j]+';'+keys[l]:keys[l]+';'+keys[j]);
   const other=seen.get(key);
   if(other&&Math.abs(normal.dot(other.normal))>.999999){
    for(let n=0;n<3;n++)edges[other.at+n*3]=0;
    continue;
   }
   seen.set(key,{at:i*3+k,normal});
   let weight=.17;
   for(const {normal:n,offset,weight:w} of planes){
    if(Math.abs(n.dot(a)-offset)<1e-5&&Math.abs(n.dot(b)-offset)<1e-5)weight=Math.max(weight,w);
   }
   for(let n=0;n<3;n++)edges[(i+n)*3+k]=weight;
  }
 }
 g.setAttribute('jointEdges',new Float32BufferAttribute(edges,3));
 g.setAttribute('jointBary',new Float32BufferAttribute(bary,3));
}

export function shadeJoints(mat){
 const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'|frameJoints';
 mat.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  const varyings='varying vec3 vJointEdges, vJointBary;\n';
  shader.vertexShader=varyings+'attribute vec3 jointEdges, jointBary;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n vJointEdges=jointEdges; vJointBary=jointBary;');
  shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 px=vJointBary/max(fwidth(vJointBary),vec3(.000001));
   vec3 seam=(1.-smoothstep(vec3(.05),vec3(.95),px))*vJointEdges;
   vec3 glow=(1.-smoothstep(vec3(.6),vec3(3.2),px))*vJointEdges;
   float ink=max(seam.x,max(seam.y,seam.z));
   float rim=max(glow.x,max(glow.y,glow.z));
   vec3 fitted=smoothstep(vec3(.48),vec3(1.),vJointEdges);
   vec3 nearCut=(1.-smoothstep(vec3(0.),vec3(.040),vJointBary))*fitted;
   float node=max(nearCut.x,max(nearCut.y,nearCut.z));
   outgoingLight*=mix(vec3(1.),vec3(1.05,.75,.49),node);
   outgoingLight*=1.-.9*ink;
   outgoingLight+=vec3(.80,.41,.13)*max(0.,rim-ink);
   #include <opaque_fragment>
  `);
 };
 mat.needsUpdate=true;
}
