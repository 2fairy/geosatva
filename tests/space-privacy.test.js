import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {mid,overlaps,deckTop} from '../src/space-zones.js';
import {spanAt} from '../src/space-contours.js';
import {privacyPlan,spacePrivacy,setPrivacy,privacyTouch,privacySweep,privacyHandles} from '../src/space-privacy.js';
import {loftParts} from '../src/space-sleep.js';
import {dressRoom} from '../src/hd6-surfaces.js';

function fixture(id,options){
 const config=catalogDesign(id),m=buildFrame(config),opt=normalizeAccessories(config.accessories);
 const door=buildEntry(deckPlan(m,opt.deck),opt,{},m.faces,m);
 try{
  const glassCells=new Set(m.faces.filter(f=>f.referenceWindow&&!door?.userData.entryCells.has(f.faceKey)).map(f=>f.faceKey));
  const plan=spaceStudy(m,options,spaceEntry({entryPreview:door,glassCells}));
  assert.ok(plan.best,[id,plan.error,plan.reason].join(' '));
  return plan;
 }finally{
  for(const obj of [door,door?.userData.portal])obj?.traverse(o=>o.geometry?.dispose());
 }
}
function release(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}
function point(run,u,v=0){
 const [x,z]=run.origin,[c,s]=run.axis;
 return [x+c*u-s*v,z+s*u+c*v];
}
function blocked(root,run,u,y){
 const [x,z]=point(run,u,.16),[c,s]=run.axis;
 const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(s,0,-c),0,.38);
 return ray.intersectObject(root,true).length>0;
}
function validate(root){
 let meshes=0;
 root.traverse(o=>{
  if(!o.isMesh)return;
  meshes++;
  assert.match(o.geometry.name,/^Sculta/);
  assert.equal(o.material.transparent,false);
  const p=o.geometry.attributes.position,index=o.geometry.index;
  const q=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i);
  for(let i=0;i<(index?.count??p.count);i+=3)assert.ok(new T.Triangle(q(i),q(i+1),q(i+2)).getArea()>1e-10);
  if(o.isInstancedMesh){
   const matrix=new T.Matrix4();
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);assert.ok(matrix.determinant()>0)}
  }
 });
 assert.ok(meshes>0&&meshes<26);
}
function clearTimberRail(plan,runs){
 const rail=loftParts({...plan,settings:{...plan.settings,style:'timber',railMode:'slats'}});
 let checked=0;
 try{
  rail.updateMatrixWorld(true);
  const matrix=new T.Matrix4(),b=new T.Box3();
  rail.traverse(mesh=>{
   if(!mesh.isMesh)return;
   mesh.geometry.computeBoundingBox();
   for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix);else matrix.identity();
    b.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.premultiply(mesh.matrixWorld));
    if(b.max.y<=deckTop+.04)continue;
    checked++;
    const box=[b.min.x,b.max.x,b.min.z,b.max.z];
    for(const run of runs)assert.ok(!overlaps(run.box,box),run.role+' / '+mesh.parent.name);
   }
  });
  assert.ok(checked>0);
 }finally{release(rail)}
}

for(const [id,options] of [['family68',{seed:4,side:1}],['hd6',{}],['hd7',{seed:4,people:3,side:1}]]){
 test(id+' · sleeping screens leave the checked approach and the entire landing free',t=>{
  const p=fixture(id,options),c=p.best,layout=privacyPlan(p);
  const item=layout.sleep,root=spacePrivacy(p,layout);
  t.after(()=>release(root));validate(root);
  assert.equal(item.kind,id==='family68'?'wall':'loft');
  assert.equal(root.userData.privacy,layout);
  const cloth=[];
  root.traverse(o=>{if(o.morphTargetInfluences&&o.userData.finish==='FABRIC')cloth.push(o)});
  assert.equal(cloth.length,item.runs.length);
  assert.ok(item.runs.some(run=>run.role==='foot'));
  const side=item.runs.find(run=>run.role==='access');
  assert.ok(side.clearWidth>.7);
  const feet=c.upper?deckTop:0;
  if(c.upper)clearTimberRail(p,item.runs);
  if(id==='hd6'){
   const surfaces=dressRoom(root);
   try{
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    cloth[0].material.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.indexOf('modelMatrix*vec4(transformed,1.)')>
     shader.vertexShader.indexOf('#include <morphtarget_vertex>'));
    assert.match(shader.fragmentShader,/ROOM_FABRIC/);
   }finally{surfaces.dispose()}
  }
  for(const run of item.runs){
   assert.ok(p.shell.ceiling(run.box)>=run.hi+.04);
   assert.ok(run.folds>=7&&run.trim<=.035&&run.packed<run.length*.25);
   assert.equal(run.leaves.length,0);
   for(const box of [c.stair,c.landing,c.flue?.riser,...c.extraBeds].filter(Boolean))assert.ok(!overlaps(box,run.box));
  }
  const target=c.upper?mid(c.landing):c.paths[2].at(-1);
  assert.equal(privacySweep(item,0,1,...target,feet,c.upper?.23:p.width/2),false);
  assert.equal(privacyTouch(item,1,...target,feet,c.upper?.23:p.width/2),false);
  const u=side.length-side.clearWidth/2,at=point(side,u);
  for(const amount of [0,.5,1,0]){
   setPrivacy(root,'sleep',amount);root.updateMatrixWorld(true);
   const handles=privacyHandles(item,amount);
   assert.equal(handles.length,2*item.runs.length);assert.ok(handles.flat().every(Number.isFinite));
   for(const [i,mesh] of cloth.entries()){
    const run=item.runs[i],p=new T.Vector3(),box=new T.Box3();
    for(let k=0;k<mesh.geometry.attributes.position.count;k+=5)box.expandByPoint(mesh.getVertexPosition(k,p));
    const span=run.packed+amount*run.clearWidth;
    assert.ok(box.min.x>=-1e-5&&box.max.x<=span+1e-5&&box.max.x>span-.008);
    assert.ok(box.min.z>=-run.trim&&box.max.z<=run.trim&&box.max.z-box.min.z>.01);
    assert.ok(box.min.y>run.lo&&box.max.y<=run.hi);
   }
   if(amount!==.5){
    assert.equal(blocked(root,side,u,feet+.62),!!amount);
    assert.equal(privacyTouch(item,amount,...at,feet,.15),!!amount);
   }
  }
  assert.equal(privacySweep(item,0,1,...at,feet,.15),true);
  if(c.upper)assert.equal(privacySweep(item,0,1,...at,0,.2),false);
  assert.equal(privacyTouch(item,1,...mid(c.bed),feet),false);
 });
}

