import {add,mean,mul,sub,unit,dist} from './geometry.js';

// Show the open position in both the editor and the Sculta export.
export function openEntrances({type},levels,{panels,beams},assembly){
 // The wing and the conservatory already have sliding glass leaves and
 // pulls. Lookout has a separate terrace system and garage.
 if(['wing','garden','lookout'].includes(type))return;
 const y=levels.floor;
 function doorway(a,b,out,top,count=1){
  const center=mean([a,b]),across=unit(sub(b,a)),half=dist(a,b)/2;
  const lo=y+.014,hi=top-.01;
  // Hinge a single leaf on the side with room to spare at the wall end.
  const side=Math.abs(a[0])+Math.abs(a[2])<Math.abs(b[0])+Math.abs(b[2])?-1:1;
  for(const sign of count===1?[side]:[-1,1]){
   // The planter on the left of the courtyard is close to the jamb.
   // Keep the 850 mm active sash on the far side of the planter.
   const unequal=type==='court'&&out[0]>.99;
   const width=unequal?(sign===side ? .85 : 2*half-.85):2*half/count;
   const length=width-.005;
   const normal=mul(across,sign);
   function point(x,h,z){
    const p=add(add(center,mul(out,z)),mul(normal,half+x));
    return [p[0],h,p[2]];
   }
   function pull(face,z){
    const offset=face+.05;
    assembly.beam(point(offset,y+.78,z),point(offset,y+1.23,z),.033,.024,'dark','Ручка створки',normal);
    for(const dy of [.811,1.199])
     assembly.beam(point(face,y+dy,z),point(offset-.012,y+dy,z),.024,.021,'dark','Крепление ручки');
   }
   if(count!==4){
    const edge=.042;
    assembly.panel([point(edge,lo,0),point(edge,lo,length),point(edge,hi,length),point(edge,hi,0)],
     'door','Распашная створка входа',{normal,thickness:edge});
    assembly.beam(point(.021,lo,length+.002),point(.021,hi,length+.002),.004,.042,'dark','Кромка двери',normal);
    pull(edge,length-.084);
    continue;
   }
   for(const x of [.026,.06]){
    const face=[point(x,lo,0),point(x,lo,length),point(x,hi,length),point(x,hi,0)];
    assembly.panel(face,'door','Складная створка входа',{normal,thickness:.026});
   }
   // The hinge bridges the two stacked panels, the pull sits on the
   // outside face so it cannot narrow the nominal clear opening.
   assembly.beam(point(.03,lo,length+.009),point(.03,hi,length+.009),.018,.06,'dark','Профиль сгиба',normal);
   pull(.06,.077);
  }
 }
 // The low edge of each sloping head is the clear width at its own
 // liner. Use the high edge to orient both mirrored and rotated walls.
 for(const {p} of panels.filter(p=>p.name==='Верхний откос')){
  const [a,b,c,d]=p.toSorted((v,w)=>v[1]-w[1]);
  const v=sub(mean([c,d]),mean([a,b])),out=unit([v[0],0,v[2]]);
  doorway(add(a,v),add(b,v),out,a[1],type==='court'?2:1);
 }
 const head=beams.find(r=>r.name==='Перемычка входа');
 if(head){
  const posts=beams.filter(r=>r.name==='Стойка входа');
  const [a,b]=posts.map(r=>[r.a[0]-Math.sign(r.a[0])*r.width/2,y,r.a[2]+r.depth/2+.006]);
  // The crossing in front of the Wings dome starts only 405 mm past
  // its jamb. Here alone the two leaves fold in half against the sides.
  doorway(a,b,[0,0,1],head.a[1]-head.depth/2,type==='wings'?4:type==='court'?2:1);
 }
 if(type==='alpine'){
  const [a,b]=beams.filter(r=>r.name==='Стойка портала'&&r.a[2]>0);
  const front=Math.max(...panels.filter(p=>p.name==='Откос входа').flatMap(p=>p.p.map(v=>v[2])));
  const corners=[a,b].map(r=>[r.a[0]-Math.sign(r.a[0])*r.width/2,y,front+.012]);
  doorway(...corners,[0,0,1],a.b[1]-.034,2);
 }
 if(type==='saucer'){
  const sill=panels.find(p=>p.name==='Порог').p.toSorted((a,b)=>b[2]-a[2]);
  const {height,width}=levels.openings[0],z=sill[0][2];
  // The lens opening splays out to the shell. Set the straight jambs
  // back from its angled ribs, keeping the full threshold clear.
  const half=width/2,jamb=.056;
  for(const s of [-1,1]){
   const x=s*(half+jamb/2);
   assembly.beam([x,y,z-.038],[x,y+height,z-.038],jamb,.076,'portal','Стойка коробки',[0,0,1]);
  }
  const span=half+jamb;
  assembly.beam([-span,y+height+.022,z-.025],[span,y+height+.022,z-.025],.050,.044,'portal','Верх коробки');
  doorway([-half,y,z],[half,y,z],[0,0,1],y+height,2);
 }
}
