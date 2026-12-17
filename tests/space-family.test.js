import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceSettings,spacePlan} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {area,cutBox} from '../src/space-contours.js';
import {overlaps} from '../src/space-zones.js';
import {bottomFridge} from '../src/space-counter-run.js';
import {measures,improves,profileTrials} from '../src/space-search.js';

const home=buildFrame(catalogDesign('hd6'));
const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
test('the coastal household keeps the double bed, a usable guest sofa and a full wardrobe across seeds',()=>{
 const opt=spaceSettings();
 assert.deepEqual([opt.people,opt.guests,opt.days,opt.waterSource,opt.climate],[2,1,3,'mains','coast']);
 for(const seed of [0,1,2,3,4,7,9,13,16,20,23]){
  const p=spaceStudy(home,{seed,storageMode:'full'},entry),c=p.best;
  assert.equal(c.unplaced,0,'seed '+seed);
  assert.ok(c.wardrobe&&c.storageLitres>=542&&c.sofaBed,'seed '+seed);
  assert.equal(c.tank,undefined);
  assert.ok(c.studio&&c.prep>=.6&&bottomFridge(c));
  assert.ok(!c.occupied.some(b=>b!==c.seatBox&&b!==c.coffeeBox&&overlaps(b,c.sofaBed)));
 }
});
test('a larger dome fits one double per floor and reports the precise shortage above capacity',()=>{
 const large=buildFrame(catalogDesign('hd8'));
 const p=spaceStudy(large,{people:4,guests:1}),c=p.best;
 assert.equal(c.permanent,4);
 assert.equal(c.capacity,5);
 assert.equal(c.unplaced,0);
 assert.deepEqual(c.extraBeds,[]);
 assert.equal(c.secondary.places,2);
 assert.equal(c.secondary.width,1.4);
 assert.ok(!overlaps(c.secondary.bed,c.sofaBed));
 assert.ok(p.shell.ceiling(c.secondary.bed)>=1.5&&p.shell.ceiling(c.secondary.clear)>=2);
 assert.ok(Math.abs(area(cutBox(p.bands.seated,c.secondary.bed))-2.8)<1e-6);
 const hole=c.flue?.hole?area(cutBox(c.high,c.flue.hole)):0;
 assert.ok(Math.abs(c.highArea-area(c.high)+area(cutBox(c.high,c.bed))+hole)<1e-6);
 const full=spaceStudy(home,{people:8,guests:4},entry).best;
 assert.ok(full.unplaced>0&&full.unplaced===12-full.capacity);
});
test('a bath is optional when it fits without losing a proper sofa and preparation span',()=>{
 const compact=spacePlan(home,{bath:'tub'},entry);
 assert.equal(compact.best.tub,false);
 const larger=buildFrame(catalogDesign('hd7'));
 assert.equal(spacePlan(larger).best.tub,false);
 const c=spacePlan(larger,{bath:'tub'}).best;
 assert.ok(c.tub&&c.bath[3]-c.bath[2]>=2.65&&c.sofaBed);
});
test('the shape search cannot claim a gain by sacrificing reserves, a bed, storage or appliances',()=>{
 const base=measures(spaceStudy(home,{},entry));
 const gain={...base,use:base.use+1};
 assert.ok(improves(gain,base));
 for(const k of ['fridge','boiler','gas'])assert.ok(!improves({...gain,[k]:false},base),k);
 const wood=measures(spaceStudy(home,{boiler:'wood',loungeMode:'podium'},entry));
 assert.ok(wood.stove&&wood.wood&&wood.podium&&!wood.gas&&!wood.boiler);
 for(const k of ['stove','wood','podium'])assert.ok(!improves({...wood,use:wood.use+1,[k]:false},wood),k);
 for(const k of ['prep','seat','capacity','storage'])assert.ok(!improves({...gain,[k]:base[k]-.1},base),k);
 assert.ok(!improves({...gain,tank:0},{...base,tank:60}));
});

test('the portal recheck preserves ranking and keeps distinct seeds at a shared skirt height',()=>{
 const choices=[
  {skirt:.8,seed:2,variant:1},{skirt:.8,seed:2,variant:0},
  {skirt:.8,seed:0,variant:0},{skirt:.7,seed:2,variant:0},
 ];
 assert.deepEqual(profileTrials(choices),[choices[0],choices[2],choices[3]]);
 assert.equal(choices.length,4);
});
