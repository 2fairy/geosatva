// Retail examples, not a component specification or an installed price.
// Keep suppliers and dates next to the editable numbers in the project sheet.
export const checked='17.12.2026';
const prices={
 wood:{ru:'Строганая хвоя',en:'Planed softwood',unit:'m³',rate:45675,
  spec:'45 × 145 × 6 000 мм · Кело-Лес',specEn:'45 × 145 × 6,000 mm · Kelo-Les',
  link:'https://kelo-les.ru/ceny/'},
 metal:{ru:'Наружный лист',en:'Outer sheet',unit:'m²',rate:518,
  spec:'Оцинковка 0,5 мм · АЗКиФ, от',specEn:'0.5 mm galvanised steel · AZKiF, from',
  link:'https://krasnodar.azkf.ru/catalog/ploskiy-list/otsinkovannyy/ploskiy-list-1250x0-5-mm-tsink/'},
 window:{ru:'Оконные кассеты',en:'Window panels',unit:'m²',rate:null,
  spec:'С рамой · по запросу',specEn:'Frame included · ask supplier'},
 canvas:{ru:'Тентовая ткань',en:'Tent fabric',unit:'m²',rate:400,
  spec:'ПВХ 650 г/м² · Мир тентов',specEn:'650 g/m² PVC · Mir Tentov',
  link:'https://mirtentov.ru/product/page_tkan-pvh-650-gm2.html'},
 film:{ru:'Плёнка',en:'Film cover',unit:'m²',rate:43.33,
  spec:'150 мкм · Воля, 260 ₽ за 6 м²',specEn:'150 µm · Volya, 260 ₽ for 6 m²',
  link:'https://krasnodar.teplicy.ru/catalog/pokrytie-dlja-teplic/plenka-dlya-teplits-i-parnikov-polietilenovaya-lyuks-1-p-m/'},
 rods:{ru:'Рёбра и проём',en:'Ribs and entrance',unit:'m',rate:null,
  spec:'По осям · по запросу',specEn:'Centre lines · ask supplier'},
 hardware:{ru:'Фурнитура входа',en:'Door hardware',unit:'set',rate:null,
  spec:'Один комплект',specEn:'One set'}
};
export function bill(stats){
 const entries=stats.cover==='panels'
  ?[['wood',stats.timberVolume,3],['metal',stats.opaqueArea,2],['window',stats.glassArea,2]]
  :[[stats.cover,stats.coverArea,2],['rods',stats.ribLength,2],['hardware',1,0]];
 return entries.filter(([,n])=>Number.isFinite(n)&&n>0).map(([key,n,decimals])=>({
  key,quantity:Number(n.toFixed(decimals)),...prices[key]
 }));
}
export function readRate(text){
 const raw=String(text).replace(/\s/g,'').replace(',','.');
 if(!raw)return null;
 return /^\d{1,9}(?:\.\d{1,2})?$/.test(raw)?Number(raw):NaN;
}
export function amounts(rows,custom={}){
 const lines=rows.map(({key,quantity,rate})=>{
  const price=Object.hasOwn(custom,key)?custom[key]:rate;
  return Number.isFinite(price)&&price>=0?Math.round(quantity*price):null;
 });
 const ready=lines.filter(n=>n!=null);
 return {lines,missing:rows.length-ready.length,subtotal:ready.length?ready.reduce((a,b)=>a+b,0):null};
}
