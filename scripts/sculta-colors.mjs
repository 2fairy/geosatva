// OBJ drops vertex paint. Sculta can reorder or split a position when
// creating normals, so join on the actual Float32 GLB position, never on
// vertex number. Each source row is world-space x,y,z and linear r,g,b.
const key=(x,y,z)=>x+','+y+','+z;
const align=n=>Math.ceil(n/4)*4;

function colorsAtPositions(scene,view,bin,primitive,source,name,report){
 const {attributes}=primitive;
 const pos=scene.accessors[attributes.POSITION],buffer=scene.bufferViews[pos.bufferView];
 if(pos.type!=='VEC3'||pos.componentType!==5126||buffer.buffer!==0||pos.sparse||attributes.COLOR_0!=null)
  throw Error('Unsupported Sculta vertex attributes in '+name);
 const lookup=new Map();
 for(let i=0;i<source.length;i+=6){
  const k=key(source[i],source[i+1],source[i+2]);
  // Welding gives a shared position one value. Keep the first authored
  // sample in OBJ order rather than blending it with a neighbouring leaf.
  if(!lookup.has(k))lookup.set(k,i+3);
 }
 const start=bin+(buffer.byteOffset??0)+(pos.byteOffset??0),stride=buffer.byteStride??12;
 const rgb=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){
  const p=start+i*stride;
  const k=key(view.getFloat32(p,true),view.getFloat32(p+4,true),view.getFloat32(p+8,true));
  const j=lookup.get(k);
  if(j==null)throw Error('Missing KASANE colour in '+name+' at '+k);
  // glTF 2.0 §3.7.2.1 requires COLOR_0 components in [0,1] even for
  // floating-point attributes. Do not change the emissive material.
  for(let k=0;k<3;k++){
   const value=source[j+k];
   if(!Number.isFinite(value))throw Error('Non-finite KASANE colour in '+name);
   const clamped=Math.max(0,Math.min(1,value));
   if(value!==clamped)report.clampedComponents++;
   rgb[3*i+k]=clamped;
  }
 }
 return rgb;
}

// Keep the entire Sculta BIN chunk intact. Only append colour accessors and
// their data. No movement, re-indexing or changes to the PBR materials.
export function withVertexColors(glb,sources,report={}){
 if(!sources.size)return glb;
 const view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength);
 const n=view.getUint32(12,true),bin=28+n;
 if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||
  view.getUint32(8,true)!==glb.length||view.getUint32(16,true)!==0x4e4f534a||
  view.getUint32(bin-4,true)!==0x004e4942||bin+view.getUint32(bin-8,true)!==glb.length)
  throw Error('Expected a two-chunk Sculta GLB');
 const scene=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+n)));
 if(scene.buffers.length!==1||align(scene.buffers[0].byteLength)!==glb.length-bin)
  throw Error('Invalid Sculta binary buffer');
 let offset=glb.length-bin;
 const appended=[];
 report.clampedComponents=0;
 for(const {mesh,name} of scene.nodes){
  const source=sources.get(name);
  if(!source)continue;
  const primitives=scene.meshes[mesh].primitives;
  if(primitives.length!==1)throw Error('Unexpected primitive count for '+name);
  const primitive=primitives[0],colors=colorsAtPositions(scene,view,bin,primitive,source,name,report);
  const bufferView=scene.bufferViews.push({buffer:0,byteOffset:offset,byteLength:colors.byteLength,target:34962})-1;
  primitive.attributes.COLOR_0=scene.accessors.push({bufferView,componentType:5126,count:colors.length/3,type:'VEC3'})-1;
  appended.push(colors);offset+=colors.byteLength;
 }
 if(appended.length!==sources.size)throw Error('Missing Sculta KASANE layer');
 scene.buffers[0].byteLength=offset;
 const json=new TextEncoder().encode(JSON.stringify(scene)),size=align(json.length),start=28+size;
 const out=new Uint8Array(start+offset),header=new DataView(out.buffer);
 out.set(glb.subarray(0,20));out.set(json,20);out.fill(32,20+json.length,20+size);
 header.setUint32(8,out.length,true);header.setUint32(12,size,true);
 header.setUint32(start-8,offset,true);header.setUint32(start-4,0x004e4942,true);
 out.set(glb.subarray(bin),start);
 let at=glb.length-bin;
 for(const colors of appended){out.set(new Uint8Array(colors.buffer),start+at);at+=colors.byteLength}
 report.layers=appended.length;
 report.vertices=appended.reduce((s,q)=>s+q.length/3,0);
 return out;
}
