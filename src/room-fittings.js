import {props} from './site-props.js';

// Bay sizes come from the lining. Hardware, chair seats and worktops keep
// their physical dimensions when a wider run of cabinetry is selected.
export function fittings(plan){
 const {at,part,build}=props('Хранение и столовая');
 const wood=0x9b6946,oak=0xc28b60,dark=0x49332b,linen=0xd7b991,green=0x667454;
 const board=(...args)=>part('stock',...args),pad=(...args)=>part('upholstery',...args);
 const round=(color,x,y,z,r,h)=>part('barrel',color,x,y,z,r,h,r);
 function cup(x,y,z){
  round(0xf4ddbd,x,y+.052,z,.043,.1);round(0x482d1b,x,y+.103,z,.036,.003);
  for(const h of [.025,.078])board(linen,x+.052,y+h,z,.034,.01,.01);
  board(linen,x+.068,y+.051,z,.01,.06,.012);
 }
 function stool(x,z){
  for(const u of [-.15,.15])for(const v of [-.13,.13])board(wood,x+u,.206,z+v,.038,.412,.038);
  pad(green,x,.442,z,.399,.085,.36);
 }
 for(const {kind,x,z,w,d,h} of plan.bays)at(x,0,z,0,()=>{
  if(kind==='wardrobe'){
   board(dark,0,h/2,-.028,w,h,d-.06);
   for(const side of [-1,1]){
    board(wood,side*w/4,h/2,.235,w/2-.009,h-.025,.036);
    for(let i=0;i<9;i++)board(i%3?wood:oak,side*(.018+i*.041),h/2,.254,.014,h-.044,.009);
    board(0x392c22,side*.046,1,.261,.017,.336,.017);
   }
  }else if(kind==='bench'){
   for(const u of [-.46,0,.46])board(wood,u,.216,0,.048,.42,.46);
   for(const v of [.081,.375])board(oak,0,v,0,w,.045,d);
   pad(green,0,.45,0,w-.02,.105,d-.02);
   for(const u of [-.32,-.17])pad(0x6a4830,u,.172,0,.119,.14,.27);
   for(let i=0;i<3;i++)pad(i%2?linen:0x93492b,.29,.525+i*.044,.01,.3,.042,.38);
  }else{
   const desk=kind==='study',top=.756;
   for(const u of [-1,1])for(const v of [-1,1])board(dark,u*(w/2-.084),.36,.18+v*.211,.052,.72,.052);
   board(oak,0,top-.026,.18,w,.052,.607);
   if(desk){
    stool(0,-.339);
    board(0x403e38,0,top+.012,.05,.38,.023,.24);
    board(0x302f2b,0,top+.14,.19,.38,.25,.017,.16);
    for(let i=0;i<4;i++)board(i%2?dark:green,-.59,top+.022+i*.044,.21,.23,.041,.32,0,i*.05);
    cup(.52,top,.09);
   }else{
    const seats=w>2?3:2;
    for(let i=0;i<seats;i++){
     const u=w*((i+.5)/seats-.5);
     stool(u,-.319);
     round(0xe4ccab,u,top+.009,.069,.119,.017);
     cup(u+.143,top,.23);
    }
    round(0x647661,0,top+.09,.398,.067,.18);
    for(let i=0;i<7;i++)board(i%2?green:0x829254,Math.sin(i)*.041,.991,.393,.029,.234,.024,.33*Math.cos(i),i,.28*Math.sin(i));
   }
  }
 });
 return build();
}
