import * as T from 'three';
import {sofaReturn} from './space-sofa-return.js';
import {props} from './site-props.js';
import {cassettePanel} from './space-cassette-panel.js';
import {BASE,CELL,TABLE,podiumUnits,basePanels} from './space-podium-layout.js';
import {trayRest,flaskTray} from './space-tray.js';
import {component} from './model-details.js';

const drives=new WeakMap(),pi=Math.PI,ink=0x323631,brass=0xb08a55,elm=0xba8551,tea=0x74422e;
const rust=0xbb542e;
function build(parent,batch,finish='WOOD',moving=false){
 const group=batch.build();
 for(const mesh of group.children){
  mesh.userData.finish=mesh.material.metalness>.4?'METAL':finish;
  mesh.userData.skipDensity=moving;
 }
 parent.add(group);
 return group;
}

// The perimeter folds up as the trestle. Both leaves share one axis at
// their top edges, so the far edge stays level throughout the unfolding.
function foldaway(group){
 const base=props('Рама у изголовья');
 const h=TABLE.mountTop-.36;
 base.part('stock',tea,0,.36+h/2,-.614,.792,h,.013);
 for(const side of [-1,1]){
  base.part('stock',ink,side*.389,.36+h/2,-.575,.02,h,.08);
  base.part('rivet',brass,side*.381,TABLE.axisY,TABLE.axisZ,.009,.025,.009,0,0,pi/2,'metal');
 }
 base.part('stem',brass,0,TABLE.mountTop-.01,-.579,.788,.012,.075,0,0,0,'metal');
 build(group,base);
 const pivot=new T.Group(),arm=new T.Group(),trestle=new T.Group();
 pivot.name='Стол из стены';arm.name='Вторая створка';trestle.name='Складная опора';
 pivot.position.set(0,TABLE.axisY,TABLE.axisZ);arm.position.set(0,.012,TABLE.leaf);
 trestle.position.set(0,-TABLE.drop,TABLE.legZ);
 group.add(pivot);pivot.add(arm);arm.add(trestle);
 for(const next of [false,true]){
  const batch=props(next?'Консоль':'Пристенная створка'),h=next?-.012:0;
  batch.part('stock',elm,0,h,TABLE.leaf/2,TABLE.width,.023,TABLE.leaf-TABLE.gap);
  // Narrow butterfly keys and a dark inlay trace the grain across the fold.
  for(const s of [-1,1]){
   batch.part('stem',tea,s*.361,h+.0116,.216,.004,.0006,.415);
   for(const k of [-1,1])batch.part('stem',ink,.181*s+k*.009,h+.0118,next?.073:.359,.019,.0006,.012,0,k*.16);
   batch.part('rivet',brass,s*(next?.265:.305),.012+(next?-.012:0),next?0:.432,.004,.036,.004,0,0,pi/2,'metal');
  }
  build(next?arm:pivot,batch,'WOOD',true);
 }
 // The end frame is longer than a leaf. The lower U retracts inside
 // two hollow sleeves before the leaves lift, including the foot rail.
 const hinges=props('Петли опоры'),join=props('Направляющие опоры'),feet=props('Выдвижная опора');
 const sleeve=.354,depth=TABLE.legDepth;
 for(const s of [-1,1]){
  const x=s*TABLE.legX;
  for(const edge of [-1,1]){
   hinges.part('stock',ink,x+edge*.021,-.0325,TABLE.legZ,.006,.018,.02,0,0,0,'metal');
   join.part('stem',tea,x+edge*.0155,-sleeve/2,0,.003,sleeve,depth,0,0,0,'metal');
   join.part('stem',tea,x,-sleeve/2,edge*(depth-.002)/2,.028,sleeve,.002,0,0,0,'metal');
  }
  join.part('rivet',brass,x,0,0,.006,.05,.006,0,0,pi/2,'metal');
  feet.part('stock',ink,x,.179,0,.023,.318,.010,0,0,0,'metal');
 }
 feet.part('stock',ink,0,.01,0,.716,.020,.014,0,0,0,'metal');
 feet.part('stem',brass,0,.01,.0075,.158,.011,.001,0,0,0,'metal');
 build(arm,hinges,'METAL',true);
 build(trestle,join,'METAL',true);
 const slider=build(trestle,feet,'METAL',true);
 // A pair of friction pins tips the mirror towards the seated eye.
 // The lower edge returns flush under the tabletop as it swings down.
 const frame=new T.Group();
 frame.name='Поворотное зеркало';frame.position.set(0,-.017,.383);
 pivot.add(frame);
 const glass=new T.Mesh(component('stock',.607,.003,.34,.001),
  new T.MeshStandardMaterial({color:0xbcb8a9,metalness:.96,roughness:.093}));
 glass.name='Зеркало стола';glass.position.set(0,0,-.17);
 glass.userData.polished=true;glass.userData.skipDensity=true;frame.add(glass);
 const rim=props('Окантовка зеркала'),pivots=props('Фрикционные оси');
 for(const s of [-1,1]){
  rim.part('stem',tea,s*.308,0,-.17,.009,.009,.358);
  rim.part('stem',tea,0,0,-.17+s*.1745,.607,.009,.009);
  pivots.part('stock',ink,s*.325,-.016,.383,.017,.009,.036,0,0,0,'metal');
  pivots.part('rivet',brass,s*.322,-.017,.383,.005,.028,.005,0,0,pi/2,'metal');
  rim.part('stem',brass,0,-.0048,-.17+s*.1745,.607,.0009,.0015,0,0,0,'metal');
 }
 build(frame,rim,'WOOD',true);
 build(pivot,pivots,'METAL',true);
 return {pivot,arm,trestle,slider,frame};
}

