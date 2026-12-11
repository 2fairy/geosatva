import {wallProjection,wallClearBox} from './wall-panel-study.js';
import {dist,dot} from './geometry.js';
import {minPassageHeight} from './passage-clearance.js';

// Only the outside boundary is extruded. A vertical post, an uncovered strip
// or a missing connection cannot be fixed by translating the roof.
export function beltStudy(m,config){
 const minimum=config.skirtHeight??0,automatic=config.autoSkirt===true;
 const panels=[],faces=new Map(m.faces.map(f=>[f.faceKey,f]));
 const frame=new Map();
 for(const r of m.rails.rails)for(const key of r.signature.split(','))if(faces.get(key)?.skirt){
  if(!frame.has(key))frame.set(key,[]);
  frame.get(key).push(r);
 }
 for(const f of m.faces)if(f.skirt){
  const upper=faces.get(f.host);
  const tilt=upper?Math.atan2(-upper.n[1],dot(f.n,upper.n))*180/Math.PI:null;
  const rails=frame.get(f.faceKey)??[];
  if(f.firstFloor){
   const layout=wallProjection(f),ys=layout.outline.map(p=>p[1]);
   const bottom=Math.min(...ys),top=Math.max(...ys);
   panels.push({key:f.faceKey,host:f.host,owner:f.id,bay:f.wallBay??f.host,
    firstFloor:true,polygon:layout.outline,axis:layout.axis,origin:layout.origin,
    width:Math.max(...layout.outline.map(p=>p[0])),height:top-bottom,bottom,top,
    clear:wallClearBox(layout,rails,config.serviceHeight??0),tilt:Math.abs(top-m.skirtHeight)<1e-6?tilt:null});
  }else panels.push({key:f.faceKey,host:f.host,owner:f.id,width:dist(f.p[0],f.p[1]),height:f.p[2][1]-f.p[0][1],bottom:f.p[0][1],top:f.p[2][1],clear:clearBox(f,rails),tilt:Math.abs(f.p[2][1]-m.skirtHeight)<1e-6?tilt:null});
 }
 const routes=m.joints.filter(j=>m.parts.find(p=>p.id===j.a)?.dir!=='top').map(j=>{
  const c=j.passageClearance;
  const state=j.incomplete?'incomplete':j.kind==='open'?'gap':c?.height==null?'unknown':c.height<=0?'blocked':c.ok?'clear':'low';
  return {a:j.a,b:j.b,state,width:c?.width,height:c?.height,extra:state==='low'?Math.ceil((minPassageHeight-c.height)*1000-1e-6)/1000:0};
 });
 const extra=Math.max(0,...routes.map(q=>q.extra)),required=Math.round((m.skirtHeight+extra)*1000)/1000;
 const problem=routes.find(r=>!['low','clear'].includes(r.state));
 const status=!routes.length?'single':!m.strictPanels?.complete?'incomplete':problem?.state??(required>3?'limit':extra?'low':'clear');
 return {reserve:config.serviceHeight??0,automatic,minimum,actual:m.skirtHeight,required,extra,panels,routes,status};
}

export function fitBelt(m,config,rebuild){
 const plan=m.lowerBelt=beltStudy(m,config);
 if(!plan.automatic||plan.status!=='low')return m;
 const before=m.rails.validation;
 let target=plan.required;
 // Re-cut all contacts, including the ground rails and any tower posts.
 // A second correction covers a change in the limiting rail at the new fold.
 for(let i=0;i<2&&target<=3;i++){
  let trial;
  try{trial=rebuild(target)}catch(e){if(!(e instanceof RangeError))throw e;break}
  const check=beltStudy(trial,config),after=trial.rails.validation;
  if(!trial.strictPanels?.complete||['invalid','clashes','unsupportedEnds','noContact','affectedSeams'].some(k=>after[k]>before[k])||
    plan.routes.some(q=>!check.routes.some(t=>t.a===q.a&&t.b===q.b))||
    (m.postStudy?.posts?.length??0)>(trial.postStudy?.posts?.length??0))break;
  if(check.status==='clear'){
   trial.lowerBelt={...check,status:'raised',before:plan.routes};
   return trial;
  }
  if(check.status!=='low'||check.required<=target)break;
  target=check.required;
 }
 plan.status='unverified';
 return m;
}

// Clear rectangles in the wall plane, conservatively bounded by the four
// finished rails. No assumption about cavities, insulation or drilling.
export function serviceBays(m,excluded=new Set(m.opening?.excludedCells??[])){
 const plan=m.lowerBelt;
 if(!plan?.panels?.length)return [];
 const faces=new Map(m.faces.filter(f=>f.skirt&&(f.kind==='skirt'||f.kind==='wall')).map(f=>[f.faceKey,f]));
 return plan.panels.flatMap(p=>{
  const f=faces.get(p.key);
  if(!f||excluded.has(p.key)||m.glassCells?.has(p.key)||!p.clear)return [];
  const {left,right,top,bottom}=p.clear,free=top-bottom;
  const point=(x,y)=>p.firstFloor?[p.origin[0]+p.axis[0]*x,y,p.origin[2]+p.axis[2]*x]:f.p[0].map((v,i)=>i===1?y:v+(f.p[1][i]-v)*x/p.width);
  const h=plan.reserve;
  return [{...p,free,widthFree:right-left,fit:h<=free+1e-8,
   outline:h>0&&h<=free+1e-8?[point(left,bottom),point(right,bottom),point(right,bottom+h),point(left,bottom+h)]:[]}];
 });
}
function clearBox(f,rails){
 if(rails.length!==4||rails.some(r=>!r.solid.valid||r.clashes.length))return null;
 const [a,b]=f.p,w=dist(a,b),u=b.map((v,i)=>(v-a[i])/w);
 const x=v=>dot(v,u)-dot(a,u);
 let left=0,right=w,bottom=a[1],top=f.p[2][1];
 for(const r of rails){
  const vs=r.solid.surfaces.flat();
  if(Math.abs(r.a[1]-r.b[1])<1e-6){
   if(Math.abs(r.a[1]-a[1])<1e-6)bottom=Math.max(...vs.map(v=>v[1]));
   else top=Math.min(...vs.map(v=>v[1]));
  }else if(x(r.a)<w/2)left=Math.max(...vs.map(x));
  else right=Math.min(...vs.map(x));
 }
 return right>left&&top>bottom?{left,right,bottom,top}:null;
}
