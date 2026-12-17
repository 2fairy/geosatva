import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {projectExample} from '../src/space-use.js';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {area,cutBox} from '../src/space-contours.js';
import {deckTop,soffit,landingMin,mid,overlaps} from '../src/space-zones.js';
import {loftParts} from '../src/space-sleep.js';
import {zoneAssembly} from '../src/space-model.js';
import {hammockPanels,cords} from '../src/space-hammock-plan.js';
import {deckMeasure} from '../src/space-kit.js';
import {packStudy,restoreStudy} from '../src/space-transfer.js';

const sample=projectExample('11'),design=exampleDesign(sample);
const model=buildFrame(design),options=normalizeAccessories(design.accessories);
const preview=buildEntry(deckPlan(model,options.deck),options,{},model.faces,model);
const entry=spaceEntry({entryPreview:preview});
for(const root of [preview,preview?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
const solve=(settings={},extra={})=>spaceStudy(model,{...sample.settings,...settings},{...entry,...extra});
const plain=solve({railMode:'slats'}),p=solve(),c=p.best;
const size=([l,r,a,b])=>(r-l)*(b-a);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
const within=(poly,box)=>close(area(cutBox(poly,box)),size(box));

test('HD6 Duo extends the parents’ loft with an adult-length net, not an extra bed',()=>{
 const h=c.hammock;
 assert.ok(p.familyDuo&&h&&c.loft.extension);
 assert.ok(h.area>2.05&&area(c.deckShape)>area(plain.best.deckShape)+5);
 const [{box}]=h.nets;
 assert.ok(box[1]-box[0]>=2.06&&box[3]-box[2]>=.96);
 assert.ok(p.shell.ceiling(box)>=deckTop+.90);
 within(c.deckShape,box);
 for(const key of ['bed','stair','landing'])assert.deepEqual(c[key],plain.best[key]);
 assert.equal(p.totals.capacity,plain.totals.capacity);
 assert.equal(plain.best.hammock,null);
 assert.equal(plain.best.loft.extension,undefined);
 assert.ok(c.flue&&plain.best.flue);
 assert.deepEqual(c.flue.points,plain.best.flue.points);
 assert.ok(!p.bands.windows.some(w=>overlaps(c.deckBox,w)));
 const {access,cross}=c.loft.extension;
 assert.ok(overlaps(access,c.landing)&&overlaps(cross,access));
 assert.ok(access[1]-access[0]>=.52&&cross[3]-cross[2]>=.5);
 for(const solid of [c.landing,access,cross]){
  within(c.usable,solid);
  assert.ok(p.shell.ceiling(solid)>=deckTop+landingMin);
  assert.ok(![c.bed,box,c.flue.hole].some(b=>overlaps(solid,b)));
 }
 for(const q of [c.stair,c.landing,h.curtain,c.flue.riser,c.services?.panel?.box,
  ...c.loft.posts.map(q=>q.box),...c.loft.beams.map(q=>q.box)].filter(Boolean))assert.ok(!overlaps(box,q));
 const [x,y,z]=h.view.eye;
 assert.ok(p.shell.ceiling([x-.03,x+.03,z-.03,z+.03])>y);
});

test('projected net, flue and rigid sheet are counted separately for both domes',()=>{
 const h=c.hammock;
 assert.ok(c.upperArea>plain.best.upperArea);
 const {panels,hardArea}=hammockPanels(c);
 for(const [i,box] of panels.entries()){
  assert.ok(!overlaps(box,h.nets[0].box));
  assert.ok(!panels.slice(i+1).some(b=>overlaps(box,b)));
 }
 const holes=[c.services?.panel?.box,c.flue.hole].filter(Boolean);
 close(hardArea+h.area+holes.reduce((v,b)=>v+area(cutBox(c.deckShape,b)),0),area(c.deckShape));
 close(deckMeasure(c),hardArea);
 close(c.upperArea,area(c.usable)+size(c.bed)-area(cutBox(c.usable,c.bed))-h.usableLoss-area(cutBox(c.usable,c.flue.hole)));
 close(c.highArea,area(c.high)-area(cutBox(c.high,c.bed))-h.highLoss-area(cutBox(c.high,c.flue.hole)));
 close(p.useArea,p.standingArea-c.walk.pockets+c.upperArea);
 close(p.totals.use,p.useArea+area(p.annex.bands.standing)-p.annex.walk.pockets);
});

function checkSupports(plan){
 const c=plan.best,{posts,beams,extension}=c.loft;
 const {braces,members,net}=extension;
 assert.ok(!c.walk.unusable);
 assert.equal(posts.length,3);assert.equal(beams.length,2);
 for(const {box,hi} of posts){
  within(c.deckShape,box);within(plan.bands.wet,box);
  assert.ok(c.occupied.includes(box)&&!plan.link.blocks(box));
  assert.ok(!c.occupied.some(other=>other!==box&&overlaps(other,box)));
  assert.ok(beams.some(b=>overlaps(b.box,box)&&hi===b.lo));
  const r=plan.width/2;
  for(const path of c.paths)for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i];
   assert.ok(!overlaps(box,[Math.min(x,u)-r,Math.max(x,u)+r,Math.min(z,v)-r,Math.max(z,v)+r]));
  }
 }
 for(const [i,box] of members.entries()){
  assert.ok(!overlaps(box,net));
  within(c.deckShape,box);
  assert.ok(!members.slice(i+1).some(q=>overlaps(q,box)));
 }
 for(const box of members.slice(0,2)){
  close(box[2],beams[0].box[3]);close(box[3],beams[1].box[2]);
 }
 const [l,r,a,b]=net;
 close(members[0][1],l);close(members[1][0],r);
 close(members[2][3],a);close(members[3][2],b);
 for(const [x,,z] of c.hammock.nets[0].anchors){
  assert.ok(members.slice(0,4).some(([l,r,a,b])=>l<x&&x<r&&a<z&&z<b));
 }
 const [tie]=braces;
 close(tie.from[0],mid(posts[1].box)[0]);
 close(tie.from[2],beams[0].box[3]);close(tie.to[2],beams[1].box[2]);
 for(const {from,to,width} of braces)for(let i=0;i<=24;i++){
  const [x,y,z]=from.map((q,j)=>q+(to[j]-q)*i/24);
  const k=width/Math.sqrt(2),box=[x-k,x+k,z-k,z+k];
  assert.ok(!plan.link.blocks(box)&&plan.shell.ceiling(box)>y+k);
  assert.ok(y-k>=1.55);
  if(y-k<2&&c.tech)assert.ok(!overlaps(box,[c.tech[0],c.tech[1],c.tech[3],c.tech[3]+plan.width]));
 }
}

