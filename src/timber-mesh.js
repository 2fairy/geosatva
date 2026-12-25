import {innerFaces,linePanel} from './timber-lining.js';
import {spaceFinishes} from './space-finishes.js';
import {textiles} from './timber-details.js';
import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {add,sub,mul,cross,unit,dot,mag,mean,dist} from './geometry.js';
import {segmentKey} from './timber-assembly.js';

const palette={
 wood:0xf3efe9, portal:0xe3d3be, base:0xc2b7ad, deck:0xeee9e2, floor:0xe9edf2, trim:0xe6d7bf,
 steel:0x435059, dark:0x293738, bronze:0x82664e, metal:0xd2d7d6, glass:0x315e71, siding:0xddd8d4, seams:0x4c575c,
 plant:0x659546, linen:0xffe6bc, furniture:0xe0c2a3, wall:0xeedbc1, door:0x596562, plaster:0xe9e5d9, guard:0x96cad3,
 water:0x529cb2, concrete:0x96948d, fabric:0x929260
};
const woodKinds=new Set(['wood','portal','base','deck','floor','trim','siding','furniture']);
const cover=new Set(['plaster','bronze','glass','metal','siding','seams','wall','door','guard']);
const blank=component('stem').attributes.position;
const cushion=component('upholstery').attributes.position;
const stock=component('stock').attributes.position;


// Face-local coordinates preserve curved window cut-outs and the concave
// cheeks. Convex solid faces from the shared mitre cutter need only a fan.
function triangles({p,n,thickness}){
 const u=unit(sub(p[1],p[0])),v=cross(n,u);
 const flat=p.map(q=>new T.Vector2(dot(u,q),dot(v,q)));
 const faces=T.ShapeUtils.triangulateShape(flat,[]).map(t=>t.map(i=>p[i]));
 if(!thickness)return faces;
 const inside=q=>sub(q,mul(n,thickness));
 const result=faces.concat(faces.map(t=>t.map(inside).reverse()));
 for(const [i,a] of p.entries()){
  const b=p[(i+1)%p.length];
  result.push([a,inside(a),inside(b)],[a,inside(b),b]);
 }
 return result;
}
function boxTriangles(a,b,side,n,width,depth,shape=blank){
 const x=sub(b,a),center=mean([a,b]),y=mul(side,width),z=mul(n,depth),faces=[];
 for(let i=0;i<shape.count;i+=3){
  const tri=[];
  for(let j=i;j<i+3;j++)tri.push(add(center,add(mul(x,shape.getX(j)),add(mul(y,shape.getY(j)),mul(z,shape.getZ(j))))));
  faces.push(tri);
 }
 return faces;
}
export function partTriangles(part){
 if(part.p)return triangles(part);
 if(part.solid)return part.solid.surfaces.flatMap(p=>p.slice(2).map((v,i)=>[p[0],p[i+1],v]));
 return boxTriangles(part.a,part.b,part.frame.side,part.frame.n,part.width,part.depth);
}

