// Shared by JSON import, editing, geometry workers and Sculta. Opening a
// project does not need to load the renderers or fit a room on this thread.
import {scenarioSettings} from './room-scenarios.js';
import {useSettings} from './space-use.js';
import {poolReadings} from './space-humidity.js';

export const interiorStyles={
 capsule:['Капсула','Capsule'],timber:['Дерево','Timber'],honeycomb:['Соты','Honeycomb']
};
const styleOf=style=>Object.hasOwn(interiorStyles,style)?style:'capsule';
function furniture(raw,style){
 const cells=style==='honeycomb';
 return {
  storageMode:raw.storageMode==='full'?'full':'compact',
  railMode:['net','slats'].includes(raw.railMode)?raw.railMode:cells?'net':'slats',
  loungeMode:raw.loungeMode==='tatami'?'podium':['sofa','classic','podium'].includes(raw.loungeMode)?raw.loungeMode:cells?'podium':'sofa',
  sofaTone:raw.sofaTone==='blue'?'blue':'original'
 };
}
// Store only the editable furniture choices for inactive editions. No
// nested plans, geometry or camera state in the portable project file.
function editionsOf(raw){
 const saved={};
 for(const id of Object.keys(interiorStyles)){
  const value=raw?.[id];
  if(value&&typeof value==='object'&&!Array.isArray(value))saved[id]=furniture(value,id);
 }
 return saved;
}
export function changeStyle(current,value){
 const style=styleOf(value);
 if(style===current.style)return current;
 const editions=editionsOf(current.editions);
 editions[current.style]=furniture(current,current.style);
 const next=editions[style]??furniture({},style);
 delete editions[style];
 return {...current,...next,style,editions};
}
export function householdSettings(raw={}){
 const style=styleOf(raw.style),editions=editionsOf(raw.editions);
 delete editions[style];
 const integer=(name,lo,hi,fallback)=>Number.isFinite(raw[name])?
  Math.max(lo,Math.min(hi,Math.floor(raw[name]))):fallback;
 return {people:integer('people',1,8,2),guests:integer('guests',0,4,1),
  days:integer('days',1,14,3),water:integer('water',30,150,55),
  // A mains feed does not imply a public sewer. Unknown use stays blank.
  sewage:['network','wc','combined'].includes(raw.sewage)?raw.sewage:'pending',
  pumpingDays:integer('pumpingDays',1,180,7),flushSize:integer('flushSize',1,12,5),
  flushes:integer('flushes',0,10000,0),wasteDaily:integer('wasteDaily',0,100000,0),
  climate:['coast','plain','foothills'].includes(raw.climate)?raw.climate:'coast',
  lining:['wood','fabric','paint'].includes(raw.lining)?raw.lining:'auto',
  windows:['day','wide','reference'].includes(raw.windows)?raw.windows:'day',
  second:['sleep','work','living','kids'].includes(raw.second)?raw.second:'sleep',
  cinema:raw.cinema===true,
  boiler:['wood','electric','shared-wood','shared-gas'].includes(raw.boiler)?raw.boiler:'gas',
  style,...furniture(raw,style),...(Object.keys(editions).length?{editions}:{}),
  fittings:['graphite','zinc','warm'].includes(raw.fittings)?raw.fittings:'original',
  bath:raw.bath==='tub'?'tub':'shower',
  waterSource:['mains','reserve','tank','underfloor'].includes(raw.waterSource)?raw.waterSource:'mains'};
}

export function spaceSettings(raw={}){
 const choice=(k,options)=>options.includes(raw[k])?raw[k]:options[0];
 const number=(k,d,max)=>Number.isFinite(raw[k])?Math.min(max,Math.max(0,raw[k])):d;
 const face=k=>typeof raw[k]==='string'&&/^[\d/.-]{1,60}$/.test(raw[k])?raw[k]:'';
 return {...scenarioSettings(raw),...useSettings(raw),...poolReadings(raw),...householdSettings(raw),seed:Math.floor(number('seed',0,2147483647)),level:choice('level',['auto','ground']),width:choice('width',[.85,.9,1]),side:choice('side',[0,1,-1]),
  variant:Math.floor(number('variant',0,5)),flow:number('flow',90,500),eff:number('eff',75,100),
  delta:number('delta',25,80),power:number('power',500,5000),supply:face('supply'),heat:face('heat')};
}
export function spaceEntry(stage){
 const e=stage?.entryPreview,yaw=e?.rotation.y??0;
 const glass=new Set(stage?.glassCells);
 const blocked=new Set([...glass,...(e?.userData.entryCells??[])]);
 if(!e)return {blocked,glass};
 const {x,z}=e.position,{dimensions,thresholdSpan,railCut,postWidth}=e.userData;
 const centre=thresholdSpan[0]+dimensions.width/2;
 // Keep numeric jamb limits relative to the leaf centre for the worker.
 // On HD6 the stock returns sit outside both the leaf and the sidelight.
 const outer=railCut?.starterSpan?.map((x,i)=>(i?1:-1)*
  (Math.max(Math.abs(x),Math.abs(railCut.cassetteLimit?.(dimensions.height)??0))+(postWidth??0)/2))??
  (railCut?[-railCut.half,railCut.half]:thresholdSpan);
 const frameSpan=outer.map((x,i)=>(i?Math.max:Math.min)(x,thresholdSpan[i])-centre);
 return {blocked,glass,entryCells:e.userData.entryCells,recess:e.userData.recess,yaw,frameSpan,x:x*Math.cos(yaw)-z*Math.sin(yaw)+centre,
  z:x*Math.sin(yaw)+z*Math.cos(yaw),width:dimensions.width-.114,side:dimensions.sidelightWidth??0,tip:e.userData.seat??0,
  height:dimensions.height==null?undefined:dimensions.height-.052};
}

export const climate=(volume,flow,efficiency,delta,power)=>{
 const vent=1200*flow/3600*delta*(1-efficiency/100);
 return {ach:flow/volume,vent,balance:power-vent};
};

export function shapeConfig(config,skirt){
 const next=structuredClone(config);
 next.nodes[0].h+= (config.skirtHeight??0)-skirt;
 next.skirtHeight=skirt;
 return next;
}

// Prices, finishes and ventilation readings do not move a single wall.
// Daily water use changes the tank envelope only in the off-grid scenario.
export function layoutKey(settings,manual){
 const {city,season,sewage,pumpingDays,flushSize,flushes,wasteDaily,planting,style,lining,fittings,sofaTone,editions,climate,ribRate,skinRate,doorRate,flow,eff,delta,power,panelLayout,poolAir,poolRH,poolSurface,...fit}=settings;
 if(fit.purpose!=='pool'||fit.poolMode==='plunge')delete fit.poolDepth;
 if(fit.purpose!=='pool')delete fit.poolMode;
 if(fit.waterSource!=='tank'){delete fit.water;delete fit.days}
 return JSON.stringify([fit,manual?[...manual]:null]);
}