test('the opening has a continuous rim above the headers, a supported wall edge and no post across the link',()=>{
 checkSupports(p);
});

test('the detailed and zone meshes share the same clear opening, support members and cord lengths after transfer',t=>{
 const copy=restoreStudy(structuredClone(packStudy(p))),zones=zoneAssembly(copy);
 const detailed=loftParts(copy);
 detailed.updateMatrixWorld(true);
 t.after(()=>{
  zones.dispose();
  const materials=new Set();
  detailed.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();if(o.material)materials.add(o.material)});
  for(const m of materials)m.dispose();
 });
 const h=c.hammock,[{box:[l,r,a,b]}]=h.nets;
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,deckTop-soffit+.2);
 let lineCount=0,minY=Infinity;
 cords(h.nets[0],(u,v)=>{lineCount++;minY=Math.min(minY,u[1],v[1])});
 assert.ok(minY>soffit+.018&&minY<deckTop-.12);
 let topArea=0;
 for(const mesh of detailed.children.filter(o=>o.name==='Пол яруса')){
  const attr=mesh.geometry.attributes.position;
  for(let i=0;i<attr.count;i+=3){
   const face=[i,i+1,i+2].map(j=>new T.Vector3().fromBufferAttribute(attr,j));
   if(face.every(p=>Math.abs(p.y-deckTop)<1e-6))topArea+=new T.Triangle(...face).getArea();
  }
 }
 assert.ok(Math.abs(topArea-h.hardArea)<1e-5);
 for(const layer of [detailed,zones.layers.loft]){
  const frame=layer.getObjectByName('Опоры антресоли'),timber=layer.getObjectByName('Обвязка фанерного яруса');
  const net=layer.getObjectByName('Гамак');
  assert.ok(frame&&timber&&net);
  let length=0,lines=0;
  const endpoints=[];
  for(const assembly of [net,frame,timber])assembly.traverse(o=>{
   if(!o.isInstancedMesh)return;
   assert.match(o.geometry.name,/^Sculta/);
   for(let i=0;i<o.count;i++){
    const m=new T.Matrix4();o.getMatrixAt(i,m);
    assert.ok(m.determinant()>0);
    if(assembly===net){lines++;length+=new T.Vector3().setFromMatrixColumn(m,1).length()}
    if(assembly===frame)endpoints.push([-.5,.5].map(t=>new T.Vector3(0,t,0).applyMatrix4(m)));
   }
  });
  assert.equal(lines,lineCount);close(length,h.cordMetres);
  for(const {from,to} of c.loft.extension.braces)assert.ok(endpoints.some(([s,e])=>
   s.distanceTo(new T.Vector3(...from))<1e-6&&e.distanceTo(new T.Vector3(...to))<1e-6));
  const hard=layer.children.filter(o=>o!==net);
  for(let i=0;i<7;i++)for(let j=0;j<4;j++){
   ray.ray.origin.set(l+(r-l)*(i+.5)/7,deckTop+.04,a+(b-a)*(j+.5)/4);
   assert.equal(ray.intersectObjects(hard,true).length,0);
  }
  for(const box of [c.loft.extension.access,c.loft.extension.cross,c.landing]){
   const [x,z]=mid(box);ray.ray.origin.set(x,deckTop+.04,z);
   const hit=ray.intersectObjects(hard,true)[0];assert.ok(hit);close(hit.point.y,deckTop);
  }
 }
});

