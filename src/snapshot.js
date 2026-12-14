import {Vector2} from 'three';
import {QualityMode} from './quality-mode.js';

export function snapshotSize(w,h,limit,compact){
 const scale=Math.min(Math.min(limit,compact?2048:3200)/Math.max(w,h),
  Math.sqrt((compact?2600000:5800000)/(w*h)));
 return [w,h].map(n=>Math.max(1,Math.round(n*scale)));
}

async function render(stage){
 const {r,c}=stage,size=r.getSize(new Vector2()),ratio=r.getPixelRatio();
 const [w,h]=snapshotSize(size.x,size.y,r.capabilities.maxTextureSize,matchMedia('(pointer:coarse)').matches);
 const hidden=[stage.scaleGuide?.group,stage.highlight,stage.contacts].filter(o=>o?.visible);
 await stage.qualityPending;
 let mode;
 try{
  stage.snapshotActive=true;
  for(const o of hidden)o.visible=false;
  mode=stage.qualityMode??await QualityMode.create(stage);
  r.setDrawingBufferSize(w,h,1);
  mode.render();
  if(r.getContext().isContextLost()||c.width!==w||c.height!==h)throw Error('Snapshot framebuffer unavailable');
  // toBlob copies the current frame before handing off PNG encoding.
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed'))));
 }finally{
  stage.snapshotActive=false;
  r.setDrawingBufferSize(size.x,size.y,ratio);
  for(const o of hidden)o.visible=true;
  if(mode&&mode!==stage.qualityMode)mode.dispose();
  stage.draw();
 }
}

export async function snapshot(stage,tr){
 const dialog=document.createElement('dialog');
 dialog.className='shot-preview';
 const label=tr('Снимок','Snapshot');
 dialog.setAttribute('aria-label',label);
 const status=document.createElement('span'),close=document.createElement('button');
 status.textContent=tr('Рендерим снимок…','Rendering snapshot…');
 close.textContent=tr('Закрыть','Close');close.onclick=()=>dialog.close();
 const bar=document.createElement('div');bar.append(status,close);dialog.append(bar);
 let url;
 dialog.onclose=()=>{if(url)URL.revokeObjectURL(url);dialog.remove()};
 document.body.append(dialog);dialog.showModal();
 try{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  while(stage.loading&&dialog.open)await new Promise(resolve=>setTimeout(resolve,80));
  if(!dialog.open)return;
  const blob=await render(stage);
  if(!dialog.open)return;
  const img=new Image(),link=document.createElement('a');
  img.alt=label;img.src=url=URL.createObjectURL(blob);
  await img.decode();
  if(!dialog.open)return;
  status.textContent=img.naturalWidth+' × '+img.naturalHeight;
  link.href=url;link.download='GeoSatva-'+Date.now()+'.png';link.textContent=tr('Скачать PNG','Save PNG');
  bar.insertBefore(link,close);dialog.prepend(img);
 }catch(error){if(dialog.open){dialog.close();throw error}}
}
