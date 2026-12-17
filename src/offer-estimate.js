// The site uses nominal diameters. Editor series (HD6, TD6, ZD6) describe
// volumes and are NOT replacements for a requested external diameter.
export const benchmark=3500000;
export const choices={family:['hexa','tria','zome'],diameter:[4,6,9],layout:['bath','open'],build:['team','kit']};

export function offerFrom(params){
 const pick=(key,fallback=0)=>{
  const raw=params.get(key);
  return choices[key].find(value=>String(value)===raw)??choices[key][fallback];
 };
 return {family:pick('family'),diameter:pick('diameter',1),layout:pick('layout'),build:pick('build')};
}

export function offerUrl(href,selection){
 const url=new URL(href);
 url.search='';
 for(const key of Object.keys(choices))url.searchParams.set(key,selection[key]);
 url.hash='configurator';
 return url;
}

// Two assumed fixed shares, not a quotation or a fitted price list.
// The rest is indexed to nominal plan area. Do not price a kit, an open
// shell, multiple domes, or specific client fitouts from this example.
export function priceGuide({family,diameter,layout,build}){
 const ratio=(diameter/6)**2;
 const amount=fixed=>benchmark*(fixed+(1-fixed)*ratio);
 const a=amount(.2),b=amount(.35);
 const display=v=>Math.round(v/100000)*100000;
 const compatibleLayout=layout==='bath'&&build==='team';
 return {
  reference:compatibleLayout&&family==='hexa'&&diameter===6,
  comparable:compatibleLayout,
  low:display(Math.min(a,b)),high:display(Math.max(a,b)),
  middle:Math.round((a+b)/100000)*50000
 };
}

export const localNumber=(n,lang)=>Number(n).toLocaleString({ru:'ru-RU',en:'en-US',es:'es-ES'}[lang],{maximumFractionDigits:2});
const phrases={
 ru:['Здравствуйте! Хотим обсудить проект Геосатвы.','Назначение','Участок','Количество','Проект','Сборка','Наша оценка аренды одного дома','Вложения','за ночь','загрузка','расходы','ночей за 30 дней','выручка','после расходов','срок возврата','мес.'],
 en:['Hello! I’d like to discuss a GeoSatva project.','Use','Location','Units','Design','Assembly','Our rental estimate for one unit','Investment','per night','occupancy','expenses','nights per 30 days','revenue','after expenses','payback','months'],
 es:['Hola, me gustaría hablar de un proyecto de GeoSatva.','Uso','Ubicación','Unidades','Proyecto','Montaje','Nuestra estimación de alquiler por unidad','Inversión','por noche','ocupación','gastos','noches por 30 días','ingresos','tras gastos','recuperación','meses']
};

export function projectMessage({region,purpose,count,choice,build,note,link,stay},lang){
 const w=phrases[lang]??phrases.ru;
 const rows=[w[0],...[purpose,region,count,choice,build].map((v,i)=>{
  const value=String(v??'').trim();
  return value?w[i+1]+' — '+value:'';
 }),link];
 if(stay){
  const money=n=>localNumber(n,lang)+' ₽';
  rows.push(w[6],`${w[7]} ${money(stay.investment)} · ${money(stay.rate)} ${w[8]}`,
   `${w[9]} ${stay.occupancy}% · ${w[10]} ${stay.opex}% · ${localNumber(stay.nights,lang)} ${w[11]}`,
   `${w[12]} ${money(stay.revenue)} · ${w[13]} ${money(stay.net)} · ${w[14]} ${stay.months} ${w[15]}`);
 }
 if(note?.trim())rows.push(note.trim());
 return rows.filter(Boolean).join('\n');
}
