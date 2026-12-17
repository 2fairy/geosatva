import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {constructionBase,baseMeshes} from '../src/construction-base.js';
import {spacePlan} from '../src/space-plan.js';
import {spacePantry,openPantry} from '../src/space-pantry.js';
import {heatCassettePlan,underfloorPlan} from '../src/space-underfloor.js';
import {heatCassette,setHeatCassette} from '../src/space-heat-cassette.js';
import {area,cutBox} from '../src/space-contours.js';
import {overlaps} from '../src/space-zones.js';

const eps=2e-6;
const cabinet=()=>({settings:{boiler:'shared-gas'},best:{tech:[-.3,.3,0,.6],occupied:[],sign:1},
 bands:{standing:[[-1,-1],[1,-1],[1,1.8],[-1,1.8]]}});
function envelope(root,visit){
 root.updateMatrixWorld(true);
 const m=new T.Matrix4(),v=new T.Vector3();
 root.traverse(o=>{
  if(!o.isMesh)return;
  assert.ok(o.isInstancedMesh&&o.geometry.name.startsWith('Sculta · '));
  const p=o.geometry.getAttribute('position');
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);
   m.premultiply(o.matrixWorld);
   assert.ok(m.determinant()>0);
   for(let j=0;j<p.count;j++)visit(...v.fromBufferAttribute(p,j).applyMatrix4(m).toArray());
  }
 });
}
test('only shared heat with a usable service bay or a surveyed site',()=>{
 const p=cabinet();
 for(const boiler of ['gas','wood','electric',undefined]){
  p.settings.boiler=boiler;
  assert.equal(heatCassettePlan(p),null);
  assert.equal(heatCassette(p).children.length,0);
 }
 p.settings.boiler='shared-wood';
 assert.equal(heatCassettePlan(p).kind,'cabinet');
 p.best.occupied.push([-.3,.3,.66,.9]);
 assert.equal(heatCassettePlan(p),null);
 p.best.occupied=[];
 p.best.chairs=[{sweeps:[[-.2,.2,1.05,1.5]]}];
 assert.equal(heatCassettePlan(p),null);
 p.best.chairs=[];
 p.best.tech=null;
 assert.equal(heatCassettePlan(p),null);
});

test('cabinet drawer stays behind tambours, clears the lower hatch and is inspectable',()=>{
 const plan=cabinet(),model=heatCassette(plan),pantry=spacePantry(plan);
 const {point,view,kind}=model.userData.cassette;
 assert.equal(kind,'cabinet');
 const ray=(from,to,root)=>new T.Raycaster(new T.Vector3(...from),
  new T.Vector3(...to).sub(new T.Vector3(...from)).normalize()).intersectObject(root,true)[0];
 const tray=model.getObjectByName('Съёмная кассета');
 const hatch=model.getObjectByName('Люк кассеты');
 for(const t of [0,.28,.5,.75,1,0]){
  setHeatCassette(model,t);
  envelope(model,(x,y,z)=>{
   assert.ok(Math.abs(x)<=.218+eps&&y>=.921-eps&&y<1.17&&z>0&&z<.54);
  });
  if(t===0){
   assert.equal(hatch.rotation.x,0);assert.equal(tray.position.z,0);
   assert.ok(ray(view.eye,point,model).object.parent===hatch);
  }
  if(tray.position.z>0)assert.ok(hatch.rotation.x>=Math.PI/2-eps);
  if(t===1){
   assert.ok(tray.position.z>.19);
   const hit=ray(view.eye,view.target,model);
   assert.ok(hit.object.parent===tray);
   openPantry(pantry,0);pantry.updateMatrixWorld(true);
   assert.ok(ray(view.eye,view.target,pantry).distance<hit.distance);
   openPantry(pantry,1);pantry.updateMatrixWorld(true);
   const back=ray(view.eye,view.target,pantry);
   assert.ok(!back||back.distance>hit.distance);
  }
 }
});

test('HD6 exterior cassette clears swept ground, beams, supports, water lanes and the existing locker',()=>{
 const design=catalogDesign('hd6'),model=buildFrame(design);
 const accessories=design.accessories,plans=deckPlan(model,accessories.deck);
 const base=constructionBase(model,accessories,plans),deck=baseMeshes(base,{});
 const plan=spacePlan(model,{seed:0,boiler:'shared-gas'},{x:-.209198373933257,z:3.454984288639912,width:.926});
 assert.equal(heatCassettePlan(plan)?.kind,'cabinet');
 plan.underfloor=underfloorPlan({model,accessories,plans,deck},plan);
 const {heat,locker,lanes,reserveWidth}=plan.underfloor;
 assert.equal(heat?.kind,'underfloor');
 assert.equal(heatCassettePlan(plan),heat);
 assert.ok(locker&&!overlaps(locker.box,heat.box));
 const {origin:[x,y,z],yaw,ground,beam}=heat,co=Math.cos(yaw),si=Math.sin(yaw);
 const local=([u,v])=>[(u-x)*co-(v-z)*si,(u-x)*si+(v-z)*co];
 assert.ok(ground+.05<=y-.12);
 assert.ok(base.terrace.beams.some(p=>p.id===beam&&Math.abs(p.bottom-y-.12)<eps));
 for(const p of base.parts){
  if(p.bottom>=y+.12-eps||p.top<=y-.12+eps)continue;
  const shape=p.p.map(([u,,v])=>local(plan.shell.local(u,v)));
  assert.ok(area(cutBox(shape,[-.216,.216,-.125,.355]))<eps,p.id);
 }
 for(const lane of lanes)for(let i=1;i<lane.length;i++){
  const [u,,v]=lane[i-1],[a,,b]=lane[i],r=reserveWidth/2;
  for(let j=0;j<=32;j++){
   const U=u+(a-u)*j/32,V=v+(b-v)*j/32;
   assert.ok(!overlaps(heat.box,[U-r,U+r,V-r,V+r]));
  }
 }
 const group=heatCassette(plan);
 for(const t of [0,.35,.5,.65,1]){
  setHeatCassette(group,t);
  envelope(group,(u,h,v)=>{
   const [a,b]=local([u,v]);
   assert.ok(Math.abs(a)<=.216+eps&&Math.abs(h-y)<=.12+eps&&b>=-.125-eps&&b<=.355+eps);
  });
 }
 deck.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
});
