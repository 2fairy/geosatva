import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {projectExample} from '../src/space-use.js';
import {activityTouch,movingFloor} from '../src/space-activities.js';
import {pointInside,area,cutBox} from '../src/space-contours.js';
import {activityTouch as hitsRect,inside} from '../src/space-footprint.js';
import {publicWCTouch} from '../src/space-public-wc-door.js';
import {poolWCPlan} from '../src/space-pool-wc.js';
import {poolPlan} from '../src/space-pool-plan.js';
import {wcLocal} from '../src/space-wc-lining.js';
import {poolTowels} from '../src/space-pool-towels-model.js';
import {floorSweep} from '../src/space-circulation.js';

function sample(key,options={},entry={}){
 const {id,settings}=projectExample(key);
 return spacePlan(buildFrame(catalogDesign(id)),{...settings,...options},entry);
}
function segment(a,b,check){
 const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.025));
 for(let i=0;i<=n;i++)check(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n);
}
function onSegment([x,z],[a,b],[u,v]){
 const t=Math.max(0,Math.min(1,((x-a)*(u-a)+(z-b)*(v-b))/((u-a)**2+(v-b)**2||1)));
 return Math.hypot(x-a-t*(u-a),z-b-t*(v-b))<1e-6;
}
function verify(plan,c){
 assert.equal(c.wcStatus,'placed');
 const wc=c.publicWC,q=c.items[0],r=plan.width/2;
 assert.equal(q.publicWC,wc);
 assert.ok(wc.w===1.90&&wc.d>=1.19&&wc.h>=2.14);
 assert.ok(inside(plan.bands.profile.clear(0,wc.h),wc));
 const rear=cutBox(plan.shell.floor.map(p=>wcLocal(wc,p)),[-wc.w/2,wc.w/2,-Infinity,-wc.d/2]);
 assert.ok(area(rear)>.1);
 assert.ok(Math.abs(area(wc.serviceShape)-area(rear))<1e-8);
 assert.ok(Math.abs(area(wc.builtInShape)-area(rear)-wc.w*wc.d)<1e-8);
 assert.ok(Math.abs(area(wc.shape)-wc.w*wc.d)<1e-8);
 assert.equal(wc.door.width,.85);
 assert.ok(pointInside(wc.shape,...wc.wcCenter)&&pointInside(wc.shape,...wc.basinCenter));
 assert.ok(c.lounger?.length>=2&&c.lounger.width>=.64);
 assert.equal(q.lounger,c.lounger);
 assert.equal(c.places,2);
 for(const poly of [c.pool.outer,c.pool.landing,c.pool.parts.stairs?.shape,c.sauna?.shape,c.lounger.shape].filter(Boolean)){
  const local=poly.map(p=>wcLocal(wc,p));
  assert.equal(area(cutBox(local,[-wc.w/2-.01,wc.w/2+.01,-Infinity,wc.d/2+.01])),0);
 }
 assert.equal(c.walk.unusable,false);
 assert.equal(c.walk.stranded+c.walk.enclosed,0);
 assert.equal(movingFloor(plan,c.items).reachable,c.walk.reachable);
 assert.equal(c.openArea,c.walk.reachable+c.walk.pockets);
 assert.deepEqual(c.paths[0][0],plan.entry);
 const reached=[];
 for(const path of c.paths){
  if(reached.length)assert.ok(reached.some(([a,b])=>onSegment(path[0],a,b)),'disconnected dry branch');
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   reached.push([a,b]);
   segment(a,b,(x,z)=>{
    assert.ok(pointInside(plan.bands.standing,x,z));
    assert.ok(!activityTouch(q,x,z,r,0),'blocked by the bathing programme');
    assert.ok(!hitsRect(wc,x,z,r),'blocked by the WC');
    const [u,v]=wcLocal(wc,[x,z]);
    assert.ok(Math.hypot(Math.max(0,Math.abs(u)-wc.w/2),Math.max(0,v-wc.d/2))>=r-1e-6,
     'blocked by the scribed return');
   });
  }
 }
 for(const to of [wc.approach,c.lounger.approach,q.approach,c.sauna?.approach].filter(Boolean))
  assert.ok(c.paths.some(path=>path.at(-1)===to));
 assert.ok(publicWCTouch(wc,...wc.door.center,.24,{}));
 for(const [a,b] of [[wc.approach,wc.stance],[wc.stance,wc.wcApproach],[wc.stance,wc.basinApproach]]){
  segment(a,b,(x,z)=>{
   assert.ok(!activityTouch(q,x,z,.24,0));
   assert.ok(!publicWCTouch(wc,x,z,.24,{washroomOpen:true}));
  });
 }
}

