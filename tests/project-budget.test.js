import test from 'node:test';
import assert from 'node:assert/strict';
import {bill,amounts,readRate} from '../src/project-budget.js';

test('panel subtotal is the sum of displayed rows, with glazing left to the supplier',()=>{
 const rows=bill({cover:'panels',timberVolume:1.43416,opaqueArea:35.119,glassArea:4.639});
 assert.deepEqual(rows.map(x=>[x.key,x.quantity,x.rate]),[
  ['wood',1.434,45675],['metal',35.12,518],['window',4.64,null]]);
 const cost=amounts(rows);
 assert.equal(cost.subtotal,cost.lines[0]+cost.lines[1]);
 assert.equal(cost.missing,1);
 assert.equal(cost.lines[2],null);
 assert.equal(amounts(rows,{window:6000}).subtotal,cost.subtotal+27840);
 assert.equal(amounts(rows,{wood:null,metal:null}).subtotal,null);
 assert.equal(amounts(rows,{wood:0,metal:0,window:0}).subtotal,0);
 assert.equal(amounts(rows,{wood:-1,metal:Infinity,window:NaN}).missing,3);
});

test('pavilion prices only the membrane, never a hidden panel house',()=>{
 const raw={timberVolume:1,glassArea:2,coverArea:78.278,ribLength:90.8,flapArea:2.5};
 for(const [cover,rate] of [['canvas',400],['film',43.33]]){
  const rows=bill({...raw,cover});
  assert.deepEqual(rows.map(x=>x.key),[cover,'rods','hardware']);
  assert.equal(rows[0].quantity,78.28);
  assert.equal(rows[0].rate,rate);
  assert.equal(amounts(rows).missing,2);
  assert.equal(amounts(rows).subtotal,Math.round(78.28*rate));
  assert.equal(amounts(rows,{hardware:875}).missing,1);
 }
});

test('rates support decimal commas and distinguish missing from invalid values',()=>{
 assert.equal(readRate('1 205,75'),1205.75);
 assert.equal(readRate('12.6'),12.6);
 assert.equal(readRate(''),null);
 assert.equal(readRate('0'),0);
 for(const invalid of ['-2','0.007','1e9','XX','1.2.3','1,,5','10000000000'])assert.ok(Number.isNaN(readRate(invalid)));
});
