// The front of a shelf is always +Z. Its accessible box stays rectangular,
// but the cabinet continues to the real facets, including at the bends.
// The additional scribed parts never earn storage capacity.
import * as T from './three-runtime.js';
import {fittedSolid} from './space-model.js';
import {mirror,overlaps} from './space-zones.js';
import {reserved} from './space-recess-plan.js';
import {ink} from './space-capsule.js';

function columns(room){
 const result=[],s=room.side;
 function add(box,lo,hi,row){
  const [l,r,,front]=mirror(s,box);
  let col=result.find(c=>c.l===l&&c.r===r&&c.front===front);
  if(!col){
   col={l,r,front,lo,hi,rows:[]};result.push(col);
  }
  col.lo=Math.min(col.lo,lo);col.hi=Math.max(col.hi,hi);
  if(row)col.rows.push(row);else col.machine=true;
 }
 if(room.machine)add(room.machine.box,0,.922);
 for(const row of room.rows)add(row.box,row.lo,row.hi,row);
 return result.sort((a,b)=>a.l-b.l);
}

// Batch the different cuts by material. Use the same triangle sections
// as the fitted shelves and the shower walls, also for the rear veneer.
function mill(plan){
 const groups=new Map();
 function cut(name,color,box,lo,hi,skin=false){
  const g=fittedSolid(plan,box,lo,hi),p=g.attributes.position.array;
  if(!groups.has(name))groups.set(name,{points:[],color,cuts:[]});
  const {points:out,cuts}=groups.get(name),first=out.length;
  if(!skin)for(const value of p)out.push(value);
  else for(let j=0;j<p.length;j+=9){
   // Exclude the two end caps, sides and front of the fitted volume.
   // Only the rear surface of the lining remains. A pair of opposed
   // veneers leaves the 12 mm board inside the shell, off its seams.
   const x=p[j],y=p[j+1],z=p[j+2];
   if(x===p[j+3]&&x===p[j+6]||y===p[j+4]&&y===p[j+7]||
      Math.abs(z-box[3])<1e-5&&z===p[j+5]&&z===p[j+8])continue;
   const normal=(p[j+3]-x)*(p[j+7]-y)-(p[j+4]-y)*(p[j+6]-x);
   if(Math.abs(normal)<1e-11)continue;
   for(const dz of [.003,.015]){
    const reverse=dz>.01?normal<0:normal>0;
    for(const k of reverse?[j,j+6,j+3]:[j,j+3,j+6])out.push(p[k],p[k+1],p[k+2]+dz);
   }
  }
  // A single visible run still consists of scribed blanks. Sculta must
  // not weld the end faces of adjacent columns into a non-manifold solid.
  if(out.length>first)cuts.push(out.length/3);
  g.dispose();
 }
 function finish(unit){
  for(const [name,{points,color,cuts}] of groups){
   if(!points.length)continue;
   const g=new T.BufferGeometry();
   g.userData.scultaCuts=cuts;
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));
   g.computeVertexNormals();
   const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.72}));
   m.name=name;m.userData.finish='WOOD';m.castShadow=m.receiveShadow=true;
   unit.add(m);
  }
 }
 return {cut,finish};
}

export function casework(plan,room,kit,wood){
 const s=room.side,cols=columns(room),{cut,finish}=mill(plan);
 const panel=plan.best.services?.panel?.box;
 const rect=(l,r,b)=>mirror(s,[l,r,-50,b]);
 for(const [i,c] of cols.entries()){
  const prev=cols[i-1],next=cols[i+1];
  const left=prev?(prev.r+c.l)/2:room.inner??c.l-.008;
  const right=next?(next.l+c.r)/2:room.wall??c.r+.008;
  const {front,hi,rows}=c;
  const box=rect(left,right,front);
  // Where a window or an upper inspection hatch interrupts the run,
  // stop on the proven rectangular footprint. Never board it over.
  if(reserved(plan,box,0,hi)||panel&&overlaps(panel,box)){
   for(const {box:[l,r,a],lo,hi} of rows){
    kit.part('stem',wood,(l+r)/2,(lo+hi)/2,a+.005,r-l-.032,hi-lo-.036,.01);
   }
   if(!c.machine&&rows[0]?.lo===.058){
    const [l,r,a,b]=rows[0].box;
    kit.part('stem',ink,(l+r)/2,.029,(a+b-.034)/2,r-l,.058,b-a-.034);
   }
   continue;
  }
  const back='Спинка по обшивке',frame='Ступенчатый корпус';
  const shoulder=c.machine?.922:.058;
  cut(back,0x966b49,box,.003,hi,true);
  if(!c.machine)cut('Общий цоколь',ink,rect(left,right,front-.035),.003,.058);
  // Full-depth webs at the steps tie the shorter column to the longer
  // one. They end on the exact same X as the neighbouring run.
  for(const [l,r] of [[left,c.l],[c.r,Math.min(c.r+.018,right)]]){
   if(r-l>.0005)cut(frame,wood,rect(l,r,front),.003,hi);
  }
  // Scribe a flush filler beside the WC. The narrow end does not
  // have a reachable opening and earns no litres.
  const end=c.r+.018;
  if(right>end+.018){
   cut(frame,wood,rect(right-.016,right,front),.058,hi);
   const span=right-.016-end;
   kit.part('stem',wood,s*(end+span/2),(hi+.058)/2,front-.009,span,hi-.058,.018);
   for(const y of [.058,hi-.018])cut(frame,wood,rect(end,right-.016,front-.018),y,y+.018);
  }
  if(c.machine){
   const [l,r,a]=room.machine.box;
   cut(frame,wood,[l,r,-50,a+.06],.858,.894);
  }
  for(const {box:[l,r,a],lo,hi} of rows){
   // All horizontal and vertical returns are real boards, not a solid
   // filler behind the visible storage. Leave the hose chase intact.
   if(lo>=shoulder){
    for(const y of [lo,hi-.018])cut(frame,wood,[l,r,-50,a],y,y+.018);
    for(const x of [l,r-.016])cut(frame,wood,[x,x+.016,-50,a],lo+.018,hi-.018);
   }
  }
 }
 return finish;
}
