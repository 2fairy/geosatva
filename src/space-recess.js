import {props} from './site-props.js';
import {capsule,facePlate,ink,enamel,paper,ash,vermillion,light} from './space-capsule.js';
export {wetRoom,mirrorAccess,recessStudy,bathRecesses} from './space-recess-plan.js';

// Local +Z points into the bathroom. The entire carcass goes back through
// the reveal; there is no front panel to fake an opening on an intact wall.
export function recessCabinet(group,plan,q){
 const modern=capsule(plan),wet=q.name==='utility';
 const {w,board:b,out,face,z,rows,top,low}=q,inside=w-2*b;
 const {part,build}=props(wet?'Полки над инсталляцией':'Бельевые полки за лестницей');
 const oak=modern?ash:0xb48459,clay=modern?paper:0xd9bf9f;
 const lining=modern?enamel:0x76513c;
 const slab=(color,...args)=>part('stem',color,...args);
 for(const [i,row] of rows.entries()){
  const {lo,hi,depth:d}=row,h=hi-lo;
  slab(oak,0,lo-b/2,-d/2,w,b,d);
  slab(lining,0,(lo+hi)/2,-d+b/2,w,h,b);
  for(const s of [-1,1])slab(clay,s*(w/2-b/2),(lo+hi)/2,-(d-b)/2,b,h,d-b);
  // The return of a deeper shelf closes the step between the two backs.
  const step=d-(rows[i+1]?.depth??0);
  if(step>0)slab(oak,0,hi+b/2,-d+step/2,w,b,step);
  part('stem',light,0,hi-.003,-.036,inside-.012,.006,.009,0,0,0,'glow');
  if(i===rows.length-1){
   for(let j=0;j<3;j++){
    const height=.18-.024*j,x=.09*(j-1),r=.032;
    part('barrel',j===1?0x995431:clay,x,lo+height/2,-.084,r,height,r);
    part('barrel',j===1?clay:ink,x,lo+height,-.084,.019,.018,.019);
    part('barrel',j===1?ink:oak,x,lo+height*.45,-.084,r+.001,.036,r+.001);
   }
  }else if(!wet&&!i){
   const width=inside-.027,d1=d-.052;
   for(let j=0;j<5;j++)slab(j%2?oak:0xce9967,0,lo+.027+j*.036,-.034,width,.034,.01);
   slab(ink,0,lo+.15,-.027,.109,.024,.004);
   for(const side of [-1,1])slab(oak,side*(width/2-.006),lo+.1,-.039-d1/2,.012,.18,d1);
   slab(oak,0,lo+.016,-.039-d1/2,width-.024,.012,d1);
   slab(oak,0,lo+.1,-.033-d1,width-.024,.169,.012);
  }else{
   const width=Math.min(.31,inside-.038);
   for(let j=0;j<3;j++){
    const y=lo+.036+.061*j;
    part('upholstery',[0xd3c2a8,0x758680,0xf5ebd6][j],0,y,-d/2,width,.061,d-.055);
    slab(j===1?clay:vermillion,width*.29,y,-.026,.018,.049,.004);
   }
  }
 }
 const unit=build();
 for(const mesh of unit.children){
  mesh.userData.finish=mesh.geometry.name==='Sculta · upholstery'?'FABRIC':modern?'LAMINATE':'WOOD';
 }
 if(modern){
  facePlate(unit,'Кант ниши',ink,0,(low+top)/2,.001,w+.028,top-low+.028,.056,.002,.026);
  facePlate(unit,'Рамка ниши',paper,0,(low+top)/2,.003,w+.021,top-low+.021,.052,.002,.024);
 }
 unit.position.set(face,0,z);unit.rotation.y=-out*Math.PI/2;
 group.add(unit);
}
