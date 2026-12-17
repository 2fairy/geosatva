import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {rect} from '../src/space-footprint.js';
import {poolGeometry} from '../src/space-pool-plan.js';
import {programmeModel} from '../src/space-program-model.js';
import {spaceHome,canOccupy} from '../src/space-site.js';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {withOpening} from '../src/opening-model.js';
import {spaceEntry,spacePlan} from '../src/space-plan.js';
import {walkBounds} from '../src/interior-view.js';
import {walkPassage} from '../src/walk-passage.js';

function fixture(){
 const a=.742,c=Math.cos(a),s=Math.sin(a);
 const shell={
  world:(x,z)=>[.82+x*c+z*s,-.69-x*s+z*c],
  local:(x,z)=>[(x-.82)*c-(z+.69)*s,(x-.82)*s+(z+.69)*c],
  inside:(x,z)=>Math.hypot(x,z)<4.4
 };
 const sauna=Object.freeze({...rect(1.37,-.76,2.1,1.84,-Math.PI/6),h:2.25,clear:.8});
 const pool=poolGeometry(-1.6,-.6,1.03);
 const item={...rect(-1.6,-.07,2.16,2.93),seed:1,kind:'station',purpose:'pool',pool,sauna,side:1};
 const plan={entry:[0,3.8],shell,bands:{profile:{peak:4}},settings:{purpose:'pool'},
  best:{activity:true,items:[item],sauna,pool}};
 const at=(u,v)=>shell.world(sauna.x+sauna.u*u+sauna.v*v,sauna.z-sauna.v*u+sauna.u*v);
 return {at,plan};
}

test('a moving sauna reserves both panes and projecting pulls until completely open',()=>{
 const {plan,at}=fixture();
 for(let i=0;i<60;i++)assert.ok(canOccupy(plan,...at(0,i*1.57/60)));
 for(const [x,z] of [[0,.865],[.29,1.14],[0,.651]]){
  assert.ok(canOccupy(plan,...at(x,z)));
  assert.ok(!canOccupy(plan,...at(x,z),{saunaMoving:true}));
 }
 assert.ok(!canOccupy(plan,...at(0,.865),{saunaClosed:true}));
 for(const [x,z] of [[.98,0],[-.7,.32],[.56,.36],[0,-.55]])
  assert.ok(!canOccupy(plan,...at(x,z)));
});

