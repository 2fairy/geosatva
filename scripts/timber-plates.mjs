// Orthographic companion plates to house-etchings. All distances in the
// source assembly are metres. The two states share their projection and crop.
import {writeFile} from 'node:fs/promises';
import {ShapeUtils,Vector2,Vector3,Matrix4} from 'three';
import {add,sub,mul,dot,cross,mag} from '../src/geometry.js';
import {roomDetails} from '../src/timber-details.js';
import {basis} from '../src/sheets.js';
import {buildTimberFrame} from '../src/timber-model.js';
import {editions,roomEdition} from '../src/room-editions.js';
import {edgePairs,path,mark} from './house-etch-view.mjs';

const bearings={saucer:-.61,wing:.63,lookout:.48,bay:-.55,bridge:.24,wings:.26,court:-.29,garden:.42,alpine:.7};
const at=(a,b,t)=>add(a,mul(sub(b,a),t));
function clip(p,side){
 const q=[];
 for(const [a,b] of edgePairs(p)){
  const s=side(a),t=side(b);
  if((s<0)!==(t<0))q.push(at(a,b,s/(s-t)));
  if(t>=0)q.push(b);
 }
 return q;
}

function faces(part){
 if(part.solid)return part.solid.surfaces;
 let front,back;
 if(part.p){
  front=part.p;
  if(!part.thickness)return [front];
  back=front.map(v=>sub(v,mul(part.n,part.thickness)));
 }else{
  const {side,n}=part.frame;
  const end=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>add(p,add(mul(side,x*part.width/2),mul(n,y*part.depth/2))));
  front=end(part.a);back=end(part.b);
 }
 return prism(front,back);
}
function prism(front,back){
 return [front,back,...front.map((p,i)=>[front.at(i-1),p,back[i],back.at(i-1)])];
}

// Use the very same Sculta instance transforms as the walkthrough. At
// catalogue scale, show stock and turned profiles without the bevel mesh.
function details(model){
 const result=[],matrix=new Matrix4();
 for(const mesh of roomDetails(model)?.children??[]){
  mesh.geometry.computeBoundingBox();
  const {max}=mesh.geometry.boundingBox;
  const round=max.x>.7;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);
   const scale=new Vector3().setFromMatrixScale(matrix);
   if(Math.max(scale.x,scale.z,scale.y)<.14)continue;
   const count=round?28:4;
   const end=y=>Array.from({length:count},(_,j)=>{
    const theta=(j+.5)*Math.PI*2/count,k=round?1:Math.SQRT2;
    return new Vector3(k*max.x*Math.cos(theta),y,k*max.z*Math.sin(theta)).applyMatrix4(matrix).toArray();
   });
   result.push({part:{interior:true,detail:true,round},planes:prism(end(.5),end(-.5))});
  }
  mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
 }
 return result;
}

function camera(parts,id,top=false){
 const yaw=top?0:bearings[id],pitch=top?Math.PI/2:id==='lookout'?.35:id==='saucer'?.28:.49;
 const along=[Math.sin(yaw),0,Math.cos(yaw)];
 const to=basis(add(mul(along,Math.cos(pitch)),[0,Math.sin(pitch),0]));
 const pts=parts.flatMap(({planes})=>planes.flat().map(to));
 const [[x,w],[y,h]]=[0,1].map(i=>{
  const lo=pts.reduce((a,b)=>Math.min(a,b[i]),Infinity),hi=pts.reduce((a,b)=>Math.max(a,b[i]),-Infinity);
  return [(lo+hi)/2,hi-lo];
 });
 const scale=Math.min(756/w,716/h);
 return {along:top?[0,0,0]:along,project:p=>{
  const [u,v,z]=to(p);
  return [400+scale*(u-x),400-scale*(v-y),scale*z];
 }};
}

