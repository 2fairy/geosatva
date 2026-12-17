import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {projectExample} from '../src/space-use.js';
import {spaceStudy} from '../src/space-windows.js';
import {zoneAssembly} from '../src/space-model.js';
import {saunaGeometry} from '../src/space-sauna-plan.js';
import {area,pointInside} from '../src/space-contours.js';
import {activityDiagram,activityShapes} from '../src/space-activity-diagram.js';

const ru=a=>a,en=(a,b)=>b;
const points=p=>'points="'+p.map(v=>v.map(x=>Math.round(x*1e4)/1e4).join(',')).join(' ')+'"';
const close=(a,b)=>Math.abs(a-b)<1e-5;
function checkSolid(mesh,polygon,lo,hi){
 assert.ok(mesh?.geometry.name.startsWith('Sculta · '));
 const g=mesh.geometry,p=g.attributes.position;
 const vertices=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));
 for(const [x,z] of polygon)for(const y of [lo,hi])
  assert.ok(vertices.some(v=>close(v.x,x)&&close(v.y,y)&&close(v.z,z)),mesh.name+' misses '+[x,y,z]);
 for(const [i,v] of vertices.entries()){
  assert.ok(polygon.some(([x,z])=>close(v.x,x)&&close(v.z,z)));
  const normal=new T.Vector3().fromBufferAttribute(g.attributes.normal,i);
  assert.ok(close(normal.length(),1));
  if(Math.abs(normal.y)>.9)assert.ok(close(v.y,normal.y>0?hi:lo));
 }
}

for(const [id,mode] of [['18','plunge'],['22','sauna'],['23','basin']])test('Sculta and plan share pool contours · #'+id,()=>{
 const ref=projectExample(id),plan=spaceStudy(buildFrame(catalogDesign(ref.id)),ref.settings);
 const {pool:p,sauna:s,paths}=plan.best;
 assert.equal(p.mode,mode);
 const low=plan.windowPanels.filter(w=>w.y<2.1),sky=plan.windowPanels.filter(w=>w.y>plan.bands.profile.peak*.7);
 const budget={plunge:[3,2,1],sauna:[5,4,3],basin:[7,6,5]}[mode];
 const upper=plan.windowPanels.filter(w=>w.y>=2.1&&w.y<=plan.bands.profile.peak*.7);
 assert.deepEqual([low.length,upper.length,sky.length],budget);
 assert.equal(plan.windows.cells.size,budget[0]+budget[1]+budget[2]);
 assert.ok(plan.cells.length>=2&&plan.cells.every(q=>!plan.windows.cells.has(q.key)));
 assert.ok(sky.every(q=>pointInside(p.inner,q.x,q.z)));
 if(p.sunken)assert.ok(low.some(q=>q.z<-2&&Math.abs(q.x)<2.5));
 const svg=activityDiagram(plan,ru),english=activityShapes(plan,en);
 assert.ok(svg.includes(mode==='plunge'?'>Купель<':'>Бассейн<'));
 assert.ok(english.includes(mode==='plunge'?'>Plunge pool<':'>Pool<'));
 assert.doesNotMatch(svg,/NaN|undefined/);
 for(const path of paths)assert.ok(svg.includes(points(path)),'dry route');
 for(const q of [p.outer,p.inner,p.landing,...p.steps,...p.inside,...p.benches])assert.ok(svg.includes(points(q)));
 const {layers,dispose}=zoneAssembly(plan);
 try{
  const parts=name=>layers.activities.children.filter(q=>q.name===name);
  checkSolid(parts('pool · base')[0],p.outer,p.bottom,p.base);
  checkSolid(parts('pool · water')[0],p.inner,p.waterY-.003,p.waterY);
  assert.equal(parts('pool · rim').length,6);
  assert.equal(!!parts('pool · rail').length,mode==='plunge');
  if(mode!=='plunge')assert.doesNotMatch(svg,/>Ступени</);
  for(const key of ['steps','inside','benches'])for(const [i,t] of p.parts[key].entries())
   checkSolid(parts('pool · '+key)[i],t.shape,key==='steps'?0:p.base,t.top);
  if(mode!=='sauna'){
   assert.doesNotMatch(svg,/Парная/);
   assert.ok(!parts('sauna · wall').length);
   return;
  }
  const g=saunaGeometry(s),map=([x,z])=>[6-z,x],turned=activityShapes(plan,en,map);
  const both=g.benches.reduce((n,shape)=>n+area(shape),0);
  const panels=g.panels.filter(q=>q.role==='jamb'||q.role==='sill').reduce((n,q)=>n+area(q.shape),0);
  const free=s.area-both-area(g.guard)-panels;
  assert.ok(both>2.491*1.15&&free>2.16*1.15);
  assert.ok(p.diameter>5.78*.9);
  assert.match(svg,/Парная/);assert.match(turned,/>Sauna</);
  checkSolid(parts('sauna · floor')[0],g.floor,0,.012);
  const roof=new T.Box3().setFromObject(parts('sauna · roof')[0]);
  assert.ok(close(roof.max.y,s.section.peak));
  checkSolid(parts('sauna · ceiling')[0],g.ceiling.shape,g.ceiling.under,g.ceiling.top);
  for(const q of [...g.walls,...g.benches,g.heater,g.guard,g.door,...g.leaves,[s.approach,s.door]]){
   assert.ok(svg.includes(points(q)));
   assert.ok(turned.includes(points(q.map(map))));
  }
  for(const [i,b] of g.benches.entries())checkSolid(parts('sauna · bench')[i],b,.012,g.tops[i]);
  checkSolid(parts('sauna · heater')[0],g.heater,.012,.615);
  const ray=new T.Raycaster(new T.Vector3(s.approach[0],1.2,s.approach[1]),new T.Vector3(-s.v,0,-s.u));
  assert.ok(ray.intersectObject(layers.activities,true)[0].distance>2,'open door');
  // An isolated station can be drawn before selecting an approach.
  const sauna={...s,open:0,approach:null},item={...plan.best.items[0],sauna,approach:null,pool:{...p,landing:null}};
  const isolated={best:{activity:true,items:[item]}},closed=zoneAssembly(isolated);
  try{
   const hit=ray.intersectObject(closed.root,true)[0];
   assert.equal(hit.object.name,'sauna · door');
   const fragment=activityShapes(isolated,en);
   for(const leaf of saunaGeometry(sauna).leaves)assert.ok(fragment.includes(points(leaf)));
  }finally{closed.dispose()}
 }finally{dispose()}
});

