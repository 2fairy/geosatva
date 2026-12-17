import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/three-runtime.js';
import {component} from '../src/model-details.js';
import {trimStock} from '../src/space-cut-stock.js';

function seams(g,start=0,end=g.attributes.position.count){
 const edges=new Map(),counts=new Map(),p=g.attributes.position;
 const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e5)).join(',');
 for(let i=start;i<end;i+=3)for(let k=0;k<3;k++){
  const a=key(i+k),b=key(i+(k+1)%3),s=[a,b].sort().join('/');
  assert.notEqual(a,b);
  counts.set(s,(counts.get(s)??0)+1);
  edges.set(s,(edges.get(s)??0)+(a>b?1:-1));
 }
 assert.ok(edges.size>=6);
 assert.deepEqual([...counts].filter(([,n])=>n!==2),[]);
 assert.deepEqual([...edges].filter(([,n])=>n),[]);
}
test('a wardrobe blank remains closed where the roof and the bevel under the jamb meet',()=>{
 const g=component('stem',2,2,2);
 try{
  trimStock(g,[[1,0,1,.6],[.26,1,-.38,.2],[-.26,-1,.38,-.16]]);
  seams(g);
  const p=g.attributes.position,v=new T.Vector3();
  for(let i=0;i<p.count;i++){
   const {x,y,z}=v.fromBufferAttribute(p,i);
   assert.ok(x+z<.60001);
   assert.ok(Math.abs(.26*x+y-.38*z-.18)<.020001);
  }
 }finally{g.dispose()}
});

import {projectSource} from '../scripts/project-source.mjs';
import {area,circleHitsPolygon} from '../src/space-contours.js';
import {publicWCTouch} from '../src/space-public-wc-door.js';
import {publicWCModel} from '../src/space-public-wc.js';
import {wallWC} from '../src/space-bath.js';
import {byPublicWC} from '../src/space-public-wc-plan.js';
import {wcLocal,wcBevelLimit} from '../src/space-wc-lining.js';

for(const example of [24,22,26,6,7,19]){
 test('WC #'+example+' follows the lining, keeps the scribed jamb and has usable shelves',async t=>{
  const source=await projectSource({id:String(example),example});
  t.after(source.dispose);
  const plan=source.plan,q=plan.best.publicWC;
  assert.ok(area(q.serviceShape)>.18);
  const total=area(q.builtInShape);
  assert.ok(Math.abs(total-area(q.shape)-area(q.serviceShape))<1e-5);
  for(const p of [q.serviceShape,q.towels?.shape].filter(Boolean)){
   const mid=p.reduce(([x,z],[a,b])=>[x+a/p.length,z+b/p.length],[0,0]);
   assert.ok(publicWCTouch(q,...mid,.005,{washroomOpen:true}));
  }
  assert.ok(!publicWCTouch(q,...q.approach,.24,{}));
  assert.ok(!publicWCTouch(q,...q.stance,.24,{washroomOpen:true}));
  const root=publicWCModel(q,wallWC,plan);
  t.after(()=>root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}}));
  const top=root.getObjectByName('WC · скат и фриз');
  const shelves=root.getObjectByName('WC · полки и короб');
  assert.ok(top&&shelves);
  let high=0,beyond=0;
  for(const mesh of [shelves,top,root.getObjectByName('WC · боковины по обшивке')]){
   const g=mesh.geometry,p=g.attributes.position;
   assert.ok(g.userData.grainUV);
   let from=0;
   for(const to of g.userData.scultaCuts??[p.count]){
    seams(g,from,to);
    from=to;
   }
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    const [u,v]=byPublicWC(q,x,z);
    assert.ok(Number.isFinite(x+y+z));
    assert.ok(z<=Math.min(q.d/2,wcBevelLimit(q.bevel,x))+.0001,'jamb');
    if(Math.abs(x)>q.w/2+.03||z<-q.d/2-.03)beyond++;
    high=Math.max(high,y);
    // A flared shell can cross a vertical ray twice. Test the actual
    // horizontal section at the vertex instead of the lowest crossing.
    const ring=plan.bands.profile.clear(y,y);
    assert.ok(circleHitsPolygon(ring,u,v,.0001**2),'through lining '+[x,y,z]);
   }
  }
  assert.ok(high>q.h+.02);
  assert.ok(beyond>30);
  const fit=q.builtInShape.map(p=>wcLocal(q,p));
  assert.ok(fit.length>=4);
 });
}
