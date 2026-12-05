import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
import {sub,cross,mag,dist} from '../src/geometry.js';

test('side repairs under a roof dome preserve its seat, footprint and water outlets',()=>{
 const {c}=makeDemo('mixed');c.stock={width:95,depth:45};
 const a=buildFrame(c,{preview:true}),b=buildFrame(c),top=c.nodes.find(n=>n.dir==='top').id;
 const roof=m=>m.joints.find(j=>j.a===top)?.roofSeat;
 assert.ok(roof(a));assert.deepEqual(roof(b),roof(a));
 assert.deepEqual(b.parts.map(d=>[d.x,d.y,d.z]),a.parts.map(d=>[d.x,d.y,d.z]));
 for(const axis of ['w','l','h'])assert.ok(Math.abs(a.dim[axis]-b.dim[axis])<1e-6);
 const outlines=m=>{
  const areas=new Map();
  for(const f of m.faces.filter(f=>f.id===top||f.owners?.includes(top))){
   const area=f.p.slice(1,-1).reduce((s,p,i)=>s+mag(cross(sub(p,f.p[0]),sub(f.p[i+2],f.p[0])))/2,0);
   areas.set(f.faceKey,(areas.get(f.faceKey)||0)+area);
  }
  return areas;
 };
 const before=outlines(a),after=outlines(b);assert.ok(before.size>5);assert.equal(before.size,after.size);
 for(const [k,v] of before)assert.ok(Math.abs(v-after.get(k))<1e-6,k);
 assert.ok(b.localSeams.length>0&&b.localSeams.every(v=>!v.owners.includes(top)));
 const va=a.rails.validation,vb=b.rails.validation;
 for(const key of ['invalid','clashes','unsupportedEnds','noContact'])assert.ok(vb[key]<=va[key],key);
 assert.ok(vb.invalid<va.invalid||vb.clashes<va.clashes);
 assert.equal(b.drainage.counts.basins,0);
 for(const e of b.edges)assert.ok(dist(e.a,e.b)>1e-7);
});
