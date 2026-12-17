import {cross,dot,dist,mag,sub,unit} from './geometry.js';
import {exterior,layout,contours} from './composition.js';
import {classifyPanels} from './strict-panels.js';
import {sourceBody,measureBodies} from './free-exterior.js';
import {makeBridgeSolid} from './free-bridge.js';
import {planGap} from './docking.js';
import {singleLoop} from './panel-outline.js';
import {joinedArches} from './joined-arches.js';
import {twinNeck} from './system-neck.js';
import earcut from '../node_modules/earcut/src/earcut.js';

// Replace just the apex by a collar between two complete horizontal rings.
// The upper floor and the cap of the lower dome cancel in the solid union.
function seatTop(parts,bodies,d){
 const parent=parts.find(p=>p.id===d.parent),index=parts.indexOf(parent);
 const lower=bodies[index],upper=bodies[parts.indexOf(d)].find(f=>f.bottom).p;
 const peak=parent.y+parent.h;
 const level=Math.max(...lower.flatMap(f=>f.p.map(p=>p[1])).filter(y=>y<peak-1e-6));
 if(d.y<=level+1e-6)return;
 const rim=[],base=[];
 for(const face of lower){
  const p=face.p.filter(q=>q[1]<=level+1e-6);
  for(const q of p)if(Math.abs(q[1]-level)<1e-6&&!rim.some(a=>dist(a,q)<1e-6))rim.push(q);
  if(p.length>=3)base.push(p.length===face.p.length?face:{...face,p,trimmed:true,kind:'cut'});
 }
 rim.sort((a,b)=>Math.atan2(b[2]-parent.z,b[0]-parent.x)-Math.atan2(a[2]-parent.z,a[0]-parent.x));
 const collar=makeBridgeSolid(rim,upper,{id:'seat-'+d.id,owners:[d.id,parent.id]});
 if(!collar)throw new RangeError('Не удалось построить опорное кольцо');
 base.push({id:parent.id,p:rim,n:[0,1,0],faceKey:parent.id+'/cap',kind:'cut'});
 bodies[index]=base;
 bodies.push(collar.faces.map(f=>({...f,id:d.id,owners:[d.id],trimmed:true,kind:'cut'})));
}

// Union fragments share a source ID. Reassemble each perimeter before triangulating
// cut cells so the internal planes used by the Boolean operation never become rails.
function joinSystems(parts){
 const bodies=parts.map(sourceBody);
 const links=parts.slice(1).map(d=>{
  const parent=parts.find(p=>p.id===d.parent);
  const gap=planGap(bodies[parts.indexOf(parent)].at(-1).p,bodies[parts.indexOf(d)].at(-1).p);
  return {a:d.id,b:d.parent,fa:d.link.childFace,fb:d.link.parentFace,depth:d.depth??0,offset:d.offset??0,
   kind:gap>1e-7?'open':gap< -1e-7?'overlap':'touch'};
 });
 for(const d of parts)if(d.dir==='top')seatTop(parts,bodies,d);
 const fitted=joinedArches(parts,bodies);
 const neck=links[0]?.kind==='overlap'?twinNeck(parts,bodies):null;
 if(neck)links[0].transition=neck.width;
 const m=measureBodies(parts,fitted?[fitted]:neck?[neck.body]:bodies,links,contours);
 const outlines=new Map();
 for(const e of m.edges)for(const key of e.signature.split(',')){
  if(!outlines.has(key))outlines.set(key,[]);
  outlines.get(key).push(e);
 }
 const groups=new Map();
 for(const f of m.faces){
  if(!groups.has(f.faceKey))groups.set(f.faceKey,[]);
  groups.get(f.faceKey).push(f);
 }
 const faces=[];
 for(const [key,group] of groups){
  const [f]=group;
  if(group.length===1&&!f.trimmed&&f.kind!=='transition'){faces.push(f);continue}
  const ring=singleLoop(outlines.get(key)??[],f.n);
  if(!ring){
   // A raised base can surround a hole. Retain the disjoint convex pieces.
   group.forEach((g,i)=>faces.push({...g,trimmed:true,kind:'cut',faceKey:key+'/piece-'+i}));
   continue;
  }
  const loop=ring.filter((p,i)=>{
   const a=sub(p,ring[(i+ring.length-1)%ring.length]),b=sub(ring[(i+1)%ring.length],p);
   return mag(cross(a,b))>1e-7*Math.max(mag(a),mag(b));
  });
  if(loop.length>=3&&loop.every((p,i)=>dot(cross(sub(p,loop[(i+loop.length-1)%loop.length]),sub(loop[(i+1)%loop.length],p)),f.n)>0)){
   faces.push({...f,p:loop,kind:'cut',trimmed:true});
   continue;
  }
  if(loop.length<3)throw new RangeError('Не удалось замкнуть контур стыка');
  const u=unit(sub(loop[1],loop[0])),v=cross(f.n,u);
  const indices=earcut(loop.flatMap(p=>[dot(p,u),dot(p,v)]));
  if(indices.length!==3*(loop.length-2))throw new RangeError('Не удалось разбить панель стыка');
  for(let i=0;i<indices.length;i+=3){
   const p=indices.slice(i,i+3).map(j=>loop[j]);
   if(dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),f.n)<0)p.reverse();
   faces.push({...f,p,kind:'cut',trimmed:true,faceKey:key+'/joint-'+i/3});
  }
 }
 m.faces=faces;m.edges=contours(faces);
 m.seams=m.edges.filter(e=>e.seam).length;
 m.length=m.edges.reduce((n,e)=>n+dist(e.a,e.b),0);
 for(const d of m.parts){
  d.template={triangle:0,diamond:0,cut:0};
  for(const f of faces)if(f.id===d.id)d.template[f.kind]++;
  if(d.dir==='top'&&d.connection)d.connection.kind=m.edges.some(e=>e.owners.includes(d.id)&&e.owners.includes(d.parent))?'overlap':'open';
 }
 return m;
}

export function systemShell(config,{refine=false}={}){
  const {system,nodes}=config;
  if(!nodes.length||!['tria','zome'].includes(system))throw new RangeError('Unknown dome system');
  const parts=layout({...config,freePlacement:true},{refine});
  const m=parts.length===1?exterior(parts):joinSystems(parts);
  m.system=system;
  if(system==='zome'&&config.productionGrid)m.lappedSkin=true;
  const validEdges=m.edges.every(e=>{
    const ground=Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))<=1e-6;
    const directions=Object.values(e.faceDirections);
    return ground&&directions.length===1?true:directions.length===2&&directions[0]===-directions[1];
  });
  const panels=classifyPanels(m);
  if(!validEdges||!(m.volume>0)||!Number.isFinite(m.volume)||panels.size!==m.faces.length||
      [...panels.values()].some(p=>!p.allowed)){
    // A widened entrance chord can leave a sliver at the intersection
    // of two legacy TRIA domes. Retry with regular courses, preserving
    // dimensions and overlap, and run all the same topology checks.
    if(system==='tria'&&!config.productionGrid&&nodes.some(n=>n.frontBay)&&nodes.filter(n=>n.dir!=='top').length>1){
      return systemShell({...config,nodes:nodes.map(n=>({...n,frontBay:undefined}))},{refine});
    }
    throw new RangeError('Invalid dome geometry');
  }
  m.strictPanels={complete:true,openEdges:0,missing:0,missingArea:0,affected:[],unified:[],count:m.faces.length};
  return m;
}
