import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {projectExample} from '../src/space-use.js';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry,spacePlan} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {inside,intersects,rect,strip} from '../src/space-footprint.js';
import {programmeViews} from '../src/space-program-views.js';
import {activityDiagram} from '../src/space-activity-diagram.js';
import {canOccupy,spaceHome} from '../src/space-site.js';
import {detailAssembly} from '../src/space-details.js';
import {zoneAssembly} from '../src/space-model.js';
import {reserved} from '../src/space-recess-plan.js';
import {packStudy,restoreStudy} from '../src/space-transfer.js';
import {withOpening} from '../src/opening-model.js';
import {walkBounds} from '../src/interior-view.js';
import {walkPassage} from '../src/walk-passage.js';
import {setPublicWC} from '../src/space-public-wc.js';
import {byPublicWC} from '../src/space-public-wc-plan.js';
import {wcLocal} from '../src/space-wc-lining.js';
import {cultureModule} from '../src/space-culture.js';
import {drawing} from '../scripts/project-plan-drawing.mjs';

const example=projectExample('26'),design=exampleDesign(example),model=buildFrame(design);
const options=normalizeAccessories(design.accessories);
const plans=deckPlan(model,options.deck),preview=buildEntry(plans,options,{},model.faces,model);
const entry=spaceEntry({entryPreview:preview,glassCells:new Set()});
const plan=spaceStudy(model,example.settings,entry),c=plan.best;
test.after(()=>{
 for(const root of [preview,preview.userData.portal])root?.traverse(o=>o.geometry?.dispose());
});

test('ZD8 reading room keeps all four readers, eight accessible cases and the atlas beside a separate WC',()=>{
 const room=c.publicWC;
 assert.ok(room);
 assert.equal(c.places,4);
 assert.equal(c.items.filter(q=>q.kind==='wall'&&!q.role).length,8);
 assert.ok(c.items.some(q=>q.role==='atlas'));
 assert.ok(inside(plan.bands.profile.clear(0,room.h),rect(room.x,room.z,room.w+.05,room.d+.05,room.yaw)));
 assert.ok(!intersects(room,strip([0,0],plan.entry,plan.width),.03));
 assert.ok(!reserved(plan,room.box,0,room.h));
 for(const q of c.items){
  for(const occupied of [q,q.route,q.turn].filter(Boolean))assert.ok(!intersects(occupied,room));
 }
 assert.equal(c.walk.unusable,false);
 assert.ok(room.door.width>=plan.width);
 assert.match(activityDiagram(plan,ru=>ru),/Санузел/);
 assert.ok(programmeViews(plan).views['public-wc']);
 assert.ok(!spacePlan(model,{...example.settings,purpose:'empty'},entry).best.publicWC);
 assert.ok(!spacePlan(model,{...example.settings,cover:'canvas'},entry).best.publicWC);
 const restored=restoreStudy(structuredClone(packStudy(plan)));
 assert.deepEqual(restored.best.publicWC,room);
 assert.ok(plan.variants.every(b=>b.publicWC&&b.places===4&&!b.walk.unusable));
});

test('the return case covers the full end of the WC without narrowing any reading route',()=>{
 for(const variant of plan.variants){
  const wc=variant.publicWC,item=variant.items.find(i=>i.wcReturn);
  assert.ok(item);
  assert.equal(item.w,wc.d);
  assert.ok(item.d>=.33);
  assert.ok(inside(plan.bands.profile.clear(0,item.h),item));
  const back=item.shape.slice(0,2).map(p=>wcLocal(wc,p));
  for(const [x,z] of back){
   assert.ok(Math.abs(x+wc.side*wc.w/2)<1e-6);
   assert.ok(Math.abs(Math.abs(z)-wc.d/2)<1e-6);
  }
  for(const other of variant.items){
   if(other===item)continue;
   assert.ok(!intersects(other,item,.075));
   assert.ok(!intersects(other,item.route,.023));
   for(const leg of [other.turn,other.route].filter(Boolean)){
    assert.ok(!intersects(item,leg,.023));
    if(other.kind==='station')assert.equal(leg.w,plan.width);
   }
  }
 }
});