// Convex shadows in paper space. Split only concave panels, retaining the
// original contour for the pen so no tessellation diagonal reaches the SVG.
function side(a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
 return p=>((p[1]-a[1])*dx-(p[0]-a[0])*dy)/d;
}
function pieces(p){
 const sides=edgePairs(p).map(([a,b])=>side(a,b));
 if(sides.every(f=>p.every(q=>f(q)>-1e-5)))return [p];
 return ShapeUtils.triangulateShape(p.map(([x,y])=>new Vector2(x,y)),[]).map(t=>t.map(i=>p[i]));
}
function surface(p){
 let n=[0,0,0];
 for(const [a,b] of edgePairs(p))n=add(n,cross(sub(a,p[0]),sub(b,p[0])));
 if(Math.abs(n[2])<1e-5)return;
 if(n[2]<0)p.reverse();
 const [u,v]=mul(n,1/n[2]),[x,y,z]=p[0];
 const above=q=>(q[0]-x)*u+(q[1]-y)*v+q[2]-z;
 const bounds=[0,1,2].map(i=>p.map(q=>q[i]));
 const [left,top,far]=bounds.map(v=>Math.min(...v)),[right,bottom,near]=bounds.map(v=>Math.max(...v));
 const tests=pieces(p).map(r=>[q=>-above(q)-.012,...edgePairs(r).map(([a,b])=>side(a,b))]);
 return {p,tests,near,blocks:f=>near>f.far+.012&&left<=f.right&&right>=f.left&&top<=f.bottom&&bottom>=f.top,
  left,right,top,bottom,far};
}

// Remove a convex region from a segment. A shadow is bounded by the
// projected face and its actual depth plane, even at penetrating joints.
function ink(a,b,blockers){
 const intervals=[];
 for(const tests of blockers){
  let lo=0,hi=1;
  for(const test of tests){
   const s=test(a),t=test(b);
   if(s<0&&t<0){hi=-1;break}
   if(s<0)lo=Math.max(lo,s/(s-t));
   if(t<0)hi=Math.min(hi,s/(s-t));
   if(hi<=lo)break;
  }
  if(hi>lo)intervals.push([lo,hi]);
 }
 const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
 let start=0,d='';
 const draw=end=>{if((end-start)*length>.68)d+=path([at(a,b,start),at(a,b,end)])};
 for(const [lo,hi] of intervals.sort((a,b)=>a[0]-b[0])){
  draw(lo);start=Math.max(start,hi);
  if(start>=1)break;
 }
 draw(1);
 return d;
}

function pane(p,blockers){
 let q=p;
 for(const [a,b] of edgePairs(p)){
  const d=side(a,b);
  q=clip(q,x=>d(x)-3.4);
 }
 if(q.length<3)return '';
 // Keep each fragment convex so a foreground mullion can split a pane.
 let parts=[q];
 for(const tests of blockers){
  parts=parts.flatMap(r=>{
   if(tests.some(test=>r.every(x=>test(x)<.001)))return [r];
   const outside=[];
   for(const test of tests){
    const piece=clip(r,x=>-test(x));
    const area=piece.reduce((v,[x,y],i)=>v+x*piece.at(i-1)[1]-y*piece.at(i-1)[0],0);
    if(Math.abs(area)>.01)outside.push(piece);
    r=clip(r,test);
    if(r.length<3)break;
   }
   return outside;
  });
 }
 if(!parts.length)return '';
 const center=q.reduce(add).map(t=>t/q.length);
 let streaks='';
 for(const shift of [-3,3]){
  const delta=([x,y])=>x+y-center[0]-center[1]+shift;
  const hits=[];
  for(const [a,b] of edgePairs(q)){
   const s=delta(a),t=delta(b);
   if((s<0)!==(t<0))hits.push(at(a,b,s/(s-t)));
  }
  if(hits.length!==2)continue;
  const [a,b]=hits,t=Math.min(.21,15/mag(sub(a,b)));
  streaks+=ink(at(a,b,.5-t),at(a,b,.5+t),blockers);
 }
 return mark(parts.map(r=>path(r,true)).join(''),.24,'#090909','#090909')+mark(streaks,1.8,'#fff');
}

