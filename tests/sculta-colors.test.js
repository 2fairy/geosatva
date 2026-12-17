import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {loadSculta} from 'sculta-3d';
import {plantTray} from '../src/space-kasane.js';
import {detailedLayers,gardenOptions,gardenReport,layer} from '../scripts/sculta-house.mjs';
import {withVertexColors} from '../scripts/sculta-colors.mjs';

function readGLB(glb){
 const view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength);
 const n=view.getUint32(12,true),bin=28+n;
 const json=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+n)));
 assert.equal(view.getUint32(8,true),glb.length);
 assert.equal(view.getUint32(bin-8,true),glb.length-bin);
 assert.equal(json.buffers[0].byteLength,glb.length-bin);
 const attribute=id=>{
  const a=json.accessors[id],b=json.bufferViews[a.bufferView];
  assert.equal(a.componentType,5126);
  assert.equal(a.type,'VEC3');
  return new Float32Array(glb.buffer,glb.byteOffset+bin+b.byteOffset+(a.byteOffset??0),a.count*3);
 };
 return {json,attribute,bin:glb.subarray(bin)};
}

function referenceColors(mesh){
 const {position,color}=mesh.geometry.attributes,result=new Map();
 const matrix=new T.Matrix4(),point=new T.Vector3();
 for(let j=0;j<mesh.count;j++){
  mesh.getMatrixAt(j,matrix);
  matrix.premultiply(mesh.matrixWorld);
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(matrix);
   const key=point.toArray().map(x=>Math.fround(Number(x.toFixed(7)))).join(',');
   if(!result.has(key))result.set(key,new Set());
   result.get(key).add([color.getX(i),color.getY(i),color.getZ(i)].map(x=>Math.max(0,Math.min(1,x))).join(','));
  }
 }
 return result;
}

test('KASANE tray foliage keeps its linear vertex colours after native Sculta export',async t=>{
 const engine=await loadSculta();
 for(const species of ['fern','bloom','fibre']){
  const group=new T.Group();
  plantTray(group,{w:.79,d:.36,h:.64,index:2,seed:23},species);
  group.position.set(1.38,2.1,-.83);group.rotation.y=.72;
  group.updateMatrixWorld(true);
  t.after(()=>group.children.forEach(o=>{o.dispose();o.geometry.dispose();o.material.dispose()}));
  assert.ok(group.children.length);
  for(const node of group.children){
   const data=layer(node),session=engine.createSession();
   try{
    session.insertAsset('plant.obj',data.bytes);
    const native=session.eval('plant = load("plant.obj") | mat("plant", color=(1,1,1), double_sided=true)',{strict:false});
    assert.equal(native.parts.plant.tris,data.triangles);
    const raw=session.exportSceneBytes('glb');
    const before=readGLB(raw);
    assert.ok(data.colors,'missing source for '+species);
    const report={};
    const after=readGLB(withVertexColors(raw,new Map([['plant',data.colors]]),report));
    assert.deepEqual(after.json.materials,before.json.materials);
    assert.deepEqual(after.bin.subarray(0,before.bin.length),before.bin);
    const {attributes:a}=after.json.meshes[0].primitives[0];
    assert.notEqual(a.COLOR_0,undefined);
    const xyz=after.attribute(a.POSITION),colors=after.attribute(a.COLOR_0);
    assert.equal(colors.length,xyz.length);
    assert.ok(colors.every(v=>v>=0&&v<=1));
    if(node.material.emissiveIntensity>1)assert.ok(report.clampedComponents>0);
    const expected=referenceColors(node),seen=new Set();
    for(let i=0;i<xyz.length;i+=3){
     const key=xyz.subarray(i,i+3).join(','),rgb=colors.subarray(i,i+3).join(',');
     assert.ok(expected.get(key)?.has(rgb),species+' '+key+' → '+rgb);
     seen.add(rgb);
    }
    assert.ok(seen.size>2,species);
   }finally{session.free()}
  }
 }
});

