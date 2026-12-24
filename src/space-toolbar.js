import {icon} from './ui-icons.js';

// The viewport may shrink without a window resize (e.g. reopening the
// inspector). Use the rendered controls: translations and rooms change width.
export function roomToolbar(view,t,measure){
 let dock=null,bar,actions,compact,choice,menu,opener,width;
 const observer=new ResizeObserver(()=>{
  if(!dock||!view.contains(dock)||!view.clientWidth||width===view.clientWidth)return;
  arrange();measure();
 });
 observer.observe(view);
 function arrange(){
  width=view.clientWidth;
  const dialogOpen=menu?.open;
  if(dialogOpen)menu.close();
  bar.hidden=false;
  if(actions)dock.insertBefore(actions,bar);
  compact.hidden=true;
  const small=width<=540||bar.scrollWidth>bar.clientWidth+1||actions&&actions.scrollWidth>actions.clientWidth+1;
  if(!small)return;
  bar.hidden=true;compact.hidden=false;
  if(!actions)return;
  // A single short action can be taken directly, even on a phone.
  if(actions.childElementCount===1&&actions.scrollWidth+164<width){
   compact.insertBefore(actions,opener);opener.hidden=true;
  }else{
   menu.append(actions);opener.hidden=false;
  }
 }
 function populate(target,cameras,current,buttons,notice){
  dock=target;
  const heading=t('Ракурс','Viewpoint'),options=Object.entries(cameras);
  const title=t('Действия','Actions');
  const dialog=buttons?'<dialog class="room-actions" aria-label="'+title+'"><header><strong>'+
   cameras[current]+'</strong><button type="button" aria-label="'+t('Закрыть','Close')+'" data-dismiss>'+icon('close')+'</button></header></dialog>':'';
  dock.innerHTML=notice+
   (buttons?'<div class="space-control" role="group" aria-label="'+title+'">'+buttons+'</div>':'')+
   '<div class="space-cameras" role="group" aria-label="'+heading+'">'+
   options.map(([key,label])=>'<button type="button" data-camera="'+key+'" aria-pressed="'+(current===key)+'">'+label+'</button>').join('')+
   '</div><div class="room-compact" hidden><label>'+icon('camera')+'<select data-camera-choice aria-label="'+heading+'">'+
   options.map(([key,label])=>'<option value="'+key+'"'+(key===current?' selected':'')+'>'+label+'</option>').join('')+
   '</select></label>'+(buttons?'<button type="button" data-commands aria-haspopup="dialog">'+title+icon('more')+'</button>':'')+
   '</div>'+dialog;
  bar=dock.querySelector('.space-cameras');
  actions=dock.querySelector('.space-control');
  compact=dock.querySelector('.room-compact');
  choice=compact.querySelector('select');
  menu=dock.querySelector('dialog');opener=compact.querySelector('button');
  if(opener){
   opener.onclick=()=>{if(!menu.open)menu.showModal()};
   menu.onclick=event=>{
    if(event.target===menu||event.target.closest('button'))menu.close();
   };
  }
  arrange();
 }
 function focus(selector){
  const button=dock?.querySelector(selector);
  if(button?.closest('dialog:not([open])'))opener?.focus({preventScroll:true});
  else button?.focus({preventScroll:true});
 }
 function reset(){
  if(menu?.open)menu.close();
  dock=bar=actions=compact=choice=opener=menu=null;
 }
 return {populate,focus,reset,focusChoice(){choice?.focus({preventScroll:true})}};
}

export function spaceModes(t,options,mode,volume){
  const title=t('Вид интерьера','Interior view');
  const buttons=options.map(([k,v])=>'<button type="button" data-mode="'+k+'" aria-pressed="'+(mode===k)+'">'+v+'</button>').join('');
  const compact=options.length<=2?'':'<select data-view-choice aria-label="'+title+'">'+
   options.map(([key,label])=>'<option value="'+key+'"'+(key===mode?' selected':'')+'>'+label+'</option>').join('')+'</select>';
  return '<div class="space-modes"><nav aria-label="'+title+'"><button type="button" data-sidebar>'+
   t('Панель','Panel')+'</button>'+buttons+compact+'</nav>'+
   (volume?'<button type="button" data-visit>'+icon('inside')+t('Прогулка','Walk')+'</button>':'')+'</div>'
;
}
