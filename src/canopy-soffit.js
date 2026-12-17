import * as T from './three-runtime.js';

// The folded hood uses the same five top triangles as the drawing. Nothing
// here is counted as another sheet in the bill, cut list or load model.
const details=new WeakMap();
const V=T.Vector3;
const normal=p=>new T.Triangle(...p).getNormal(new V());
const same=(a,b)=>a.distanceToSquared(b)<1e-12;
export function retainEave(roof,facets,wall,stock,materials){
 details.set(roof,{facets,wall,width:stock.width??95,materials});
}

function clip(poly,distance){
 if(!poly.length)return [];
 let a=poly.at(-1),u=distance(a);
 const keep=[];
 for(const b of poly){
  let v=distance(b);
  if(Math.abs(v)<1e-9)v=0;
  if(u*v<0)keep.push(a.clone().lerp(b,u/(u-v)));
  if(v>=0)keep.push(b);
  a=b;u=v;
 }
 return keep;
}

// Fit against the actual facade, including changes of slope. The projection
// is along the entrance axis, so the mitres on the soffit stay continuous.
function fit(wall){
 const triangles=[];
 for(const tri of wall){
  const n=normal(tri);
  if(n.z<1e-5||tri.every(p=>p.z<-3))continue;
  const [a]=tri;
  const steps=tri.map((p,i)=>{
   const q=tri[(i+1)%3];
   return v=>(q.x-p.x)*(v.y-p.y)-(q.y-p.y)*(v.x-p.x);
  });
  const d=n.dot(a);
  triangles.push({steps,plane:p=>n.dot(p)-d});
 }
 return poly=>{
  const kept=[];
  for(const {steps,plane} of triangles){
   let p=poly;
   for(const f of steps){
    p=clip(p,f);
    if(p.length<3)break;
   }
   if(p.length<3)continue;
   p=clip(p,plane);
   if(p.length>=3)kept.push(p);
  }
  return kept;
 };
}

// Three adjacent planes meet at either front corner. The two measured
// arrises of П on sheet 65 are 1705 and 1613 mm. Derive a common normal
// offset from their taper rather than lowering every sheet independently.
function eave(section){
 const {facets,width}=section;
 const {tri:centre}=facets.find(f=>f.type==='П');
 const [a,b]=centre.slice().sort((p,q)=>q.z-p.z).slice(0,2).sort((p,q)=>p.x-q.x);
 const n=facets.filter(f=>f.tri.some(v=>same(v,a))).map(f=>normal(f.tri));
 const m=new T.Matrix3().set(...n.flatMap(v=>v.toArray()));
 const dir=new V(-1,-1,-1).applyMatrix3(m.invert()),scale=width/95;
 const ratio=dir.x>.08?.046*scale/dir.x:0;
 const delta=dir.multiplyScalar(ratio);
 // The fitted run can change independently of the shell. Near a flat
 // joint use the slope of the reference bevel instead of an ill-conditioned
 // plane intersection. Always keep the lower arris behind the drip edge.
 if(!Number.isFinite(delta.y)||-delta.y<.048*scale||-delta.y>.156*scale||
  -delta.z<.015*scale||-delta.z>.19*scale)delta.set(.046*scale,-.085*scale,-.091*scale);
 const left=a.clone().add(delta);
 const right=b.clone().add(new V(-delta.x,delta.y,delta.z));
 return {a,b,left,right};
}

function cutSlopes({facets,wall},tips){
 const {a,b,left,right}=tips,scribe=fit(wall);
 const liner=[],fascia=[],flash=[];
 function end(p,q,r,s,side){
  const band=p.clone().lerp(s,.13),stop=q.clone().lerp(r,.13);
  const lip=[p,q,stop,band],face=[band,stop,r,s];
  const direction=side?new V(side,-.18,.52):new V(0,-.24,1);
  for(const [outline,group] of [[lip,flash],[face,fascia]]){
   for(const piece of side?scribe(outline):[outline])group.push({piece,direction});
  }
 }
 end(a,b,right,left,0);
 for(const {type,tri} of facets){
  let points;
  if(type==='П'){
   const peak=tri.find(p=>!same(p,a)&&!same(p,b));
   const span=(right.x-left.x)/(b.x-a.x);
   const inner=left.clone().addScaledVector(peak.clone().sub(a),span);
   points=[inner,left,right];
  }else{
   const hand=tri.some(p=>same(p,a))?-1:1;
   const tip=hand<0?a:b,low=hand<0?left:right;
   // Continue both generators past their wall contact, then scribe.
   const behind=p=>low.clone().addScaledVector(p.clone().sub(tip),1.32);
   points=tri.map(p=>same(p,tip)?low:behind(p));
   if(type==='Н'||type==='С'){
    const tail=tri.reduce((p,q)=>p.y<q.y?p:q);
    end(tip,tail,behind(tail),low,hand);
   }
  }
  const direction=normal(tri).negate();
  for(const piece of scribe(points))liner.push({piece,direction,type});
 }
 return {liner,fascia,flash};
}

// Map the flat visible cap of the Sculta blank to each clipped triangle.
// Shared wall boundaries and the metal outer skin already close the other
// sides of the assembly. Do not copy the hidden end faces into every cut.
function skin(blank,list,name,material){
 const p=blank.attributes.position,order=[];
 for(let i=0;i<p.count;i+=3){
  if([0,1,2].some(j=>p.getY(i+j)<.49))continue;
  for(let j=i;j<i+3;j++)order.push(p.getX(j)>.1?0:p.getZ(j)<0?1:2);
 }
 if(order.length!==3)throw Error('Missing Sculta eave profile');
 const points=[],uv=[],types=new Set();
 for(const {piece,direction,type} of list){
  for(let i=2;i<piece.length;i++){
   const tri=[piece[0],piece[i-1],piece[i]];
   const triangle=new T.Triangle(...tri);
   if(triangle.getArea()<1e-10)continue;
   if(normal(tri).dot(direction)<0)tri.reverse();
   for(const j of order){
    const v=tri[j];
    points.push(v.x,v.y,v.z);
    uv.push((v.x+.18*v.y)*.71,(v.z-v.y*.55)*1.83);
   }
   if(type)types.add(type);
  }
 }
 if(!points.length)return;
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();geo.name='Sculta · canopyBlank';
 const mesh=new T.Mesh(geo,material);
 mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
 mesh.userData.slopes=[...types];mesh.userData.visual=true;
 return mesh;
}
export function attachEave(roof,part,steel){
 const section=roof&&details.get(roof);
 if(!section||roof.getObjectByName('Торец козырька'))return;
 const tips=eave(section),{liner,fascia,flash}=cutSlopes(section,tips);
 const {materials:m}=section,blank=part('canopyBlank');
 const soffit=skin(blank,liner,'Подшивка козырька',m.beam??m.frameWood??steel);
 const face=skin(blank,fascia,'Торец козырька',m.trim??steel);
 const edge=skin(blank,flash,'Капельник козырька',steel);
 blank.dispose();
 if(!soffit||!face||!edge)throw new Error('Empty HD6 canopy trim');
 face.userData.below=[tips.left.toArray(),tips.right.toArray()];
 roof.add(soffit,face,edge);
}
