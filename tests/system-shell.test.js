import test from 'node:test';
import assert from 'node:assert/strict';
import * as writer from 'openskp';
import {classifyPanels} from '../src/strict-panels.js';
import {designs,makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {dot,sub,dist} from '../src/geometry.js';
import {modelSKP} from '../src/model-skp.js';
import {catalogue} from '../src/sheets.js';
import {timberStudy} from '../src/timber.js';
import {deckPlan} from '../src/deck.js';
import {systemShell} from '../src/system-shell.js';

const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
function checkShell(m,node){
  const lift=m.skirtHeight??0;
  assert.ok(m.strictPanels.complete);
  assert.ok(m.area>0 && m.footprint>0 && m.volume>0 && m.volume<m.footprint*(node.h+lift));
  for(const k of ['w','l','h'])assert.ok(Math.abs(m.dim[k]-node[k]-(k==='h'?lift:0))<1e-8);
  const vertices=new Set();
  for(const e of m.edges){
    vertices.add(key(e.a));
    vertices.add(key(e.b));
    assert.ok(dist(e.a,e.b)>1e-6);
    const floor=Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))<1e-6;
    assert.equal(e.signature.split(',').length,floor?1:2);
    if(!floor)assert.equal(Object.values(e.faceDirections).reduce((a,b)=>a+b),0);
  }
  assert.equal(vertices.size-m.edges.length+m.faces.length,1);
  for(const {p,n,kind} of m.faces){
    assert.ok(dot(p[0],n)>0);
    assert.ok(p.every(v=>Math.abs(dot(sub(v,p[0]),n))<1e-8));
    if(kind==='skirt'){assert.equal(p.length,4);assert.deepEqual([...new Set(p.map(v=>v[1]))].sort((a,b)=>a-b),[0,lift]);continue}
    assert.equal(p.length,kind==='diamond'?4:3);
    if(m.system==='tria')assert.equal(kind,'triangle');
    if(m.system==='zome'&&kind==='triangle')assert.equal(p.filter(v=>v[1]===lift).length,2);
  }
  if(m.system==='zome')assert.ok(m.parts[0].template.diamond>0);
}

const reference=buildFrame({...makeDesign('home'),shellFamily:undefined,skirtHeight:0,nodes:[{...makeDesign('home').nodes[0],h:3.2}]}).faces.filter(f=>f.kind==='hex')
  .flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
const referenceSide=(reference[reference.length/2]+reference[reference.length/2-1])/2;
for(const system of ['tria','zome']){
  test(system+' validates every single-dome preset with proportional stock',()=>{
    for(const [id] of designs.filter(([id])=>makeDesign(id).nodes.length===1)){
      const c={...makeDesign(id),system,stock:{width:95,depth:45,proportional:true}};
      const m=buildFrame(c);
      checkShell(m,c.nodes[0]);
      const classified=classifyPanels(m);
      assert.ok(m.faces.every(f=>classified.get(f.faceKey)?.family===f.kind));
      const kind=system==='tria'?'triangle':'diamond';
      const sides=m.faces.filter(f=>f.kind===kind).flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length])));
      sides.sort((a,b)=>a-b);
      const mid=sides.length/2, median=(sides[mid]+sides[mid-1])/2;
      const scale=m.rails.rails[0].scale;
      assert.ok(scale>0 && Math.abs(scale-1)>1e-6);
      assert.ok(m.rails.rails.every(r=>Math.abs(r.width-95*scale)<1e-8));
      assert.ok(Math.abs(median/scale-referenceSide)<1e-8);
      for(const k of ['invalid','clashes','unsupportedEnds','noContact'])assert.equal(m.rails.validation[k],0,id);
    }
  });
  test(system+' shares one surface between frame, deck, mass, catalogue and SketchUp',()=>{
    const c={...makeDesign('home'),system};
    const m=buildFrame(c);
    checkShell(m,c.nodes[0]);
    assert.equal(deckPlan(m).length,1);
    assert.equal(m.rails.rails.length,m.edges.length);
    for(const k of ['invalid','clashes','unsupportedEnds','noContact'])assert.equal(m.rails.validation[k],0);
    const wood=timberStudy(m);
    assert.equal(wood.missing,0);
    assert.ok(wood.mass>0 && Math.abs(wood.mass-wood.volume*500)<1e-7);
    assert.equal(catalogue(m).items.length,m.faces.length);
    const bytes=modelSKP(m,writer);
    assert.ok(writer.checkIntegrity(bytes));
    const file=writer.parseSkp(bytes);
    assert.equal(file.root.instances.length,m.faces.length+m.edges.length);
  });
  test(system+' resizes planar panels and refines the mesh for smaller cells',()=>{
    const c={...makeDesign('pod'),system};
    const coarse=systemShell({...c,maxCellArea:6});
    const fine=systemShell({...c,maxCellArea:.75});
    checkShell(coarse,c.nodes[0]);
    checkShell(fine,c.nodes[0]);
    assert.ok(fine.faces.length>coarse.faces.length);
    assert.ok(fine.parts[0].local.meshInfo.panelSizes.within);
    const duet=buildFrame({...makeDesign('duet'),system});
    assert.equal(duet.parts.length,2);
    assert.ok(duet.strictPanels.complete&&duet.seams>0);
  });
}
test('legacy files use the same HEXA mesh as an explicit system choice',()=>{
  const c=makeDesign('home');
  const legacy=buildFrame(c);
  assert.equal(legacy.system,'hexa');
  assert.deepEqual(legacy.faces,buildFrame({...c,system:'hexa'}).faces);
});

test('invalid system choices and dimensions do not silently change the form',()=>{
  const c=makeDesign('home');
  assert.throws(()=>buildFrame({...c,system:'unknown'}),RangeError);
  const old=structuredClone(c);
  for(const system of ['tria','zome']){
    for(const w of [0,NaN,Infinity,-5,1000]){
      assert.throws(()=>buildFrame({...c,system,nodes:[{...c.nodes[0],w}]}),RangeError);
    }
  }
  assert.deepEqual(c,old);
});
