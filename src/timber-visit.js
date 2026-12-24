import {walkControls} from './interior-view.js';
import {workspaceVisit} from './editor-flow.js';
import {walkLabels} from './editor-shell.js';
import {timberWalk} from './timber-walk.js';
import {openWardrobe} from './timber-wardrobe.js';

export function timberVisit(stage,panel,refresh){
 const $=q=>document.querySelector(q),inside=$('#insideView'),pad=$('#walkControls');
 let restorePanel=false,saved;
 inside.hidden=false;
 const labels=()=>walkLabels(stage,stage.skin,stage.interior);
 stage.exitInterior=()=>{
  if(!stage.walk)return;
  stage.walk.dispose();
  stage.walk=null;
  stage.angle=saved.angle;
  stage.updateParts();
  stage.draw();
  if(restorePanel)panel(true);
  labels();refresh();
  ($('#spaceView:not([hidden]) [data-visit]')??inside).focus({preventScroll:true});
 };
 function visit(){
  if(stage.walk){stage.exitInterior();return}
  const level=['living','terrace','lounge'].includes(stage.angle)?'main':'upper';
  const site=timberWalk(stage.model,level,stage.interior);
  if(!site){
   const note=$('#calculation');
   note.classList.add('notice');note.hidden=false;note.textContent='Не найдено свободное место для начала прогулки.';
   return;
  }
  saved={angle:stage.angle};
  stage.angle='overview';stage.updateParts();
  const kind=workspaceVisit(stage.skin,stage.interior);
  const cabinet=stage.interior&&stage.model.levels.room?.y===site.y&&stage.cabinet;
  const action=$('#roomAction');
  const use=()=>{
   if(!cabinet||action.hidden)return;
   openWardrobe(cabinet,cabinet.userData.amount?0:1);
   $('#labWardrobe').value=String(cabinet.userData.amount);
   stage.r.shadowMap.needsUpdate=true;stage.draw();sync();
  };
  function sync(){
   if(!cabinet)return;
   const {box:[l,r,a,b],face:[nx,nz]}=stage.model.levels.room.wardrobe;
   const {x,z}=stage.cam.position,u=x-(l+r)/2,v=z-(a+b)/2;
   action.hidden=u*nx+v*nz<.3||Math.hypot(u,v)>1.65;
   action.textContent=(cabinet.userData.amount?'Закрыть шкаф':'Открыть шкаф')+' · F';
  }
  action.onclick=use;
  const actions=cabinet?{spawn:site.pose,plan:{clear:()=>true},sync,use,click:()=>false,dispose(){action.hidden=true;action.onclick=null}}:null;
  stage.walk=walkControls(stage,pad,{kind,pose:site.pose,passage:site.clear,actions});
  restorePanel=matchMedia('(max-width:650px)').matches&&!$('#panel').hidden;
  if(restorePanel)panel(false);
  labels();refresh();stage.c.focus({preventScroll:true});
 }
 inside.onclick=visit;
 return {visit,labels};
}
