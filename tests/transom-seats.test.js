import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial} from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {otherRailIntersections} from '../src/rail-intersections.js';

for(const opening of ['rect','facet'])test('HD6 seats door and transom without timber or glass overlap: '+opening,()=>{
 const config=catalogDesign('hd6','hexa'),model=buildFrame(config);
 const materials=Object.fromEntries(['steel','glass','trim','beam'].map(name=>[name,new MeshBasicMaterial()]));
 const entry=buildEntry(deckPlan(model),{...config.accessories,entry:'door',opening,leaf:'glass',canopy:true},materials,model.faces,model);
 const {members,fillings}=withOpening(model,entry).opening;
 const parts=[...members,...fillings];
 const clashes=otherRailIntersections([],parts.map(p=>({valid:true,surfaces:p.surfaces,pieces:p.pieces??[p.surfaces]})));
 assert.deepEqual(clashes.map(pair=>pair.map(i=>parts[i].name)),[]);
});
