import {catalogDesign} from './house-catalog.js';
import {preset} from './composition.js';
import {totalLength} from './section-shell.js';

// Keep measured extents and link ownership when reading the previous editor.
export function migrateComposition(source){
 if(!source || !Array.isArray(source.nodes))return null;
 const {join,...rest}=structuredClone(source);
 return {...rest,version:2,nodes:rest.nodes.map(node=>{
  const {size=1,bays,growth,savedBays,kit,...n}=node;
  n.w*=size;n.h*=size;n.l=totalLength({...node,bays})*size;
  if(n.parent && n.dir!=='top' && n.depth==null && Number.isFinite(join) && join>0)n.depth=join;
  return n
 })};
}

export function newProject(){
 return {c:{...catalogDesign('hd6'),system:'hexa'},active:1};
}

export function makeDemo(name){
 const c=name==='branch'?preset('row',3,true):name==='mixed'?preset('temple',4,true):['tower','rain','lantern','seat'].includes(name)?preset('temple',2,true):['joints','catchment','close'].includes(name)?preset('court',4,true):preset('row',name==='blend'?3:['depth','bridge','side','pair','twins','unequal','shifted'].includes(name)?2:1,true);
 if(['rain','catchment','side'].includes(name)||name==null)c.shedCrown=true;
 if(['extend','rounded'].includes(name)){Object.assign(c.nodes[0],{w:8,l:6,h:3.2,extendMiddle:name==='extend'});c.shedCrown=true}
 if(name==='tower'){
  c.shedCrown=true;
  Object.assign(c.nodes[0],{w:3.65,l:5.4,h:1.4,extendMiddle:true});
  Object.assign(c.nodes[1],{bearing:-140,depth:.1,offset:0})
 }
 if(name==='pair'){c.shedCrown=true;for(const n of c.nodes)n.extendMiddle=true;Object.assign(c.nodes[1],{depth:1.35,bearing:0,offset:0})}
 if(name==='long'){Object.assign(c.nodes[0],{w:12.2,l:5.75,h:3.2,extendMiddle:true});c.shedCrown=true}
 if(name==='low'){Object.assign(c.nodes[0],{w:9.95,l:7.2,h:2.25,extendMiddle:true});c.shedCrown=true}
 if(name==='close'){c.shedCrown=true;for(const n of c.nodes){n.w=8;n.l=6;if(n.parent)n.depth=n.id===3?2.37:2.52}}
 if(name==='mixed'){
  c.shedCrown=true;
  Object.assign(c.nodes[0],{w:9.6,l:8.1,h:4.2});
  Object.assign(c.nodes[1],{w:3.1,l:3.1,h:3,depth:.45});
  Object.assign(c.nodes[2],{w:6.4,l:6,h:3.45,bearing:162,offset:.6,depth:2.55});
  Object.assign(c.nodes[3],{w:4.65,l:4.7,h:2.65,bearing:74,offset:.3,depth:2.1});
 }
 if(name==='branch'){
  c.shedCrown=true;
  Object.assign(c.nodes[0],{w:9,l:8,h:4});
  Object.assign(c.nodes[1],{parent:1,w:6,l:6,h:3.2,bearing:5,depth:2.8,offset:.4});
  Object.assign(c.nodes[2],{parent:1,w:6,l:6,h:3.2,bearing:-75,depth:-2.35,offset:.15});
 }
 if(name==='seat')Object.assign(c.nodes[1],{w:2,l:1.8,h:3.8,depth:.15});
 if(name==='unequal'){c.shedCrown=true;Object.assign(c.nodes[1],{w:8,l:8,h:3,depth:1.85})}
 if(name==='shifted'){c.shedCrown=true;Object.assign(c.nodes[1],{depth:1.05,shiftZ:.1})}
 if(name==='twins'){c.shedCrown=true;for(const n of c.nodes)n.h=3;c.nodes[1].depth=1.85}
 if(name==='side')c.nodes[1].depth=4;
 if(name==='catchment')for(const n of c.nodes.slice(1))n.depth=1.7;
 if(name==='bridge')Object.assign(c.nodes[1],{w:4.8,l:5,h:2.6,depth:-1.6,offset:.55});
 if(name==='blend'){c.nodes[1].depth=2.8;Object.assign(c.nodes[2],{w:5,l:4.8,h:2.7,bearing:65,depth:-.9})}
 if(name==='triple')Object.assign(c.nodes[0],{w:18,l:18,h:9.6});
 if(name==='depth')c.nodes[1].depth=4;
 return {c,active:c.nodes.at(-1).id}
}
