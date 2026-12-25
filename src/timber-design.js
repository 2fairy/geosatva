import {scenarioSettings} from './room-scenarios.js';
import {hd6Size} from './house-shell.js';

// Only parameters the builder consumes can be restored from an address.
// Keep experiments out of gallery IDs, saved projects and production prices.
export const hd6Height=hd6Size.h+.403;
const domeHeight=[3.6,6.4,.001], wingLength=[3,7,.05], wingSize=[6,10,.05];
const mesh=['Основная','Частая'];
const annex={length:[3,5,.05]};
export const timberForms={
 saucer:{name:'Тарелка',defaults:{diameter:9.2,height:hd6Height},limits:{diameter:[8,12,.05],height:domeHeight},profiles:['Крупный свод','TRIA · 5','TRIA · 6']},
 wing:{name:'Полукупол с крылом',defaults:{diameter:7.2,height:hd6Height,length:4.8},limits:{diameter:wingSize,height:domeHeight,length:wingLength},profiles:mesh},
 lookout:{name:'Дом над садом',profiles:['Гараж в центре','Крыша с террасой'],defaults:{diameter:4.6,height:3},limits:{diameter:[4.3,4.8,.05],height:[2.95,3.2,.05]}},
 bay:{name:'Купол с эркером',defaults:{length:1.8},limits:{length:[1.5,2.5,.05]},profiles:['Окно и стол','На террасу']},
 bridge:{name:'Светлая комната',defaults:{length:2.8},limits:{length:[2.6,4,.05]}},
 wings:{name:'Два крыла',defaults:{length:4},limits:annex},
 court:{name:'Открытый двор',defaults:{length:4},limits:annex},
 garden:{name:'Зимний сад',defaults:{diameter:7.2,height:hd6Height,length:4.8},limits:{diameter:wingSize,height:domeHeight,length:wingLength},profiles:['Открыт','Закрыт']},
 alpine:{name:'Дом со скатами',defaults:{diameter:6.4,length:7.2,height:5.6},limits:{diameter:[5.6,7.8,.05],length:[6,9,.05],height:[5,6.4,.05]},profiles:['До пола','Стенка','Вынос']}
};
export const timberLimits=type=>timberForms[type].limits;
export const profilesFor=type=>type==='lookout'?['core','radial']:type==='saucer'?['crown','radial','fine']:['radial','fine','bay'].slice(0,timberForms[type].profiles?.length??1);
export const activities=['family','work','rest','yoga','library','art','tea','music','garden'];
export function timberDesign(type,options={}){
 if(!Object.hasOwn(timberForms,type))throw new RangeError('Неизвестная форма');
 const config={type,split:type!=='lookout'&&options.split===true,profile:profilesFor(type).includes(options.profile)?options.profile:profilesFor(type)[0],...timberForms[type].defaults};
 for(const [key,[min,max,step]] of Object.entries(timberLimits(type))){
  const n=options[key];
  if(Number.isFinite(n))config[key]=Math.max(min,Math.min(max,step===.05?Math.round(n*20)/20:n));
 }
 config.interior=activities.includes(options.interior)?options.interior:'empty';
 config.extra=config.interior!=='empty'&&activities.includes(options.extra)&&options.extra!==config.interior?options.extra:'';
 config.extra2=config.extra&&activities.includes(options.extra2)&&![config.extra,config.interior].includes(options.extra2)?options.extra2:'';
 config.style=['timber','honeycomb'].includes(options.style)?options.style:'capsule';
 config.variant=Number.isInteger(options.variant)&&options.variant>=0?options.variant%6:0;
 Object.assign(config,scenarioSettings(options));
 config.lining=['wood','fabric','paint'].includes(options.lining)?options.lining:'auto';
 config.bedCm=[120,160,180].includes(options.bedCm)?options.bedCm:140;
 config.deskCm=[120,180].includes(options.deskCm)?options.deskCm:146;
 config.places=options.places===2?2:4;
 config.pack=options.pack!==false;
 for(const key of ['bed','kitchen','storage'])config[key]=options[key]!==false;
 if(type==='saucer'&&['music','tea','empty'].includes(config.interior)){
  Object.assign(config,{pack:false,bed:false,kitchen:false,storage:false,extra:'',extra2:''});
 }
 if(config.profile==='core')delete config.diameter;
 if(type==='lookout')config.study=options.study===true;
 if(type==='lookout')config.glass=['private','open'].includes(options.glass)?options.glass:'balanced';
 if(type==='lookout'&&config.profile==='core')config.balcony=options.balcony==='ribbon'?'ribbon':'original';
 if(type==='court')config.sliders=['open','closed'].includes(options.sliders)?options.sliders:'auto';
 return config;
}
export function fromReference(type,height){
 return timberDesign(type,timberLimits(type).height===domeHeight?{height}:{});
}
export function timberRoute({search,hash}){
 if(/^#project(?:=|$)/.test(hash))return null;
 const query=new URLSearchParams(search),type=query.get('lab');
 if(!Object.hasOwn(timberForms,type))return null;
 const number=key=>query.get(key)?Number(query.get(key)):undefined;
 const ref=number('ref');
 const reference=Number.isFinite(ref)&&ref>0?ref:hd6Height;
 return {config:timberDesign(type,{diameter:number('d'),sliders:query.get('sliders'),balcony:query.get('balcony'),height:number('h')??fromReference(type,reference).height,
  length:number('l'),city:query.get('city'),season:query.get('season'),cabinetCm:number('cabinetCm'),seatCm:number('seatCm'),bedCm:number('bedCm'),deskCm:number('deskCm'),lining:query.get('lining'),study:query.get('study')==='1',style:query.get('style'),variant:number('v'),extra:query.get('extra'),extra2:query.get('extra2'),places:number('places'),interior:query.get('room')??'family',bed:query.get('bed')!=='0',storage:query.get('storage')!=='0',kitchen:query.get('kitchen')!=='0',pack:query.get('pack')!=='0',glass:query.get('glass'),profile:query.get('mesh'),split:query.get('split')==='1'}),reference};
}
export function timberURL(c,reference=hd6Height){
 const query=new URLSearchParams({lab:c.type,ref:reference});
 for(const [k,key] of Object.entries({h:'height',d:'diameter',l:'length'})){
  if(Number.isFinite(c[key]))query.set(k,c[key]);
 }
 for(const [key,base] of Object.entries({city:'',season:'winter',cabinetCm:0,seatCm:0,bedCm:140,deskCm:146,lining:'auto'})){
  if(c[key]!=null&&c[key]!==base)query.set(key,c[key]);
 }
 if(c.study)query.set('study','1');
 if(c.extra2)query.set('extra2',c.extra2);
 if(c.style&&c.style!=='capsule')query.set('style',c.style);
 if(c.variant)query.set('v',c.variant);
 if(c.extra)query.set('extra',c.extra);
 if(c.places===2)query.set('places','2');
 for(const key of ['bed','kitchen','storage'])if(c[key]===false)query.set(key,'0');
 if(c.pack===false)query.set('pack','0');
 if(c.interior)query.set('room',c.interior);
 if(c.glass&&c.glass!=='balanced')query.set('glass',c.glass);
 if(c.sliders&&c.sliders!=='auto')query.set('sliders',c.sliders);
 if(c.balcony==='ribbon')query.set('balcony',c.balcony);
 if(c.split)query.set('split','1');
 if(c.profile!==profilesFor(c.type)[0])query.set('mesh',c.profile);
 return './editor.html?'+query;
}
