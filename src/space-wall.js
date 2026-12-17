import * as T from 'three';
import {spaceWardrobe,wardrobeShelves} from './space-wardrobe.js';
import {wardrobeHead} from './space-wardrobe-head.js';
import {plywood,scribedBack} from './space-wardrobe-back.js';
import {cabinetPoint,localCabinet} from './space-modules.js';
import {profileForCabinet} from './space-model.js';
import {ash,reed,capsule} from './space-capsule.js';

export function wallStorage(plan){
 const w=plan.best.wardrobe;
 if(!w?.pose)return spaceWardrobe(plan);
 const section=localCabinet(w),root=spaceWardrobe({settings:plan.settings,best:{wardrobe:section}});
 const {pose,height:h}=w,{local,width}=profileForCabinet(plan);
 root.position.set(pose.origin[0],0,pose.origin[1]);root.rotation.y=pose.yaw;
 const [x,y,z]=root.userData.lamp,[a,b]=cabinetPoint(pose,x,z);
 root.userData.lamp=[a,y,b];
 const oak=capsule(plan)?ash:0xb48459,dark=capsule(plan)?reed:0x68442d;
 const shelf=(name,l,r,lo,hi,color)=>{
  const geometry=local(l,r,lo,hi,-plywood).translate(0,0,plywood);
  if(!geometry.attributes.position.count){geometry.dispose();return}
  const board=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.72}));
  board.name=name;board.castShadow=board.receiveShadow=true;root.add(board);
 };
 const d=width/2;
 scribedBack(root,local,-d,d,0,h,0,oak,'Спинка шкафа по скату');
 shelf('Цоколь по скату',-d,d,0,.05,dark);
 for(const y of [.061,h-.02])shelf('Полка до обшивки',-d,d,y-.011,y+.011,oak);
 shelf('Крышка по скату',-d,d,h-.009,h,dark);
 for(const l of [-d,d-.032])shelf('Щека по обшивке',l,l+.032,.072,h-.031,dark);
 const bays=wardrobeShelves(section);
 for(const [i,{x,w,ys}] of bays.entries()){
  const l=x-w/2;
  if(i)shelf('Перегородка до обшивки',l-.022,l,.072,h-.031,oak);
  for(const y of ys)shelf('Полка до обшивки',l,l+w,y-.011,y+.011,oak);
 }
 wardrobeHead(root,plan,{width,d:section.box[3],height:h,bays,local});
 root.updateMatrixWorld(true);
 return root;
}
