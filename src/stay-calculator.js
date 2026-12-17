import {calculationNote} from './site-dialogs.js';

const fields={
 investment:{min:1000000,max:15000000,step:50000,initial:3500000,unit:'₽'},
 rate:{min:6000,max:25000,step:500,initial:11500,unit:'₽'},
 occupancy:{min:20,max:90,step:5,initial:60,unit:'%'},
 opex:{min:15,max:60,step:5,initial:35,unit:'%'}
};

function onGrid(key,number){
 const {min,max,step,initial}=fields[key];
 if(!Number.isFinite(number))return initial;
 return min+Math.round((Math.min(max,Math.max(min,number))-min)/step)*step;
}

export function calculateStay(values={}){
 const investment=onGrid('investment',values.investment),rate=onGrid('rate',values.rate);
 const occupancy=onGrid('occupancy',values.occupancy),opex=onGrid('opex',values.opex);
 // The fraction of a night is a monthly average. Keep it until the end.
 const nights=30*occupancy/100,revenue=nights*rate,net=revenue*(100-opex)/100;
 return {investment,rate,occupancy,opex,nights,revenue,net,months:Math.ceil(investment/net)};
}

const copy={
 ru:{
  title:'Дом в аренду',period:'Сколько останется от аренды за месяц? Задайте цену за ночь и долю занятых дней. Затем сравните летний сезон с межсезоньем.',
  note:'Считаем 30 дней при одной цене за ночь. Налоги, кредит и крупный ремонт учтите отдельно.',
  investment:'Вложения в дом',rate:'Цена за ночь',occupancy:'Загрузка',opex:'Расходы от выручки',
  payback:'Вложения могут окупиться за',months:{one:'месяц',few:'месяца',other:'месяцев'},
  nights:'Ночей с гостями',revenue:'Выручка за 30 дней',net:'Останется после расходов',
  step:'шаг',request:'Обсудить расчёт',method:'Как считаем',
  close:'Закрыть',calculation:'Как считаем окупаемость',
  formula:'При загрузке 60% гости занимают дом 18 ночей из 30. Умножаем число ночей на цену за ночь и вычитаем расходы. Делим сумму вложений на месячный остаток и округляем вверх.',
  limits:'Это сценарий с одинаковой загрузкой и ценой весь год. Учитывайте сезонные простои, налоги, кредит и крупный ремонт отдельно.'
 },
 en:{
  note:'Based on 30 days at a fixed nightly rate. Allow separately for taxes, loan payments and major repairs.',
  title:'Renting out a home',period:'What could one home earn in 30 days? Set the initial cost and nightly rate, then vary occupancy and expenses to compare seasons.',close:'Close',calculation:'How payback is estimated',
  investment:'Start-up budget',rate:'Nightly rate',occupancy:'Occupancy',opex:'Operating costs',
  payback:'Estimated payback period',months:{one:'month',other:'months'},
  nights:'Nights booked',revenue:'Revenue',net:'After expenses',
  step:'step',request:'Discuss this estimate',method:'How it works',
  formula:'Average nights booked = 30 × occupancy. Revenue = nights booked × nightly rate. We deduct operating costs as a percentage of revenue, then divide the start-up budget by the monthly amount left and round up to a whole month.',
  limits:'The rate and occupancy stay constant year-round. Taxes, loan payments and major repairs are not calculated separately.'
 },
 es:{
  note:'Se calculan 30 días con la misma tarifa. Impuestos, préstamos y reparaciones mayores se valoran aparte.',
  title:'Casa en alquiler',period:'¿Cuánto podría generar una casa en 30 días? Introduce la inversión y el precio por noche. Ajusta la ocupación y los gastos para comparar temporadas.',close:'Cerrar',calculation:'Cómo calculamos el retorno',
  investment:'Inversión inicial',rate:'Precio por noche',occupancy:'Ocupación',opex:'Gastos operativos',
  payback:'Plazo de recuperación',months:{one:'mes',other:'meses'},
  nights:'Noches reservadas',revenue:'Ingresos',net:'Tras descontar gastos',
  step:'paso',request:'Consultar el cálculo',method:'Cómo se calcula',
  formula:'Promedio de noches = 30 × ocupación. Ingresos = noches × precio por noche. Restamos de los ingresos el porcentaje de gastos y dividimos la inversión inicial por el importe mensual restante. Redondeamos el plazo al mes superior.',
  limits:'El precio y la ocupación se mantienen constantes todo el año. Los impuestos, las cuotas del préstamo y las reparaciones mayores no se calculan por separado.'
 }
};

function control(id,key){
 const {min,max,step,unit}=fields[key];
 return `<div class="stay-field" data-stay-field="${key}">
  <div class="stay-line">
   <label for="${id}-scale" data-stay-text="${key}"></label>
   <label class="stay-exact">
    <input type="text" inputmode="numeric" autocomplete="off" spellcheck="false" aria-describedby="${id}-hint">
    <span aria-hidden="true">${unit}</span>
   </label>
  </div>
  <input class="stay-scale" id="${id}-scale" type="range" min="${min}" max="${max}" step="${step}" aria-describedby="${id}-hint">
  <small class="stay-hint" id="${id}-hint"></small>
 </div>`;
}

// Accept plain integers and the grouped figures shown in any of the three locales.
function readNumber(text){
 const value=text.trim();
 if(!/^\d+$/.test(value)&&!/^\d{1,3}(?:[\s,.]\d{3})+$/.test(value))return;
 const n=Number(value.replace(/[\s,.]/g,''));
 if(Number.isSafeInteger(n))return n;
}

