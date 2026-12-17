// Air in the pool hall, not inside a steam room. Temperatures in °C.
// Sonntag/Magnus over liquid water, the air input stays within 5–45°C.
// No inference of surface temperature from the style or the climate.
export function poolReadings(raw){
 const value=(n,lo,hi,base)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,Math.round(n*10)/10)):base;
 return {
  poolAir:value(raw.poolAir,5,45,28),poolRH:value(raw.poolRH,1,100,55),
  poolSurface:value(raw.poolSurface,-45,60,null)
 };
}

export function condensation(values){
 const {poolAir:t,poolRH:rh,poolSurface:surface}=poolReadings(values);
 const alpha=Math.log(rh/100)+17.62*t/(243.12+t);
 const dew=243.12*alpha/(17.62-alpha);
 const margin=surface===null?null:surface-dew;
 const condition=margin===null?'unknown':margin<=1e-8?'wet':margin<2?'close':'above';
 return {dew,margin,condition};
}

function moistureResult(opt,t){
 const {dew,condition,margin}=condensation(opt);
 const fmt=v=>v.toFixed(1).replace('.',t(',','.'))+' °C';
 const note={
  unknown:t('Введите температуру стекла или стыка со стороны зала.','Enter the temperature of the glass or joint facing the hall.'),
  wet:t('Поверхность у точки росы или холоднее. Возможен конденсат.','Surface at or below the dew point. Condensation possible.'),
  close:t('До точки росы меньше 2 °C. Проверьте стыки и холодные края стекла.','Less than 2 °C to the dew point. Check joints and glazing edges.'),
  above:t('Указанная поверхность теплее точки росы. Остальные стыки проверьте отдельно.','The specified surface is above the dew point. Check other joints separately.')
 };
 return {dew:fmt(dew),margin:margin===null?'':fmt(margin),warning:condition==='wet'||condition==='close',note:note[condition]};
}

// A change on blur precedes the click on the next field. Keep the inputs
// connected and update only the measured values, including the empty state.
export function updateMoisture(root,opt,t){
 const result=moistureResult(opt,t),section=root.querySelector('[data-section="humidity"]');
 section.querySelector('summary span').textContent=result.dew;
 section.querySelector('[data-dew]').textContent=result.dew;
 const margin=section.querySelector('[data-margin]');
 margin.hidden=!result.margin;
 margin.querySelector('b').textContent=result.margin;
 const note=section.querySelector('[aria-live]');
 note.classList.toggle('space-limit',result.warning);
 note.textContent=result.note;
}

export function moisturePanel(opt,t,row,section){
 const result=moistureResult(opt,t);
 const entry=(ru,en,k,min,max)=>'<label>'+t(ru,en)+'<input type="number" step="0.1" min="'+min+
  '" max="'+max+'" name="'+k+'" placeholder="—" value="'+(opt[k]??'')+'"></label>';
 return section('humidity','drop',t('Влажность в зале','Pool room humidity'),result.dew)+
  entry('Воздух, °C','Air, °C','poolAir',5,45)+entry('Влажность, %','Humidity, %','poolRH',1,100)+
  row(t('Точка росы','Dew point'),'<output data-dew>'+result.dew+'</output>')+entry('Поверхность, °C','Surface, °C','poolSurface',-45,60)+
  '<div data-margin'+(result.margin?'':' hidden')+'><span>'+t('Запас','Margin')+'</span><b>'+result.margin+'</b></div>'+
  '<p aria-live="polite" class="'+(result.warning?'space-limit':'')+'">'+result.note+'</p>'+
  '<p>'+t('Сценарные значения для зала. В парной нужен отдельный расчёт.','Scenario inputs for the pool hall. The sauna requires a separate study.')+'</p></details>';
}