test('the Sculta end case meets the lining on both sides and the printed shelves match the plan',()=>{
 const item=c.items.find(i=>i.wcReturn);
 assert.ok(item);
 const view=drawing(plan),ret=view.shapes.find(q=>q.kind==='wc-return');
 assert.ok(ret&&view.shapes.some(q=>q.kind==='wc-niche'));
 for(const [i,p] of ret.p.entries())assert.ok(Math.hypot(...p.map((x,j)=>x-item.shape[i][j]))<1e-6);
 for(const style of ['plain','honeycomb']){
  const root=cultureModule({...item,style});
  try{
   assert.equal(root.userData.wcReturn,true);
   const bounds=new T.Box3().setFromObject(root);
   for(const [i,value] of [-item.w/2,item.w/2,-item.d/2,item.h].entries()){
    const actual=[bounds.min.x,bounds.max.x,bounds.min.z,bounds.max.y][i];
    assert.ok(Math.abs(actual-value)<1e-5,style+' case edge '+actual+' / '+value);
   }
   assert.ok(bounds.max.z<=item.d/2+1e-5);
  }finally{root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
 }
});

test('regeneration reserves the intake bay before moving a blocked reader or omitting the WC',()=>{
 for(const settings of [{seed:0},{seed:1},{seed:7},{width:.9}]){
  const generated=spacePlan(model,{...example.settings,...settings},entry);
  assert.equal(generated.variants.length,3);
  for(const v of generated.variants){
   assert.ok(v.publicWC&&v.places===4&&!v.walk.unusable);
   assert.ok(!intersects(v.publicWC,strip([0,0],generated.entry,generated.width)));
   const end=v.items.find(q=>q.wcReturn);
   for(const item of v.items){
    assert.ok(!intersects(v.publicWC,item));
    if(item.route)assert.ok(!intersects(v.publicWC,item.route));
    if(item.turn)assert.ok(!intersects(v.publicWC,item.turn));
    if(!end||end===item)continue;
    for(const shape of [item,item.route,item.turn].filter(Boolean))assert.ok(!intersects(end,shape,.023));
    assert.ok(!intersects(item,end.route,.023));
   }
  }
 }
});

test('a 480 mm visitor can leave the aisle, wash, use the WC and walk back, with both doors independent',()=>{
 const q=c.publicWC,open={washroomOpen:true},world=p=>plan.shell.world(...p);
 const stage={model,plans,entryPreview:preview,drawnFrame:withOpening(model,preview)};
 const pass=walkPassage(stage,1.62,walkBounds(model,1.62),walkBounds);
 const swing=preview.userData.swing;
 if(swing){
  swing.angle=0;assert.equal(pass(...world(plan.threshold)),false);
  swing.angle=Math.PI/2;
 }
 const path=(a,b,state={})=>{
  for(let i=0;i<=60;i++){
   const point=world(a.map((x,j)=>x+(b[j]-x)*i/60));
   assert.ok(canOccupy(plan,...point,state)&&pass(...point),point.join(','));
  }
 };
 path(plan.threshold,plan.entry);
 path(plan.entry,[0,0]);
 path(plan.entry,q.approach);
 for(const p of [q.door.center,q.wcCenter,q.basinCenter])assert.ok(!canOccupy(plan,...world(p)));
 path(q.approach,q.stance,open);
 path(q.stance,q.wcApproach);
 path(q.wcApproach,q.basinApproach);
 path(q.basinApproach,q.stance);
 path(q.stance,q.approach,open);
 path(q.approach,plan.entry);
 path(plan.entry,plan.threshold);
 for(const points of c.paths)for(let i=1;i<points.length;i++)path(points[i-1],points[i]);
});

test('both Sculta modes agree on the aperture, pocket travel and closed privacy screen',()=>{
 const q=c.publicWC;
 for(const build of [zoneAssembly,detailAssembly]){
  const assembly=build(plan);
  try{
   const wc=assembly.layers.activities.getObjectByName('Гостевой санузел');
   assert.ok(wc);
   const inv=wc.matrixWorld.clone().invert(),m=new T.Matrix4(),bounds=new T.Box3();
   const limits=new T.Box3(new T.Vector3(-q.w/2,0,-q.d/2),new T.Vector3(q.w/2,q.h,q.d/2)).expandByScalar(1e-5);
   const fittedLimits=limits.clone();
   for(const p of q.builtInShape){
    const [x,z]=wcLocal(q,p);
    fittedLimits.expandByPoint(new T.Vector3(x,plan.bands.profile.peak,z));
   }
   // Include the widest point of each facet, including any belly above
   // the floor. The dedicated joinery test samples the exact section.
   for(const tri of plan.shell.triangles)for(const [u,y,v] of tri.p){
    const [x,z]=wcLocal(q,[u,v]);
    if(q.side===0)fittedLimits.min.z=Math.min(fittedLimits.min.z,z);
    if(q.side<0)fittedLimits.min.x=Math.min(fittedLimits.min.x,x);
    if(q.side>0)fittedLimits.max.x=Math.max(fittedLimits.max.x,x);
   }
   fittedLimits.expandByScalar(.0001);
   wc.traverse(o=>{
    if(!o.isMesh)return;
    assert.match(o.geometry.name,/^Sculta/);
    o.geometry.computeBoundingBox();
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
     m.premultiply(o.matrixWorld).premultiply(inv);
     assert.ok(m.determinant()>0);
     bounds.copy(o.geometry.boundingBox).applyMatrix4(m);
     const custom=o.name.startsWith('WC · ')||['Свет над умывальником','Ниша · бельё и флаконы'].includes(o.parent.name);
     assert.ok((custom?fittedLimits:limits).containsBox(bounds),o.name+' '+o.parent.name+' '+i+' '+JSON.stringify(bounds));
    }
   });
   const ray=new T.Raycaster(),point=([x,z])=>new T.Vector3(x,1.4,z);
   ray.set(point(q.approach),point(q.stance).sub(point(q.approach)).normalize());
   assert.equal(ray.intersectObject(wc,true)[0].object.parent.name,'Дверь санузла');
   setPublicWC(wc,1);wc.updateMatrixWorld(true);
   for(const x of [.003,.22,.52,.849]){
    const u=q.local.walls[3][1]+x;
    ray.set(point(byPublicWC(q,u,q.d/2+.1)),new T.Vector3(-q.v,0,-q.u));
    ray.far=.33;
    assert.equal(ray.intersectObject(wc,true).length,0);
   }
   setPublicWC(wc,0);wc.updateMatrixWorld(true);ray.far=Infinity;
   if(build!==detailAssembly)continue;
   const {views}=programmeViews(plan);
   for(const {eye} of Object.values(views))assert.ok(canOccupy(plan,...plan.shell.world(eye[0],eye[2])));
   const pose=views['public-wc'],camera=new T.PerspectiveCamera(pose.fov,1,.01,100);
   camera.position.fromArray(pose.eye);camera.lookAt(...pose.target);camera.updateMatrixWorld(true);
   for(const [[x,z],h,name] of [[q.wcCenter,.46,'Углубление чаши'],[q.basinCenter,.835,'Дно раковины']]){
    const target=new T.Vector3(x,h,z),ndc=target.clone().project(camera);
    assert.ok(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<1);
    ray.set(camera.position,target.sub(camera.position).normalize());
    assert.equal(ray.intersectObject(wc,true)[0].object.name,name);
   }
  }finally{assembly.dispose()}
 }
});

