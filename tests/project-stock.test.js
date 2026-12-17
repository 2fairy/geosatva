import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStock,projectSource,projectDetails} from '../scripts/project-source.mjs';
import {linerArea} from '../src/opening-model.js';
import {houses} from '../src/showcase.js';
import {defaultTrip,pricedLoad,delivery,transportTotal} from '../src/project-shipping.js';
import {bill,amounts,costGroups} from '../src/project-budget.js';

test('material quantities use physical parts, including the terrace, not the gross footprint',()=>{
 const p=[[0,0,0],[3,0,0],[3,0,1],[1,0,1],[1,0,4],[0,0,4]];
 const make=(kind,extra)=>({p,kind,thickness:.05,...extra});
 const parts=[make('pile'),make('pile',{terrace:true}),make('cap'),make('board',{terrace:true}),make('board'),
  make('layer',{name:'Пеноплекс'}),make('layer',{name:'Бетонная стяжка с тёплым полом'}),
  ...['starter','beam','brace','joist','sleeper'].map(kind=>make(kind))];
 const stock=baseStock({parts});
 assert.equal(stock.piles,2);
 assert.equal(stock.deckArea,6);
 assert.equal(stock.insulationArea,6);
 assert.ok(Math.abs(stock.joistVolume-1.5)<1e-10);
 assert.ok(Math.abs(stock.floorVolume-.3)<1e-10);
 const rows=bill({cover:'panels',...stock});
 assert.equal(rows.find(r=>r.key==='insulation').quantity,2);
 assert.equal(bill({cover:'panels',insulationArea:9.70}).at(0).quantity,2);
 assert.equal(bill({cover:'panels',insulationArea:9.71}).at(0).quantity,3);
 assert.deepEqual(bill({cover:'panels',...baseStock({parts:[]})}),[]);
});

test('inner surface uses the same opening, excluding glass, floor and the door cut, adding returns once',()=>{
 const f={faceKey:'a',n:[0,0,1],p:[[0,0,1],[4,0,1],[4,3,1],[0,3,1]]};
 const other={...f,faceKey:'b'};
 const cut={local:p=>p,planes:[([x])=>x-1,([x])=>2-x,([,y])=>2-y]};
 const opening={cut,takeoff:{liningArea:.5}};
 const model={faces:[f,other,{...f,bottom:true}]};
 assert.ok(Math.abs(linerArea(model,new Set(['b']),opening)-10.5)<1e-7);
 assert.equal(linerArea(model,new Set(['a','b'])),0);
});

test('HD6 retail example includes 9 + 15 supports, boards, lining and complete packs',async t=>{
 const s=await projectSource(houses.find(item=>item.id==='glade'));
 t.after(s.dispose);
 const {base}=projectDetails(s);
 const rows=bill(s.stats);
 const items=Object.fromEntries(rows.map(row=>[row.key,row]));
 assert.equal(items.pile.quantity,base.piles.length+base.terrace.piles.length);
 assert.equal(items.pile.quantity,24);
 assert.equal(items.deck.quantity,71.22);
 assert.equal(items.floor.quantity,.888);
 assert.equal(items.insulation.quantity,8);
 assert.equal(items.screed.quantity,117);
 assert.equal(items.lining.quantity,25);
 assert.equal(items.joists.quantity,3.317);
 assert.equal(items.metal.quantity,73.95);
 assert.equal(items.window.rate,25600);
 assert.equal(items.window.quantity,22.6);
 const priced=amounts(rows);
 assert.equal(priced.missing,0);
 assert.equal(priced.subtotal,1168530);
 const groups=costGroups(rows,priced.lines);
 assert.deepEqual(groups.map(g=>g.sum),[132504,578560,306052,151414]);
 assert.deepEqual(groups.flatMap(g=>g.items).sort((a,b)=>a-b),rows.map((r,i)=>i));
 const kg=pricedLoad(s.stats,rows);
 assert.equal(kg,6222);
 const freight=delivery({...defaultTrip('panels'),kg});
 assert.equal(transportTotal(priced,freight),1212730);
 assert.equal(transportTotal(amounts(rows,{window:items.window.alternative.rate}),freight),1045490);
 assert.equal(costGroups(rows,amounts(rows,{pile:null}).lines).find(g=>g.key==='base').sum,null);
});
