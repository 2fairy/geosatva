import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {classicSofa} from '../src/space-classic-sofa.js';
import {setSofa} from '../src/space-sectional.js';
import {sofaRun} from '../src/space-modules.js';

// Use the real chord fitter with an angled wall and an uneven number of
// joinery bays. The two upholstered halves can span more than one bay.
function study(across,width,side){
 const line=1,center=-.13,a=center-width/2,b=center+width/2;
 const at=([u,d])=>across?[center-u,line+d]:[side*(line+d),center+side*u];
 const seatBox=across?[a,b,line,2.52]:side>0?[line,2.52,a,b]:[-2.52,-line,a,b];
 const e=width/2;
 const loungeShape=[[-e,0],[e,0],[e,.722],[e*.34,1.15],[-e*.34,1.01],[-e,.594]].map(at);
 const best={livingSide:side,frontSeat:across,seatBox,loungeShape};
 best.sofa=sofaRun(best);
 if(width>=1.94)best.sofaBed=across?[center-.96,center+.96,line-.32,line+.53]:
  side>0?[line-.32,line+.53,a+.01,b-.01]:[-line-.53,-line+.32,a+.01,b-.01];
 return {settings:{loungeMode:'classic'},seed:3,best,shell:{triangles:[]},
  bands:{counter:[[-4,-4],[4,-4],[4,4],[-4,4]]}};
}
function release(g){
 g.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}

for(const [across,w,side] of [[false,2.12,-1],[true,2.32,1],[false,1.2,1]]){
 test('classic sofa fits and gives access to the actual chests · '+w,t=>{
  const plan=study(across,w,side),living=new T.Group(),group=new T.Group();
  living.add(group);t.after(()=>release(living));
  const day=classicSofa(group,plan),{chest}=living.userData;
  assert.ok(day.userData.sofaDay&&group.children.includes(day));
  assert.equal(day.children.filter(o=>o.name==='Спинка дивана').length,w>=1.4?2:1);
  assert.equal(day.children.filter(o=>o.name==='Подлокотник').length,2);
  assert.ok(!living.getObjectByName('Ящики для белья'));
  const layers={living,guest:plan.best.sofaBed?new T.Group():undefined};
  assert.ok(chest.litres>0&&chest.boxes.length>0);
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const amount of [0,.28,.5,.75,1,0]){
   setSofa(layers,{chest:!!amount},0,amount);living.updateMatrixWorld(true);
   const loose=day.children.filter(o=>o.userData.classicPillow);
   assert.ok(loose.length&&loose.every(o=>o.visible===!amount));
   const b=new T.Box3().setFromObject(day,true);
   assert.ok(b.min.x>=-w/2-1e-5&&b.max.x<=w/2+1e-5);
   assert.ok(b.min.y>=.26999&&b.max.y<.9&&b.max.z<=1e-5);
   if(!amount)assert.ok(b.max.y>.83&&b.max.y<.86);
   if(amount!==0&&amount!==1)continue;
   if(amount===1){
    const {center,line}=plan.best.sofa;
    const toLocal=([x,y,z])=>new T.Vector3(...across?[center-x,y,line-z]:[side*(z-center),y,line-side*x]);
    const eye=toLocal(chest.view.eye),target=toLocal(chest.view.target);
    ray.set(eye,target.sub(eye).normalize());
    const first=ray.intersectObject(living,true)[0];
    assert.ok(first.point.y<chest.cap-.04&&first.object.geometry.name==='Sculta · upholstery');
   }
   for(const q of chest.boxes){
    ray.set(new T.Vector3((q.l+q.r)/2,.89,-(q.front+q.rear)/2),down);
    const hit=ray.intersectObject(living,true)[0];
    if(amount===0)assert.ok(Math.abs(hit.point.y-chest.cap)<.0021);
    else assert.ok(hit.point.y<chest.cap-.06);
   }
  }
  setSofa(layers,{night:true,drawer:true,chest:true});
  assert.equal(day.visible,!layers.guest);
  if(layers.guest){
   assert.ok(layers.guest.visible);
   const support=living.getObjectByName('Опора спального места');
   assert.ok(support.visible);
   const box=new T.Box3().setFromObject(support,true);
   assert.ok(Math.abs(box.max.y-.27)<1e-5&&box.max.z<=.32&&box.min.y>=-1e-5);
  }
  setSofa(layers,{});
  assert.ok(day.visible&&!layers.guest?.visible);
 });
}
