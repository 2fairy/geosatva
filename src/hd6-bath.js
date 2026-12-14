import {props} from './site-props.js';

// Cabin local metres. The open side faces +Z. Water is animated separately.
export function bath(){
 const {part,build}=props('Душевая');
 const box=(...args)=>part('stock',...args);
 const ink=0x262423,bronze=0x645344,cream=0xe7d9c2;
 const disk=(color,x,y,z,r,h,rx=0,finish='metal')=>part('barrel',color,x,y,z,r,h,r,rx,0,0,finish);
 function pipe(a,b,d,color=ink){
  const [x,y,z]=a,u=b[0]-x,v=b[1]-y,w=b[2]-z;
  box(color,x+u/2,y+v/2,z+w/2,d,d,Math.hypot(u,v,w)+d*.28,
   -Math.atan2(v,Math.hypot(u,w)),Math.atan2(u,w),0,'metal');
 }
 function curve(count,point,d,color){
  for(let i=0;i<count;i++)pipe(point(i/count),point((i+1)/count),d,color);
 }
 // Mineral slab lining with recessed dark joints.
 box(0x45413c,0,1.025,-.507,2.24,2.05,.026);
 box(0x554f49,0,.005,.05,2.24,.01,1.14);
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.54;
  for(let j=0;j<3;j++)part('stem',[0x827970,0x787068,0x7d746a][(j+i*2)%3],x,.34+.68*j,-.487,.537,.677,.014);
  for(let j=0;j<2;j++)box(0x675e55,x,.012,-.205+j*.55,.537,.012,.547);
 }
 for(const s of [-1,1]){
  box(0x49453f,1.107*s,1.025,.05,.026,2.05,1.14);
  for(let j=0;j<3;j++)for(const z of [-.205,.345])
   part('stem',j===1?0x746b63:0x7d746e,1.087*s,.34+.68*j,z,.014,.677,.547);
 }
 box(ink,0,2.027,-.438,2.16,.045,.08);
 box(cream,0,2.001,-.445,2.14,.01,.024,0,0,0,'glow');

 // Floating dark-stained oak drawers and an open graphite vessel.
 const x=-.61,z=-.17;
 box(0x312622,x,.474,-.221,.843,.48,.515);
 for(const y of [.352,.59]){
  for(let i=0;i<24;i++)box([0x493932,0x3a302b,0x43332a][i%3],x+(i-11.5)*.035,y,.043,.033,.223,.022);
  box(ink,x,y+.085,.066,.235,.011,.03,0,0,0,'metal');
 }
 box(0x302f2c,x,.734,-.198,.86,.04,.564);
 disk(ink,x,.764,z,.195,.02);
 disk(0x80766b,x,.775,z,.03,.004);
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  box(ink,x+.194*Math.sin(a),.826,z+.194*Math.cos(a),.027,.124,.013,0,a);
 }
 disk(bronze,x,.79,-.415,.03,.07);
 pipe([x,.807,-.415],[x,1.075,-.415],.022,bronze);
 curve(20,t=>[x,1.075+.126*Math.sin(Math.PI*t),-.2925-.1225*Math.cos(Math.PI*t)],.022,bronze);
 pipe([x,.794,-.415],[x+.075,.865,-.415],.012,bronze);
 // Three concentric discs keep the illuminated edge visible at oblique angles.
 disk(ink,x,1.515,-.458,.383,.035,Math.PI/2);
 disk(cream,x,1.515,-.437,.377,.013,Math.PI/2,'glow');
 const mirror=props('Зеркало с подсветкой');
 mirror.part('table',0xc6cecb,x,1.515,-.426,.365,.012,.365,Math.PI/2);
 const reflection=mirror.build();
 Object.assign(reflection.children[0].material,{metalness:.91,roughness:.095,envMapIntensity:1.05});

 // Rain head and hand shower on an exposed rail, with a returned flexible hose.
 box(0xc9beac,.585,.032,-.004,.98,.032,.948);
 box(0x494440,.585,.05,-.392,.62,.005,.052);
 for(let i=-5;i<=5;i++)box(0xa6a39a,.585+i*.054,.053,-.392,.048,.004,.046);
 const rail=.61;
 pipe([rail,.86,-.407],[rail,1.979,-.407],.026);
 for(const y of [.93,1.78])pipe([rail,y,-.48],[rail,y,-.407],.049);
 pipe([rail,1.979,-.407],[rail,1.979,-.06],.025);
 pipe([rail,1.979,-.06],[rail,1.91,-.06],.027);
 disk(ink,rail,1.904,-.06,.153,.024);
 for(const n of [6,12,18,24]){
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n;
   box(0x988b78,rail+n*.0052*Math.sin(a),1.89,-.06+n*.0052*Math.cos(a),.005,.004,.005);
  }
 }
 pipe([.462,.89,-.38],[.758,.89,-.38],.054);
 for(const u of [.483,.737])pipe([u,.89,-.48],[u,.89,-.38],.039);
 curve(28,t=>[.5-.084*Math.sin(t*3.14)+.058*t,.858+.42*t-2.28*t*(1-t),-.374+.073*Math.sin(Math.PI*t)],.014);
 pipe([.558,1.278,-.374],[.558,1.48,-.29],.024);
 pipe([.61,1.337,-.407],[.558,1.337,-.349],.033);
 disk(ink,.558,1.487,-.29,.061,.031,2.17);
 box(ink,.09,.047,-.103,.029,.04,.756);
 for(const v of [-.46,.262])box(ink,.09,.976,v,.028,1.91,.023);
 box(ink,.09,1.931,-.1,.028,.021,.748);
 const glass=props('Душевое стекло');
 glass.part('stock',0xcfe7df,.09,.991,-.102,.009,1.862,.722);
 const screen=glass.build();
 Object.assign(screen.children[0].material,{transparent:true,opacity:.145,roughness:.09,metalness:.27,depthWrite:false});
 screen.children[0].castShadow=false;

 // Apothecary bottles, pump, folded hand towels.
 box(ink,.94,1.153,-.397,.265,.022,.157);
 for(const [u,y,v,r,h] of [[.89,1.164,-.399,.036,.16],[.984,1.164,-.401,.04,.197],[-.918,.754,-.289,.046,.138]]){
  disk(0x663817,u,y+h/2,v,r,h,0,'matte');
  disk(cream,u,y+h*.51,v,r+.001,.061,0,'matte');
  disk(ink,u,y+h+.015,v,r*.48,.035);
  box(ink,u+.013,y+h+.036,v,.06,.008,.013);
 }
 for(let i=0;i<3;i++)part('upholstery',i===1?0xb5ab9a:cream,-.293,.775+i*.037,-.103,.154,.04,.256,0,.06*i);
 const group=build();
 group.add(reflection,screen);
 return group;
}
