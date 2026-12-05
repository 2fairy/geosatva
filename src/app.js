import {season,dist,boardVolume} from './geometry.js';
import {place,world,dock,alignment,centerPost,jointPost} from './cluster.js';
import {layoutStep} from './layout.js';
import {assemble,kitDefaults} from './kit.js';
const $=q=>document.querySelector(q),fmt=(a,n=1)=>a.toLocaleString('ru-RU',{minimumFractionDigits:n,maximumFractionDigits:n}),svg=p=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const icons={mirror:'<path d="M12 2v20M3 16l6-9v11H3zm18 0-6-9v11h6z"/>',collapse:'<path d="M4 4h16v16H4zM15 4v16m-7-11 3 3-3 3"/>',sliders:'<path d="M4 7h5m5 0h6M4 17h10m5 0h1"/><circle cx="11" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',circle:'<circle cx="12" cy="12" r="8"/>',oval:'<ellipse cx="12" cy="12" rx="10" ry="6"/>',layers:'<path d="m3 10 9-5 9 5-9 5zM4 15l8 5 8-5"/>',ruler:'<path d="m3 16 13-13 5 5L8 21zM12 7l2 2m-5 1 2 2m-5 1 2 2"/>',box:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',reset:'<path d="M4 10a8 8 0 1 1 1 8m-1-8V4m0 6h6"/>',rotate:'<path d="M4 11a8 8 0 1 1 2 7m-2-7V5m0 6h6"/>',fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',book:'<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14z"/>',close:'<path d="m5 5 14 14m0-14L5 19"/>',check:'<path d="m3 12 6 6L21 6"/>',moisture:'<path d="M12 2c2 5 7 9 7 13a7 7 0 0 1-14 0c0-4 5-8 7-13zM9 15c0 2 1 3 3 3"/>',hex:'<path d="m6 3 12 0 5 9-5 9H6l-5-9z"/>',area:'<path d="M4 4h16v16H4zM4 14 14 4M7 20 20 7m-6 13 6-6"/>',timber:'<path d="m3 14 11-11 7 4v5L10 22l-7-3zM3 14l7 3 11-10M10 17v5"/>',base:'<path d="m2 15 10-7 10 7-10 6zM12 8V3"/>'};
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',svg(icons[el.dataset.icon])));
const specs={count:['Средние секции',1,5,1,'шт.'],pitch:['Шаг секции',2.1,4.2,.001,'м'],cut:['Срез основания',0,80,1,'см'],breadth:['Ширина',20,180,1,'мм'],thick:['Толщина',15,120,1,'мм'],from:['При сборке',6,20,1,'%'],to:['В сезон',6,20,1,'%'],kw:['k ширины',0,.5,.005,''],kt:['k толщины',0,.5,.005,''],kl:['k длины',0,.05,.001,'']};
const start={...kitDefaults,pitch:2.8,from:12,to:17,kw:.25,kt:.12,kl:.006};
let s={...start},model,b,stage,mode='frame';
try{const current=JSON.parse(localStorage.getItem('gran-kit-v2')),old=JSON.parse(localStorage.getItem('gran-v1'));const saved=current||old;if(saved){if(current?.scale!=null)saved.pitch=+(current.scale*.028).toFixed(3);for(const [k,[,min,max,step]] of Object.entries(specs)){if(!current&&!['breadth','thick','from','to','kw','kt','kl'].includes(k))continue;if(Number.isFinite(saved[k])&&saved[k]>=min&&saved[k]<=max&&Math.abs((saved[k]-min)/step-Math.round((saved[k]-min)/step))<.00001)s[k]=saved[k]}s.scale=s.pitch/.028;s.linkStock=current?.linkStock===true}}catch{}
const newItem=(id,config)=>({id,x:0,z:0,yaw:0,mirror:false,post:'',config:{...config}});
let domes=[newItem(1,s)],active=1,anchor=null,links=[],sceneModel,placed=[],nextId=2;
function validRef(r){return r&&Number.isSafeInteger(r.id)&&typeof r.edge==='string'&&Number.isFinite(r.cut)}
try{
 const data=JSON.parse(localStorage.getItem('gran-domes-v1'));
 if(Array.isArray(data?.domes))for(const d of data.domes){if(!d?.config)continue;const c=d.config;c.pitch??=+(c.scale*.028).toFixed(3);c.scale=c.pitch/.028;for(const k of ['widthM','heightM'])if(!(Number.isFinite(c[k])&&c[k]>0))c[k]=null}
 if(data?.domes?.length&&data.domes.every(d=>Number.isSafeInteger(d.id)&&d.id>0&&[d.x,d.z,d.yaw].every(Number.isFinite)&&d.config&&Object.entries(specs).every(([k,[,min,max,step]])=>Number.isFinite(d.config[k])&&d.config[k]>=min&&d.config[k]<=max&&Math.abs((d.config[k]-min)/step-Math.round((d.config[k]-min)/step))<1e-5))&&new Set(data.domes.map(d=>d.id)).size===data.domes.length){
 domes=data.domes;active=domes.some(d=>d.id===data.active)?data.active:domes[0].id;nextId=Math.max(...domes.map(d=>d.id))+1;anchor=validRef(data.anchor)?data.anchor:null;links=Array.isArray(data.links)?data.links.filter(l=>validRef(l.a)&&validRef(l.b)):[];
 }
}catch{}
const item=()=>domes.find(d=>d.id===active);s=item().config;
const store=()=>{try{localStorage.setItem('gran-domes-v1',JSON.stringify({domes,active,anchor,links}))}catch{}};
const cache=new Map();
function makeWorld(){
 placed=domes.map(d=>{const key=Object.keys(kitDefaults).map(k=>d.config[k]).join('|'),old=cache.get(d.id);const raw=old?.key===key?old.raw:assemble(d.config);cache.set(d.id,{key,raw});return place(raw,d)});
 sceneModel=world(placed);model=placed.find(m=>m.pose.id===active);
 sceneModel.posts=[];for(const m of placed){const d=m.pose;if(!d.post)continue;const l=[...links].reverse().find(l=>l.a.id===d.id||l.b.id===d.id);
 const post=d.post==='center'?centerPost(m,sceneModel.boards):l?jointPost(resolve(l.a),resolve(l.b),sceneModel.boards):null;
 if(post)sceneModel.posts.push({...post,id:d.id})}
}
function resolve(r){if(!r)return null;const p=placed.find(m=>m.pose.id===r.id);return p?.pose.config.cut===r.cut?p.boards.find(b=>b.id===r.edge):null}
const ref=e=>e?{id:e.dome,edge:e.id,cut:domes.find(d=>d.id===e.dome).config.cut}:null;
const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
function control(k,parent,slider){
 const [label,min,max,step,u]=specs[k],wrap=document.createElement('div');wrap.className=slider?'slider':'numfield';
 const val='<span class="val"><input id="n-'+k+'" type="number" step="'+step+'" min="'+min+'" max="'+max+'" aria-label="'+label+(parent==='#stock'?' доски':'')+', точное значение"><em>'+u+'</em></span>';
 wrap.innerHTML=slider?'<div class="fieldline"><label for="r-'+k+'">'+label+'</label>'+val+'</div><input id="r-'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">':'<label for="n-'+k+'">'+label+'</label>'+val;
 $(parent).append(wrap);const input=$('#n-'+k);
 function commit(num){s[k]=num;if(k==='pitch')s.scale=s.pitch/.028;sync();if(['from','to','kw','kt','kl'].includes(k))seasonal();else refresh(k!=='cut');store()}
 input.onchange=()=>{if(input.value===''||!input.validity.valid){input.reportValidity();input.value=s[k];return}commit(input.valueAsNumber)};
 if(slider)$('#r-'+k).oninput=e=>commit(+e.target.value)
}
control('count','#dims',true);control('pitch','#kitScale',true);control('cut','#cut',true);
for(const k of ['thick','breadth'])control(k,'#stock');for(const k of ['from','to'])control(k,'#moist');for(const k of ['kw','kt','kl'])control(k,'#coef');
function sync(){for(const [k,[,min,max,,unit]] of Object.entries(specs)){const i=$('#n-'+k),r=$('#r-'+k);i.value=s[k];if(r){r.value=s[k];r.setAttribute('aria-valuetext',s[k]+' '+unit);r.style.setProperty('--fill',100*(s[k]-min)/(max-min)+'%')}}
 $('#experiment').hidden=Math.abs(s.pitch-2.8)<1e-8;$('#resetScale').disabled=Math.abs(s.pitch-2.8)<1e-8;$('#linkStock').checked=s.linkStock;const pair=s.thick+','+s.breadth;$('#stockPreset').value=[...$('#stockPreset').options].some(o=>o.value===pair)?pair:'custom'}
