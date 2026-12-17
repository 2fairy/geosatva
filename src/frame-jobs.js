// The worker and the synchronous fallback must choose the same tower
// seat and the same preview. Keep the original node objects for snap()
// unless the solver actually changed the configuration.
export function previewFrame({config,tower},buildFrame,autoTower){
 // Fitting a compound roof already builds and validates the whole frame.
 // Use it on this job only, without retaining a second model or rebuilding
 // the partial preview and then solving the same seams again.
 let validated;
 const fitted=tower?autoTower(config,frame=>{validated=frame}):config;
 if(validated)return {frame:validated,preview:false,adjusted:fitted};
 const preview=fitted.freePlacement&&fitted.nodes.length>=2&&fitted.nodes.filter(n=>n.dir!=='top').length>=2;
 const frame=buildFrame(fitted,{preview});
 return fitted===config?{frame,preview}:{frame,preview,adjusted:fitted};
}

// Coalesce a burst of edits before allocating a worker. Reuse an idle
// module graph for the next edit, but stop superseded CPU work at once.
export function frameJobs(create=()=>new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'}),clock=globalThis){
 let worker,pending,idle;
 function release(){
  worker?.terminate();worker=null;
 }
 function cancel(){
  clock.clearTimeout(idle);
  if(!pending)return;
  const old=pending;
  pending=null;
  clock.cancelAnimationFrame(old.raf);
  clock.clearTimeout(old.timer);
  if(old.sent)release();
 }
 function request(read,done){
  const burst=!!pending;
  cancel();
  const job=pending={};
  function schedule(delay){
   job.raf=clock.requestAnimationFrame(()=>{
    if(job!==pending)return;
    if(delay)job.timer=clock.setTimeout(launch,85);
    else job.raf=clock.requestAnimationFrame(launch);
   });
  }
  function launch(){
   if(pending!==job)return;
   const input=read(),key=JSON.stringify(input.config);
   const dispatch=job.sent={};
   function finish(reply){
    if(pending!==job||job.sent!==dispatch)return;
    job.sent=null;
    if(!reply)release();
    else worker.onmessage=worker.onerror=worker.onmessageerror=null;
    // A drag may have changed a dimension in place since dispatch,
    // before its next throttled update or pointer-up has fired.
    const latest=read();
    if(latest.config!==input.config||JSON.stringify(latest.config)!==key){
     schedule(true);return;
    }
    pending=null;
    if(worker)idle=clock.setTimeout(release,12000);
    done(job,input,reply);
   }
   try{
    worker??=create();
    worker.onmessage=({data})=>finish(data?.frame||data?.range!=null||data?.error?data:null);
    worker.onerror=e=>{e.preventDefault?.();finish(null)};
    worker.onmessageerror=()=>finish(null);
    worker.postMessage({task:'preview',...input});
   }catch{finish(null)}
  }
  schedule(burst);
  return job;
 }
 return {request,stop(){cancel();release()}};
}
