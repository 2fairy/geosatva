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

export function makeDemo(name){
 const c=['rain','lantern'].includes(name)?preset('temple',2,true):['joints','catchment'].includes(name)?preset('court',4,true):preset('row',name==='blend'?3:['depth','bridge','side'].includes(name)?2:1,true);
 if(['rain','catchment','side'].includes(name)||name==null)c.shedCrown=true;
 if(['extend','rounded'].includes(name)){Object.assign(c.nodes[0],{w:8,l:6,h:3.2,extendMiddle:name==='extend'});c.shedCrown=true}
 if(name==='side')c.nodes[1].depth=4;
 if(name==='catchment')for(const n of c.nodes.slice(1))n.depth=1.7;
 if(name==='bridge')Object.assign(c.nodes[1],{w:4.8,l:5,h:2.6,depth:-1.6,offset:.55});
 if(name==='blend'){c.nodes[1].depth=2.8;Object.assign(c.nodes[2],{w:5,l:4.8,h:2.7,bearing:65,depth:-.9})}
 if(name==='triple')Object.assign(c.nodes[0],{w:18,l:18,h:9.6});
 if(name==='depth')c.nodes[1].depth=4;
 return {c,active:c.nodes.at(-1).id}
}
