import test from 'node:test';
import assert from 'node:assert/strict';
import {householdChoices,householdPanel} from '../src/space-household-ui.js';
import {purposePanel,spaceSelect,useSummary} from '../src/space-purpose-ui.js';
import {spaceSettings} from '../src/space-settings.js';

const ru=a=>a,en=(_,b)=>b;
const row=(a,b)=>a+' '+b;
const plan={best:{permanent:2,sofaBed:true,wardrobe:{},storageLitres:500,sofa:{litres:50}}};
const select=(_,key,items)=>key+'['+items.map(([id])=>id).join(',')+']';

test('supplies can be opened for every supported duration and report the full stay',()=>{
 for(const [t,litres,days] of [[ru,'165 л',1],[en,'2310 L',14]]){
  const opt=spaceSettings({days});
  const html=householdPanel({t,plan,opt,row,select,fmt:String,mode:'resources'});
  assert.ok(html.includes('days[1,2,3,4,5,6,7,8,9,10,11,12,13,14]'));
  assert.ok(html.includes(litres));
  assert.match(html,/role="status".*<details class="space-section" data-section="stores">/s);
  assert.equal((html.match(/<details/g)??[]).length,(html.match(/<\/details>/g)??[]).length);
  assert.doesNotMatch(html,/undefined|NaN/);
 }
});

test('the installed beds and the capacity available after a layout change remain distinct',()=>{
 const room={...plan,presets:{residents:[1,2,3,4],guests:[0,1]}};
 const opt=spaceSettings({people:2,guests:1});
 const html=householdChoices({t:ru,plan:room,opt,select});
 assert.match(html,/people\[1,2,3,4\]/);
 assert.match(html,/guests\[0,1\]/);
 const report=householdPanel({t:ru,plan:room,opt,row,select,fmt:String,mode:'volume'});
 assert.match(report,/2 \+ 1 на диване/);
 assert.doesNotMatch(report,/нет мест|не хватает/i);
});

test('a saved request above the validated activity capacity never becomes a selectable preset',()=>{
 const opt=spaceSettings({purpose:'tea',places:16});
 const room={presets:{places:[2,4]},best:{activity:true,places:4}};
 const html=purposePanel({t:en,plan:room,opt,select}).primary;
 assert.match(html,/places\[2,4\]/);
 assert.doesNotMatch(html,/16/);
});

test('native controls keep plain numbers, localized labels and a way to repair impossible requests',()=>{
 const room={...plan,presets:{residents:[1,2,3,4],guests:[0]}};
 const opt=spaceSettings({people:2,guests:1});
 for(const [t,caption,none] of [[ru,'Жильцы','Нет'],[en,'Residents','None']]){
  const html=householdChoices({t,plan:room,select:spaceSelect(t,opt)});
  assert.ok(html.includes('<span>'+caption+'</span><select name="people">'));
  assert.ok(html.includes('<option value="2" selected>2</option>'));
  assert.ok(html.includes('<option value="4">4</option>'));
  assert.doesNotMatch(html,/value="5"/);
  assert.ok(html.includes('<select name="guests"><option disabled selected value="">'));
  assert.ok(html.includes('<option value="0">'+none+'</option>'));
  const fixed=householdChoices({t,plan:room,select:spaceSelect(t,{...opt,guests:0})});
  assert.match(fixed,/<select name="guests" disabled><option value="0" selected>/);
 }
});

test('a shortfall stays visible outside the technical report for an activity',()=>{
 const opt=spaceSettings({purpose:'tea',places:6});
 const room={settings:opt,windows:{area:3},shell:{area:20},standingArea:16,
  best:{activity:true,places:4,unplaced:2,walk:{enclosed:0,reachable:12}}};
 const html=useSummary({t:ru,plan:room,opt,row,sq:String,fmt:String});
 assert.match(html,/4 из 6.*Не поместилось · 2.*<details class="space-section" data-section="space">/s);
 assert.match(html,/Доступно по проходу 12.*<\/details>$/s);
});
