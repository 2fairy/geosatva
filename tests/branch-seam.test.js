import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
import {add,sub,dot,dist} from '../src/geometry.js';

const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
const signature=(m,ids)=>m.edges.filter(e=>e.owners.every(id=>ids.includes(id)))
 .map(e=>[e.signature,...[key(e.a),key(e.b)].sort()].join('|')).sort();
const limits=ps=>[0,2].flatMap(k=>[Math.min(...ps.map(p=>p[k])),Math.max(...ps.map(p=>p[k]))]);
test('one intersecting pair is fitted identically with or without a detached branch',()=>{
 const {c}=makeDemo('branch');c.stock={width:95,depth:45};const three=buildFrame(c);
 c.nodes.pop();const pair=buildFrame(c);
 assert.deepEqual(signature(three,[1,2]),signature(pair,[1,2]));
 assert.deepEqual(three.joints[0].sideBlend,pair.joints[0].sideBlend);
 assert.equal(three.joints[1].kind,'open');
 const third=three.parts[2],world=p=>add(p,[third.x,third.y,third.z]);
 for(const [i,f] of third.local.faces.entries()){
  const id=third.id+'/0/'+i,ring=three.faces.filter(f=>f.faceKey===id);
  assert.equal(ring.length,1,id);assert.deepEqual(ring[0].p.map(key),f.p.map(p=>key(world(p))),id)
 }
 for(const m of [pair,three]){
  assert.ok(m.joints[0].passageClearance.ok);
  const joint=m.joints[0].sideBlend,infills=m.edges.filter(e=>e.signature.includes('side-1-2/'));
  assert.ok(infills.length>0&&Math.max(...infills.map(e=>dist(e.a,e.b)))<2.1);
  assert.ok(joint.span<1.1&&joint.modules.full>=30&&joint.panels<=12);
  for(const name of ['clashes','invalid','affectedSeams','unsupportedEnds','noContact'])assert.equal(m.rails.validation[name],0,name);
  assert.equal(m.rails.rails.filter(r=>r.solid.limitedSection).length,0);
  assert.equal(m.drainage.counts.basins,0);assert.equal(m.drainage.counts.flatFaces,0);
  const a=limits(m.parts.flatMap(p=>p.local.floor.map(q=>add(q,[p.x,p.y,p.z]))));
  const b=limits(m.edges.flatMap(e=>[e.a,e.b]).filter(p=>Math.abs(p[1])<1e-6));
  assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6));
  for(const f of m.faces)for(const p of f.p)assert.ok(Math.abs(dot(sub(p,f.p[0]),f.n))<1e-6);
  assert.ok(m.edges.every(e=>dist(e.a,e.b)>1e-6))
 }
});
