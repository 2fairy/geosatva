import {tr} from './locale.js';
import {workspaceVisit} from './editor-flow.js';
const $=q=>document.querySelector(q);
export function bindTabs(tabs,switchTab){
tabs.forEach((t,i)=>{
  t.onclick=()=>switchTab(i,true);
  t.onkeydown=e=>{
    const next={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();switchTab(next,true);tabs[next].focus();
  };
});
}
export function selectTab(tabs,groups,index){
  // Keep the resident's answers when the furniture panel is rebuilt.
  const checks=$('#formChecks,#labChecks');
  if(checks){
    const home=checks.home??=document.createComment('life checks');
    if(!home.parentNode)checks.before(home);
    (tabs[index].id==='tab-space'?$('#group-space'):home).after(checks);
  }
  const openProjects=$('#openProjects');
  openProjects.hidden=!['tab-form','tab-space'].includes(tabs[index].id);
  $('#panelTabs').style.setProperty('--tab',index);
  tabs.forEach((t,i)=>{
    t.tabIndex=i===index?0:-1;
    t.setAttribute('aria-selected',String(i===index));
    groups[i].hidden=i!==index;
  });
}
export function walkLabels(stage,filled,planning){
  const inside=$('#insideView'),pad=$('#walkControls');
  const kind=stage?.walk?.kind,viewer=$('.viewer');
  viewer.classList.toggle('walking',!!kind);
  viewer.dataset.walk=kind??'';
  const names={frame:tr('Каркас'),dome:tr('Купол'),interior:tr('Интерьер'),reference:tr('Эталон HD6')};
  inside.querySelector('span').textContent=kind?
    (kind==='interior'?tr('К интерьеру','Back to interior'):tr('Выйти','Exit')):tr('Прогулка');
  inside.setAttribute('aria-label',kind?tr('Выйти','Exit')+' · '+names[kind]:
    tr('Прогулка')+' · '+names[workspaceVisit(filled,planning)]);
  $('#hd6Room').setAttribute('aria-pressed',String(kind==='reference'));
  inside.setAttribute('aria-pressed',String(!!kind));
  pad.hidden=!kind;
  $('#fit').title=kind?tr('Вернуться в начало','Reset position'):tr('Уместить в кадр','Fit to view');
  $('#fit').setAttribute('aria-label',$('#fit').title);
}
