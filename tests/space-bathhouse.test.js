import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildFrame} from '../src/model.js';
import {spacePlan,spaceEntry,spaceSettings} from '../src/space-plan.js';
import {activities,activityTouch,movingFloor} from '../src/space-activities.js';
import {area,pointInside} from '../src/space-contours.js';
import {poolModule} from '../src/space-pool.js';
import {saunaGeometry,saunaLocal} from '../src/space-sauna-plan.js';
import {saunaModule} from '../src/space-sauna.js';
import {projectExample} from '../src/space-use.js';

const close=(v,t,eps=1e-6)=>assert.ok(Math.abs(v-t)<eps,v+' vs '+t);
function room(id,width=.85){
 const design=catalogDesign(id),m=buildFrame(design),options=normalizeAccessories(design.accessories);
 const mat=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,mat]));
 const e=buildEntry(deckPlan(m,options.deck),options,materials,m.faces,m);
 const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
 for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 mat.dispose();
 return spacePlan(m,{purpose:'empty',width},entry);
}
function solve(room,poolMode,seed=0,variant=0){
 const settings=spaceSettings({purpose:'pool',style:'honeycomb',poolMode,seed,variant,width:room.width});
 return activities({...room,settings,seed});
}

function verify(p,mode){
 const c=p.best,q=c.items[0],pool=c.pool;
 assert.equal(c.items.length,1);
 assert.equal(c.places,2);assert.equal(c.unplaced,0);
 assert.equal(pool.mode,mode);assert.equal(c.sauna,q.sauna);
 assert.equal(pool.sunken,true);assert.equal(pool.steps.length,0);assert.equal(pool.parts.stairs,null);
 assert.equal(pool.inside.length,4);assert.ok(pool.top>=.025&&pool.top<=.055);
 close(pool.waterY,-.07);close(pool.base,-.98);
 assert.ok(pool.rim>.25);
 assert.equal(pool.benches.length,2);
 close(pool.waterDepth,.91);
 assert.ok(!c.walk.unusable&&c.walk.stranded===0&&c.walk.enclosed===0);
 close(movingFloor(p,c.items).reachable,c.walk.reachable);
 assert.ok(q.shape.every(v=>pointInside(p.bands.profile.clear(0,q.h),...v)));
 assert.ok(pool.outer.every(v=>pointInside(p.bands.wet,...v)));
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  for(let n=0;n<=40;n++){
   const a=x+(u-x)*n/40,b=z+(v-z)*n/40;
   assert.ok(pointInside(p.bands.standing,a,b));
   const outline=p.bands.standing;
   for(let j=0;j<outline.length;j++){
    const [ex,ez]=outline.at(j-1),[fx,fz]=outline[j],dx=fx-ex,dz=fz-ez;
    const t=Math.max(0,Math.min(1,((a-ex)*dx+(b-ez)*dz)/(dx*dx+dz*dz)));
    assert.ok((a-ex-t*dx)**2+(b-ez-t*dz)**2>=(p.width/2-1e-6)**2,mode+' route clips shell');
   }
   assert.ok(!activityTouch(q,a,b,p.width/2),mode+' blocked dry route');
  }
 }
 if(mode==='sauna'){
  const s=c.sauna;
  assert.ok(s&&s.section&&s.w>=1.94&&s.d>=1.35&&s.h>=2.15&&s.clear===.80);
  close(Math.abs(s.yaw),Math.PI/3);
  assert.ok(s.z<0&&s.door[1]<0&&s.shape.length>4);
  const normal=([x,z])=>(s.door[0]-x)*s.v+(s.door[1]-z)*s.u;
  const offsets=pool.outer.map(normal).sort((a,b)=>b-a);
  close(offsets[0],offsets[1]);assert.ok(offsets[0]<=-p.width);
  close(Math.hypot(s.door[0]-s.approach[0],s.door[1]-s.approach[1]),.65);
  assert.ok(s.shape.every(v=>pointInside(p.shell.floor,...v)));
  const at=t=>[s.door[0]+s.v*t,s.door[1]+s.u*t];
  for(let n=0;n<=80;n++)assert.ok(!activityTouch(q,...at(-.59+1.24*n/80),.24));
  assert.ok(activityTouch(q,...s.door,.24,0));
  assert.ok(activityTouch(q,...at(-1.32),.24));
  assert.ok(c.paths.some(path=>path.at(-1)===s.approach));
 }else{
  assert.equal(c.sauna,null);
  assert.ok(c.paths[1].length>=8);
  assert.deepEqual(c.paths[1].at(-1),c.paths[1][1]);
  assert.ok(c.walk.pockets<p.standingArea*.06);
 }
 const displaced=[...pool.parts.benches,...pool.parts.inside].reduce(
  (v,part)=>v+part.w*part.d*(part.top-pool.base),0);
 close(pool.volume,area(pool.inner)*pool.waterDepth-displaced);
 let top=pool.top;
 for(const t of pool.parts.inside){
  assert.ok(t.top<pool.waterY&&t.top<top&&t.top>pool.base);top=t.top;
  assert.ok(t.shape.every(v=>pointInside(pool.inner,...v)||Math.abs(v[1]-pool.inner[4][1])<1e-6));
 }
}

