import {benchmark,choices,offerFrom,localNumber,priceGuide} from './offer-estimate.js';
import {storyHome,storyPath} from './house-stories.js';
import {calculationNote} from './site-dialogs.js';
import {mountStayCalculator} from './stay-calculator.js';

const one=selector=>document.querySelector(selector);
const here=()=>new URL(location.href);
const families={
 hexa:['Шестиугольные окна можно объединить в панораму. В этой «Гексе» кухня и санузел внизу, спальное место под сводом.','Hexagonal windows can form a wide view. The Hexa 6 has a kitchen and bathroom below a sleeping loft.','Los hexágonos forman amplias ventanas. La Hexa 6 cuenta con cocina y baño bajo un altillo para dormir.'],
 tria:['Треугольные грани удобно продолжать в длину. В галерее свет падает с двух сторон.','Triangular panels extend along a longer span. In the gallery, daylight comes in from both ends.','Los triángulos permiten alargar la cúpula. En la galería entra luz por ambos lados.'],
 zome:['Ромбы сужаются к вершине. Для читальни мы оставили высокий центр и поставили стеллажи по краям.','Diamonds narrow towards the peak. The library keeps the tall central space open with shelving around the edge.','Los rombos se estrechan hacia la cima. La biblioteca deja libre el centro alto, con estanterías en el perímetro.']
};
const examples={hexa:'glade',tria:'longhall',zome:'library'};
const diagramSrc={
 hexa:['./assets/plates/ink-glade.svg','./assets/plates/ink-glade-cut.svg'],
 tria:['./assets/plates/ink-longhall.svg','./assets/plates/ink-longhall-cut.svg'],
 zome:['./assets/plates/ink-library.svg','./assets/plates/ink-library-cut.svg']
};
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
 const selectionId=()=>JSON.stringify(offerFrom(here().searchParams));
 const tr=(...words)=>words[lang==='es'?2:lang==='en'?1:0];
 const frame=one('#selection-form'),stage=one('#shape-view');
 const read=()=>offerFrom(new URLSearchParams(new FormData(frame)));
 const option=key=>frame.querySelector('input[name="'+key+'"]:checked+span').textContent;
 const method=calculationNote(one('#configurator'));
 const stay=mountStayCalculator(one('#economics'),{lang,investment:benchmark,onRequest:()=>goTo('#contact')});

 function price(n){
  return localNumber(n/1e6,lang);
 }
 function range(g){
  return (g.low===g.high?price(g.low):price(g.low)+'–'+price(g.high))+tr(' млн ₽','m ₽',' M ₽');
 }
 function render(){
  const o=read(),g=priceGuide(o);
  const [outside,inside]=diagramSrc[o.family];
  if(stage.dataset.family!==o.family){
   stage.dataset.family=o.family;
   stage.src=outside;
   one('#shape-cut').src=inside;
  }
  stage.alt=option('family')+tr(' · фасад и разрез',' · exterior and section',' · fachada y sección');
  one('#family-note').textContent=tr(...families[o.family]);
  const family=one('#family-project'),id=examples[o.family];
  family.href='./projects/'+storyPath(id);
  family.textContent=tr('Пример','Example','Ejemplo')+' · '+tr(...storyHome(id).title);
  one('#cost-label').textContent=g.reference?
   tr('Гекса 6 с монтажом','Hexa 6 with assembly','Hexa 6 con montaje'):
   g.comparable?tr('Ориентир по диаметру','Budget by diameter','Estimación por diámetro'):
   o.build==='kit'?tr('Домокомплект','Self-build kit','Kit de montaje'):
    tr('Свободная планировка','Open floor plan','Planta libre');
  one('#cost-value').textContent=g.comparable?range(g):tr('По запросу','On request','Consultar');
  one('#cost-note').textContent=g.reference?
   tr('Включены базовая отделка, кухня и санузел. Фундамент, доставку и подключение к сетям считаем отдельно.',
    'Includes basic finishes, a kitchen and a bathroom. Foundations, delivery and utility connections are separate.',
    'Incluye acabados básicos, cocina y baño. Cimientos, transporte y conexiones se calculan aparte.'):
   g.comparable?
    tr('Для сравнения взяли «Гексу» такого диаметра с кухней и санузлом. Цена вашей версии зависит от формы, отделки и участка.',
     'Comparison based on a basic Hexa fitout. The selected shape, finishes and site work need a quote.',
     'Referencia de una Hexa con acabados sencillos. La forma elegida, los acabados y la obra requieren presupuesto.'):
    tr('Для сравнения, дом с санузлом и монтажом такого диаметра — около ',
     'For comparison, a dome this size with bathroom and assembly is about ',
     'Como referencia, una casa de este diámetro con baño y montaje cuesta unos ')+range(g)+'. '+
    tr('Ниже — расчёт материалов для примера на рисунке.','See the materials estimate for the example shown.','Consulta los materiales del ejemplo ilustrado.');
  one('.apply-cost').hidden=!g.comparable;
  const exampleCost=one('#example-cost');
  exampleCost.hidden=g.comparable;
  exampleCost.href=family.href+'#materials';
  exampleCost.textContent=tr('Материалы и доставка','Materials and delivery','Materiales y envío')+' · '+storyHome(id).code;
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
 return {setLanguage(next){lang=next;stay.setLanguage(lang);render()}};
}