function seasonal(){const signed=(a,n)=>(a>0?'+':'')+fmt(a,n)+' мм';$('#season').innerHTML=row('Δ ширины',signed(season(model.stock.breadth,s.from,s.to,s.kw),2))+row('Δ толщины',signed(season(model.stock.thick,s.from,s.to,s.kt),2))+row('Δ наружной длины',b?signed(season(b.long,s.from,s.to,s.kl),2):'—')}
// Keep the panel short: one cell's physical boards, one expanded board.
const cells=new Map();
const edgeList=$('#edgeList'),cellPick=$('#edgeCell');
function showCell(id){
 cellPick.value=id||'';
 const boards=cells.get(id)||[];
 if(!boards.length){edgeList.innerHTML='<small>Нет пригодных рёбер.</small>';return}
 edgeList.innerHTML=boards.map(e=>{
   const n=String(e.index+1).padStart(2,'0'),key=e.id;
   return '<div class="edge-item"><h3><button type="button" class="edge-trigger" data-board="'+key+'" id="head-'+key+'" aria-controls="body-'+key+'" aria-expanded="false"><span>Ребро '+n+'</span><span class="edge-length" title="По наружной кромке"><span class="sr">Наружная длина </span>'+fmt(e.long)+' мм</span></button></h3>'+
   '<div class="edge-body" id="body-'+key+'" role="region" aria-labelledby="head-'+key+'" hidden></div></div>'
 }).join('')
}
function edgeDetails(e){
 const seam=e.peer?(e.reentrant?'':row('Расхождение кромок',fmt(dist(e.verts[4],e.peer.verts[5]))+' мм')):row('Кромка','У земли');
 return '<div class="edge-cuts"><span title="Углы от прямого поперечного реза">Запилы</span><b>A '+fmt(e.a)+'°</b><b>B '+fmt(e.b)+'°</b></div>'+
 (e.reentrant?'<small class="notice">В стыке рейки могут пересекаться.</small>':'')+
 '<details class="minor edge-more"><summary>Замеры</summary>'+row('По оси',fmt(e.axis)+' мм')+row('Внутри',fmt(e.short)+' мм')+row('Толщина × ширина',fmt(model.stock.thick)+' × '+fmt(model.stock.breadth)+' мм')+row('Наклон через толщину','0°')+seam+'<small>Длина снаружи, без припусков. Углы от прямого реза.</small></details>'
}
function select(board,expanded=true,more=false){
 if(board&&board.face.id!==cellPick.value)showCell(board.face.id);
 b=board||null;stage?.active(b,resolve(anchor)?.uid);updateJoint();
 for(const btn of edgeList.querySelectorAll('button[data-board]')){
   const open=expanded&&btn.dataset.board===b?.id,body=document.getElementById(btn.getAttribute('aria-controls'));
   btn.setAttribute('aria-expanded',String(open));body.hidden=!open;
   if(open){body.innerHTML=edgeDetails(b);if(more)body.querySelector('details').open=true}
   else body.replaceChildren()
 }
 seasonal();
}
function list(keep){
 const previousCell=cellPick.value,wasClosed=keep===null&&!!previousCell;
 const more=!!edgeList.querySelector('details[open]');
 cells.clear();
 for(const board of model.boards){if(mode==='section'&&!board.face.sectionVisible)continue;
   if(!cells.has(board.face.id))cells.set(board.face.id,[]);cells.get(board.face.id).push(board)}
 cellPick.replaceChildren(...Array.from(cells.keys(),id=>new Option(id,id)));cellPick.disabled=!cells.size;
 const existing=keep&&Array.from(cells.values()).flat().find(x=>x.id===keep);
 const closed=wasClosed&&cells.has(previousCell);
 const chosen=closed?null:(existing||stage?.preferred(active)||cells.values().next().value?.[0]);
 showCell(closed?previousCell:chosen?.face.id);select(chosen,true,!!existing&&more)
}
edgeList.addEventListener('click',event=>{const btn=event.target.closest('.edge-trigger');if(!btn)return;
 select(btn.getAttribute('aria-expanded')==='true'?null:cells.get(cellPick.value)?.find(e=>e.id===btn.dataset.board))
});
cellPick.onchange=()=>{showCell(cellPick.value);select(null)};
function refresh(preserve=true,wanted){$('#layoutNote').textContent='';const keep=wanted??(preserve?(b?.id??null):undefined);makeWorld();stage?.load(sceneModel,sceneModel.dim,model);list(keep);complexUI();
 const dim=[model.dim.w,model.dim.l,model.dim.h].map(x=>fmt(x,2)).join(' × ')+' м';$('#assemblySize').textContent=dim;syncAxes();$('#envelope').textContent=dim+' · по контурам';
 $('#assemblyCount').textContent=model.panels.length+' ячеек · '+model.boards.length+' реек · шаг '+fmt(s.pitch,3)+' м';
 $('#stockResult').textContent='В сборке '+fmt(model.stock.thick)+' × '+fmt(model.stock.breadth)+' мм';
 const alert=$('#warning');alert.hidden=!model.invalid&&!model.reentrant&&!model.loose;alert.textContent=(model.invalid?'Рамы без деталей: '+model.invalid:model.loose?'Непарные рёбра':'Проверить стык секций')+' →';
 $('#metrics').innerHTML=row('Площадь по контуру',fmt(model.area)+' м²')+row('Ячейки / подрезанные',model.panels.length+' / '+model.panels.filter(f=>f.clipped).length)+row('Доски пригодных рам',model.boards.length+' шт.')+row('Объём досок',fmt(boardVolume(model.boards,model.stock.breadth,model.stock.thick),3)+' м³');
 $('#checks').innerHTML='<div class="'+(model.invalid||model.loose||model.reentrant?'notice':'ok')+'">'+(model.invalid?'Рамы без деталей: '+model.invalid:model.loose?'Непарные рёбра':model.reentrant?'Контуры совпадают. Во входящих стыках возможна коллизия реек.':'Контуры сходятся в модели')+'</div>'+row('Непланарность, макс.',fmt(model.flat,3)+' мм')+row('Невязка углов и общих линий',fmt(model.gap,3)+' мм')+row('Непарные рёбра вне основания',model.loose)+row('Входящие межрамные стыки',model.reentrant)+'<small class="checksnote">'+(model.invalid?'Контуры отмечены красным. При текущей ширине доски внутренняя кромка исчезает или выходит за соседний ус. Уменьшите сечение или сместите землю. ':'')+'Сравнение в идеальной геометрии, порог 0,01 мм. Крепёж, посадка межмодульного шва и прочность не проверены.</small>'}