function model(p){
 const q=p.best.items[0],pool=q.pool,[x,z]=pool.center;
 const root=poolModule({...q,style:'honeycomb'});
 root.position.set(q.x,0,q.z);root.updateMatrixWorld(true);
 let triangles=0,calls=0;
 try{
  root.traverse(o=>{
   if(!o.isMesh)return;
   assert.match(o.geometry.name,/^Sculta/);
   triangles+=o.geometry.attributes.position.count/3*(o.isInstancedMesh?o.count:1);calls++;
  });
  assert.ok(calls<=18&&triangles<=18000,JSON.stringify({calls,triangles}));
  const ray=new T.Raycaster(new T.Vector3(x,pool.waterY-.01,z),new T.Vector3(0,0,-1));
  close(ray.intersectObject(root,true)[0].distance,pool.across/2-pool.rim);
  ray.ray.direction.set(0,-1,0);ray.ray.origin.set(x,2,z);
  const hits=ray.intersectObject(root,true);
  close(hits[0].point.y,pool.waterY);
  close(hits.find(hit=>hit.object.name!=='Ватерлиния').point.y,pool.base);
  for(const step of [...pool.parts.steps,...pool.parts.inside,...pool.parts.benches]){
   ray.ray.origin.set(step.x,2,step.z);
   close(ray.intersectObject(root,true).find(hit=>hit.object.name!=='Ватерлиния').point.y,step.top);
  }
  const bounds=new T.Box3().setFromObject(root);
  assert.ok(bounds.max.y<=q.h+1e-5&&bounds.max.y<.27&&bounds.max.y>pool.top+.055);
  assert.ok(bounds.min.y<pool.base&&bounds.min.y>pool.base-.12);
  ray.ray.origin.set(x,2,z+pool.across/2-.084);
  close(ray.intersectObject(root,true)[0].point.y,pool.top);
  assert.ok(root.getObjectByName('Водосливная щель'));
  const mark=root.getObjectByName('Отметки глубины');
  assert.equal(mark?.userData.label,pool.waterDepth.toFixed(2).replace('.',',')+' м');
  const light=root.getObjectByName('Подводные светильники');
  assert.ok(light?.material.emissiveIntensity>0);
  // The aperture must actually reveal the lens behind the inner wall.
  for(const j of [1,3,5]){
   const yaw=j*Math.PI/3;
   ray.ray.direction.set(Math.sin(yaw),0,Math.cos(yaw));
   ray.ray.origin.set(x,pool.waterY-.32,z);
   const [hit]=ray.intersectObject(root,true);
   assert.equal(hit.object.name,light.name);
   close(hit.distance,pool.across/2-pool.rim+.006);
  }
  assert.ok(root.getObjectByName('Ватерлиния').userData.poolWater);
  assert.ok(root.getObjectByName('Полированный змеевик').material.roughness<.3);
  const towels=root.getObjectByName('Сложенные полотенца');
  close(new T.Box3().setFromObject(towels).min.y,pool.top);
 }finally{
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
}

for(const id of ['hd7','hd8'])test(id+' · sunken bowl, fitted sauna and dry access',()=>{
 const base=room(id);
 const large=solve(base,'basin',2),steam=solve(base,'sauna');
 verify(large,'basin');verify(steam,'sauna');
 assert.ok(large.best.pool.diameter>(id==='hd7'?5:6));
 assert.ok(steam.best.pool.diameter>(id==='hd7'?3.8:4.7));
 assert.ok(steam.best.pool.volume<large.best.pool.volume);
 model(large);model(steam);
 const another=solve(base,'sauna',71,1);
 verify(another,'sauna');
 assert.notDeepEqual(steam.best.pool.center,another.best.pool.center);
 const original=solve(base);
 assert.equal(original.best.pool.mode,'plunge');
 assert.equal(original.best.sauna,null);
 assert.equal(original.best.pool.steps.length,4);
});

test('a 900 mm dry route follows the real door and all turns on the HD6 sector',()=>{
 const base=room('hd6',.9);
 verify(solve(base,'sauna'),'sauna');
 verify(solve(base,'basin'),'basin');
});

test('HD8 #22 · two full-length places on one radial bench, unchanged bowl and reachable recliner',t=>{
 const {id,settings}=projectExample('22');
 const plan=spacePlan(buildFrame(catalogDesign(id)),settings),{sauna:s,pool,lounger,walk}=plan.best;
 close(pool.diameter,5.76);
 assert.equal(pool.litres,13983);
 assert.ok(lounger?.length>=2&&lounger.width>=.64);
 assert.ok(!walk.unusable&&!walk.stranded&&!walk.enclosed);
 close(s.section.cx,0);
 close(s.section.spread[0],s.section.spread[1]);
 assert.ok(s.w>=4.2&&s.area>=8);
 const q=saunaLocal(s),g=saunaGeometry(s);
 assert.equal(g.reclining.length,2);
 assert.ok(g.panels.every(p=>p.kind==='stone'||p.kind==='glass'));
 assert.ok(g.skin.filter(p=>p.role==='wing'||p.role==='crown').every(p=>p.kind==='stone'));
 const root=saunaModule(s);
 t.after(()=>root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()}));
 assert.ok(new T.Box3().setFromObject(root.getObjectByName('Ниша у парной'),true).min.y>.5);
 const wood=root.getObjectByName('Гнутый ясень · парная');
 assert.equal(wood.userData.finish,'WOOD');
 for(const x of [-1.72,-.87,.91,1.72])for(const y of [.23,1.33,2.50,3.54]){
  const cast=new T.Raycaster(new T.Vector3(x,y,q.z+.42),new T.Vector3(0,0,-1));
  const hit=cast.intersectObject(root,true).find(h=>h.object.userData.finish!=='FABRIC'&&!h.object.material.transparent);
  assert.equal(hit?.object.userData.finish,'STONE','wet face at '+[x,y]);
 }
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 for(const [i,[a,b,c,d]] of g.reclining.entries()){
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  close(distance(a,b),2);close(distance(a,d),.62);
  close(distance(b,c),.62);close(distance(a,c),Math.hypot(2,.62));
  for(let j=0;j<=32;j++)for(const f of [0,.5,1]){
   const [x,z]=a.map((v,k)=>v+(b[k]-v)*j/32+(d[k]-v)*f);
   assert.ok(pointInside(g.benches[0],x,z));
   const u=(x-s.x)*s.u-(z-s.z)*s.v,v=(x-s.x)*s.v+(z-s.z)*s.u;
   assert.ok(i?u>0:u<0);
   ray.ray.origin.set(u,1.56,v);
   const hit=ray.intersectObject(wood)[0];
   assert.ok(hit&&hit.point.y<=q.tops[0]+1e-5&&hit.point.y>=q.tops[0]-.033,'clear timber at '+[u,v]);
  }
 }
});

