import {props} from './site-props.js';

// The chair and table coordinates below are the local layout in garden-seats.
// Grounded pieces use the terrain sampler independently of the level table.
export function forestBreakfast(site,height){
 const {at,part,build}=props('Завтрак на поляне');
 if(!site)return build();
 const {seats,angle}=site;
 const box=(...args)=>part('stock',...args);
 const pad=(...args)=>part('upholstery',...args);
 const round=(...args)=>part('barrel',...args);
 const cream=0xf5dfb7,rust=0xa84324,blue=0x16416d,leather=0x87502c;
 function grounded(u,v,rotation,draw){
  const c=Math.cos(angle),s=Math.sin(angle);
  const x=seats.x+c*u+s*v,z=seats.z-s*u+c*v;
  at(x,height(x,z),z,angle+rotation,draw);
 }
 at(seats.x,seats.y-.008,seats.z,angle+2.18,()=>{
  // The garden group was centred on its planter-inclusive bounding box.
  at(-.118487,0,.033279,0,()=>{
   at(-.84,0,-.12,.36,()=>{
    // Plaid woven in alternating stripes, folded over the backrest.
    pad(rust,0,.943,-.398,.437,.042,.148);
    pad(rust,0,.69,-.47,.436,.525,.035,.035);
    pad(rust,0,.809,-.306,.432,.288,.027,-.31);
    for(let i=-2;i<=2;i++){
     const x=.087*i;
     box(cream,x,.691,-.489,.022,.517,.004,.035);
     box(cream,x,.965,-.397,.022,.004,.145);
     box(cream,x,.807,-.291,.022,.286,.004,-.31);
    }
    for(let j=0;j<6;j++){
     const y=.473+j*.086,z=-.492+(y-.69)*.035;
     box(0xe5a46f,0,y,z,.435,.027,.004);
     box(0x692d25,0,y+.024,z,.435,.006,.004);
    }
    for(let j=0;j<17;j++)box(cream,(j-8)*.025,.408,-.482,.009,.055+.012*Math.sin(j),.012,.05,0,.09*Math.cos(j));
   });
   // Blue enamel coffee pot, bail, lid and spout.
   at(.142,.49,.157,-.2,()=>{
    round(blue,0,.096,0,.077,.192,.077);
    round(0x10273b,0,.009,0,.08,.012,.08);
    round(blue,0,.199,0,.083,.024,.083);
    round(0x372b25,0,.222,0,.022,.026,.022);
    round(blue,.088,.126,0,.021,.124,.021,0,0,-.53);
    for(const y of [.048,.161])box(blue,-.092,y,0,.064,.013,.014);
    box(blue,-.119,.104,0,.014,.12,.014);
   });
   round(cream,-.103,.502,.442,.119,.022,.119);
   for(let i=-1;i<=1;i++){
    pad(0xc78234,-.103+i*.058,.536,.439,.054,.058,.113,0,.1*i);
    for(const dz of [-.024,.013])box(0xf6c776,-.103+i*.058,.565,.439+dz,.036,.004,.008,0,-.3);
   }
   round(cream,-.221,.532,.147,.041,.084,.041);
   round(0x432318,-.221,.575,.147,.034,.002,.034);
  });
 });
 // Faded hiking pack with compression straps, buckles and a rolled mat.
 grounded(-1.04,.89,-.34,()=>{
  pad(0x566040,0,.337,0,.397,.599,.282,-.095);
  pad(0x788059,0,.58,-.021,.43,.143,.327);
  pad(0x41472f,0,.32,.153,.326,.256,.108);
  round(0x878470,0,.112,.206,.102,.514,.102,0,0,Math.PI/2);
  for(const sign of [-1,1]){
   const x=sign*.125;
   pad(0x6a6c45,sign*.205,.29,0,.084,.247,.184);
   box(leather,x,.33,.211,.036,.277,.012);
   box(leather,x,.542,.173,.036,.18,.012,-.32);
   box(0xc59b56,x,.399,.22,.047,.044,.014,0,0,0,'metal');
   round(leather,x,.112,.206,.105,.036,.105,0,0,Math.PI/2);
   round(0x555e50,sign*.259,.112,.206,.063,.005,.063,0,0,Math.PI/2);
  }
 });
 // Open copper brazier with blackened wood and incandescent embers.
 grounded(1.74,.61,0,()=>{
  for(let i=0;i<3;i++)at(0,0,0,i*Math.PI*2/3,()=>box(0x382624,0,.119,.235,.039,.309,.039,-.36));
  for(let i=0;i<6;i++)round(0xac5734,0,.226+i*.037,0,.223+i*.028,.052,.223+i*.028,0,0,0,'metal');
  round(0x36211c,0,.443,0,.341,.021,.341);
  for(let i=0;i<5;i++)at(0,0,0,i*2.4,()=>{
   box(0x39211b,0,.515,.105,.093,.092,.335,-.43);
   pad(0xf69026,.08,.545+i*.01,.056,.055,.18+.056*Math.sin(i),.064,.24,0,.31,'glow');
  });
 });
 grounded(-2.28,-1.47,.31,()=>{
  for(const x of [-.697,.697])for(const z of [-.218,.218])box(0x5e4936,x,.458,z,.074,.994,.072);
  for(const y of [.121,.923])box(0x8c6440,0,y,0,1.52,.066,.57,.035);
  for(let j=0;j<4;j++)for(let i=0;i<7-(j%2);i++){
   const x=(i-3+(j%2)*.5)*.181,y=.236+j*.169,z=.018*Math.sin(i+3*j);
   round(i%2?0x493024:0x644032,x,y,z,.086,.455,.086,Math.PI/2);
   round(j%2?0xcc9356:0xdbac72,x,y,z+.227,.073,.006,.073,Math.PI/2);
  }
 });
 return build();
}
