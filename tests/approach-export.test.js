import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import * as writer from 'openskp';
import {exampleDesign} from '../src/house-catalog.js';
import {projectExample} from '../src/space-use.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildFrame} from '../src/model.js';
import {buildEntry,stairProfile} from '../src/entry-preview.js';
import {spanAt,area} from '../src/space-contours.js';
import {deckPlan,deckGround,deckTop} from '../src/deck.js';
import {withOpening} from '../src/opening-model.js';
import {walkGround} from '../src/walk-ground.js';
import {walkPassage} from '../src/walk-passage.js';
import {walkBounds} from '../src/interior-view.js';
import {modelSKP} from '../src/model-skp.js';
import {assemblyDrawings} from '../src/assembly-drawings.js';

const design=exampleDesign(projectExample('26')),model=buildFrame(design);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
function fixture(t,overrides={},number='26'){
 const preset=number==='26'?design:exampleDesign(projectExample(number));
 const frame=number==='26'?model:buildFrame(preset);
 const options=normalizeAccessories({...preset.accessories,approach:'stairs',deck:0,...overrides});
 const plans=deckPlan(frame,options.deck);
 const entryPreview=buildEntry(plans,options,{},frame.faces,frame);
 const data=entryPreview.userData;
 t.after(()=>{for(const root of [entryPreview,data.portal])root?.traverse(o=>o.geometry?.dispose())});
 return {model:frame,options,plans,entryPreview,data,drawnFrame:withOpening(frame,entryPreview)};
}

test('ZD8 without a terrace keeps the open leaf and a standing visitor above the supported landing',t=>{
 const stage=fixture(t),{entryPreview,data,drawnFrame}=stage;
 const {start,width,offset}=data.approach,{swing}=data;
 assert.equal(design.design,'zd8');
 assert.equal(data.dimensions.width,1.04);
 assert.ok(start>=swing.pivot.position.z+swing.width+.26+.24-1e-8,'landing ends inside the door sweep');
 const parts=drawnFrame.opening.approach.parts;
 const landing=parts.find(p=>p.kind==='landing');
 const supports=parts.filter(p=>p.kind==='landing-support');
 assert.equal(supports.length,2);
 close(landing.top,deckTop);
 for(const p of supports){
  close(p.bottom,deckGround);
  close(p.top,landing.bottom);
  close(Math.max(...p.p.map(v=>data.cut.local(v)[2])),start);
 }
 const at=s=>entryPreview.localToWorld(new Vector3(offset,0,s));
 const pass=walkPassage(stage,1.62,null,walkBounds);
 const door=at(data.seat);
 assert.ok(!pass(door.x,door.z));
 swing.angle=Math.PI/2;
 const {tread,rise,rises,run}=stairProfile();
 for(const sign of [-1,1])for(let i=0;i<=100;i++){
  const p=at(-1.2+(start+run+1.6)*(sign>0?i:100-i)/100);
  assert.ok(pass(p.x,p.z));
 }
 for(let i=0;i<rises;i++){
  const p=at(start+(i-.5)*tread);
  close(walkGround(stage,p.x,p.z),-i*rise);
 }
 for(const p of parts.filter(p=>p.kind==='tread')){
  close(p.width,width);
  close(p.top,deckTop-p.step*rise);
 }
});

test('a full terrace already supplies the landing and a ramp keeps its own profile',t=>{
 const stairs=fixture(t,{deck:2.5}),ramp=fixture(t,{approach:'ramp',rampLength:7.2});
 const a=stairs.drawnFrame.opening.approach;
 close(a.start,2.5);
 assert.ok(!a.parts.some(p=>p.kind.startsWith('landing')));
 assert.equal(ramp.drawnFrame.opening.approach,undefined);
 const path=ramp.entryPreview.children.find(o=>o.userData.path).userData.path;
 close(path[0].y,deckTop);
 close(path.at(-1).y,deckGround);
 close(path.at(-1).z,7.2);
});

