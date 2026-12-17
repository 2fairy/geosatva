import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RenderBudget,renderRatio,renderPreference,setRenderPreference} from '../src/render-budget.js';

function drag(q,step,n,kind='room'){
 const seen=[];
 for(let i=0;i<n;i++)seen.push(q.frame(kind,q.clock=(q.clock??0)+step));
 return seen;
}
test('reduce one tier at a time for sustained drops, then recover with margin',()=>{
 const q=new RenderBudget();
 assert.equal(q.tier,2);
 assert.deepEqual([...new Set(drag(q,65,21))],[2,1,0]);
 drag(q,16.67,55);assert.equal(q.tier,0);
 drag(q,16.67,110);assert.equal(q.tier,1);
 drag(q,16.67,200);assert.equal(q.tier,2);
 drag(q,33.3,36);assert.ok(q.tier<2);
});
test('idle intervals, a missed frame and isolated paints cannot lower quality',()=>{
 const q=new RenderBudget();
 for(let i=0;i<30;i++){
  drag(q,550,1);drag(q,61,1);drag(q,16,6);drag(q,0,8);
  drag(q,89,1,'walk');
 }
 assert.equal(q.tier,2);
 drag(q,25,48);assert.equal(q.tier,2);
 drag(q,75,18);assert.equal(q.tier,0);
 drag(q,25,220);assert.equal(q.tier,0);
});
test('manual modes hold a stable level even across a walk and an idle pause',()=>{
 const q=new RenderBudget('smooth');
 assert.deepEqual([...new Set(drag(q,10,700))],[0]);
 q.select('detail');
 assert.deepEqual([...new Set(drag(q,80,40,'walk'))],[3]);
 q.select('auto');assert.equal(q.tier,2);
 assert.equal(q.frame('room',90000),2);
});
test('device preference has a safe default and never requires localStorage access',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 assert.equal(renderPreference(storage),'auto');
 assert.equal(setRenderPreference('smooth',storage),'smooth');
 assert.equal(renderPreference(storage),'smooth');
 assert.equal(setRenderPreference('bad',storage),'auto');
 assert.equal(renderPreference({getItem(){throw Error()}}),'auto');
 assert.equal(setRenderPreference('detail',{setItem(){throw Error()}}),'detail');
});
test('Retina budgets preserve the logical viewport and cap large drawing buffers',()=>{
 const normal=[0,1,2,3].map(i=>renderRatio(996,864,2,i,'room'));
 const walk=[0,1,2,3].map(i=>renderRatio(996,864,2,i,'walk'));
 assert.ok(normal.every((ratio,i)=>ratio>=walk[i]&&ratio<=2&&ratio>0));
 assert.ok(walk.every((x,i)=>!i||x>walk[i-1]));
 assert.ok(normal[2]<=1.2&&walk[2]<=1.05);
 assert.ok(renderRatio(5600,2980,2,0,'walk')**2*5600*2980<490000);
 assert.ok(renderRatio(374,511,3,1,'walk')>=1);
 assert.equal(renderRatio(996,864,1,3,'walk'),1);
 assert.ok(Number.isFinite(renderRatio(0,0,1,2,'walk')));
});