test('only KASANE parts get COLOR_0, even when furniture shares their material and style',async t=>{
 const group=new T.Group(),geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 geo.setAttribute('color',new T.Float32BufferAttribute([1.13,-.1,0,0,1,0,0,0,1],3));
 const mat=new T.MeshStandardMaterial({color:0x967140,vertexColors:true,side:T.DoubleSide});
 const plant=new T.Mesh(geo,mat),chair=new T.Mesh(geo,mat);
 plant.userData={kasane:'fern',finish:'LEAF'};chair.userData.finish='LEAF';
 plant.position.x=2;plant.scale.x=-1;
 group.add(plant,chair);group.updateMatrixWorld(true);
 t.after(()=>{geo.dispose();mat.dispose()});
 const buckets=detailedLayers({garden:group},{zones:{},hidden:[]});
 assert.equal(buckets.length,2);
 const session=(await loadSculta()).createSession(),paint=new Map();
 t.after(()=>session.free());
 const commands=buckets.map(({name,instances,style},i)=>{
  const data=layer(null,[],instances);
  if(data.colors)paint.set(name,data.colors);
  session.insertAsset(i+'.obj',data.bytes);
  return name+' = load("'+i+'.obj") | mat("'+name+'",'+style+')';
 });
 assert.equal(paint.size,1);
 session.eval(commands.join('\n'),{strict:false});
 const raw=session.exportSceneBytes('glb'),stats={};
 assert.equal(withVertexColors(raw,new Map()),raw);
 const before=readGLB(raw),after=readGLB(withVertexColors(raw,paint,stats));
 assert.deepEqual(stats,{layers:1,vertices:3,clampedComponents:2});
 assert.deepEqual(before.json.materials,after.json.materials);
 for(const {name,mesh} of after.json.nodes){
  const {attributes:a}=after.json.meshes[mesh].primitives[0];
  if(!paint.has(name)){assert.equal(a.COLOR_0,undefined);continue}
  const coordinates=after.attribute(a.POSITION),colors=after.attribute(a.COLOR_0);
  for(let i=0;i<coordinates.length;i+=3){
   const expected=coordinates[i+1]?[0,0,1]:coordinates[i]===1?[0,1,0]:[1,0,0];
   assert.deepEqual([...colors.subarray(i,i+3)],expected);
  }
 }
});

test('garden options preserve default filenames and report local and GLB tray poses',()=>{
 assert.deepEqual(gardenOptions(),{planting:'kasane',trellis:'auto',suffix:''});
 assert.equal(gardenOptions('bloom','single').suffix,'-planting-bloom-trellis-single');
 assert.equal(gardenOptions('kasane','off').suffix,'-trellis-off');
 assert.throws(()=>gardenOptions('unknown'),/planting/);
 assert.throws(()=>gardenOptions('fern','unknown'),/trellis/);
 const room={settings:{purpose:'garden',planting:'berry',trellis:'auto'},
  shell:{world:(x,z)=>[4+z,2-x]},best:{gantry:{
   rings:[{r:1.75,y:3.24},{r:1.1,y:4.16}],
   trays:[{index:1,edge:2,level:1,x:.35,z:-.75,w:.87,d:.41,h:.59,bottom:3.41,service:.825,yaw:.7}]
  }}};
 const g=gardenReport(room);
 assert.equal(g.tiers,2);assert.equal(g.trayCount,1);
 assert.equal(g.planting,'berry');assert.equal(g.trellis,'auto');
 assert.deepEqual(g.trays[0],{...room.best.gantry.trays[0],world:{x:3.25,y:3.41,z:1.65,yaw:.7+Math.PI/2}});
 delete room.best.gantry;
 assert.equal(gardenReport(room).trayCount,0);
 room.settings.purpose='home';
 assert.equal(gardenReport(room),undefined);
 room.settings.mix=['garden'];
 assert.equal(gardenReport(room).tiers,0);
});
