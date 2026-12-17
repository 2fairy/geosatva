import {standingVolume} from './volume-fit.js';
import {timberStudy,materialDefaults} from './timber.js';

// A source retained for an entrance cut is a geometric envelope, not permission
// to resurrect volumes invalidated by an unfinished fabrication shell.
export function reportSpace(model){
 const envelope=model.source??model;
 if(model.strictPanels?.complete===false||!Number.isFinite(model.volume)||!Number.isFinite(envelope.volume))return null;
 return {...standingVolume(envelope.faces),total:envelope.volume};
}

// A fabrication cut intentionally invalidates the closed volume. The
// drawing may still quote the same complete, pre-cut shell as the editor
// with an explicit label. Never reuse this for an unfinished composition.
export function drawingSpace(model){
 const current=reportSpace(model);
 if(current||!model.opening?.cut||model.strictPanels?.complete!==true||
    model.source?.strictPanels?.complete!==true)return current;
 const original=reportSpace(model.source);
 return original?{...original,beforeOpening:true}:null;
}

export function reportScope(model,settings,api,engineering=null){
 const {head,text,line,fmt,muted,green}=api;
 const material={...materialDefaults,...settings},timber=timberStudy(model,material),space=drawingSpace(model);
 head('Как читать этот документ','НАЗНАЧЕНИЕ И ИСХОДНЫЕ ДАННЫЕ');
 text('Для обсуждения формы и передачи геометрии конструктору',14,45,14,green);
 text('Предварительная схема. Не рабочий проект и не разрешение на изготовление.',14,54,10,muted);
 const sections=[
  ['01  Геометрия',[
   'Контуры, габариты, длины и углы относятся к текущей цифровой модели.',
   space?'Зона высотой от 2,20 м: '+fmt(space.area,2)+' м²; её полный объём: '+fmt(space.volume,2)+' м³.':'Оболочка не замкнута или объём неизвестен. Показатели внутреннего пространства не определены.',
   space?.beforeOpening?'Объёмы приведены до выреза входа. Объём после выреза не определён. Каркас и отделка не вычтены.':
    'Площадь оболочки не равна площади пола. Отделка и каркас не вычтены из внутреннего пространства.'
  ]],
  ['02  Ведомость древесины',[
   'Построенные тела: '+fmt(timber.volume,4)+' м³; оценка массы при сборке: '+fmt(timber.mass,1)+' кг.',
   'Плотность при сборке: '+fmt(timber.density,1)+' кг/м³; влажность: '+fmt(material.from)+'% → '+fmt(material.to)+'%.',
   'Сумма объёмов деталей не учитывает вычитание их взаимных пересечений.',
   'Закупочный объём, отходы, припуски, крепёж и покрытия не рассчитаны.'
  ]],
  ['03  Перед расчётом несущей способности',[
   'Нужны место строительства, снег и ветер, состав покрытий и эксплуатационные нагрузки.',
   'Нужны сорт/класс древесины, условия эксплуатации, схема опор, связей и соединений.',
   engineering?'Далее приведён отдельный сценарный расчёт оболочки. Несущая способность дома не подтверждена.':'Прочность, прогибы, устойчивость, крепёж и фундамент здесь не проверяются.',
   'Контакт тел и отсутствие пересечений подтверждают только геометрические условия.'
  ]]
 ];
 let y=68;
 for(const [title,lines] of sections){
  line([14,y-5],[283,y-5]);text(title,14,y,12,green);y+=8;
  for(const s of lines){text(s,14,y,9,muted);y+=6}
  y+=7;
 }
}