$('#resetScale').onclick=()=>{s.pitch=2.8;s.scale=100;sync();refresh();store()};
$('#stockPreset').onchange=e=>{if(e.target.value==='custom'){$('#n-thick').focus();$('#n-thick').select();return}[s.thick,s.breadth]=e.target.value.split(',').map(Number);sync();refresh();store()};
for(const [k,title,axis] of [['widthM','Ширина','w'],['heightM','Высота','h']]){
 const el=document.createElement('div');el.className='axis-size';el.innerHTML='<label for="val-'+k+'">'+title+'</label><button id="free-'+k+'" title="Переключить между размером комплекта и своим" aria-label="'+title+': свободный размер"></button><span class="val"><input id="val-'+k+'" type="number" step="any"><em>м</em></span>';
 $('#axisSizes').append(el);
 $('#free-'+k).onclick=()=>{s[k]=s[k]==null?model.dim[axis]:null;refresh();store();if(s[k]!=null){$('#val-'+k).focus();$('#val-'+k).select()}};
 $('#val-'+k).onchange=e=>{const n=e.target.valueAsNumber;if(!(Number.isFinite(n)&&n>0)){e.target.setCustomValidity('Введите положительный размер в метрах');e.target.reportValidity();e.target.setCustomValidity('');syncAxes();return}s[k]=n;refresh();store()};
}
function syncAxes(){for(const [k,axis] of [['widthM','w'],['heightM','h']]){const free=s[k]!=null,input=$('#val-'+k),btn=$('#free-'+k);btn.setAttribute('aria-pressed',String(free));btn.textContent=free?'Свой':'Комплект';input.disabled=!free;input.value=free?s[k]:+model.dim[axis].toFixed(4)}}

