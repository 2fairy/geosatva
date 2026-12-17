import * as T from 'three';
import {spaceFinishes,finishPlane,finishRole,applyFinish} from './space-finishes.js';
import {wetFinish} from './space-thermal-surfaces.js';
import {roomShadows} from './room-shadows.js';

// The noise field is immutable and independent of the building and GPU.
// Keep its 1 MiB of bytes across edits. Each room still owns its sampler.
import {weave} from './room-weave.js';

let tileBytes,preparing;
export function prepareTile(create=()=>new Worker(new URL('./room-weave-worker.js',import.meta.url),{type:'module'})){
 if(tileBytes)return Promise.resolve();
 if(preparing)return preparing;
 let worker;
 try{worker=create()}catch{return Promise.resolve()}
 preparing=new Promise(resolve=>{
  function finish(data){
   worker.terminate();
   if(data instanceof Uint8Array&&data.length===512*512*4)tileBytes??=data;
   preparing=null;
   resolve();
  }
  worker.onmessage=({data})=>finish(data);
  worker.onerror=event=>{event.preventDefault();finish()};
  worker.onmessageerror=()=>finish();
 });
 return preparing;
}
function surfaceTile(){
 const n=512;
 const t=new T.DataTexture(tileBytes??=weave(n),n,n);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}

// Density of fixed furniture in the room coordinate system. The filtered
// levels describe occluders at several distances, independent of the camera.
function roomDensity(root,size){
 const w=128,h=64,data=new Uint8Array(w*h*w),sx=w/size.x,sy=h/size.y,sz=w/size.z;
 const box=new T.Box3(),m=new T.Matrix4(),inv=root.matrixWorld.clone().invert();
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.material.emissive?.getHex()||o.userData.skipDensity)return;
  const g=o.geometry;
  if(!g.boundingBox)g.computeBoundingBox();
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
   m.premultiply(o.matrixWorld).premultiply(inv);
   box.copy(g.boundingBox).applyMatrix4(m);
   const {min:a,max:b}=box;
   if(Math.min(b.x-a.x,b.y-a.y,b.z-a.z)<.018)continue;
   const l=Math.max(0,Math.floor(a.x*sx+64)),r=Math.min(w,Math.ceil(b.x*sx+64));
   if(l>=r)continue;
   for(let z=Math.max(0,Math.floor(a.z*sz+64));z<Math.min(w,b.z*sz+64);z++){
    for(let y=Math.max(0,Math.floor(a.y*sy));y<Math.min(h,b.y*sy);y++){
     const offset=(z*h+y)*w;data.fill(255,offset+l,offset+r);
    }
   }
  }
 });
 const t=new T.Data3DTexture(data,w,h,w);
 t.format=T.RedFormat;t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}

