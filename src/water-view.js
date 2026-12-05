// Only the affected exterior panels are tinted. The frame and views stay unchanged.
import * as T from 'three';
export function waterOverlay(m){
 const group=new T.Group(),flat=new Set(m.drainage?.flatFaces),basin=new Set(m.drainage?.basinFaces);
 const flatFill=[],basinFill=[];
 for(const {p,faceKey} of m.faces){
  const pts=basin.has(faceKey)?basinFill:flat.has(faceKey)?flatFill:null;
  if(pts)for(let i=1;i<p.length-1;i++)pts.push(...p[0],...p[i],...p[i+1]);
 }
 for(const [pts,color] of [[flatFill,0xefa844],[basinFill,0xd66d82]]){
  if(!pts.length)continue;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  const mat=new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide,transparent:true,
   opacity:.76,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  group.add(new T.Mesh(g,mat));
 }
 return group;
}