// A soft studio horizon at grazing angles. Keep the studio interior legible
// through more than one pane of glass.
function windowLight(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
  float glare = pow(1.0 - clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);
  float band = smoothstep(-0.15,0.42,ray.y);
  vec3 sky = mix(vec3(0.026,0.067,0.073),vec3(0.42,0.65,0.8),band);
  float lightbox = smoothstep(0.76,0.98,dot(ray,normalize(vec3(-0.78,0.48,0.42))));
  outgoingLight = 0.39*outgoingLight + (0.32+0.48*glare)*sky + vec3(0.37*lightbox);
  diffuseColor.a = mix(diffuseColor.a,0.83,glare);
  #include <opaque_fragment>
 `);
}

const decor=new Set(['furniture','linen','fabric','plant']);
export const layerOf=part=>part.service?'service_'+part.kind:part.interior&&!decor.has(part.kind)?'interior_'+part.kind:part.finish??part.kind;

// Include the very same reveals, plinth and wall faces in the placement
// sweep before the cabinet is fitted. The construction stock stays intact.
export function roomEnvelope(model){
 const inner=innerFaces(model),faces=[];
 const collect=(kind,part,tris)=>{
  for(const p of tris)faces.push({p,part});
 };
 for(const part of model.panels)linePanel(part,inner.get(part),model.levels,collect,triangles);
 return faces;
}

// Keep a single pick ID per physical piece when batching by finish. Sculta
// uses the very same ranges to keep neighbouring blanks separate on import.
export function timberMeshes(model,woodMap){
 const {style,lining,interior:purpose}=model.config;
 const finish=spaceFinishes({settings:{purpose:purpose==='family'?'home':purpose,cover:'panels',style,lining}})??{};
 const wall=finish.wall??{type:style==='timber'?'WOOD':'LAMINATE',color:style==='timber'?0xeacdac:0xece6da,roughness:.8};
 const inner=innerFaces(model);
 const swatches={
  lining:wall,
  plaster:{type:'STONE',color:palette.plaster,roughness:.93},
  door:{type:'LAMINATE',color:palette.door,roughness:.58,metalness:.1},
  floor:finish.floor??{type:'WOOD',color:style==='timber'?0xc39d76:0xd9c5ab,roughness:.71},
  plinth:finish.plinth??{type:'WOOD',color:style==='timber'?0x9e754d:0xc2aa8e,roughness:.7},
  frame:finish.frame??{type:'WOOD',color:style==='timber'?0x8e6945:0x917d69,roughness:.55},
  joint:{type:'LAMINATE',color:finish.joint??0xa89378,roughness:.8}
 };
 const group=new T.Group(),layers={},batches=new Map(),edges=new Map();
 function append(kind,part,tris){
  if(!batches.has(kind))batches.set(kind,{pos:[],uv:[],cuts:[],parts:[]});
  const {pos,uv,cuts,parts}=batches.get(kind);
  const u=part.frame?.u??(kind==='siding'?[0,1,0]:kind==='trim'?[0,0,1]:[1,0,0]);
  const v=part.frame?add(part.frame.side,part.frame.n):(kind==='siding'?[1,0,1]:[0,1,1]);
  const offset=Number(part.id.slice(1))*.317;
  for(const [a,b,c] of tris){
   if(mag(cross(sub(b,a),sub(c,a)))<1e-10)continue;
   for(const p of [a,b,c]){
    pos.push(...p);
    uv.push(dot(p,u)*.56+offset,dot(p,v)*2.5+offset);
   }
  }
  cuts.push(pos.length/3);
  parts.push(part);
 }
 for(const part of [...model.beams,...model.panels]){
  const profile=part.kind==='furniture'?stock:
   /подушка|матрас|спинка стула|спинка дивана|кресло|спинка кресла|пуф|сиденье/i.test(part.name)?cushion:null;
  append(layerOf(part),part,profile&&part.a&&!part.solid?
   boxTriangles(part.a,part.b,part.frame.side,part.frame.n,part.width,part.depth,profile):partTriangles(part));
  if(part.p)linePanel(part,inner.get(part),model.levels,append,triangles);
  if(!part.rim)continue;
  for(const [i,a] of part.p.entries()){
   const b=part.p[(i+1)%part.p.length],key=segmentKey(a,b);
   if(!edges.has(key))edges.set(key,{a,b,part,n:[0,0,0]});
   const edge=edges.get(key);
   edge.n=add(edge.n,part.n);
   if(part.kind==='glass')edge.part=part;
  }
 }
 for(const {a,b,n,part} of edges.values()){
  if(mag(n)<1e-9||dist(a,b)<1e-6)continue;
  const normal=unit(n),offset=mul(normal,.004),side=unit(cross(normal,sub(b,a)));
  const w=part.kind==='glass'?.038:part.kind==='siding'?.006:.016;
  append('seams',part,boxTriangles(add(a,offset),add(b,offset),side,normal,w,.014));
 }
 for(const [key,{pos,uv,cuts,parts}] of batches){
  const service=key.startsWith('service_'),interior=key.startsWith('interior_')||decor.has(key);
  const kind=service?key.slice(8):key.replace(/^interior_/,'');
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  geometry.userData.scultaCuts=cuts;
  const metal=['bronze','metal','steel','seams'].includes(kind),glass=kind==='glass'||kind==='guard';
  const surface=swatches[kind];
  const mat=new T.MeshStandardMaterial({color:surface?.color??textiles[model.config.style]?.[kind]??palette[kind],side:T.DoubleSide,
   map:(surface?surface.type==='WOOD':woodKinds.has(kind))&&woodMap?woodMap:null,
   roughness:surface?.roughness??(glass?.105:metal?.51:.78),metalness:surface?.metalness??(glass?.12:metal?.28:0),
   envMapIntensity:glass?1.38:.76,
   polygonOffset:key==='interior_floor'||cover.has(kind)&&kind!=='seams',polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   transparent:glass,opacity:!glass?1:kind==='guard'?.16:['lookout','garden'].includes(model.config.type)?.29:.48,depthWrite:!glass});
  if(glass){
   mat.onBeforeCompile=windowLight;
   if(parts.every(p=>p.thickness))mat.side=T.FrontSide;
  }
  const mesh=new T.Mesh(geometry,mat);
  mesh.name=key;mesh.visible=!service;
  mesh.castShadow=!glass;mesh.receiveShadow=!glass;
  mesh.userData={parts,service,interior,cover:cover.has(kind)};
  const type=surface?.type??({furniture:'WOOD',linen:'FABRIC',fabric:'FABRIC',plant:'LEAF'})[kind];
  if(type)mesh.userData.finish=type;
  if(service){
   mesh.castShadow=false;mesh.renderOrder=4;
   mat.color.setHex(kind==='water'?0x22bdda:0xde7834);
   mat.depthTest=false;mat.depthWrite=false;mat.transparent=true;mat.opacity=.91;
  }
  layers[key]=mesh;
  group.add(mesh);
 }
 group.updateMatrixWorld(true);
 return {group,layers,dispose(){
  for(const mesh of group.children){mesh.geometry.dispose();mesh.material.dispose()}
 }};
}
