import test from 'node:test';
import assert from 'node:assert/strict';
import * as writer from 'openskp';
import {preset,append} from '../src/composition.js';
import {autoTower} from '../src/rebuild.js';
import {buildFrame} from '../src/model.js';
import {planTowerPosts} from '../src/quarter-posts.js';
import {modelSKP} from '../src/model-skp.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
import {dot,sub,cross,unit,dist} from '../src/geometry.js';

const temple=()=>autoTower({...preset('temple',2,true),strictPanels:true});
function verify(m){
 const {type,status,posts}=m.postStudy;
 assert.equal(type,'tower');assert.equal(status,'placed');assert.equal(posts.length,5);
 assert.equal(new Set(posts.map(p=>p.railIndex)).size,5);
 const rails=m.rails.rails;
 for(const p of posts){
  const r=rails[p.railIndex];
  assert.ok(r.owners.includes(1)&&r.owners.includes(2));
  assert.ok(posts.some(q=>dist(q.base,[-p.base[0],0,p.base[2]])<1e-6&&Math.abs(p.height-q.height)<1e-6));
  assert.ok(p.contactArea>0&&p.contactFraction>.5);
  assert.ok(r.solid.surfaces.some(f=>{
   const n=unit(cross(sub(f[1],f[0]),sub(f[2],f[0])));
   return n[1]<0&&[p.top,...p.contactPolygon].every(v=>Math.abs(dot(n,sub(v,f[0])))<1e-7&&
    f.every((a,i)=>dot(n,cross(sub(f[(i+1)%f.length],a),sub(v,a)))>=-1e-7))
  }));
 }
 const solids=posts.map(({surfaces})=>({surfaces,pieces:[surfaces],valid:true}));
 assert.deepEqual(otherRailIntersections([],solids.concat(rails.map(r=>r.solid))).filter(pair=>pair.some(i=>i<posts.length)),[])
}
test('five mirrored tower seats touch finished wood and survive SKP export',()=>{
 const m=buildFrame(temple());assert.equal(m.seams,5);verify(m);
 const bytes=modelSKP(m,writer);assert.ok(writer.checkIntegrity(bytes));
 const file=writer.parseSkp(bytes),posts=file.root.instances.filter(i=>i.layer==='Стойки');
 assert.equal(file.attributeDictionaries['Грань'].postType,'tower');assert.equal(posts.length,5);
 for(const i of posts)assert.equal(i.attributeDictionaries['Грань'].tower,2)
});
test('another dome does not change the tower ring',()=>{
 const c=temple();append(c,'right',1).shiftX=10;verify(buildFrame(c))
});
test('a separated tower cannot acquire supports',()=>{
 const c=temple();c.nodes[1].shiftX=10;
 const s=buildFrame(c).postStudy;assert.equal(s.type,'tower');assert.ok(s.reason);assert.deepEqual(s.posts,[])
});

test('sloping crown uses individual heights and rejects an interrupted ring',()=>{
 const c=autoTower({...preset('temple',2,true),strictPanels:true,shedCrown:true});
 const m=buildFrame(c);verify(m);
 const heights=m.postStudy.posts.map(p=>p.height);
 assert.ok(Math.max(...heights)-Math.min(...heights)>.01);
 m.rails.rails.splice(m.postStudy.posts[0].railIndex,1);
 const study=planTowerPosts(m);assert.ok(study.reason);assert.deepEqual(study.posts,[])
});
test('a compound temple uses only the crown seam, excluding all wing joints',()=>{
 const c=autoTower({...preset('temple',6,true),strictPanels:true,stock:{width:95,depth:45}});
 const m=buildFrame(c);
 assert.ok(m.strictPanels.complete);verify(m)
});
test('a solid obstructing one vertical path prevents a partial set',()=>{
 const m=buildFrame(temple()),{surfaces}=m.postStudy.posts[0];
 m.rails.rails.push({owners:[1],solid:{valid:true,surfaces,pieces:[surfaces]}});
 const s=planTowerPosts(m);assert.ok(s.reason);assert.deepEqual(s.posts,[])
});
