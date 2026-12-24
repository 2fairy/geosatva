import {props} from './site-props.js';
import {spaceWardrobe,openWardrobe} from './space-wardrobe.js';

// Use the same sliding leaves, shelving and Sculta components in the
// viewer and the GLB. The placement solver works in finished floor metres.
export function fittedWardrobe(room){
 if(!room?.wardrobe)return;
 const root=spaceWardrobe({settings:{style:room.style,storageMode:room.style==='timber'?'full':'compact'},best:{wardrobe:room.wardrobe}},false);
 const trim=props('Доборы по контуру стены');
 for(const {x,y,h,depth} of room.wardrobe.returns)trim.part('stem',0xb88e5b,x,y,-depth/2,.02,h,depth);
 root.add(trim.build());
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
