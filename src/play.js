import {preset,layout,exterior,append,resizeCount} from './composition.js';
import {MAX_BAYS,bayStep,totalLength} from './section-shell.js';
import {dist} from './geometry.js';
const $=q=>document.querySelector(q),f=(n,d=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d}),stamp=()=>JSON.stringify({c,active}),demo=new URLSearchParams(location.search).get('demo')==='triple',key=demo?'gran-triple-demo-v1':'gran-composition-v1';
let c=preset('row',1),active=1,m,stage,frame=0,history=[];let filled=false;try{filled=localStorage.getItem('gran-play-faces')==='1'}catch{}
Object.assign(c.nodes[0],{size:demo?3:1,kit:true});
try{const old=demo?null:JSON.parse(localStorage.getItem(key));if(old&&['row','court','temple'].includes(old.c.type)&&old.c.nodes.length>=1&&old.c.nodes.length<=8&&old.c.nodes.every((n,i)=>Number.isInteger(n.id)&&(n.size==null||[1,2,3].includes(n.size))&&[n.bays,n.savedBays].every(b=>b==null||Number.isInteger(b)&&b>=1&&b<=MAX_BAYS)&&['w','l','h'].every(k=>Number.isFinite(n[k])&&n[k]>=.1&&n[k]<=1000)&&(i===0||old.c.nodes.slice(0,i).some(p=>p.id===n.parent)))&&Number.isFinite(old.c.join)){c=old.c;active=c.nodes.some(n=>n.id===old.active)?old.active:c.nodes[0].id}}catch{}
const node=()=>c.nodes.find(n=>n.id===active),store=()=>{try{localStorage.setItem(key,stamp())}catch{}};
function remember(){const s=stamp();if(history.at(-1)!==s){history.push(s);if(history.length>50)history.shift()}$('#undo').disabled=!history.length}
function undo(){if(!history.length)return;({c,active}=JSON.parse(history.pop()));update();store()}
$('#undo').onclick=undo;
function panel(open,focus=false){$('#panel').hidden=!open;$('#workspace').classList.toggle('folded',!open);$('#showPanel').hidden=open;$('#showPanel').setAttribute('aria-expanded',String(open));if(focus)$('#'+(open?'hidePanel':'showPanel')).focus({preventScroll:true})}
const mobile=matchMedia('(max-width:650px)');panel(!mobile.matches);mobile.addEventListener('change',()=>panel(!mobile.matches));$('#showPanel').onclick=()=>panel(true,true);$('#hidePanel').onclick=()=>panel(false,true);
const controls={};
function slider(k,parent,label,min,max,step,unit){
 const wrap=document.createElement('div');wrap.className='slider';wrap.innerHTML='<div class="fieldline"><label for="r-'+k+'">'+label+'</label><span class="val"><input id="n-'+k+'" aria-label="'+label+', точное значение" type="number" step="'+step+'" min="'+min+'" max="'+(parent==='#dimensions'?1000:max)+'"><em>'+unit+'</em></span></div><input id="r-'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">';
 $(parent).append(wrap);const input=$('#n-'+k),range=$('#r-'+k);controls[k]={input,range,min,max,unit};
 range.onpointerdown=remember;range.onkeydown=e=>{if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(e.key))remember()};
 range.oninput=()=>change(k,+range.value);range.onchange=store;
 input.onchange=()=>{const v=input.valueAsNumber;if(!Number.isFinite(v)||!input.validity.valid){input.reportValidity();sync();return}remember();change(k,v);store()};
 if(parent==='#dimensions'){input.step='any'}
}
slider('count','#compositionControls','Количество',1,8,1,'шт.');slider('join','#compositionControls','Глубина стыка',0,3,.05,'м');
for(const [k,l,max] of [['w','Ширина',12],['l','Длина',16],['h','Высота',9]])slider(k,'#dimensions',l,.1,max,.05,'м');
slider('bays','#bayControl','Средние секции',1,MAX_BAYS,1,'шт.');
function setMode(lock){const n=node();if(!!n.bays===lock)return;remember();if(lock){n.bays=n.savedBays||1}else{n.savedBays=n.bays;delete n.bays}update();store()}
document.querySelectorAll('#lengthMode button').forEach(el=>el.onclick=()=>setMode(el.dataset.bays==='on'));
document.querySelectorAll('#houseSize button').forEach(el=>el.onclick=()=>{const size=+el.dataset.size;if(node().size===size)return;remember();node().size=size;node().kit??=true;update();store()});
$('#stockMode').onchange=e=>{remember();node().kit=e.target.value==='whole';node().size??=1;update();store()};
function joinMax(){const limits=c.nodes.slice(1).filter(n=>n.dir!=='top').map(n=>{const p=c.nodes.find(a=>a.id===n.parent),k=['left','right'].includes(n.dir)?'w':'l';return .75*Math.min((k==='l'?totalLength(p):p.w)*(p.size||1),(k==='l'?totalLength(n):n.w)*(n.size||1))});
 return Math.min(3,Math.max(.05,Math.floor(Math.min(3,...limits)*20)/20))}
