import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogue} from '../scripts/project-models.mjs';
import {projectDetails,projectSource} from '../scripts/project-source.mjs';
import {jointSheet} from '../scripts/project-joint.mjs';
import {technologySvg} from '../scripts/project-systems.mjs';
import {basis} from '../src/sheets.js';
import {add,dist,mean,unit} from '../src/geometry.js';
import {liningFaces} from '../src/panel-lining.js';
import {zomeSkin} from '../src/zome-skin.js';

// All corners must come from an orthographic view with world Y pointing up.
// Translation and one uniform drawing scale are the only free parameters.
function checkView(poly,model,direction){
 const to=basis(direction);
 const projected=model.map(p=>{const [x,y]=to(p);return [x,-y]});
 assert.equal(poly.length,model.length);
 const scale=dist(poly[0],poly[1])/dist(projected[0],projected[1]);
 const at=p=>to(p).slice(0,2).map((v,i)=>poly[0][i]+((i?-v:v)-projected[0][i])*scale);
 for(const [i,p] of model.entries())assert.ok(dist(poly[i],at(p))<1e-6,'skewed panel corner '+i);
 return {at,scale};
}

for(const id of ['library','water','basin'])test(id+' uses the true lining, sawn frame, weather face and installed neighbour',async t=>{
 const source=await projectSource(catalogue.find(x=>x.id===id));
 t.after(source.dispose);
 const data=projectDetails(source),{snapshot}=data;
 const sheet=jointSheet(source,data),{fixed,moving}=sheet.joint;
 const byKey=k=>source.model.faces.find(f=>f.faceKey===k);
 const first=byKey(fixed),second=byKey(moving);
 const inside=liningFaces(source.model.faces).find(f=>f.faceKey===moving);
 const skin=zomeSkin(source.model,new Set(snapshot.opening?.excludedCells??[]));
 const outside=skin.panels.get(moving)??second;
 const select=kind=>sheet.paths.filter(p=>p.kind===kind);
 const one=kind=>{const rows=select(kind);assert.equal(rows.length,1,kind);return rows[0].p};
 const lining=checkView(one('inner-panel'),inside.p,second.n);
 const outer=checkView(select('closed-panel')[0].p,outside.p,second.n);
 assert.ok(Math.abs(lining.scale-outer.scale)<1e-7,'keep all layer drawings at one scale');
 assert.equal(second.p.length,id==='library'?4:6);
 const installed=checkView(one('installed'),outside.p,unit(add(first.n,second.n)));
 const fixedPanel=select('closed-panel')[1].p;
 for(const [i,p] of (skin.panels.get(fixed)??first).p.entries())
  assert.ok(dist(installed.at(p),fixedPanel[i])<1e-6,'both panels in one coordinate system');
 const rails=snapshot.rails.rails.filter(r=>r.signature.split(',').includes(moving));
 const rim=select('panel-rib');
 assert.ok(rails.length>=second.p.length);
 for(const rail of rails)assert.ok(rim.some(p=>p.rail===rail.index));
 const seam=snapshot.edges.find(e=>[fixed,moving].every(k=>e.signature.split(',').includes(k)));
 for(const point of [seam.a,seam.b]){
  const i=second.p.findIndex(v=>dist(v,point)<1e-6);
  assert.ok(one('joint-edge').some(p=>dist(p,installed.at(outside.p[i]))<1e-6),
   'show the exposed lip, not a line behind the cover');
 }
 if(id==='library'){
  assert.ok(outside.lapped);
  assert.ok(mean(second.p)[1]>mean(first.p)[1]);
  const sorted=select('closed-panel')[0].p.toSorted((a,b)=>a[1]-b[1]);
  assert.ok(Math.abs(sorted[0][0]-sorted.at(-1)[0])<1e-6,'upright diamond');
  assert.ok(select('drip-edge').length,'lapped skin returns');
 }
 const svg=technologySvg(sheet);
 assert.equal((svg.match(/>[1-4]\. /g)??[]).length,4);
 assert.doesNotMatch(svg,/\d+ (мм|mm)/);
});
