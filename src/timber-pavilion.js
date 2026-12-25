// The entrance is on +Z. Both groups leave the centreline free, all the
// way from the threshold to the cross aisle or to the far side of the tea
// tables. These are counts of modelled seats, not an occupancy rating.
export const pavilionNames={music:'Музыкальный зал',tea:'Чайная',empty:'Без мебели'};

export function furnishPavilion({levels,config},b){
 const y=levels.floor,mode=config.interior,music=mode==='music';
 const box=(x,z,w,d,lo,hi,kind,name)=>{
  const at=t=>[x+t*w,y+(lo+hi)/2,z];
  b.beam(at(-.5),at(.5),d,hi-lo,kind,name).interior=true;
 };
 const post=(x,z,w,top)=>box(x,z,w,w,0,top,'furniture','Ножка');
 const zones=[];
 function zone(key,x,z,w,d){zones.push({key,x,y,z,w,d})}
 function chair(x,z,back){
  box(x,z,.44,.416,.408,.458,'linen','Сиденье посетителя');
  box(x,z+back*.19,.432,.042,.641,.81,'fabric','Спинка стула');
  for(const s of [-1,1]){
   for(const a of [-1,1])post(x+s*.17,z+.157*a,.035,.408);
   box(x+s*.17,z+back*.19,.03,.032,.458,.641,'furniture','Стойка спинки');
  }
 }
 function path(name,x,z,u,v,width){
  levels.openings.push({name,from:[x,y,z],to:[u,y,v],width,height:2.1});
 }
 if(music){
  zone('Инструмент',0,-1.69,2.77,1.48);
  box(0,-1.31,1.25,.408,.68,.765,'dark','Электропиано');
  for(const side of [-1,1]){
   box(side*.536,-1.31,.044,.366,0,.68,'furniture','Опора инструмента');
   const x=side*1.17;
   box(x,-1.31,.34,.34,0,.044,'furniture','Основание акустики');
   box(x,-1.31,.082,.08,.044,.782,'furniture','Стойка акустики');
   box(x,-1.31,.27,.25,.782,1.19,'dark','Акустика');
   zone(side<0?'Места слева':'Места справа',side*1.23,.8,1.205,2.06);
   for(const z of [.24,1.36])for(const x of [.9,1.56])chair(side*x,z,1);
  }
  box(0,-2,.54,.32,.412,.47,'linen','Банкетка музыканта');
  for(const s of [-1,1])for(const t of [-1,1])post(s*.209,-2+t*.112,.042,.412);
  path('Центральный проход',0,0,0,-.55,1.04);
  path('Перед первым рядом',-2,-.54,2,-.54,.94);
 }else{
  for(const side of [-1,1]){
   const x=side*1.54;
   zone(side<0?'Левый стол':'Правый стол',x,0,1.66,2.32);
   box(x,0,1.48,.84,.708,.752,'furniture','Общий чайный стол');
   for(const s of [-1,1])for(const t of [-1,1]){
    post(x+.642*s,t*.325,.056,.708);
    chair(x+.37*s,t*.74,t);
   }
  }
  path('Между чайными столами',0,0,0,-2.16,1.24);
 }
 const added=music?['электропиано','банкетка музыканта','две колонки','8 мест для слушателей']:
  ['два общих стола','8 мест для посетителей'];
 return {...zones[0],mode,style:config.style,added,seats:8,performers:music?1:0,missingItems:[],zones,pavilion:true};
}

// Small turned and bevelled Sculta components use the same local datum
// as the instrument and tabletops above.
export function pavilionDetails(room,part,at,linen,accent){
 const dark=0x20292d;
 if(room.mode==='music'){
  at(0,room.y,-1.31,0,()=>{
   // 88 keys, starting on A. The 23 mm pitch fits a 1250 mm case.
   for(let i=0;i<52;i++){
    const x=(i-25.5)*.023;
    part('stock',0xf3efe4,x,.774,-.084,.0218,.018,.186);
    if(i<51&&![1,5].includes(i%7))part('stem',dark,x+.0115,.79,-.046,.0125,.014,.106);
   }
   part('stock',dark,0,.772,.095,1.15,.014,.15);
   for(const side of [-1,1])for(const [h,d] of [[.915,.174],[1.095,.079]]){
    part('barrel',dark,side*1.17,h,.133,d,.016,d,Math.PI/2);
    part('barrel',0x46525b,side*1.17,h,.144,d*.73,.006,d*.73,Math.PI/2);
   }
  });
 }else for(const {x,y,z} of room.zones)at(x,y,z,0,()=>{
  part('stock',0x936749,0,.761,0,.43,.018,.204);
  part('bathPitcher',accent,0,.868,0,.082,.196,.082);
  for(const s of [-1,1])for(const t of [-1,1]){
   const u=s*.37,v=t*.231;
   part('table',linen,u,.761,v,.168,.018,.168);
   part('tumbler',s*t>0?accent:linen,u,.816,v,.092,.092,.092);
   part('table',0x74431e,u,.852,v,.079,.002,.079);
  }
 });
}