function sync(){const jmax=joinMax();c.join=Math.min(c.join,jmax);
 for(const [k,ct] of Object.entries(controls)){
 const v=k==='bays'?(node().bays||1):k==='count'?c.nodes.length:k==='join'?c.join:node()[k],max=k==='join'?jmax:Math.max(ct.max,v);ct.range.max=max;ct.range.value=v;ct.input.value=v;if(k==='join')ct.input.max=max;
 ct.range.disabled=ct.input.disabled=k==='join'&&c.nodes.length===1;
 ct.range.style.setProperty('--fill',100*(v-ct.min)/(max-ct.min)+'%');ct.range.setAttribute('aria-valuetext',f(v,3)+' '+ct.unit)}
 const n=node(),size=n.size||1,locked=!!n.bays;
 $('#stockMode').value=n.kit===false?'trim':'whole';$('#houseDimensions').textContent=[n.w,totalLength(n),n.h].map(v=>f(v*size)).join(' × ')+' м';
 $('#templateInfo').textContent=size===1?'Исходный размер':'Исходные панели и доборные детали';
 for(const b of $('#houseSize').children)b.setAttribute('aria-pressed',String(+b.dataset.size===size));
 $('#dimensions').hidden=locked;$('#sectionDimensions').hidden=!locked;
 for(const btn of $('#lengthMode').children)btn.setAttribute('aria-pressed',String((btn.dataset.bays==='on')===locked));
 if(locked){$('#bayLength').textContent=f(totalLength(n),3)+' м';$('#bayNote').textContent='Шаг '+f(bayStep(n),3)+' м';controls.bays.range.setAttribute('aria-valuetext',n.bays+' шт., длина '+f(totalLength(n),3)+' м')}
 $('#growLeft').disabled=$('#growRight').disabled=c.nodes.length>=8;const occupied=c.nodes.some(n=>n.parent===active&&n.dir==='top');$('#growTop').disabled=occupied||c.nodes.length>=8;$('#growTop').title=occupied?'Здесь уже есть верхний купол':'Добавить сверху на выбранный купол';$('#undo').disabled=!history.length;
 document.querySelectorAll('#presets button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.form===c.type)));
 const pick=$('#domeSelect');pick.replaceChildren(...c.nodes.map(n=>new Option((n.dir==='top'?'Верхний':'Купол')+' '+n.id,n.id)));pick.value=active;
}
function change(k,v){if(k==='count'){const len=c.nodes.length;resizeCount(c,v);for(const n of c.nodes.slice(len))Object.assign(n,{size:1,kit:true});if(!node())active=c.nodes.at(-1).id}else if(k==='join')c.join=v;else node()[k]=v;update()}
function spec(){const t=m?.parts.find(p=>p.id===active)?.template;if(!t)return;
 if(t.strict){$('#templateInfo').textContent=t.cut?'Панели в местах соединения подрезаны: '+t.cut:'Целые секции: '+t.carriers+' · без подрезок';return}
 $('#templateInfo').textContent='Шаблон '+f(t.w,2)+' × '+f(t.l,2)+' м · целых '+t.whole+' · подрезок '+t.cut}
function select(id){if(!c.nodes.some(n=>n.id===id))return;active=id;sync();spec();stage?.selectDome(active);$('#seatWarning').hidden=!m?.parts.find(p=>p.id===active)?.overhang;store()}
let valid=stamp();
function update(){sync();if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;try{m=exterior(layout(c));valid=stamp();$('#sizeError').hidden=true}catch(e){if(!(e instanceof RangeError))throw e;({c,active}=JSON.parse(valid));if(!m){for(const n of c.nodes){delete n.size;delete n.kit}m=exterior(layout(c));valid=stamp()}sync();store();$('#sizeError').textContent=e.message+'. Сохранён предыдущий размер.';$('#sizeError').hidden=false}spec();stage?.show(m,active);
 const dim=[m.dim.w,m.dim.l,m.dim.h].map(v=>f(v)).join(' × ')+' м';$('#sizeHud').textContent=dim;
 $('#seatWarning').hidden=!m.parts.find(p=>p.id===active)?.overhang;
 const line=(l,v)=>'<div class="row"><span>'+l+'</span><b>'+v+'</b></div>';
 $('#numbers').innerHTML=line('Основание на земле',f(m.footprint)+' м²')+line('Наружная поверхность¹',f(m.area)+' м²')+line('Объём',f(m.volume)+' м³')+line('Длина рёбер',f(m.length)+' м')+line('В том числе стыки',f(m.edges.filter(e=>e.seam).reduce((s,e)=>s+dist(e.a,e.b),0))+' м')+'<small>¹ Без основания на земле.</small>'})}
