import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial} from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {frameAudit} from '../src/frame-audit.js';
import {otherRailIntersections} from '../src/rail-intersections.js';

for(const [opening,skirtHeight] of [['rect',.403],['facet',.403],['rect',.7],['rect',.8]])test('HD6 seats door and transom without timber or glass overlap: '+opening+' '+skirtHeight,()=>{
 const config=catalogDesign('hd6','hexa'),model=buildFrame({...config,skirtHeight,autoSkirt:false});
 const materials=Object.fromEntries(['steel','glass','trim','beam'].map(name=>[name,new MeshBasicMaterial()]));
 const entry=buildEntry(deckPlan(model),{...config.accessories,entry:'door',opening,leaf:'glass',canopy:true},materials,model.faces,model);
 const assembled=withOpening(model,entry);
 const {members,fillings}=assembled.opening;
 const audit=frameAudit(assembled);
 assert.deepEqual(audit.rows.filter(r=>r.kind==='entry'&&r.issues.length).map(r=>[r.name,r.issues]),[]);
 if(skirtHeight>.5){
  const support=audit.rows.find(r=>r.name==='Фрамуга · опора добора');
  assert.ok(support.contacts.length>=2);
 }
 const parts=[...members,...fillings];
 const clashes=otherRailIntersections([],parts.map(p=>({valid:true,surfaces:p.surfaces,pieces:p.pieces??[p.surfaces]})));
 assert.deepEqual(clashes.map(pair=>pair.map(i=>parts[i].name)),[]);
});

test('HD6 timber leaf has five courses, closed joints and pulls on both faces',()=>{
 const config=catalogDesign('hd6','hexa'),model=buildFrame(config);
 const entry=buildEntry(deckPlan(model),{...config.accessories,leaf:'wood'}, {},model.faces,model);
 const {fillings,seat}=entry.userData;
 const courses=fillings.filter(p=>p.name.startsWith('Дверь · секция'));
 assert.equal(courses.length,5);
 assert.ok(courses.every(p=>p.material==='wood'));
 assert.equal(fillings.filter(p=>p.name.startsWith('Фрамуга · боковой добор')).length,2);
 const extents=(node,axis)=>{
  node.geometry.computeBoundingBox();
  return ['min','max'].map(k=>node.geometry.boundingBox[k][axis]+node.position[axis]);
 };
 const stacked=fillings.filter(p=>/^Дверь · (секция|стык)/.test(p.name)).map(p=>extents(p.node,'y'));
 assert.equal(stacked.length,9);
 let last=.023;
 for(const [a,b] of stacked){assert.ok(Math.abs(a-last)<1e-6);last=b}
 assert.ok(Math.abs(last-(entry.userData.dimensions.height-.057))<1e-6);
 const pulls=fillings.filter(p=>p.name.startsWith('Дверь · ручка'));
 assert.ok(pulls.every(p=>p.material==='steel'));
 assert.deepEqual(pulls.map(p=>Math.sign(p.node.position.z-seat)).sort(),[-1,1]);
 const sill=fillings.find(p=>p.name==='Фрамуга · примыкание');
 assert.ok(Math.abs(extents(sill.node,'y')[0]-entry.userData.dimensions.height)<1e-6);
});
