import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
import {localSeamSolids} from '../src/local-seam.js';
import {sub,cross,dot,mag} from '../src/geometry.js';

const area=p=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0);
function areas(m){
 const res=new Map();for(const f of m.faces)res.set(f.faceKey,(res.get(f.faceKey)??0)+area(f.p));return res
}

test('direct chords at a crowded courtyard preserve whole stock and fixed dimensions',()=>{
 const {c}=makeDemo('close');c.stock={width:95,depth:45};
 const a=buildFrame(c,{preview:true}),b=buildFrame(c);
 assert.ok(b.localSeams.length>0);
 assert.ok(b.localSeams.some(p=>p.chord&&p.chord.length<p.chord.via));
 const aa=areas(a),bb=areas(b);
 for(const d of a.parts)d.local.faces.forEach((f,i)=>{
  const k=d.id+'/0/'+i,v=aa.get(k);if(v&&Math.abs(v-area(f.p))<1e-6)assert.ok(Math.abs(v-bb.get(k))<1e-6,k)
 });
 for(const k of ['w','l','h'])assert.ok(Math.abs(a.dim[k]-b.dim[k])<1e-6);
 for(const f of b.faces.filter(f=>f.localSeam))for(const p of f.p)assert.ok(Math.abs(dot(sub(p,f.p[0]),f.n))<1e-6);
 for(const k of ['clashes','invalid','unsupportedEnds','noContact','affectedSeams'])assert.ok(b.rails.validation[k]<=a.rails.validation[k],k);
 assert.ok(b.rails.validation.clashes<a.rails.validation.clashes);
 assert.ok(b.drainage.counts.basins<=a.drainage.counts.basins);
});
test('a separated cluster is never connected through the empty gap',()=>{
 const floor=[[0,0,0],[1,0,0],[1,0,1],[0,0,1]];
 const ds=[0,3,6].map((x,i)=>({x,y:0,z:0,id:i+1,local:{floor}}));
 assert.deepEqual(localSeamSolids(ds,[[],[],[]],()=>{throw Error('unexpected search')}),[]);
});
