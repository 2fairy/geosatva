import * as T from 'three';

// Four seamless scalar fields, shared by every finish. Generated once on
// entering the room. Mip filtering keeps the yarn and pores stable in motion.
function surfaceTile(){
 const n=512,data=new Uint8Array(n*n*4);
 let seed=3419;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
 const grid=Float32Array.from({length:n*n},random);
 function noise(x,y,k){
  const i=Math.floor(x),j=Math.floor(y),mask=k-1;
  let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
  const a=(j&mask)*n,b=((j+1)&mask)*n,l=i&mask,r=(i+1)&mask;
  return (grid[a+l]*(1-u)+grid[a+r]*u)*(1-v)+(grid[b+l]*(1-u)+grid[b+r]*u)*v;
 }
 const tau=2*Math.PI;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i/n,y=j/n,k=(j*n+i)*4;
  const u=x+.029*noise(x*8,y*8,8)+.004*noise(x*32,y*32,32);
  const grain=75*u+1.6*noise(x*4,y*4,4);
  const fiber=noise(u*256,y*16,16),nap=random();
  data[k]=133+34*noise(x*16,y*16,16)+56*fiber-57*Math.pow(.5+.5*Math.cos(tau*grain),6)+21*nap;
  const weft=Math.cos(tau*x*96),warpY=Math.cos(tau*y*96);
  data[k+1]=130+24*(weft+warpY)+44*Math.sin(tau*x*48)*Math.sin(tau*y*48)+51*nap;
  let stone=0;
  for(let f=4,w=56;f<=256;f*=2,w*=.77)stone+=w*noise(x*f,y*f,f);
  data[k+2]=128+stone+27*nap;
  data[k+3]=128+nap*244;
 }
 const t=new T.DataTexture(data,n,n);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}

// Density of fixed furniture in the room coordinate system. The filtered
// levels describe occluders at several distances, independent of the camera.
function roomDensity(root){
 const w=128,h=64,scale=16,data=new Uint8Array(w*h*w);
 const box=new T.Box3(),m=new T.Matrix4(),inv=root.matrixWorld.clone().invert();
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.material.emissive?.getHex())return;
  const g=o.geometry;
  if(!g.boundingBox)g.computeBoundingBox();
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
   m.premultiply(o.matrixWorld).premultiply(inv);
   box.copy(g.boundingBox).applyMatrix4(m);
   const {min:a,max:b}=box;
   if(Math.min(b.x-a.x,b.y-a.y,b.z-a.z)<.018)continue;
   const l=Math.max(0,Math.floor(a.x*scale+64)),r=Math.min(w,Math.ceil(b.x*scale+64));
   for(let z=Math.max(0,Math.floor(a.z*scale+64));z<Math.min(w,b.z*scale+64);z++){
    for(let y=Math.max(0,Math.floor(a.y*scale));y<Math.min(h,b.y*scale);y++){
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
 vec2 p=an.y>max(an.x,an.z)?rp.xz:an.x>an.z?rp.zy:rp.xy;
 p+=roomOffset;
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
  diffuseColor.rgb*=.78+.65*relief+.88*cloud;
 #elif defined( ROOM_WOOD )
  relief=detail.r-.5+.15*fleck;
  diffuseColor.rgb*=.89+1.04*relief+.4*cloud;
 #elif defined( ROOM_METAL )
  relief=.16*(texture2D(roomTile,p*vec2(.35,4.)).a-.5);
 #endif
 // Sample in front of the surface, never on its back. Two offset cones
 // catch nearby perpendicular walls and the underside of overhangs.
 vec3 uvw=rp/vec3(8.,4.,8.)+vec3(.5,0.,.5);
 vec3 ray=rn/vec3(8.,4.,8.);
 float density=textureLod(roomField,uvw+ray*.099,1.35).r*.52
              +textureLod(roomField,uvw+ray*.18,2.4).r*.73
              +textureLod(roomField,uvw+ray*.34,3.55).r*.85;
 float contact=1.-.41*exp(-max(0.,rp.y)*10.)*(1.-abs(rn.y));
 float roomShade=contact*max(.31,1.-density*.88);
`;
function finish(o,type,uniforms){
 const mat=o.material;
 mat.customProgramCacheKey=()=>'hd6:'+type;
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  const common='varying vec3 roomPoint; varying vec2 roomOffset; uniform mat3 roomAxis;\n';
  shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec4 roomVertex=vec4(position,1.);
   roomOffset=vec2(0.);
   #ifdef USE_INSTANCING
    roomVertex=instanceMatrix*roomVertex;
    roomOffset=instanceMatrix[3].xy*vec2(.45,.19);
   #endif
   roomPoint=roomAxis*(modelMatrix*roomVertex).xyz;`);
  shader.fragmentShader=common+'uniform sampler2D roomTile; uniform sampler3D roomField;\n#define ROOM_'+type+'\n'+shader.fragmentShader
   .replace('#include <color_fragment>',surface)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-.38*relief,.18,1.);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 gx=normalize(dFdx(-vViewPosition)),gy=normalize(dFdy(-vViewPosition));
    normal=normalize(normal-.39*(gx*dFdx(relief)+gy*dFdy(relief)));`)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    reflectedLight.indirectDiffuse*=roomShade;
    reflectedLight.indirectSpecular*=roomShade;
    reflectedLight.directDiffuse*=mix(.48,1.,roomShade);`);
 };
}

export function dressRoom(root){
 root.updateMatrixWorld(true);
 const tile=surfaceTile(),field=roomDensity(root),floors=[];
 const uniforms={roomTile:{value:tile},roomField:{value:field},roomAxis:{value:new T.Matrix3().setFromMatrix4(root.matrixWorld).transpose()}};
 root.traverse(o=>{
  if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.transparent||o.material.emissive.getHex()||o.parent.name==='Зеркало с подсветкой')return;
  const shape=o.geometry.name,group=o.parent.name;
  const fabric=shape==='Sculta · upholstery'||shape==='Sculta · table'||o.name==='Изголовье по скату';
  const stone=group==='Душевая'||group==='Антресоль'&&!fabric;
  const type=o.material.metalness>.4?'METAL':fabric?'FABRIC':stone?'STONE':'WOOD';
  o.material.roughness=type==='METAL'?.32:fabric?.92:stone?.59:.66;
  finish(o,type,uniforms);
 });
 return {
  attachFloor(scene){
   scene.traverse(o=>{
    if(o.name!=='interiorFloor'||!o.material?.isMeshStandardMaterial)return;
    const original=o.material,copy=original.clone();
    floors.push({o,original,copy});o.material=copy;finish(o,'STONE',uniforms);
   });
  },
  dispose(){
   for(const {o,original,copy} of floors){if(o.material===copy)o.material=original;copy.dispose()}
   tile.dispose();field.dispose();
  }
 };
}
