import {mill} from './space-sauna-mill.js';
import {props} from './site-props.js';

// All blanks, folded pads and turned parts are Sculta stock. The
// assembly is local to publicWCModel, including its mirrored version.
export function poolTowels(q){
 const t=q.towels;
 if(!t)return;
 const {side:s,left:l,back:a,front:b,backX,frontX,h}=t;
 const ash=mill('Ясеневые полки у парной','WOOD');
 const clay=mill('Керамический торец ниши','STONE');
 const linen=props('Ниша для банных полотенец'),soap=props('Банные принадлежности');
 const right=z=>backX+(frontX-backX)*(z-a)/(b-a);
 const point=(x,z)=>[x*s,z];
 const panel=(m,x0,x1,z0,z1,y0,y1,tone)=>{
  const at=(x,z)=>point(typeof x==='function'?x(z):x,z);
  m.slab([at(x0,z0),at(x1,z0),at(x1,z1),at(x0,z1)],y0,y1,tone);
 };
 // The outside course continues the ribbed fired clay of the sauna.
 // The interior and exposed ledges share the ash used on its benches.
 const jamb=z=>right(z)-.013,low=.282,top=1.872;
 panel(ash,l,jamb,a,a+.012,low,top,0x956039);
 panel(ash,l,l+.011,a+.012,b-.012,low,top,0xb68351);
 panel(clay,jamb,right,a,b,0,h,0x985e41);
 panel(clay,l,l+.011,b-.012,b,low,top,0xa46747);
 for(const [y0,y1] of [[.008,low],[top,h]]){
  panel(clay,l,jamb,a,b-.015,y0,y1,0x503b31);
  const n=3,step=(jamb(b-.015)-l)/n;
  for(let i=0;i<n;i++){
   const x=l+i*step;
   panel(clay,x+.0015,x+step-.0015,b-.015,b,y0,y1,[0x9d5e40,0xa46747,0x94593c][i]);
  }
 }
 const levels=[.303,.612,.921,1.23,1.539,top];
 for(const y of levels)panel(ash,l+.011,jamb,a+.012,b-.002,y-.021,y,0xdbaf78);
 // Leave the opening clear to the rear of the folded towels. The
 // narrowest cross section of each stack is at the back of the pad.
 const cream=0xf0e3c9,sage=0x78938a,flax=0xc6a980,ink=0x485553;
 const width=Math.min(.188,right(b-.136)-l-.035),x=l+.016+width/2;
 function stack(base,tones){
  tones.forEach((tone,i)=>{
   const u=x+(i%2?.0015:-.0015),y=base+.026+i*.052,z=b-.07-(i%2)*.003;
   linen.part('upholstery',tone,s*u,y,z,width,.052,.118);
   for(const shift of [.023,.031])linen.part('stem',tone===cream?sage:cream,
    s*(u-width/2+shift),y,z+.059,.003,.035,.0016);
  });
 }
 function rolls(base){
  const r=Math.min(.041,(width-.002)/4);
  for(const [dx,dy,tone] of [[-1,1,cream],[1,1,flax],[0,1+Math.sqrt(3),sage]]){
   const u=s*(x+dx*r),y=base+dy*r;
   linen.part('barrel',tone,u,y,b-.073,r,.124,r,Math.PI/2);
   // Concentric folds on the open end make the rolls legible from the aisle.
   for(const [j,f] of [.73,.57,.36,.19].entries()){
    linen.part('barrel',j%2?tone:ink,u,y,b-.0105+j*.001,r*f,.001,r*f,Math.PI/2);
   }
  }
 }
 stack(levels[0],[sage,flax,cream,cream]);
 rolls(levels[1]);
 stack(levels[2],[cream,flax,sage,cream]);
 rolls(levels[4]);
 for(const [j,tone] of [0x597671,0x995536].entries()){
  const u=s*(x+(j?1:-1)*.037),z=b-.064,y=levels[3],height=j?.146:.18;
  soap.part('barrel',tone,u,y+height/2,z,.031,height,.031);
  soap.part('rivet',cream,u,y+.066,z,.0315,.042,.0315);
  soap.part('rivet',0xb08a61,u,y+height+.011,z,.022,.022,.022,0,0,0,'metal');
  if(!j){
   soap.part('rivet',ink,u,y+height+.033,z,.006,.022,.006);
   soap.part('stem',ink,u,y+height+.049,z+.012,.018,.01,.044);
  }
 }
 const root=linen.build(),bottles=soap.build();
 for(const mesh of root.children)mesh.userData.finish='FABRIC';
 for(const mesh of bottles.children)mesh.userData.finish=mesh.material.metalness>.4?'METAL':'STONE';
 root.add(bottles);
 ash.build(root);clay.build(root);
 return root;
}
