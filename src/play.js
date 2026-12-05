import {preset,layout,exterior,append,resizeCount,fitNeighbour} from './composition.js';
import {MAX_BAYS,lengthControl,stepLength,totalLength} from './section-shell.js';
import {defaultBearing} from './docking.js';
import {dist} from './geometry.js';
const $=q=>document.querySelector(q),f=(n,d=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d}),stamp=()=>JSON.stringify({c,active}),demo=new URLSearchParams(location.search).get('demo'),sample=['triple','joints'].includes(demo),key=sample?'gran-demo-'+demo:'gran-composition-v1';
let c=demo==='joints'?preset('court',4):preset('row',1),active=demo==='joints'?4:1,m,stage,frame=0,history=[];let filled=false;try{filled=localStorage.getItem('gran-play-faces')==='1'}catch{}
c.nodes[0].size=demo==='triple'?3:1;
try{const old=sample?null:JSON.parse(localStorage.getItem(key));if(old&&['row','court','temple'].includes(old.c.type)&&old.c.nodes.length>=1&&old.c.nodes.length<=8&&old.c.nodes.every((n,i)=>Number.isInteger(n.id)&&(n.size==null||[1,2,3].includes(n.size))&&[n.bays,n.savedBays].every(b=>b==null||Number.isInteger(b)&&b>=1&&b<=MAX_BAYS)&&['w','l','h'].every(k=>Number.isFinite(n[k])&&n[k]>=.1&&n[k]<=1000)&&(i===0||old.c.nodes.slice(0,i).some(p=>p.id===n.parent)))&&Number.isFinite(old.c.join)){c=old.c;active=c.nodes.some(n=>n.id===old.active)?old.active:c.nodes[0].id}}catch{}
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
slider('count','#compositionControls','Куполов в композиции',1,8,1,'шт.');slider('bearing','#jointAngle','Направление стыка',-180,180,5,'°');
for(const [k,l,max] of [['w','Ширина',12],['l','Длина основы',16],['h','Высота',9]])slider(k,'#dimensions',l,.1,max,.05,'м');
for(const [id,delta] of [['shortenDome',-1],['extendDome',1]])$('#'+id).onclick=()=>{const n=node(),s=lengthControl(n);if(delta<0?!s.canShorten:!s.canExtend)return;remember();stepLength(n,delta);update();store()};
document.querySelectorAll('#houseSize button').forEach(el=>el.onclick=()=>{const size=+el.dataset.size;if(node().size===size)return;remember();node().size=size;update();store()});
$('#growthMode').onchange=e=>{remember();node().growth=e.target.value;update();store()};
$('#matchReference').onclick=()=>{const p=layout(c).find(p=>p.id===active),ratio=.837/hexLengths(p).median,n=node();
 if(['w','h','l'].some(k=>n[k]*ratio<.1||n[k]*ratio>1000))return;
 remember();for(const k of ['w','h','l'])n[k]*=ratio;update();store()};
function hexLengths(part){const a=part.local.faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%6]))).sort((a,b)=>a-b);
 return {min:a[0],max:a.at(-1),median:(a[(a.length-1)>>1]+a[a.length>>1])/2}}
