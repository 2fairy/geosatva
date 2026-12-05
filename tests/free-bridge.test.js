import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFreeBridge,makeBridgeSolid} from '../src/free-bridge.js';
import {freeUnionCells} from '../src/free-union.js';
import {exterior,layout,preset} from '../src/composition.js';
import {add,cross,dist,dot,mag,mean,sub} from '../src/geometry.js';

const profile=[[0,0,-1],[0,0,1],[0,1,1],[0,2,0],[0,1,-1]];
const at=(ring,x)=>ring.map(p=>add(p,[x,0,0]));
const scale=(ring,y,z)=>ring.map(p=>[p[0],p[1]*y,p[2]*z]);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const options={id:'bridge-1-2',owners:[1,2],floorY:0};

function dome(id,x,sign,ring=profile){
 return {id,x,y:0,z:0,local:{
  floor:[[0,0,-1],[0,0,1],[-2*sign,0,1],[-2*sign,0,-1]],
  faces:[{n:[sign,0,0],kind:'half',p:ring}]
 }};
}
function pair(x,ring,manual=false){
 const parent=dome(1,0,1),child=dome(2,x,-1,ring);
 child.link={parent:1,child:2,parentFace:0,childFace:0,manual};
 return [parent,child];
}

function verifyClosed(solid){
 const nodes=new Map(),edges=new Map();
 const key=p=>p.map(x=>Math.round(x*1e8)).join('/');
 for(const f of solid.faces){
  const [a,b,c]=f.p;
  assert.ok(dot(cross(sub(b,a),sub(c,a)),f.n)>0);
  near(mag(f.n),1);
  for(const p of f.p){
   near(dot(sub(p,a),f.n),0);
   nodes.set(key(p),p);
  }
  for(const [i,p] of f.p.entries()){
   const from=key(p),to=key(f.p[(i+1)%f.p.length]),edge=[from,to].sort().join('|');
   const dir=from<to?1:-1;
   edges.set(edge,[...(edges.get(edge)??[]),dir]);
  }
 }
 assert.ok([...edges.values()].every(s=>s.length===2&&s[0]===-s[1]));
 const center=mean([...nodes.values()]);
 for(const f of solid.faces)assert.ok(dot(sub(center,f.p[0]),f.n)<0);
 assert.ok(solid.volume>0);
}

test('одинаковые профили через зазор дают цельные четырёхугольники',()=>{
 const solid=buildFreeBridge(...pair(2));
 verifyClosed(solid);
 assert.equal(solid.faces.filter(f=>f.role==='side').length,4);
 assert.ok(solid.faces.filter(f=>f.role!=='cap').every(f=>f.p.length===4));
 assert.equal(solid.faces.filter(f=>f.bottom).length,1);
 assert.equal(solid.faces.filter(f=>f.role==='cap').length,2);
 near(solid.volume,6);
});

test('подобные профили разной высоты сохраняют плоские панели без диагоналей',()=>{
 const solid=buildFreeBridge(...pair(1,scale(profile,.65,.65)));
 verifyClosed(solid);
 assert.equal(solid.faces.length,7);
 assert.ok(solid.faces.filter(f=>f.role!=='cap').every(f=>f.p.length===4));
});

test('зазор 6 м получает четыре симметричных пояса, а стыковочные крышки исчезают при объединении',()=>{
 const bridge=buildFreeBridge(...pair(6));
 verifyClosed(bridge);
 assert.equal(bridge.belts,4);
 near(bridge.beltSpacing,1.5);
 near(bridge.volume,18);
 assert.equal(bridge.faces.filter(f=>f.role==='side').length,16);
 assert.equal(bridge.faces.filter(f=>f.bottom).length,4);
 const left=makeBridgeSolid(at(profile,-2),profile,{id:'left',floorY:0});
 const right=makeBridgeSolid(at(profile,6),at(profile,8),{id:'right',floorY:0});
 const cells=freeUnionCells([left.faces,right.faces,bridge.faces]);
 const exposed=cells.filter(f=>f.id===bridge.id);
 assert.equal(exposed.length,20);
 assert.equal(exposed.filter(f=>f.bottom).length,4);
 assert.ok(exposed.every(f=>f.p.length===4));
 const edgeUses=new Map();
 for(const f of exposed)for(const [i,p] of f.p.entries()){
  const q=f.p[(i+1)%f.p.length];
  if(p[0]!==q[0]||![1.5,3,4.5].includes(p[0]))continue;
  const key=[p.join('/'),q.join('/')].sort().join('|');
  edgeUses.set(key,(edgeUses.get(key)??0)+1);
 }
 assert.equal(edgeUses.size,15);
 assert.ok([...edgeUses.values()].every(count=>count===2));
});

