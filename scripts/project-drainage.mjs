import {projectOutlet} from './project-outlet.mjs';
import {chart,project,ink,dark,grey,paper,hatch,focus,weight} from './project-ink.mjs';
import {oval} from './project-plan-geometry.mjs';

// The plan stops at the building perimeter. These two symbols intentionally
// have no position in the site coordinate system. They are alternatives.
function outside(pen){
 // Both alternatives share one line weight and ground level. Only the
 // public sewer continues past the chamber. The tank has no outlet.
 const line=(p,kind='site-detail')=>pen.line(p,weight.outline,dark,kind);
 const box=(x,y,w,h,kind='site-detail',fill=paper)=>
  pen.polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],weight.outline,dark,fill,kind);
 for(const x of [250,750])line([[x-181,762],[x+181,762]],'site-grade');
 pen.part('sewer',()=>{
  box(169,762,162,128,'sewer');
  box(155,749,190,13,'lid');
  for(const y of [783,802,821])line([[169,y],[193,y]]);
  box(77,842,346,21,'outside-pipe');
  for(const x of [126,374])line([[x,842],[x,863]],'pipe-joint');
  pen.text([250,933],['Подключение к сети','Public sewer'],'center',true,424,
   ['В канализацию','Public sewer']);
  pen.text([250,968],['Уточнить место подключения','Confirm the connection point'],'center',false,428);
 });
 pen.part('tank',()=>{
  box(691,762,71,34,'access');
  box(678,749,97,13,'lid');
  box(827,736,15,60,'vent');
  box(817,724,35,12,'vent-hat');
  box(581,807,62,21,'outside-pipe');
  box(643,790,228,100,'tank');
  box(643,845,228,45,'tank-fill');
  for(const x of [681,833])line([[x,790],[x,890]],'rib-band');
  pen.text([750,933],['Накопитель на участке','Outdoor holding tank'],'center',true,438,
   ['В накопитель','Holding tank']);
  pen.text([750,968],['Вентиляция и подъезд для откачки','Ventilation and tanker access'],'center',false,438,
   ['Оставить подъезд для откачки','Allow access for the tanker']);
 });
}

