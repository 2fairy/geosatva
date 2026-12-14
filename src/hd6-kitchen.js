import {props} from './site-props.js';

// Y up. Cabinet fronts face local +Z, counter top is 900 mm above the floor.
export function kitchen(){
 const {at,part,build}=props('Кухня · орех и камень');
 const board=(...a)=>part('stock',...a);
 const turn=(...a)=>part('barrel',...a);
 const steel=(color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>board(color,x,y,z,w,h,d,rx,ry,rz,'metal');
 const iron=0x323132,nickel=0xbcb2a2,brass=0xb79262,cream=0xe6d4ba;
 const walnut=[0x724a30,0x68422b,0x70472e,0x754b31,0x704731,0x67412a];

 // Recessed plinth, dark reveals and individually bookmatched doors.
 board(0x443832,0,.048,-.033,2.25,.096,.545);
 board(0x432818,0,.406,-.015,2.302,.637,.589);
 for(const x of [-1.135,1.135])board(0x432818,x,.797,-.015,.032,.146,.589);
 board(0x432818,0,.797,-.292,2.256,.146,.032);
 board(0xd0ab82,0,1.302,-.303,2.31,.815,.034);
 board(0x42291a,0,1.884,-.164,2.309,.39,.31);
 for(let i=0;i<6;i++){
  const x=(i-2.5)*.384;
  board(walnut[i],x,.477,.289,.38,.771,.028);
  board(walnut[5-i],x,1.884,.003,.38,.389,.024);
  const u=x+(i%2?-.142:.142);
  steel(brass,u,.746,.313,.012,.162,.013);
  for(const y of [.677,.815])steel(iron,u,y,.307,.012,.012,.018);
  steel(0x422716,x,1.703,.016,.27,.008,.01);
 }
 board(0xaf845b,0,1.675,-.15,2.306,.024,.319);
 board(0xffcc89,0,1.659,-.024,2.234,.01,.015,0,0,0,'glow');

 // Four stone sections surround a recessed stainless basin. No cap at the waterline.
 const stone=0x282728;
 board(stone,-.35,.884,0,1.62,.032,.64);
 board(stone,1.08,.884,0,.16,.032,.64);
 for(const z of [-.24,.26])board(stone,.73,.884,z,.54,.032,z<0?.16:.12);
 for(const x of [.465,.995])steel(0x877e71,x,.818,.02,.01,.164,.36);
 for(const z of [-.155,.195])steel(0x827d72,.73,.818,z,.52,.164,.01);
 steel(0x756f64,.73,.735,.02,.53,.012,.36);
 turn(iron,.73,.742,.02,.032,.004,.032);
 turn(nickel,.73,.744,.02,.022,.002,.022);
 // Continuous swan-neck mixer assembled from tangent lengths.
 const arc=.123;
 turn(nickel,.73,.915,-.226,.036,.03,.036,0,0,0,'metal');
 turn(nickel,.73,1.079,-.226,.014,.316,.014,0,0,0,'metal');
 for(let i=0;i<16;i++){
  const a=Math.PI*(i+.5)/16;
  steel(nickel,.73,1.237+arc*Math.sin(a),-.103-arc*Math.cos(a),.024,.027,.024,a);
 }
 turn(nickel,.73,1.2165,.02,.017,.041,.017,0,0,0,'metal');
 steel(nickel,.77,.953,-.226,.085,.027,.025);
 steel(nickel,.807,.986,-.226,.013,.087,.013,0,0,-.17);

 // Flush glass cooktop, metal rings and touch controls.
 steel(0x181b1e,-.743,.906,.003,.62,.012,.489);
 for(const [x,z,r] of [[-.895,.076,.105],[-.895,-.133,.082],[-.59,-.112,.102],[-.59,.09,.074]]){
  turn(0x96948f,x,.915,z,r,.006,r,0,0,0,'metal');
  turn(0x242526,x,.92,z,r-.003,.004,r-.003,0,0,0,'metal');
 }
 for(let i=0;i<5;i++)steel(i===4?0xb54b31:nickel,-.679+.036*i,.914,.216,.018,.004,.005);

 // Slim open shelf, warm pottery, stacked saucers and spice jars.
 board(0x8e613b,-.34,1.414,-.181,1.372,.026,.214);
 for(const x of [-.93,.245])steel(brass,x,1.386,-.25,.022,.042,.071);
 for(let i=0;i<3;i++){
  const x=-.044+.126*i,h=.114+.017*(i%2);
  turn([0xb68756,0xc79358,0xb57943][i],x,1.427+h/2,-.186,.042,h,.042);
  turn(0x704228,x,1.433+h,-.186,.044,.014,.044);
  board(cream,x,1.488,-.144,.046,.026,.003);
 }
 for(let i=0;i<4;i++)turn(i%2?0xc2b098:cream,-.319,1.436+i*.014,-.167,.078,.015,.078);
 for(let i=0;i<2;i++){
  const x=-.876+i*.202,c=i?0x718078:cream;
  turn(c,x,1.482,-.17,.055,.11,.055);
  turn(0x584739,x,1.536,-.17,.046,.004,.046);
  for(const y of [1.459,1.515])board(c,x+.07,y,-.17,.04,.01,.011);
  board(c,x+.089,1.487,-.17,.011,.066,.011);
 }

 // End-grain boards leaning against the backsplash, ceramic utensil jar.
 for(const [x,z,h,w,color] of [[-.256,-.249,.276,.214,0xb07948],[-.074,-.197,.312,.206,0xd1a36a]]){
  part('upholstery',color,x,.901+h/2,z,w,h,.035,-.09);
  board(color,x,.929+h,z-h*.045,.055,.106,.026,-.09);
  turn(0x583f30,x,.959+h,z-h*.045+.014,.008,.004,.008,Math.PI/2);
 }
 at(.211,.9,-.15,0,()=>{
  turn(cream,0,.086,0,.076,.172,.076);
  turn(0x594335,0,.173,0,.065,.003,.065);
  for(let i=-1;i<=1;i++){
   const angle=-i*.29;
   board(0xab7844,i*.035,.222,i*.018,.014,.163,.014,0,0,angle);
   part('upholstery',i===1?0xab7543:0xce975f,i*.065,.315,i*.018,.046,.076,.014,0,0,angle);
  }
 });
 return build();
}
