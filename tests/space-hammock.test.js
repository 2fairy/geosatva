import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spacePlan} from '../src/space-plan.js';
import {loftParts} from '../src/space-sleep.js';
import {hammockPlan,hammockPanels,cords} from '../src/space-hammock-plan.js';
import {overlaps,deckTop,soffit,mid} from '../src/space-zones.js';
import {area,cutBox} from '../src/space-contours.js';

const model=buildFrame(catalogDesign('hd6'));
const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
const size=([l,r,a,b])=>(r-l)*(b-a);
let study;
const fixture=()=>study??=spaceStudy(model,{railMode:'net'},entry);

test('a hammock replaces only real hard floor, preserving the bed, curtain, beam, service mouth and the stair',()=>{
 const p=fixture(),c=p.best,h=c.hammock;
 assert.ok(h?.nets.length&&h.area>.7&&h.usableLoss>.3);
 const initial=spacePlan(model,{railMode:'net'},{...entry,glass:new Set()});
 assert.equal(initial.best.flue.key,c.flue.key);
 assert.deepEqual(initial.best.flue.points,c.flue.points);
 assert.ok(h.cordMetres>8&&h.view?.eye.every(Number.isFinite));
 const plain=spaceStudy(model,{railMode:'slats'},entry);
 assert.equal(plain.best.hammock,null);
 assert.deepEqual(plain.best.bed,c.bed);
 assert.deepEqual(plain.best.landing,c.landing);
 close(plain.best.upperArea-c.upperArea,h.usableLoss);
 close(plain.best.highArea-c.highArea,h.highLoss);
 close(p.useArea,p.standingArea-c.walk.pockets+c.upperArea);
 const panels=hammockPanels(c),reserved=[c.flue?.hole,c.services?.panel?.box].filter(Boolean);
 close(panels.hardArea+h.area+reserved.reduce((a,b)=>a+area(cutBox(c.deckShape,b)),0),area(c.deckShape));
 const keep=[c.bed,h.curtain,c.landing,c.stair,c.services?.riser?.box,...reserved,
  ...c.loft.posts.map(q=>q.box),...c.loft.beams.map(q=>q.box)].filter(Boolean);
 for(const {box} of h.nets){
  close(area(cutBox(c.deckShape,box)),size(box));
  assert.ok(![...keep,...panels.panels].some(q=>overlaps(q,box)));
 }
 for(const [i,box] of panels.panels.entries()){
  assert.ok(!reserved.some(q=>overlaps(box,q)));
  assert.ok(!panels.panels.slice(i+1).some(q=>overlaps(box,q)));
 }
 const [x,y,z]=h.view.eye;
 assert.ok(p.shell.ceiling([x-.02,x+.02,z-.02,z+.02])>y);
 assert.equal(hammockPlan(p,{...c,upper:false}),null);
 assert.equal(hammockPlan(p,{...c,loft:{...c.loft,posts:[]}}),null);
 assert.equal(hammockPlan(p,{...c,bed:[c.deckBox[0],c.deckBox[1],c.bed[2],c.deckBox[3]]}),null);
});

test('the model leaves an actual opening above the kitchen, with a sagging six-sided weave and continuous lacing',t=>{
 const p=fixture(),c=p.best,h=c.hammock;
 const root=loftParts(p);root.updateMatrixWorld(true);
 t.after(()=>root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()}));
 const net=root.getObjectByName('Гамак');
 assert.ok(net);
 let count=0,length=0,triangles=0,low=Infinity,high=-Infinity;
 net.traverse(o=>{
  if(!o.isInstancedMesh)return;
  assert.match(o.geometry.name,/^Sculta/);
  triangles+=o.count*o.geometry.attributes.position.count/3;
  for(let i=0;i<o.count;i++){
   const matrix=new T.Matrix4();o.getMatrixAt(i,matrix);
   assert.ok(matrix.determinant()>0);
   length+=new T.Vector3().setFromMatrixColumn(matrix,1).length();
   count++;
  }
 });
 let n=0;
 for(const q of h.nets)cords(q,(a,b)=>{
  low=Math.min(low,a[1],b[1]);high=Math.max(high,a[1],b[1]);n++;
 });
 close(length,h.cordMetres);
 assert.equal(count,n);
 assert.ok(triangles<18000&&low>soffit+.018&&high-low>.075);
 const [x,z]=mid(h.nets[0].box);
 const ray=new T.Raycaster(new T.Vector3(x,deckTop+.05,z),new T.Vector3(0,-1,0),0,.28);
 assert.ok(ray.intersectObject(root,true).every(q=>q.object.parent===net));
 const [u,v]=mid(c.bed);
 ray.ray.origin.set(u,deckTop+.05,v);
 const hit=ray.intersectObject(root,true)[0];
 assert.ok(hit);close(hit.point.y,deckTop);
});