test('разный наклон контуров замыкается исключительно необходимыми плоскими гранями',()=>{
 const ring=profile.map(([x,y,z])=>[x+2+z*.4,y*.65,z*.85+.25]);
 const solid=makeBridgeSolid(profile,ring,options);
 verifyClosed(solid);
 assert.ok(solid.faces.some(f=>f.p.length===3&&f.role==='side'));
 assert.ok(solid.faces.every(f=>f.kind==='transition'&&f.id===options.id));
});

test('соосный торцевой контакт не добавляет объём, разные контуры получают вложенные опоры',()=>{
 assert.equal(buildFreeBridge(...pair(0)),null);
 const solid=buildFreeBridge(...pair(0,scale(profile,.6,.7)));
 verifyClosed(solid);
 assert.equal(solid.kind,'inset');
 assert.ok(solid.rings[0].every(p=>p[0]<0&&p[1]>=0));
 assert.ok(solid.rings[1].every(p=>p[0]>0&&p[1]>=0));
 assert.ok(dist(mean(solid.rings[0]),mean(solid.rings[1]))>0);
});

test('разные купола при нулевом зазоре выставляют наружу панели перехода',()=>{
 const config=preset('row',2,true);
 Object.assign(config.nodes[1],{w:4.5,h:2.7,l:5.2});
 const parts=layout(config),solid=buildFreeBridge(...parts);
 assert.equal(solid.kind,'inset');
 const model=exterior(parts);
 assert.ok(model.faces.some(f=>f.kind==='transition'));
 assert.ok(model.edges.some(e=>e.signature.includes(solid.id)));
});

test('объёмное наложение использует оболочки, ручная пара граней сохраняет запрос',()=>{
 assert.equal(buildFreeBridge(...pair(-.3)),null);
 const solid=buildFreeBridge(...pair(-.3,profile,true));
 verifyClosed(solid);
 assert.deepEqual(solid.pair,[1,2]);
});

test('пересечение оснований в плане не отменяет переход к верхнему куполу вне фактической кровли',()=>{
 const config=preset('temple',2,true),child=config.nodes[1];
 child.depth=.45;
 assert.equal(buildFreeBridge(...layout(config)),null);
 child.offset=3.3;
 const solid=buildFreeBridge(...layout(config));
 verifyClosed(solid);
 assert.ok(solid.faces.every(f=>!f.bottom));
 const [lower,upper]=layout(config);
 const base=upper.local.floor.map(p=>add(p,[upper.x,upper.y,upper.z]));
 const cap=solid.faces.find(f=>f.role==='cap' && f.n[1]>.99999);
 assert.ok(cap && base.every(p=>cap.p.some(q=>dist(p,q)<1e-7)), 'полное основание верхнего купола входит в переход');
 assert.ok(solid.rings[0].every(p=>p[1]<=upper.y+1e-7));
 assert.equal(solid.pair[0],lower.id);
});

test('вручную можно соединить разные наклонные модули выше основания',()=>{
 const parents=pair(3,profile,true),[parent,child]=parents;
 parent.local.faces[0]={kind:'hex',n:[1,0,0],p:profile.map(([x,y,z])=>[x,y+1,z])};
 child.local.faces[0]={kind:'pent',n:[-1,-.4,0],p:profile.map(([x,y,z])=>[x-y*.4,y*.7+.4,z+.2])};
 const solid=buildFreeBridge(parent,child);
 verifyClosed(solid);
 assert.ok(solid.faces.every(f=>!f.bottom));
 assert.equal(solid.faces.filter(f=>f.role==='cap').length,2);
});