test('Twins · the lined arch is opaque when closed and the planned route opens from either side',t=>{
 const p=fixture('twins',{seed:4}),layout=privacyPlan(p),item=layout.partition;
 const root=spacePrivacy(p,layout);
 t.after(()=>release(root));validate(root);
 const [run]=item.runs,{seam}=p.pair;
 const screen=root.children.find(o=>o.userData.privacyKey==='partition');
 const lining=screen.getObjectByName('Обрамление по граням куполов').geometry;
 const vertices=lining.attributes.position.count/run.profile.length;
 assert.equal(vertices%3,0);
 assert.deepEqual(lining.userData.scultaCuts,run.profile.map((_,i)=>vertices*(i+1)),
  'Sculta must keep the touching boards of the arch separate');
 screen.traverse(o=>{if(o.isMesh)assert.notEqual(o.userData.finish,'FABRIC')});
 assert.ok(item.clearWidth>=seam.routeWidth&&item.head>=2);
 for(const d of [-1,0,1]){
  const actual=p.shell.world(...point(run,d));
  assert.ok(Math.hypot(...actual.map((q,i)=>q-seam.center[i]-d*seam.tangent[i]))<1e-6);
 }
 for(const [l,r,L,R,a,b] of run.profile){
  for(const [x,y] of [[l,a],[r,a],[L,b],[R,b]]){
   const [lo,hi]=spanAt(seam.section,1,y);
   assert.ok(x>=lo-1e-6&&x<=hi+1e-6);
  }
 }
 for(const t of [0,.25,.5,.75,1,0]){
  setPrivacy(root,'partition',t);root.updateMatrixWorld(true);
  const handles=privacyHandles(item,t);
  assert.equal(handles.length,4);assert.ok(handles.flat().every(Number.isFinite));
  if(t===0||t===1){
   for(const u of [-.59,-.31,-.01,.01,.31,.59]){
    assert.equal(blocked(screen,run,u,1.63),!!t);
    assert.equal(privacyTouch(item,t,...point(run,u)),!!t);
   }
   assert.equal(blocked(screen,run,0,item.head+.12),true);
   for(const sign of [-1,1])assert.equal(blocked(screen,run,sign*(run.half+.14),1.2),true);
  }
 }
 for(const sign of [-1,1]){
  assert.equal(privacySweep(item,0,1,...point(run,.36,.1*sign)),true);
  assert.equal(privacySweep(item,1,0,...point(run,.36,.58*sign)),false);
 }
 assert.equal(privacyTouch(item,1,...run.origin),true);
 assert.equal(privacySweep(item,0,.18,...run.origin),false);
 assert.equal(privacySweep(item,.18,1,...run.origin),true);
 assert.equal(privacySweep(item,0,1,...point(run,run.end+.04)),true);
});

test('an absent room or unsupported purpose adds no invisible barriers',()=>{
 assert.deepEqual(privacyPlan({error:'fit'}),{});
 assert.deepEqual(privacyHandles(undefined,1),[]);
 assert.equal(privacyTouch(undefined,1,0,0),false);
 assert.equal(privacySweep(undefined,0,1,0,0),false);
 assert.deepEqual(privacyPlan({best:{activity:true},shell:{}}),{});
});
