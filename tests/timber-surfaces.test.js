import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {clearance,surfaces} from '../src/timber-checks.js';
import {dot,sub} from '../src/geometry.js';
import {roomEdition,editions} from '../src/room-editions.js';
import {profilesFor,timberRoute,timberURL} from '../src/timber-design.js';
import {buildTimberFrame} from '../src/timber-model.js';
import {innerFaces} from '../src/timber-lining.js';
import {roomDetails} from '../src/timber-details.js';
import {roomEnvelope,timberMeshes} from '../src/timber-mesh.js';
import {timberSurfaces} from '../src/timber-surfaces.js';
import {disposeWardrobe} from '../src/timber-wardrobe.js';

test('HD6 inner lining and reveals follow the bay without converting glass to opaque walls',()=>{
 const model=buildTimberFrame(roomEdition('bay',1)),built=timberMeshes(model);
 const {interior_lining:wall,interior_frame:frame,interior_plinth:plinth}=built.layers;
 for(const mesh of [wall,frame,plinth]){
  assert.ok(mesh.userData.interior);
  assert.equal(mesh.geometry.userData.scultaCuts.at(-1),mesh.geometry.attributes.position.count);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
 }
 assert.ok(frame.userData.parts.every(p=>p.kind==='glass'));
 assert.ok(wall.userData.parts.every(p=>p.kind!=='glass'));
 const floor=built.layers.floor.material;
 const details=roomDetails(model),surfaces=timberSurfaces(model,built,details);
 assert.equal(wall.material.customProgramCacheKey(),'hd6:WOOD');
 assert.equal(built.layers.floor.material.customProgramCacheKey(),'hd6:WOOD:boards');
 surfaces.show(false);
 assert.equal(built.layers.floor.material,floor);
 surfaces.show(true);
 assert.notEqual(built.layers.floor.material,floor);
 const cup=details.children.find(m=>m.geometry.name==='Sculta · tumbler');
 assert.equal(cup.material.customProgramCacheKey(),'hd6:LAMINATE');
 assert.ok(built.layers.glass.material.transparent);
 surfaces.dispose();disposeWardrobe(details);built.dispose();
});

test('the 18 catalogue layouts clear the fitted lining, including wardrobe backs and glass reveals',()=>{
 for(const type of Object.keys(editions))for(const i of [0,1]){
  const model=buildTimberFrame(roomEdition(type,i)),lining=roomEnvelope(model);
  assert.deepEqual(model.levels.room.missingItems,[],type+' '+i);
  assert.equal(model.steelProfiles.maxWidth,Math.max(0,...model.panels.filter(p=>p.kind==='steel').map(p=>p.sheet.width)));
  if(type==='alpine'&&!i){
   assert.equal(model.config.height,5.6);
   assert.ok(model.levels.room.added.includes('кухонный модуль'));
  }
  if(type==='bay'){
   const fitted=model.beams.find(p=>p.name===(i?'Рабочий стол':'Столешница у окна'));
   assert.ok(fitted.a[0]>model.levels.cut&&fitted.b[0]>model.levels.cut);
   if(i)assert.equal(model.beams.filter(p=>p.name==='Столешница у окна').length,0);
  }
  if(type==='garden'&&!i)assert.ok(model.beams.find(p=>p.name==='Стебель').a[0]>0);
  for(const part of model.beams.filter(p=>p.name==='Бюро у окна'||p.name==='Опора бюро')){
   const {a,b,width,depth}=part;
   const point=s=>[(a[0]+b[0])/2,a[1]-depth/2,a[2]+s*width/2];
   assert.deepEqual(clearance({from:point(-1),to:point(1),width:Math.abs(a[0]-b[0]),height:depth},lining).hits,[]);
  }
  for(const path of model.levels.openings)assert.deepEqual(clearance(path,lining).hits,[],type+' '+path.name);
  for(const q of model.levels.room.zones){
   const {x,y,z,w,d}=q;
   const height=q.wardrobe?.height??(q.key==='кровать'?1.65:1.98);
   const area={from:[x,y,z-d/2],to:[x,y,z+d/2],width:w,height};
   assert.deepEqual(clearance(area,lining).hits,[],type+' '+(q.key??'wardrobe'));
  }
 }
});