test('a manually glazed bay takes precedence and shortens the net instead of crossing the reveal',()=>{
 const glass=new Set(plain.windows.cells),manual=solve({},{glass,manual:true});
 assert.deepEqual(manual.windows.cells,glass);
 assert.ok(manual.best.loft.extension);
 assert.ok(manual.best.hammock.area>2&&manual.best.hammock.area<c.hammock.area);
 assert.ok(!manual.bands.windows.some(box=>overlaps(box,manual.best.deckBox)));
 checkSupports(manual);
 const other=solve({second:'sleep'});
 assert.ok(!other.familyDuo&&!other.best.loft?.extension);
});

test('a mirrored pair and different seeds keep supports out of the doorway, or retain the existing ground plan',()=>{
 const reflected=structuredClone(design);
 reflected.nodes[1].dir='left';
 const left=buildFrame(reflected),access={...options,position:100-options.position};
 const door=buildEntry(deckPlan(left,access.deck),access,{},left.faces,left);
 const other=spaceEntry({entryPreview:door});
 for(const root of [door,door?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 assert.ok(door?.userData.portal);
 close(door.position.x,-preview.position.x);
 close(door.position.z,preview.position.z);
 for(const [m,e,seed] of [[model,entry,1],[model,entry,6],[left,other,0],[left,other,1],[left,other,4]]){
  const room=spaceStudy(m,{...sample.settings,seed},e),v=room.best;
  assert.ok(room.familyDuo&&!v.walk.unusable);
  if(!v.upper){
   assert.ok(!v.hammock&&!v.loft);continue;
  }
  assert.ok(v.loft.extension&&v.hammock.area>2);
  assert.equal(v.sign,m===left?1:-1);
  assert.ok(!room.bands.windows.some(w=>overlaps(w,v.deckBox)));
  checkSupports(room);
 }
});
