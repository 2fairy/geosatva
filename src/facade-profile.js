import {windowSection} from './window-section.js';
import * as T from './three-runtime.js';

// These strips follow the actual outer edges, never the fan triangles
// used to draw a polygon. All widths are in metres.
export function facadeProfile(faces,glassCells,material,entryCells=new Set(),flashing=[],interior=false,sections=new Map()){
 const positions=[],colors=[],cells=[];
 const seam=new T.Color(0x242a2d),lip=new T.Color(0x90979b);
 const gasket=new T.Color(0x15181c),aluminium=new T.Color(0x2b343a);
 for(const {p,n,faceKey,borders,flush,id,lapped} of faces){
  const owner=!interior&&glassCells.has(faceKey)&&!entryCells.has(faceKey)?{id,cell:faceKey}:null;
  if(!n||p.length<3)continue;
  const normal=new T.Vector3(...n),ring=p.map(q=>new T.Vector3(...q));
  const inside=ring.map((point,i)=>new T.Vector3().subVectors(ring[(i+1)%ring.length],point).normalize().cross(normal).negate());
  const corners=inside.map((dir,i)=>{
   const prev=inside[(i+ring.length-1)%ring.length];
   if(borders){
    // Intersect the two inset lines. An internal triangulation edge
    // stays in place, so it cannot produce a diagonal joint.
    const a=+borders[i],b=+borders.at(i-1),k=dir.dot(prev);
    return dir.clone().multiplyScalar(a-k*b).addScaledVector(prev,b-k*a).divideScalar(Math.max(1e-10,1-k*k));
   }
   return dir.clone().add(prev).divideScalar(Math.max(.25,1+dir.dot(prev)));
  });
  const minEdge=Math.min(...ring.map((a,i)=>a.distanceTo(ring[(i+1)%ring.length])));
  const limit=borders?Math.min(Infinity,...ring.map((p,i)=>{
   const j=(i+1)%ring.length,edge=ring[j].clone().sub(p);
   const closing=corners[i].clone().sub(corners[j]).dot(edge);
   return closing>0 ? .95*edge.lengthSq()/closing : Infinity;
  })):Infinity;
  const factor=borders?Math.min(1,limit/.009):Math.min(1,minEdge/.25);
  const inset=(width,height)=>ring.map((point,i)=>point.clone().addScaledVector(corners[i],width*factor).addScaledVector(normal,flush?.[i]?0:height*factor));
  function belt(a,b,color){
   for(let i=0;i<ring.length;i++){
    if(borders&&!borders[i])continue;
    const j=(i+1)%ring.length;
    cells.push(owner,owner);
    for(const point of [a[i],a[j],b[i],b[i],a[j],b[j]]){
     positions.push(point.x,point.y,point.z);
     colors.push(color.r,color.g,color.b);
    }
   }
  }
  if(glassCells.has(faceKey)&&!entryCells.has(faceKey)){
   const {at,front,back}=sections.get(faceKey)??windowSection({p,n});
   if(interior){
    // Close the distance between the structural opening and the weather
    // surface, including the varying stand-off of a lapped ZOME diamond.
    const heel=inset(.012,.002),rim=inset(.047,.002);
    belt(ring,heel,new T.Color(0x322c27));
    belt(heel,rim,new T.Color(0x171a1c));
    belt(rim,inset(.051,.009),new T.Color(0x3e4547));
    belt(inset(.051,.009),at(.052,-.064),new T.Color(0x24292c));
    belt(at(.052,-.064),back,gasket);
   }else{
    belt(ring,at(.035,.014),aluminium);
    belt(at(.035,.014),at(.041,.014),lip);
    belt(at(.041,.014),at(.045,.009),gasket);
    belt(at(.045,.009),at(.045,-.025),aluminium);
    belt(at(.045,-.025),front,gasket);
    belt(front,back,new T.Color(0x637779));
   }
  }else if(interior){
   belt(inset(0,-.001),inset(.0025,-.002),new T.Color(0x302a25));
  }else{
   const edge=inset(lapped?.012:.007,.003);
   belt(inset(0,.001),edge,seam);
   belt(edge,inset(lapped?.016:.0095,.001),lip);

  }
 }
 for(const ring of flashing)for(let i=2;i<ring.length;i++){
  cells.push(null);
  for(const p of [ring[0],ring[i-1],ring[i]]){
   positions.push(...p);
   colors.push(aluminium.r,aluminium.g,aluminium.b);
  }
 }
 if(!positions.length)return null;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,material);
 if(cells.some(Boolean))mesh.userData.cells=cells;
 return mesh;
}
