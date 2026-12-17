import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {fluePlan} from '../src/space-flue.js';
import {spaceStack} from '../src/space-stack.js';
import {spaceHeating} from '../src/space-heating.js';
import * as T from 'three';
import {mean,dist} from '../src/geometry.js';
import {overlaps} from '../src/space-zones.js';

const model=buildFrame(catalogDesign('hd6'));
const entry={x:-.2091984,z:3.45498,width:.926};
function checked(p){
 const f=p.best.flue;
 assert.ok(f,'No centred outlet');
 const sheet=model.faces.find(q=>q.faceKey===f.key);
 assert.equal(sheet.kind,'hex');
 assert.equal(sheet.p.length,6);
 const [x,y,z]=f.outer,[X,Z]=p.shell.world(x,z);
 assert.ok(dist(mean(sheet.p),[X,y,Z])<1e-8);
 assert.ok(!p.glass.has(f.key)&&!p.entryCells.has(f.key));
 assert.ok(!p.cells.some(c=>c.key===f.key));
 assert.ok(f.margin>.19);
 const fan=p.shell.triangles.filter(t=>t.key===f.key);
 assert.equal(fan.length,4);
 assert.ok(dist(mean([...fan[0].p,...fan.slice(1).map(t=>t.p[2])]),f.inner)<1e-8);
 assert.ok(![p.best.bed,...p.best.extraBeds,p.best.landing].filter(Boolean).some(q=>overlaps(q,f.riser)));
 assert.ok(f.points.some(q=>dist(q,f.inner)<1e-8));
 assert.ok(f.points.some(q=>dist(q,f.outer)<1e-8));
 return f;
}
test('concept flue meets both hex centres on a real HD6, including a rotated furniture plan',()=>{
 for(const seed of [0,1,6,9,20]){
  const p=spaceStudy(model,{boiler:'gas',seed},entry);
  const f=checked(p);
  assert.equal(f.kind,'gas');
 }
});
test('manual windows and service reservations cannot turn into a flue',()=>{
 const f=checked(spaceStudy(model,{boiler:'gas'},entry));
 const manual=spaceStudy(model,{boiler:'gas'},{...entry,manual:true,glass:new Set([f.key])});
 assert.ok(manual.glass.has(f.key));
 assert.notEqual(manual.best.flue?.key,f.key);
 for(const key of ['heat','supply']){
  const p=spaceStudy(model,{boiler:'gas',[key]:f.key},entry);
  assert.notEqual(p.best.flue?.key,f.key);
 }
 assert.equal(spaceStudy(model,{boiler:'electric'},entry).best.flue,null);
});

test('wood · one continuous jacket connects the stove plate to the selected hexagon and the cap',t=>{
 const p=spaceStudy(model,{boiler:'wood'},entry),c=p.best;
 assert.ok(c.stove&&!c.boiler);
 const f=checked(p);
 assert.equal(f.kind,'wood');
 assert.equal(f.hole,null);
 assert.ok(f.sweeps.every(q=>q.hi>q.lo&&[c.deckBox,c.stair,c.landing,c.bed,
  ...c.loft.posts.map(v=>v.box),...c.loft.beams.map(v=>v.box)].every(b=>!overlaps(q.box,b))));
 const heating=spaceHeating(p),stack=spaceStack(p);
 t.after(()=>{
  for(const root of [heating,stack])root.traverse(o=>{
   o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();
  });
 });
 assert.equal(stack.userData.face,f.key);
 assert.ok(!heating.getObjectByName('Газовый котёл · эскиз'));
 const body=heating.getObjectByName('Печь');
 const [x,y,z]=f.points[0];
 const hit=new T.Raycaster(new T.Vector3(x,y+.04,z),new T.Vector3(0,-1,0),0,.05).intersectObject(body,true)[0];
 assert.ok(hit&&Math.abs(hit.point.y-y)<1e-6);
 const g=stack.getObjectByName('Канал через центр панели').geometry;
 assert.match(g.name,/^Sculta/);
 const pos=g.attributes.position,centers=[];
 for(let i=0;i<pos.count;i+=48){
  const points=Array.from({length:48},(_,k)=>[pos.getX(i+k),pos.getY(i+k),pos.getZ(i+k)]);
  centers.push(mean(points));
 }
 for(const point of [f.points[0],f.inner,f.outer,f.points.at(-1)])
  assert.ok(centers.some(q=>dist(q,point)<1e-6));
 // Each adjacent pair of 48-node rings is joined by 48 quads.
 assert.equal(g.index.count,(centers.length-1)*48*6);
 const triangles=new T.Triangle();
 for(let i=0;i<g.index.count;i+=3){
  triangles.setFromAttributeAndIndices(pos,g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2));
  assert.ok(triangles.getArea()>1e-10);
 }
 // Restrict the search to this particular panel so that a re-route to a
 // different valid hexagon cannot hide a missed obstruction on this one.
 const blocked=new Set(model.faces.map(f=>f.faceKey));blocked.delete(f.key);
 const solve=(options={},patch={})=>fluePlan(model,{...p,...options},{...c,...patch},blocked);
 assert.equal(solve()?.key,f.key);
 const alternative=fluePlan(model,{...p,glass:new Set([f.key])},c);
 assert.ok(alternative&&alternative.key!==f.key);
 for(const cover of ['canvas','film'])assert.equal(solve({settings:{...p.settings,cover}}),null);
 for(const key of ['heat','supply'])
  assert.equal(solve({settings:{...p.settings,[key]:f.key}}),null);
 for(const key of ['glass','entryCells'])assert.equal(solve({[key]:new Set([f.key])}),null);
 for(const obstacle of [{stair:f.riser},{secondary:{bed:f.riser}},{deckBox:f.riser},
  {loft:{posts:[{box:f.riser,hi:2.022}],beams:[]}}])assert.equal(solve({},obstacle),null);
});
