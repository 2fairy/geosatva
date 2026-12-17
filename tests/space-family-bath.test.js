import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExample} from '../src/space-use.js';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry,spacePlan} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {detailAssembly} from '../src/space-details.js';
import {zoneAssembly} from '../src/space-model.js';
import {spaceBath} from '../src/space-bath.js';
import {spaceHome,canOccupy} from '../src/space-site.js';
import {packStudy,restoreStudy} from '../src/space-transfer.js';
import {mid,overlaps} from '../src/space-zones.js';
import {area} from '../src/space-contours.js';
import * as T from 'three';

const example=projectExample('11'),config=exampleDesign(example),model=buildFrame(config);
const opt=normalizeAccessories(config.accessories);
const door=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
const entry=spaceEntry({entryPreview:door});
test.after(()=>{for(const root of [door,door?.userData.portal])root?.traverse(o=>o.geometry?.dispose())});
const study=(options={})=>spaceStudy(model,{...example.settings,...options},entry);
const original=study();
const pass=(p,[x,z],state)=>canOccupy(p,...p.shell.world(x,z),state);

function accessible(p,path,state){
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/.02));
  for(let j=0;j<=n;j++){
   const q=[x+(u-x)*j/n,z+(v-z)*j/n];
   assert.ok(pass(p,q,state),JSON.stringify({seed:p.seed,q,state}));
  }
 }
}

test('HD6 Duo with children gets two private cabins and a shared washbasin',()=>{
 const plan=original;
 assert.ok(plan.best,plan.error);
 assert.ok(plan.best.familyBath,'no separate private rooms');
 assert.equal(plan.familyDuo,true);
 assert.deepEqual(plan.best.familyBath.doors.map(q=>q.key),['wc','shower']);
 assert.equal(plan.totals.capacity,5);
 const f=plan.best.familyBath;
 assert.ok(f.wc[1]-f.wc[0]>1.3&&f.shower[1]-f.shower[0]>.87);
 assert.ok(f.wcClear[1]-f.wcClear[0]>.75);
 assert.ok(f.doors.every(d=>d.clearWidth>.83));
 assert.ok(Math.abs(f.totalArea-area(f.hallShape)-f.wings.reduce((n,q)=>n+area(q.shape),0))<1e-8);
 assert.ok(f.totalArea>6.9&&f.machine&&f.filters);
 assert.ok(f.wc[1]+.065<plan.best.flue.riser[0]);
 assert.ok(!overlaps(f.wcFixture,f.machine.box));
 assert.ok(plan.best.services.mirror&&plan.best.services.riser);
 assert.ok(plan.best.bays.every(q=>!['utility','laundry'].includes(q.name)));
 for(const pose of [f.view,f.wcView,f.showerView]){
  assert.ok(pass(plan,[pose.eye[0],pose.eye[2]]));
 }
});

test('the common passage, washbasin and family route stay open with both cabin doors shut, including after worker transfer',()=>{
 for(const p of [original,restoreStudy(structuredClone(packStudy(original)))]){
  const c=p.best,f=c.familyBath;
  assert.ok(f.wings.every(q=>c.occupied.includes(q.box)));
  accessible(p,c.paths[0],{});
  accessible(p,f.routes[2],{});
  for(const [i,d] of f.doors.entries()){
   const state={[d.key]:true};
   assert.equal(pass(p,mid(d.box),{}),false);
   assert.equal(pass(p,mid(f.doors[1-i].box),state),false);
   for(const path of [f.routes[i],[...f.routes[i]].reverse()])accessible(p,path,state);
  }
  for(const [x,z] of [mid(f.wcFixture),mid(f.basin),mid(f.machine.box)])
   assert.equal(pass(p,[x,z],{wc:true,shower:true}),false);
  for(const q of p.pair.rooms){
   const end=p.pair.seam.center;
   accessible(p,[p.shell.local(...q.origin),p.shell.local(...end)],{});
  }
 }
});

