import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {roomShell} from '../src/space-shell.js';

function study(){
 const group=new T.Group(),interior=new T.Group();
 group.add(interior);
 const panel=new T.MeshStandardMaterial(),plinth=new T.MeshBasicMaterial({
  color:0xc9a780,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4
 });
 const lining=new T.MeshStandardMaterial({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
 for(const [name,material,height] of [['panel',panel,1],['plinth',plinth,.045],['reveal',lining,1]]){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,height,0],3));
  if(material!==plinth)g.computeVertexNormals();
  const o=new T.Mesh(g,material);o.name=name;interior.add(o);
 }
 const shell={world:(x,z)=>[x,z]};
 const copy=roomShell({group,interior,interiorPlywood:panel,skirtFinish:plinth,lining,fills:[]},
  {shell},{finish(){}});
 return {interior,copy};
}

test('the 45 mm plinth and the door lining keep their depth order against plywood in the room',()=>{
 const {interior,copy}=study();
 for(const original of interior.children){
  const mesh=copy.getObjectByName(original.name);
  assert.notEqual(mesh.geometry,original.geometry);
  assert.deepEqual(mesh.geometry.attributes.position.array,original.geometry.attributes.position.array);
  for(const key of ['polygonOffset','polygonOffsetFactor','polygonOffsetUnits'])
   assert.equal(mesh.material[key],original.material[key],original.name+' '+key);
 }
});

test('the basic plinth becomes a lit surface without mutating the source or casting a second strip of shadow',()=>{
 const {interior,copy}=study(),plinth=copy.getObjectByName('plinth');
 assert.equal(interior.getObjectByName('plinth').geometry.attributes.normal,undefined);
 assert.ok(plinth.material.isMeshStandardMaterial);
 const n=plinth.geometry.attributes.normal;
 assert.equal(n?.count,3);
 for(let i=0;i<n.count;i++)assert.ok(new T.Vector3().fromBufferAttribute(n,i).equals(new T.Vector3(0,0,1)));
 assert.equal(plinth.receiveShadow,true);
 assert.equal(plinth.castShadow,false);
 assert.equal(copy.getObjectByName('panel').castShadow,true);
});
