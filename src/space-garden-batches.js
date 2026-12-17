import * as T from 'three';

// Each run is a contiguous range in a single mesh. Its XZ footprint
// never changes. Updating the two Y limits keeps frustum and shadow
// culling current without recomputing thousands of instance bounds.
function bounds(mesh,runs){
 const {min,max}=mesh.boundingBox;
 min.y=Infinity;max.y=-Infinity;
 for(const r of runs){
  const y=r.lift?.plants.position.y??0;
  min.y=Math.min(min.y,r.low+y);
  max.y=Math.max(max.y,r.high+(r.wire?0:y));
 }
 mesh.boundingBox.getBoundingSphere(mesh.boundingSphere);
}

function move(mesh,runs,run){
 const {start,end,lift,wire}=run,mat=mesh.instanceMatrix;
 const xy=mesh.geometry.attributes.gardenLocalXY.array;
 const {plants,lines}=lift;
 // Carriers only rotate around Y. Use the original local coordinate
 // every frame so repeated trips never accumulate translation error.
 for(let i=start;i<end;i++){
  if(wire){
   mat.array[16*i+5]=lines.scale.y;
   mat.array[16*i+13]=lines.position.y+xy[2*i+1]*lines.scale.y;
  }else mat.array[16*i+13]=plants.position.y+xy[2*i+1];
 }
 // A hidden tier can move for several frames before the next upload.
 if(!mat.updateRanges.some(r=>r.start===start*16))mat.addUpdateRange(start*16,(end-start)*16);
 mat.needsUpdate=true;
 bounds(mesh,runs);
}

function combine(root,inverse,parts,retired){
 const first=parts[0].source,{geometry,material}=first;
 const count=parts.reduce((sum,p)=>sum+p.source.count,0);
 const mesh=new T.InstancedMesh(geometry,material,count);
 mesh.name=first.name;mesh.userData={...first.userData};
 mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
 mesh.boundingBox=new T.Box3();mesh.boundingSphere=new T.Sphere();
 if(parts[0].lift)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 // dressRoom normally uses instanceMatrix.xy to vary the grain. Keep
 // its tray-local phase after moving the instances into rack space.
 const xy=new T.InstancedBufferAttribute(new Float32Array(count*2),2);
 geometry.setAttribute('gardenLocalXY',xy);
 material.defines={...material.defines,GARDEN_BATCH:1};
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 const m=new T.Matrix4(),frame=new T.Matrix4(),color=new T.Color(),box=new T.Box3();
 const runs=[];
 let index=0;
 for(const {source,lift,wire} of parts){
  const start=index,y=lift?.plants.position.y??0;
  frame.multiplyMatrices(inverse,source.matrixWorld);
  const region=new T.Box3();
  for(let i=0;i<source.count;i++,index++){
   source.getMatrixAt(i,m);
   xy.setXY(index,m.elements[12],m.elements[13]);
   m.premultiply(frame);
   mesh.setMatrixAt(index,m);
   source.getColorAt(i,color);mesh.setColorAt(index,color);
   region.union(box.copy(geometry.boundingBox).applyMatrix4(m));
  }
  region.expandByScalar(.000002);
  mesh.boundingBox.union(region);
  const run={start,end:index,lift,wire,low:region.min.y-y,high:region.max.y-(wire?0:y)};
  runs.push(run);
  if(lift)(lift.updates??=[]).push(()=>move(mesh,runs,run));
  source.removeFromParent();
  retired.add(source);retired.add(source.geometry);retired.add(source.material);
 }
 bounds(mesh,runs);
 root.add(mesh);
}

export function batchGarden(root,{lifts,vines}){
 root.updateWorldMatrix(true,true);
 const inverse=root.matrixWorld.clone().invert(),bins=new Map(),retired=new Set();
 function collect(group,lift,wire=false){
  for(const source of group.children){
   if(!source.isInstancedMesh||!source.instanceColor||source.userData.kasane)continue;
   const {role,finish,skipDensity}=source.userData,m=source.material;
   // The gutter and soil have width-dependent vertices. Keep them on
   // the individual carrier together with its replaceable KASANE row.
   if(role==='cassette'||role==='substrate')continue;
   const t=lift?.t;
   // A single sphere across all leaves in the wide ring would submit
   // the far half even when looking straight at the nearest planting.
   const half=t?.level===0&&(role==='foliage'||role==='stems')?Math.floor(t.edge/3):0;
   const key=[t?.level,half,wire,source.geometry.name,role,finish,skipDensity,
    m.side,m.metalness,m.roughness,m.emissive.getHex(),source.castShadow,source.receiveShadow].join('/');
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push({source,lift,wire});
  }
 }
 for(const vine of vines)collect(vine);
 for(const lift of lifts){
  collect(lift.plants,lift);
  collect(lift.brackets,lift);
  collect(lift.lines,lift,true);
 }
 for(const parts of bins.values())if(parts.length>1)combine(root,inverse,parts,retired);
 // The first geometry/material of every batch lives on. The assembly's
 // normal disposal pass owns all resources still present in the tree.
 root.traverse(o=>{retired.delete(o.geometry);retired.delete(o.material)});
 for(const r of retired)r.dispose();
}