test('a sunken pool needs no elevated landing and never replaces an unfit bathhouse',()=>{
 const floor=[[-4,-4],[4,-4],[4,4],[-4,4]];
 const bands={standing:floor,profile:{clear:(lo,hi)=>hi>2.86?[]:floor}};
 const base={entry:[0,3.35],bands,width:.85,standingArea:64,tested:0};
 assert.ok(solve(base,'plunge').best.pool);
 assert.ok(solve(base,'basin').best.pool?.sunken);
 bands.profile.clear=(lo,hi)=>hi>1.99?[]:floor;
 for(const mode of ['sauna','basin']){
  const p=solve(base,mode);
  assert.equal(p.best.sauna,null);assert.equal(p.best.pool,null);
  assert.equal(p.best.places,0);assert.equal(p.best.unplaced,2);
 }
});

test('deep pool changes the sump, six internal treads, volume and depth plates without changing the dry route',()=>{
 const base=room('hd8'),sample=projectExample('23').settings;
 const solveDepth=poolDepth=>{
  const settings=spaceSettings({...sample,poolDepth});
  return activities({...base,settings,seed:settings.seed});
 };
 const shallow=solveDepth(.91),deep=solveDepth(sample.poolDepth),p=deep.best.pool;
 assert.equal(sample.poolDepth,1.26);
 close(p.waterDepth,1.26);
 close(p.waterY,shallow.best.pool.waterY);
 close(p.base,-1.33);close(p.bottom,p.base-.048);
 assert.deepEqual(p.outer,shallow.best.pool.outer);assert.deepEqual(deep.best.paths,shallow.best.paths);
 assert.equal(p.parts.inside.length,6);
 const wet=[...p.parts.benches,...p.parts.inside];
 const loss=wet.reduce((a,m)=>a+area(m.shape)*(Math.min(p.waterY,m.top)-p.base),0);
 close(p.volume,p.waterDepth*area(p.inner)-loss);
 assert.ok(p.litres>21000&&p.litres>shallow.best.pool.litres);
 assert.equal(solveDepth(99).best.pool.waterDepth,shallow.best.pool.waterDepth);
 model(deep);
});

