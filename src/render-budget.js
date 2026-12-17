// A viewport preference, deliberately kept out of the model, undo stack
// and manufacturing exports. Tier drives pixels, foliage and postprocessing.
const preference='gran-render-mode';
const normal=value=>value==='detail'||value==='smooth'?value:'auto';
export function renderPreference(storage){
 try{return normal((storage??globalThis.localStorage).getItem(preference))}
 catch{return 'auto'}
}
export function setRenderPreference(value,storage){
 const mode=normal(value);
 try{(storage??globalThis.localStorage).setItem(preference,mode)}catch{}
 return mode;
}

export class RenderBudget {
 constructor(mode){this.select(mode)}
 select(mode){
  this.mode=normal(mode);
  this.tier=this.mode==='smooth'?0:this.mode==='detail'?3:2;
  this.changed=-Infinity;
  this.reset();
 }
 reset(kind,now){
  this.kind=kind;this.last=now;this.slow=0;this.fast=0;
 }
 // Only sample frames of continuous interaction. Initial shader compiles,
 // a stationary view, hidden tabs and several events per paint are not FPS.
 frame(kind,now){
  if(this.mode!=='auto')return this.tier;
  const dt=now-this.last;
  if(this.kind!==kind||!(dt>=0)||dt>380){
   this.reset(kind,now);return this.tier;
  }
  if(dt<5)return this.tier;
  this.last=now;
  this.slow=Math.max(0,this.slow+(dt>45?2:dt>27?1:-1));
  this.fast=dt<20?this.fast+1:Math.max(0,this.fast-6);
  const age=now-this.changed;
  const reduce=this.slow>=10&&this.tier>0&&age>=285;
  const raise=this.fast>=105&&this.tier<2&&age>=2250;
  if(reduce||raise){
   this.tier+=reduce?-1:1;
   this.changed=now;this.reset(kind,now);
  }
  return this.tier;
 }
}

export function renderRatio(w,h,dpr,tier,kind){
 const moving=kind==='walk'||kind==='inside';
 const scale=(moving?[.68,.84,1,1.58]:[.72,.92,1.15,1.72])[tier];
 const pixels=(moving?[380000,625000,990000,2150000]:[470000,790000,1350000,2600000])[tier];
 const area=Math.max(1,w*h);
 // On small phones an unscaled UI already occupies much of the screen.
 const min=area<310000?1:0;
 return Math.min(dpr||1,Math.max(min,scale),Math.sqrt(pixels/area));
}
