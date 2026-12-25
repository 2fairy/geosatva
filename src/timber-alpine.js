import {porch} from './timber-porch.js';

// Repeated A frames. The glazed gables and the side dormer are generated
// from the very same pitch lines as the cut roofing sheets.
export function buildAlpine({diameter,length,height,profile},b){
 const floor=.34, supportTop=.13, r=diameter/2, z=length/2;
 const knee=profile==='radial'?0:.94, dormer=profile==='bay';
 const eave=floor+knee, apex=floor+height, rise=height-knee;
 const at=y=>r*(apex-y)/rise;
 const lintel=floor+2.34, door=.65;
 const bays=2*Math.ceil(length/2.2), pitch=length/bays;
 const start= -pitch,end=pitch, cutoff=floor+2.86, outside=r+.87;
 const up=[0,1,0];
 const panel=(p,k,name,n,options)=>b.panel(p,k,name,{normal:n,...options});
 function frame(p,k,name,n,width=.09,depth=.15){
  const face=panel(p,k,name,n);
  for(const [i,a] of p.entries()){
   const d=p[(i+1)%p.length];
   if(a[1]===floor&&d[1]===floor)continue;
   if(dormer&&Math.abs(Math.abs(a[2])-pitch)<1e-6&&Math.abs(a[2]-d[2])<1e-6&&
    Math.max(a[0],d[0])>0&&Math.max(a[1],d[1])===apex&&Math.min(a[1],d[1])===eave){
    const split=[at(cutoff),cutoff,a[2]];
    b.edge(a,split,face.n,'wood','Рама ската',width,depth);
    b.edge(split,d,face.n,'wood','Рама ската',width,depth);
   }else b.edge(a,d,face.n,'wood','Рама ската',width,depth);
  }
 }
 const deck=(a,d,lo,hi)=>panel([[a,floor,lo],[a,floor,hi],[d,floor,hi],[d,floor,lo]],'floor','Настил зала',up);
 deck(-r,r,-z,z);
 for(let i=0;i<=bays;i++){
  const t=-z+i*pitch;
  b.beam([-r,.215,t],[r,.215,t],.105,.17,'base','Затяжка рамы');
  if(i%2===0)for(const x of [-r+.13,0,r-.13])b.beam([x,0,t],[x,supportTop,t],.15,.15,'steel','Пятка рамы');
  if(i===bays)break;
  const u=t+pitch;
  for(const s of [-1,1]){
   const cut=dormer&&s>0&&Math.abs((t+u)/2)<pitch;
   const low=cut?cutoff:eave,x=s*at(low),normal=[s*rise,r,0];
   b.beam([s*(r-.06),.215,t+.0525],[s*(r-.06),.215,u-.0525],.12,.17,'base','Обвязка настила');
   frame([[x,low,t],[x,low,u],[0,apex,u],[0,apex,t]],'metal','Фальц ската',normal);
   if(knee&&!cut){
    frame([[x,floor,t],[x,floor,u],[x,low,u],[x,low,t]],'siding','Короткая стенка',[s,0,0]);
   }
   if(cut){
    frame([[x,low,t],[outside,lintel,t],[outside,lintel,u],[x,low,u]],'metal','Кровля выноса',[low-lintel,outside-x,0]);
    frame([[outside,floor,t],[outside,floor,u],[outside,lintel,u],[outside,lintel,t]],'glass','Боковая панорама',[1,0,0]);
   }
  }
 }
 if(dormer){
  deck(r,outside,start,end);
  for(const t of [start,0,end]){
   b.beam([r,.215,t],[outside,.215,t],.105,.17,'base','Опора выноса');
   b.beam([outside-.1,0,t],[outside-.1,supportTop,t],.13,.13,'steel','Пятка выноса');
  }
  for(const t of [start,end]){
   const p=[[r,floor,t],[outside,floor,t],[outside,lintel,t],[at(cutoff),cutoff,t],[r,eave,t]];
   panel(p,'siding','Щека бокового выноса',[0,0,Math.sign(t)]);
   b.edge(p[2],p[3],[0,0,Math.sign(t)]);
   b.edge(p[3],p[4],[rise,r,0],'wood','Рама выноса',.09,.15);
  }
 }
 for(const s of [-1,1]){
  const t=s*z, f=[0,0,s],lowWidth=at(lintel),mid=lintel+.59, tip=at(mid);
  const atFace=(x,y)=>[x,y,t];
  const front=(p,k,name)=>panel(p.map(([x,y])=>atFace(x,y)),k,name,f);
  const bar=(a,d,name='Переплёт фронтона')=>b.beam([a[0],a[1],t-s*.20],[d[0],d[1],t-s*.20],.067,.084,'dark',name,f);
  for(const u of [-1,1]){
   const x=u*lowWidth;
   front([[u*door,floor],[x,floor],[x,lintel],[u*door,lintel]],s>0?'glass':'siding','Боковая грань фронтона');
   front([[x,floor],[u*r,floor],...(knee?[[u*r,eave]]:[]),[x,lintel]],'siding','Щит за хранением');
   front([[0,lintel],[x,lintel],[u*tip,mid],[0,mid]],'glass','Фрамуга');
   front([[0,mid],[u*tip,mid],[0,apex]],'glass','Верхний свет');
   bar([u*door,floor],[u*door,lintel],'Стойка портала');
   bar([x,floor],[x,lintel]);
   // Deep triangular eaves keep the light facade in shadow.
   const over=s>0?.68:.22, ext=t+s*over;
   panel([[u*r,eave,t],[0,apex,t],[0,apex,ext],[u*r,eave,ext]],'metal','Свес фронтона',[u*rise,r,0]);
   panel([[u*r,eave,ext],[0,apex,ext],[0,apex-.23,ext],[u*(r-.23*r/rise),eave,ext]],
    'trim','Торец крайней рамы',f,{thickness:.105});
   if(s>0)panel([[u*door,floor,t],[u*door,floor,t-.16],[u*door,lintel,t-.16],[u*door,lintel,t]],
    'trim','Откос входа',[-u,0,0],{thickness:.045});
  }
  if(s<0)front([[-door,floor],[door,floor],[door,lintel],[-door,lintel]],'siding','Задняя стенка');
  bar([-lowWidth,lintel],[lowWidth,lintel],'Перемычка');
  bar([-tip,mid],[tip,mid]);
  bar([0,lintel+.034],[0,mid-.034]);
  bar([0,mid+.034],[0,apex-.32]);
 }
 porch(b,0,z+.055,floor,2.38);
 // The inner face of a 150 mm rafter makes a smaller standing strip
 // than the roof plane. Keep the route beside the actual bed inside it.
 const standingHalf=at(floor+2)-.15*Math.hypot(1,r/rise);
 const cabinet=Math.min(r-.20,at(floor+.59)-.23);
 for(const side of [-1,1])for(let i=0;i<bays;i++){
  const t=-z+(i+.5)*pitch;
  if(side>0&&dormer&&Math.abs(t)<pitch)continue;
  const x=side*(cabinet-.22);
  // End cabinets stop at the finished gables, not at the outside sheet.
  const start=t-pitch/2+.008+(i===0?.157:0),end=t+pitch/2-.008-(i===bays-1?.157:0);
  b.beam([x,floor+.24,start],[x,floor+.24,end],.44,.48,'furniture','Низкое хранение');
 }
 const head=-z+.34,foot=head+2.06, cx=-.58;
 b.beam([cx,floor+.105,head],[cx,floor+.105,foot],1.53,.21,'furniture','Основание кровати');
 b.beam([cx,floor+.325,head+.02],[cx,floor+.325,foot-.02],1.49,.23,'linen','Матрас');
 for(const s of [-1,1])b.beam([cx+s*.355,floor+.5,head+.095],[cx+s*.355,floor+.5,head+.45],.61,.12,'fabric','Подушка');
 const passage=Math.min(.99,standingHalf-.29);
 return {floor,threshold:floor,supportTop,standingWidth:2*standingHalf,knee,bedPassage:passage,
  plan:diameter*length+(dormer?(outside-r)*pitch*2:0),
  openings:[{name:'Вход',from:[0,floor,z+.8],to:[0,floor,z-1],width:1.04,height:2.1},
   {name:'Вдоль кровати',from:[.28+passage/2,floor,foot+.4],to:[.28+passage/2,floor,head+.15],width:passage,height:2}]};
}
