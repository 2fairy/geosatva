import {benchmark,choices,offerFrom,offerUrl,localNumber,priceGuide,projectMessage} from './offer-estimate.js';
import {rooms,storyHome,storyPath} from './house-stories.js';
import {mountStayCalculator} from './stay-calculator.js';

const one=selector=>document.querySelector(selector);
const here=()=>new URL(location.href);
const families={
 hexa:['Шестиугольники образуют широкие окна. У базовой «Гексы 6» два уровня, кухня, санузел и спальное место наверху.','Hexagonal windows can form a wide view. The Hexa 6 has a kitchen and bathroom below a sleeping loft.','Los hexágonos forman amplias ventanas. La Hexa 6 cuenta con cocina y baño bajo un altillo para dormir.'],
 tria:['Треугольные грани удобно продолжать в длину. В галерее свет падает с двух сторон.','Triangular panels extend along a longer span. In the gallery, daylight comes in from both ends.','Los triángulos permiten alargar la cúpula. En la galería entra luz por ambos lados.'],
 zome:['Ромбы сужаются к вершине. Для читальни мы оставили высокий центр и поставили стеллажи по краям.','Diamonds narrow towards the peak. The library keeps the tall central space open with shelving around the edge.','Los rombos se estrechan hacia la cima. La biblioteca deja libre el centro alto, con estanterías en el perímetro.']
};
const examples={hexa:'glade',tria:'longhall',zome:'library'};
const diagramSrc={hexa:'./assets/plates/hexa.svg',tria:'./assets/plates/tria.svg',zome:'./assets/plates/zome.svg'};
const goTo=id=>{
 const node=one(id);
 if(location.hash!==id)history.pushState(null,'',id);
 node.scrollIntoView({block:'start'});
 // Make the next Tab start at the destination, not back at the source.
 node.tabIndex=-1;
 node.focus({preventScroll:true});
};

