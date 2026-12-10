import {collection,catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {dot,sub} from '../src/geometry.js';
import {frameAudit} from '../src/frame-audit.js';
import test from 'node:test';
import assert from 'node:assert/strict';
for(const sys of ['hexa','tria','zome'])for(const [id] of collection(sys)){
 test(id+' retains both canopy ends after fitting to wall',()=>{
 const c=catalogDesign(id,sys),m=buildFrame(c);
 for(const vestibule of [false,true]){
 const e=buildEntry(deckPlan(m),{...c.accessories,entry:'door',canopy:true,position:0,vestibule},{},m.faces,m);
 assert.ok(e?.userData.roof);
 // Count distinct shell junctions in the actual panel schedule, in door coordinates.
 const key=p=>p.map(x=>Math.round(x*1e5)).join(',');
 const nodes=new Set(m.faces.flatMap(f=>f.p.map(p=>key(e.userData.cut.local(p)))));
 const contacts=new Set(e.userData.roof.panels.flatMap(p=>p.triangles.flatMap(t=>t.points.map(key))).filter(k=>nodes.has(k)));
 assert.ok(contacts.size>=5,id+' porch='+vestibule+' contacts='+contacts.size);
 const r=withOpening(m,e),o=r.opening,audit=frameAudit(r),rows=audit.rows.filter(row=>row.name.startsWith('Козыр'));
 assert.deepEqual(audit.rows.filter(q=>q.issues.length),[],id+' porch='+vestibule);
 assert.ok(o.members.every(q=>q.length>0&&q.width>0&&q.height>0&&q.volume>0));
 if(!e.userData.reference){
  const strips=o.members.filter(q=>q.portalSide!=null);
  for(const side of [0,1,3])assert.ok(strips.some(q=>q.portalSide===side));
  assert.equal(new Set(strips.map(q=>q.name)).size,strips.length);
 }
 // A collection of mutually touching rafters can still float as a unit.
 const supported=new Set(rows.filter(row=>row.contacts.some(i=>!rows.some(r=>r.index===i))).map(row=>row.index));
 for(const i of supported)for(const r of rows)if(r.contacts.includes(i))supported.add(r.index);
 assert.equal(supported.size,rows.length,id+' disconnected canopy');
 const missing=[];
 e.userData.portal.updateWorldMatrix(true,true);
 e.userData.portal.traverse(n=>{
  if(!n.isMesh||!n.name.startsWith('Козыр'))return;
  const q=o.members[-n.userData.frameIndex-1],axis=q.axes[0];
  const origin=n.position.clone().set(0,0,0).applyMatrix4(n.matrixWorld).toArray();
  const t=q.surfaces.flat().map(x=>dot(sub(x,origin),axis));
  const loss=n.geometry.parameters.depth/2-Math.min(-Math.min(...t),Math.max(...t));
  if(loss>Math.max(q.width,q.height))missing.push([n.name,Math.round(loss*1000)]);
 });
 assert.deepEqual(missing,[],id+' porch='+vestibule+' '+JSON.stringify(missing));
 assert.deepEqual(rows.flatMap(r=>r.issues),[]);
 }
 });
}
