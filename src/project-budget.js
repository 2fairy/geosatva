// Editable supplier examples. See docs/material-prices-2026-12-17.md for
// the reference products, unit conversions and limits of each comparison.
export const checked='17.12.2026';
const prices={
 wood:{ru:'Строганая хвоя',en:'Planed softwood',unit:'m³',rate:46725,
  spec:'Доска АВ 45 × 95 × 6 000 мм · розница «Кело-Лес»',
  specEn:'AB board, 45 × 95 × 6,000 mm · Kelo-Les retail',
  link:'https://kelo-les.ru/ceny/'},
 metal:{ru:'Наружный лист',en:'Outer sheet',unit:'m²',rate:518,
  spec:'Оцинковка 0,5 мм · АЗКиФ от 518 ₽/м² за лист без обработки',
  specEn:'0.5 mm galvanised steel · AZKiF from 518 ₽/m² for flat stock',
  link:'https://krasnodar.azkf.ru/catalog/ploskiy-list/otsinkovannyy/ploskiy-list-1250x0-5-mm-tsink/'},
 window:{ru:'Окна с рамой',en:'Framed windows',unit:'m²',rate:18200,
  spec:'Аналог · алюминиевое окно сложной формы, Москва, от 18 200 ₽/м²',
  specEn:'Reference · shaped aluminium window, Moscow, from 18,200 ₽/m²',
  link:'https://alumoknamoskow.ru/alyuminievoe-osteklenie/nestandart-okna/'},
 canvas:{ru:'Тентовая ткань',en:'Tent fabric',unit:'m²',rate:400,
  spec:'ПВХ 650 г/м² на отрез · Мир тентов',specEn:'650 g/m² PVC cut to length · Mir Tentov',
  link:'https://mirtentov.ru/product/page_tkan-pvh-650-gm2.html'},
 film:{ru:'Плёнка',en:'Film cover',unit:'m²',rate:Number((260/6).toFixed(2)),
  spec:'Десногор 150 мкм · Воля, 260 ₽ за отрез 6 × 1 м',
  specEn:'Desnogor 150 µm · Volya, 260 ₽ for a 6 × 1 m cut',
  link:'https://krasnodar.teplicy.ru/catalog/pokrytie-dlja-teplic/plenka-dlya-teplits-i-parnikov-polietilenovaya-lyuks-1-p-m/'},
 rods:{ru:'Рёбра',en:'Ribs',unit:'m',rate:98.39,
  spec:'Аналог · стальная труба Ø28 × 2 мм · Построй',
  specEn:'Reference · Ø28 × 2 mm steel tube · Postroy',
  link:'https://krasnodar.tdpostroy.ru/product/truby-elektrosvarnye-28h2-dlina-6-m/'},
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
const triangular={rate:14200,spec:'Аналог · треугольное алюминиевое окно, Москва, от 14 200 ₽/м²',
 specEn:'Reference · triangular aluminium window, Moscow, from 14,200 ₽/m²'};

// A dome family alone cannot establish the shape of every window.
// Match the drawing types, actual outlines and complete pane count.
function windowAlternative({glassCount,daylight}){
 const groups=daylight?.groups;
 if(!Array.isArray(groups)||!groups.length||daylight.count!==glassCount)return;
 const kind=groups[0]?.kind;
 const sides=kind==='hex'?6:kind==='triangle'?3:0;
 if(!sides)return;
 let count=0;
 for(const g of groups){
  if(g?.kind!==kind||!Number.isInteger(g.count)||g.count<=0||
     !Array.isArray(g.outlineCm)||g.outlineCm.length!==sides||
     !g.outlineCm.every(p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1])))return;
  count+=g.count;
 }
 if(count!==glassCount)return;
 return sides===6
  ?{rate:25600,link:'https://aluminstar.ru/private_houses/shestiugolnye/',ru:'Шестиугольные окна',en:'Hexagonal windows'}
  :{rate:25600,link:'https://aluminstar.ru/private_houses/treugolnye/',ru:'Треугольные окна',en:'Triangular windows'};
}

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
  ?[['wood',stats.missingBodies>0?null:stats.timberVolume,3],['metal',stats.opaqueArea,2],
    ['window',stats.glassArea,2,stats.system==='tria'?triangular:null]]
  :tentRows(stats);
 const rows=[];
 for(const [key,n,decimals,variant] of entries){
  if(!Number.isFinite(n)||n<=0||!Object.hasOwn(prices,key))continue;
  const scale=10**decimals,units=n*scale;
  const quantity=Math.round(units+units*Number.EPSILON)/scale;
  if(!(quantity>0))continue;
  const row={key,quantity,...prices[key],...variant};
  if(key==='window'){
   const alternative=windowAlternative(stats);
   if(alternative)row.alternative=alternative;
  }
  rows.push(row);
 }
 return rows;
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
  if(!Number.isFinite(price)||price<0||!Number.isFinite(quantity)||quantity<=0)return null;
  // Quantities have at most three decimals, rates two. Round half a
  // rouble up exactly, even when the binary product is just below it.
  const units=Math.round(quantity*1000),kopecks=Math.round(price*100);
  if(!Number.isSafeInteger(units)||!Number.isSafeInteger(kopecks))return null;
  const line=Number((BigInt(units)*BigInt(kopecks)+50000n)/100000n);
  return Number.isSafeInteger(line)?line:null;
 });
 const ready=lines.filter(n=>n!=null);
 return {lines,missing:rows.length-ready.length,subtotal:ready.length?ready.reduce((a,b)=>a+b,0):null};
}
