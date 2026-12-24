import {catalogDesign,linkedShape} from './house-catalog.js';
import {layout} from './composition.js';
import {buildTimberFrame} from './timber-model.js';
import {silhouette} from './silhouette.js';

// Render only once per catalogue. Keep full models off the UI thread.
self.onmessage=({data})=>{
 for(const {id,system,sketch} of data){
  const faces=sketch?buildTimberFrame({type:id}).panels:
   layout(system?catalogDesign(id,system):linkedShape(id)).flatMap(d=>
    d.local.faces.map(f=>({n:f.n,p:f.p.map(([x,y,z])=>[x+d.x,y+d.y,z+d.z])})));
  self.postMessage({id,shape:silhouette(faces)});
 }
 self.close();
};
