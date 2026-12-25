import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import * as cli from '../scripts/sculta-house.mjs';
import {projectExample,exampleProjects} from '../src/space-use.js';
import {spaceSettings} from '../src/space-settings.js';
import {poolGeometry} from '../src/space-pool-plan.js';
import {fitSauna} from '../src/space-sauna-plan.js';
import {podiumStock} from '../src/space-podium-layout.js';

test('Sculta uses the same editions, fittings and capacity as the gallery',()=>{
 for(let n=1;n<=exampleProjects.length;n++){
  const {id,system,settings}=projectExample(String(n));
  const argv=[id,'--spaces',String(settings.seed??0),'--details','--example='+n];
  assert.deepEqual(cli.studyOptions(argv).settings,spaceSettings(settings));
  assert.equal(cli.studyOptions(argv).exampleSystem,system);
  assert.deepEqual(cli.studyOptions([id,'--spaces','--details','--example='+n]).settings,spaceSettings(settings));
  const {settings:changed}=cli.studyOptions([...argv,'--fittings=graphite','--places=6']);
  assert.equal(changed.fittings,'graphite');
  assert.equal(changed.places,settings.purpose==='pool'?2:6);
 }
 const argv=['hd6','--spaces','0','--example=15'];
 assert.equal(cli.studyOptions(argv).finishSuffix,'');
 assert.equal(cli.studyOptions([...argv,'--style=capsule','--fittings=warm']).finishSuffix,'-capsule-warm');
 assert.throws(()=>cli.studyOptions(['hd8','--spaces','0','--example=15']),/hd6/);
 assert.throws(()=>cli.studyOptions(['hd8','--spaces','0','--fittings=brass']),/fittings/);
});

test('a short cut at the portal or entry seam keeps both triangles at the Sculta weld precision',()=>{
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.001,0,0,0,1,0,0,0,0,0,1,0,0,0,.000004],3));
 const portal=new T.Mesh(geometry);
 assert.equal(cli.layer(portal).welded,1);
 const entry=cli.houseLayer('entry',portal);
 assert.equal(entry.welded,0);
 assert.equal(entry.triangles,2);
 const result=cli.houseLayer('portal',portal);
 assert.equal(result.triangles,2);
 assert.equal(result.welded,0);
 assert.match(result.transform,/scale\(0\.001/);
 geometry.dispose();portal.material.dispose();
});

test('combined GLB uses one shell and keeps the floor open over a recessed pool',()=>{
 const pane=finish=>({userData:{finish}});
 const stage={group:{},panels:[pane(1),pane(2)],deck:{}};
 const names=plan=>cli.externalLayers(stage,plan).map(o=>o.name);
 assert.ok(names().includes('foundation'));
 assert.ok(names({best:{}}).includes('frame'));
 const floor=new T.Mesh(new T.PlaneGeometry(10,10).rotateX(-Math.PI/2),new T.MeshBasicMaterial({side:T.DoubleSide}));
 stage.deck=new T.Group().add(floor);
 stage.r={shadowMap:{}};
 const plan={shell:{world:(x,z)=>[x,z]},best:{pool:{sunken:true,
  outer:Array.from({length:6},(_,i)=>[2*Math.cos(i*Math.PI/3),2*Math.sin(i*Math.PI/3)])}}};
 const hit=x=>new T.Raycaster(new T.Vector3(x,3,0),new T.Vector3(0,-1,0)).intersectObject(floor).length>0;
 const source=floor.geometry,undo=cli.presentationFloor(stage,plan);
 assert.ok(names(plan).includes('foundation'));
 assert.equal(hit(0),false);
 assert.equal(hit(3),true);
 undo();
 assert.equal(floor.geometry,source);
 assert.equal(hit(0),true);
 floor.geometry.dispose();floor.material.dispose();
 assert.deepEqual(names({canopy:{}}),[]);
 assert.match(cli.externalLayers(stage,{best:{}}).find(o=>o.name==='glazing').style,/alpha=0\./);
});

test('material totals distinguish floor projection, sheet faces, seats and loft net',()=>{
 const settings=spaceSettings(projectExample('20').settings);
 const best={upper:true,permanent:4,capacity:5,unplaced:0,podium:{area:1.75},
  sofa:{width:2.16,facing:'kitchen',line:1,center:0},
  hammock:{nets:[{}],area:1.6,hardArea:4.1,cordMetres:84.2},upperArea:3.71,highArea:1.4};
 const plan={seed:0,settings,best,windows:{cells:new Set()}};
 const stock=podiumStock(plan),{home,programmes}=cli.studyReport(plan,{});
 assert.equal(home.beds,4);assert.equal(home.guestBeds,1);assert.equal(home.capacity,5);
 assert.equal(programmes[0].places,5);
 assert.equal(home.podium.area,1.75);assert.equal(home.podiumStock.area,stock.area);
 assert.equal(home.podiumStock.covers,stock.covers);
 assert.equal(home.podiumStock.count,stock.rows.reduce((sum,r)=>sum+r.count,0));
 assert.equal(home.deck.hardArea,4.1);assert.equal(home.deck.netArea,1.6);
 assert.equal(home.deck.cordMetres,84.2);assert.equal(home.deck.netCount,1);
});