// The two rectangular steel frames nest around a common pin. The
// shorter inner frame has its own opening angle so that both upper
// rails touch the same crate and both lower rails land on the deck.
function stoolStand(parent,{x,d,rise,radius},index){
 const stand=new T.Group(),r=CELL.folded/2,half=rise/2-r;
 const day=[x,BASE.top+rise/2,-d];
 // The centre cassette takes the unpadded crate and BOTH flat stands.
 const night=[0,BASE.bottom+.001+CELL.height+.001+r+index*(CELL.folded+.001),BASE.z];
 stand.name='Опора табурета '+(index+1);
 stand.userData.cellPose={day,night};stand.position.fromArray(day);
 for(const inner of [false,true]){
  const rail=props(inner?'Внутренняя рамка':'Наружная рамка');
  const span=radius*.58-(inner?.032:0),width=radius*.53-(inner?.021:0);
  const length=Math.hypot(span,half),angle=Math.atan2(half,span)*(inner?-1:1);
  for(const s of [-1,1]){
   rail.part('stock',ink,0,0,s*width,2*length,.014,.014,0,0,0,'metal');
   rail.part('rivet',tea,s*length,0,0,r,2*width+.014,r,pi/2,0,0,'metal');
   if(!inner)rail.part('rivet',brass,0,0,s*(width-.01),r,.042,r,pi/2,0,0,'metal');
  }
  const frame=build(stand,rail,'METAL',true);
  frame.rotation.z=frame.userData.stoolAngle=angle;
 }
 parent.add(stand);
}

// The same skeletal boxes turn into transport cases at night.
// Front faces have a recessed rope pull. No drawer can be counted
// as empty storage while the seats occupy the bays.
function bases(group,plan){
 const {width}=plan.best.sofa,{pitch,radius,cells}=podiumUnits(width,plan.seed);
 const frame=props('Три кассеты'),pulls=props('Ручки кассет');
 const {top,skin,depth,bottom,z}=BASE,web=top-skin-bottom,w=pitch-BASE.gap;
 const panels=basePanels(width);
 for(const [i,base] of panels.entries()){
  const {x,side,cut,run}=base;
  // Only the two exposed tips are cut. Each web still lands on the
  // lower panel and both ends of a centre section reach the next lid.
  for(const [lo,hi,color] of [[0,bottom,0x60432f],[top-skin,top,[0xd3ac78,0xe3c491,0xcca573][i]]]){
   const slab=new T.Mesh(cassettePanel(base,([u,d])=>[u,-d],lo,hi),
    new T.MeshStandardMaterial({color,roughness:.72}));
   slab.castShadow=slab.receiveShadow=true;slab.name=lo?'Крышка кассеты':'Дно кассеты';
   slab.userData.finish='WOOD';group.add(slab);
  }
  for(const s of [-1,1]){
   const missing=s===side?run:0;
   frame.part('stem',elm,x+s*(w-skin)/2,bottom+web/2,z-missing/2,skin,web,depth-missing);
   const shift=s>0?cut:0;
   frame.part('stem',i===1?0xaa744b:0xc58a5b,x-side*shift/2,bottom+web/2,z+s*(depth-skin)/2,w-2*skin-shift,web,skin);
   for(const a of [-1,1]){
    const trim=a>0&&s===side?cut:0;
    frame.part('rivet',ink,x+s*(w/2-.034-trim),top-.0015,z+a*(depth/2-.036),.004,.004,.004,0,0,0,'metal');
   }
  }
  if(cut){
   const angle=Math.atan2(run,cut)*side,length=Math.hypot(run,cut);
   frame.part('stem',0xaa7248,x+side*(w-cut)/2-Math.sin(angle)*skin/2,bottom+web/2,
    z+(depth-run)/2-Math.cos(angle)*skin/2,length,web,skin,0,angle);
  }
  frame.part('stem',ink,x,top-.021,z+depth/2,.132,.007,.002);
  // Lay-flat pulls stay within the same eight millimetres as the rim.
  const lip=z+depth/2;
  for(const s of [-1,1]){
   pulls.part('stem',ink,x+s*.049,.101,lip+.0016,.02,.033,.003);
   pulls.part('rivet',brass,x+s*.049,.106,lip+.004,.004,.002,.004,pi/2,0,0,'metal');
   pulls.part('stem',rust,x+s*.043,.081,lip+.0045,.014,.033,.003,0,0,-s*.43);
  }
  pulls.part('stock',rust,x,.066,lip+.006,.081,.014,.003);
 }
 build(group,frame);build(group,pulls,'FABRIC');
 const seating=new T.Group();seating.name='Ступени из сот';
 let slot=0;
 for(const [index,cell] of cells.entries()){
  const {x,d,count,rise,side}=cell;
  stoolStand(group,cell,index);
  for(let i=0;i<count;i++){
   const lift=new T.Group();
   const body=props('Шестигранная секция'),loop=props('Стропа');
   const {height:h,board:b}=CELL,R=radius,A=R*Math.sqrt(3)/2;
   for(const y of [b/2,h-b/2])body.part('floret',y<b?0x885738:0xd9b078,0,y,0,R,b,R);
   for(let j=0;j<6;j++){
    const a=pi*j/3,reach=A-b/2;
    body.at(reach*Math.sin(a),0,reach*Math.cos(a),a,()=>{
     body.part('stem',j%3===0?0xc28954:0xcc9b65,0,h/2,0,R-2*b/Math.sqrt(3)-.002,h-2*b,b);
     if(j%3!==0)return;
     // A short folded webbing handle returns around two small fixings.
     for(const s of [-1,1]){
      loop.part('stem',rust,s*.054,h*.514,.009,.021,.055,.006);
      loop.part('rivet',ink,s*.054,h*.615,.013,.004,.003,.004,pi/2,0,0,'metal');
     }
     loop.part('stock',rust,0,h*.319,.015,.122,.019,.012);
     for(const s of [-1,1])body.part('rivet',tea,s*(R/2-.047),h-.0015,-.017,.004,.003,.004);
    });
   }
   build(lift,body);build(lift,loop,'FABRIC');
   if(i===count-1){
    const c=props('Съёмная подушка'),r=R-.009;
    c.part('seatPad',0x40382e,0,h+.004,0,r,.008,r);
    c.part('seatPad',count===2?0x365764:0xb96340,0,h+.008+(CELL.pad-.008)/2,0,r,CELL.pad-.008,r);
    c.part('stem',0xf3cb85,r*.27,h+.015,r*.868,.049,.015,.004);
    build(lift,c,'FABRIC');
   }
   const day=[x,top+rise+h*i,-d],night=[i===count-1?side*pitch:0,bottom+.001,z];
   lift.name='Сота '+(++slot);lift.position.fromArray(day);
   lift.userData.cellPose={day,night};
   seating.add(lift);
  }
 }
 seating.traverse(o=>o.userData.skipDensity=true);
 group.add(seating);
}

