// Purpose belongs to the project, furniture poses belong to its seed.
// Application, import and CLI share this set of persisted values.
export const plantings={
 kasane:['KASANE · микс','KASANE mix'],fern:['Папоротник','Fern'],sedge:['Осока','Sedge'],
 reed:['Камыш','Rushes'],berry:['Ягодный куст','Berry bush'],bloom:['Цветущий куст','Flowering shrub'],
 fibre:['Травинки · свет','Luminous fibres'],tropical:['Тропики','Tropical']
};
const assortment=['fern','bloom','berry','reed','sedge'];
export function islandPlanting(mode,q){
 if(mode&&mode!=='kasane'&&Object.hasOwn(plantings,mode))return mode;
 return assortment[((q.seed>>>0)+(q.index>>>0))%assortment.length];
}
// Every species fits the same reserved solid. Give both renderers a fresh
// study identity without re-solving the floor, glass and overhead frame.
export function withPlanting(room,planting){
 return withFinishes(room,{planting,style:room?.settings?.style});
}
const surfaces=['planting','style','lining','fittings','sofaTone'];
export function withFinishes(room,values){
 if(!room?.settings)return room;
 const update=Object.fromEntries(surfaces.filter(k=>values[k]!==undefined&&values[k]!==room.settings[k]).map(k=>[k,values[k]]));
 if(!Object.keys(update).length)return room;
 const copy={...room,settings:{...room.settings,...update}};
 if(room.annex)copy.annex=withFinishes(room.annex,values);
 return copy;
}
export const poolModes={
 plunge:['Купель','Plunge pool'],basin:['Бассейн','Pool'],sauna:['Бассейн и баня','Pool and sauna']
};
export const purposes={
 home:['Дом','Home'],yoga:['Йога','Yoga'],garden:['Ботанический сад','Botanic garden'],
 work:['Кабинет','Workspace'],art:['Мастерская','Art studio'],library:['Читальня','Library'],
 music:['Звуковая студия','Sound studio'],tea:['Лаунж','Lounge'],pool:['Бассейн','Pool'],empty:['Без мебели','Unfurnished']
};
export const activities=Object.keys(purposes).filter(k=>k!=='home'&&k!=='empty'&&k!=='pool');
export const exampleProjects=[
 ['hd5','Выходные вдвоём','Weekend for two',{people:2,guests:0,days:2}],
 ['hd6','Дом у моря','Coastal home',{days:3,people:2,guests:1}],
 ['hd7','Семейная дача','Family cottage',{people:3,guests:1,days:5,bath:'tub',screens:'private'}],
 ['hd8','Дом с библиотекой','Home library',{people:4,guests:1,days:7,mix:['library'],screens:'private'}],
 ['twins','Дом и мастерская','Home & atelier',{people:2,guests:1,days:5,places:2,mix:['art','work']}],
 ['hd6','Зал с видом','Forest yoga',{purpose:'yoga',mix:['garden'],places:4,seed:3,windows:'wide'},{camera:'entry'}],
 ['hd7','Зимний сад','Winter garden',{purpose:'garden',mix:['tea'],places:4,windows:'wide'}],
 ['hd8','Творческая студия','Creative studio',{purpose:'art',mix:['music','work'],places:4,screens:'private'},{camera:'use-art'}],
 ['hd5','Тент на грунте','Ground tent',{purpose:'empty',cover:'canvas'}],
 ['hd6','Оранжерея под плёнкой','Film greenhouse',{purpose:'garden',cover:'film',places:4}],
 ['twins','Дом с детской','Home with kids’ room',{people:4,guests:1,days:5,second:'kids',windows:'wide',railMode:'net'},{camera:'annex'}],
 ['twins','Гостиная в саду','Garden lounge',{people:2,guests:1,days:3,second:'living',seed:4,windows:'wide',cinema:true},{camera:'annex'}],
 ['twins','Две спальни','Two bedrooms',{people:4,guests:1,days:7,second:'sleep',seed:2,bath:'tub'},{camera:'annex'}],
 ['hd8','Семейный дом с ярусом','Family loft',{people:4,guests:1,days:7,bath:'shower',style:'capsule'},{camera:'kitchen'}],
 ['hd6','Соты · стол из стены','Honeycomb · folding table',{people:2,guests:1,days:3,style:'honeycomb',boiler:'electric'}],
 ['hd6','Капсула · синий диван','Capsule · blue sofa',{people:2,guests:1,days:3,style:'capsule',sofaTone:'blue',windows:'wide'}],
 ['hd6','Дерево · диван с ящиками','Timber · storage sofa',{people:2,guests:1,days:3,style:'timber',windows:'day',storageMode:'full'}],
 ['hd7','Соты · купель','Honeycomb · plunge pool',{purpose:'pool',poolMode:'plunge',style:'honeycomb',places:2,windows:'day'}],
 ['hd7','Соты · лаунж','Honeycomb · lounge',{purpose:'tea',places:4,style:'honeycomb',windows:'wide',seed:2},{outdoor:{furniture:true,furnitureSide:'left',furnitureAngle:-25}}],
 ['hd8','Соты · семейный ярус','Honeycomb · family loft',{people:4,guests:1,days:7,bath:'shower',style:'honeycomb'},{camera:'sleep'}],
 ['hd6','Дерево · двухместный диван','Timber · love seat',{people:2,guests:1,days:3,style:'timber',loungeMode:'classic',windows:'day'}],
 ['hd8','Соты · бассейн и баня','Honeycomb · pool and sauna',{purpose:'pool',style:'honeycomb',poolMode:'sauna',places:2,windows:'day'},{outdoor:{furniture:true,furnitureSide:'front',furnitureAngle:20}}],
 ['hd8','Соты · большой бассейн','Honeycomb · large pool',{purpose:'pool',style:'honeycomb',poolMode:'basin',poolDepth:1.26,places:2,windows:'wide',seed:2}],
 // Append only. The numeric URLs are also used by Sculta and saved links.
 ['td7','Звуковая студия','Sound studio',{purpose:'music',places:3,style:'timber',seed:2,windows:'wide'},{system:'tria',camera:'entry',outdoor:{deck:0}}],
 ['td5','Кабинет на двоих','Shared office',{purpose:'work',places:2,windows:'wide'},{system:'tria',camera:'entry',outdoor:{deck:1.6}}],
 ['zd8','Читальня под сводом','Vaulted reading room',{purpose:'library',places:4,style:'timber',seed:3,windows:'wide'},{system:'zome',camera:'entry',outdoor:{deck:0}}],
 ['gallery11','Длинный зал для йоги','Long yoga hall',{purpose:'yoga',places:6,seed:4,windows:'wide',screens:'open'},{system:'tria',camera:'entry'}],
 ['td7','Подвесной сад','Hanging garden',{purpose:'garden',places:3,windows:'wide',planting:'tropical',seed:3},{system:'tria',camera:'entry'}]
];
// Match the one-based Sculta example selector. A preview must not share
// the mutable settings of either a previous template or a saved house.
export function projectExample(number){
 if(typeof number!=='string'||!/^\d+$/.test(number))return null;
 const item=exampleProjects[Number(number)-1];
 if(!item)return null;
 const [id,,,sample,{system='hexa',camera,outdoor}={}]=item;
 const start=sample.purpose==='pool'?'use-pool':sample.purpose==='tea'?'use-tea':sample.purpose==='garden'?'entry':sample.cover?'outside':id==='hd6'&&Number(number)>=15?'living':'orbit';
 return {id,system,settings:structuredClone(sample),camera:camera??start,...outdoor&&{outdoor:{...outdoor}}};
}
// A fitted home requires panels. Switching temporarily to a membrane
// suspends just the fields that the unfurnished layout would discard.
export function switchCover(current,cover){
 if(current.purpose==='pool')cover='panels';
 if(cover===current.cover)return current;
 if(current.purpose==='home'&&cover!=='panels'){
  const {mix,variant}=current;
  return {...current,cover,purpose:'empty',mix:[],variant:0,panelLayout:{mix:[...mix],variant}};
 }
 if(cover==='panels'&&current.purpose==='empty'&&current.panelLayout){
  const {panelLayout,...rest}=current;
  return {...rest,cover,purpose:'home',mix:panelLayout.mix,variant:panelLayout.variant};
 }
 return {...current,cover,variant:0};
}
const mixOf=(items,main)=>[...new Set((Array.isArray(items)?items:[])
 .filter(q=>q!==main&&activities.includes(q)))].slice(0,2);