$('#linkStock').onchange=e=>{s.linkStock=e.target.checked;refresh();store()};
$('#mode').onchange=e=>{mode=e.target.value;stage?.setMode(mode);$('#dragPlan').setAttribute('aria-pressed',String(!!stage?.dragPlan));list(b?.id)};
$('#in').onclick=()=>stage?.zoom(.83);$('#out').onclick=()=>stage?.zoom(1.2);$('#turn').onclick=()=>stage?.turn();$('#home').onclick=()=>stage?.fit(true);
const narrow=matchMedia('(max-width: 650px)');
function panel(open,focus=false){
 $('#workspace').classList.toggle('folded',!open);$('#panel').hidden=!open;$('#showPanel').hidden=open;
 for(const id of ['showPanel','hidePanel'])$('#'+id).setAttribute('aria-expanded',String(open));
 if(focus)$('#'+(open?'hidePanel':'showPanel')).focus({preventScroll:true});
}
panel(!narrow.matches);narrow.addEventListener('change',()=>panel(!narrow.matches));
$('#showPanel').onclick=()=>panel(true,true);$('#hidePanel').onclick=()=>panel(false,true);
$('#panel').addEventListener('keydown',e=>{if(e.key==='Escape'){panel(false,true)}});
$('#warning').onclick=()=>{const d=$('#fitCheck');d.open=true;d.querySelector('summary').focus();d.scrollIntoView({block:'start'})};
function fromScene(hit){if(hit.dome!==active){active=hit.dome;s=item().config;sync();refresh(false,hit.id);store()}else select(hit);panel(true);$('#piece').open=true;$('#scrollPanel').scrollTop=0}

