import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {mill} from '../src/space-sauna-mill.js';
import {dressRoom} from '../src/hd6-surfaces.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} vs ${b}`);
const group=()=>{const root=new T.Group();root.userData.fieldSize=[3,2,3];return root};

test('a bent batten follows developed length on both sides, a sawn ceiling board follows its long edge',()=>{
 const cut=mill('Спинка','WOOD'),root=group();
 cut.rail([[0,.5,0],[.6,.5,0],[.9,.5,.4]],.09,.03,0xffffff);
 cut.slab([[-1,-1],[1,-1],[1,-.91],[-1,-.91]],1,1.02,0xffeeee);
 const mesh=cut.build(root);
 const {position:p,uv}=mesh.geometry.attributes;
 assert.ok(uv&&p.count===uv.count);
 const sections=[[],[],[]],lid=[];
 for(let i=0;i<uv.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
  if(y>.99){if(y>1.01)lid.push([x,z,uv.getX(i),uv.getY(i)]);continue}
  sections[x<.2?0:x<.8?1:2].push(uv.getY(i));
 }
 for(const v of sections){assert.ok(v.length);close(Math.max(...v),Math.min(...v))}
 close(sections[1][0]-sections[0][0],.6);close(sections[2][0]-sections[1][0],.5);
 const front=lid.filter(([,z])=>z<-.99);
 assert.ok(front.length>=2);
 const a=front.find(([x])=>x<0),b=front.find(([x])=>x>0);
 close(a[2],b[2]);close(b[3]-a[3],2);
 mesh.geometry.dispose();mesh.material.dispose();
});

test('one material pass reads the sawn coordinates without rotating the room shadow field',()=>{
 const cut=mill('Сиденье','WOOD'),root=group();
 cut.board([{a:[-.5,0],b:[-.5,.2]},{a:[.5,0],b:[.5,.2]}],.4,.42,0,1,0xffffff);
 const mesh=cut.build(root);
 const stock=new T.Mesh(new T.BoxGeometry(.15,.16,.17),new T.MeshStandardMaterial());
 root.add(stock);
 const surface=dressRoom(root);
 try{
  assert.notEqual(mesh.material.customProgramCacheKey(),stock.material.customProgramCacheKey());
  const shader={...T.ShaderLib.standard,uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/roomOffset\s*\+=\s*uv/);
  assert.match(shader.fragmentShader,/vec2 p\s*=\s*roomOffset/);
  assert.match(shader.fragmentShader,/vec3 uvw=rp\/roomSize/);
 }finally{
  surface.dispose();
  for(const item of root.children){item.geometry.dispose();item.material.dispose()}
 }
});
