import {projectOutlet} from './project-outlet.mjs';
import {chart,project,ink,dark,grey,paper,hatch} from './project-ink.mjs';
import {oval} from './project-plan-geometry.mjs';

// The plan stops at the building perimeter. These two symbols intentionally
// have no position in the site coordinate system. They are alternatives.
function outside(pen){
 const box=(x,y,w,h,kind,color=paper)=>pen.polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],2.6,dark,color,kind);
 const pipe=(x,y,w)=>{
  pen.line([[x,y],[x+w,y]],12,dark);
  pen.line([[x,y],[x+w,y]],6,paper);
 };
 const soil=(a,b)=>{
  pen.line([[a,767],[b,767]],2,ink);
  for(let i=a+10;i<=b;i+=7)pen.line([[i,770],[i-8,778]],1,grey);
 };
 soil(60,437);soil(563,940);
 // Access chamber over a continuous network pipe.
 box(183,767,135,116,'sewer');
 box(194,773,113,99);
 for(let i=0;i<5;i++)pen.line([[194,791+14*i],[210,791+14*i]],2.1,dark);
 box(169,757,163,10,'lid',ink);
 pipe(91,853,319);
 for(const x of [133,357])pen.line([[x,842],[x+13,853],[x,864]],2.6,dark);
 for(let x=184;x<319;x+=6)pen.line([[x,883],[x-10,894]],1,grey);
 // Sealed vessel with access neck, vent and ribs. No overflow or soil drain.
 pipe(577,818,85);
 box(714,763,64,42,'access');
 box(708,755,76,11,'lid',ink);
 box(844,725,9,83,'vent');
 box(838,720,21,6,'vent-hat',ink);
 const arc=(x,start)=>Array.from({length:17},(_,j)=>{
  const a=start+Math.PI*j/16;
  return [x+44*Math.cos(a),844+44*Math.sin(a)];
 });
 const tank=[...arc(680,Math.PI/2),...arc(830,-Math.PI/2)];
 pen.polygon(tank,3.8,dark,paper,'tank');
 for(let i=0;i<12;i++){
  const y=846+3.1*i,d=Math.sqrt(44**2-(y-844)**2);
  pen.line([[684-d,y],[826+d,y]],i?1.1:2.4,ink);
 }
 for(let x=687;x<840;x+=28)box(x,799,5,90,'rib-band');
 pen.text([250,933],['Подключение к сети','Public sewer'],'center',true,424);
 pen.text([250,968],['Уточнить место врезки','Confirm the connection point'],'center',false,428);
 pen.text([750,933],['Накопитель на участке','Outdoor holding tank'],'center',true,438);
 pen.text([750,968],['Вентиляция и подъезд для откачки','Ventilation and tanker access'],'center',false,438);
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
 const {at,scale}=project(q.floor,[209,49,582,582]);
 const floor=q.floor.map(at),pool=source.plan.best.pool;
 pen.polygon(floor,4.2,dark,paper,'floor');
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
  pen.dotAt(at(q.branch.at(-1)),4.8);
  pen.line([at(q.wc),at(q.drop)],2.2,ink,'wc-drop');
  pen.dotAt(at(q.drop),5.4,dark,paper);
  pen.dotAt(at(q.drop),2.6);
 }
 // Place the leader on the side nearest each fixture and put the
 // perimeter outlet below both. The labels stay clear of long spans.
 const wc={p:at(ok?q.drop:q.wc),title:['Унитаз','WC'],name:ok?['Спуск у стены','Drop at wall']:['Центр чаши','Pan centre']};
 const sink={p:at(q.basin),title:['Раковина','Basin'],name:['Слив','Drain']};
 const left=wc.p[0]<sink.p[0]?wc:sink,right=left===wc?sink:wc;
 const columns=[[left],[right]];
 if(ok){
  const p=at(q.exit);
  columns[+(p[0]>=500)].push({p,title:['Выпуск','Outlet'],name:['Край пола','Floor edge'],outlet:true});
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
   pen.tag(ys[i],side,point.title,point.name,point.p);
   pen.dotAt(point.p,point.outlet?6:8,dark,point.outlet?dark:paper);
   if(!point.outlet)pen.dotAt(point.p,3);
   if(ok&&point===wc)pen.dotAt(at(q.wc),3.2);
  }
 }
 pen.text([500,676],ok?['Общий выпуск под полом','Combined underfloor outlet']:
  ['Трассу нужно уточнить','Route to be checked'],'center',true,790);
 outside(pen);
 return pen.sheet;
}
