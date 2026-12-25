import {benchmark,choices,offerFrom,localNumber,priceGuide} from './offer-estimate.js';
import {storyHome,storyPath,houseStories,homeLabel} from './house-stories.js';
import {calculationNote} from './site-dialogs.js';
import {mountStayCalculator} from './stay-calculator.js';

const one=selector=>document.querySelector(selector);
const here=()=>new URL(location.href);
const families={
 hexa:['Кухня и санузел на первом уровне, спальное место под куполом.','Kitchen and bathroom below a sleeping loft.','Cocina y baño en el nivel inferior y dormitorio bajo la cúpula.'],
 tria:['Треугольные грани удобно продолжать в длину. В галерее свет падает с двух сторон.','Triangular panels extend along a longer span. In the gallery, daylight comes in from both ends.','Los triángulos permiten alargar la cúpula. En la galería entra luz por ambos lados.'],
 zome:['Ромбы сужаются к вершине. Для читальни мы оставили высокий центр и поставили стеллажи по краям.','Diamonds narrow towards the peak. The library keeps the tall central space open with shelving around the edge.','Los rombos se estrechan hacia la cima. La biblioteca deja libre el centro alto, con estanterías en el perímetro.']
};
const examples={hexa:'glade',tria:'longhall',zome:'library'};
// The generated catalogue and each project page use the same measured kit.
const version=new URL(import.meta.url).search;
const goTo=id=>{
 const node=one(id);
 if(location.hash!==id)history.pushState(null,'',id);
 node.scrollIntoView({block:'start'});
 // Make the next Tab start at the destination, not back at the source.
 node.tabIndex=-1;
 node.focus({preventScroll:true});
};