test('the sunken basin keeps its clear floor opening and actual water volume in a furnished study',t=>{
 const settings=spaceSettings(projectExample('22').settings);
 const pool={...poolGeometry(.41,-.38,1.5),sunken:true};
 const sauna={w:2.1,d:1.84,h:2.25,area:3.864,glassArea:2.2,lightWidth:.28,lightHeight:2};
 const best={activity:true,pool,sauna,lounger:{length:2.04},places:2,items:[{purpose:'pool',seats:2}]};
 const plan={settings,best,windows:{cells:new Set()},shell:{floor:[[-4,-4],[4,-4],[4,4],[-4,4]]}};
 const zones={root:new T.Group(),layers:{activities:new T.Group()}};
 cli.addStudyFloor(plan,zones,false);
 assert.equal(zones.layers.floor,undefined);
 cli.addStudyFloor(plan,zones,true);
 const floor=zones.layers.floor.children[0];
 t.after(()=>{floor.geometry.dispose();floor.material.dispose()});
 const ray=(x,z)=>new T.Raycaster(new T.Vector3(x,1,z),new T.Vector3(0,-1,0)).intersectObject(floor);
 assert.equal(ray(...pool.center).length,0);
 assert.ok(ray(2.4,-.78).length);
 const [room]=cli.studyReport(plan,zones.layers).programmes;
 assert.equal(room.places,2);assert.equal(room.items[0].seats,2);
 assert.equal(room.pool.volume,pool.volume);assert.equal(room.pool.litres,pool.litres);
 assert.equal(room.pool.diameter,3);assert.equal(room.pool.across,pool.across);
 assert.equal(room.sauna.glassArea,sauna.glassArea);assert.equal(room.lounger.length,2.04);
});

test('gross sauna volume integrates the sloped lining along both splayed wings',()=>{
 // A shed roof over a trapezoid. Both width and height are affine in
 // distance from the entrance, so Simpson integration is exact.
 const floor=[[-4,-3.4],[4,-3.4],[4,4],[-4,4]];
 const top=floor.map(([x,z])=>[x,4+.1*z,z]);
 const a=[-4,0,-3.4],b=[4,0,-3.4];
 const triangles=[[a,b,top[1]],[a,top[0],top[1]],[top[0],top[1],top[2]],[top[0],top[3],top[2]]].map(p=>({p}));
 const plan={shell:{floor,triangles},bands:{profile:{clear:()=>floor}}};
 const sauna=fitSauna(plan,{x:0,z:-2.3,u:1,v:0,w:2.75,d:1.55,h:2.19,clear:.8});
 assert.ok(sauna);
 const {face,spread}=sauna.section,z=sauna.z+face,d=z+3.4*.997;
 const slice=t=>(sauna.w+(spread[0]+spread[1])*t)*(4+.1*(z-t)/.997-.012);
 const expected=d*(slice(0)+4*slice(d/2)+slice(d))/6;
 const settings=spaceSettings(projectExample('22').settings);
 const {programmes:[room]}=cli.studyReport({settings,windows:{cells:[]},best:{activity:true,sauna}},{});
 assert.ok(Math.abs(room.sauna.volume-expected)<1e-8);
 assert.equal(room.sauna.peak,sauna.section.peak);
 const lower=(sauna.w*d+(spread[0]+spread[1])*d*d*.5)*(room.sauna.ceiling-.012);
 assert.ok(Math.abs(room.sauna.roomVolume-lower)<1e-8);
 assert.ok(room.sauna.above>0&&room.sauna.above+lower<expected);
 assert.equal(room.sauna.depth,sauna.depth);
 assert.ok(room.sauna.benchAreas.every(n=>n>0));
});

test('tinted ash, water and additive light keep their colours and numeric material parameters',t=>{
 const root=new T.Group();
 for(const kind of ['WOOD','WASH','water']){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
  g.setAttribute('color',new T.Float32BufferAttribute([.1,.2,.3,.2,.3,.4,.3,.4,.5],3));
  const m=kind==='WASH'?new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending}):
   new T.MeshStandardMaterial({vertexColors:true,transparent:kind==='water'});
  const mesh=new T.Mesh(g,m);
  if(kind==='water')mesh.userData.poolWater=true;else mesh.userData.finish=kind;
  root.add(mesh);t.after(()=>{g.dispose();m.dispose()});
 }
 root.updateMatrixWorld(true);
 const groups=cli.detailedLayers({activities:root},{zones:{},hidden:[]});
 assert.equal(groups.length,3);
 for(const {instances,style} of groups){
  assert.doesNotMatch(style,/undefined|NaN|Infinity/);
  const {colors}=cli.layer(null,[],instances);
  assert.equal(colors?.length,18);
  assert.equal(colors[3],Math.fround(.1));
 }
});

test('guest WC stays identifiable in the GLB even with the same finish as the venue',t=>{
 const root=new T.Group(),room=new T.Group();
 room.userData.kind='public-wc';
 const g=new T.BoxGeometry(.4,.1,.2),m=new T.MeshStandardMaterial();
 t.after(()=>{g.dispose();m.dispose()});
 const a=new T.Mesh(g,m),b=new T.Mesh(g,m);
 b.position.set(1,0,0);
 root.add(a,room);room.add(b);
 root.updateMatrixWorld(true);
 const groups=cli.detailedLayers({activities:root},{zones:{},hidden:[]});
 assert.equal(groups.length,2);
 assert.equal(groups.find(x=>x.name.startsWith('detail_activities_wc_')).instances[0][0],b);
});
