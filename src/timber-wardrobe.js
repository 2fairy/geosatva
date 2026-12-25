import {Shape,Mesh,MeshStandardMaterial,ExtrudeGeometry} from './three-runtime.js';
import {spaceWardrobe,openWardrobe} from './space-wardrobe.js';

// The wall probe has a 1.2 mm sampling tolerance. Retain the bends but
// remove nearly collinear steps before triangulation. Thin sliver faces
// between those samples can cross after conversion to GLB floats.
function scribedEdge(points){
 const [a,y]=points[0],[b,h]=points.at(-1);
 let split=0,error=.0015;
 for(let i=1;i<points.length-1;i++){
  const [x,t]=points[i],deviation=Math.abs(x-a-(b-a)*(t-y)/(h-y));
  if(deviation>error){error=deviation;split=i}
 }
 if(!split)return [points[0],points.at(-1)];
 return scribedEdge(points.slice(0,split+1)).slice(0,-1).concat(scribedEdge(points.slice(split)));
}

// Use the same sliding leaves, shelving and Sculta components in the
// viewer and the GLB. The placement solver works in finished floor metres.
export function fittedWardrobe(room){
 if(!room?.wardrobe)return;
 const root=spaceWardrobe({settings:{style:room.style,storageMode:room.style==='timber'?'full':'compact'},best:{wardrobe:room.wardrobe}},false);
 for(const {x,outline} of room.wardrobe.returns){
  const shape=new Shape();
  shape.moveTo(0,outline[0][1]);
  for(const [depth,h] of scribedEdge(outline))shape.lineTo(depth,h);
  shape.lineTo(0,outline.at(-1)[1]);
  const geometry=new ExtrudeGeometry(shape,{depth:.02,bevelEnabled:false});
  const returnPanel=new Mesh(geometry,new MeshStandardMaterial({color:0xb88e5b,roughness:.72}));
  returnPanel.name='Добор по контуру стены';
  returnPanel.rotation.y=Math.PI/2;
  returnPanel.position.x=x-.01;
  returnPanel.castShadow=returnPanel.receiveShadow=true;
  root.add(returnPanel);
 }
 root.position.y=room.y;
 root.updateMatrixWorld(true);
 return root;
}
export {openWardrobe};
export function disposeWardrobe(root){
 root?.traverse(o=>{
  if(!o.isMesh)return;
  o.geometry.dispose();o.material.dispose();o.dispose?.();
 });
}
