import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {frameAudit} from '../src/frame-audit.js';

for(const system of ['hexa','tria','zome'])test('family68 '+system+' seats the doorway, named sill and sidelight on the finished base',()=>{
 const c=makeDesign('family68',system),m=buildFrame(c),plans=deckPlan(m,0);
 const make=extra=>buildEntry(plans,{...c.accessories,...extra},{},m.faces,m);
 const e=make(),out=withOpening(m,e),o=out.opening;
 const {assemblyWidth,sidelightWidth,width}=o.dimensions;
 assert.equal(width,{hexa:1.04,tria:1.14,zome:1.05}[system]);
 assert.ok(sidelightWidth>.15&&Math.abs(assemblyWidth-width-sidelightWidth)<1e-8);
 assert.ok(o.panels.canopy.length>=3);
 assert.ok(o.fillings.some(p=>p.name==='Боковое окно'&&p.material==='glass'));
 assert.ok(o.members.some(p=>p.name==='Подоконник бокового окна'));
 assert.ok(o.members.every(p=>p.surfaces.length&&p.surfaces.flat().every(q=>q[1]>=-1e-6)));
 e.userData.portal.traverse(n=>{if(n.isMesh)assert.ok(n.name.length)});
 const audit=frameAudit(out);
 for(const row of audit.rows.filter(r=>r.kind==='entry'&&/Подоконник|Стойка входа|Порог|^Вход · /.test(r.name))){
  assert.deepEqual(row.issues,[],row.name);
 }
 if(system!=='hexa'){
  const seat=e.userData.facadeSeat,ring=plans[0].ring;
  const a=ring[seat.index],b=ring[(seat.index+1)%ring.length];
  const local=v=>o.cut.local([v.x,0,v.y]);
  assert.ok(Math.abs(local(a)[2])+Math.abs(local(b)[2])<1e-6);
  assert.equal(seat.single,true);
  assert.equal(seat.single,seat.available>=2*e.userData.railCut.half-1e-7);
  const narrow=make({openingWidth:1.04,canopyWidth:1.28});
  assert.equal(narrow.userData.dimensions.width,1.04);
  assert.equal(narrow.userData.dimensions.sidelightWidth,0);
  assert.ok(narrow.userData.canopyFits);
  assert.equal(make({leaf:'open'}).userData.dimensions.sidelightWidth,0);
 }
});
