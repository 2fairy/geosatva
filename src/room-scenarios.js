// SP 131.13330.2025, tables 5.1 (five-day, 0.92) and 6.1 (0.98).
// Interior temperatures are design examples, not site measurements.
export const cities={moscow:{name:'Москва',winter:-23,summer:26},krasnodar:{name:'Краснодар',winter:-15,summer:31}};
export function scenarioSettings(raw){
 const option=(key,values,base)=>values.includes(raw[key])?raw[key]:base;
 return {
  city:option('city',Object.keys(cities),''),
  season:option('season',['winter','summer'],'winter'),
  cabinetCm:option('cabinetCm',[96,120,140,160,184],0),
  seatCm:option('seatCm',[50,65,96],0)
 };
}
export function supplyScenario({city,season='winter',flow=90,eff=75}){
 const place=cities[city];
 if(!Object.hasOwn(cities,city))return null;
 const cold=season==='winter',outside=place[season],inside=cold?21:24;
 const difference=Math.abs(inside-outside);
 return {outside,inside,difference,watts:Math.round(1200*flow/3600*difference*(cold?1-eff/100:1))};
}
export function thermalPanel(opt,pick,section,t){
 const s=supplyScenario(opt),cold=opt.season==='winter';
 const out=section('weather','house',t('Климат','Climate'),cities[opt.city]?.name??'')+
  pick(t('Город','City'),'city',[['',t('Не выбран','Unspecified')],['moscow',t('Москва','Moscow')],['krasnodar',t('Краснодар','Krasnodar')]]);
 if(!s)return out+'</details>';
 return out+pick(t('Сезон','Season'),'season',[['winter',t('Зима','Winter')],['summer',t('Лето','Summer')]])+
  '<p>'+t('Сценарий для сравнения. Снаружи','Outside')+' '+s.outside+' °C · '+t('внутри','inside')+' '+s.inside+' °C</p>'+
  '<p>'+t('Приток','Supply')+' '+(opt.flow??90)+' '+t('м³/ч','m³/h')+' · '+(cold?t('рекуперация','recovery')+' '+(opt.eff??75)+'%':t('байпас','bypass'))+' · '+s.watts+' '+t('Вт','W')+'</p>'+
  '<p>'+ (cold?t('Проверьте тамбур, холодные откосы и защиту рекуператора от обмерзания.','Check the entrance, reveals and frost protection.'):t('Проверьте наружное затенение окон, перегрев под сводом и отвод конденсата.','Check exterior shading, roof heat and condensate.'))+'</p>'+
  '<p>'+t('СП 131.13330.2025, табл. 5.1 и 6.1. Только явная нагрузка притока. Без оболочки, солнца, влажности и щелей.','SP 131.13330.2025. Sensible air load only. Excludes envelope, sun, humidity and leakage.')+'</p></details>';
}
export function moduleFields(pick,wardrobe,sofa,t){
 const sizes=(title,key,values)=>pick(title,key,[[0,t('Авто','Auto')],...values.map(n=>[n,n+t(' см',' cm')])]);
 return (wardrobe?sizes(t('Шкаф до','Wardrobe up to'),'cabinetCm',[96,120,140,160,184]):'')+
  (sofa?sizes(t('Секция дивана ≈','Seat module ≈'),'seatCm',[50,65,96]):'');
}
