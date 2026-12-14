import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial} from 'three';
import {ExteriorStage} from '../src/exterior-stage.js';

test('frame requests shading without waiting for landscape',()=>{
 let requested=false;
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  filled:false,model:{},updateSection(){},r:{isWebGLRenderer:true,shadowMap:{},render(){}},
  setRealistic:async on=>{requested=on}
 });
 stage.draw();assert.ok(requested);
});
test('joint shading suppresses fan diagonals and weights only fitted neighbours',async()=>{
 const {markJoints}=await import('../src/frame-shading.js');
 const g=new BufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute([0,0,0, 1,0,0, 1,1,0, 0,0,0, 1,1,0, 0,1,0],3));
 const m=new Mesh(g,new MeshStandardMaterial());
 m.userData.edgeIds=[4,4];
 const plane={normal:[1,0,0],point:[0,0,0],contactArea:20};
 const solid={endAPlanes:[1,2,3].map(neighbour=>({...plane,neighbour})),endBPlanes:[{...plane,point:[1,0,0],contactArea:0}]};
 markJoints(m,new Map([[4,{solid}]]));
 const e=g.attributes.jointEdges;
 assert.equal(e.getY(0),0);assert.equal(e.getZ(3),0);
 assert.ok(e.getY(3)>e.getX(0));assert.equal(g.attributes.position.count,6);
});
