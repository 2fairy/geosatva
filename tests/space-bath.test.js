import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {spaceBath} from '../src/space-bath.js';
import {mirror,soffit} from '../src/space-zones.js';

const model=buildFrame(catalogDesign('hd6'));
for(const [seed,level,width] of [[0,'auto',.85],[5,'ground',.9],[1098,'auto',1],[42,'auto',1]]){
 test('bath fits the wet core and frees the entire sliding doorway · '+seed,()=>{
  const plan=spacePlan(model,{seed,level,width},{x:-.209,z:3.455,width:1.04});
  assert.ok(plan.best);
  for(const c of plan.variants){
   const room=spaceBath({...plan,best:c});
   room.updateMatrixWorld(true);
   const {view,lamp}=room.userData;
   const [l,r,a,b]=c.bathBox;
   for(const [x,y,z] of [view.eye,view.target,lamp]){
    assert.ok(x>l&&x<r&&z>a&&z<b&&y>.025&&y<soffit);
   }
   const bounds=new T.Box3().setFromObject(room);
   for(const [u,v] of [[bounds.min.x,l],[bounds.max.x,r],[bounds.min.y,0],[bounds.max.y,soffit],[bounds.max.z,b]])
    assert.ok(Math.abs(u-v)<1e-5,u+' ≠ '+v);
   assert.ok(bounds.min.z>=a-1e-5);
   const [L,R]=mirror(c.sign,c.bath);
   const ray=new T.Raycaster(),direction=new T.Vector3(0,0,-1);
   const hit=(u,y,depth)=>{
    ray.set(new T.Vector3(c.sign*u,y,b+.03),direction);ray.far=depth+.03;
    return ray.intersectObject(room,true)[0];
   };
   for(const y of [.05,1,1.98])for(const x of [L+.05,c.jamb-.025,c.jamb+.02,c.jamb+c.door/2,R-.115,R-.01])
    assert.ok(hit(x,y,.075),'hole in the closed wall');
   const leaves=room.children.filter(g=>g.userData.slideX);
   assert.equal(leaves.length,c.jamb-L-.015>=c.door?1:2);
   for(const leaf of leaves)leaf.position.x=leaf.userData.slideX;
   room.updateMatrixWorld(true);
   for(const leaf of leaves){
    const box=new T.Box3().setFromObject(leaf);
    const [far,near]=mirror(c.sign,[box.min.x,box.max.x,box.min.z,box.max.z]);
    assert.ok(far>=L-1e-5&&near<=c.jamb+1e-5);
   }
   for(const y of [.065,.39,.87,1.32,1.9,1.995])for(let i=0;i<11;i++){
    const x=c.jamb+c.door/2+width*.0998*(i-5);
    const obstacle=hit(x,y,.5+width/2-.001);
    assert.ok(!obstacle,'blocked '+[seed,x,y,obstacle?.object.parent.name,obstacle?.distance]);
   }
   room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
  }
 });
}