test('a panel in the shadow of the sauna stays opaque even when other candidates are unavailable',()=>{
 const {id,settings}=projectExample('22'),model=buildFrame(catalogDesign(id));
 const room=spaceStudy(model,settings),s=room.best.sauna;
 assert.ok(room.windowPanels.length>0);
 const covered=new Set(s.section.patches.map(q=>q.key));
 const low=new Set(s.section.patches.filter(q=>q.p.some(v=>v[2]<s.h)).map(q=>q.key));
 const behind=model.faces.filter(q=>q.kind==='hex'&&low.has(q.faceKey)).map(q=>q.faceKey);
 const exclude=allow=>new Set(model.faces.filter(q=>!allow.has(q.faceKey)).map(q=>q.faceKey));
 const entryCells=exclude(low);
 assert.ok(behind.length);
 assert.ok(room.cells.every(c=>!covered.has(c.key)));
 const restricted=spaceStudy(model,settings,{entryCells});
 assert.deepEqual(restricted.best.sauna,s);
 assert.deepEqual(restricted.windowPanels,[]);
 const high=spaceStudy(model,settings,{entryCells:exclude(covered)});
 assert.ok(high.windowPanels.length&&high.windowPanels.every(q=>!low.has(q.id)));
 const manual=spaceStudy(model,settings,{manual:true,glass:new Set(behind)});
 assert.deepEqual(manual.windows.cells,new Set(behind));
});

test('a wider pool view adds adjacent panels without overriding service and entry reservations',()=>{
 const {id,settings}=projectExample('22'),model=buildFrame(catalogDesign(id));
 const day=spaceStudy(model,settings),wide=spaceStudy(model,{...settings,windows:'wide'});
 assert.ok([...day.glass].every(k=>wide.glass.has(k)));
 assert.equal(wide.glass.size,18);
 const [heat,supply,door]=day.glass;
 const blocked=spaceStudy(model,{...settings,heat,supply},{entryCells:new Set([door])});
 for(const key of [heat,supply,door])assert.ok(!blocked.glass.has(key));
 assert.ok(blocked.glass.size>0&&blocked.glass.size<=day.glass.size&&blocked.cells.length>=2);
});
