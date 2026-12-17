import test from 'node:test';
import assert from 'node:assert/strict';
import {deckPlan,deckGround} from '../src/deck.js';
import {relief} from '../src/terrain.js';
import {constructionBase,baseMeshes} from '../src/construction-base.js';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {underfloorPlan} from '../src/space-underfloor.js';
import {overlaps} from '../src/space-zones.js';
import {area,cutBox,pointInside} from '../src/space-contours.js';

const design=catalogDesign('hd6'),model=buildFrame(design);
function fixture(seed,heatedFloor){
 const accessories={...design.accessories,heatedFloor},plans=deckPlan(model,accessories.deck);
 const base=constructionBase(model,accessories,plans),deck=baseMeshes(base,{});
 const stage={model,plans,accessories,deck};
 const plan=spacePlan(model,{seed},{x:-.2091983739332569,z:3.454984288639912,width:.926});
 return {base,stage,plan};
}
const square=([x,z],r)=>[x-r,x+r,z-r,z+r];
test('no geometry yields no assumed route or locker',()=>{
 const study=underfloorPlan({},null);
 assert.deepEqual(study.lanes,[]);
 assert.equal(study.clearHeight,null);
 assert.equal(study.locker,null);
});
for(const [seed,wet] of [[0,true],[5,false],[1098,true]])test('route below the HD6 structure · '+seed,()=>{
 const {base,stage,plan}=fixture(seed,wet),c=plan.best;
 const result=underfloorPlan(stage,plan);
 assert.equal(result.lanes.length,2,result.reason);
 const {lanes,y,height,width,access,reserveWidth,locker}=result;
 assert.equal(reserveWidth,width+2*access);
 assert.equal(result.supports.length,base.piles.length+base.terrace.piles.length);
 assert.ok(result.supports.some(p=>Math.abs(p.headRadius-.375)<1e-6));
 assert.ok(result.clearHeight>height);
 const [x,,z]=lanes[0][0];
 assert.ok(!pointInside(stage.plans[0].ring.map(p=>[p.x,p.y]),...plan.shell.world(x,z)));
 const boxes=[c.kitchen,c.bath];
 const members=base.parts.filter(p=>!['board','layer'].includes(p.kind));
 assert.deepEqual(lanes[0].at(-2),lanes[1][0]);
 for(const path of lanes){
  const [u,h,v]=path.at(-1);
  assert.ok(Math.abs(h-base.boards[0].bottom)<1e-7);
  const target=boxes.findIndex(([l,r,a,b])=>l<u&&u<r&&a<v&&v<b);
  assert.ok(target>=0);boxes.splice(target,1);
  const rise=square([u,v],reserveWidth/2);
  for(const p of members)if(p.top>y-.05&&p.bottom<h-1e-7){
   const outline=p.p.map(([x,,z])=>plan.shell.local(x,z));
   assert.ok(area(cutBox(outline,rise))<1e-8,'riser in '+p.id);
  }
  for(let i=1;i<path.length-1;i++){
   const a=path[i-1],b=path[i];
   assert.equal(a[1],y);assert.equal(b[1],y);
   for(let j=0;j<=32;j++){
    const x=a[0]+(b[0]-a[0])*j/32,z=a[2]+(b[2]-a[2])*j/32;
    for(const dx of [-reserveWidth/2,0,reserveWidth/2])for(const dz of [-reserveWidth/2,0,reserveWidth/2]){
     const ground=deckGround+relief(...plan.shell.world(x+dx,z+dz));
     assert.ok(ground<=result.ground+1e-7&&ground<y-height/2);
    }
    assert.ok(result.supports.every(p=>Math.hypot(x-p.x,z-p.z)>p.radius+reserveWidth/2));
    if(locker)assert.ok(!overlaps(locker.box,square([x,z],reserveWidth/2)));
   }
  }
 }
 if(seed===0)assert.ok(locker);
 if(locker){
  assert.equal(locker.hypothesis,true);
  assert.ok(locker.litres>0&&locker.cutLayers.length===(wet?base.layers.length:0));
  assert.ok(locker.cutBoards.length>0);
  assert.ok([...c.occupied,c.sofaBed].filter(Boolean).every(box=>!overlaps(locker.box,box)));
  const [l,h,a,b]=locker.box;
  assert.ok(l>=c.dressing[0]&&h<=c.dressing[1]&&a>=c.dressing[2]&&b<=c.dressing[3]);
  assert.ok(!overlaps(locker.box,square(locker.stand,.275)));
  for(const path of c.paths)for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],r=plan.width/2;
   assert.ok(!overlaps(locker.box,[Math.min(x,u)-r,Math.max(x,u)+r,Math.min(z,v)-r,Math.max(z,v)+r]));
  }
  for(const p of members)if(p.top>-locker.depth&&p.bottom<0){
   const outline=p.p.map(([x,,z])=>plan.shell.local(x,z));
   assert.ok(area(cutBox(outline,locker.box))<1e-8,'locker in '+p.id);
  }
 }
 stage.deck.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
});

test('translated room coordinates retain the real world route and reject a blocked cabinet',()=>{
 const {stage,plan}=fixture(5,true),c=plan.best;
 const {world,local}=plan.shell;
 const dx=3.12,dz=-1.52;
 const shift=([l,h,a,b])=>[l+dx,h+dx,a+dz,b+dz];
 const shell={...plan.shell,
  world:(x,z)=>world(x-dx,z-dz),local:(x,z)=>{const [u,v]=local(x,z);return [u+dx,v+dz]}};
 const best={...c,kitchen:shift(c.kitchen),bath:shift(c.bath),z:c.z+dz,jamb:c.jamb+c.sign*dx,dressing:null};
 const reference=underfloorPlan(stage,plan),moved=underfloorPlan(stage,{...plan,shell,best});
 assert.equal(moved.lanes.length,2);
 assert.ok(Math.abs(reference.length-moved.length)<1e-7);
 assert.ok(Math.abs(reference.ground-moved.ground)<1e-7);
 // A small mock cabinet over the HD6 central pile head cannot accept a riser.
 const blocked=underfloorPlan(stage,{...plan,best:{...c,kitchen:[-.16,.16,-.16,.16],z:-.16}});
 assert.equal(blocked.reason,'kitchen');
 assert.deepEqual(blocked.lanes,[]);
 stage.deck.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
});
