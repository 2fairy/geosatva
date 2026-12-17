import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {enterInterior,walkBounds,walkStart} from '../src/interior-view.js';
import {deckGround} from '../src/deck.js';
import {volumeSteps,volumeDesign} from '../src/volume-series.js';
import {buildFrame} from '../src/model.js';

for(const system of ['hexa','tria','zome'])test(system+' interior starts within walkable space and stops at shell',()=>{
 for(const size of volumeSteps){
  const m=buildFrame(volumeDesign(system,size));
  const {x,z,eye}=walkStart(m,m.parts[0].id,new Set());
  const clear=walkBounds(m,eye);
  assert.equal(eye,1.62);
  assert.ok(clear(x,z));
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8;
   let d=0;
   while(d<20&&clear(x+d*Math.cos(angle),z+d*Math.sin(angle)))d+=.07;
   assert.ok(d<20,'open perimeter '+size+' '+i);
  }
 }
});

function rig(t){
 const win=new EventTarget();
 let clock=0,id=0;
 const frames=new Map();
 const env={window:win,document:{querySelector:()=>null},performance:{now:()=>clock},
  requestAnimationFrame(fn){frames.set(++id,fn);return id},
  cancelAnimationFrame(key){frames.delete(key)}};
 function tick(){
  clock+=1000/60;
  for(const [key,fn] of [...frames])if(frames.delete(key))fn(clock);
 }
 for(const [key,value] of Object.entries(env)){
  const saved=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>saved?Object.defineProperty(globalThis,key,saved):delete globalThis[key]);
  globalThis[key]=value;
 }
 const forward=new EventTarget(),back=new EventTarget(),button={hidden:false};
 forward.dataset={walk:'KeyW'};back.dataset={walk:'KeyS'};
 const pad={querySelector:()=>button,querySelectorAll:()=>[forward,back]};
 const camera=new PerspectiveCamera(50);camera.position.set(1,3,7);
 const s={cam:camera,c:new EventTarget(),controls:{enabled:true,update(){}},draw(){},
  model:{parts:[{x:0,z:0,height:3}],faces:[]},glassCells:new Set(),plans:[]};
 const move=(steps=1)=>{for(let i=0;i<Math.abs(steps);i++)(steps>0?forward:back).dispatchEvent(new Event('click'))};
 const key=(code,type='keydown')=>win.dispatchEvent(Object.assign(new Event(type),{code}));
 return {s,pad,button,move,key,pos:camera.position,frames,tick};
}

test('one camera draw and focus check per moving frame, including descent, none at a stop',t=>{
 const {s,pad,key,pos,frames,tick}=rig(t);
 let draws=0,picks=0,blocked=false,level=0;
 s.walkKind='interior';
 s.draw=()=>draws++;
 s.clearing={setting:{height:()=>level-deckGround}};
 s.generatedHome={visit:()=>({plan:{clear:()=>!blocked},spawn:{x:0,z:0,yaw:0},sync(){picks++},dispose(){}})};
 const walk=enterInterior(s,pad);
 const pointer=(type,clientX)=>s.c.dispatchEvent(Object.assign(new Event(type),{button:0,pointerId:1,clientX,clientY:0}));
 s.c.clientHeight=600;s.c.setPointerCapture=()=>{};
 pointer('pointerdown',0);key('KeyW');
 draws=picks=0;
 for(let i=0;i<30;i++){
  for(let j=1;j<=6;j++)pointer('pointermove',6*i+j);
  tick();
 }
 assert.equal(draws,30);assert.equal(picks,30);
 assert.ok(Math.abs(s.cam.rotation.y-.48)<1e-12);
 assert.ok(Math.abs(pos.x+.18842)<.00001&&Math.abs(pos.z+.74411)<.00001);
 blocked=true;
 for(let i=0;i<30;i++)tick();
 assert.equal(draws,30);assert.equal(picks,30);
 blocked=false;level=-.5;
 for(let i=0;i<6;i++)tick();
 assert.equal(draws,36);assert.equal(picks,36);
 assert.ok(Math.abs(pos.y-1.315)<1e-8);
 key('KeyW','keyup');
 for(let i=0;i<30;i++)tick();
 assert.equal(frames.size,0);assert.ok(Math.abs(pos.y-1.12)<1e-8);
 pointer('pointermove',200);
 assert.equal(frames.size,1);walk.dispose();assert.equal(frames.size,0);
});

test('walk slices preserve exact clearance at row boundaries, corners and point posts',()=>{
 const wall=(a,b,c,d)=>[[a,0,b],[c,0,d],[c,2,d],[a,2,b]];
 const clear=walkBounds({faces:[{p:wall(-2,-1,2,-1)}],
  postStudy:{posts:[{surfaces:[wall(0,1.1,0,1.1)]}]}},1.62);
 for(const x of [-2.25,-2.16,-2,0,2,2.23,2.27])for(const z of [-1.25,-1.24,-1,-.76,-.75,.85,.87,1,1.1,1.34]){
  const u=Math.max(-2,Math.min(x,2));
  assert.equal(clear(x,z),(x-u)**2+(z+1)**2>.24**2&&x*x+(z-1.1)**2>.24**2);
 }
});