const name=id=>'Купол '+id;
const refText=r=>name(r.id)+' · '+r.edge;
function updateJoint(){
 const fixed=resolve(anchor),canDock=!!(fixed&&b&&b.dome!==fixed.dome);
 $('#basePair').hidden=domes.length<2;$('#pinBoard').disabled=!b;$('#snapDome').disabled=!canDock;
 $('#pairHint').textContent=fixed?'Неподвижная: '+refText(anchor):anchor?'Исходная рейка изменилась. Выберите заново.':'Выберите рейку неподвижного купола.';
 const out=$('#jointStatus');if(canDock){const r=alignment(fixed,b);out.innerHTML=row('Разница длин',fmt(r.delta)+' мм')+row('Расхождение концов, макс.',fmt(r.error)+' мм')+row('По внешней пласти, макс.',fmt(Math.max(dist(fixed.verts[4],b.verts[r.reverse?5:4]),dist(fixed.verts[5],b.verts[r.reverse?4:5])))+' мм')}
 else out.textContent=fixed?'Выберите рейку другого купола.':'';
}
function complexUI(){
 const d=item();$('#domeCount').textContent=domes.length===1?'1':name(active)+' / '+domes.length;$('#domePick').replaceChildren(...domes.map(d=>new Option(name(d.id),d.id)));$('#domePick').value=active;
 $('#mirror').checked=!!d.mirror;$('#removeDome').hidden=domes.length===1;
 for(const k of ['x','z','yaw'])$('#pos-'+k).value=+(d[k]/(k==='yaw'?1:1000)).toFixed(k==='yaw'?2:3);
 $('#postMode').value=d.post||'';const post=sceneModel.posts.find(p=>p.id===active);
 $('#postStatus').innerHTML=post?row('От земли до дерева',fmt(post.top[1])+' мм')+(post.obstructed?'<small class="notice">Вертикаль пересекает другую рейку до узла.</small>':''):d.post?'<small>Нет доступного верхнего узла. Для стойки в стыке совместите надземные концы с невязкой до 1 мм.</small>':'';
 $('#jointList').replaceChildren(...links.map((l,i)=>{const a=resolve(l.a),b=resolve(l.b),r=a&&b?alignment(a,b):null,el=document.createElement('div');el.className='link-record';
 const text=document.createElement('span');text.textContent=name(l.a.id)+' ↔ '+name(l.b.id)+' · '+(r?fmt(r.error)+' мм':'рейка изменилась');text.title=refText(l.a)+' ↔ '+refText(l.b)+' · максимальная невязка концов';const del=document.createElement('button');del.type='button';del.innerHTML=svg(icons.close);del.setAttribute('aria-label','Убрать пару '+(i+1));del.onclick=()=>{links.splice(i,1);refresh();store()};el.append(text,del);return el}));
 const totalVol=placed.reduce((v,p)=>v+boardVolume(p.boards,p.stock.breadth,p.stock.thick),0);
 $('#complexStats').innerHTML=domes.length<2?'':row('Во всей группе',sceneModel.boards.length+' реек')+row('Древесина рам',fmt(totalVol,3)+' м³')+row('Пересечения между куполами',sceneModel.collisions)+
 (sceneModel.collisions?'<small class="notice">Красным выделены пересекающиеся рейки.</small>':'')+'<small>Проверены тела реек, допуск 0,1 мм. Крепёж и нагрузки не учтены.</small>';
 updateJoint();
}
for(const [k,l,u] of [['x','X','м'],['z','Z','м'],['yaw','Поворот','°']]){
 const el=document.createElement('div');el.className='numfield';el.innerHTML='<label for="pos-'+k+'">'+l+'</label><span class="val"><input id="pos-'+k+'" type="number" step="any"><em>'+u+'</em></span>';
 $('#poseFields').append(el);el.querySelector('input').onchange=e=>{if(Number.isFinite(e.target.valueAsNumber)){item()[k]=e.target.valueAsNumber*(k==='yaw'?1:1000);refresh();store()}else complexUI()}
}
function activate(id,key){active=id;s=item().config;sync();refresh(false,key);store()}
$('#domePick').onchange=e=>activate(+e.target.value);
function copy(mirror){
 const src=item(),id=nextId++,copy=newItem(id,s);copy.mirror=mirror?!src.mirror:src.mirror;copy.yaw=src.yaw;copy.z=src.z;
 const side=Number($('#copySide').value),v=layoutStep(model,[side,0]);
 const bounds=placed.find(p=>p.pose.id===active).floor.map(p=>p[0]),span=Math.max(...bounds)-Math.min(...bounds);
 copy.x=src.x+(v?.dx??side*(span+550));copy.z=src.z+(v?.dz??0);$('#layoutNote').textContent='';
 const selected=b||model.boards[0];anchor=ref(selected);domes.push(copy);activate(id,selected?.id);$('#jointGroup').open=true
}
$('#fourDomes').onclick=()=>{
 const root=item(),side=Number($('#copySide').value),u=layoutStep(model,[side,0]),v=layoutStep(model,[0,1],u);
 const p=model.floor,span=i=>Math.max(...p.map(v=>v[i]))-Math.min(...p.map(v=>v[i]));
 const ux=u?.dx??side*(span(0)+250),uz=u?.dz??0,vx=v?.dx??0,vz=v?.dz??(span(2)+250);
 const make=(x,z)=>{const d=newItem(nextId++,s);Object.assign(d,{x:root.x+x,z:root.z+z,yaw:root.yaw,mirror:root.mirror});domes.push(d);return d};
 const right=make(ux,uz),front=make(vx,vz),corner=make(ux+vx,uz+vz);
 let n=0;for(const [a,b,t] of [[root,right,u],[root,front,v],[right,corner,v],[front,corner,u]])if(t){links.push({a:{id:a.id,edge:t.from,cut:s.cut},b:{id:b.id,edge:t.to,cut:s.cut}});n++}
 refresh();store();$('#layoutNote').textContent='Добавлено 3 купола. Совмещено пар кромок: '+n+' из 4.'+(n<4?' Остальные проверьте вручную.':'');
};
$('#copyDome').onclick=()=>copy(false);$('#mirrorCopy').onclick=()=>copy(true);
$('#mirror').onchange=e=>{item().mirror=e.target.checked;refresh();store()};
$('#removeDome').onclick=()=>{if(domes.length<2)return;const id=active;domes=domes.filter(d=>d.id!==id);cache.delete(id);links=links.filter(l=>l.a.id!==id&&l.b.id!==id);if(anchor?.id===id)anchor=null;activate(domes[0].id)};
$('#pinBoard').onclick=()=>{anchor=ref(b);select(b);store()};
$('#snapDome').onclick=()=>{const fixed=resolve(anchor);if(!fixed||!b||fixed.dome===active)return;const to=ref(b),d=item();Object.assign(d,dock(fixed,b,domes.find(x=>x.id===fixed.dome),d));const eq=(a,b)=>a.id===b.id&&a.edge===b.edge&&a.cut===b.cut;
 if(!links.some(l=>eq(l.a,anchor)&&eq(l.b,to)||eq(l.b,anchor)&&eq(l.a,to)))links.push({a:{...anchor},b:to});
 refresh();store()};
