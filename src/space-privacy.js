import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {capsule,ink} from './space-capsule.js';
import {spaceFinishes} from './space-finishes.js';
import {bedCurtain} from './space-curtain.js';
import {privacyPlan} from './space-privacy-plan.js';
export {privacyPlan,privacyHandles,privacyTouch,privacySweep} from './space-privacy-plan.js';

const moving=new WeakMap();

// Scribe a closed Sculta blank to each ruled band between two successive
// creases of the lined arch. One batch for both cheeks and the fanlight.
function infill(run,color){
 const blank=component('stem'),p=blank.attributes.position,vertices=[];
 for(const [l,r,L,R,a,b] of run.profile)for(let i=0;i<p.count;i++){
  const top=p.getY(i)>0,left=p.getX(i)<0;
  vertices.push(top?(left?L:R):(left?l:r),top?b:a,-.009+p.getZ(i)*.012);
 }
 blank.dispose();
 const g=new T.BufferGeometry();
 // Keep one draw call, but retain the end of each closed Sculta blank.
 // Welding neighbouring bands together would duplicate the joint faces.
 g.userData.scultaCuts=run.profile.map((_,i)=>(i+1)*p.count);
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.computeVertexNormals();g.name='Sculta · stem · joint lining';
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.82}));
 mesh.name='Обрамление по граням куполов';mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

function guides(run,{lining,finish}){
 const {part,build}=props('Подвесные направляющие');
 const {end,back,half,hi}=run;
 // The head carries the sliding tracks. Only the two pockets have
 // lower stops. There is no bar to step over in the passage.
 part('stem',ink,0,hi+.027,(back-.018)/2,2*end,.054,-back-.018);
 for(const z of [-.0015,-.0165]){
  for(const side of [-1,1])part('stem',lining,side*(half+.014),hi/2,z,.028,hi,.003);
  part('stem',lining,0,hi+.027,z,end*2,.054,.003);
 }
 for(const side of [-1,1]){
  const span=end-half;
  part('stem',ink,side*(half+span/2),.003,(back-.018)/2,span,.006,-back-.018);
 }
 const root=build();
 root.add(infill(run,lining));
 for(const mesh of root.children)mesh.userData.finish=finish;
 return root;
}

// A continuous sliding wall with a lined core and two flush finger
// recesses. The face remains opaque across the whole overlap.
function screen(run,leaf,palette){
 const {lining,reverse,finish}=palette,{width:w,depth:d,lead}=leaf;
 const {lo,hi}=run,h=hi-lo-.014,base=lo+.009,y=base+h/2;
 const {part,build}=props(lead?'Створка с утопленной ручкой':'Сдвижное полотно');
 const bar=(color,u,v,z,width,height,depth)=>part('stem',color,u,v,z,width,height,depth);
 bar(0x756858,0,y,0,w,h,d-.006);
 for(const side of [-1,1]){
  const face=side>0?lining:reverse,z=side*(d/2-.0015);
  const u=lead*(w/2-.052),v=lo+Math.min(1.03,(hi-lo)*.61);
  if(!lead)bar(face,0,y,z,w-.0015,h,.003);
  else{
   const l=-w/2+.00075,r=w/2-.00075;
   for(const [a,b,c,e] of [[l,u-.014,base,base+h],[u+.014,r,base,base+h],
    [u-.014,u+.014,base,v-.085],[u-.014,u+.014,v+.085,base+h]]){
    bar(face,(a+b)/2,(c+e)/2,z,b-a,e-c,.003);
   }
   bar(ink,u,v,side*(d/2-.0025),.028,.17,.001);
   bar(0x998874,u+lead*.011,v,z,.004,.168,.0028);
  }
 }
 const g=build();
 g.position.set(leaf.open,0,leaf.z);
 for(const mesh of g.children){mesh.userData.finish=finish;mesh.userData.skipDensity=true}
 return g;
}

export function spacePrivacy(plan,layout=privacyPlan(plan)){
 const root=new T.Group(),parts={};
 root.name='Приватность';root.userData.privacy=layout;
 const wall=spaceFinishes(plan)?.wall;
 const lining=wall?.color??(capsule(plan)?0xd8bc94:0xc69e77);
 const palette={lining,reverse:spaceFinishes(plan.annex)?.wall.color??lining,finish:wall?.type??'WOOD'};
 for(const item of Object.values(layout)){
  if(!item)continue;
  const group=new T.Group();
  group.name=item.key==='sleep'?'Шторы спальной зоны':'Перегородка между куполами';
  group.userData.privacyKey=item.key;
  root.add(group);parts[item.key]=[];
  for(const run of item.runs){
   const axis=new T.Group();
   axis.position.set(run.origin[0],0,run.origin[1]);axis.rotation.y=run.yaw;
   group.add(axis);
   if(run.folds){
    parts[item.key].push(bedCurtain(axis,run,plan.seed??0));
    continue;
   }
   axis.add(guides(run,palette));
   for(const leaf of run.leaves){
    const obj=screen(run,leaf,palette);
    axis.add(obj);
    if(leaf.open!==leaf.closed)parts[item.key].push(t=>{obj.position.x=leaf.open+(leaf.closed-leaf.open)*t});
   }
  }
 }
 moving.set(root,parts);
 return root;
}

export function setPrivacy(group,key,amount=0){
 const value=Math.min(1,Math.max(0,Number(amount)||0));
 for(const move of moving.get(group)?.[key]??[])move(value);
}
