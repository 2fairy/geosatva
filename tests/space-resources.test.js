import test from 'node:test';
import assert from 'node:assert/strict';
import {spaceResources} from '../src/space-resources.js';

test('Black Sea household · two residents and one guest for all three days',()=>{
 const r=spaceResources();
 assert.deepEqual([r.climate,r.people,r.guests,r.peakPeople,r.days,r.water],['coast',2,1,3,3,55]);
 assert.deepEqual([r.dailyLitres,r.peakDailyLitres,r.litres,r.guestLitres,r.peakLitres],[110,165,330,165,495]);
 assert.deepEqual([r.dailyKwh,r.peakDailyKwh,r.kwh,r.guestKwh,r.peakKwh],[1.95,2.42,5.85,1.41,7.26]);
 assert.deepEqual([r.baseFoodLitres,r.dryFoodLitres,r.coldFoodLitres,r.foodLitres],[30,27,18,45]);
 assert.deepEqual([r.baseStorageLitres,r.storageLitres],[208,270]);
 const full=spaceResources({storageMode:'full'});
 assert.deepEqual([full.baseStorageLitres,full.storageLitres],[420,542]);
 for(const [items,total] of [[r.energy.base,r.dailyKwh],[r.energy.peak,r.peakDailyKwh]])
  assert.equal(Object.values(items).reduce((a,b)=>a+b)/1000,total);
});

test('zero guests avoids double-counting and time alone does not grow the wardrobe',()=>{
 const single=spaceResources({guests:0,days:1});
 assert.deepEqual([single.guestKwh,single.guestLitres],[0,0]);
 assert.equal(single.storageLitres,single.baseStorageLitres);
 assert.equal(single.foodLitres,single.baseFoodLitres);
 const week=spaceResources({guests:0,days:7});
 assert.equal(week.foodLitres,single.foodLitres*7);
 assert.equal(week.storageLitres,single.storageLitres);
 assert.equal(week.peakKwh,week.kwh);
 assert.equal(week.kwh,13.65);
});

test('people share fixed loads, extra cold storage changes the refrigerator count',()=>{
 const r=spaceResources({people:5,guests:1,days:12});
 assert.equal(r.fridges,1);
 assert.equal(r.peakFridges,2);
 assert.equal(r.energy.peak.refrigeration,2*r.energy.base.refrigeration);
 assert.equal(r.energy.peak.lighting,r.energy.base.lighting);
 assert.equal(r.guestKwh,(470+250)*12/1000);
 assert.equal(r.peakLitres,r.litres+r.guestLitres);
});

test('normalisation limits numeric inputs and discards malformed project values',()=>{
 const lo=spaceResources({people:0,guests:-5,days:-1,water:12});
 assert.deepEqual([lo.people,lo.guests,lo.days,lo.water,lo.peakLitres],[1,0,1,30,30]);
 const hi=spaceResources({people:22,guests:23,days:25,water:170});
 assert.deepEqual([hi.people,hi.guests,hi.days,hi.water,hi.peakLitres],[8,4,14,150,25200]);
 assert.equal(hi.peakFridges,3);
 assert.deepEqual(spaceResources({people:NaN,guests:Infinity,days:'10',water:null,climate:'__proto__'}),spaceResources());
});

test('climate changes advice only, no assumed rain catchment or HVAC budget',()=>{
 const climates=['coast','plain','foothills'].map(climate=>spaceResources({climate,water:77}));
 assert.equal(new Set(climates.map(c=>c.climateNotes.join(' '))).size,3);
 for(const r of climates){
  assert.ok(r.climateNotes.length&&r.climateNotes.every(s=>typeof s==='string'&&s.trim()));
  assert.equal(r.peakLitres,693);
  assert.equal(r.peakKwh,7.26);
  assert.equal(r.storageLitres,270);
 }
});
