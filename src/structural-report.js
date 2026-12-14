export function structuralSheet(engineering,api){
 if(!engineering)return;
 const {head,text,line,fmt,muted,green}=api,{result,settings}=engineering,r=result?.current;
 head('Предварительный расчёт оболочки','ФИЗИКА  /  РАСЧЁТНЫЙ СЦЕНАРИЙ');
 text('Линейная пространственная рама с идеальными жёсткими узлами',14,44,12,green);
 text('Опоры: закреплены перемещения нижних узлов. Это предположение расчётной модели.',14,52,9,muted);
 if(r?.ok){
  const rows=[['Текущее сечение бруса',fmt(r.width,0)+' × '+fmt(r.depth,0)+' мм'],['Максимальный индекс проверки',fmt(r.utilisation,2)+'  (порог 1)'],['Перемещение каркаса',fmt(r.maxDisplacement*1000,2)+' мм'],['Прогиб рейки относительно хорды',fmt(r.maxLocalDeflection*1000,2)+' мм'],['Отрыв на одной опоре, до',fmt(r.maxUplift/1000,2)+' кН'],['Момент в рейках, до',fmt(r.maxMoment/1000,2)+' кН·м'],['Сечение по подбору оболочки',result.recommended?fmt(r.width,0)+' × '+fmt(result.recommended.depth,0)+' мм':'Не подобрано']];
  rows.forEach(([a,b],i)=>{const y=65+i*10;text(a,14,y,9,muted);text(b,145,y,10);line([14,y+3],[191,y+3])});
 }else text('Расчётная схема не решена. Сечение автоматически не назначено.',14,65,11);
 text('Исходные значения',205,65,11,green);
 const rows=[['Покрытие',fmt(settings.dead,1)+' кПа'],['Снег',fmt(settings.snow,1)+' кПа'],['Ветер',fmt(settings.wind,1)+' кПа'],['E / G',fmt(settings.E,0)+' / '+fmt(settings.G,0)+' МПа'],['E05',fmt(settings.E05,0)+' МПа'],['f изгиб / сжатие',fmt(settings.fm,2)+' / '+fmt(settings.fc,2)],['f растяж. / сдвиг',fmt(settings.ft,2)+' / '+fmt(settings.fv,2)],['Плотность',fmt(settings.density,0)+' кг/м³'],['Прогиб', 'L / '+fmt(settings.limit,0)]];
 rows.forEach(([name,value],i)=>text(name+' · '+value,205,75+i*6.8,8));
 text('f в МПа · значения сценария',205,137,8,muted);
 text('Значения сценарные. Район строительства и нормативные сочетания не определялись.',14,143,9,muted);
 text('Учтены изгиб, растяжение/сжатие, сдвиг, кручение, прогиб и Эйлер для отдельных реек.',14,151,9,muted);
 if(result?.pinned?.mechanisms)text('Шарнирная схема имеет механизмы: '+result.pinned.mechanisms+'. Требуются связи или подтверждённая жёсткость узлов.',14,159,9,[177,55,34]);
 text('Проёмы, козырёк, крепёж, ползучесть, общая потеря устойчивости и фундамент не проверены.',14,167,9,muted);
 text('Предварительный подбор для указанной схемы. Несущая способность реального дома не подтверждена.',14,178,9,[177,55,34]);
}