function sync(){
 $('#jointSettings').hidden=c.nodes.length===1;$('#jointAngle').hidden=!node().parent||node().dir==='top';
 for(const [k,ct] of Object.entries(controls)){
 const v=k==='count'?c.nodes.length:k==='bearing'?(node().bearing??defaultBearing[node().dir]??0):node()[k],max=Math.max(ct.max,v);ct.range.max=max;ct.range.value=v;ct.input.value=v;
 ct.range.style.setProperty('--fill',100*(v-ct.min)/(max-ct.min)+'%');ct.range.setAttribute('aria-valuetext',f(v,3)+' '+ct.unit)}
 const n=node(),size=n.size||1;
 $('#growthMode').value=n.growth==='scale'?'scale':'blocks';$('#houseDimensions').textContent=[n.w,totalLength(n),n.h].map(v=>f(v*size)).join(' × ')+' м';

 for(const b of $('#houseSize').children)b.setAttribute('aria-pressed',String(+b.dataset.size===size));
 const ext=lengthControl(n),step=f(ext.step,3)+' м';
 $('#bayLength').textContent=f(ext.length,3)+' м';
 for(const [id,sign,action,available] of [['shortenDome','−','Укоротить',ext.canShorten],['extendDome','+','Удлинить',ext.canExtend]]){
 const btn=$('#'+id);btn.textContent=sign+step;btn.setAttribute('aria-label',action+' выбранный купол на '+step);btn.disabled=!available}
 const note=$('#bayNote');note.hidden=!ext.added;note.textContent=ext.added?'Длина сторон блоков тоже меняется.':'';
 $('#growLeft').disabled=$('#growRight').disabled=c.nodes.length>=8;const occupied=c.nodes.some(n=>n.parent===active&&n.dir==='top');$('#growTop').disabled=occupied||c.nodes.length>=8;$('#growTop').title=occupied?'Здесь уже есть верхний купол':'Добавить сверху на выбранный купол';$('#undo').disabled=!history.length;
 document.querySelectorAll('#presets button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.form===c.type)));
 const pick=$('#domeSelect');pick.replaceChildren(...c.nodes.map(n=>new Option((n.dir==='top'?'Верхний':'Купол')+' '+n.id,n.id)));pick.value=active;
}
function change(k,v){if(k==='count'){resizeCount(c,v);if(!node())active=c.nodes.at(-1).id}else node()[k]=v;update()}
function spec(){const p=m?.parts.find(p=>p.id===active);if(!p)return;const t=p.template,s=hexLengths(p);
 $('#templateInfo').textContent='Шестиугольники · '+t.hex+'  Пятиугольники · '+t.pent+'  Половинки · '+t.half;
 $('#templateInfo').append(document.createElement('br'),'Стороны исходных шестиугольников '+f(s.min*1000,0)+'–'+f(s.max*1000,0)+' мм');
 const target=.837/s.median;$('#matchReference').disabled=['w','h','l'].some(k=>node()[k]*target<.1||node()[k]*target>1000);
 const joints=m.joints.filter(j=>j.a===p.id||j.b===p.id),parentJoint=joints.find(j=>j.a===p.parent||j.b===p.parent),msg=$('#jointInfo');
 msg.textContent=p.joint==='top-preview'?'Верхний ярус отдельно. Переход к основанию не рассчитан.':p.joint==='blocked'?'Место занято. Поверните направление стыка.':p.joint==='mismatch'?'Контуры различаются. Оба купола оставлены целыми.':parentJoint?'Стык с куполом '+p.parent+' · контур '+f(parentJoint.width)+' × '+f(parentJoint.height)+' м':'Стыков у купола · '+joints.length;
 if(parentJoint&&Math.abs(Math.sin(((node().bearing??defaultBearing[node().dir])-p.actualBearing)*Math.PI/360))>.01)msg.textContent+=' · грань '+f(p.actualBearing,0)+'°';
 $('#fitJoint').hidden=p.joint!=='mismatch';msg.classList.toggle('notice',p.joint!=='joined'&&p.joint!=='root');
}
function select(id){if(!c.nodes.some(n=>n.id===id))return;active=id;sync();spec();stage?.selectDome(active);store()}
let valid=stamp();
function update(){sync();if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;try{m=exterior(layout(c));valid=stamp();$('#sizeError').hidden=true}catch(e){if(!(e instanceof RangeError))throw e;({c,active}=JSON.parse(valid));if(!m){for(const n of c.nodes){delete n.size;delete n.kit}m=exterior(layout(c));valid=stamp()}sync();store();$('#sizeError').textContent=e.message+'. Сохранён предыдущий размер.';$('#sizeError').hidden=false}spec();stage?.show(m,active);
 const dim=[m.dim.w,m.dim.l,m.dim.h].map(v=>f(v)).join(' × ')+' м';$('#sizeHud').textContent=dim;
 const line=(l,v)=>'<div class="row"><span>'+l+'</span><b>'+v+'</b></div>';
 $('#numbers').innerHTML=line('Основание на земле',f(m.footprint)+' м²')+line('Площадь блоков',f(m.area)+' м²')+line('Объём огибающей',f(m.volume)+' м³')+line('Длина рёбер',f(m.length)+' м')+line('Общие контуры · '+m.joints.length,f(m.edges.filter(e=>e.seam).reduce((s,e)=>s+dist(e.a,e.b),0))+' м')})}
$('#fitJoint').onclick=()=>{const fitted=fitNeighbour(c,active);if(!fitted){$('#jointInfo').textContent='Подобрать размеры здесь не удалось. Измените направление стыка.';return}remember();Object.assign(node(),fitted);update();store()};
$('#domeSelect').onchange=e=>select(+e.target.value);
document.querySelectorAll('#presets button').forEach(el=>el.onclick=()=>{remember();c=preset(el.dataset.form);for(const n of c.nodes)Object.assign(n,{size:1});active=c.type==='temple'?c.nodes[1].id:c.nodes[0].id;update();store()});
for(const [id,d] of [['growLeft','left'],['growRight','right'],['growTop','top']])$('#'+id).onclick=()=>{if(c.nodes.length>=8)return;remember();const added=append(c,d,active);active=added.id;update();store()};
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
