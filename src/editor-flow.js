// The right panel chooses a working view. Walking is a camera operation on
// the selected model, never a request to add a furnished room.
export const workspaceVisit=(filled,interior)=>interior?'interior':filled?'dome':'frame';

export const afterPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));

// A newer scene invalidates the previous one, including asynchronous work
// that completes after a quick tab switch. Progress describes actual work.
export function viewTasks(display,paint=afterPaint){
 let active=0,showing=false;
 function cancel(){
  ++active;
  if(showing)display(null);
  showing=false;
 }
 return {cancel,start(label){
  const id=++active,current=()=>id===active;
  showing=true;display(label);
  return {current,async paint(next){
   if(!current())return false;
   if(next)display(next);
   await paint();
   return current();
  },done(){if(current())cancel()}};
 }};
}

// Run one search at a time. Never attach a worker response to a different
// entrance or seed. A superseded search relinquishes CPU immediately.
export function layoutQueue(create=()=>new Worker(new URL('./space-layout-worker.js',import.meta.url),{type:'module'})){
 let worker,pending;
 function stop(){
  const last=pending;
  pending=null;
  worker?.terminate();worker=null;
  last?.resolve(null);
 }
 function solve({door,signature,...input}){
  // The door is a live Three.js group. Compare identity locally, send
  // only its measured entry and the serializable model to the worker.
  if(pending&&signature!=null&&pending.signature===signature&&pending.model===input.model&&pending.door===door)return pending.promise;
  if(pending)stop();
  const ticket=pending={door,signature,model:input.model};
  return ticket.promise=new Promise((resolve,reject)=>{
   ticket.resolve=resolve;
   const fail=reason=>{
    if(pending!==ticket)return;
    pending=null;stop();reject(new Error(reason));
   };
   try{
    worker??=create();
    worker.onerror=e=>{e.preventDefault?.();fail(e.message??'Layout worker unavailable')};
    worker.onmessageerror=()=>fail('Unreadable layout');
    worker.onmessage=({data})=>{
     if(pending!==ticket)return;
     if(!data?.result){fail(data?.error??'Incomplete layout');return}
     pending=null;resolve(data.result);
    };
    worker.postMessage(input);
   }catch(e){fail(e.message)}
  });
 }
 return {solve,stop};
}

// Unlike the current layout, a suggestion is optional and disposable.
// The user can keep inspecting the current room while the search runs.
export function shapeSearch(changed,create=()=>new Worker(new URL('./space-worker.js',import.meta.url),{type:'module'})){
 let task=null,progress=null,result=null;
 function reset(){
  const prior=task;
  task=progress=result=null;
  prior?.worker?.terminate();
 }
 function stop(){
  if(!task&&!result)return;
  reset();changed();
 }
 function run(request){
  reset();
  const job=task={};
  function finish(value){
   if(task!==job)return;
   reset();result=value;changed();
  }
  const fail=()=>finish({error:true});
  try{
   const worker=job.worker=create();
   worker.onerror=e=>{e.preventDefault?.();fail()};
   worker.onmessageerror=fail;
   worker.onmessage=({data})=>{
    if(task!==job)return;
    if(data?.total){progress=data;changed();return}
    if(!data?.result){fail();return}
    finish({...data.result,base:request.base});
   };
   progress={done:0,total:0};
   worker.postMessage(request);
  }catch{fail();return}
  if(task===job)changed();
 }
 return {run,stop,get progress(){return progress},get result(){return result}};
}

// In an orthographic overview, give the upper view selector and lower
// camera dock their actual size in pixels. Zoom stays centred on the
// remaining canvas. Perspective walks have a separate, unshifted lens.
export function roomFrustum(w,h,radius,pair,zoom,up,down){
 const available=Math.max(h*.32,h-up-down);
 const half=radius*(pair?1.075*Math.max(.79*h/available,h/w):1.06*Math.max(h/available,h/w));
 const shift=half*(up-down)/(h*zoom);
 return {top:half+shift,bottom:-half+shift,left:-half*w/h,right:half*w/h};
}

// Preserve the authored horizontal view when the inspector takes width
// from a wide shot. On a narrow phone, cap distortion and allow panning.
export function roomPerspective(fov,aspect,framed=1){
 if(aspect>=framed)return Math.min(108,fov);
 return Math.min(108,2*Math.atan(Math.tan(fov*Math.PI/360)*framed/aspect)*180/Math.PI);
}
