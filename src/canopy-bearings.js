import {Vector3,Triangle,Matrix3} from './three-runtime.js';
// A wall plate has to fit in the wedge bounded by the facade and soffit.
// Find the shared offset point at each roof node before mitring adjacent stock.
export function canopyBearings(roof,wall,thickness,stock){
 const radius=(stock.depth??45)/2000,halfHeight=(stock.width??95)/2000;
 const surface=triangles=>triangles.map(points=>{
  const triangle=new Triangle(...points);
  return {triangle,n:triangle.getNormal(new Vector3())};
 });
 const facets=surface(roof),facade=surface(wall),nearest=new Vector3();
 return p=>{
  const planes=[];
  for(const {triangle,n} of facets){
   if(triangle.closestPointToPoint(p,nearest).distanceToSquared(p)>1e-10)continue;
   const inward=n.clone().multiplyScalar(n.y>=0?-1:1);
   planes.push([inward,Math.hypot(radius,halfHeight)+thickness*Math.abs(n.y)]);
  }
  if(!planes.length)return null;
  const supports=facade.filter(({triangle,n})=>n.z>1e-6&&triangle.closestPointToPoint(p,nearest).distanceToSquared(p)<1e-10);
  const all=[...planes,...supports.map(({n})=>[n,radius*1.25])];
  const shift=new Vector3();
  for(let i=0;i<32;i++){
   let largest=0;
   for(const [normal,gap] of all){
    const missing=gap-normal.dot(shift);
    if(missing>1e-7){shift.addScaledVector(normal,missing);largest=Math.max(missing,largest)}
   }
   if(largest<1e-7)break;
  }
  // At a convex dome vertex clearance of one supporting facet already
  // places the point outside. Use that alternative where requiring every
  // neighbouring half-space would leave the axis above the roof.
  if(planes.every(([n])=>n.dot(shift)>=0))return p.clone().add(shift);
  let best=null;
  for(const support of supports.length?supports:[null]){
   const constraints=support?[...planes,[support.n,radius*1.25]]:planes;
   const accept=v=>{
    if(constraints.every(([n,d])=>n.dot(v)>=d-1e-6)&&(!best||v.lengthSq()<best.lengthSq()))best=v;
   };
   for(const [i,[a,d]] of constraints.entries()){
    accept(a.clone().multiplyScalar(d));
    for(let j=0;j<i;j++){
     const [b,e]=constraints[j],ab=a.dot(b),det=1-ab*ab;
     if(det<1e-10)continue;
     accept(a.clone().multiplyScalar((d-e*ab)/det).addScaledVector(b,(e-d*ab)/det));
     for(let k=0;k<j;k++){
      const [c,f]=constraints[k],matrix=new Matrix3().set(...a,...b,...c);
      if(Math.abs(matrix.determinant())<1e-7)continue;
      accept(new Vector3(d,e,f).applyMatrix3(matrix.invert()));
     }
    }
   }
  }
  return p.clone().add(best??new Vector3(0,-radius-thickness,radius));
 };
}
