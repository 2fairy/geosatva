import {timberRoute} from './timber-design.js';

// Do not mount ordinary draft, layout or export handlers on a lab model.
const route=timberRoute(location);
if(route){
 try{(await import('./timber-lab.js')).openLab(route)}
 catch(error){
  console.error(error);
  const notice=document.querySelector('#calculation');
  notice.classList.add('notice');
  notice.hidden=false;
  notice.textContent='Не удалось открыть примерку. Проверьте поддержку WebGL 2.';
 }
}else await import('./play.js');
