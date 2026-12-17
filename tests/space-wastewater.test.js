import test from 'node:test';
import assert from 'node:assert/strict';
import {spaceSettings,layoutKey} from '../src/space-settings.js';
import {spaceSelect,spaceSection} from '../src/space-purpose-ui.js';
import {wastewater,drainagePanel} from '../src/space-wastewater.js';

const t=(ru,en)=>ru, row=(a,b)=>a+' '+b;
const panel=(opt,best,lang=t)=>drainagePanel({t:lang,opt,plan:{best},row,section:spaceSection,select:spaceSelect(lang,opt)});
const wc={w:1.9,d:1.25,door:{width:.85}};
const venue={activity:true,publicWC:wc,wcStatus:'placed'};
test('water supply is independent of sewage, which never changes the room envelope',()=>{
 const base=spaceSettings({waterSource:'mains'});
 assert.equal(base.sewage,'pending');
 for(const sewage of ['network','wc','combined']){
  const next=spaceSettings({...base,sewage,pumpingDays:8,flushSize:5,flushes:16,wasteDaily:500});
  assert.equal(next.sewage,sewage);
  assert.deepEqual(spaceSettings(JSON.parse(JSON.stringify(next))),next);
  assert.equal(layoutKey(base),layoutKey(next));
 }
 const bad=spaceSettings({sewage:'<img>',flushSize:500,pumpingDays:-1,flushes:Infinity,wasteDaily:'1'});
 assert.equal(bad.sewage,'pending');assert.equal(bad.pumpingDays,1);assert.equal(bad.flushSize,12);
 assert.equal(bad.flushes,0);assert.equal(bad.wasteDaily,0);
});
test('a separate WC tank counts flush water only, not the washbasin, pool, or grey water',()=>{
 const opt=spaceSettings({purpose:'pool',sewage:'wc',pumpingDays:7,flushSize:4,flushes:20,water:66});
 assert.deepEqual(wastewater(opt),{daily:80,period:560});
 const html=panel(opt,{...venue,pool:{litres:30000}});
 assert.match(html,/560 л/);assert.doesNotMatch(html,/30000|30 000|undefined/);
 assert.match(html,/смывов|смыв/i);assert.match(html,/отдельно/i);
 assert.match(panel(opt,venue,(_,en)=>en),/560 L/);
 assert.deepEqual(wastewater({...opt,flushes:0}),{daily:null,period:null});
 assert.doesNotMatch(panel({...opt,flushes:0},venue),/\b0 л\b|NaN/);
});
test('mixed household water is counted once, public attendance never comes from seating capacity',()=>{
 const opt=spaceSettings({people:2,guests:1,water:55,sewage:'combined',days:1,pumpingDays:3,flushes:17});
 assert.deepEqual(wastewater(opt),{daily:165,period:495});
 assert.match(panel(opt,{bath:[0,1]}),/495 л/);
 const publicRoom=spaceSettings({...opt,purpose:'music',places:4});
 assert.deepEqual(wastewater(publicRoom),{daily:null,period:null});
 assert.deepEqual(wastewater({...publicRoom,wasteDaily:145}),{daily:145,period:435});
 assert.equal(wastewater({...opt,sewage:'network'}),null);
 assert.doesNotMatch(panel({...opt,sewage:'network'},venue),/name="pumpingDays"/);
 assert.equal(panel(publicRoom,{activity:true,wcStatus:'not-applicable'}),'');
 assert.match(panel(publicRoom,{activity:true,wcStatus:'no-fit'}),/Санузел не поместился/);
 assert.doesNotMatch(panel(publicRoom,{activity:true,wcStatus:'no-fit'}),/name="sewage"/);
});
