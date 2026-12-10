import {cross,dot,mean,sub} from './geometry.js';

// Mean values at 12% MC, kg/m³. See wood-database.com/{scots-pine,norway-spruce,european-larch}/.
export const woods={
 custom:['Своя плотность','Custom density',500],
 pine:['Сосна обыкновенная','Scots pine',550],
 spruce:['Ель европейская','Norway spruce',405],
 larch:['Лиственница европейская','European larch',575]
};
export const materialDefaults={species:'custom',density:500,from:12,to:17,kw:.25,kt:.12,kl:.006};
export function woodDensity({species='custom',density=500,from=12,kw=.25,kt=.12,kl=.006}={}){
 const base=species==='custom'?density:woods[species][2];
 // Dimensions are specified at assembly. Estimate the corresponding volume
 // at 12% using the same linear movement coefficients as the panel.
 const ratio=[kw,kt,kl].reduce((v,k)=>v*(1+k*(12-from)/100),1);
 return base*ratio*(100+from)/112;
}

// Each collision cell is closed and convex, even for a split valley.
// Fan triangulation from an interior point is independent of winding.
const cache=new WeakMap();
export function solidMeasure(faces){
 if(cache.has(faces))return cache.get(faces);
 const o=mean(faces.flat()),center=[0,0,0];
 let volume=0;
 for(const face of faces){
  const a=face[0],d=sub(a,o);
  for(let i=2;i<face.length;i++){
   const b=face[i-1],c=face[i],v=Math.abs(dot(d,cross(sub(b,o),sub(c,o))))/6;
   volume+=v;
   for(let j=0;j<3;j++)center[j]+=v*(o[j]+a[j]+b[j]+c[j])/4;
  }
 }
 const result={volume,center:center.map(x=>volume?x/volume:0)};
 cache.set(faces,result);
 return result;
}
function sum(parts,density){
 const volume=parts.reduce((s,p)=>s+p.volume,0);
 const center=[0,1,2].map(i=>volume?parts.reduce((s,p)=>s+p.center[i]*p.volume,0)/volume:0);
 return {volume,center,mass:volume*density};
}
export function timberStudy(model,material={}){
 const density=woodDensity(material);
 const rails=model.rails.rails.map(r=>sum(r.solid.valid?r.solid.pieces.map(solidMeasure):[],density));
 const posts=(model.postStudy?.posts??[]).map(p=>solidMeasure(p.surfaces));
 const members=model.opening?.members??[];
 const total=sum([...rails,...posts,...members],density);
 return {...total,density,rails,entryMass:sum(members,density).mass,postMass:sum(posts,density).mass,missing:rails.filter(r=>!r.volume).length,
  serviceMass:total.mass*(100+(material.to??17))/(100+(material.from??12))};
}

// A dimension on the drawing refers to one real, uninterrupted edge.
// Both interior angles must come from that same planar face.
export function boardEdge(faces,u){
 let best=null;
 const degrees=(a,b)=>Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))*180/Math.PI;
 for(const face of faces)for(let i=0;i<face.length;i++){
  const p=face[i],q=face[(i+1)%face.length],v=sub(q,p);
  const length=Math.abs(dot(v,u));
  if(length<1e-7 || Math.hypot(...cross(v,u))>1e-8 || length<=(best?.length??0))continue;
  const left=sub(face.at(i-1),p),right=sub(face[(i+2)%face.length],q);
  const a=degrees(v,left),b=degrees(sub(p,q),right);
  best=dot(v,u)>0?{p,q,a,b,length,face}:{p:q,q:p,a:b,b:a,length,face};
 }
 return best;
}