test('SKP contains the same separate staircase solids and the PDF base plan fits every board',t=>{
 const {drawnFrame:m,options}=fixture(t);
 const bytes=modelSKP(m,writer,options);
 assert.ok(writer.checkIntegrity(bytes));
 const file=writer.parseSkp(bytes),meta=q=>q.attributeDictionaries?.['Грань'];
 const stairs=file.root.instances.filter(q=>meta(q)?.type==='approach');
 assert.equal(stairs.filter(q=>meta(q).kind==='tread').length,10);
 assert.equal(stairs.filter(q=>meta(q).kind==='riser').length,5);
 assert.equal(stairs.length,m.opening.approach.parts.length);
 for(const inst of stairs){
  const part=m.opening.approach.parts.find(p=>p.id===meta(inst).id);
  const shape=file.definitions.get(inst.refIdx);
  assert.equal(shape.faces.length,part.p.length+2);
  for(const {x,y,z} of shape.vertices){
   assert.ok(part.surfaces.flat().some(([a,b,c])=>Math.hypot(a-x*.0254,b-z*.0254,c+y*.0254)<1e-7));
  }
 }
 let plan=false,fitBounds;
 const notes=[],painted=[],noop=()=>{};
 assemblyDrawings(m,{
  head(title){plan=title==='План основания и террасы'},
  text(s){if(plan)notes.push(s)},
  poly(points){if(plan)painted.push(points)},
  fit(points){if(plan)fitBounds=points;return v=>v},
  line:noop,fmt:(v,n=1)=>v.toFixed(n),ink:[],doc:{setDrawColor:noop,setFillColor:noop,roundedRect:noop,circle:noop}
 },options);
 assert.ok(notes.some(s=>s.includes('Лестница')));
 assert.ok(notes.some(s=>s.includes('Площадка')));
 const walked=m.opening.approach.parts.filter(p=>['landing','tread','apron'].includes(p.kind));
 assert.equal(painted.filter(p=>p.length<=4).length,walked.length);
 const far=points=>Math.max(...points.map(p=>p[1]));
 close(far(fitBounds),far(painted.flat()));
});

for(const [number,deck] of [['16',2.5],['11',2.5],['26',0]])test('every stair section meets its own terrace edge · '+number,t=>{
 const stage=fixture(t,{deck},number);
 const {plans,data,entryPreview,drawnFrame}=stage;
 const {approach:{start,width,offset,parts}}=drawnFrame.opening;
 const local=p=>{const [x,,z]=data.cut.local(p);return [x,z]};
 const rims=plans.map(p=>p.rim.map(v=>local([v.x,0,v.y])));
 const top=parts.filter(p=>Math.abs(p.top-deckTop)<1e-8).map(p=>p.p.map(local));
 for(const q of parts){
  if(q.kind!=='apron')continue;
  const poly=q.p.map(local);
  assert.ok(area(poly)>1e-8);
  assert.equal(q.surfaces.length,poly.length+2);
  assert.ok(q.width>0&&q.depth>0&&q.height>0);
  const pts=data.approach.parts[parts.indexOf(q)].node;
  const coord=pts.geometry.getAttribute('position');
  for(let i=0;i<coord.count;i++){
   const a=pts.localToWorld(new Vector3().fromBufferAttribute(coord,i));
   assert.ok(q.surfaces.flat().some(p=>new Vector3(...p).distanceTo(a)<1e-6));
  }
 }
 for(let i=0;i<81;i++){
  const x=offset+width*((i+.5)/81-.5);
  const intervals=top.map(p=>spanAt(p,0,x)).filter(Boolean).sort(([a],[b])=>a-b);
  let edge=Math.max(...rims.map(r=>spanAt(r,0,x)?.[1]??-Infinity));
  assert.ok(start>=edge-1e-7,'step inside deck at '+x);
  for(const [back,front] of intervals){
   close(back,edge);
   edge=front;
  }
  close(edge,start);
  const above=entryPreview.localToWorld(new Vector3(x,0,start-.001));
  close(walkGround(stage,above.x,above.z),0);
 }
});
