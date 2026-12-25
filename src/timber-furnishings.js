// Nominal sizes in metres. Only the living level receives this layout.
export function furnishLookout({height:h,study},b){
 const block=(x,z,w,d,lo,hi,kind,name)=>b.beam(
  [x-w/2,h+(lo+hi)/2,z],[x+w/2,h+(lo+hi)/2,z],d,hi-lo,kind,name).interior=true;
 const beds=[];
 function bed(z,width,pillows){
  const x=-3.025;
  beds.push([width,2]);
  block(x,z,1.76,width-.2,0,.18,'dark','Цоколь кровати');
  block(x,z,2.035,width+.04,.18,.27,'furniture','Основание кровати');
  block(x,z,2,width,.27,.46,'linen',pillows===2?'Двуспальный матрас':'Односпальный матрас');
  block(x+.64,z,.72,width,.46,.49,'fabric','Покрывало');
  for(let i=0;i<pillows;i++){
   const offset=width*((i+.5)/pillows-.5);
   block(x-.73,z+offset,.4,.62,.46,.56,'linen','Подушка');
  }
 }
 bed(-2.11,1.5,2);
 if(study){
  // Leave the rear edge clear of the wall lining and the foot of the plinth.
  const deskX=-3.725;
  block(deskX,.53,.62,1.88,.71,.76,'furniture','Бюро у окна');
  for(const z of [-.3,1.36])block(deskX,z,.56,.06,0,.71,'furniture','Опора бюро');
  block(-3.14,.53,.48,.48,0,.44,'linen','Кресло кабинета');
  block(-2.95,.53,.1,.48,.44,.88,'fabric','Спинка кресла');
  block(-2.95,1.63,1.36,.32,0,.81,'furniture','Тумба для бумаг');
 }else{
  bed(-.223,.82,1);
  bed(1.465,.82,1);
 }

 // The glazed corner is clear of the last seat. The sofa faces the garden.
 const sx=-2.51;
 block(sx,2.46,1.84,.6,0,.17,'dark','Цоколь дивана');
 block(sx,2.46,2.1,.78,.17,.26,'furniture','Рама дивана');
 block(sx,2.15,2.1,.16,.26,.81,'fabric','Спинка дивана');
 for(const x of [sx-.502,sx+.502])block(x,2.54,.99,.62,.26,.45,'fabric','Сиденье дивана');

 // Guests can reach the bathroom along the common corridor without
 // passing through either sleeping room. Keep the cross aisle clear.
 const tx=.48,tz=2.49;
 block(tx,tz,1.36,.74,.71,.76,'furniture','Стол на четверых');
 for(const side of [-1,1]){
  block(tx+side*.58,tz,.075,.62,0,.71,'furniture','Опора стола');
  for(const x of [tx-.334,tx+.334]){
   const z=tz+side*.62;
   for(const i of [-1,1])for(const j of [-1,1])
    block(x+i*.168,z+j*.168,.045,.045,0,.41,'furniture','Нога стула');
   block(x,z,.42,.42,.41,.46,'linen','Сиденье стула');
   block(x,z+side*.19,.42,.04,.46,.81,'furniture','Спинка стула');
  }
 }
 // A compact counter backs onto the service wall. The desk stands beside
 // the side light, outside the clear metre from the stairs to the window.
 block(.425,-.82,1.43,.5,0,.1,'dark','Цоколь кухни');
 block(.425,-.82,1.46,.53,.1,.863,'wall','Кухонный модуль');
 block(.425,-.82,1.48,.57,.863,.901,'furniture','Столешница');
 block(.065,-.82,.46,.38,.901,.913,'steel','Мойка');
 block(3.79,1.52,.484,1.4,.709,.755,'furniture','Стол у окна');
 for(const z of [.927,2.113])block(3.79,z,.422,.056,0,.709,'furniture','Опора стола у окна');
 return {beds,sleepingPlaces:study?2:4,tableSeats:4,tableSize:[1.36,.74],sofaSize:[2.1,.78],
  footClearance:3.025-2.035/2-1.30,twinAisle:study?null:1.465+.223-.86};
}