test('mitred pool blanks stay independent watertight solids through Sculta, without changing browser batches',async t=>{
 const {loadSculta}=await import('sculta-3d');
 const {detailedLayers,layer}=await import('../scripts/sculta-house.mjs');
 const engine=await loadSculta(),shell=room('hd8');
 for(const mode of ['basin','plunge']){
  const q=solve(shell,mode).best.items[0];
  const root=poolModule({...q,style:'honeycomb'});root.updateMatrixWorld(true);
  t.after(()=>root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()}));
  const names=mode==='plunge'?['Наружные панели','Борт и вкладыш']:
   ['Водосливная щель','Стенки чаши','Секции дна','Полированный змеевик','Отметки глубины'];
  for(const name of names){
   const node=root.getObjectByName(name),count=node.geometry.attributes.position.count;
   const layers=detailedLayers({body:node},{zones:{},hidden:[]});
   let triangles=0;
   for(const {instances} of layers){
    const data=layer(null,[],instances);
    const session=engine.createSession();
    try{
     session.insertAsset('parts.obj',data.bytes);
     const obs=session.eval('unit = load("parts.obj")',{strict:false});
     assert.deepEqual(obs.warnings,[],name);
     triangles+=obs.parts.unit.tris;
    }finally{session.free()}
   }
   assert.equal(triangles,count/3);
   assert.equal(node.geometry.drawRange.count,Infinity);
  }
 }
});
