import {add,sub,mul,dist,cross,unit,mag} from './geometry.js';
import {panelSizes} from './modular-shell.js';

const eps=1e-7;
// Matching horizontal domes have identical transverse sections. Replace
// the sharp valley with one straight bay between two mirrored saw cuts.
export function twinNeck(parts,bodies){
 if(parts.length!==2)return null;
 const [a,b]=parts;
 if(b.dir==='top'||b.fixedYaw||a.local.meshInfo.template!==b.local.meshInfo.template||
    ['w','l','h','y'].some(k=>Math.abs(a[k]-b[k])>eps))return null;
 const axis=Math.abs(a.x-b.x)>eps?0:2,across=2-axis;
 const centres=parts.map(p=>[p.x,p.y,p.z]);
 if(Math.abs(centres[0][across]-centres[1][across])>eps)return null;
 const delta=centres[1][axis]-centres[0][axis],sign=Math.sign(delta),span=Math.abs(delta);
 const diameter=axis===0?a.w:a.l;
 if(span>=diameter-eps||span<.6)return null;
 const mid=(centres[0][axis]+centres[1][axis])/2;
 const stock=(a.designStock?.width??95)/1000;
 const widths=new Set(),aligned=[];
 const maxWidth=Math.min(span*.75,2*diameter/5,3.2);
 const minWidth=Math.max(.35,stock*3);
 if(maxWidth<minWidth)return null;
 for(let i=0;i<=60;i++)widths.add(minWidth+(maxWidth-minWidth)*i/60);
 // On a mesh vertex the profile can use an existing rail instead of a sliver.
 for(const f of bodies[0])for(const p of f.p){
  const w=(mid-p[axis])*2*sign;
  if(w>=minWidth&&w<=maxWidth)aligned.push(w);
 }
 aligned.sort((a,b)=>a-b);
 const anchors=aligned.filter((w,i)=>!i||w-aligned[i-1]>eps);
 // Bound the search on very dense meshes without rounding the actual cut plane.
 for(let i=0;i<Math.min(16,anchors.length);i++){
  widths.add(anchors.length>16?anchors[Math.round(i*(anchors.length-1)/15)]:anchors[i]);
 }
 let best=null;
 for(const width of widths){
  if(width>maxWidth||width<minWidth)continue;
  const left=mid-sign*width/2,right=mid+sign*width/2;
  const halves=[],bay=[];
  let shortest=width,trimmed=0;
  for(let i=0;i<2;i++){
   const plane=i?right:left;
   const side=p=>(p[axis]-plane)*sign*(i?-1:1);
   for(const f of bodies[i]){
    if(f.p.every(v=>side(v)<-eps)){halves.push(f);continue}
    if(f.p.every(v=>side(v)>eps))continue;
    const p=[];
    for(const [j,v] of f.p.entries()){
     const u=f.p[(j+1)%f.p.length],d=side(v),e=side(u);
     if(d<=eps)p.push(v);
     if(d>eps&&e< -eps||d< -eps&&e>eps)p.push(add(v,mul(sub(u,v),d/(d-e))));
    }
    if(p.length<3)continue;
    const cut=f.p.some(v=>side(v)>eps);
    if(cut&&!f.bottom)trimmed++;
    halves.push(cut?{...f,p,trimmed:true,kind:'cut'}:f);
    if(i)continue;
    for(const [j,u] of p.entries()){
     const v=p[(j+1)%p.length];
     if(cut&&!f.bottom)shortest=Math.min(shortest,dist(u,v));
     if(Math.abs(side(u))>eps||Math.abs(side(v))>eps)continue;
     const move=q=>q.map((x,k)=>k===axis?right:x);
     const ring=[v,u,move(u),move(v)],normal=cross(sub(u,v),sub(move(u),u));
     if(mag(normal)<eps)continue;
     const n=unit(normal);
     bay.push({p:ring,n,faceKey:a.id+'/neck/'+bay.length,id:a.id,owners:[a.id,b.id],bottom:f.bottom,
       kind:'cut',trimmed:true});
    }
   }
  }
  // Do not introduce a flat roof or leave an end shorter than two stock widths.
  if(shortest<stock*2||bay.some(f=>f.n[1]>1-1e-8)||!bay.length)continue;
  // The four edge midpoints form a planar diamond. Its transverse
  // diagonal is horizontal even on the steepest course.
  const panels=bay.flatMap(f=>{
   if(f.bottom)return [f];
   const p=f.p;
   const ring=p.map((q,i)=>mul(add(q,p[(i+1)%4]),.5));
   // Short rows keep their side rails intact. Mirror the two diagonals
   // at the centre so the infill follows the diamond above and below.
   if(dist(p[0],p[1])<stock*3.8){
    const [a,b,c,d]=p,[,e,,g]=ring;
    return [[a,b,e],[a,e,g],[g,e,d],[e,c,d]].map((q,i)=>({...f,p:q,
      faceKey:f.faceKey.replace('/neck/','/cheek/')+'/'+i}));
   }
   return [{...f,p:ring},...p.map((q,i)=>({...f,p:[q,ring[i],ring[(i+3)%4]],
    faceKey:a.id+'/cheek/'+f.faceKey.split('/').at(-1)+'/'+i}))];
  });
  if(!panelSizes(panels,a.maxCellArea).within)continue;
  shortest=Math.min(shortest,width/2,...bay.filter(f=>!f.bottom).map(f=>{const l=dist(f.p[0],f.p[1]);return l<stock*3.8?l:l/2}));
  // Prefer repeated long members and fewer cut panels. Use the shorter
  // connector to break ties and preserve both crowns.
  const score=Math.min(shortest,.6)*60-trimmed*.1-panels.length*.1-width*.25;
  if(!best||score>best.score)best={body:[...halves,...panels],score,width,shortest};
 }
 return best;
}
