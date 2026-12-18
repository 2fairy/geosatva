// Editable supplier examples. See docs/material-prices-2026-12-17.md for
// the reference products, unit conversions and limits of each comparison.
export const checked='18.12.2026';
const prices={
 wood:{ru:'Каркас купола',en:'Dome frame',unit:'m³',rate:46725,
  spec:'Доска АВ 45 × 95 × 6 000 мм · розница «Кело-Лес»',
  specEn:'AB board, 45 × 95 × 6,000 mm · Kelo-Les retail',
  link:'https://kelo-les.ru/ceny/'},
 pile:{ru:'Винтовые сваи',en:'Screw piles',unit:'pcs',rate:2650,
  spec:'Свая 108 × 2 500 мм без монтажа · Сваи Про',
  specEn:'108 × 2,500 mm, supply only · Svai Pro',
  link:'https://krasnodar.svai-pro.ru/svaya-108h2500/'},
 joists:{ru:'Обвязка и лаги',en:'Floor framing',unit:'m³',rate:45675,
  spec:'Доска АВ 45 × 145 мм · Кело-Лес',
  specEn:'AB board, 45 × 145 mm · Kelo-Les',
  link:'https://kelo-les.ru/ceny/'},
 floor:{ru:'Черновой настил',en:'Subfloor boards',unit:'m³',rate:45150,
  spec:'Доска АВ 30 × 145 мм · Кело-Лес',
  specEn:'AB board, 30 × 145 mm · Kelo-Les',
  link:'https://kelo-les.ru/ceny/'},
 deck:{ru:'Настил террасы',en:'Deck boards',unit:'m²',rate:2126,
  spec:'Лиственница АВ 27 × 142 мм · Кело-Лес',
  specEn:'AB larch, 27 × 142 mm · Kelo-Les',
  link:'https://kelo-les.ru/ceny/'},
 insulation:{ru:'Утепление пола',en:'Floor insulation',unit:'pack',rate:2335,
  spec:'Пеноплэкс 50 мм, 4,85 м² · ПКС Маркет',
  specEn:'Penoplex 50 mm, 4.85 m² · PKS Market',
  link:'https://pksmarket.ru/catalog/teplo-zvukoizolyatsiya/penopolistirol/penopleks/uteplitel-komfort-1185-585-50mm-0-2429m3-4-85m2-upak-7sht-upak-28sht-pal-penopleks/'},
 lining:{ru:'Внутренняя обшивка',en:'Inner sheathing',unit:'sheet',rate:2000,
  spec:'Фанера 9 мм, 2,44 × 1,22 м · Тимберия',
  specEn:'9 mm plywood, 2.44 × 1.22 m · Timberia',
  link:'https://krasnodar.timberia.ru/catalog/fanera/fsf/fanera-fsf-9-mm-2440kh1220-mm-sort-2-2-shlifovannaya-berezovaya/'},
 metal:{ru:'Наружный лист',en:'Outer sheet',unit:'m²',rate:638,
  spec:'Сталь с покрытием 0,5 мм · АЗКиФ',
  specEn:'0.5 mm coated steel · AZKiF',
  link:'https://krasnodar.azkf.ru/catalog/ploskiy-list/ploskiy-list-1250x0-5-mm-7037-pylno-seryy-glyantsevyy/'},
 screed:{ru:'Смесь для стяжки',en:'Screed mix',unit:'bag',rate:275,
  spec:'ИС, 25 кг · Строяков',
  specEn:'IS, 25 kg · Stroyakov',
  link:'https://stroyakov-market.ru/product/00814-styazhka-is-25-kg/'},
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
function matchedWindow({glassCount,daylight}){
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

// The estimates for sheet goods and packs are lower bounds by area.
// They are not cutting layouts. 1.7 kg per m² per mm is the upper
// published consumption for the example screed (1.5–1.7 kg).
function wholePacks(n,capacity){
 if(!(n>0&&Number.isFinite(n)))return 0;
 const ratio=n/capacity;
 return Math.ceil(ratio-Number.EPSILON*ratio*4);
}
export function bill(stats){
 // The comparable window product includes its frame. Do not substitute
 // the smaller visible-pane area or price the glazing a second time.
 const entries=stats.cover==='panels'
  ?[['wood',stats.missingBodies>0?null:stats.timberVolume,3],
    ['metal',stats.opaqueArea+(stats.entrySkinArea??0),2],
    ['window',stats.glassArea,2,stats.system==='tria'?triangular:null],
    ['lining',wholePacks(stats.liningArea,2.44*1.22),0],
    ['pile',stats.piles,0],['joists',stats.joistVolume,3],['floor',stats.floorVolume,3],
    ['insulation',wholePacks(stats.insulationArea,4.85),0],
    ['screed',wholePacks(stats.screedVolume,25/1700),0],['deck',stats.deckArea,2]]
  :tentRows(stats);
 const rows=[];
 for(const [key,n,decimals,variant] of entries){
  if(!Number.isFinite(n)||n<=0||!Object.hasOwn(prices,key))continue;
  const scale=10**decimals,units=n*scale;
  const quantity=Math.round(units+units*Number.EPSILON)/scale;
  if(!(quantity>0))continue;
  const row={key,quantity,...prices[key],...variant};
  if(key==='window'){
   const exact=matchedWindow(stats);
   if(exact){
    const triangle=stats.daylight.groups[0].kind==='triangle';
    const reference=triangle?triangular:prices.window;
    row.alternative={rate:reference.rate,link:prices.window.link,
     ru:triangle?'Треугольные окна':'Окна сложной формы',
     en:triangle?'Triangular windows':'Custom-shaped windows'};
    row.link=exact.link;
    row.rate=exact.rate;
    row.spec=exact.ru+' · Алюминстар';
    row.specEn=exact.en+' · Aluminstar';
   }
  }
  rows.push(row);
 }
 return rows;
}
export function ruUnit(unit){
 return ({pcs:'шт.',set:'компл.',sheet:'лист.',bag:'меш.',pack:'уп.'})[unit]??unit.replace('m','м');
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

// Short summaries link to the same entries as the editable worksheet.
// Keep separate lines for the two finishes and the two steel runs.
const groups=[
 ['frame','Каркас и обшивка','Frame and skins',['wood','metal','lining']],
 ['windows','Окна с рамами','Framed windows',['window']],
 ['base','Основание и пол','Base and floor',['pile','joists','floor','insulation','screed']],
 ['deck','Настил террасы','Deck boards',['deck']],
 ['ribs','Каркас и вход','Frame and entrance',['rods','portal']],
 ['cover','Покрытие и молния','Cover and zipper',['canvas','film','hardware','sliders']],
 ['workshop','Работа в мастерской','Workshop labour',[]],
 ['installation','Монтаж купола','Dome assembly',[]]
];
export function costGroups(rows,lines){
 return groups.flatMap(([key,ru,en,keys])=>{
  const items=rows.flatMap((r,i)=>keys.includes(r.key)||r.section===key?[i]:[]);
  if(!items.length)return [];
  const sum=items.some(i=>lines[i]==null)?null:items.reduce((v,i)=>v+lines[i],0);
  return [{key,ru,en,items,sum}];
 });
}