$('#domeSelect').onchange=e=>select(+e.target.value);
document.querySelectorAll('#presets button').forEach(el=>el.onclick=()=>{remember();c=preset(el.dataset.form);for(const n of c.nodes)Object.assign(n,{size:1,kit:true});active=c.type==='temple'?c.nodes[1].id:c.nodes[0].id;update();store()});
for(const [id,d] of [['growLeft','left'],['growRight','right'],['growTop','top']])$('#'+id).onclick=()=>{if(c.nodes.length>=8)return;remember();const added=append(c,d,active);Object.assign(added,{size:1,kit:true});active=added.id;update();store()};
function surface(){if(stage)stage.setFilled(filled);$('#surfaceView').setAttribute('aria-pressed',String(filled))}
$('#surfaceView').onclick=()=>{filled=!filled;surface();try{localStorage.setItem('gran-play-faces',filled?'1':'0')}catch{}};
$('#fit').onclick=()=>stage?.fit(true);
$('#saveEdges').onclick=()=>{if(!m)return;const csv='\uFEFF№;Купола;Тип;Длина по контуру, мм\r\n'+m.edges.map((e,i)=>[i+1,e.owners.join('/'),e.seam?'Стык':'Ребро',f(dist(e.a,e.b)*1000,1).replace(/\s/g,'')].join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='gran-contours.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
try{const {ExteriorStage}=await import('./exterior-stage.js');stage=new ExteriorStage($('#canvas'),id=>{select(id);if(mobile.matches)panel(true)})}catch(e){console.warn(e);$('.viewer').insertAdjacentHTML('beforeend','<small class="fallback">Для 3D нужен WebGL 2. Размеры и замеры доступны справа.</small>')}
let cutaway=false;try{cutaway=localStorage.getItem('gran-play-cutaway')==='1'}catch{}
function applyCutaway(){stage?.setCutaway(cutaway);$('#cutawayView').setAttribute('aria-pressed',String(cutaway))}
$('#cutawayView').onclick=()=>{cutaway=!cutaway;applyCutaway();try{localStorage.setItem('gran-play-cutaway',cutaway?'1':'0')}catch{}};
surface();applyCutaway();update();

$('#sheetsPdf').onclick=async()=>{const btn=$('#sheetsPdf'),msg=$('#pdfStatus');btn.disabled=true;msg.textContent='Готовим листы…';
 try{const snapshot=exterior(layout(c)),{makeReport}=await import('./report.js'),file=await makeReport(snapshot);
 const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='Грань — чертежи.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);msg.textContent=''}
 catch(e){console.error(e);msg.textContent='Не удалось создать PDF. Попробуйте ещё раз.'}finally{btn.disabled=false}
};
