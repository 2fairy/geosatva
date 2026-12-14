import {Ray,Vector3} from 'three';
import {furnishedRoom} from './hd6-room.js';

export function appliances(targets,draw,clock=globalThis){
 const timers=new Map();
 function stop(t){
  if(timers.has(t))clock.clearTimeout(timers.get(t));
  timers.delete(t);t.object.visible=false;
 }
 return {
  toggle(t){
   if(t.object.visible)stop(t);
   else{
    t.object.visible=true;
    if(t.id!=='stove')timers.set(t,clock.setTimeout(()=>{stop(t);draw()},8000));
   }
   draw();
  },
  dispose(){for(const t of targets)stop(t)}
 };
}

const labels={
 stove:['Включить плиту','Выключить плиту','Turn stove on','Turn stove off'],
 sink:['Открыть кран','Закрыть кран','Turn tap on','Turn tap off'],
 basin:['Открыть кран','Закрыть кран','Turn tap on','Turn tap off'],
 shower:['Включить душ','Выключить душ','Start shower','Stop shower'],
 bed:['Залезть в кровать','Встать','Climb into bed','Get up']
};
export function roomWalk(stage,changePose){
 const yaw=stage.entryPreview?.rotation.y??0;
 const {root,plan,targets,attachFloor,dispose}=furnishedRoom(stage.model,yaw);
 stage.scene.add(root);attachFloor(stage.scene);
 stage.r.shadowMap.needsUpdate=true;
 const ui=document.querySelector('#roomAction'),cam=stage.cam,bed=targets.find(t=>t.id==='bed');
 const cabinet=document.querySelector('#walkControls');
 let focus,asleep=false,frame=0,last=0;
 const gaze=new Ray(),dir=new Vector3(),point=new Vector3(),delta=new Vector3();
 const local=v=>v.applyAxisAngle(root.up,-yaw);
 function pick(ray){
  if(asleep)return bed;
  const p=local(point.copy(cam.position));
  if(Math.hypot(p.x,p.z)>3.15)return;
  const forward=local(ray?dir.copy(ray.direction):cam.getWorldDirection(dir));
  // Aiming at the near ladder takes precedence over the tap behind it.
  gaze.set(p,forward);
  const nearLadder=p.z>=plan.ladder+.25&&p.z<=plan.ladder+1.85&&Math.abs(p.x-plan.ladderX)<.85;
  if(nearLadder&&gaze.intersectsBox(bed.box))return bed;
  let best,score=0;
  for(const t of targets){
   if(t===bed&&!nearLadder)continue;
   if((t.id==='shower'||t.id==='basin')&&(p.x<plan.bathX-.1||p.z>plan.rear+1.12))continue;
   if((t.id==='sink'||t.id==='stove')&&p.z<plan.ladder&&p.x<plan.side)continue;
   const dist=delta.copy(t.centre).sub(p).length();
   if(dist>3.1)continue;
   if(ray){
    const hit=ray.clone();hit.origin.copy(p);hit.direction.copy(forward);
    const v=hit.intersectBox(t.box,delta);
    if(v&&1/(.1+v.distanceTo(p))>score){best=t;score=1/(.1+v.distanceTo(p))}
   }else{
    const dot=delta.normalize().dot(forward);
    const weight=dot-.026*dist;
    if(dot>(dist<1?.61:.87)&&weight>score){score=weight;best=t}
   }
  }
  return best;
 }
 function sync(){
  focus=pick();
  ui.hidden=!focus;
  if(!focus)return;
  const active=focus===bed?asleep:focus.object.visible;
  const text=labels[focus.id][(document.documentElement.lang==='en'?2:0)+Number(active)]+' · F';
  if(ui.textContent!==text)ui.textContent=text;
  ui.dataset.action=focus.id;
 }
 function animate(now){
  frame=0;
  const running=targets.filter(t=>t.object.visible&&t.object.userData.tick);
  if(!running.length)return;
  if(now-last>50){
   for(const t of running)t.object.userData.tick(now);
   last=now;stage.draw();
  }
  frame=requestAnimationFrame(animate);
 }
 const switches=appliances(targets,()=>{
  sync();stage.draw();
  if(!frame)frame=requestAnimationFrame(animate);
 });
 function activate(t){
  if(!t)return;
  if(t!==bed){switches.toggle(t);return}
  asleep=!asleep;cabinet.classList.toggle('in-bed',asleep);
  changePose(asleep?{x:0,z:plan.ladder-1.72,y:2.96,heading:Math.PI+yaw,pitch:-.27}:null);
 }
 ui.onclick=()=>activate(focus);
 return {plan,sync,get asleep(){return asleep},
  wake(){if(asleep)activate(bed)},
  use(){activate(focus)},
  click(ray){if(asleep)return false;const t=pick(ray);activate(t);return !!t},
  dispose(){
   cancelAnimationFrame(frame);switches.dispose();ui.onclick=null;ui.hidden=true;
   cabinet.classList.remove('in-bed');dispose();stage.r.shadowMap.needsUpdate=true;
  }
 };
}