$('#postMode').onchange=e=>{item().post=e.target.value;refresh();store()};
$('#dragPlan').onclick=()=>{if(!stage)return;const on=!stage.dragPlan;if(on){mode='plan';$('#mode').value=mode;stage.setMode(mode);list(b?.id)}
 stage.setDrag(on);$('#dragPlan').setAttribute('aria-pressed',String(on));if(on&&narrow.matches)panel(false,true)};
$('#basePair').onclick=()=>{
 const available=placed.filter(p=>p.pose.id!==active),target=available.find(p=>p.pose.id===anchor?.id)||available.sort((a,b)=>Math.hypot(a.pose.x-item().x,a.pose.z-item().z)-Math.hypot(b.pose.x-item().x,b.pose.z-item().z))[0];
 if(!target)return;let best=null;
 for(const a of target.boards.filter(e=>e.ground))for(const b of model.boards.filter(e=>e.ground)){
 const cost=alignment(a,b).error;if(!best||cost<best.cost)best={a,b,cost}}
 if(!best)return;anchor=ref(best.a);if(mode==='section'){mode='frame';$('#mode').value=mode;stage?.setMode(mode);list(best.b.id)}select(best.b);store()
};
try{const {Stage}=await import('./scene.js');stage=new Stage($('#canvas'),fromScene,(dx,dz)=>{item().x+=dx;item().z+=dz;refresh();store()})}catch(e){console.warn('3D недоступно',e);$('#space').insertAdjacentHTML('beforeend','<p class="fallback">Для объёмной сцены нужен WebGL 2. Инспектор и расчёты доступны через список досок.</p>');for(const id of ['in','out','turn','home','dragPlan'])$('#'+id).disabled=true}
sync();refresh(false);