test('HD7 #18 keeps the original steps, landing and recliner on either side of the plunge',()=>{
 for(const seed of [0,6]){
  const p=sample('18',{seed});
  for(const c of p.variants){
   verify(p,c);
   assert.equal(c.publicWC.towels,undefined);
   assert.equal(c.pool.parts.steps.length,4);
   assert.ok(c.pool.litres>0&&area(c.pool.landing)>=.999);
  }
  if(!seed)assert.equal(p.best.pool.litres,1035);
 }
});
test('a passage behind the rectangular core rules out that entire wall bay',()=>{
 const p=sample('18'),original=p.best.publicWC;
 const rear=original.serviceShape;
 const x0=rear.reduce((best,v)=>v[0]<best[0]?v:best);
 const [x,z]=x0.map((v,i)=>.75*v+.25*rear.reduce((a,b)=>a+b[i]/rear.length,0));
 assert.ok(pointInside(rear,x,z));
 const blocks=([l,r,a,b])=>x>l&&x<r&&z>a&&z<b;
 assert.ok(!blocks(original.box));
 const plan=poolPlan({...p},p.settings);
 plan.link={blocks};
 const next=poolWCPlan(plan,p.settings).best;
 assert.equal(next.pool.litres,p.best.pool.litres);
 assert.notEqual(next.publicWC.x,original.x);
 assert.ok(!pointInside(next.publicWC.builtInShape,x,z));
 verify(plan,next);
});
test('HD8 #22 keeps both towel bays inside the dry wedge and visible from the approach',()=>{
 const plan=sample('22'),sweep=floorSweep(plan);
 const hands=new Set();
 for(const c of plan.variants.slice(0,2)){
  const q=c.publicWC,t=q.towels;
  assert.ok(t);hands.add(t.side);
  assert.ok(c.paths.some(path=>path.at(-1)===t.approach));
  assert.ok(t.frontX-t.left>=.244&&t.front<=q.d/2);
  assert.ok(t.shape.every(p=>!pointInside(c.sauna.shape,...p)&&!pointInside(q.builtInShape,...p)));
  const before=sweep({occupied:[],shapes:[c.pool.outer,c.sauna.shape,c.lounger.shape,q.builtInShape]});
  assert.equal(c.walk.reachable,before.reachable);
  assert.equal(c.walk.enclosed+c.walk.stranded,0);
  const root=poolTowels(q);
  try{
   const matrix=new T.Matrix4(),v=new T.Vector3(),eps=1e-6;
   root.updateMatrixWorld(true);
   root.traverse(o=>{
    if(!o.isMesh)return;
    assert.match(o.geometry.name,/^Sculta/);
    const points=o.geometry.attributes.position;
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh)o.getMatrixAt(i,matrix);else matrix.identity();
     matrix.premultiply(o.matrixWorld);
     for(let j=0;j<points.count;j++){
      v.fromBufferAttribute(points,j).applyMatrix4(matrix);
      const x=v.x*t.side,R=t.backX+(v.z-t.back)*(t.frontX-t.backX)/(t.front-t.back);
      assert.ok(v.y>=-eps&&v.y<=t.h+eps&&v.z>=t.back-eps&&v.z<=t.front+eps&&
       x>=t.left-eps&&x<=R+eps,'part crosses the fitted towel bay');
     }
    }
   });
   const [u,z]=wcLocal(q,t.approach),eye=new T.Vector3(u,1.52,z);
   const visible=(y,x=u)=>{
    const aim=new T.Vector3(x,y,t.front-.016).sub(eye).normalize();
    return new T.Raycaster(eye,aim).intersectObject(root,true)[0]?.object;
   };
   assert.equal(visible(1.005)?.userData.finish,'FABRIC');
   assert.equal(visible(1.295,t.side*(t.left+.055))?.parent.name,'Банные принадлежности');
  }finally{
   root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
  }
 }
 assert.equal(hands.size,2);
});
test('HD8 #22 adds the WC without shrinking the bowl, sauna or the two reclining places',()=>{
 for(const seed of [0,71]){
  const p=sample('22',{seed});
  for(const c of p.variants){
   verify(p,c);
   assert.equal(c.sauna.w,4.4);
   assert.equal(c.sauna.section.paired.zones.length,2);
  }
  if(!seed){
   assert.equal(p.best.pool.diameter,5.76);
   assert.equal(p.best.pool.litres,13983);
  }
  assert.equal(p.openArea,p.best.openArea);
  assert.equal(p.useArea,p.standingArea-p.best.walk.pockets);
 }
});
test('HD8 #23 preserves the continuous dry circuit when a full WC would sever it',()=>{
 const p=sample('23');
 assert.equal(p.best.pool.diameter,6.13);
 assert.equal(p.best.pool.litres,21950);
 const maxRadius=ring=>Math.max(...ring.map(v=>Math.hypot(...v)));
 const walk=maxRadius(p.bands.standing)-p.width;
 const wall=maxRadius(p.bands.profile.clear(0,2.14));
 for(const c of p.variants){
  // Even the circumscribed circles of the real sections are too tight.
  // One of the six corners lies within 30° of any proposed translation.
  const r=c.pool.diameter/2,apothem=r*Math.sqrt(3)/2;
  const shiftLimit=Math.sqrt(walk**2-(r/2)**2)-apothem;
  // The two back corners of a radial WC both need to clear the shell.
  const shiftNeeded=apothem+p.width+1.19-Math.sqrt(wall**2-(1.90/2)**2);
  assert.ok(shiftLimit<1.90/2&&shiftNeeded>shiftLimit);
  assert.equal(c.wcStatus,'no-fit');
  assert.equal(c.wcReason,'clearance');
  assert.equal(c.publicWC,undefined);
  assert.equal(c.walk.unusable,false);
  assert.deepEqual(c.paths[1].at(-1),c.paths[1][1]);
 }
});
test('the 900 mm branch stays connected with an offset door and a tighter sauna bay',()=>{
 const entry={x:-.21,z:4.541,width:.926,height:2.108,side:.42,tip:.035};
 const p=sample('22',{seed:13,width:.9},entry);
 assert.equal(p.entry[0],entry.x);
 for(const c of p.variants)verify(p,c);
});
test('a membrane and a missing bathing programme cannot acquire a detached WC',()=>{
 const layout=()=>{const best={items:[],pool:null};return {best,variants:[best]}};
 assert.equal(poolWCPlan(layout(),{cover:'canvas'}).best.wcStatus,'not-applicable');
 const {best}=poolWCPlan(layout(),{cover:'panels'});
 assert.equal(best.wcStatus,'no-fit');assert.equal(best.wcReason,'programme');
});
