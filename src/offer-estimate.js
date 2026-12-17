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
