import test from 'node:test';
import assert from 'node:assert/strict';
import {wetRoom} from '../src/space-recess-plan.js';
import {pointInside} from '../src/space-contours.js';
import {drainageRoute} from '../src/space-drainage.js';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {projectOutlet} from '../scripts/project-outlet.mjs';

const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const near=(p,q)=>assert.ok(distance(p,q)<1e-8,p+' ≠ '+q);
function check(q){
 assert.equal(q.hypothesis,true);
 assert.deepEqual(q.issues,[]);
 assert.deepEqual(JSON.parse(JSON.stringify(q)),q);
 near(q.route[0],q.drop);
 assert.ok(distance(q.drop,q.wc)>.18);
 near(q.route.at(-1),q.exit);
 near(q.branch[0],q.basin);
 assert.ok(q.route.slice(1,-1).some(p=>distance(p,q.branch.at(-1))<1e-8));
 assert.ok(q.floor.some((p,i)=>{
  const a=q.floor.at(i-1);
  return Math.abs(distance(a,q.exit)+distance(p,q.exit)-distance(a,p))<1e-8;
 }));
 for(const path of [q.route,q.branch])for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z;
  assert.ok(Math.hypot(dx,dz)>1e-8);
  for(let j=0;j<40;j++)assert.ok(pointInside(q.floor,x+dx*j/40,z+dz*j/40));
  for(const p of q.supports){
   const k=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)));
   assert.ok(Math.hypot(x+dx*k-p.x,z+dz*k-p.z)>p.radius,p.id);
  }
 }
}

for(const [example,kind] of [[16,'home'],[11,'family'],[26,'public'],[22,'public'],[27,'public']]){
 test('outlet follows the installed fixtures and stops at the house ring · '+example,async()=>{
  const source=await projectSource({example,id:String(example)});
  try{
   const {plan}=source,{base,plans}=projectDetails(source);
   const q=projectOutlet(source),c=plan.best;
   assert.equal(q.kind,kind);
   check(q);
   const [x,z]=q.branch.at(-1),[u,v]=q.exit;
   for(const [a,b] of [q.drop,q.basin])assert.ok((x-a)*(u-x)+(z-b)*(v-z)>=-1e-8);
   assert.deepEqual(q.floor,plans[0].ring.map(p=>[p.x,p.y]));
   assert.ok(q.supports.length>0);
   assert.ok(q.supports.every(p=>base.piles.some(a=>a.id===p.id)||base.terrace.piles.some(a=>a.id===p.id)));
   const blocking=p=>base.parts.filter(m=>!['board','layer'].includes(m.kind)&&
    pointInside(m.p.map(([x,,z])=>[x,z]),...p)).map(m=>m.id);
   if(example===22)assert.deepEqual(blocking(q.wc),['ЛГ-9']);
   assert.deepEqual(blocking(q.drop),[]);
   assert.deepEqual(blocking(q.basin),[]);
   const single=drainageRoute(plan,{base,plans},true);
   near(single.drop,q.drop);
   near(single.route[0],q.drop);
   assert.deepEqual(single.issues,[]);
   assert.equal(single.basin,null);
   assert.deepEqual(single.branch,[]);
   const [wx,wz]=plan.shell.local(...q.wc),[dx,dz]=plan.shell.local(...q.drop);
   const [i,j]=c.publicWC?[c.publicWC.u,-c.publicWC.v]:[c.sign,0];
   const depth=.317+(dx-wx)*i+(dz-wz)*j,side=(dz-wz)*i-(dx-wx)*j;
   assert.ok(depth>0&&depth<.13&&Math.abs(side)<.265,'outside rear installation');
   if(example===27||example===11)assert.ok(Math.abs(side)>.005,'avoid the joist along the wall');
   if(example===16){
    const {s,l,a,b,split}=wetRoom(plan);
    const utility=c.services.rooms.find(r=>r.name==='utility'&&r.access==='bath');
    near(q.wc,plan.shell.world(s*(-utility.wall+.317),b-.318));
    near(q.basin,plan.shell.world(s*(l+split)/2,a+.266));
   }else{
    const room=c.familyBath??c.publicWC;
    near(q.wc,plan.shell.world(...room.wcCenter));
    near(q.basin,plan.shell.world(...room.basinCenter));
    if(example===11)assert.ok(distance(q.wc,room.wcCenter)>1);
   }
  }finally{source.dispose()}
 });
}

function fixture(){
 const floor=[[-2,-2],[2,-2],[2,2],[.4,2],[.4,.6],[-.4,.6],[-.4,2],[-2,2]];
 const ring=floor.map(([x,y])=>({x,y}));
 const plans=[{ring}],foot=(r)=>({id:'A',x:0,z:0,p:[[r,0,0],[0,0,r],[-r,0,0],[0,0,-r]]});
 const base={piles:[foot(.055)],caps:[foot(.375)]};
 const room={wcCenter:[-1,0],u:1,v:0,basinCenter:[1,0]};
 const plan={shell:{world:(x,z)=>[x,z]},best:{publicWC:room}};
 return {source:{plan},data:{plans,base},room};
}

test('a cap between the fixtures diverts the branch consistently',()=>{
 const {source,data,room}=fixture();
 const outlet=projectOutlet(source,data);
 check(outlet);
 assert.equal(outlet.supports[0].radius,.375);
 source.plan.best={publicWC:structuredClone(room)};
 assert.deepEqual(projectOutlet(source,data),outlet);
});

