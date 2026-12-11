import {rampProfile} from './terrace-descent.js';
import {deckDrop,stairProfile,nearestEntry} from './entry-preview.js';
import {openings,leaves,sides,approaches,approachOf,dimensions,entryDimensions,defaultCanopyWidth,normalizeAccessories} from './accessory-state.js';

export function initAccessories({stage, getConfig, commit, slider, tr, glassControls, refreshSlider}) {
  const host = document.getElementById('accessoryControls');
  host.style.display = 'contents';
  host.innerHTML = `
    <label class="inline-field"><span></span><select id="terracePreset"></select></label>
    <div id="deckControls"></div>
    <label class="inline-field"><span></span><select id="accessoryApproach"></select></label>
    <div id="rampControls"></div>
    <label class="inline-field"><span></span><span class="val"><input id="slopePercent" type="number" step="any" min="0.01"><em>%</em></span></label>
    <small id="rampGrade" role="status"></small>
    <small id="accessoryNotice"></small>
    <label class="check"><input type="checkbox" id="heatedFloor"><span></span></label>
    <label class="inline-field"><span></span><select id="accessoryEntry"></select></label>
    <label class="inline-field"><span></span><select id="entryLeaf"></select></label>
    <div id="openingSize"></div><div id="entryPosition"></div>
    <button id="placeEntry" type="button" aria-pressed="false"></button>
    <small id="entryFit" role="status"></small><button type="button" id="findEntry"></button>
    <label class="check"><input type="checkbox" id="entryVestibule"><span></span></label>
    <label class="check"><input type="checkbox" id="accessoryCanopy"><span></span></label>
    <div id="porchSize"></div><div id="roofSize"></div><button id="resetRoof" type="button"></button><small id="panelTotals"></small><button type="button" id="entryCsv"></button>
    <label class="check"><input type="checkbox" id="accessoryFurniture"><span></span></label>
    <label class="inline-field"><span></span><select id="furnitureSide"></select></label>
    <div id="furnitureRotation"></div>
    <small id="furnitureNotice" role="status"></small>`;
  const fields = [
    ['heatedFloor','heatedFloor',['Заливной пол внутри','Poured floor inside']],
    ['opening','accessoryEntry',['Проём','Opening'],openings],
    ['leaf','entryLeaf',['Дверь','Door'],leaves],
    ['vestibule','entryVestibule',['Тамбур','Vestibule']],
    ['canopy', 'accessoryCanopy', ['Козырёк', 'Canopy']],
    ['approach', 'accessoryApproach', ['Спуск', 'Access'], approaches],
    ['furniture', 'accessoryFurniture', ['Два кресла и столик', 'Two chairs and a table']],
    ['furnitureSide', 'furnitureSide', ['Сторона террасы', 'Terrace side'], sides]
  ];
  const read = () => {
    const v=normalizeAccessories(getConfig().accessories);
    return {opening:v.entry==='none'?'none':'rect',leaf:v.entry==='round'?'round':'glass',
      vestibule:v.entry==='porch',position:({front:0,right:25,back:50,left:75})[v.side],...v};
  };
  const number = (n,digits=1) => n.toFixed(digits).replace('.',tr(',', '.'));
  const slope = host.querySelector('#slopePercent'), grade = host.querySelector('#rampGrade');
  const terrace=host.querySelector('#terracePreset');
  const choicesByWidth=[['0','Без террасы','No terrace'],['1','Узкая · 1 м','Narrow · 1 m'],['2.5','Обычная · 2,5 м','Standard · 2.5 m'],['4','Широкая · 4 м','Wide · 4 m'],['custom','Свой размер','Custom width']];
  for(const [key] of choicesByWidth)terrace.add(new Option('',key));
  terrace.onchange=()=>{
    if(terrace.value==='custom'){
      host.querySelector('#n-deck').focus();
      host.querySelector('#n-deck').select();
      terrace.value=String(read().deck);
      if(!terrace.value)terrace.value='custom';
    }else commit(()=>write('deck',Number(terrace.value)));
  };
  function write(key, value) {
    const config = getConfig();
    const next={...read(),[key]:value};
    if(key==='approach'&&value!=='none'&&next.opening==='none')next.opening='rect';
    if(key==='opening'&&value==='none')next.approach='none';
    config.accessories=normalizeAccessories(next);
    if(['deck','approach','rampLength','rampWidth','furniture','furnitureSide','furnitureAngle'].includes(key)&&!current()?.filled)
      document.querySelector('#surfaceView').click();
    syncAccessories();
  }
  for (const [key, id, , choices] of fields) {
    const field = host.querySelector('#' + id);
    if (choices) for (const value of Object.keys(choices)) field.add(new Option('', value));
    field.onchange = () => {
      const value = choices ? field.value : field.checked;
      commit(() => write(key, value));
    };
  }
  for (const [key, {label, min, max}] of Object.entries(dimensions)) {
    slider(key, key === 'deck' ? '#deckControls' : '#rampControls', label[0], {
      min, max, step: .1, unit: 'м', quick: true,
      label: () => key==='rampWidth' && approachOf(read())==='stairs' ? tr('Ширина ступеней','Stair width') : tr(...label),
      read: () => read()[key], write: value => write(key, value)
    });
  }
  slider('porchDepth','#porchSize','Глубина тамбура',{min:.5,max:1.5,step:.1,unit:'м',quick:true,
    label:()=>tr('Глубина тамбура','Vestibule depth'),read:()=>read().porchDepth??.5,write:v=>write('porchDepth',v)});
  const current=()=>typeof stage==='function'?stage():stage;
  for(const [key,{label,min,max,initial}] of Object.entries(entryDimensions)){
    const roof=key.startsWith('canopy');
    slider(key,roof?'#roofSize':'#openingSize',label[0],{
      min:min*100,max:max*100,step:.1,unit:'см',quick:true,
      label:()=>key==='openingHeight'&&read().opening!=='facet'?tr('Высота проёма','Opening height'):tr(...label),
      read:()=>{
        const v=read(),view=current(),dims=view?.entryPreview?.userData.dimensions;
        const actual=key==='canopyWidth'?dims?.canopyWidth:key==='canopyRun'?dims?.projection:null;
        return Math.round(1000*(v[key]??actual??initial??defaultCanopyWidth(v,view?.model?.system)))/10;
      },
      write:value=>write(key,value/100)
    });
  }
  const reset=host.querySelector('#resetRoof'),find=host.querySelector('#findEntry');
  reset.onclick=()=>commit(()=>{
    const v=read();
    delete v.canopyWidth;delete v.canopyRun;
    getConfig().accessories=normalizeAccessories(v);syncAccessories();
  });
  find.onclick=()=>{
    const view=current(),m=view?.model;
    if(!m)return;
    const position=nearestEntry(view.plans,read(),m.faces,{system:m.system,hd6:m.hd6,hd6Scale:m.hd6Scale,firstFloor:m.firstFloor,skirtHeight:m.skirtHeight,
      width:m.rails.settings?.width,depth:m.rails.effectiveDepth});
    if(position==null){
      host.querySelector('#entryFit').textContent=tr('На этом контуре с шагом 1% подходящее место не найдено. Уменьшите проём или измените козырёк.',
        'No fit found along this perimeter at 1% intervals. Reduce the opening or adjust the canopy.');
    }else commit(()=>write('position',position));
  };
  slider('furnitureAngle','#furnitureRotation','Поворот мебели',{
    min:-180,max:180,step:1,unit:'°',quick:true,label:()=>tr('Поворот мебели','Furniture rotation'),
    read:()=>read().furnitureAngle??0,write:value=>write('furnitureAngle',value)
  });
  slider('position','#entryPosition','По периметру',{
    min:0,max:100,step:.1,unit:'%',quick:true,label:()=>tr('По периметру','Along perimeter'),
    read:()=>read().position,write:value=>write('position',value)
  });
  const place=host.querySelector('#placeEntry');
  const finish=()=>{
    const view=current();
    if(view)view.placeEntry=null;
    place.setAttribute('aria-pressed','false');
    document.querySelector('#canvas').classList.remove('entry-pick');
    place.textContent=tr('Указать на доме','Place on house');
  };
  place.onclick=()=>{
    const view=current();
    if(!view||view.placeEntry){finish();return}
    view.exitInterior?.();
    if(!view.filled)document.querySelector('#surfaceView').click();
    if(document.querySelector('#editGlass').getAttribute('aria-pressed')==='true')document.querySelector('#editGlass').click();
    view.endPortPick();
    view.placeEntry=hit=>{
      if(!hit)return;
      finish();
      commit(()=>{
        getConfig().accessories=normalizeAccessories({...read(),position:hit.position,loop:hit.loop});
        syncAccessories();
      });
    };
    document.querySelector('#canvas').classList.add('entry-pick');
    place.setAttribute('aria-pressed','true');
    place.textContent=tr('Нажмите на фасад · Отмена','Tap the facade · Cancel');
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&current()?.placeEntry)finish()});
  document.querySelector('#editGlass').addEventListener('click',finish);
  slope.onchange = () => {
    const requested = slope.valueAsNumber;
    if(!Number.isFinite(requested)||requested<=0){syncAccessories();return}
    const run = 100*deckDrop/requested;
    const {min,max} = dimensions.rampLength;
    if(run<min || run>max){
      syncAccessories();
      grade.textContent = tr('Нужна длина ','Required run ')+number(run,2)+tr(' м. Диапазон 1–15 м.',' m. Range 1–15 m.');
      return;
    }
    commit(()=>write('rampLength',run));
    refreshSlider?.('rampLength');
  };
  function syncAccessories() {
    const values = read(), hasEntry = values.entry !== 'none';
    terrace.previousElementSibling.textContent=tr('Терраса','Terrace');
    for(const [i,[,ru,en]] of choicesByWidth.entries())terrace.options[i].textContent=tr(ru,en);
    terrace.value=String(values.deck);
    if(!terrace.value)terrace.value='custom';
    refreshSlider?.('deck');
    const approach = hasEntry ? approachOf(values) : 'none';
    for (const [key, id, caption, choices] of fields) {
      const field = host.querySelector('#' + id);
      field.parentElement.hidden = key==='furnitureSide' ? !values.furniture :
        ['leaf','vestibule','canopy'].includes(key) && !hasEntry;
      field.parentElement.querySelector('span').textContent = tr(...caption);
      if (choices) {
        for (const option of field.options) option.textContent = tr(...choices[option.value]);
        field.value = key==='approach' ? approachOf(values) : values[key]??'front';
      } else field.checked = key==='heatedFloor' ? values.heatedFloor!==false : Boolean(values[key]);
    }
    host.querySelector('#porchSize').hidden=!hasEntry||!values.vestibule;
    host.querySelector('#roofSize').hidden=!hasEntry||!values.canopy;
    host.querySelector('#openingSize').hidden=!hasEntry;
    reset.hidden=!hasEntry||!values.canopy||(values.canopyWidth==null&&values.canopyRun==null);
    reset.textContent=tr('Авторазмер козырька','Auto-size canopy');
    refreshSlider?.('porchDepth');
    grade.hidden = host.querySelector('#rampControls').hidden = approach==='none';
    host.querySelector('#r-rampLength').closest('.slider').hidden = approach!=='ramp';
    refreshSlider?.('rampWidth');
    slope.closest('label').hidden = approach!=='ramp';
    slope.closest('label').querySelector('span').textContent = tr('Средний уклон','Average slope');
    slope.value = (100*deckDrop/values.rampLength).toFixed(1);
    if(approach==='stairs'){
      const {rises,rise,tread,run}=stairProfile();
      grade.textContent = tr('Подъёмов ','Risers ')+rises+' × '+number(rise*1000,1)+
        tr(' мм · проступь ',' mm · tread ')+Math.round(tread*1000)+tr(' мм · вылет ',' mm · run ')+number(run,2)+tr(' м',' m');
    }else{
      const profile=rampProfile(values.rampLength);
      grade.textContent = tr('Макс. уклон ','Peak slope ')+number(profile.grade*100,1)+'% · '+tr('Длина ','Length ')+number(profile.length,2)+
        tr(' м · перепад ',' m · rise ')+number(deckDrop,3)+tr(' м',' m');
    }
    host.querySelector('#accessoryNotice').hidden=!hasEntry;
    host.querySelector('#accessoryNotice').textContent = tr(
      'Размеры проёма указаны до установки коробки. Жёсткость обвязки требует проверки.',
      'Opening dimensions exclude the door frame. Framing stiffness requires verification.'
    );
    const view=current();
    view?.setAccessories(values);
    for(const key of Object.keys(entryDimensions))refreshSlider?.(key);
    glassControls?.();
    place.hidden=host.querySelector('#entryPosition').hidden=!hasEntry;
    refreshSlider?.('position');
    if(!hasEntry||!view?.filled||!view.placeEntry)finish();
    const fit=host.querySelector('#entryFit');
    fit.hidden=!hasEntry||!view?.model;
    fit.textContent=!view?.entryPreview?tr('Проём не помещается. Сдвиньте вход или измените дом.','Opening does not fit. Move it or resize the house.'):
      tr('Проём ','Opening ')+number(values.openingWidth??1.04,3)+' × '+number((values.openingHeight??2.16)+(values.opening==='facet'?.2:0),3)+tr(' м',' m')+
      (view.entryRails?.size?tr(' · Рёбер у проёма — ',' · Affected rails — ')+view.entryRails.size+'.':'');
    const info=view?.entryPreview?.userData,totals=host.querySelector('#panelTotals');
    if(info?.dimensions?.sidelightWidth>0)fit.textContent+=tr(' Боковое окно ',' Sidelight ')+number(info.dimensions.sidelightWidth*1000,0)+tr(' мм · весь блок ',' mm · assembly ')+number(info.dimensions.assemblyWidth,3)+tr(' м.',' m.');
    if(info?.facadeSeat)fit.textContent+=info.facadeSeat.single?tr(' Основание на одной грани.',' Base spans one facet.'):tr(' Основание затрагивает соседние грани.',' Base spans adjacent facets.');
    const tooNarrow=values.canopy&&values.canopyWidth!=null&&values.canopyWidth+1e-8<(values.openingWidth??1.04)+2*(view?.model?.rails?.settings?.width??95)/1000;
    find.hidden=!hasEntry||!view?.model||tooNarrow||!!(info?.portal&&(!values.canopy||info.roof));
    find.textContent=tr('Найти ближайшее место','Find nearest fit');
    totals.hidden=!hasEntry||!info?.reveals;
    const csv=host.querySelector('#entryCsv');
    csv.hidden=totals.hidden||info?.canopyFits===false;
    csv.textContent=tr('Геометрия входа · CSV','Entry geometry · CSV');
    csv.onclick=()=>{
      const rows=[tr('Панель;Площадь м²;Ребро мм;X1 мм;Y1 мм;Z1 мм;X2 мм;Y2 мм;Z2 мм','Panel;Area m²;Edge mm;X1 mm;Y1 mm;Z1 mm;X2 mm;Y2 mm;Z2 mm')];
      for(const set of [info.reveals,info.roof]){
        for(const panel of set?.panels??[])panel.edges.forEach(({a,b,length},i)=>{
          rows.push([panel.kind,i?'':number(panel.area,5),...[length,...a,...b].map(x=>number(x*1000,2))].join(';'));
        });
      }
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}));
      link.download='entry-geometry.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    };
    totals.textContent=[info?.reveals&&tr('Откосы','Returns')+' · '+info.reveals.panels.length+' · '+number(info.reveals.area,2)+tr(' м²',' m²'),info?.roof&&tr('Козырёк','Canopy')+' · '+info.roof.panels.length+' · '+number(info.roof.area,2)+tr(' м² · вылет ',' m² · projection ')+number(info.projection,2)+tr(' м',' m')].filter(Boolean).join(' / ');
    if(info?.dimensions?.porchDepth>(values.porchDepth??.5)+.0005)
      fit.textContent+=tr(' Тамбур вынесен за фасад до ',' Vestibule extended to clear the facade to ')+number(info.dimensions.porchDepth,3)+tr(' м.',' m.');
    if(info?.floorBeyondDeck)fit.textContent+=tr(' Пол тамбура выходит за настил. Требуется отдельная опора.',' Vestibule floor extends beyond the deck and requires separate support.');
    if(info?.canopyFits===false)fit.textContent+=tooNarrow?
      tr(' Козырёк уже проёма с обвязкой. Увеличьте ширину.',' Canopy is narrower than the framed opening. Increase its width.'):
      tr(' Козырёк не помещается. Включите авторазмер или сдвиньте вход.',' Canopy does not fit. Auto-size it or move the entrance.');
    host.querySelector('#furnitureRotation').hidden = !values.furniture;
    const notice=host.querySelector('#furnitureNotice');
    notice.hidden = !values.furniture || !view?.filled || !!view.furniturePreview;
    notice.textContent = tr('Нет места для мебели. Увеличьте настил или смените сторону.','No space for furniture. Extend the deck or choose another side.');
  }
  return syncAccessories;
}
