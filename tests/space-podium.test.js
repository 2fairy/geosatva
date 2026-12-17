import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {roomAction} from '../src/space-actions.js';
import {overlaps} from '../src/space-zones.js';
import {spaceLiving} from '../src/space-living.js';
import {extraBed} from '../src/space-sleep.js';
import {BASE,CELL,TABLE,podiumStock,podiumLayout} from '../src/space-podium-layout.js';
import {setSofa} from '../src/space-sectional.js';

const model=buildFrame(catalogDesign('hd6'));
const layout=options=>spaceStudy(model,{loungeMode:'podium',...options},{x:-.209,z:3.455,width:.926});
// InstancedMesh bounds include empty corners around a rotated pair of
// rails. Check the actual Sculta vertices in the joinery coordinate frame.
function envelope(part,reference,check){
 const result=new T.Box3(),v=new T.Vector3(),m=new T.Matrix4(),local=reference.matrixWorld.clone().invert();
 part.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const p=mesh.geometry.attributes.position;
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld)}
   else m.copy(mesh.matrixWorld);
   m.premultiply(local);
   for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j).applyMatrix4(m);
    result.expandByPoint(v);check?.(v);
   }
  }
 });
 return result;
}
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
for(const cinema of [false,true])test('folding room replaces sofa and side table inside one footprint, cinema='+cinema,async()=>{
 const p=layout({cinema,seed:+cinema}),c=p.best,q=c.podium;
 assert.ok(q&&c.sofaBed);
 const room=podiumLayout(p);
 assert.equal(room.seats.length,2);
 for(const seat of room.seats){
  assert.ok(seat.top-BASE.top>=.37,'measure sitting height above the foot deck');
  assert.ok(q.table[2]-seat.top>=.25&&q.table[2]-seat.top<=.30);
  near(Math.abs(seat.x)-seat.radius-TABLE.width/2,.05);
 }
 assert.equal(!!c.coffeeBox,false);
 assert.equal(!!c.tea,false);
 assert.equal(c.chairs?.length,0);
 assert.equal(c.capacity,c.permanent+1);
 for(const box of c.occupied)if(box!==c.seatBox)assert.ok(!overlaps(box,q.box));
 const root=spaceLiving(p),layers={living:root,guest:extraBed(c.sofaBed,q.top-.27,p.seed,true)};
 assert.ok(!root.getObjectByName('Диван'));
 assert.ok(root.userData.chest.litres>0);
 const {setTable}=await import('../src/space-podium.js');
 const door=root.getObjectByName('Стол из стены'),arm=root.getObjectByName('Вторая створка');
 assert.ok(door&&arm);
 const slider=arm.getObjectByName('Выдвижная опора'),local=door.parent;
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
  if(arm.rotation.x>0)near(-slider.position.y,TABLE.folded);
  if(!i){
   const folded=envelope(door.getObjectByName('Складная опора'),local);
   assert.ok(folded.min.z>-.6075&&folded.max.z<-.5875,'between the back panel and folded leaf');
   assert.ok(folded.max.y<TABLE.axisY+TABLE.leaf);
  }
 }
 assert.ok(Math.abs(bounds().min.y-BASE.top)<1e-5);
 near(envelope(slider,local).min.y,BASE.top);
 near(-slider.position.y-TABLE.folded,.232);
 const stock=podiumStock(p);
 assert.equal(stock.rows.find(q=>q.key==='cell').count,18);
 assert.ok(stock.area>stock.covers&&stock.covers>0);
 const cells=root.getObjectByName('Ступени из сот').children;
 assert.equal(cells.length,3);
 const heights=cells.map(o=>new T.Box3().setFromObject(o,true).max.y);
 assert.equal(heights.filter(y=>Math.abs(y-.532)<1e-5).length,2);
 const stands=room.seats.map((s,i)=>root.getObjectByName('Опора табурета '+(i+1)));
 const checkDay=()=>{
  root.updateMatrixWorld(true);
  for(const [i,s] of room.seats.entries()){
   const stack=cells.filter(o=>o.position.x===s.x);
   assert.equal(stack.length,s.count);
   const stand=envelope(stands[i],local);
   near(stand.min.y,BASE.top,.0003);
   near(stand.max.y,stack[0].position.y,.0003);
   near(stand.max.y-stand.min.y,s.rise,.0006);
   if(stack.length===2)near(envelope(stack[0],local).max.y,stack[1].position.y);
   near(envelope(stack.at(-1),local).max.y,s.top);
  }
 };
 checkDay();
 setTable(root,0);
 assert.ok(bounds().min.y>.36);
 setSofa(layers,{chest:true});
 root.updateMatrixWorld(true);
 for(const {box:[l,r,a,b]} of room.chest.boxes){
  const ray=new T.Raycaster(new T.Vector3((l+r)/2,1.4,(a+b)/2),new T.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(root,true)[0].object.geometry.name,'Sculta · upholstery');
 }
 setSofa(layers,{night:true});
 assert.equal(layers.guest.visible,true);
 root.updateMatrixWorld(true);
 const bed=new T.Box3().setFromObject(layers.guest,true);
 near(bed.min.y,BASE.top);
 assert.ok(bed.max.y<bounds().min.y);
 const cases=[...cells,...stands].map(o=>{
  const base=room.bases.find(b=>Math.abs(b.x-o.position.x)<1e-5);
  return envelope(o,local,({x,z})=>{
   const d=-z;
   assert.ok(Math.min(x-base.l,base.r-x,d-base.front,base.back-d)>BASE.skin);
   if(base.cut)assert.ok(((base.w/2-base.side*(x-base.x)-base.cut)*Math.sqrt(3)+d-base.front)/2>BASE.skin);
  });
 });
 for(const a of cases){
  assert.ok(a.min.y>BASE.bottom&&a.max.y<BASE.top-BASE.skin);
  assert.ok(cases.every(b=>b===a||!a.intersectsBox(b)));
 }
 for(const box of cases.slice(-2))near(box.max.y-box.min.y,CELL.folded);
 setSofa(layers,{night:false});
 assert.ok(cells.every(o=>o.position.y>=BASE.top));
 checkDay();
});
test('only one transform may occupy the daybed at a time',()=>{
 const state={};
 for(const choice of ['table','night','chest','drawer','night','table']){
  roomAction(state,choice);
  assert.deepEqual(['table','night','drawer','chest'].filter(k=>state[k]),[choice]);
 }
});
