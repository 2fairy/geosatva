import {collection,catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {classifyPanels} from '../src/strict-panels.js';
import {frameAudit} from '../src/frame-audit.js';

const results=[];
for(const system of ['hexa','tria','zome']){
 for(const [id] of collection(system)){
  for(const height of [1,2.4,3]){
   const m=buildFrame({...catalogDesign(id,system),firstFloor:true,autoSkirt:false,skirtHeight:height});
   const cells=m.faces.filter(f=>f.firstFloor),classes=classifyPanels(m);
   const wallEdge=e=>e.signature.includes('/skirt/');
   const rails=frameAudit(m).rows.filter(r=>r.index>=0&&wallEdge(m.rails.rails[r.index]));
   results.push({id,height,panels:cells.length,wallRails:rails.length,
    invalidWallPanels:cells.filter(f=>!classes.get(f.faceKey)?.allowed).length,
    openWallEdges:m.edges.filter(e=>wallEdge(e)&&Math.min(e.a[1],e.b[1])>1e-6&&e.signature.split(',').length<2).length,
    railIssues:rails.filter(r=>r.issues.length).map(r=>({index:r.index,issues:r.issues}))});
  }
 }
}
console.log(JSON.stringify(results,null,2));
