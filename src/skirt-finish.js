import * as T from 'three';

const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);

// Four real, planar facets share a shallow raised point. The perimeter stays
// on the structural cassette, so adjacent panels and the roof still meet.
export function skirtFacets(face){
 if(!face.skirt||face.firstFloor||face.p.length<3)return [];
 const points=face.p;
 const width=Math.max(...points.flatMap(a=>points.map(b=>Math.hypot(b[0]-a[0],b[2]-a[2]))));
 const ys=points.map(p=>p[1]),height=Math.max(...ys)-Math.min(...ys);
 if(width<.12||height<.12)return [];
 const code=[...face.faceKey].reduce((n,ch)=>n+ch.charCodeAt(0),0);
 let centre;
 if(points.length===4&&face.kind==='skirt'){
  const [a,b,c,d]=points,u=code%2?.43:.57,v=code%3?.48:.54;
  centre=mix(mix(a,b,u),mix(d,c,u),v);
 }else centre=[0,1,2].map(i=>points.reduce((sum,p)=>sum+p[i],0)/points.length);
 const depth=Math.min(.16,Math.max(.035,height*.14),width*.18);
 const peak=centre.map((p,i)=>p+face.n[i]*depth);
 return points.map((a,i)=>[a,points[(i+1)%points.length],peak]);
}

export function skirtFinish(model,excluded=new Set(),materials=[]){
 const group=new T.Group();
 if(model.system!=='zome')return group;
 for(const face of model.faces){
  if(excluded.has(face.faceKey))continue;
  const facets=skirtFacets(face);
  if(!facets.length)continue;
  const origin=new T.Vector3(...face.p[0]);
  const along=new T.Vector3(...face.p[1]).sub(origin).normalize();
  const across=new T.Vector3(...face.n).cross(along);
  for(const [index,triangle] of facets.entries()){
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(triangle.flat(),3));
   const uv=triangle.flatMap(point=>{
    const q=new T.Vector3(...point).sub(origin);
    return [q.dot(along)*1.6,q.dot(across)*1.6];
   });
   geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geometry.computeVertexNormals();
   const mesh=new T.Mesh(geometry,materials[index]);
   mesh.name='Треугольный рельеф панели юбки';
   mesh.userData.faceKey=face.faceKey;
   mesh.receiveShadow=true;
   mesh.castShadow=true;
   group.add(mesh);
  }
 }
 return group;
}
