import {props} from './site-props.js';

// The table stays level. Only the legs and posts follow the terrain.
export function campPicnic(setting){
 const {at,part,build}=props('Пикник у гамака');
 if(!setting.picnic)return build();
 const {x,z}=setting.picnic,ground=(u,v)=>setting.height(x+u,z+v);
 const stock=(...args)=>part('stock',...args);
 const round=(tone,u,y,v,r,h,finish)=>part('barrel',tone,u,y,v,r,h,r,0,0,0,finish);
 const oak=0xa57045,edge=0x794329,iron=0x302920,cord=0xd4b68a;
 function span(tone,[a,b,c],[d,e,f],h,w=h){
  const u=d-a,v=e-b,t=f-c;
  stock(tone,(a+d)/2,(b+e)/2,(c+f)/2,Math.hypot(u,v,t)+.006,h,w,
   0,-Math.atan2(t,u),Math.atan2(v,Math.hypot(u,t)));
 }
 at(x,0,z,0,()=>{
  const level=ground(0,0);
  for(const end of [-.68,.68]){
   for(const side of [-1,1]){
    const foot=side*.57;
    span(edge,[end,ground(end,foot)-.04,foot],[end,level+.73,side*.19],.105,.075);
   }
   for(const [h,w] of [[.375,1.58],[.685,.8]])
    stock(oak,end,level+h,0,.087,.09,w);
  }
  at(0,level,0,0,()=>{
   for(let i=-2;i<=2;i++)stock(i%2?0xb77942:0xc38b51,0,.757,i*.161,1.91,.055,.153);
   for(const side of [-1,1]){
    for(const v of [.588,.747])stock(oak,0,.447,side*v,1.91,.055,.151);
    span(edge,[0,.675,0],[side*.68,.378,0],.07,.08);
   }
   // Enamel cups with dark rims and coffee surfaces.
   for(const [u,v,s] of [[.52,.11,1],[-.17,.23,-1]]){
    round(0xffedcd,u,.841,v,.059,.11);
    round(iron,u,.899,v,.061,.008);
    round(0x482519,u,.904,v,.051,.003);
    for(const h of [.816,.875])stock(0xffedcd,u+s*.073,h,v,.047,.012,.014);
    stock(0xffedcd,u+s*.095,.845,v,.013,.067,.014);
   }
   at(-.58,.785,-.08,0,()=>{
    round(iron,0,.043,0,.134,.086,'metal');
    round(0xbe7133,0,.102,0,.096,.035,'metal');
    round(0xffdd94,0,.219,0,.083,.194,'glow');
    round(iron,0,.332,0,.113,.05,'metal');
    round(iron,0,.39,0,.067,.077,'metal');
    for(const s of [-1,1]){
     span(iron,[s*.11,.05,0],[s*.131,.348,0],.024);
     span(iron,[s*.131,.348,0],[s*.062,.545,0],.012);
     span(iron,[s*.071,.112,.063],[-s*.075,.317,.063],.009);
    }
    stock(iron,0,.545,0,.13,.016,.018);
   });
   round(0x537979,.19,.882,-.12,.069,.19);
   for(let i=0;i<7;i++){
    const u=.19+.13*Math.cos(i*2.4),v=-.12+.11*Math.sin(i*2.4),y=1.1+.05*Math.sin(i);
    span(0x647031,[.19,.965,-.12],[u,y,v],.009);
    part('upholstery',i%2?0xf9b735:0xffe6a3,u,y,v,.078,.062,.074);
   }
  });

  const base=ground(-1.8,-2.4);
  at(-1.8,base,-2.4,0,()=>{
   for(const u of [-2,2]){
    const bottom=ground(u-1.8,-2.4)-base-.15;
    stock(edge,u,(2.75+bottom)/2,0,.145,2.75-bottom,.145);
    for(let i=0;i<4;i++)stock(cord,u,1.48+i*.027,0,.163,.024,.163);
   }
   // Longitudinal ribbons describe the catenary and turned-up selvages.
   const point=(t,s)=>[1.36*t,.46+.61*t*t+.22*s*s+.022*Math.cos(12*s),s*(.55-.22*t*t)];
   for(let j=-4;j<=4;j++){
    const s=j/4;
    for(let i=-8;i<8;i++){
     const a=point(i/8,s),b=point((i+1)/8,s);
     const stripe=i===-2||i===0;
     const tone=stripe?0xf1d09f:i===-1?0x863221:Math.abs(j)===4?0x96381c:j%2?0xd6642c:0xc24c20;
     span(tone,a,b,.032+.105*Math.abs(s),.267*(.55-.22*((i+.5)/8)**2));
    }
    for(const side of [-1,1])span(cord,point(side,s),[side*2,1.52,0],.013);
   }
   // A narrow throw folds over the front edge of the sling.
   for(let i=0;i<9;i++){
    const u=-.327+i*.055;
    stock(i%3?0xeed4a6:0x9b4832,u,.473,.55,.058,.448,.032,-.09);
    stock(cord,u,.216,.575,.012,.082,.012);
   }
   const cable=t=>[2*t,2.67-.386*(1-t*t),0];
   for(let i=-6;i<6;i++)span(iron,cable(i/6),cable((i+1)/6),.016);
   for(let i=-5;i<=5;i++){
    const [u,h]=cable(i/6);
    stock(iron,u,h-.055,0,.048,.11,.048);
    part('upholstery',0xffce73,u,h-.16,0,.104,.13,.104,0,0,0,'glow');
   }
  });
 });
 return build();
}
