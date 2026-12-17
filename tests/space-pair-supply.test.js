import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {spaceResources} from '../src/space-resources.js';
import {utilityStudy} from '../src/space-utility.js';

const duo=buildFrame(catalogDesign('twins'));
const entry={yaw:-Math.PI*.2,x:3.97454,z:.41196,width:.926,height:2.108};
function study(waterSource,options={}){
 const plan=spacePlan(duo,{people:4,guests:1,waterSource,...options},entry);
 assert.ok(plan.annex,plan.error);
 const bay=utilityStudy(plan).bays.find(q=>q.name==='utility');
 assert.equal(bay.access,'hatch');
 return {tank:plan.best.tank,bay,need:spaceResources(plan.settings).peakLitres};
}

test('one shared tank supplies both domes, including a guest in the primary dome',()=>{
 const {tank,bay,need}=study('tank');
 assert.equal(need,825);
 assert.equal(tank.required,need);
 assert.equal(tank.litres,need);
 assert.equal(bay.litres,need);
});

test('the tank keeps peak demand when the shared utility niche is too small',()=>{
 const {tank,bay,need}=study('tank',{guests:2,water:50,days:7,second:'work'});
 assert.equal(need,2100);
 assert.equal(tank.required,need);
 assert.ok(tank.capacity>0&&tank.capacity<need);
 assert.equal(tank.litres,tank.capacity);
 assert.equal(bay.litres,tank.capacity);
 assert.ok(tank.height<=.71);
});

test('mains free up the common niche, and the optional buffer stays at 60 litres',()=>{
 const mains=study('mains');
 assert.equal(mains.tank,undefined);
 assert.equal(mains.bay.kind,'storage');
 const {tank,bay}=study('reserve',{days:7,second:'living'});
 assert.equal(tank.required,60);
 assert.equal(bay.litres,60);
});