test('looking directly at a wall does not render floating-point sideways drift',t=>{
 const {s,pad,key,tick,pos}=rig(t);
 s.walkKind='frame';
 s.model.faces=[{p:[[-2,0,1.3],[2,0,1.3],[2,2,1.3],[-2,2,1.3]]}];
 let draws=0;s.draw=()=>draws++;
 const walk=enterInterior(s,pad);
 key('KeyW');
 for(let i=0;i<100;i++)tick();
 assert.ok(pos.z>1&&pos.z<1.06);
 draws=0;
 for(let i=0;i<30;i++)tick();
 assert.equal(draws,0);
 walk.dispose();
});

test('a click or F before the next paint sees the latest aim',t=>{
 const {s,pad,key,tick}=rig(t);
 let hit,focus,used;
 s.walkKind='interior';
 s.generatedHome={visit:()=>({plan:{clear:()=>true},spawn:{x:0,z:0,yaw:0},
  sync(){focus=s.cam.rotation.y},use(){used=focus},
  click(ray){hit=ray.direction.clone();return true},dispose(){}})};
 const walk=enterInterior(s,pad);
 s.c.clientHeight=600;s.c.setPointerCapture=()=>{};
 s.c.getBoundingClientRect=()=>({left:0,top:0,width:600,height:600});
 const pointer=(type,clientX)=>s.c.dispatchEvent(Object.assign(new Event(type),{button:0,pointerId:1,clientX,clientY:300}));
 pointer('pointerdown',297);pointer('pointermove',300);pointer('pointerup',300);
 key('KeyF');tick();
 assert.ok(Math.abs(used-.008)<1e-12);
 assert.ok(Math.abs(hit.x+Math.sin(.008)*Math.cos(.11))<1e-12);
 walk.dispose();
});

test('switching walk kind isolates site, furniture, reference actions and key handlers',t=>{
 const {s,pad,button,move,key,pos}=rig(t);
 let visits=0,uses=0,exits=0,disposals=0;
 const room={plan:{clear:()=>false,world:(x,z)=>[x,z],yaw:0},sync(){},wake(){},use(){uses++},dispose(){disposals++}};
 s.exitInterior=()=>exits++;
 s.generatedHome={visit(){visits++;return {...room,spawn:{x:1,z:2,yaw:0}}}};
 s.clearing={setting:{height:()=>{throw Error('hidden site')},blocked:()=>true}};
 s.walkKind='frame';
 const frame=enterInterior(s,pad);
 assert.equal(frame.kind,'frame');assert.equal(button.hidden,true);
 move(15);assert.ok(pos.z>1);assert.equal(pos.y,1.62);key('KeyF');frame.dispose();
 assert.deepEqual(pos.toArray(),[1,3,7]);assert.equal(s.controls.enabled,true);
 s.walkKind='dome';
 const dome=enterInterior(s,pad);
 assert.equal(dome.kind,'dome');assert.equal(visits,0);assert.equal(button.hidden,true);dome.dispose();
 s.walkKind='interior';
 const interior=enterInterior(s,pad);
 assert.equal(interior.kind,'interior');assert.equal(visits,1);assert.equal(pos.z,2);
 key('KeyF');interior.dispose();
 s.walkKind='reference';
 const reference=enterInterior(s,pad,true,()=>room);
 assert.equal(reference.kind,'reference');assert.equal(reference.furnished,true);
 assert.equal(pos.z,2.52);key('KeyF');key('Escape');reference.dispose();key('Escape');
 assert.equal(visits,1);assert.equal(exits,1);assert.equal(uses,2);assert.equal(disposals,2);
});

test('tent frame crosses the open end on the grid, empty dome respects the flap and ground',t=>{
 const {s,pad,button,move,key,pos}=rig(t);
 const canopy={lo:-.52,hi:.52,barriers:[[[-2,2],[2,2]],[[-2,-2],[2,-2]]]};
 const study={canopy,entry:[0,1.95],shell:{world:(x,z)=>[x,z],local:(x,z)=>[x,z]}};
 let open=false;
 s.generatedHome={study,canopy,ground:()=>-.5,passage:(x,z)=>open||z<1.76,
  visit(){throw Error('hidden furniture')},
  door(){return {toggle(){open=!open},dispose(){open=false}}}};
 s.walkKind='frame';
 const frame=enterInterior(s,pad);
 assert.equal(button.hidden,true);
 // Move through the front, then back up against the opposing wall.
 const dir=Math.cos(s.cam.rotation.y)>0?-1:1;
 move(26*dir);assert.ok(pos.z>2);assert.equal(pos.y,1.62);
 move(-56*dir);assert.ok(pos.z<0&&pos.z>-1.76);frame.dispose();
 s.walkKind='dome';
 const dome=enterInterior(s,pad);
 assert.equal(button.hidden,false);assert.equal(pos.y,1.12);assert.ok(pos.z<1.76);
 const out=Math.cos(s.cam.rotation.y)>0?-1:1;
 move(18*out);assert.ok(pos.z<1.76);
 key('KeyE');move(18*out);assert.ok(pos.z>2);assert.equal(pos.y,1.12);
 dome.dispose();assert.equal(button.hidden,true);assert.equal(open,false);
});
