import * as T from 'three';
import {cutMesh} from './entry-cut.js';

// The coping overlaps the finish by 4 mm. The cut is a presentation
// detail: the bill of materials, bearing members and site data stay intact.
export function poolOpening(plan){
 const pool=plan.best?.pool;
 if(pool?.sunken!==true)return null;
 const {outer}=pool;
 const x=(outer[0][0]+outer[3][0])/2,z=(outer[0][1]+outer[3][1])/2;
 const inset=.004/Math.hypot((outer[1][0]+outer[2][0])/2-x,(outer[1][1]+outer[2][1])/2-z);
 return outer.map(([u,v])=>[u+(x-u)*inset,v+(z-v)*inset]);
}

function gather(attr,ids,extra){
 const n=attr.itemSize,values=new attr.array.constructor((ids.length+extra)*n);
 for(let i=0;i<ids.length;i++)for(let j=0;j<n;j++)values[i*n+j]=attr.array[ids[i]*n+j];
 return values;
}

// Each bit records one outside half-space. Triangles with a common bit
// stay intact, triangles with no bits disappear. Run the portal cutter's
// UV/colour/normal interpolation and sliver checks just along the rim.
function crop(source,ring){
 const {attributes,index}=source,pos=attributes.position;
 const mask=new Uint8Array(pos.count);
 const planes=ring.map((a,i)=>{
  const b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z;
  for(let j=0;j<pos.count;j++){
   if(dx*(pos.getZ(j)-a.z)<dz*(pos.getX(j)-a.x))mask[j]|=1<<i;
  }
  return p=>dx*(p[2]-a.z)-dz*(p[0]-a.x);
 });
 const total=index?.count??pos.count,keep=new Uint32Array(total),nearby=[];
 let count=0;
 for(let i=0;i<total;i+=3){
  const a=index?index.array[i]:i,b=index?index.array[i+1]:i+1,c=index?index.array[i+2]:i+2;
  if(mask[a]&mask[b]&mask[c]){
   keep[count++]=a;keep[count++]=b;keep[count++]=c;
  }else if(mask[a]|mask[b]|mask[c])nearby.push(a,b,c);
 }
 if(count===total)return;
 const patch=new T.BufferGeometry();
 for(const [name,attr] of Object.entries(attributes)){
  patch.setAttribute(name,new T.BufferAttribute(gather(attr,nearby,0),attr.itemSize));
 }
 const part={geometry:patch,userData:{}};
 if(nearby.length)cutMesh(part,{local:p=>p,planes,top:Infinity});
 if(part.geometry!==patch)patch.dispose();
 const trimmed=part.geometry,geometry=new T.BufferGeometry();
 const extra=trimmed.attributes.position.count,remaining=keep.subarray(0,count);
 for(const [name,attr] of Object.entries(attributes)){
  const n=attr.itemSize;
  const values=index?new attr.array.constructor((pos.count+extra)*n):gather(attr,remaining,extra);
  if(index)values.set(attr.array);
  values.set(trimmed.attributes[name].array,(index?pos.count:count)*n);
  geometry.setAttribute(name,new T.BufferAttribute(values,n,attr.normalized));
 }
 // Preserve the indexed terrain's original grid coordinates and vertex
 // numbers for surfaceHeight() and the growing meadow.
 if(index){
  const ids=new Uint32Array(count+extra);
  ids.set(remaining);
  for(let i=0;i<extra;i++)ids[count+i]=pos.count+i;
  geometry.setIndex(new T.BufferAttribute(ids,1));
 }
 if(source.parameters)geometry.parameters={...source.parameters};
 trimmed.dispose();
 return geometry;
}

function substitute(source,copy,swap){
 swap(source,copy);
 // A preset or a change of sun can retire an entire deck or landscape
 // before this room is detached. Its owner then disposes the shown copy.
 let removed=false;
 function retire(){if(!removed){removed=true;source.dispose()}}
 copy.addEventListener('dispose',retire);
 return ()=>{
  if(removed)return;
  copy.removeEventListener('dispose',retire);
  swap(copy,source);
  copy.dispose();
 };
}

