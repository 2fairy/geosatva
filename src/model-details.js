import * as T from './three-runtime.js';
import {attachTrim} from './entry-trim.js';
import {attachEave} from './canopy-soffit.js';
import catalogue from './sculta-parts.js';

// Sculta emits Z-up solids. The build script has already rotated them to Y-up.
export function component(name,w=1,h=1,d=1,edge){
 const {points,indices}=catalogue[name],pos=[],uv=[];
 const dimensions=[w,h,d];
 // Stretch only the flat centre of stock. Keep the same bevel in metres on
 // both the short and long ends of a stile, irrespective of its length.
 function coordinate(a,i){
  if(edge===undefined)return a*dimensions[i];
  const r=Math.min(edge,w*.2,h*.2,d*.2);
  return Math.sign(a)*(.5*dimensions[i]-(.5-Math.abs(a))*r/.06);
 }
 for(const i of indices){
  const x=coordinate(points[3*i],0),y=coordinate(points[3*i+1],1),z=coordinate(points[3*i+2],2);
  pos.push(x,y,z);
  uv.push((h>w?y:x)*.59,((h>w?x:y)+z)*2.4);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();
 g.name='Sculta · '+name;
 return g;
}

// Keep the closed, nominal solids for withOpening, drawings and SKP. Only the
// visible instances belong to the moving hinge. No camera state in the BOM.
export function detailEntrance(entry,steel){
 if(!entry)return;
 const {swing,fillings}=entry.userData;
 attachEave(entry.userData.canopyMesh,component,steel);
 attachTrim(entry,component,steel);
 if(swing?.pivot.parent)return;
 if(swing)entry.add(swing.pivot);
 for(const {node,material} of fillings){
  if(node.parent!==entry)continue;
  const moving=swing?.parts.includes(node);
  const box=node.geometry.isBufferGeometry&&node.geometry.type==='BoxGeometry'&&material!=='glass';
  if(!moving&&!box)continue;
  const visual=node.clone();
  if(box){
   const {width:w,height:h,depth:d}=node.geometry.parameters;
   visual.geometry=component('stock',w,h,d,material==='steel'?.004:.002);
   const uv=visual.geometry.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)+node.position.y*.39);
  }
  entry.remove(node);
  if(moving){
   visual.position.sub(swing.pivot.position);
   swing.pivot.add(visual);
  }else entry.add(visual);
 }
 if(!swing)return;
 const {pivot,height}=swing;
 for(const y of [.21,height/2,height-.19]){
  for(const [dy,r,h] of [[0,.012,.064],[-.046,.012,.026],[.046,.012,.026],[0,.008,.124]]){
   const pin=new T.Mesh(component('barrel',r,h,r),steel);
   pin.name='Петля · ось и втулки';
   pin.position.copy(pivot.position);pin.position.y=y+dy;
   pin.castShadow=pin.receiveShadow=true;entry.add(pin);
  }
 }
}
