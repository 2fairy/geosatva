import {props} from './site-props.js';
import {pavilionDetails} from './timber-pavilion.js';

export const textiles={
 capsule:{fabric:0x416782,linen:0xf6ede0,accent:0xb75634},
 timber:{fabric:0x77815d,linen:0xffe6c6,accent:0x955432},
 honeycomb:{fabric:0xb87834,linen:0xfff0d7,accent:0x275659}
};

// Local origins and support heights match furnishRoom. All additions stay
// within an already allocated zone. No new footprint in the circulation path.
export function roomDetails({levels,config,beams=[]}){
 const room=levels.room;
 const {fabric,linen,accent}=textiles[config.style];
 const {part:place,at,build}=props('Детали интерьера');
 // Turned profiles use radius in X/Z, the other components use full extents.
 function part(shape,color,x,y,z,w,h,d,...args){
  const k=['table','tumbler','barrel','seatPad'].includes(shape)?.5:1;
  place(shape,color,x,y,z,w*k,h,d*k,...args);
 }
 const dark=0x293636;
 if(room?.pavilion)pavilionDetails(room,part,at,linen,accent);
 function leaf(x,y,z,length,pitch,a,i){
  const r=length*.5*Math.cos(pitch);
  part('seatPad',[0x477450,0x759849,0x294e31][i%3],x+r*Math.sin(a),y+length*.5*Math.sin(pitch),
   z+r*Math.cos(a),length*.34,.006,length,-pitch,a);
 }
 function sprig(x,y,z,scale=1){
  part('planter',0xe8cda3,x,y+.056*scale,z,.064*scale,.112*scale,.064*scale);
  for(let i=0;i<9;i++){
   leaf(x,y+.107*scale,z,.115*scale,.4+i*.12,i*2.4,i);
  }
 }
 function rug(x,z,w,d){
  part('table',0x684a39,x,.004,z,w,.008,d);
  part('table',0xc7ab85,x,.010,z,w-.027,.004,d-.027);
  part('table',0x957151,x,.013,z,w-.088,.002,d-.088);
  part('table',0xcab597,x,.015,z,w-.103,.002,d-.103);
 }
 function books(x,y,z){
  for(let i=0;i<2;i++){
   const h=y+i*.031;
   part('stock',i?accent:dark,x,h+.015,z,.21,.03,.155,0,.14*i);
   part('stem',linen,x,h+.015,z+.003,.207,.019,.154,0,.14*i);
  }
 }
 if(config.type==='bay'&&levels.counterLength&&room?.mode==='tea'){
  at(levels.cut+config.length-.47,levels.floor,0,-Math.PI/2,()=>{
   for(const x of [-.405,.405]){
    part('table',linen,x,.769,.064,.175,.018,.175);
    part('tumbler',accent,x,.83,.064,.087,.104,.087);
   }
   part('stock',0x946546,0,.769,-.075,.36,.018,.21);
   part('bathPitcher',accent,0,.876,-.075,.083,.196,.083);
  });
 }
 if(levels.fixedBed){
  const {x,y,z}=levels.fixedBed;
  at(x,y,z,config.type==='court'?-Math.PI/2:0,()=>{
   if(config.type==='alpine')part('upholstery',fabric,0,.465,.33,1.48,.05,1.30);
   part('upholstery',accent,0,config.type==='alpine'?.504:.506,.64,1.39,.028,.29);
  });
 }
 for(const {a,b,width} of beams.filter(r=>r.name==='Низкое хранение')){
  const side=Math.sign(a[0]);
  at(a[0]-side*width/2,levels.floor,(a[2]+b[2])/2,-side*Math.PI/2,()=>{
   const w=Math.abs(a[2]-b[2]);
   part('stock',0xd2ae85,0,.251,.008,w-.016,.421,.016);
   part('stem',dark,0,.396,.019,.146,.016,.006);
  });
 }
 if(levels.tableSeats){
  at(0,levels.floor,0,0,()=>{
   for(const x of [-.055,.425,.905]){
    part('stock',linen,x,.483,-.545,.471,.747,.02);
    part('stem',dark,x,.79,-.526,.132,.013,.018);
   }
   part('stem',dark,.065,1.02,-1.052,.024,.238,.024);
   part('stem',dark,.065,1.149,-.963,.024,.02,.201);
   part('stem',dark,.065,1.112,-.874,.024,.054,.023);
   for(const s of [-1,1]){
    part('upholstery',s<0?accent:linen,-2.51+s*.68,.626,2.38,.36,.33,.18,-.21,0,s*.14);
    for(const x of [.146,.814])part('table',linen,x,.77,2.49+s*.19,.23,.02,.23);
   }
   part('table',accent,.48,.773,2.49,.195,.026,.195);
   books(3.79,.755,1.16);
   for(const [z,width] of [[-2.11,1.5],...(config.study?[]:[[-.223,.82],[1.465,.82]])]){
    part('upholstery',accent,-2.46,.505,z,.295,.03,width-.01);
   }
  });
 }
 for(const {x,y,z,key,yaw=0} of room?.zones??[])at(x,y,z,yaw,()=>{
  if(key==='garden'){
   part('stock',0x443425,0,.424,-.29,1.43,.008,.412);
   for(let i=-2;i<=2;i++)for(let j=0;j<18;j++){
    const a=2.4*j+i,h=.98+Math.abs(i)%2*.4;
    leaf(i*.28,h-.51+j*.03,-.29,.23-(j%4)*.021,.18+j*.048,a,j);
   }
  }
  if(key==='yoga')for(const s of [-1,1]){
   part('barrel',linen,s*.46,.088,-.77,.14,.48,.14,0,0,Math.PI/2);
   part('stock',0xc89b63,s*.46,.065,.72,.23,.094,.145);
  }
  if(key==='music'){
   for(let j=0;j<36;j++){
    const x=(j-17.5)*.024;
    part('stock',0xf3ece2,x,.826,-.211,.023,.012,.172);
    if(j<35&&![2,6].includes(j%7))part('stem',dark,x+.012,.839,-.249,.013,.014,.095);
   }
   for(const x of [-.56,.56])for(const [y,d] of [[.874,.15],[1.038,.075]])
    part('barrel',dark,x,y,-.436,d,.019,d,Math.PI/2);
  }
  if(key==='art'){
   for(let j=0;j<6;j++)part('table',[dark,accent,fabric,0x977941,0x426b4c,linen][j],.48+j%2*.078,.779,-.51+Math.floor(j/2)*.084,.07,.038,.07);
   sprig(-.54,.76,-.55);
  }
  if(key==='library'){
   for(let i=0;i<5;i++){
    const h=.13+i*.35;
    for(let j=0;j<7;j++)for(let k=0;k<3;k++){
     const height=.213+(i+j)%3*.029;
     part('stem',[accent,dark,linen,fabric,0xad875b][(j+i+3*k)%5],-.49+.125*j+(k-1)*.036,h+height/2,-.452,.034,height,.006);
    }
    if(i%2)sprig(.426,h,-.55,.8);else books(.428,h,-.55);
   }
   rug(0,.27,1.28,.94);
  }
  if(key==='кровать'){
   const bed=config.bedCm/100;
   part('upholstery',fabric,-1.035,.55,-.35,.068,.62,bed+.03);
   part('upholstery',accent,.66,.515,-.35,.32,.029,bed-.01);
   for(const a of [-.35-bed/4,-.35+bed/4])part('upholstery',linen,-.85,.665,a,.17,.41,.53,0,0,.22);
  }
  if(key==='rest'||key==='library'){
   const sofa=key==='rest';
   for(const s of [-1,1]){
    part('upholstery',fabric,s*(sofa?.9:.316),.487,sofa?-.14:.28,sofa?.15:.086,.22,sofa?.6:.48);
    part('upholstery',s<0?accent:linen,s*(sofa?.63:.145),sofa?.62:.55,sofa?-.37:.375,
     sofa?.36:.238,sofa?.38:.255,.15,sofa?-.18:.16,0,s*.12);
   }
   if(sofa){
    rug(0,.31,1.95,.99);
    for(const side of [-1,1]){
     part('stock',0xd9b78c,side*.48,.114,.181,.935,.182,.02);
     part('stem',dark,side*.48,.145,.199,.13,.017,.017);
     part('upholstery',fabric,side*.47,.636,-.469,.921,.41,.091,-.08);
    }
    part('table',dark,0,.19,.48,.52,.36,.46);
    part('table',0xd6ac7d,0,.39,.48,.55,.04,.48);
    books(-.09,.41,.48);sprig(.115,.41,.45,.72);
   }
  }
  if(key==='family'||key==='tea'){
   const meal=key==='family',h=meal?.76:.32;
   if(meal)sprig(0,h,0,.86);
   else{rug(0,0,1.67,1.32);sprig(0,h,-.26,.78);books(0,h,.24)}
   if(meal)for(const s of [-1,1]){
    const x=(config.places===4?.36:0)*s;
    part('stock',0xe0d4c2,x-.144,h+.003,s*.192,.049,.006,.165,0,.04*s);
    part('stem',0x818682,x-.146,h+.009,s*.192,.011,.004,.161,0,-.02,0,'metal');
   }
   for(const s of [-1,1])for(const a of meal&&config.places===4?[-.36,.36]:[0]){
    const u=meal?a:s*.15,v=meal?s*.186:0;
    part('table',linen,u,h+.009,v,meal?.246:.15,.018,meal?.246:.15);
    part('tumbler',accent,u+(meal?.178:0),h+(meal?.05:.068),v-(meal?s*.04:0),.076,.10,.076);
   }
  }
  if(key==='work'){
   const edge=config.deskCm/200-.16;
   books(edge,.76,-.55);
   part('stock',dark,0,1.09,-.396,.612,.009,.334,Math.PI/2);
   part('tumbler',linen,edge,.815,-.232,.089,.11,.089);
   // Low-profile keycaps, a trackpad and a pencil left near the notebook.
   for(let j=0;j<4;j++)for(let k=0;k<14;k++)
    part('stem',0x596463,(k-6.5)*.031,.783,-.248+.035*j,.027,.006,.029);
   part('stock',0xadb4ae,.33,.766,-.2,.116,.012,.09,0,-.07);
   part('stem',0xbd8b48,edge,.827,-.55,.161,.008,.008,0,-.24);
   part('stock',dark,0,.77,-.195,.47,.02,.15);
   part('table',dark,-edge,.776,-.56,.19,.032,.19);
   part('stem',dark,-edge,1.01,-.56,.024,.44,.024);
   part('barrel',accent,-edge+.03,1.24,-.56,.212,.14,.212);
   part('table',linen,-edge+.03,1.166,-.56,.18,.007,.18,0,0,0,'glow');
  }
  if(key==='кухонный модуль'){
   sprig(.02,.90,-.55);
   for(let i=0;i<4;i++){
    const u=(i-1.5)*.4;
    part('stock',i===1?fabric:linen,u,.451,-.129,.394,.788,.021);
    part('stem',dark,u,.785,-.109,.165,.016,.018);
   }
   for(const s of [-1,1])part('table',dark,.53,.914,-.43+s*.099,.16,.007,.16);
   part('stem',dark,-.48,1.026,-.668,.024,.252,.024);
   part('stem',dark,-.48,1.14,-.577,.024,.024,.158);
   part('stem',dark,-.48,1.108,-.498,.024,.08,.024);
   part('stock',0x454947,0,.037,-.159,1.56,.073,.021);
   part('stock',0xb69067,-.23,.913,-.418,.217,.022,.298,0,-.08);
   part('tumbler',0xc2bbb0,-.25,.977,-.46,.074,.106,.074);
  }
 });
 const group=build();group.updateMatrixWorld(true);
 // These instances stand for ceramics, books, appliances and small fixtures.
 // HD6's default for an unmarked stock part is raw timber.
 for(const mesh of group.children){
  if(mesh.material.emissive.getHex())continue;
  const shape=mesh.geometry.name;
  mesh.userData.finish=shape==='Sculta · upholstery'?'FABRIC':'LAMINATE';
  if(shape==='Sculta · tumbler')mesh.material.roughness=.28;
 }
 return group.children.length?group:undefined;
}