export function useSettings(raw={}){
 const choice=(v,values,fallback)=>values.includes(v)?v:fallback;
 const requested=choice(raw.purpose,Object.keys(purposes),'home');
 const poolMode=choice(raw.poolMode,Object.keys(poolModes),'plunge');
 const cover=requested==='pool'?'panels':choice(raw.cover,['canvas','film'],'panels');
 const purpose=requested==='home'&&cover!=='panels'?'empty':requested;
 const mix=purpose==='empty'||purpose==='pool'?[]:mixOf(raw.mix,purpose);
 const previous=requested==='empty'&&cover!=='panels'&&raw.panelLayout;
 const panelLayout=Array.isArray(previous?.mix)&&Number.isFinite(previous.variant)?
  {mix:mixOf(previous.mix,'home'),variant:Math.max(0,Math.min(5,Math.floor(previous.variant)))}:null;
 const rate=v=>Number.isFinite(v)?Math.max(0,Math.min(1e7,Math.round(v*100)/100)):0;
 return {purpose,cover,mix,poolMode,poolDepth:raw.poolDepth===1.26?1.26:.91,...(panelLayout?{panelLayout}:{}),places:purpose==='pool'?2:Number.isFinite(raw.places)?Math.max(1,Math.min(16,Math.floor(raw.places))):4,
  planting:choice(raw.planting,Object.keys(plantings),'kasane'),
  trellis:choice(raw.trellis,['single','off'],'auto'),screens:choice(raw.screens,['open','private'],'auto'),ribRate:rate(raw.ribRate),skinRate:rate(raw.skinRate),doorRate:rate(raw.doorRate)};
}
export function activitySeed(seed,id=0){
 let step=(seed*2654435761+id*1103515245)>>>0;
 return ()=>{
  step=(step+0x9e3779b9)>>>0;
  let v=Math.imul(step^(step>>>16),0x21f0aaad);
  v=Math.imul(v^(v>>>15),0x735a2d97);
  return ((v^(v>>>15))>>>0)/4294967296;
 };
}

const activityRoles={
 console:['Пульт','Console'],drums:['Ударные','Drums'],vocal:['Вокал','Vocals'],atlas:['Атласы','Atlases']
};
export function activityRole(role,t){
 return Object.hasOwn(activityRoles,role)?t(...activityRoles[role]):'';
}