test('pavilion editions have visitor seating, clear aisles and no domestic kit, even from a mixed URL',()=>{
 assert.deepEqual(editions.saucer,['music','tea']);
 for(const i of [0,1]){
  const c=roomEdition('saucer',i);
  const url=new URL(timberURL(c),'http://localhost/');
  for(const key of ['bed','kitchen','storage','pack'])url.searchParams.set(key,'1');
  url.searchParams.set('extra','work');
  assert.deepEqual(timberRoute(url).config,c);
  const m=buildTimberFrame(c),room=m.levels.room;
  assert.equal(room.seats,8);
  assert.equal(room.performers,1-i);
  assert.ok(!room.wardrobe&&!m.levels.fixedBed);
  const count=name=>m.beams.filter(q=>q.name===name).length;
  assert.equal(count('Сиденье посетителя'),8);
  assert.equal(count('Общий чайный стол'),i*2);
  assert.equal(count('Электропиано'),1-i);
  assert.equal(count('Акустика'),2*(1-i));
  assert.equal(count('Банкетка музыканта'),1-i);
  assert.ok(!m.beams.some(q=>/Матрас|Кухня|Мойка|Монитор|Рабочий стол|кровати/.test(q.name)));
  const detail=roomDetails(m),instances=shape=>detail.children.find(q=>q.geometry.name==='Sculta · '+shape)?.count;
  assert.equal(i?instances('tumbler'):instances('stem'),i?8:36);
  disposeWardrobe(detail);
  const faces=surfaces(m).concat(roomEnvelope(m));
  for(const path of m.levels.openings)assert.deepEqual(clearance(path,faces).hits,[],path.name);
 }
});

test('the smallest conservatory accepts the original planter or both full-length yoga mats',()=>{
 for(const i of [0,1]){
  const m=buildTimberFrame({...roomEdition('garden',i),diameter:6,height:3.6,length:3});
  const {room}=m.levels;
  assert.ok(!room.missing);
  const pieces=m.beams.filter(p=>p.name===(i?'Коврик':'Кашпо'));
  assert.equal(pieces.length,i?2:1);
  assert.ok(pieces.every(q=>i?Math.abs(q.width-1.85)<1e-6:Math.abs(q.length-1.48)<1e-6));
  const faces=surfaces(m).concat(roomEnvelope(m));
  for(const path of m.levels.openings)assert.deepEqual(clearance(path,faces).hits,[],path.name);
 }
});

test('the saucer skirting reaches the deck and joins each sloping panel without an exposed rib',()=>{
 for(const profile of profilesFor('saucer')){
  const model=buildTimberFrame({type:'saucer',profile,diameter:12,height:6.4,split:true});
  const built=timberMeshes(model),ray=new Raycaster();
  assert.deepEqual(clearance(model.levels.openings[0],roomEnvelope(model)).hits,[]);
  for(const h of [.0001,.04,.0819,.0821,.11])for(let i=0;i<80;i++){
   const a=2*Math.PI*(i+.33)/80;
   if(Math.cos(a)>.95)continue;
   ray.set(new Vector3(0,model.levels.floor+h,0),new Vector3(Math.sin(a),0,Math.cos(a)));
   const hit=ray.intersectObjects(built.group.children.filter(m=>!m.userData.service),false)[0];
   const layer=hit?.object.name;
   assert.ok(h<.082?layer==='interior_plinth':['interior_lining','interior_joint'].includes(layer),
    [profile,h,i,layer].join('/'));
  }
  built.dispose();
 }
});

test('the alpine ridge clears the full 150 mm rafter on both pitches, even at the steepest angle',()=>{
 for(const profile of profilesFor('alpine')){
  const m=buildTimberFrame({type:'alpine',profile,diameter:5.6,height:6.4,split:true});
  const nodes=new Map();
  for(const [part,ring] of innerFaces(m)){
   if(part.name!=='Фальц ската')continue;
   (part.liningShell??part.p).forEach((q,i)=>{
    if(q[1]<m.levels.floor+m.config.height-.001)return;
    assert.ok(dot(sub(q,ring[i]),part.n)>.15);
    if(nodes.has(q[2]))assert.deepEqual(nodes.get(q[2]),ring[i]);
    nodes.set(q[2],ring[i]);
   });
  }
  assert.ok(nodes.size>3);
 }
});