// Flat folded arm and a clipped diffuse light. The actual source, its
// return across the cover and both hinges stay inside the reserved hook.
function taskLamp(group,side){
 // Keep the shade behind the raised seat, outside the seated head space.
 const kit=props('Поворотный светильник'),x=side*.588,y=1.148,z=-.459;
 const part=kit.part;
 part('stem',ink,side*.387,(1.296+TABLE.mountTop)/2,-.567,.022,1.296-TABLE.mountTop,.028,0,0,0,'metal');
 part('stock',ink,side*.487,1.307,-.567,.224,.022,.028,0,0,0,'metal');
 part('rivet',brass,side*.388,1.308,-.567,.017,.041,.017,pi/2,0,0,'metal');
 part('stock',ink,x,1.306,(z-.567)/2,.023,.02,z+.578,0,0,0,'metal');
 part('rivet',brass,x,1.249,z,.014,.134,.014,0,0,0,'metal');
 part('floret',ink,x,y+.027,z,.142,.043,.142,0,0,0,'metal');
 part('floret',0xd0904d,x,y+.003,z,.134,.008,.134);
 part('floret',0xffefcf,x,y-.007,z,.122,.018,.122,0,0,0,'glow');
 for(const s of [-1,1])part('rivet',rust,x+s*.086,y+.049,z,.006,.003,.006);
 const lamp=build(group,kit);
 for(const o of lamp.children)if(o.material.emissiveIntensity>1)o.material.emissiveIntensity=.94;
 return [x,y-.025,z];
}

export function podium(group,plan){
 const root=group.parent??group,q=plan.best.podium;
 const study=sofaReturn(group,plan,{podium:true});
 bases(group,plan);
 const drive=foldaway(group);
 const place=study&&trayRest(plan,study);
 if(place)group.add(flaskTray(place));
 drives.set(root,drive);setTable(root,0);
 return taskLamp(group,q.light);
}

export function setTable(root,t){
 const drive=drives.get(root);
 if(!drive)return;
 const {pivot,arm,trestle,slider,frame}=drive;
 const tilt=T.MathUtils.clamp(1-t/.28,0,1);
 frame.rotation.x=-.257*tilt*tilt*(3-2*tilt);
 const angle=(1-T.MathUtils.clamp(t/.78,0,1))*pi/2;
 const extension=T.MathUtils.clamp((t-.78)/.22,0,1);
 slider.position.y=-T.MathUtils.lerp(TABLE.folded,TABLE.top-TABLE.drop-BASE.top,extension);
 pivot.rotation.x=-angle;
 arm.rotation.x=angle*2;
 trestle.rotation.x=angle;
}