test('walk prompt and click work on either side, keep a moving door blocked and reject a close on the visitor',t=>{
 const q=c.publicWC,state={},ui={},jobs=new Map();
 let id=0;
 const stubs={document:{querySelector:()=>ui,documentElement:{lang:'ru'}},
  matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{jobs.set(++id,fn);return id},
  cancelAnimationFrame:i=>jobs.delete(i)};
 for(const [key,value] of Object.entries(stubs)){
  const saved=globalThis[key];
  t.after(()=>saved===undefined?delete globalThis[key]:globalThis[key]=saved);
  globalThis[key]=value;
 }
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(),stage={scene,cam,filled:true,r:{shadowMap:{}},draw(){}};
 const home=spaceHome(stage,plan,state),walk=home.visit(),group=home.root.getObjectByName('Гостевой санузел');
 const point=p=>{const [x,z]=plan.shell.world(...p);return new T.Vector3(x,1.46,z)};
 const aim=(from,to)=>{
  cam.position.copy(point(from));cam.lookAt(point(to));walk.sync();
  return new T.Ray(cam.position.clone(),cam.getWorldDirection(new T.Vector3()));
 };
 const tick=ms=>{
  assert.equal(jobs.size,1);
  const [[i,cb]]=jobs;jobs.delete(i);cb(performance.now()+ms);
 };
 const threshold=()=>walk.plan.clear(...plan.shell.world(...q.door.center));
 try{
  aim(q.approach,q.stance);assert.match(ui.textContent,/Открыть санузел.*F/);
  walk.use();tick(120);assert.ok(group.userData.open>0&&group.userData.open<1&&!threshold());
  tick(1200);assert.ok(threshold()&&state.washroomOpen);
  aim(q.door.center,q.stance);assert.match(ui.textContent,/Отойдите/);walk.use();
  assert.ok(!jobs.size&&threshold());
  aim(q.stance,q.approach);assert.match(ui.textContent,/Закрыть санузел.*F/);
  ui.onclick();tick(1200);assert.ok(!state.washroomOpen&&!threshold());
  assert.equal(walk.click(aim([q.x-1,q.z],q.approach)),false);
  globalThis.matchMedia=()=>({matches:true});
  assert.ok(walk.click(aim(q.stance,q.approach)));
  assert.ok(threshold()&&!jobs.size);
  const tap=point(q.basinCenter);tap.y=.94;
  const stream=group.getObjectByName('Струя смесителя');
  assert.equal(stream?.visible,false);
  let stop,id;
  const schedule=globalThis.setTimeout,cancel=globalThis.clearTimeout;
  globalThis.setTimeout=(fn,ms)=>{stop=fn;assert.equal(ms,8000);return id=12};
  globalThis.clearTimeout=timer=>{if(timer===12)id=null};
  try{
   cam.position.copy(point(q.stance));cam.lookAt(tap);walk.sync();
   assert.match(ui.textContent,/Открыть кран/);walk.use();
   assert.ok(stream.visible&&id);assert.match(ui.textContent,/Закрыть кран/);
   stop();assert.equal(stream.visible,false);
   ui.onclick();assert.equal(stream.visible,true);walk.use();
   assert.ok(!stream.visible&&!id);
   // Clicking through a partition from outside must never turn on a tap.
   const origin=point(byPublicWC(q,.54,-q.d/2-.31));
   assert.ok(!walk.click(new T.Ray(origin,tap.clone().sub(origin).normalize())));
   assert.equal(stream.visible,false);
  }finally{globalThis.setTimeout=schedule;globalThis.clearTimeout=cancel}
 }finally{walk.dispose();home.dispose()}
 assert.equal(ui.onclick,null);assert.ok(!scene.children.length&&!jobs.size);
});
