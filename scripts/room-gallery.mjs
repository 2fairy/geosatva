// Publish only checked views. The catalogue itself never loads geometry.
import {mkdir,writeFile,copyFile,readFile} from 'node:fs/promises';
import {statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {formLink} from './form-link.mjs';
import {roomHomes,nextHome,additionalForms,additionalRooms} from '../src/house-stories.js';
import {roomPhotos} from '../src/room-life.js';
import {roomEdition} from '../src/room-editions.js';
import {timberURL} from '../src/timber-design.js';
import {readerPage,filePanel,t,escape,facade,formOpening,extraPage} from './project-page.mjs';

export const picks={saucer:['00','11'],wing:['00','10'],lookout:['01','10'],bay:['01','11'],
 bridge:['01','10'],wings:['01','11'],court:['00','11'],garden:['02','10'],alpine:['00','11']};

const details={saucer:['01','02','10','12'],wing:['01','02','11','12'],lookout:['00','02','11','12'],
 bay:['00','02','10','12'],bridge:['00','02','11','12'],wings:['00','02','10','12'],
 court:['01','02','10','12'],garden:['00','01','11','12'],alpine:['01','02','10','12']};

const lookoutVariants=[
 {id:'ribbon',label:['Балкон-лента','Ribbon balcony']},
 {id:'original',label:['Деревянный балкон','Timber balcony']}
];
function roomPath(home,view,balcony){
 if(home.type==='lookout'&&balcony==='original'){
  return view?view.path.replace(/\.html$/,'-wood.html'):home.id+'/wood.html';
 }
 return view?.path??home.id+'/';
}
export function roomRoutes(home){
 const choices=home.type==='lookout'?lookoutVariants.map(v=>v.id):[undefined];
 return choices.flatMap(balcony=>[null,...home.items].map(view=>({view,balcony,path:roomPath(home,view,balcony)})));
}

export function roomPage(home,selected,version='',balcony){
 const {type,id,title,items}=home,view=selected??items[0],asset='../../assets/',q=version?'?v='+version:'';
 const lookout=type==='lookout',wood=lookout&&balcony==='original',suffix=wood?'-wood':'';
 const current=lookout?(wood?'original':'ribbon'):undefined;
 const path=roomPath(home,selected,current);
 const pageFor=v=>'../'+roomPath(home,v,current);
 const href=v=>{
  const config=roomEdition(type,v.i);
  return escape(timberURL(lookout?{...config,balcony:current}:config).replace('./','../../'));
 };
 const projectHref=selected?href(view)+'#group-space':escape(formLink(home,current).replace('./','../../'));
 const selector=lookout?`<nav class="facade-choice" aria-label="Фасад и балкон" data-label="Facade and balcony">
  ${lookoutVariants.map(variant=>`<a href="../${roomPath(home,selected,variant.id)}"${variant.id===current?' aria-current="page"':''}>${t(...variant.label)}</a>`).join('')}
 </nav>`:'';
 const heading=selected?.name??title;
 const house={id:view.i?view.id+'-outside':id,name:[title[0]+' снаружи',title[1]+' exterior']};
 const photos=roomPhotos[view.id];
 const exterior=wood?view.id+'-wood-outside-photo':photos?.outside;
 const pair=photos?[{...house,id:exterior},{...view,id:photos.inside}]:[house,view];
 if(selected)pair.reverse();
 const hero=!selected?facade(id+suffix):'rooms/'+pair[0].id+'.jpg';
 const picture=(v,lead=false,detail=false)=>`<img ${detail?'class="detail-view" ':''}src="${asset}rooms/${roomPhotos[v.id]?.inside??v.id}.jpg${q}" alt="${escape(v.name[0])}" data-alt="${escape(v.name[1])}" ${lead?'fetchpriority="high"':'loading="lazy" decoding="async"'}>`;
 const opening=!selected?formOpening(home,q,{selector,suffix}):`<section class="page opening" aria-labelledby="project-title">
   <div class="house-title"><h1 id="project-title">${t(...title)}</h1>
   <div class="house-places">${selected?t(...heading):home.detail?t(...home.detail):home.code}</div></div>
   ${selector}
   <div class="house-photos" data-shots="2">
    <div class="opening-image">${picture(pair[0],true)}</div>
    <a class="opening-image" href="${pageFor(null)}">${picture(pair[1])}
     <span class="photo-caption" aria-hidden="true">${t(...pair[1].name)}</span>
    </a>
   </div>
   ${photos?`<small class="room-credit">${t('Визуализация по 3D-модели','Illustration based on the 3D model')}</small>`:''}
  </section>`;
 // The two close-ups and the plan all belong to the selected configuration.
 const frames=details[type].filter(frame=>Number(frame[0])===view.i);
 const scene=[{id:view.id,name:view.name},...frames.map(frame=>({id:id+'-'+frame+'-photo',name:view.name}))];
 const file=(filename,label,format)=>({filename,label,format,href:asset+'rooms/'+filename+q,
  bytes:statSync(new URL('../assets/rooms/'+filename,import.meta.url)).size});
 const chapters=`${selected?`<section class="page chapter structure" id="plan">
   <div class="chapter-heading">
    <h2>${t(...view.name)}</h2>
    <a class="text-action" href="${href(view)}#group-space">${t('Настроить интерьер','Edit interior')}</a>
   </div>
   <div class="drawing"><button class="spec-view" data-inspect-view="roof" aria-label="Показать фасад" data-label="Show exterior" aria-pressed="false">
    <img src="${asset}plates/ink-${id+suffix}.svg${q}" data-layer-view="shell" aria-hidden="true" alt="">
    <img src="${asset}plates/ink-${(view.i?view.id:id)+suffix}-cut.svg${q}" data-layer-view="cut" aria-hidden="false" alt="">
   </button></div>
  </section>
  <section class="page photo-series" aria-label="Интерьер" data-label="Interior">
   <div class="frames room-frames">${scene.map((v,i)=>`<span data-frame="${i+1}">${picture(v,false,true)}</span>`).join('')}
    <a class="room-top" data-frame="4" href="${asset}rooms/${view.id+suffix}-plan.svg${q}"><img loading="lazy" src="${asset}rooms/${view.id+suffix}-plan.svg${q}" alt="План сверху" data-alt="Floor plan"></a>
   </div>
  </section>
  `:''}
  <section class="page collection" id="options">
   <h2>${t('Варианты интерьера','Interior options')}</h2>
   <div class="room-choices">${items.map(v=>`<article>
    <a href="${v===selected?projectHref:pageFor(v)}">
     <span class="opening-image" aria-hidden="true">${picture(v)}</span><h3>${t(...v.name)}</h3>
    </a>

    <a class="text-action" href="${href(v)}#group-space">${t('Открыть в 3D','Explore in 3D')}</a>
   </article>`).join('')}</div>
  </section>
  ${selected?'':`<section class="page chapter structure" id="plan"><div class="chapter-heading"><h2>${t('Пример разреза','Example section')}</h2><a class="text-action" href="${pageFor(view)}">${t(...view.name)}</a></div>
  <div class="drawing"><button class="spec-view" data-inspect-view="roof" aria-label="Фасад" data-label="Facade" aria-pressed="false">
  <img src="${asset}plates/ink-${id+suffix}.svg${q}" data-layer-view="shell" aria-hidden="true" alt=""><img src="${asset}plates/ink-${id+suffix}-cut.svg${q}" data-layer-view="cut" alt=""></button></div></section>`}
  ${filePanel([
   file(type+(wood?'-original':'')+'.pdf',['Альбом проекта','Project album'],'PDF'),
   file('collection.pdf',['18 интерьеров','18 interiors'],'PDF'),
   ...(selected?[view]:items).map(v=>file(v.id+suffix+'.glb',v.name,'GLB'))
  ])}`;
 return readerPage({item:{id:selected?.id??id,caption:selected?view.name:title},asset,q,projectName:'Геосатва · '+title[0]+(selected?' · '+heading[0]:''),
  hero,path,key:id,from:selected?'interiors':'houses',hasPlan:true,planTitle:selected?['Интерьер','Interior']:['Разрез','Section'],
  opening,projectHref,more:true,next:nextHome(home),chapters,priced:false,envelope:id+suffix});
}

export async function buildRoomPages(target,version){
 for(const item of [...additionalForms,...additionalRooms]){
  const path=item.path??item.id+'/index.html';
  await mkdir(join(target,path.split('/')[0]),{recursive:true});
  await writeFile(join(target,path),extraPage(item.id,version));
 }
 for(const home of roomHomes){
  await mkdir(join(target,home.id),{recursive:true});
  for(const {path,view,balcony} of roomRoutes(home)){
   const filename=path.endsWith('/')?path+'index.html':path;
   await writeFile(join(target,filename),roomPage(home,view,version,balcony));
  }
 }
}

export function checkRoomSource(type,i,photoURL,config){
 const expected=timberURL(roomEdition(type,i));
 if(photoURL!==expected||timberURL(config)!==expected)throw Error('Stale camera or Sculta edition: '+type+' '+i);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const portraits=process.env.PORTRAIT_DIR||'output/room-portraits';
 // Check all pairs before replacing any image in the catalogue.
 for(const {type,items} of roomHomes){
  const {meta}=JSON.parse(await readFile(portraits+'/'+type+'.json','utf8'));
  for(const {i} of items){
   const {config}=JSON.parse(await readFile('outputs/timber-lab/sculta-edition-'+i+'/'+type+'.json','utf8'));
   checkRoomSource(type,i,meta[i],config);
  }
 }
 for(const {id,type,items} of roomHomes){
  const copy=(frame,key)=>copyFile(portraits+'/'+type+'-'+frame+'.jpg','assets/rooms/'+key+'.jpg');
  await copy('approach00',id);
  for(const frame of details[type])await copy('inside'+frame,id+'-'+frame);
  for(const view of items){
   if(view.i)await copy('approach10',view.id+'-outside');
   await copy('inside'+picks[type][view.i],view.id);
   await copy('plan'+view.i+'0',view.id+'-plan');
   await copyFile('outputs/timber-lab/sculta-edition-'+view.i+'/'+type+'.glb','assets/rooms/'+view.id+'.glb');
  }
 }
}