test('walk interaction uses the actual translated and rotated sauna, from either side',async t=>{
 const {plan,at}=fixture(),state={};
 const ui={},jobs=new Map();
 let id=0;
 const stubs={document:{querySelector:()=>ui,documentElement:{lang:'ru'}},
  matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{jobs.set(++id,fn);return id},
  cancelAnimationFrame:i=>jobs.delete(i)};
 for(const [key,value] of Object.entries(stubs)){
  const saved=globalThis[key];
  t.after(()=>saved===undefined?delete globalThis[key]:globalThis[key]=saved);
  globalThis[key]=value;
 }
 const cam=new T.PerspectiveCamera(),scene=new T.Scene(),stage={scene,cam,filled:true,r:{shadowMap:{}},draw(){}};
 const activities=programmeModel(plan),root=new T.Group();
 root.add(activities);
 const steam=activities.getObjectByName('Парная');
 assert.ok(steam);
 const roof=steam.getObjectByName('Потолок парной');
 const lampCount=()=>steam.children.filter(o=>o.isPointLight).length;
 const shared={assembly:{root,layers:{activities}},finish:{locate(){},attachFloor(){},detachFloor(){}}};
 const point=(x,z)=>{const [u,v]=at(x,z);return new T.Vector3(u,1.46,v)};
 const turn=(x,z,aim=0)=>{
  cam.position.copy(point(x,z));cam.lookAt(point(aim,.865));
  return new T.Ray(cam.position.clone(),cam.getWorldDirection(new T.Vector3()));
 };
 const tick=ms=>{
  assert.equal(jobs.size,1);
  const [[i,cb]]=jobs;jobs.delete(i);cb(performance.now()+ms);
 };
 const {saunaRig}=await import('../src/space-sauna-door.js');
 const editor=saunaRig(shared.assembly.layers);
 editor.set(1,true);
 assert.ok(!roof.visible);
 const home=spaceHome(stage,plan,state,{shared});
 const walk=home.visit();
 try{
  assert.ok(roof.visible);
  assert.equal(lampCount(),1);
  assert.equal(steam.userData.open,1);
  turn(0,1.57);walk.sync();
  assert.match(ui.textContent,/Закрыть.*F/);
  walk.use();
  assert.ok(state.saunaClosed&&state.saunaMoving&&!walk.plan.clear(...at(0,.86)));
  tick(120);assert.ok(steam.userData.open>0&&steam.userData.open<1);
  tick(1300);assert.equal(steam.userData.open,0);assert.ok(!state.saunaMoving);
  assert.ok(walk.click(turn(0,1.57,.054)));
  assert.ok(!state.saunaClosed&&state.saunaMoving&&!walk.plan.clear(...at(0,.86)));
  tick(1300);
  assert.ok(walk.plan.clear(...at(0,.86)));
  turn(0,.85);walk.sync();walk.use();
  assert.ok(!state.saunaClosed&&!jobs.size);
  assert.equal(walk.click(turn(-1.36,-.03)),false,'through side wall');
  assert.equal(walk.click(turn(0,.27,.68)),false,'through fixed timber jamb');
  turn(0,.27);walk.sync();walk.use();tick(1300);
  assert.equal(steam.userData.open,0);
  assert.ok(walk.click(turn(0,.27,-.054)));
  tick(90);
 }finally{
  walk.dispose();home.dispose();
 }
 assert.equal(jobs.size,0);
 assert.ok(!state.saunaMoving&&!state.saunaClosed);
 assert.equal(steam.userData.open,1);
 assert.equal(lampCount(),1);
 assert.equal(ui.onclick,null);
 globalThis.matchMedia=()=>({matches:true});
 const next=spaceHome(stage,plan,state,{shared}),again=next.visit();
 try{
  assert.equal(lampCount(),1);
  turn(0,1.57);again.sync();ui.onclick();
  assert.ok(state.saunaClosed&&!state.saunaMoving&&!jobs.size);
  assert.equal(steam.userData.open,0);
  assert.ok(!again.plan.clear(...at(0,.86)));
 }finally{again.dispose();next.dispose()}
 editor.dispose();
 assert.equal(lampCount(),0);
 assert.equal(scene.children.length,0);
 assert.ok(!('open' in plan.best.sauna));
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
});

test('HD7 · the real house threshold connects to the sauna on the dry route',t=>{
 const design=catalogDesign('hd7'),model=buildFrame(design);
 const options=normalizeAccessories(design.accessories),plans=deckPlan(model,options.deck);
 const mat=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,mat]));
 const entryPreview=buildEntry(plans,options,materials,model.faces,model);
 t.after(()=>{
  for(const g of [entryPreview,entryPreview.userData.portal])g?.traverse(o=>o.geometry?.dispose());
  mat.dispose();
 });
 const stage={model,entryPreview,plans,drawnFrame:withOpening(model,entryPreview)};
 const plan=spacePlan(model,{purpose:'pool',style:'honeycomb',poolMode:'sauna'},spaceEntry(stage));
 const s=plan.best.sauna;
 assert.ok(s);
 const pass=walkPassage(stage,1.62,null,walkBounds);
 const swing=entryPreview.userData.swing;
 if(swing)swing.angle=Math.PI/2;
 const path=plan.best.paths.find(p=>p.at(-1)===s.approach);
 const route=[plan.threshold,...path,s.door,[s.x,s.z]];
 let count=0,length=0;
 for(let i=1;i<route.length;i++){
  const [x,z]=route[i-1],[u,v]=route[i],dist=Math.hypot(u-x,v-z);
  const n=Math.max(1,Math.ceil(dist/.035));
  for(let j=0;j<=n;j++){
   const pos=plan.shell.world(x+(u-x)*j/n,z+(v-z)*j/n);
   assert.ok(pass(...pos)&&canOccupy(plan,...pos),'segment '+i+' at '+pos.join(','));
   count++;
  }
  length+=dist;
 }
 assert.equal(canOccupy(plan,...plan.shell.world(...s.door),{saunaClosed:true}),false);
 t.diagnostic(length.toFixed(2)+' m from house threshold · '+count+' walk probes');
});
