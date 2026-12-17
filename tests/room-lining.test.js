import test from 'node:test';
import assert from 'node:assert/strict';
import {spaceSettings,layoutKey} from '../src/space-settings.js';
import {withFinishes,projectExample,switchCover} from '../src/space-use.js';
import {spaceFinishes} from '../src/space-finishes.js';
import {interiorSettings} from '../src/project-catalogue.js';
import {makeDesign} from '../src/gallery.js';
import {projectFile,readProject} from '../src/project-file.js';
import {studyOptions} from '../scripts/sculta-house.mjs';

const study=raw=>({settings:spaceSettings(raw)});
test('padded lining is an independent interior choice retained in a saved design and Sculta',()=>{
 const original=spaceSettings({style:'timber',windows:'wide',people:2,seed:42});
 for(const [lining,type] of [['wood','WOOD'],['fabric','FABRIC'],['paint','LAMINATE']]){
  const c={...makeDesign('hd6'),space:spaceSettings({...original,lining})};
  const restored=readProject(projectFile({c,active:1})).c.space;
  assert.equal(restored.lining,lining);
  assert.equal(layoutKey(restored),layoutKey(original));
  assert.equal(spaceFinishes({settings:restored}).wall.type,type);
  const study=studyOptions(['hd6','--spaces','--lining='+lining]);
  assert.equal(study.settings.lining,lining);
  assert.ok(study.finishSuffix.includes(lining));
 }
 assert.throws(()=>studyOptions(['hd6','--spaces','--lining=<foo>']),/lining/);
 assert.equal(spaceSettings({lining:['fabric']}).lining,'auto');
});
test('a lining change updates both rooms without recomputing furniture or recolouring the floor',()=>{
 const main=study({purpose:'music'}),annex=study({purpose:'library'});
 const before={...main,annex,best:{},windows:{cells:new Set(['glass'])}};
 const next=withFinishes(before,{lining:'fabric'});
 assert.notEqual(before,next);
 assert.equal(next.best,before.best);
 assert.equal(next.windows,before.windows);
 for(const room of [next,next.annex])assert.equal(spaceFinishes(room).wall.type,'FABRIC');
 assert.equal(spaceFinishes(next).floor,spaceFinishes(main).floor);
 assert.equal(spaceFinishes(next.annex).frame,spaceFinishes(annex).frame);
 assert.equal(spaceFinishes(projectExample('24')).wall.type,'WOOD');
 assert.equal(spaceFinishes(projectExample('19')).wall.type,'WOOD');
});
test('wet rooms keep mineral walls and temporary covers have no panel lining',()=>{
 const c=spaceSettings({lining:'fabric'}),tent=switchCover(c,'canvas');
 assert.equal(spaceFinishes({settings:tent}),null);
 assert.equal(spaceSettings(switchCover(tent,'panels')).lining,'fabric');
 for(const purpose of ['pool','garden']){
  const plan=study({lining:'fabric',purpose});
  assert.notEqual(spaceFinishes(plan).wall.type,'FABRIC');
  if(purpose==='pool')assert.equal(spaceFinishes(plan).wall.type,'STONE');
 }
 const pool=interiorSettings(c,projectExample('22').settings);
 assert.equal(spaceFinishes({settings:pool}).wall.type,'STONE');
 assert.equal(spaceFinishes({settings:interiorSettings(c,projectExample('24').settings)}).wall.type,'FABRIC');
});