function plate(parts,{project,along},height,cut){
 const planes=[];
 for(const {part,planes:polygons} of parts){
  const furnishing=part.interior||['plant','linen','fabric','furniture'].includes(part.kind);
  if(!cut&&part.solid&&part.name.startsWith('Ребро'))continue;
  const width=part.detail?1.1:furnishing?1.5:part.kind==='metal'||part.kind==='glass'?2.8:
   ['siding','deck','wood'].includes(part.kind)?1:1.55;
  const ring=part.round?polygons[0].map(project):null;
  for(const poly of polygons){
   const p=cut&&!furnishing&&part.kind!=='floor'?
    clip(poly,q=>Math.max(height+.16,height+1.53-.52*dot(q,along))-q[1]):poly;
   if(p.length<3)continue;
   const face=surface(p.map(project));
   if(!face)continue;
   let edges=edgePairs(face.p);
   if(ring&&poly!==polygons[0]&&poly!==polygons[1]){
    // Of the vertical edges on a turned part only print the two tangents.
    edges=[0,1].map(i=>[project(poly[i]),project(poly[3-i])]).filter(([a,b])=>{
     const d=side(a,b);
     return ring.every(p=>d(p)<1e-5)||ring.every(p=>d(p)>-1e-5);
    });
   }
   planes.push({...face,edges,width,glass:part.kind==='glass'&&poly===part.p,
    floor:cut&&part.kind==='floor'&&poly===part.p?poly:null});
  }
 }
 planes.sort((a,b)=>b.near-a.near);
 let windows='';
 const lines=new Map(),seen=new Set();
 function draw(a,b,blockers,width){
  const d=ink(a,b,blockers);
  if(d&&!seen.has(d)){
   seen.add(d);
   lines.set(width,(lines.get(width)??'')+d);
  }
 }
 for(const f of planes){
  if(!f.edges.length)continue;
  const blockers=[];
  for(const other of planes){
   if(other.near<=f.far+.012)break;
   if(other!==f&&other.blocks(f))blockers.push(...other.tests);
  }
  if(f.glass)windows+=pane(f.p,blockers);
  for(const [a,b] of f.edges)a[0]<b[0]?draw(a,b,blockers,f.width):draw(b,a,blockers,f.width);
  if(f.floor){
   const xs=f.floor.map(p=>p[0]);
   for(let x=Math.ceil(Math.min(...xs)/.18)*.18;x<Math.max(...xs);x+=.18){
    const hits=[];
    for(const [a,b] of edgePairs(f.floor)){
     if((a[0]<x)!==(b[0]<x))hits.push(at(a,b,(x-a[0])/(b[0]-a[0])));
    }
    hits.sort((a,b)=>a[2]-b[2]);
    for(let i=1;i<hits.length;i+=2)draw(project(hits[i-1]),project(hits[i]),blockers,.6);
   }
  }
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" stroke-linecap="round" stroke-linejoin="round">'+
  '<rect width="800" height="800" fill="#fff"/><g id="shell">'+windows+
  [...lines].map(([width,d])=>mark(d,width)).join('')+'</g><g id="foreground"></g></svg>\n';
}
const top=process.argv.includes('--plan');
const only=process.argv.slice(2).filter(arg=>arg!=='--plan');
for(const id of only.length?only:Object.keys(editions))for(const i of editions[id].keys()){
 const model=buildTimberFrame(roomEdition(id,i));
 const parts=[...model.panels,...model.beams].map(part=>({part,planes:faces(part)}));
 const view=camera(parts,id,top);
 parts.push(...details(model));
 const suffixes=top?['-'+editions[id][i]+'-plan']:i?['-'+editions[id][i]+'-cut']:['','-cut'];
 const directory=top?'rooms/room-':'plates/ink-room-';
 for(const suffix of suffixes){
  const svg=plate(parts,view,model.levels.room.y,!!suffix);
  if(/NaN|undefined|Infinity/.test(svg))throw Error('Invalid plate '+id);
  await writeFile(new URL('../assets/'+directory+id+suffix+'.svg',import.meta.url),svg);
  console.log(id,suffix,svg.length);
 }
}
