import test from 'node:test';
import assert from 'node:assert/strict';
import {bill,amounts,readRate,checked} from '../src/project-budget.js';

const panels={cover:'panels',timberVolume:1.43416,opaqueArea:35.119,glassArea:4.639};

test('panel subtotal prices the gross window outlines, with separate triangular and shaped analogues',()=>{
 const rows=bill({...panels,system:'hexa',daylightArea:3.71});
 assert.deepEqual(rows.map(x=>[x.key,x.quantity,x.rate]),[
  ['wood',1.434,46725],['metal',35.12,518],['window',4.64,18200]]);
 assert.match(rows[0].spec,/45 × 95/);
 assert.deepEqual(amounts(rows),{lines:[67004,18192,84448],missing:0,subtotal:169644});
 assert.deepEqual(bill({...panels,system:'zome'}),rows);
 const triangles=bill({...panels,system:'tria'});
 assert.equal(triangles[2].rate,14200);
 assert.match(triangles[2].specEn,/triang/i);
 assert.equal(amounts(triangles).lines[2],65888);
 assert.deepEqual(bill({...panels,glassArea:0}),rows.slice(0,2));
});

test('rates can be cleared or overridden individually without changing other items',()=>{
 const rows=bill(panels);
 const cost=amounts(rows);
 const base=cost.lines[0]+cost.lines[1];
 assert.deepEqual(amounts(rows,{window:null}),{lines:[67004,18192,null],missing:1,subtotal:base});
 assert.equal(amounts(rows,{window:6000}).subtotal,base+27840);
 assert.equal(amounts(rows,{wood:null,metal:null,window:null}).subtotal,null);
 assert.equal(amounts(rows,{wood:0,metal:0,window:0}).subtotal,0);
 assert.equal(amounts(rows,{wood:-1,metal:Infinity,window:NaN}).missing,3);
});

test('pavilion cover includes the flap, portal length is removed from ribs, zipper and two sliders priced separately',()=>{
 const raw={timberVolume:1,glassArea:2,coverArea:78.278,ribLength:90.8,portalLength:5.22,zipLength:5.37,flapArea:2.5};
 for(const [cover,rate] of [['canvas',400],['film',43.33]]){
  const rows=bill({...raw,cover});
  assert.deepEqual(rows.map(r=>[r.key,r.quantity,r.unit,r.rate]),[
   [cover,78.28,'m²',rate],['rods',85.58,'m',98.39],['portal',5.22,'m',131],
   ['hardware',5.37,'m',700],['sliders',2,'pcs',250]]);
  assert.equal(amounts(rows).missing,0);
  assert.equal(amounts(rows).subtotal,Math.round(78.28*rate)+Math.round(85.58*98.39)+Math.round(5.22*131)+Math.round(5.37*700)+500);
  assert.equal(amounts(rows,{hardware:null}).missing,1);
 }
});

test('missing or inconsistent portal data cannot create extra steel or a negative rib quantity',()=>{
 const stats={cover:'canvas',ribLength:15,zipLength:0};
 for(const portalLength of [undefined,16,-2,NaN,null]){
  const rows=bill({...stats,portalLength});
  assert.deepEqual(rows.map(r=>[r.key,r.quantity]),[['rods',15]]);
  assert.match(rows[0].ru,/проём/i);
 }
 assert.deepEqual(bill({...stats,portalLength:15}).map(r=>[r.key,r.quantity]),[['portal',15]]);
 assert.deepEqual(bill({...stats,portalLength:5,ribLength:Infinity}),[]);
});

test('every catalogue rate has a bilingual description, supplier and editable monetary unit',()=>{
 assert.equal(checked,'17.12.2026');
 for(const row of [...bill(panels),...bill({...panels,system:'tria'}),
  ...['canvas','film'].flatMap(cover=>bill({cover,coverArea:1,ribLength:10,portalLength:2,zipLength:3}))]){
  assert.ok(row.ru&&row.en&&row.spec&&row.specEn);
  assert.match(row.link,/^https:\/\//);
  assert.ok(row.rate>0);
  assert.equal(readRate(String(row.rate)),row.rate);
 }
});

test('rates support decimal commas and distinguish missing from invalid values',()=>{
 assert.equal(readRate('1 205,75'),1205.75);
 assert.equal(readRate('12.6'),12.6);
 assert.equal(readRate(''),null);
 assert.equal(readRate('0'),0);
 for(const invalid of ['-2','0.007','1e9','XX','1.2.3','1,,5','10000000000'])assert.ok(Number.isNaN(readRate(invalid)));
});