export function mountOffer(initial){
 let lang=initial,project=null,wasEdited=false,handwritten=false,stale=false;
 // Navigation between albums and sections must leave an unfinished enquiry intact.
 function selectionId(){
  const url=here();
  return JSON.stringify([url.searchParams.get('project'),offerFrom(url.searchParams)]);
 }
 const tr=(...words)=>words[lang==='es'?2:lang==='en'?1:0];
 const frame=one('#selection-form'),request=one('#request-form'),f=request.elements;
 const draft=one('#draft'),telegram=one('#telegram'),status=one('#send-status');
 const stage=one('#shape-view'),sheet=one('#shape-sheet');
 const directChat='https://t.me/Bearlove_Gregory';
 const read=()=>offerFrom(new URLSearchParams(new FormData(frame)));
 const option=key=>frame.querySelector('input[name="'+key+'"]:checked+span').textContent;
 const describe=()=>project?storyHome(project).code+' · '+tr(...rooms[project]):
  [option('family'),option('diameter'),option('layout')].join(' · ');
 const stay=mountStayCalculator(one('#economics'),{lang,investment:benchmark,onRequest:()=>{
  f.withStay.checked=true;
  f.use.value='lodging';
  invalidate();
  goTo('#contact');
 }});

 function invalidate(){
  if(handwritten&&!draft.hidden){
   stale=true;
   updateChat();
   return;
  }
  draft.hidden=true;
  f.message.value='';
  status.textContent='';
  telegram.removeAttribute('href');
 }
 function price(n){
  return localNumber(n/1e6,lang);
 }
 function range(g){
  return (g.low===g.high?price(g.low):price(g.low)+'–'+price(g.high))+tr(' млн ₽','m ₽',' M ₽');
 }
 function render(){
  const o=read(),g=priceGuide(o);
  stage.src=diagramSrc[o.family];
  one('#shape-name').textContent=option('family');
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
   tr('Ориентир с простой отделкой, кухней и санузлом. Доставка и работы на участке считаются отдельно.',
    'Estimate with basic finishes, kitchen and bathroom. Delivery and site work are separate.',
    'Estimación con acabados sencillos, cocina y baño. Transporte y obra aparte.'):
   g.comparable?
    tr('Для сравнения взята «Гекса» с простым интерьером. Стоимость выбранной формы, отделки и работ уточним по участку.',
     'Comparison based on a basic Hexa fitout. The selected shape, finishes and site work need a quote.',
     'Referencia de una Hexa con acabados sencillos. La forma elegida, los acabados y la obra requieren presupuesto.'):
    tr('Для сравнения, дом с санузлом и монтажом такого диаметра — около ',
     'For comparison, a dome this size with bathroom and assembly is about ',
     'Como referencia, una casa de este diámetro con baño y montaje cuesta unos ')+range(g)+'.';
  one('.apply-cost').hidden=!g.comparable;
  const scale=one('.cost-scale');
  scale.replaceChildren(...choices.diameter.map(diameter=>{
   const button=document.createElement('button');
   button.type='button';
   button.setAttribute('aria-pressed',String(o.diameter===diameter));
   const span=document.createElement('span');
   span.textContent=range(priceGuide({...o,diameter}));
   button.append(diameter+tr(' м',' m',' m'),span);
   button.onclick=()=>frame.querySelector('[name="diameter"][value="'+diameter+'"]').click();
   return button;
  }));
  f.build.value=o.build;
  if(!wasEdited)f.choice.value=describe();
  if(!draft.hidden){if(handwritten)updateChat();else makeDraft()}
 }
 function configure(){
  const url=here(),params=url.searchParams;
  const o=offerFrom(params);
  const target=params.get('project');
  project=storyHome(target)?target:null;
  for(const key of Object.keys(choices))frame.elements[key].value=String(o[key]);
  render();
 }
 function apply(){
  project=null;
  wasEdited=false;
  const selection=read(),url=here();
  url.searchParams.delete('project');
  for(const [key,value] of Object.entries(selection))url.searchParams.set(key,value);
  history.replaceState(history.state,'',url);
  signature=selectionId();
  invalidate();render();
 }
 frame.addEventListener('change',apply);
 one('#shape-detail').onclick=()=>{
  sheet.querySelector('img').src=stage.src;
  sheet.showModal();
 };
 sheet.onclick=e=>{if(e.target===sheet)sheet.close()};
 one('.request-choice').onclick=e=>{
  e.preventDefault();apply();goTo('#contact');
 };
 one('.apply-cost').onclick=e=>{
  e.preventDefault();
  apply();
  stay.setInvestment(priceGuide(read()).middle);
  goTo('#economics');
 };
 one('#change-selection').onclick=()=>{
  apply();
 };
 f.build.onchange=()=>{
  frame.elements.build.value=f.build.value;
  const u=here();
  u.searchParams.set('build',f.build.value);
  history.replaceState(history.state,'',u);
  signature=selectionId();
  render();
 };
 request.addEventListener('input',e=>{
  if(e.target===f.message){handwritten=true;stale=false;updateChat();return}
  if(e.target===f.choice)wasEdited=f.choice.value.trim()!==describe();
  invalidate();
 });
 one('#economics').addEventListener('input',()=>{if(f.withStay.checked)invalidate()});
 function updateChat(){
  if(stale){
   status.textContent=tr('Данные изменились. Составьте сообщение заново или поправьте текст.',
    'Details changed. Rebuild the message or edit your text.','Los datos han cambiado. Genera el mensaje de nuevo o edita el texto.');
   telegram.removeAttribute('href');
   return;
  }
  const text=f.message.value.trim();
  const url=new URL(directChat);
  url.searchParams.set('text',text);
  const tooLong=url.href.length>3800;
  telegram.href=tooLong?directChat:url.href;
  status.textContent=tooLong?tr('Длинное сообщение лучше скопировать и вставить в чат.','Copy the long message and paste it into the chat.','Copia el mensaje largo y pégalo en el chat.'):'';
  if(!text)telegram.removeAttribute('href');
 }
 const selected=node=>node.selectedOptions[0].textContent;
 function makeDraft(){
  handwritten=stale=false;
  const link=wasEdited?'':project?new URL('./projects/'+storyPath(project),here()).href:offerUrl(location.href,read()).href;
  f.message.value=projectMessage({
   purpose:selected(f.use),region:f.region.value,count:f.units.value,choice:f.choice.value,
   link,build:selected(f.build),note:f.note.value,stay:f.withStay.checked?stay.summary():null
  },lang);
  draft.hidden=false;
  updateChat();
 }
 request.onsubmit=e=>{
  e.preventDefault();
  makeDraft();
  f.message.focus({preventScroll:true});
  draft.scrollIntoView({block:'nearest'});
 };
 async function copy(){
  try{
   await navigator.clipboard.writeText(f.message.value);
   status.textContent=tr('Сообщение скопировано','Message copied','Mensaje copiado');
  }catch{
   f.message.focus();
   f.message.select();
   status.textContent=tr('Скопируйте выделенный текст','Copy the selected text','Copia el texto seleccionado');
  }
 }
 one('#copy-message').onclick=copy;
 telegram.onclick=e=>{
  if(stale||!f.message.value.trim()){e.preventDefault();f.message.focus();return}
  // User reviews and sends in Telegram. No data leaves this form until this click.
  copy();
 };
 let signature=selectionId();
 window.addEventListener('popstate',()=>{
  if(signature===selectionId())return;
  signature=selectionId();
  wasEdited=false;
  invalidate();configure();
 });
 configure();
 return {setLanguage(next){lang=next;stay.setLanguage(lang);render()}};
}
