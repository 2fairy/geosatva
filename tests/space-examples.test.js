import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExample,exampleProjects} from '../src/space-use.js';
import {spaceSettings} from '../src/space-plan.js';
import {catalogDesign} from '../src/house-catalog.js';

test('URL examples use the numbered CLI templates and keep a fresh copy of the input',()=>{
 for(const bad of ['',null,'0','-1','1.5','2e0',String(exampleProjects.length+1),'7foo','constructor'])assert.equal(projectExample(bad),null);
 for(const [i,[id,,,sample]] of exampleProjects.entries()){
  const entry=projectExample(String(i+1));
  assert.equal(entry.id,id);
  assert.equal(catalogDesign(id,entry.system).design,id);
  assert.deepEqual(spaceSettings(entry.settings),spaceSettings(sample));
  if(entry.settings.mix)entry.settings.mix.length=0;
  assert.deepEqual(projectExample(String(i+1)).settings,sample);
 }
 const winter=projectExample('7');
 assert.equal(winter.id,'hd7');
 assert.equal(winter.settings.purpose,'garden');
 assert.equal(winter.camera,'entry');
 assert.deepEqual(winter.settings.mix,['tea']);
 assert.equal(projectExample('9').camera,'outside');
 const children=projectExample('11');
 assert.equal(children.id,'twins');
 assert.equal(spaceSettings(children.settings).second,'kids');
 assert.equal(projectExample('12').settings.second,'living');
 assert.equal(projectExample('13').settings.second,'sleep');
 assert.equal(projectExample('14').id,'hd8');
});

test('changing plants leaves both fitted layouts intact and invalidates their 3D views',async()=>{
 const {withPlanting}=await import('../src/space-use.js');
 const plan={settings:spaceSettings({purpose:'garden'}),best:{items:[{x:1,z:2}]},
  annex:{settings:spaceSettings({purpose:'tea',mix:['garden']}),best:{items:[]}}};
 const copy=withPlanting(plan,'bloom');
 assert.notEqual(copy,plan);
 assert.notEqual(copy.annex,plan.annex);
 assert.equal(copy.best,plan.best);assert.equal(copy.annex.best,plan.annex.best);
 assert.equal(copy.annex.settings.purpose,'tea');
 assert.equal(copy.annex.settings.planting,'bloom');
 assert.equal(copy.settings.planting,'bloom');
 assert.equal(plan.settings.planting,'kasane');assert.equal(plan.annex.settings.planting,'kasane');
 assert.equal(withPlanting(copy,'bloom'),copy);
 const error={error:'approach'};
 assert.equal(withPlanting(error,'fern'),error);
});

test('trying a textile cover and reloading the project preserves the panel home',async()=>{
 const {switchCover}=await import('../src/space-use.js');
 const {projectFile,readProject}=await import('../src/project-file.js');
 const original=spaceSettings({purpose:'home',mix:['art','work'],variant:2,seed:981,windows:'wide',people:3});
 const shelter=spaceSettings(switchCover(original,'canvas'));
 assert.equal(shelter.purpose,'empty');
 assert.deepEqual(shelter.mix,[]);
 const c={...catalogDesign('hd7','hexa'),space:spaceSettings(switchCover(shelter,'film'))};
 const saved=readProject(projectFile({c,active:1})).c.space;
 assert.deepEqual(spaceSettings(switchCover(saved,'panels')),original);
 assert.equal(original.cover,'panels');
 const garden=spaceSettings({...saved,purpose:'garden',mix:['tea']});
 assert.equal(garden.panelLayout,undefined);
 assert.equal(spaceSettings(switchCover(garden,'panels')).purpose,'garden');
 const empty=spaceSettings(projectExample('9').settings);
 assert.equal(spaceSettings(switchCover(empty,'panels')).purpose,'empty');
});

test('hidden panel settings are bounded and apply only to vacant shelters',()=>{
 const panelLayout={mix:['home','garden','garden','__proto__','work','music'],variant:400,people:8};
 const tent=spaceSettings({cover:'film',purpose:'empty',panelLayout});
 assert.deepEqual(tent.panelLayout,{mix:['garden','work'],variant:5});
 for(const purpose of ['home','empty','work'])assert.equal(spaceSettings({purpose,panelLayout}).panelLayout,undefined);
 assert.equal(spaceSettings({...tent,panelLayout:'invalid'}).panelLayout,undefined);
});

test('layout identity distinguishes changes to the fitted volume and preserves manual openings',async()=>{
 const {layoutKey}=await import('../src/space-settings.js');
 const m=spaceSettings({waterSource:'mains'});
 for(const key of ['days','climate','water','power','flow','delta','eff','style','planting','skinRate','panelLayout'])
  assert.equal(layoutKey(m),layoutKey({...m,[key]:'test'}),key);
 for(const key of ['seed','width','people','purpose','cover','waterSource','level','heat','supply','windows','screens','variant','boiler','trellis','mix'])
  assert.notEqual(layoutKey(m),layoutKey({...m,[key]:'test'}),key);
 for(const key of ['water','days']){
  const tank={...m,waterSource:'tank'};
  assert.notEqual(layoutKey(tank),layoutKey({...tank,[key]:9}),key);
 }
 assert.notEqual(layoutKey(m),layoutKey(m,new Set()));
 assert.notEqual(layoutKey(m,new Set(['1/1'])),layoutKey(m,new Set(['1/2'])));
});

test('finishes in adjoining rooms follow one project without overwriting separate uses',async()=>{
 const {withFinishes}=await import('../src/space-use.js');
 const home=spaceSettings({mix:['garden']});
 const plan={settings:home,best:{},annex:{settings:spaceSettings({purpose:'garden'}),best:{}}};
 assert.equal(withFinishes(plan,{...home,days:12}),plan);
 const next=withFinishes(plan,{...home,style:'timber',planting:'fibre'});
 assert.equal(next.best,plan.best);assert.equal(next.annex.best,plan.annex.best);
 assert.equal(plan.settings.style,'capsule');assert.equal(next.settings.style,'timber');
 assert.equal(next.annex.settings.purpose,'garden');assert.equal(next.annex.settings.planting,'fibre');
 assert.equal(next.annex.settings.style,'timber');
});

test('studio and gallery links resolve complete projects, including the faceting and camera',()=>{
 for(const id of ['12','13'])assert.equal(projectExample(id).camera,'annex');
 for(const [number,id,system,purpose,camera] of [
  ['24','td7','tria','music','entry'],['25','td5','tria','work','entry'],
  ['26','zd8','zome','library','entry'],['27','gallery11','tria','yoga','entry'],
  ['28','td7','tria','garden','entry']
 ]){
  const item=projectExample(number);
  assert.equal(item?.id,id);
  assert.equal(item.system,system);
  assert.equal(item.camera,camera);
  assert.equal(item.settings.purpose,purpose);
  assert.equal(catalogDesign(id,item.system).system,system);
 }
});