let count=0;
export function mountStayCalculator(element,{lang='ru',investment,onRequest}={}){
 const id='stay-'+(++count);
 const keys=Object.keys(fields),metrics=['nights','revenue','net'];
 element.classList.add('stay-calculator');
 element.setAttribute('aria-labelledby',id);
 element.innerHTML=`
  <div class="stay-edit">
   <div class="stay-heading">
    <h2 id="${id}" data-stay-text="title"></h2>
    <p data-stay-text="period"></p>
   </div>
   <div class="stay-fields">${keys.map(k=>control(id+'-'+k,k)).join('')}</div>
  </div>
  <div class="stay-result">
   <div class="stay-term" role="status" aria-atomic="true">
    <p data-stay-text="payback"></p>
    <p class="stay-duration"><span class="stay-number"></span> <span class="stay-unit"></span></p>
   </div>
   <dl class="stay-metrics">${metrics.map(k=>`<div class="stay-line"><dt data-stay-text="${k}"></dt><dd data-stay-total="${k}"></dd></div>`).join('')}</dl>
   <p class="stay-assumptions" data-stay-text="note"></p>
   <div class="stay-actions">
    <button type="button" class="primary" data-stay-text="request"></button>
    <button type="button" class="method-trigger" aria-haspopup="dialog" aria-controls="${id}-method" data-stay-text="method"></button>
    <dialog class="site-dialog method" id="${id}-method" aria-labelledby="${id}-heading">
     <div class="method-heading">
      <h2 id="${id}-heading" data-stay-text="calculation"></h2>
      <button type="button" class="close-method" autofocus><svg aria-hidden="true"><use href="#plus"/></svg></button>
     </div>
     <p data-stay-text="formula"></p>
     <p data-stay-text="limits"></p>
    </dialog>
   </div>
  </div>`;

 const find=selector=>element.querySelector(selector);
 calculationNote(element);
 const term=find('.stay-number'),unit=find('.stay-unit');
 const totals=Object.fromEntries(metrics.map(key=>[key,find('[data-stay-total="'+key+'"]')]));
 const controls={};
 let values=calculateStay({investment}),words,format,plural,draft;
 const summary=()=>({...values});
 function paintTotals(){
  const months=String(values.months);
  if(term.textContent!==months){
   term.textContent=months;
   term.classList.toggle('stay-long',months.length>3);
  }
  const suffix=words.months[plural.select(values.months)]??words.months.other;
  if(unit.textContent!==suffix)unit.textContent=suffix;
  for(const key of metrics)totals[key].textContent=format(values[key])+(key==='nights'?'':' ₽');
 }
 function paintField(key,editing=false){
  const {range,exact}=controls[key],value=values[key],{unit,min,max}=fields[key];
  range.value=String(value);
  range.style.setProperty('--stay-progress',100*(value-min)/(max-min)+'%');
  range.setAttribute('aria-valuetext',format(value)+' '+unit);
  if(!editing)exact.value=format(value);
 }
 function update(key,number,editing){
  values=calculateStay({...values,[key]:number});
  paintField(key,editing);
  paintTotals();
 }
 for(const key of keys){
  const row=find('[data-stay-field="'+key+'"]');
  const exact=row.querySelector('input[type=text]'),range=row.querySelector('input[type=range]');
  controls[key]={range,exact,hint:row.querySelector('small')};
  range.oninput=range.onchange=()=>{
   if(values[key]!==range.valueAsNumber)update(key,range.valueAsNumber);
  };
  // Keep incomplete input editable. Commit an off-grid value only on blur
  // or Enter. An empty field restores the value before editing.
  let original;
  exact.onfocus=()=>{
   draft=exact;original=values[key];
   exact.value=String(original);
   exact.select();
  };
  exact.oninput=()=>{
   const n=readNumber(exact.value);
   if(n===onGrid(key,n))update(key,n,true);
  };
  exact.onblur=()=>{
   draft=null;
   update(key,readNumber(exact.value)??original);
  };
  exact.onkeydown=event=>{
   if(event.isComposing)return;
   if(event.key==='Escape'||event.key==='Enter'){
    event.preventDefault();
    if(event.key==='Escape')exact.value=String(original);
    exact.blur();
   }
  };
 }
 function setLanguage(language){
  draft?.blur();
  element.lang=Object.hasOwn(copy,language)?language:'ru';
  words=copy[element.lang];
  find('.close-method').setAttribute('aria-label',words.close);
  format=new Intl.NumberFormat(element.lang,{useGrouping:'always'}).format;
  plural=new Intl.PluralRules(element.lang);
  for(const node of element.querySelectorAll('[data-stay-text]'))node.textContent=words[node.dataset.stayText];
  for(const key of keys){
   const {min,max,step,unit}=fields[key],{exact,hint}=controls[key];
   exact.setAttribute('aria-label',words[key]+', '+unit);
   hint.textContent=format(min)+'–'+format(max)+' '+unit+' · '+words.step+' '+format(step)+' '+unit;
   paintField(key);
  }
  paintTotals();
 }
 function setInvestment(rubles){
  if(!Number.isFinite(rubles))return;
  if(draft===controls.investment.exact)draft.blur();
  update('investment',rubles);
 }
 const request=find('[data-stay-text="request"]');
 request.hidden=typeof onRequest!=='function';
 request.onclick=()=>{
  draft?.blur();
  onRequest?.(summary());
 };
 setLanguage(lang);
 return {setLanguage,setInvestment,summary};
}
