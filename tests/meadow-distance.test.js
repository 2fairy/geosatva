import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import {clearingGeometry} from '../src/clearing.js';
import {meadow,setMeadowProgress,surfaceHeight} from '../src/meadow.js';

function fill(landscape,progress,quality){
 let steps=0;
 while(setMeadowProgress(landscape,progress,quality))assert.ok(++steps<=50);
 return steps;
}
for(const compact of [false,true])test('distant meadow grows in bounded batches and follows terrain '+(compact?'compact':'desktop'),()=>{
 const terrain=clearingGeometry(),height=surfaceHeight(terrain);
 const free=(x,z,r=0)=>Math.abs(x)>2+r||z<5-r;
 const group=meadow(terrain,free,[],compact),sky=new Group().add(group);
 const near=group.getObjectByName('Kasane grass');
 const count=()=>near.children.reduce((sum,m)=>sum+m.count,0);
 const start=count()+near.count;
 assert.ok(setMeadowProgress(sky,1,1));
 const step=count()+near.count-start;
 assert.ok(step>0&&step<=4096);
 assert.ok(fill(sky,1,1)>1);
 const full=count();
 const p=new Vector3(),matrix=new Matrix4(),bins=new Set();
 const arrays=near.children.map(m=>m.instanceMatrix.array.slice(0,m.count*16));
 for(const m of near.children){
  assert.ok(m.receiveShadow&&m.userData.groundDetail);
  for(let i=0;i<m.count;i++){
   m.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
   assert.ok(Number.isFinite(p.y)&&Math.abs(p.y-height(p.x,p.z))<.035);
   bins.add(Math.floor(Math.hypot(p.x,p.z)));
   for(let j=0;j<m.geometry.attributes.position.count;j++){
    p.fromBufferAttribute(m.geometry.attributes.position,j).applyMatrix4(matrix);
    assert.ok(free(p.x,p.z));
   }
  }
 }
 for(let r=16;r<60;r++)assert.ok(bins.has(r),'missing grass at '+r+' m');
 fill(sky,1,0);assert.ok(count()<full*.65&&count()>full*.25);
 fill(sky,1,1);assert.equal(count(),full);
 near.children.forEach((m,i)=>assert.deepEqual(m.instanceMatrix.array.slice(0,m.count*16),arrays[i]));
 assert.equal(setMeadowProgress(sky,1,1),false);
});

test('time-of-day rebuild and incremental loading keep identical grass positions',()=>{
 const terrain=clearingGeometry(),free=()=>true;
 const a=meadow(terrain,free,[],false),b=meadow(terrain,free,[],false);
 const first=a.getObjectByName('Kasane grass'),second=b.getObjectByName('Kasane grass');
 assert.ok(first.count>0&&first.count<24000);
 fill(a,.3,.5);
 assert.equal(first.children.at(-1).count,0);
 fill(a,.7,.5);
 assert.ok(first.children.at(-1).count>0);
 fill(a,1,1);fill(b,1,1);
 assert.equal(first.count,24000);
 for(const m of [first,...first.children]){
  const other=second.getObjectByName(m.name);
  assert.equal(m.count,other.count);
  assert.deepEqual(m.instanceMatrix.array,other.instanceMatrix.array);
  assert.deepEqual(m.instanceColor.array,other.instanceColor.array);
 }
});