test('a sunken basin and a re-entrant floor edge stay out of the route',()=>{
 const {source,data,room}=fixture();
 room.wcCenter=[-.9,1.4];
 room.basinCenter=[-1.6,1.3];
 const outer=[[-1.85,1.55],[-.65,1.55],[-.65,1.95],[-1.85,1.95]];
 source.plan.best.pool={sunken:true,outer};
 const q=projectOutlet(source,data);
 check(q);
 for(const path of [q.route,q.branch])for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  for(let n=0;n<=40;n++)assert.ok(!pointInside(outer,x+(u-x)*n/40,z+(v-z)*n/40));
 }
});

test('missing supports and disconnected fixtures remain explicit',()=>{
 const {source,data,room}=fixture();
 const plan=projectOutlet(source,{...data,base:null});
 assert.ok(plan.issues.includes('supports'));
 room.wcCenter=[2.5,0];
 const q=projectOutlet(source,data);
 assert.ok(q.issues.includes('floor'));
 assert.equal(q.exit,null);
 assert.deepEqual(q.route,[]);
 assert.deepEqual(q.branch,[]);
});

test('a fixture above a support is flagged without moving its centre or inventing a connection',()=>{
 const {source,data,room}=fixture();
 room.wcCenter=[.15,0];
 const outlet=projectOutlet(source,data);
 assert.deepEqual(outlet.wc,room.wcCenter);
 assert.ok(outlet.issues.includes('wc-support'));
 assert.equal(outlet.drop,null);
 assert.equal(outlet.exit,null);
 assert.deepEqual(outlet.route,[]);
 room.wcCenter=[1,0];room.basinCenter=[.15,0];
 const q=projectOutlet(source,data);
 assert.ok(q.issues.includes('basin-support'));
 assert.ok(q.exit&&q.route.length);
 assert.deepEqual(q.branch,[]);
});

test('a blocked installation or basin is reported without relocating the appliance',()=>{
 const {source,data,room}=fixture();
 const member=(kind,x)=>({kind,p:[[x-.1,0,-.5],[x+.1,0,-.5],[x+.1,0,.5],[x-.1,0,.5]]});
 data.base.parts=[member('beam',-1.25)];
 let q=projectOutlet(source,data);
 assert.deepEqual(q.wc,room.wcCenter);
 assert.equal(q.drop,null);
 assert.ok(q.issues.includes('wc-drop'));
 assert.deepEqual(q.route,[]);
 assert.equal(q.exit,null);
 data.base.parts=[member('joist',1)];
 q=projectOutlet(source,data);
 assert.ok(q.issues.includes('basin-drop'));
 assert.deepEqual(q.basin,room.basinCenter);
 assert.deepEqual(q.branch,[]);
 assert.ok(q.route.length>1);
 const wc=drainageRoute(source.plan,data,true);
 assert.deepEqual(wc.issues,[]);
 near(wc.drop,q.drop);
 assert.equal(wc.basin,null);
});

test('a pool below the rear wall excludes the drop even if the WC centre is clear',()=>{
 const {source,data}=fixture();
 source.plan.best.pool={sunken:true,outer:[[-1.45,-.4],[-1.1,-.4],[-1.1,.4],[-1.45,.4]]};
 const q=projectOutlet(source,data);
 assert.equal(q.drop,null);
 assert.ok(q.issues.includes('wc-drop'));
 assert.equal(q.exit,null);
});

test('a pan centre without an installation direction cannot locate a drop',()=>{
 const {source,data,room}=fixture();
 room.u=0;room.v=0;
 const outlet=projectOutlet(source,data);
 assert.ok(outlet.issues.includes('wc-drop'));
 assert.equal(outlet.drop,null);
 assert.deepEqual(outlet.route,[]);
});

test('a shell, a fabric canopy and a layout without a WC get no outlet',()=>{
 const {source}=fixture();
 assert.equal(projectOutlet({...source,item:{shape:'td6'}}),null);
 assert.equal(projectOutlet({...source,plan:{...source.plan,canopy:{}}}),null);
 assert.equal(projectOutlet({plan:{best:{activity:true}}}),null);
 assert.equal(projectOutlet({plan:{best:null}}),null);
});

test('live WC-only discharge leaves the basin out of both the sketch and the route search',async()=>{
 const {drainageSketch}=await import('../src/space-wastewater.js');
 const {source,data,room}=fixture();
 const t=ru=>ru;
 const combined=drainageRoute(source.plan,data);
 assert.deepEqual(combined,projectOutlet(source,data));
 assert.match(drainageSketch(combined,t),/data-drain="branch"/);
 const wc=drainageRoute(source.plan,data,true);
 assert.deepEqual(wc.branch,[]);
 assert.equal(wc.basin,null);
 assert.equal(wc.issues.length,0);
 // Under the rear installation, the straight wall is closer than the notch.
 assert.ok(distance(wc.drop,wc.exit)<1);
 assert.equal(wc.exit[0],-2);
 room.basinCenter=[.15,0];
 assert.deepEqual(drainageRoute(source.plan,data,true),wc);
 const sketch=drainageSketch(wc,t);
 assert.ok(sketch.includes('data-drain="wc"')&&!sketch.includes('data-drain="branch"'));
 const blocked=drainageSketch(drainageRoute(source.plan,data),t);
 assert.doesNotMatch(blocked,/data-drain="wc"/);
 assert.match(blocked,/опор/);
 const missing=drainageRoute(source.plan,{plans:data.plans},true);
 assert.doesNotMatch(drainageSketch(missing,t),/data-drain="wc"/);
});
