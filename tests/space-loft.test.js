import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {loftParts} from '../src/space-sleep.js';
import {loftPlan,loftFit} from '../src/space-loft-plan.js';
import {area,cutBox} from '../src/space-contours.js';
import {deckTop,standingHead,overlaps,mid} from '../src/space-zones.js';

const size=([l,r,a,b])=>(r-l)*(b-a);
const within=(shape,box)=>Math.abs(area(cutBox(shape,box))-size(box))<1e-7;
const fixture=()=>spacePlan(buildFrame(catalogDesign('hd6')),{},{
 x:-.209198373933257,z:3.454984288639912,width:.926
});
let study;
function setup(){
 const p=study??=fixture(),c=p.best;
 return {p,c,loft:c.loft};
}

test('HD6 · loft header meets two floor posts inside the deck and clears the kitchen, stair and every swept approach',()=>{
 const {p,c,loft}=setup(),{fit,posts,beams}=loft;
 assert.equal(posts.length,2);
 assert.equal(beams.length,1);
 assert.ok(loft.trim>0);
 assert.ok(fit.deckBox[3]>=Math.max(c.bed[3]+.15,c.landing[3]+.11));
 assert.ok(within(fit.deckShape,c.bed)&&within(fit.deckShape,c.landing));
 assert.ok(Math.abs(fit.upperArea-area(fit.usable)+area(cutBox(fit.usable,c.bed))-size(c.bed))<1e-7);
 assert.ok(Math.abs(fit.highArea-area(fit.high)+area(cutBox(fit.high,c.bed)))<1e-7);
 assert.equal(loft.walk.unusable,false);
 const beam=beams[0],r=p.width/2;
 assert.ok(beam.lo>=standingHead);
 for(const {box} of [...posts,beam]){
  assert.ok(within(fit.deckShape,box));
  assert.ok(p.shell.ceiling(box)>=deckTop);
 }
 for(const {box} of posts){
  assert.ok(c.occupied.includes(box));
  assert.ok(overlaps(beam.box,box));
  assert.ok(!c.occupied.some(other=>other!==box&&overlaps(other,box)));
  for(const path of c.paths)for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i];
   assert.ok(!overlaps(box,[Math.min(x,u)-r,Math.max(x,u)+r,Math.min(z,v)-r,Math.max(z,v)+r]));
  }
 }
 const [x,z]=mid(posts[0].box),[u]=mid(posts[1].box);
 assert.ok(Math.abs(loft.span-Math.abs(x-u))<1e-7);
 assert.ok(Math.abs(loft.overhang-(fit.deckBox[3]-z))<1e-7);
 assert.ok(Math.abs(loft.footprint-posts.reduce((sum,o)=>sum+size(o.box),0))<1e-7);
 assert.equal(p.useArea,p.standingArea-c.walk.pockets+c.upperArea);
});

test('a retained service opening and the rear water riser stay behind the header',()=>{
 const {p,c,loft}=setup(),[l,r,,front]=c.bath;
 const panel={box:[l+.2,l+.55,front-.45,front-.14]};
 const riser={box:[r-.35,r-.12,front-.48,front-.32]};
 const occupied=c.occupied.filter(q=>!loft.posts.some(post=>post.box===q));
 const layout=loftPlan(p,{...c,occupied,services:{panel,riser}});
 assert.ok(within(layout.fit.deckShape,panel.box));
 assert.equal(layout.posts.length,2);
 for(const part of [...layout.beams,...layout.posts]){
  assert.ok(!overlaps(part.box,panel.box)&&!overlaps(part.box,riser.box));
 }
});

test('the fit preserves a ceiling projector and never forces a column through an obstruction',()=>{
 const {p,c}=setup(),front=c.deckBox[3];
 const cinema={projector:[0,2.05,front-.133],center:[0,1.22,c.kitchen[3]+.019],top:1.955};
 const testCase={...c,cinema,occupied:[...c.occupied,[-10,10,c.z,front]]};
 assert.equal(loftFit(p,testCase).deckBox[3],front);
 const blocked=loftPlan(p,testCase);
 assert.equal(blocked.posts.length,0);
 assert.equal(blocked.beams.length,0);
 assert.equal(blocked.span,null);
 assert.ok(blocked.overhang>0);
 assert.equal(loftPlan(p,{upper:false}),null);
});

test('the upper edge of the cinema image clears the full beam depth',()=>{
 const {p,c,loft}=setup();
 const projector=[0,2.05,c.deckBox[3]-.133],center=[0,1.22,c.kitchen[3]+.019],top=1.955;
 const occupied=c.occupied.filter(q=>!loft.posts.some(post=>post.box===q));
 const [beam]=loftPlan(p,{...c,occupied,cinema:{projector,center,top}}).beams;
 assert.ok(beam);
 const lensZ=projector[2]-.115,t=(lensZ-beam.box[3])/(lensZ-center[2]);
 const lensTop=projector[1]+.015;
 assert.ok(t>0&&t<1);
 assert.ok(lensTop+(top-lensTop)*t<beam.lo);
});

test('rope and slat guards preserve the floor datum and leave the stair opening unobstructed',t=>{
 const {p,c,loft}=setup();
 const make=railMode=>{
  const root=loftParts({...p,settings:{...p.settings,railMode},best:{...c,...loft.fit,loft}});
  t.after(()=>root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()}));
  assert.equal(root.userData.railMode,railMode);
  return root;
 };
 const net=make('net'),slats=make('slats');
 const frame=net.getObjectByName('Опоры антресоли');
 assert.ok(frame&&frame.children.length);
 const plates=[];
 frame.traverse(o=>{
  if(!o.isInstancedMesh)return;
  assert.match(o.geometry.name,/^Sculta/);
  for(let i=0;i<o.count;i++){
   const m=o.instanceMatrix.array.subarray(i*16,i*16+16);
   if(m[13]<.012)plates.push([m[12],m[14]]);
  }
 });
 assert.equal(plates.length,loft.posts.length);
 for(const {box} of loft.posts){
  const [x,z]=mid(box);
  assert.ok(plates.some(([u,v])=>Math.hypot(x-u,z-v)<1e-5));
 }
 for(const root of [net,slats]){
  const slab=root.getObjectByName('Пол яруса').geometry;
  slab.computeBoundingBox();
  assert.ok(Math.abs(slab.boundingBox.max.y-deckTop)<1e-6);
 }
 assert.ok(net.getObjectByName('Обвязка фанерного яруса'));
 assert.ok(!net.getObjectByName('Перекрытие по панелям'));
 assert.ok(slats.getObjectByName('Перекрытие по панелям'));
 const web=net.getObjectByName('Канатная сетка');
 assert.ok(web&&!slats.getObjectByName('Канатная сетка'));
 let strands=0;
 web.traverse(o=>{
  if(!o.isInstancedMesh)return;
  assert.match(o.geometry.name,/^Sculta/);
  strands+=o.count;
  for(let i=0;i<o.count;i++){
   const m=o.instanceMatrix.array.subarray(i*16,i*16+16);
   assert.ok(m.every(Number.isFinite));
   const x=m[12],z=m[14];
   assert.ok(m[13]>=deckTop&&m[13]<deckTop+.56);
   if(Math.abs(x-c.sign*c.edge)<.06)assert.ok(z<c.landing[2]||z>c.landing[3]);
  }
 });
 assert.ok(strands>32);
});
