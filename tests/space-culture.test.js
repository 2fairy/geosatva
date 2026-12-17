import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {cultureModule} from '../src/space-culture.js';

const purposes=['work','art','library','music'];
const range={
 station:[[1.22,1.28,1.75],[1.44,1.4,1.83],[1.65,1.52,1.98]],
 wall:[[1,.46,1.25],[1.33,.5,1.61],[1.65,.68,1.94]]
};
function dispose(root){
 for(const mesh of root.children){
  mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
 }
}
function measure(item){
 const model=cultureModule(item),{w,d,h}=item;
 assert.ok(model.isGroup);
 const a=new T.Matrix4(),bounds=new T.Box3(),piece=new T.Box3(),eps=1e-6;
 const domain=new T.Box3(new T.Vector3(-w/2,-eps,-d/2),new T.Vector3(w/2,h,d/2)).expandByScalar(eps);
 let triangles=0,draws=0,parts=0;
 model.updateMatrixWorld(true);
 model.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry;
  assert.match(g.name,/^Sculta/);
  if(!g.boundingBox)g.computeBoundingBox();
  draws++;
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,a);else a.identity();
   a.premultiply(o.matrixWorld);
   assert.ok(a.determinant()>0);
   piece.copy(g.boundingBox).applyMatrix4(a);
   assert.ok(domain.containsBox(piece),JSON.stringify({item,name:g.name,i,min:piece.min,max:piece.max}));
   bounds.union(piece);
   triangles+=(g.index?.count??g.attributes.position.count)/3;
   parts++;
  }
 });
 assert.ok(parts>45&&draws<=12&&triangles<=18000,JSON.stringify({item,parts,draws,triangles}));
 assert.ok(bounds.min.y<.002&&bounds.max.y>1.10);
 assert.ok(bounds.max.x-bounds.min.x>w*.58);
 if(item.kind==='wall')assert.ok(bounds.max.y>h-.05);
 if(item.style==='honeycomb'){
  assert.ok(model.children.some(m=>m.userData.finish==='FABRIC'));
  if(item.kind==='station'||item.purpose==='music'){
   const pads=model.children.find(m=>m.geometry.name==='Sculta · seatPad');
   assert.ok(pads&&pads.count>0);
   if(item.kind==='wall')assert.ok(pads.count>=8);
  }
 }
 dispose(model);
}
function profile(item){
 const model=cultureModule(item);
 const parts=model.children.map(o=>[o.geometry.name,...o.instanceMatrix.array]);
 dispose(model);
 return parts;
}

for(const purpose of purposes)for(const kind of Object.keys(range))for(const style of ['capsule','honeycomb']){
 test(style+' '+purpose+' '+kind+' stays within the assigned floor and headroom',()=>{
  for(const [index,[w,d,h]] of range[kind].entries()){
   for(const seed of [0,1,7,387])measure({purpose,kind,w,d,h,seed,index,style});
  }
 });
 test(style+' '+purpose+' '+kind+' repeats its seed and varies between neighbouring modules',()=>{
  const [w,d,h]=range[kind][0];
  const item=Object.freeze({purpose,kind,w,d,h,seed:34,index:1,style});
  const first=profile(item);
  assert.deepEqual(first,profile(item));
  if(style==='capsule')assert.deepEqual(first,profile({...item,style:undefined}));
  else assert.notDeepEqual(first,profile({...item,style:'capsule'}));
  assert.notDeepEqual(first,profile({...item,seed:35}));
  assert.notDeepEqual(first,profile({...item,index:2}));
 });
}

test('two-sided atlas island fits its low reservation, including both reading lamps',()=>{
 for(const seed of [0,3,155])measure({purpose:'library',kind:'wall',role:'atlas',
  w:2.66,d:1.14,h:1.38,style:'timber',index:0,seed});
});
