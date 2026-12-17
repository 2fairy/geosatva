// Editable supplier examples. See docs/material-prices-2026-12-17.md for
// the reference products, unit conversions and limits of each comparison.
export const checked='17.12.2026';
const prices={
 wood:{ru:'Строганая хвоя',en:'Planed softwood',unit:'m³',rate:46725,
  spec:'АВ · 45 × 95 × 6 000 мм · Кело-Лес',specEn:'AB · 45 × 95 × 6,000 mm · Kelo-Les',
  link:'https://kelo-les.ru/ceny/'},
 metal:{ru:'Наружный лист',en:'Outer sheet',unit:'m²',rate:518,
  spec:'Оцинковка 0,5 мм · АЗКиФ · от 518 ₽/м²',specEn:'0.5 mm galvanised steel · AZKiF · from 518 ₽/m²',
  link:'https://krasnodar.azkf.ru/catalog/ploskiy-list/otsinkovannyy/ploskiy-list-1250x0-5-mm-tsink/'},
 window:{ru:'Окна с рамой',en:'Framed windows',unit:'m²',rate:18200,
  spec:'Аналог · фигурное алюминиевое окно от 18 200 ₽/м²',
  specEn:'Reference · shaped aluminium window from 18,200 ₽/m²',
  link:'https://alumoknamoskow.ru/alyuminievoe-osteklenie/nestandart-okna/'},
 canvas:{ru:'Тентовая ткань',en:'Tent fabric',unit:'m²',rate:400,
  spec:'ПВХ 650 г/м² · Мир тентов',specEn:'650 g/m² PVC · Mir Tentov',
  link:'https://mirtentov.ru/product/page_tkan-pvh-650-gm2.html'},
 film:{ru:'Плёнка',en:'Film cover',unit:'m²',rate:43.33,
  spec:'150 мкм · Воля, 260 ₽ за 6 м²',specEn:'150 µm · Volya, 260 ₽ for 6 m²',
  link:'https://krasnodar.teplicy.ru/catalog/pokrytie-dlja-teplic/plenka-dlya-teplits-i-parnikov-polietilenovaya-lyuks-1-p-m/'},
 rods:{ru:'Рёбра',en:'Ribs',unit:'m',rate:98.39,
  spec:'Аналог · стальная труба Ø28 × 2 мм · Построй',
  specEn:'Reference · Ø28 × 2 mm steel tube · Postroy',
  link:'https://krasnodar.tdpostroy.ru/category/truby-elektrosvarnye-kruglye/diametr-28/'},
 portal:{ru:'Обрамление входа',en:'Entrance frame',unit:'m',rate:131,
  spec:'Аналог · стальная труба Ø38 × 2 мм · Построй',
  specEn:'Reference · Ø38 × 2 mm steel tube · Postroy',
  link:'https://krasnodar.tdpostroy.ru/product/truby-elektrosvarnye-38h2-dlina-10-m/'},
 hardware:{ru:'Молния полога',en:'Flap zipper',unit:'m',rate:700,
  spec:'Аналог · тракторная № 10 · TENTTEX',specEn:'Reference · size 10 moulded zipper · TENTTEX',
  link:'https://tenttex.ru/price'},
 sliders:{ru:'Бегунки молнии',en:'Zipper sliders',unit:'pcs',rate:250,
  spec:'Аналог · № 10 с двумя язычками · TENTTEX',specEn:'Reference · size 10 double-pull slider · TENTTEX',
  link:'https://tenttex.ru/price'}
};
const triangular={rate:14200,spec:'Аналог · треугольное алюминиевое окно от 14 200 ₽/м²',
 specEn:'Reference · triangular aluminium window from 14,200 ₽/m²'};

function tentRows({cover,coverArea,ribLength,portalLength,zipLength}){
 // The centreline total already includes entrance members. A zip can
 // follow a shared rib, so its length cannot determine the tube split.
 const split=Number.isFinite(ribLength)&&Number.isFinite(portalLength)&&portalLength>=0&&portalLength<=ribLength;
 const portal=split?portalLength:0;
 // For older totals without a breakdown, apply one tube analogue once.
 const combined=split?null:{ru:'Рёбра и проём',en:'Ribs and entrance'};
 const pulls=Number.isFinite(zipLength)&&zipLength>0?2:0;
 return [[cover,coverArea,2],['rods',split?ribLength-portal:ribLength,3,combined],['portal',portal,3],
  ['hardware',zipLength,3],['sliders',pulls,0]];
}

export function bill(stats){
 // The comparable window product includes its frame. Do not substitute
 // the smaller visible-pane area or price the glazing a second time.
 const entries=stats.cover==='panels'
  ?[['wood',stats.timberVolume,3],['metal',stats.opaqueArea,2],
    ['window',stats.glassArea,2,stats.system==='tria'?triangular:null]]
  :tentRows(stats);
 return entries.filter(([,n])=>Number.isFinite(n)&&n>0).map(([key,n,decimals,variant])=>({
  key,quantity:Number(n.toFixed(decimals)),...prices[key],...variant
 }));
}
export function ruUnit(unit){
 return unit==='pcs'?'шт.':unit==='set'?'компл.':unit.replace('m','м');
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
