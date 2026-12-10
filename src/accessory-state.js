export const entries = {
  none: ['Без входа', 'None'],
  door: ['Дверь', 'Door'],
  round: ['С иллюминатором', 'Porthole door'],
  porch: ['Тамбур', 'Vestibule']
};
export const openings={none:['Без входа','None'],rect:['Прямой','Rectangular'],facet:['Со скосами','Chamfered']};
export const leaves={glass:['Стеклянная','Glass'],wood:['Деревянная','Timber'],round:['С иллюминатором','Porthole'],open:['Без двери','Open']};
export const sides = {
  front: ['Спереди', 'Front'], right: ['Справа', 'Right'],
  back: ['Сзади', 'Back'], left: ['Слева', 'Left']
};
export const approaches = {
  none: ['Без спуска', 'None'], stairs: ['Ступени', 'Steps'], ramp: ['Пандус', 'Ramp']
};
export const approachOf = value => value?.approach ?? (value?.ramp ? 'ramp' : 'none');
export const dimensions = {
  deck: {label: ['Выступ настила', 'Deck extension'], min: 0, max: 5, initial: 2.5},
  rampLength: {label: ['Длина пандуса по земле', 'Ramp run on ground'], min: 1, max: 15, initial: 10},
  rampWidth: {label: ['Ширина пандуса', 'Ramp width'], min: .8, max: 3, initial: 1.2}
};

// Units in the project file are metres. Preserve absent dimensions in legacy projects.
export const entryDimensions={
  openingWidth:{label:['Ширина проёма','Opening width'],min:.8,max:1.6,initial:1.04},
  openingHeight:{label:['Высота до скосов','Height to shoulders'],min:1.9,max:2.6,initial:2.16},
  canopyWidth:{label:['Ширина козырька','Canopy width'],min:1,max:3},
  canopyRun:{label:['Вылет от двери','Projection from door'],min:.3,max:1.5,initial:.4}
};
export function defaultCanopyWidth(value,system){
 const porch=value.vestibule??(value.entry==='porch');
 return Math.round(1000*((value.openingWidth??1.04)+(porch?.60:.42)-(system==='zome'?.1:0)))/1000;
}
export function normalizeAccessories(value) {
  const valid = {
    entry: typeof value?.entry === 'string' && Object.hasOwn(entries, value.entry) ? value.entry : 'none',
    side: typeof value?.side === 'string' && Object.hasOwn(sides, value.side) ? value.side : 'front',
    canopy: value?.canopy === true,
    ramp: value?.ramp === true
  };
  for(const [key,{min,max}] of Object.entries(entryDimensions)){
    if(Number.isFinite(value?.[key]))valid[key]=Math.max(min,Math.min(max,Math.round(value[key]*1000)/1000));
  }
  for(const [key,min,max] of [['porchDepth',.5,1.5]]){
    if(Number.isFinite(value?.[key]))valid[key]=Math.max(min,Math.min(max,Math.round(value[key]*10)/10));
  }
  if(Object.hasOwn(openings,value?.opening)){
    valid.opening=value.opening;
    valid.entry=value.opening==='none'?'none':'door';
  }
  if(Object.hasOwn(leaves,value?.leaf))valid.leaf=value.leaf;
  if(typeof value?.vestibule==='boolean')valid.vestibule=value.vestibule;
  if(typeof value?.heatedFloor==='boolean')valid.heatedFloor=value.heatedFloor;
  if(Number.isFinite(value?.position))valid.position=Math.min(100,Math.max(0,Math.round(value.position*10)/10));
  if(Number.isSafeInteger(value?.loop)&&value.loop>=0)valid.loop=value.loop;
  // Preserve the shape of older files that only contained a ramp checkbox.
  if (typeof value?.approach === 'string' && Object.hasOwn(approaches, value.approach)) {
    valid.approach = value.approach;
    valid.ramp = value.approach === 'ramp';
  }
  if (value?.furniture != null || value?.furnitureSide != null || value?.furnitureAngle != null) {
    valid.furniture = value.furniture === true;
    valid.furnitureSide = typeof value.furnitureSide === 'string' && Object.hasOwn(sides, value.furnitureSide)
      ? value.furnitureSide : 'front';
    valid.furnitureAngle = Number.isFinite(value.furnitureAngle)
      ? Math.min(180, Math.max(-180, Math.round(value.furnitureAngle))) : 0;
  }
  for (const [key, {min, max, initial}] of Object.entries(dimensions)) {
    const n = value?.[key];
    valid[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : initial;
  }
  return valid;
}

// The shell supplies its own doorway. Keep the chosen outdoor package across shapes.
export function galleryAccessories(defaults,previous){
 if(!defaults||!previous)return normalizeAccessories(defaults??previous);
 const next={...defaults};
 for(const key of ['deck','approach','ramp','rampWidth','rampLength','furniture','furnitureSide','furnitureAngle','heatedFloor']){
  if(previous[key]!=null)next[key]=previous[key];
 }
 return normalizeAccessories(next);
}
