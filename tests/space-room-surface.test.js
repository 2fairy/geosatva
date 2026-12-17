import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {dressRoom} from '../src/hd6-surfaces.js';
import {spaceFinishes} from '../src/space-finishes.js';

function setup(){
 const scene=new T.Scene(),group=new T.Group(),root=new T.Group(),interior=new T.Group();
 scene.add(group,root);
 const plywood=new T.MeshStandardMaterial({color:0x917463,side:T.DoubleSide});
 const plinth=new T.MeshBasicMaterial({polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4});
 const wall=new T.Mesh(new T.BoxGeometry(1,1,1),plywood);
 const base=new T.Mesh(new T.BoxGeometry(1,.045,.02).deleteAttribute('normal'),plinth);
 const floor=new T.Mesh(new T.BoxGeometry(1,.05,1),new T.MeshStandardMaterial());floor.name='interiorFloor';
 const glazing=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({transparent:true,opacity:.2}));
 const stage={scene,group,interior,interiorPlywood:plywood,skirtFinish:plinth,fills:[,,glazing.material]};
 group.add(interior,floor,glazing);interior.add(wall,base);
 return {scene,stage,wall,base,floor,glazing,finish:dressRoom(root)};
}
test('the walk borrows the same finish as the study and restores the original surfaces',()=>{
 const {scene,stage,wall,base,floor,glazing,finish}=setup();
 const mats=[wall,base,floor,glazing].map(o=>o.material),g=base.geometry;
 const plan={settings:{purpose:'garden'}},palette=spaceFinishes(plan);
 finish.attachFloor(scene,stage,plan);
 assert.equal(wall.material.color.getHex(),palette.wall.color);
 assert.equal(floor.material.color.getHex(),palette.floor.color);
 assert.equal(base.material.color.getHex(),palette.plinth.color);
 assert.equal(base.material.polygonOffsetUnits,-4);
 assert.ok(base.geometry.getAttribute('normal'));
 assert.equal(glazing.material,mats[3]);
 finish.detachFloor();
 for(const [i,o] of [wall,base,floor,glazing].entries())assert.equal(o.material,mats[i]);
 assert.equal(base.geometry,g);assert.ok(!g.getAttribute('normal'));
 finish.dispose();
});
test('the actual seam, including its world offset, separates a home and its workshop',()=>{
 const {scene,stage,wall,finish}=setup();
 const plan={settings:{purpose:'home'},annex:{settings:{purpose:'art'}},pair:{seam:{normal:[1,0],center:[.21,2]}}};
 finish.attachFloor(scene,stage,plan);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 wall.material.onBeforeCompile(shader);
 assert.deepEqual(shader.uniforms.roomJoint.value.toArray(),[1,0,-.21]);
 assert.match(shader.fragmentShader,/roomJoint/);
 finish.dispose();
});