function borrow(mesh,world){
 const source=mesh.geometry;
 mesh.updateWorldMatrix(true,false);
 const inverse=mesh.matrixWorld.clone().invert();
 const ring=world.map(p=>p.clone().applyMatrix4(inverse));
 const copy=crop(source,ring);
 if(!copy)return;
 copy.name=source.name;
 return substitute(source,copy,(from,to)=>{if(mesh.geometry===from)mesh.geometry=to});
}

// The near meadow grows in batches and also has compacted camera buffers.
// All of these draw the same material. Cull the whole tuft by its root
// plus blade reach, without rewriting the seeded scatter or its LOD cache.
function clearGrass(ground,world){
 const grass=ground.parent?.getObjectByName('Kasane grass');
 if(!grass?.isInstancedMesh)return;
 const {material:source,geometry}=grass,pos=geometry.attributes.position;
 let reach=0;
 for(let i=0;i<pos.count;i++)reach=Math.max(reach,Math.hypot(pos.getX(i),pos.getZ(i)));
 const center=world[0].clone().lerp(world[3],.5);
 const axis=world[3].clone().sub(center).normalize();
 const span=world[1].clone().lerp(world[2],.5).distanceTo(center);
 const origin=new T.Vector2(center.x,center.z),edge=new T.Vector4(axis.x,axis.z,span,reach);
 // One shared temporary material keeps the old programme's uniform cache
 // intact, even when two consecutive pools use different local origins.
 const material=source.clone(),base=source.customProgramCacheKey();
 material.customProgramCacheKey=()=>base+'|pool-cut';
 material.onBeforeCompile=function(shader,renderer){
  source.onBeforeCompile.call(this,shader,renderer);
  shader.uniforms.poolOrigin={value:origin};
  shader.uniforms.poolEdge={value:edge};
  shader.vertexShader='uniform vec2 poolOrigin; uniform vec4 poolEdge;\n'+shader.vertexShader
   .replace('#include <project_vertex>',`#include <project_vertex>
    #ifdef USE_INSTANCING
     vec2 stem=(modelMatrix*instanceMatrix[3]).xz-poolOrigin;
     float across=abs(dot(stem,poolEdge.xy));
     float along=abs(dot(stem,vec2(-poolEdge.y,poolEdge.x)));
     float reach=poolEdge.z+poolEdge.w*length(instanceMatrix[1].xyz);
     if(max(along,0.866025404*across+0.5*along)<reach)gl_Position=vec4(0.,0.,2.,1.);
    #endif`);
 };
 return substitute(source,material,(from,to)=>grass.traverse(o=>{if(o.material===from)o.material=to}));
}

export function poolFloor(stage,plan){
 const opening=poolOpening(plan);
 if(!opening)return;
 const world=opening.map(([x,z])=>{
  const [u,v]=plan.shell.world(x,z);
  return new T.Vector3(u,0,v);
 });
 const pieces=[];
 let deck,ground,restoreGround,restoreGrass,active=false;
 function soil(next){
  if(!active)next=null;
  if(next===ground)return;
  restoreGround?.();restoreGrass?.();
  ground=next;
  restoreGround=next&&borrow(next,world);
  restoreGrass=next&&clearGrass(next,world);
  stage.r.shadowMap.needsUpdate=true;
 }
 function show(on){
  active=on;
  const next=on?stage.deck:null;
  if(next!==deck){
   for(const restore of pieces)restore();
   pieces.length=0;deck=next;
   // The base batches are direct children. Leave the attached entrance,
   // outdoor furniture and their movable accessories entirely alone.
   for(const mesh of deck?.children??[]){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh===stage.entryPreview||mesh===stage.furniturePreview)continue;
    const restore=borrow(mesh,world);
    if(restore)pieces.push(restore);
   }
   stage.r.shadowMap.needsUpdate=true;
  }
  // The clearing may still be loading. Its refresh() calls soil() after
  // grading, so do not crop an ungraded field that it will replace.
  const clearing=stage.clearing;
  soil(clearing?.refresh&&!clearing.layout?null:clearing?.ground);
 }
 return {show,soil,dispose(){show(false)}};
}
