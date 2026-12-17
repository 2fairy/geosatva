// Shared by the plan cameras and the walking editor. These are inspection
// states. None of them affects the saved plan or the panel schedule.
export function roomAction(state,key){
 const access=/^(utility|laundry)(Left|Right)$/.exec(key);
 if(access){
  const [,bay,dir]=access,sign=dir==='Right'?-1:1;
  state[bay]=state[bay]===sign?0:sign;
 }else if(key==='left'||key==='right'||key==='slide'){
  const side=key==='right'?-1:1;
  state.slide=state.slide===side?0:side;
  state.tray=false;
 }else{
  state[key]=!state[key];
  if(state[key]){
   if(key==='pantry')state.cassette=false;
   if(key==='project')state.fridge=state.kitchen=false;
   if(key==='kitchen'||key==='fridge')state.project=false;
   if(key==='tray')state.slide=-1;
   const floor=['night','drawer','chest','table'];
   if(floor.includes(key))for(const other of floor)if(other!==key)state[other]=false;
  }
 }
 if(!state.table)state.teaSet=false;
 state.inspect=false;
 if(state.area==='overhead'&&key!=='overhead'){state.area='';state.overhead=false}
 if(key==='mirror')state.area=state.mirror?'mirror':'';
 else if(key==='door'){state.mirror=false;if(state.area==='mirror')state.area=''}
 else if(key==='pantry'&&state.area)state.area='';
 return state;
}
export function cameraState(state,mode){
 if(mode!==state.camera){
  if(mode==='bridges'||mode==='annex-bridges'){
   state.gardenSlot=0;state.lift=0;
  }
  state.overhead=state.inspect=state.tray=state.drawer=false;
  state.kitchen=mode==='kitchen';state.fridge=false;
  state.slide=0;state.laundry=state.utility=0;state.chest=state.cassette=false;
  state.mirror=false;state.area='';
  state.pantry=mode==='boiler';state.door=false;
  if(mode==='kitchen')state.project=false;
  if(mode==='cinema'){state.project=true;state.night=false}
 }
 state.camera=mode;
 return state;
}
