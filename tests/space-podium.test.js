import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {roomAction} from '../src/space-actions.js';
import {overlaps} from '../src/space-zones.js';
import {spaceLiving} from '../src/space-living.js';
import {BASE,TABLE,podiumStock} from '../src/space-podium-layout.js';
import {setSofa} from '../src/space-sectional.js';

const model=buildFrame(catalogDesign('hd6'));
const layout=options=>spaceStudy(model,{loungeMode:'podium',...options},{x:-.209,z:3.455,width:.926});
for(const cinema of [false,true])test('folding room replaces sofa and side table inside one footprint, cinema='+cinema,async()=>{
 const p=layout({cinema}),c=p.best,q=c.podium;
 assert.ok(q&&c.sofaBed);
 assert.equal(!!c.coffeeBox,false);
 assert.equal(!!c.tea,false);
 assert.equal(c.chairs?.length,0);
 assert.equal(c.capacity,c.permanent+1);
 for(const box of c.occupied)if(box!==c.seatBox)assert.ok(!overlaps(box,q.box));
 const root=spaceLiving(p),layers={living:root,guest:new T.Group()};
 assert.ok(!root.getObjectByName('Диван'));
 assert.ok(root.userData.chest.litres>0);
 const {setTable}=await import('../src/space-podium.js');
 const door=root.getObjectByName('Стол из стены'),arm=root.getObjectByName('Вторая створка');
 assert.ok(door&&arm);
 const plate=door.getObjectByName('Зеркало стола'),frame=door.getObjectByName('Поворотное зеркало');
 assert.ok(plate&&frame&&plate.parent===frame);
 const bounds=()=>{root.updateMatrixWorld(true);return new T.Box3().setFromObject(door,true)};
 for(let i=0;i<=20;i++){
  setTable(root,i/20);
  const a=bounds();
  const normal=new T.Vector3(0,-1,0).transformDirection(plate.matrixWorld);
  if(!i)assert.ok(normal.y>.19&&normal.y<.36,'closed mirror should reflect the room above the floor');
  if(i>=6)assert.ok(Math.abs(frame.rotation.x)<1e-8,'mirror must be flush when the table unfolds');
  assert.ok(a.min.y>=BASE.top-1e-5&&a.max.y<=q.mountTop);
  assert.ok(a.min.x>=q.sweep[0]&&a.max.x<=q.sweep[1]&&a.min.z>=q.sweep[2]&&a.max.z<=q.sweep[3]);
  const tip=arm.localToWorld(new T.Vector3(0,-.012,.432));
  assert.ok(Math.abs(tip.y-TABLE.axisY)<1e-6);
 }
 assert.ok(Math.abs(bounds().min.y-BASE.top)<1e-5);
 const stock=podiumStock(p);
 assert.equal(stock.rows.find(q=>q.key==='cell').count,18);
 assert.ok(stock.area>stock.covers&&stock.covers>0);
 const cells=root.getObjectByName('Ступени из сот').children;
 assert.equal(cells.length,3);
 const heights=cells.map(o=>new T.Box3().setFromObject(o,true).max.y);
 assert.ok(heights.some(y=>Math.abs(y-.288)<1e-5)&&heights.some(y=>Math.abs(y-.382)<1e-5));
 setTable(root,0);
 assert.ok(bounds().min.y>.36);
 setSofa(layers,{night:true});
 assert.equal(layers.guest.visible,true);
 root.updateMatrixWorld(true);
 const cases=cells.map(o=>new T.Box3().setFromObject(o,true));
 for(const a of cases){
  assert.ok(a.min.y>=BASE.bottom&&a.max.y<=BASE.top-BASE.skin);
  assert.ok(cases.every(b=>b===a||!a.intersectsBox(b)));
 }
 setSofa(layers,{night:false});
 assert.ok(cells.every(o=>o.position.y>=BASE.top));
});
test('only one transform may occupy the daybed at a time',()=>{
 const state={};
 for(const choice of ['table','night','chest','drawer','night','table']){
  roomAction(state,choice);
  assert.deepEqual(['table','night','drawer','chest'].filter(k=>state[k]),[choice]);
 }
});