export function wasteSheet(source,data){
 if(!source.stats.hasLayout)return null;
 const q=projectOutlet(source,data);
 if(!q||!q.floor.length)return null;
 const ok=!q.issues.length;
 const pen=chart('wastewater',['Стоки','Drainage'],ok?[
  'Точки спуска проверены по плану опор и лаг. Диаметр проходок, уклон, глубину и место на участке рассчитывают отдельно.',
  'Drop points checked against supports and joists in plan. Size penetrations, fall, depth and the site connection separately.'
 ]:[
  'Показаны приборы. Для общего выпуска не подтверждён свободный путь. Нужна проверка на месте.',
  'Fixtures only. No clear shared route has been confirmed. A site check is needed.'
 ]);
 pen.web(['Стоки','Drainage'],ok?[
  'Сливы унитаза и раковины можно объединить под полом. От края дома стоки пойдут в канализацию или в герметичный накопитель на участке. Уклон и место подключения уточняют отдельно.',
  'The toilet and basin drains can meet below the floor. From the house edge they lead to a sewer or a sealed outdoor tank. Check the slope and connection point separately.'
 ]:[
  'Пока показаны только унитаз и раковина. Для общей трубы не найден свободный путь. До выбора места подключения нужно проверить основание.',
  'Only the toilet and basin positions are shown. No clear shared route was found. Check the base before locating the connection.'
 ],{branch:{...focus.line,w:weight.outline},'wc-outlet':{...focus.line,w:weight.route},'wc-drop':focus.line,
  'drain-dot':focus.solid,'drain-ring':focus.line,'outside-pipe':focus.edge,'tank-fill':focus.tint},[
  [['Сливы','Drains'],['Унитаз и раковина','Toilet and basin'],'drains'],
  ...ok?[[['Выход из дома','Drain exit'],['У края пола','At the floor edge'],'exit']]:[],
  [['Канализация','Public sewer'],['Общая сеть','Shared network'],'sewer'],
  [['Накопитель','Holding tank'],['На участке','On site'],'tank']
 ]);
 pen.links({branch:'drains','wc-drop':'drains','wc-outlet':'exit','drain-dot':'drains','drain-ring':'drains'});
 const {at,scale}=project(q.floor,[209,49,582,582]);
 const floor=q.floor.map(at),pool=source.plan.best.pool;
 pen.polygon(floor,weight.outline,dark,paper,'floor');
 // A second fine stroke picks out the floor, without implying wall thickness.
 pen.polygon(floor.map(([x,y])=>[500+(x-500)*.978,340+(y-340)*.978]),1,ink,null);
 if(pool?.sunken){
  const cut=pool.outer.map(p=>at(source.plan.shell.world(...p)));
  pen.polygon(cut,2.1,grey,paper,'pool-cut');
  hatch(cut,pen,11,.74,grey,.8);
 }
 const c=source.plan.best,family=c.familyBath;
 const wet=family?[family.hallShape,...family.wings.map(wing=>wing.shape)]:
  [c.publicWC?.builtInShape??c.publicWC?.shape??c.bathShape];
 for(const footprint of wet.filter(Boolean)){
  const zone=footprint.map(p=>at(source.plan.shell.world(...p)));
  pen.polygon(zone,1.8,grey,paper,'washroom');
  hatch(zone,pen,9,.71,grey,.71);
 }
 for(const s of q.supports){
  const a=at([s.x,s.z]),r=Math.max(4,s.radius*scale);
  pen.polygon(oval(a,r,r,20),1.7,ink,paper,'support');
  pen.dotAt(a,1.8);
 }
 if(ok){
  for(const [path,width,kind] of [[q.branch,3.6,'branch'],[q.route,6.1,'wc-outlet']]){
   pen.line(path.map(at),width+4.4,paper);
   pen.line(path.map(at),width,ink,kind);
  }
  pen.dotAt(at(q.branch.at(-1)),4.8,dark,dark,'drain-dot');
  pen.line([at(q.wc),at(q.drop)],2.2,ink,'wc-drop');
  pen.dotAt(at(q.drop),5.4,dark,paper,'drain-ring');
  pen.dotAt(at(q.drop),2.6,dark,dark,'drain-dot');
 }
 // Place the leader on the side nearest each fixture and put the
 // perimeter outlet below both. The labels stay clear of long spans.
 const wc={p:at(ok?q.drop:q.wc),title:['Унитаз','Toilet'],name:ok?['Под пол у стены','Drop by the wall']:['Центр чаши','Pan centre']};
 const sink={p:at(q.basin),title:['Раковина','Basin'],name:['Слив под чашей','Drain below basin']};
 const left=wc.p[0]<sink.p[0]?wc:sink,right=left===wc?sink:wc;
 const columns=[[left],[right]];
 if(ok){
  const p=at(q.exit);
  columns[+(p[0]>=500)].push({p,title:['Из дома','Drain exit'],name:['У края пола','At the floor edge'],outlet:true});
 }
 // Separate both annotation lines as a unit. Near the upper and lower
 // perimeter the closest mount and its outlet share very little height.
 for(const [side,points] of columns.entries()){
  points.sort((a,b)=>a.p[1]-b.p[1]);
  const ys=points.map(({p})=>Math.max(76,Math.min(604,p[1])));
  if(ys.length===2&&ys[1]-ys[0]<126){
   const centre=Math.max(139,Math.min(541,(ys[0]+ys[1])/2));
   ys[0]=centre-63;ys[1]=centre+63;
  }
  for(const [i,point] of points.entries()){
   pen.part(point.outlet?'exit':'drains',()=>{
    pen.tag(ys[i],side,point.title,point.name,point.p,{highlight:true});
    pen.dotAt(point.p,point.outlet?6:8,dark,point.outlet?dark:paper,point.outlet?'drain-dot':'drain-ring');
    if(!point.outlet)pen.dotAt(point.p,3,dark,dark,'drain-dot');
    if(ok&&point===wc)pen.dotAt(at(q.wc),3.2,dark,dark,'drain-dot');
   });
  }
 }
 pen.text([500,676],ok?['Общая труба под полом','Shared drain below the floor']:
  ['Трассу нужно уточнить','Route to be checked'],'center',true,790,ok?['Куда отвести стоки','Where wastewater can go']:undefined);
 outside(pen);
 return pen.sheet;
}