test('both opaque doors fit the pockets and clear the whole aperture, with standing height beneath the shower head',t=>{
 const p=original,f=p.best.familyBath,root=spaceBath(p),leaves=[];
 t.after(()=>root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()}));
 root.traverse(o=>{if(o.userData.bathDoor)leaves.push(o)});
 assert.equal(leaves.length,4);
 const ray=(x,y,z,dx,dy,dz,max)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,max)
  .intersectObject(root,true)[0];
 for(const d of f.doors){
  const pair=leaves.filter(o=>o.userData.bathDoor===d.key);
  const [l,r,a,b]=d.box,center=(l+r)/2;
  for(const k of [0,.25,.5,.75,1]){
   for(const o of pair)o.position.x=o.userData.slideX*k;
   root.updateMatrixWorld(true);
   const boxes=pair.map(o=>new T.Box3().setFromObject(o));
   assert.ok(!boxes[0].intersectsBox(boxes[1]));
   for(const {min,max} of boxes){
    assert.ok(min.x>l+.011&&max.x<r-.011);
    assert.ok(min.z>=d.pocket&&max.z<=b+.00001);
    if(k===1)assert.ok(max.z<a);
   }
   if(k!==0&&k!==1)continue;
   for(const side of [-1,1])for(const y of [.09,.91,1.61,1.996])for(const u of [.012,.27,.5,.83,.988]){
    const hit=ray(center-.046*side,y,a+(b-a)*u,side,0,0,.092);
    assert.equal(!!hit,k===0,JSON.stringify({door:d.key,k,side,y,u}));
   }
  }
 }
 const [x,z]=f.showerHead;
 for(const u of [0,.031,.061,.092,.125]){
  const top=ray(x+u,1,z,0,1,0,1.2),floor=ray(x+u,1,z,0,-1,0,1.2);
  assert.ok(top&&floor&&top.distance+floor.distance>=2);
 }
});

test('walk action opens only the selected cabin, cannot shut it on the visitor, and works from inside',t=>{
 const p=original,state={},stage={scene:new T.Scene(),cam:new T.PerspectiveCamera(),r:{shadowMap:{}},draw(){}};
 const home=spaceHome(stage,p,state),ui={},saved=globalThis.document;
 globalThis.document={querySelector:()=>ui,documentElement:{lang:'ru'}};
 t.after(()=>{home.dispose();if(saved)globalThis.document=saved;else delete globalThis.document});
 const visit=home.visit();
 t.after(()=>visit.dispose());
 const at=(x,z)=>{const [u,v]=p.shell.world(x,z);return new T.Vector3(u,1.5,v)};
 const look=(from,to)=>{
  stage.cam.position.copy(from);stage.cam.lookAt(to);stage.cam.updateMatrixWorld(true);visit.sync();
 };
 for(const d of p.best.familyBath.doors){
  const [x,z]=mid(d.box);
  look(at(x-d.side*.38,z),at(x,z));
  assert.ok(!ui.hidden&&ui.textContent.includes('Открыть'));
  visit.use();assert.ok(state[d.key]);
  look(at(x,z),at(x+d.side*.38,z));
  assert.ok(ui.hidden);
  visit.use();assert.ok(state[d.key]);
  look(at(x+d.side*.38,z),at(x,z));
  assert.ok(!ui.hidden&&ui.textContent.includes('Закрыть'));
  visit.use();assert.equal(state[d.key],false);
 }
});

test('both the analytic zones and finished furniture leave the real approach and all three floor routes clear',()=>{
 const p=original,c=p.best,f=c.familyBath;
 const main=c.paths[0].slice(0,-1).concat([f.routes[0][0]]);
 for(const build of [zoneAssembly,detailAssembly]){
  const {root,layers,dispose}=build(p);
  try{
   layers.bath.traverse(o=>{
    if(o.userData.slideX)o.position.x=o.userData.slideX;
    if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
   });
   root.updateMatrixWorld(true);
   for(const path of [main,...f.routes])for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
    if(len<.001)continue;
    const direction=new T.Vector3(dx/len,0,dz/len);
    for(const y of [.09,.71,.99,1.42,1.94])for(const offset of [0,-.214,.214]){
     const from=new T.Vector3(x-dz/len*offset,y,z+dx/len*offset);
     const ray=new T.Raycaster(from,direction,0,len);
     const hit=ray.intersectObject(path===main?root:layers.bath,true)[0];
     assert.ok(!hit,build.name+' '+hit?.object.parent.name+' '+hit?.point.toArray());
    }
   }
  }finally{dispose()}
 }
});

test('the two rooms follow real slopes across seeds and leave existing non-family, tank and tight layouts alone',()=>{
 const solve=(options={})=>spacePlan(model,{...example.settings,...options},entry);
 for(const seed of [1,2,9,16,42]){
  const p=solve({seed}),f=p.best.familyBath;
  assert.ok(f,'seed '+seed);
  for(const q of [f.shower,f.wc,f.basinClear,f.wcClear,f.showerClear])assert.ok(p.shell.ceiling(q)>=2);
  for(const [i,d] of f.doors.entries())accessible(p,f.routes[i],{[d.key]:true});
  assert.equal(p.totals.unplaced,0);
 }
 for(const options of [{seed:4,level:'ground'},{waterSource:'tank'},{second:'living'},{second:'sleep'}]){
  const p=solve(options);
  assert.ok(p.best&&p.annex);
  assert.equal(p.best.familyBath,undefined);
  if(options.waterSource)assert.ok(p.best.tank);
 }
});