const surface=`
 #include <color_fragment>
 vec3 rp=roomPoint;
 vec3 rn=normalize(roomAxis*inverseTransformDirection(normalize(vNormal),viewMatrix));
 #ifdef DOUBLE_SIDED
  rn*=gl_FrontFacing?1.:-1.;
 #endif
 vec3 an=abs(rn);
 #ifdef ROOM_SAWN
  vec2 p=roomOffset;
 #else
  vec2 p=an.y>max(an.x,an.z)?rp.xz:an.x>an.z?rp.zy:rp.xy;
  p+=roomOffset;
 #endif
 vec4 detail=texture2D(roomTile,p*vec2(1.37,.72));
 float fleck=texture2D(roomTile,p*3.1).a-.5;
 float cloud=texture2D(roomTile,p*.56).b-.5;
 float relief=0.;
 #if defined( ROOM_FABRIC )
  float yarn=texture2D(roomTile,p*2.35).g-.5;
  float fold=texture2D(roomTile,p*vec2(.31,1.12)).r-.5;
  relief=.68*yarn+.3*fleck+.32*fold;
  diffuseColor.rgb*=.81+relief+.52*cloud;
 #elif defined( ROOM_STONE )
  relief=detail.b-.5+.39*fleck;
  diffuseColor.rgb*=.91+.43*relief+.42*cloud;
 #elif defined( ROOM_SOIL )
  float granules=texture2D(roomTile,p*1.66).a-.5;
  relief=detail.b-.5+.63*granules+.47*fleck;
  diffuseColor.rgb*=clamp(.92+relief+.75*cloud,.32,1.71);
 #elif defined( ROOM_WOOD )
  relief=detail.r-.5+.15*fleck;
  diffuseColor.rgb*=.89+1.04*relief+.4*cloud;
 #elif defined( ROOM_LAMINATE )
  relief=.07*fleck;
  diffuseColor.rgb*=.99+.095*fleck;
 #elif defined( ROOM_LEAF )
  relief=.07*fleck;
  diffuseColor.rgb*=1.+.21*cloud+.035*fleck;
 #elif defined( ROOM_METAL )
  relief=.16*(texture2D(roomTile,p*vec2(.35,4.)).a-.5);
 #endif
 // Sample in front of the surface, never on its back. Two offset cones
 // catch nearby perpendicular walls and the underside of overhangs.
 vec3 uvw=rp/roomSize+vec3(.5,0.,.5);
 vec3 ray=rn/roomSize;
 float density=textureLod(roomField,uvw+ray*.099,1.35).r*.52
              +textureLod(roomField,uvw+ray*.18,2.4).r*.73
              +textureLod(roomField,uvw+ray*.34,3.55).r*.85;
 float contact=1.-.41*exp(-max(0.,rp.y)*10.)*(1.-abs(rn.y));
 float roomShade=contact*max(.31,1.-density*.88);
`;
function finish(o,type,uniforms,dual){
 const mat=o.material;
 const sawn=type==='WOOD'&&o.geometry.userData.grainUV;
 mat.customProgramCacheKey=()=>'hd6:'+type+(dual?':joint':'')+(sawn?':sawn':'');
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  const joint=dual?'varying vec2 worldXZ; uniform vec3 roomJoint; uniform vec3 farTint;\n':'';
  const common=(sawn?'#define ROOM_SAWN\n':'')+joint+'varying vec3 roomPoint; varying vec2 roomOffset; uniform mat3 roomAxis; uniform vec3 roomOrigin; uniform vec3 roomSize;\n';
  shader.vertexShader=common+`
   #ifdef GARDEN_BATCH
    attribute vec2 gardenLocalXY;
   #endif
  `+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec4 roomVertex=vec4(position,1.);
   roomOffset=vec2(0.);
   #ifdef USE_INSTANCING
    roomVertex=instanceMatrix*roomVertex;
    #ifdef GARDEN_BATCH
     roomOffset=gardenLocalXY*vec2(.45,.19);
    #else
     roomOffset=instanceMatrix[3].xy*vec2(.45,.19);
    #endif
   #endif
   #ifdef ROOM_SAWN
    roomOffset+=uv;
   #endif
   roomPoint=roomAxis*((modelMatrix*roomVertex).xyz-roomOrigin);`)
   // Sample room density and the weave at the moving pleats, not
   // the gathered rest pose stored in the position attribute.
   .replace('#include <morphtarget_vertex>',`#include <morphtarget_vertex>
    #if defined(USE_MORPHTARGETS) && !defined(USE_INSTANCING)
     roomPoint=roomAxis*((modelMatrix*vec4(transformed,1.)).xyz-roomOrigin);
    #endif`);
  if(dual){
   Object.assign(shader.uniforms,dual);
   shader.vertexShader=shader.vertexShader.replace('roomPoint=roomAxis','worldXZ=(modelMatrix*roomVertex).xz;roomPoint=roomAxis');
  }
  shader.fragmentShader=common+'uniform sampler2D roomTile; uniform sampler3D roomField;\n#define ROOM_'+type+'\n'+shader.fragmentShader
   .replace('#include <color_fragment>',dual?surface.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(dot(roomJoint,vec3(worldXZ,1.))>0.)diffuseColor.rgb=farTint;`):surface)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-.38*relief,.18,1.);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 gx=normalize(dFdx(-vViewPosition)),gy=normalize(dFdy(-vViewPosition));
    normal=normalize(normal-.39*(gx*dFdx(relief)+gy*dFdy(relief)));`)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    reflectedLight.indirectDiffuse*=roomShade;
    reflectedLight.indirectSpecular*=roomShade;
    reflectedLight.directDiffuse*=mix(.48,1.,roomShade);`);
  roomShadows(shader);
 };
}

export function dressRoom(root){
 root.updateMatrixWorld(true);
 const size=new T.Vector3(...(root.userData.fieldSize??[8,4,8]));
 const tile=surfaceTile(),field=roomDensity(root,size),floors=[];
 const uniforms={roomOrigin:{value:new T.Vector3().setFromMatrixPosition(root.matrixWorld)},roomSize:{value:size},
  roomTile:{value:tile},roomField:{value:field},roomAxis:{value:new T.Matrix3().setFromMatrix4(root.matrixWorld).transpose()}};
 function dress(o){
  if(!o.isMesh||o.userData.polished||!o.material.isMeshStandardMaterial||o.material.transparent||o.material.emissive.getHex()||o.parent.name==='Зеркало с подсветкой')return;
  const shape=o.geometry.name,group=o.parent.name;
  const fabric=shape==='Sculta · upholstery'||shape==='Sculta · table'||o.name==='Изголовье по скату';
  const stone=group==='Душевая'||group==='Антресоль'&&!fabric;
  const type=o.userData.finish??(o.material.metalness>.4?'METAL':fabric?'FABRIC':stone?'STONE':'WOOD');
  o.material.roughness=type==='METAL'?.32:type==='SOIL'?.96:type==='FABRIC'?.92:type==='STONE'?.59:type==='LEAF'?.56:.66;
  finish(o,type,uniforms);
 }
 root.traverse(dress);
 function detachFloor(){
  for(const {o,original,copy,geometry,lit} of floors){
   if(o.material===copy)o.material=original;
   if(lit){if(o.geometry===lit)o.geometry=geometry;lit.dispose()}
   copy.dispose();
  }
  floors.length=0;
 }
 return {dress,detachFloor,
  locate(){
   root.updateWorldMatrix(true,false);
   uniforms.roomOrigin.value.setFromMatrixPosition(root.matrixWorld);
   uniforms.roomAxis.value.setFromMatrix4(root.matrixWorld).transpose();
  },
  finish(o,type){finish(o,type,uniforms)},
  // Everything borrowed from the exterior is reversible, including the
  // unlit plinth. The shader splits merged panels at the real joint plane.
  attachFloor(scene,stage,plan){
   detachFloor();
   const main=spaceFinishes(plan),annex=spaceFinishes(plan?.annex);
   const plane=finishPlane(plan);
   scene.traverse(o=>{
    const role=o.name==='interiorFloor'?'floor':finishRole(stage,o);
    if(!role||!o.material?.color)return;
    const original=o.material,geometry=o.geometry;
    const a=main?.[role],b=annex?.[role];
    if(!a&&!b&&role!=='floor'&&role!=='plinth')return;
    const fallback={wall:0xe0c49d,floor:0xb8ab9d,frame:0x454947,plinth:0xc9a780}[role];
    const {side,polygonOffset,polygonOffsetFactor,polygonOffsetUnits}=original;
    const copy=new T.MeshStandardMaterial({color:fallback,side,polygonOffset,polygonOffsetFactor,polygonOffsetUnits,
     roughness:.74,metalness:role==='frame'?.34:.01});
    const type=applyFinish(copy,a)??(role==='floor'?'STONE':role==='frame'?'METAL':'WOOD');
    const dual=plane&&a!==b?{roomJoint:{value:new T.Vector3(...plane)},farTint:{value:new T.Color(b?.color??fallback)}}:null;
    const lit=geometry.attributes.normal?null:geometry.clone();
    if(lit){lit.computeVertexNormals();o.geometry=lit}
    floors.push({o,original,copy,geometry,lit});o.material=copy;
    finish(o,type,uniforms,dual);
    wetFinish(copy,role,plan?.best?.pool);
   });
  },
  dispose(){
   detachFloor();tile.dispose();field.dispose();
  }
 };
}