export function mountOffer(initial){
 let lang=initial;
 const selectionId=()=>JSON.stringify([offerFrom(here().searchParams),here().searchParams.get('kit')]);
 const picker=one('#kit-project');
 let table,failed=false;
 const tr=(...words)=>words[lang==='es'?2:lang==='en'?1:0];
 const frame=one('#selection-form'),stage=one('#shape-view');
 const cut=one('#shape-cut'),study=one('#shape-study'),dimensions=one('.shape-dimensions');
 const viewButtons=[...document.querySelectorAll('[data-shape-view]')];
 for(const button of viewButtons)button.onclick=()=>{
  study.dataset.view=button.dataset.shapeView;
  for(const option of viewButtons)option.setAttribute('aria-pressed',String(option===button));
 };
 const read=()=>offerFrom(new URLSearchParams(new FormData(frame)));
 const method=calculationNote(one('#configurator'));
 const stay=mountStayCalculator(one('#economics'),{lang,investment:benchmark,onRequest:()=>goTo('#contact')});

 function price(n){
  return localNumber(n/1e6,lang);
 }
 function range(g){
  return (g.low===g.high?price(g.low):price(g.low)+'–'+price(g.high))+tr(' млн ₽','m ₽',' M ₽');
 }
 function render(){
  const o=read(),g=priceGuide(o),self=o.build==='kit';
  const fallback=examples[o.family];
  const chosen=here().searchParams.get('kit');
  const projects=houseStories.filter(h=>table?.[h.id]?.family===o.family);
  const id=!g.comparable&&projects.some(h=>h.id===chosen)?chosen:fallback;
  const home=storyHome(id),sample=table?.[id];
  const family=one('#family-project');
  frame.querySelector('[name="diameter"]').closest('fieldset').hidden=!g.comparable;
  frame.querySelector('[name="layout"]').closest('fieldset').hidden=self;
  picker.parentElement.hidden=g.comparable||!sample;
  if(!picker.parentElement.hidden){
   picker.replaceChildren(...projects.map(h=>new Option(h.code+' · '+tr(...h.title),h.id)));
   picker.value=id;
  }
  if(stage.dataset.house!==id){
   stage.dataset.house=id;
   stage.dataset.family=o.family;
   const src='./assets/plates/ink-'+id;
   stage.src=src+'.svg'+version;
   cut.src=src+'-cut.svg'+version;
  }
  stage.alt=home.code+tr(' · фасад',' · exterior',' · fachada');
  cut.alt=home.code+tr(' · разрез',' · section',' · sección');
  const modelSize=sample?localNumber(sample.width,lang)+' × '+localNumber(sample.depth,lang)+tr(' м',' m',' m'):'';
  dimensions.hidden=!modelSize;
  dimensions.lastElementChild.textContent=modelSize?tr('Габариты примера','Example footprint','Huella del ejemplo')+' · '+modelSize:'';
  one('#family-note').textContent=!g.comparable&&sample?'':tr(...families[o.family]);
  family.href='./projects/'+storyPath(id);
  family.textContent=tr('Паспорт','Project sheet','Ficha')+' '+tr(...homeLabel(home));
  one('.ready-method').hidden=!g.comparable;
  one('.kit-method').hidden=g.comparable;
  one('.apply-cost').hidden=!g.comparable;
  const exampleCost=one('#example-cost');
  exampleCost.hidden=g.comparable;
  exampleCost.href=family.href+(self?'':'?mount=1')+'#materials';
  exampleCost.textContent=tr('Смета и доставка','Costs and delivery','Coste y envío')+' · '+home.code;
  if(!g.comparable){
   one('#cost-label').textContent=(self?tr('Домокомплект','Self-build kit','Kit de montaje'):
    tr('Купол с монтажом','Assembled dome','Cúpula con montaje'))+' · '+home.code;
   one('#cost-value').textContent=sample?
    '≈ '+price(self?sample.kit:sample.mounted)+tr(' млн ₽','m ₽',' M ₽'):
    failed?tr('См. смету','See estimate','Ver presupuesto'):tr('Считаем…','Calculating…','Calculando…');
   const scope=sample?.cover==='panels'?
    tr('Каркас, собранные панели, окна и упаковка.','Frame, assembled panels, windows and packing.','Estructura, paneles montados, ventanas y embalaje.'):
    tr('Рёбра, покрытие, вход и упаковка.','Ribs, cover, entrance and packing.','Arcos, cubierta, entrada y embalaje.');
   one('#cost-note').textContent=sample?[scope,!self&&tr('Включён монтаж на готовом основании.','Assembly on a prepared base included.','Incluye montaje sobre una base preparada.'),
    tr('Основание, доставка и интерьер отдельно.','Base, delivery and interiors are extra.','Base, transporte e interior aparte.')].filter(Boolean).join(' '):
    tr('Подробная смета есть на странице проекта.','See the project page for an itemised estimate.','Consulta el presupuesto en la página del proyecto.');
   return;
  }
  one('#cost-label').textContent=g.reference?
   tr('HD6 с монтажом','HD6 with assembly','HD6 con montaje'):
   tr('Ориентир по диаметру','Budget by diameter','Estimación por diámetro');
  one('#cost-value').textContent=range(g);
  one('#cost-note').textContent=g.reference?
   tr('Включены базовая отделка, кухня и санузел. Фундамент, доставку и подключение к сетям считаем отдельно.',
    'Includes basic finishes, a kitchen and a bathroom. Foundations, delivery and utility connections are separate.',
    'Incluye acabados básicos, cocina y baño. Cimientos, transporte y conexiones se calculan aparte.'):
   tr('Для сравнения взяли «Гексу» такого диаметра с кухней и санузлом. Цена вашей версии зависит от формы, отделки и участка.',
    'Comparison based on a basic Hexa fitout. The selected shape, finishes and site work need a quote.',
    'Referencia de una Hexa con acabados sencillos. La forma elegida, los acabados y la obra requieren presupuesto.');
  const scale=one('.cost-scale');
  scale.replaceChildren(...choices.diameter.map(diameter=>{
   const button=document.createElement('button');
   button.type='button';
   button.setAttribute('aria-pressed',String(o.diameter===diameter));
   const span=document.createElement('span');
   span.textContent=range(priceGuide({...o,diameter}));
   button.append(diameter+tr(' м',' m',' m'),span);
   button.onclick=()=>{
    method.close();
    frame.querySelector('[name="diameter"][value="'+diameter+'"]').click();
   };
   return button;
  }));
 }
 function configure(){
  const url=here(),params=url.searchParams;
  const o=offerFrom(params);
  for(const key of Object.keys(choices))frame.elements[key].value=String(o[key]);
  render();
 }
 function apply(){
  const selection=read(),url=here();
  url.searchParams.delete('project');url.searchParams.delete('view');
  for(const [key,value] of Object.entries(selection))url.searchParams.set(key,value);
  if(priceGuide(selection).comparable||table?.[picker.value]?.family!==selection.family)url.searchParams.delete('kit');
  else url.searchParams.set('kit',picker.value);
  history.replaceState(history.state,'',url);
  signature=selectionId();
  render();
 }
 frame.addEventListener('change',apply);
 one('.request-choice').onclick=e=>{
  e.preventDefault();apply();goTo('#contact');
 };
 one('.apply-cost').onclick=e=>{
  e.preventDefault();
  apply();
  stay.setInvestment(priceGuide(read()).middle);
  goTo('#economics');
 };
 let signature=selectionId();
 window.addEventListener('popstate',()=>{
  if(signature===selectionId())return;
  signature=selectionId();
  configure();
 });
 configure();
 fetch('./projects/kit-prices.json'+version)
  .then(r=>{if(!r.ok)throw Error('Missing kit prices');return r.json()})
  .then(data=>{
   if(!houseStories.every(({id})=>Number.isSafeInteger(data[id]?.kit)&&data[id].mounted>=data[id].kit))throw Error('Incomplete kit prices');
   table=data;
  })
  .catch(()=>{failed=true})
  .finally(render);
 return {setLanguage(next){lang=next;stay.setLanguage(lang);render()}};
}
