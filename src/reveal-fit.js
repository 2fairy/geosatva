import {fittedSheets} from './entry-sheets.js';
import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three';
import {sub,dot,cross,unit,mag,mean} from './geometry.js';
import {panelSet} from './entry-panels.js';
import {planesFor} from './entry-joinery.js';

const bounds=points=>[0,1,2].map(i=>{
 let min=Infinity,max=-Infinity;
 for(const p of points){min=Math.min(min,p[i]);max=Math.max(max,p[i])}
 return [min,max];
});
const near=(a,b)=>a.every(([lo,hi],i)=>lo<=b[i][1]&&hi>=b[i][0]);

// Infill panels stop at the fitted jambs, posts and roof members.
// Keep the common faces of the timber visible wherever it bounds a panel.
export function fitRevealPanels(entry,members,rails,fillings,subtract,clip,inside){
 const data=entry.userData,node=data.shellMeshes.find(mesh=>mesh!==data.canopyMesh);
 if(!node||!data.reveals)return;
 const local=data.cut.local;
 const stock=[];
 function include(pieces,part){
  for(const surfaces of pieces){
   const cell=surfaces.map(f=>f.map(local));
   stock.push({bounds:bounds(cell.flat()),cell,part});
  }
 }
 for(const p of members)include(p.pieces??[p.surfaces],p);
 const envelope=bounds([...data.reveals.panels,...inside.parts].flatMap(p=>p.triangles.flatMap(t=>t.points)));
 for(const r of rails){
  if(!r.solid.valid||!near(envelope,bounds(r.solid.surfaces.flat().map(local))))continue;
  include(r.solid.pieces,{rail:r.index});
 }
 for(const p of fillings){
  if(p.pieces?.length){include(p.pieces);continue}
  const points=p.surfaces.flat(),planes=planesFor(p.surfaces);
  if(planes.every(f=>points.every(v=>f(v)>=-1e-7)))include([p.surfaces]);
 }
 const profile=data.revealMaterials;
 let facets=panelSet(profile?.edge,true),positions=[];
 // Intersections subdivide the original triangles differently on each side.
 // Only manufacturing seams from the input panel outlines receive a dark strip.
 const seams=data.reveals.panels.flatMap(p=>p.edges).map(({a,b})=>{
  const start=new Vector3(...a),end=new Vector3(...b),dir=end.clone().sub(start);
  const length=dir.length();dir.normalize();
  return point=>{
   const offset=point.clone().sub(start),t=offset.dot(dir);
   return t>=-.00001&&t<=length+.00001&&offset.addScaledVector(dir,-t).lengthSq()<1e-10;
  };
 });
 let changed=false;
 // A clipping plane on a jamb can meet the same point twice, once from
 // each side of the panel. Keep those sub-micrometre remnants out of both
 // the skin and its seam generator. Otherwise a collapsed edge grows two
 // whole profile strips when the coordinates are rounded to Float32.
 function emit(kind,tri){
  const [a,b,c]=tri,ab=sub(b,a),ac=sub(c,a);
  const heightLimit=1e-6*Math.max(mag(ab),mag(ac),mag(sub(c,b)));
  if(mag(cross(ab,ac))<=heightLimit)return;
  facets.add(kind,...tri.map(p=>new Vector3(...p)));
  positions.push(...tri.flat());
 }
 // The cladding over a rail follows the exposed front and back faces of the
 // finished stock. Limit each patch to the panel footprint lost at this rail.
 function clad(part,polygon,kind){
  // The return meets the two vestibule posts. Wrap each fitted post once;
  // separate patches projected from adjacent faces leave a narrow slit.
  if(/^Тамбур · (левая|правая) стойка$/.test(part.part?.name)){
   if(part.wrapped)return;
   part.wrapped=true;
   const centre=mean(part.cell.flat());
   for(const surface of part.cell){
    const toward=sub(mean(surface),centre);
    for(let i=2;i<surface.length;i++){
     const tri=[surface[0],surface[i-1],surface[i]];
     const normal=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0]));
     if(mag(normal)<1e-10)continue;
     // Both the street-facing cap and the outward cheek are exterior.
     // The face looking into the passage carries the interior lining.
     const outward=dot(normal,toward)>=0?normal:normal.map(v=>-v);
     const interior=Math.min(outward[0]*Math.sign(centre[0]),outward[2])<-.5*mag(outward);
     if((dot(normal,toward)<0)!==interior)tri.reverse();
     emit(part.part.name+' · облицовка',tri);
    }
   }
   return;
  }
  const n=unit(cross(sub(polygon[1],polygon[0]),sub(polygon[2],polygon[0])));
  const borders=polygon.map((a,i)=>{
   const inward=cross(n,sub(polygon[(i+1)%polygon.length],a));
   return p=>dot(inward,sub(p,a));
  });
  for(const surface of part.cell){
   let patch=surface;
   for(const f of borders){patch=clip(patch,f);if(!patch.length)break}
   for(let j=2;j<patch.length;j++){
    const tri=[patch[0],patch[j-1],patch[j]],normal=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0]));
    if(mag(normal)<1e-10)continue;
    // A horizontal top on a threshold tie faces the room. Its normal
    // is perpendicular to the vertical cheek, so the cheek alone cannot
    // determine which side carries the light interior finish.
    const sillTop=data.dimensions?.porchDepth&&Math.abs(normal[1])>.999*mag(normal)&&
     patch.every(p=>Math.abs(p[1]-part.bounds[1][1])<1e-6)&&part.bounds[1][0]<1e-5;
    if(sillTop?normal[1]>0:dot(normal,n)<0)tri.reverse();
    emit(kind,tri);
   }
  }
 }
 function fit(panels,interior=false){
 for(const panel of panels)for(const {points} of panel.triangles){
  const extent=bounds(points);
  let faces=[points];
  for(const item of stock){
   if(!near(extent,item.bounds))continue;
   item.planes??=planesFor(item.cell);
   faces=faces.flatMap(face=>{
    const original=[face],pieces=subtract(original,item.planes,false);
    if(pieces[0]!==original){
     changed=true;
     if(item.part&&!interior){
      let occupied=face;
      for(const f of item.planes){occupied=clip(occupied,f);if(!occupied.length)break}
      if(occupied.length && mag(cross(sub(occupied[1],occupied[0]),sub(occupied[2],occupied[0])))>1e-10)
       clad(item,occupied,panel.kind+' · облицовка каркаса');
     }
    }
    return pieces.flat();
   });
  }
  for(const face of faces)for(let i=2;i<face.length;i++){
   const tri=[face[0],face[i-1],face[i]];
   emit(panel.kind,tri);
  }
 }
 }
 if(data.reference){
  inside.blanks=inside.parts;
  const outer=facets;
  facets=panelSet(null,true);
  fit(inside.parts,true);
  const patches=facets.parts();
  inside.parts=patches.flatMap(fittedSheets);
  inside.panels=positions.concat(inside.trim);
  positions=[];facets=outer;changed=false;
 }
 fit(data.reveals.panels);
 if(!changed)return;
 node.geometry.dispose();
 for(const child of [...node.children]){child.geometry?.dispose();node.remove(child)}
 node.geometry=new BufferGeometry();
 node.geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
 node.geometry.computeVertexNormals();
 data.reveals=facets.finish(node,null,profile?.inner,(a,b)=>seams.some(on=>on(a)&&on(b)));
 if(data.reference){
  const finish=data.reveals.panels.filter(p=>p.kind.endsWith(' · облицовка каркаса'));
  const panels=data.reveals.panels.filter(p=>!finish.includes(p)).flatMap(fittedSheets);
  data.reveals={...data.reveals,finish,panels,area:panels.reduce((s,p)=>s+p.area,0)};
 }
 return true;
}
