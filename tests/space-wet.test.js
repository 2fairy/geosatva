import {condensation} from '../src/space-humidity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExample,switchCover} from '../src/space-use.js';
import {spaceSettings,layoutKey} from '../src/space-settings.js';
import {purposePanel} from '../src/space-purpose-ui.js';

test('wet rooms use panels even if opening a saved film project. Dry studios retain film',()=>{
 for(const cover of ['film','canvas','panels']){
  const current=spaceSettings({cover,purpose:'pool',poolMode:'sauna',mix:['work'],places:16});
  assert.equal(current.cover,'panels');
  assert.equal(current.poolMode,'sauna');
  assert.equal(current.places,2);
  assert.deepEqual(current.mix,[]);
  assert.equal(switchCover(current,cover).cover,'panels');
  const box=purposePanel({plan:{},opt:current,t:s=>s,select:(title,key,values)=>key+JSON.stringify(values)});
  assert.doesNotMatch(box.cover,/film|canvas|плёнка/);
  assert.match(box.primary,/Бассейн и баня/);
  assert.equal(spaceSettings({cover,purpose:'work'}).cover,cover);
 }
 assert.equal(spaceSettings({purpose:'pool',poolMode:'alien'}).poolMode,'plunge');
 for(const [id,mode] of [[18,'plunge'],[22,'sauna'],[23,'basin']]){
  const cfg=projectExample(String(id)),s=spaceSettings(cfg.settings);
  assert.equal(s.purpose,'pool');assert.equal(s.poolMode,mode);
  assert.equal(s.cover,'panels');assert.equal(cfg.camera,'use-pool');
 }
});

test('readings are optional, finite and change no geometry',()=>{
 const settings=spaceSettings({purpose:'pool'}),k=layoutKey(settings);
 assert.equal(settings.poolSurface,null);
 assert.equal(layoutKey(spaceSettings({...settings,poolAir:26,poolRH:66,poolSurface:15})),k);
 assert.notEqual(layoutKey(spaceSettings({...settings,poolMode:'sauna'})),k);
 assert.equal(spaceSettings({...settings,poolSurface:0}).poolSurface,0);
 assert.equal(spaceSettings({...settings,poolSurface:NaN}).poolSurface,null);
 assert.equal(spaceSettings({...settings,poolRH:140}).poolRH,100);
});

test('local surface check distinguishes missing, dew, small margin and dry face',()=>{
 const measured=condensation({poolAir:28,poolRH:55});
 assert.ok(Math.abs(measured.dew-18.1)<.06);
 assert.equal(measured.condition,'unknown');
 assert.equal(measured.margin,null);
 for(const [poolSurface,expected] of [[16,'wet'],[19,'close'],[20.3,'above']]){
  assert.equal(condensation({poolSurface}).condition,expected);
 }
 const saturated=condensation({poolAir:23.1,poolSurface:23.1,poolRH:100});
 assert.equal(saturated.condition,'wet');
 assert.ok(Math.abs(saturated.margin)<1e-9);
});
