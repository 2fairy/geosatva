import {terraceBoards} from './terrace-layout.js';
import {relief} from './terrain.js';
import * as T from 'three';
import {entryAnchor} from './entry-preview.js';
import {deckPlan,deckGround,deckTop} from './deck.js';
import {hd6Reference,hd6Finish} from './hd6-reference.js';
import {add,sub,mul,dist,mean,unit,cross} from './geometry.js';

const pairs=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const to2=p=>new T.Vector2(p[0],p[2]);
const at=(p,h)=>[p[0],h,p[2]];
const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const up=[0,1,0];
const names={starter:'Стартовый брус',pile:'Свая',cap:'Оголовок',beam:'Обвязка',brace:'Распорка',joist:'Лага',board:'Доска',layer:'Слой'};
const codes={starter:'СБ',pile:'СВ',cap:'ОГ',beam:'ОБ',brace:'РС',joist:'ЛГ',board:'ДС',layer:'СЛ'};

// All sizes are in metres. The finished walking plane is the datum for the
// portal, the walls and the stair. A dry floor omits the entire wet build-up.
export function constructionBase(model,accessories={},plans=null){
 const m=model.source??model;
 const ref=m.hd6?hd6Reference():null;
 const result={parts:[],starters:[],piles:[],caps:[],beams:[],braces:[],joists:[],boards:[],layers:[],reference:!!ref};
 const layers=accessories?.heatedFloor===false?[]:hd6Finish;
 const floor=-layers.reduce((v,s)=>v+s.depth,0),lag=floor-.027,beam=lag-.161;
 const scaled=!ref&&m.hd6Scale?hd6Reference():null;
 const rings=ref?[ref.rim]:deckPlan(m,0).map(plan=>plan.ring.map(v=>[v.x,0,v.y]));
 let sector=0;
 function prism(kind,points,top,thickness,extra={}){
  const p=points.map(q=>at(q,top)),bottom=top-thickness;
  if(!T.ShapeUtils.isClockWise(p.map(to2)))p.reverse();
  const base=p.map(q=>at(q,bottom));
  const surfaces=[p,base.toReversed(),...pairs(p).map(([a,b],i)=>[b,a,base[i],base[(i+1)%p.length]])];
  const list=(extra.terrace?result.terrace:result)[kind+'s'];
  const id=(extra.terrace?'Т':'')+codes[kind]+'-'+(list.length+1);
  const part={id,kind,name:(extra.terrace?'Терраса · ':'')+names[kind],p,top,bottom,thickness,surfaces,...extra};
  list.push(part);result.parts.push(part);
 }
 function bar(kind,a,b,width){
  if(dist(a,b)<1e-5)return;
  const side=mul(unit(cross(up,sub(b,a))),width/2);
  const top=kind==='beam'?beam:lag;
  prism(kind,[add(a,side),add(b,side),sub(b,side),sub(a,side)],top,.161,
   {a:at(a,top),b:at(b,top),length:dist(a,b),width});
 }
 function support([x,,z],central){
  const disk=r=>Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),0,z+r*Math.sin(i*Math.PI/8)]);
  const head=central?beam:beam-.161;
  prism('pile',disk(.055),head-.012,head-.012-deckGround,{x,z,central});
  prism('cap',disk(central?.375:.10),head,.012,{x,z,central});
 }
 function belt(points){
  for(const [a,b] of pairs(points)){
   if(dist(a,b)<1e-5)continue;
   const shift=mul(unit(cross(up,sub(b,a))),.054);
   bar('beam',a,b,.054);bar('beam',add(a,shift),add(b,shift),.054);
  }
 }
 const anchor=m.edges&&entryAnchor(deckPlan(m,0),accessories);
 for(const ring of rings){
  // HD6 p.13. Intersect neighbouring parallel offsets at each mitre.
  // 42 mm is the inferred set-back from the cassette edge to the outer face.
  const winding=Math.sign(pairs(ring).reduce((s,[a,b])=>s+a[0]*b[2]-a[2]*b[0],0));
  const normals=pairs(ring).map(([a,b])=>mul(unit(cross(sub(b,a),up)),winding));
  const inset=d=>ring.map((p,i)=>{
   const a=normals[(i+ring.length-1)%ring.length],b=normals[i];
   const q=add(a,b),scale=d/Math.max(.25,1+a[0]*b[0]+a[2]*b[2]);
   return add(p,mul(q,scale));
  });
  const outer=inset(.042),inner=inset(.107);
  for(const [i,[a,b]] of pairs(outer).entries()){
   const c=inner[i],d=inner[(i+1)%ring.length];
   if(dist(a,b)<1e-5||dist(c,d)<1e-5)continue;
   const intervals=[[0,1]];
   if(anchor){
    const rel=p=>to2(p).sub(anchor.point),x=p=>rel(p).cross(anchor.axis);
    const l=x(a),r=x(b),half=(accessories.openingWidth??1.04)/2+.05;
    if(Math.abs(l-r)>1e-8){
     const [lo,hi]=[(-half-l)/(r-l),(half-l)/(r-l)].sort((u,v)=>u-v);
     if(hi>0&&lo<1&&Math.abs(rel(mix(a,b,(Math.max(lo,0)+Math.min(hi,1))/2)).dot(anchor.axis))<1.85){
      intervals.length=0;
      if(lo>0)intervals.push([0,lo]);
      if(hi<1)intervals.push([hi,1]);
     }
    }
   }
   for(const [u,v] of intervals){
    const s=mix(a,b,u),t=mix(a,b,v);
    if(dist(s,t)<1e-5)continue;
    prism('starter',[s,t,mix(c,d,v),mix(c,d,u)],0,.129,{a:s,b:t,length:dist(s,t),width:.065,coveredTop:!ref&&!scaled});
   }
  }
  let y=floor;
  for(const {name,depth} of layers){
   y+=depth;prism('layer',ref||scaled?inner:ring,Math.abs(y)<1e-9?0:y,depth,{name});
  }
  if(ref){
   const outline=ref.piles.filter(p=>!p.central).map(p=>[p.x,0,p.z]);
   belt(outline);
   for(const {x,z,central} of ref.piles)support([x,0,z],central);
   for(const {a,b} of ref.joists)bar('joist',a,b,.053);
   for(const [a,b] of pairs(ref.joists.map(j=>j.b)))bar('brace',a,b,.053);
   for(const {p,type,sector,row} of ref.subfloor)prism('board',p,floor,.027,{type,sector,row});
   continue;
  }
  // Non-reference layouts are geometric studies. Split a re-entrant outline
  // into triangles if a fan from its centre would cross an external wall.
  const centre=mean(ring);
  const sides=pairs(ring);
  const turn=sides.map(([a,b])=>cross(sub(b,a),sub(centre,a))[1]);
  const fan=turn.every(n=>n< -1e-8)||turn.every(n=>n>1e-8);
  const triangles=fan?sides.map(([a,b])=>[a,b,centre]):
   T.ShapeUtils.triangulateShape(ring.map(to2),[]).map(t=>t.map(i=>ring[i]));
  if(scaled){
   const {x:sx,z:sz}=m.hd6Scale;
   const supports=scaled.piles.map(({x,z,central})=>({p:[x*sx,0,z*sz],central}));
   belt(supports.filter(s=>!s.central).map(s=>s.p));
   for(const {p,central} of supports)support(p,central);
  }else belt(ring);
  for(const [a,b] of sides){
   const count=Math.ceil(dist(a,b)/2.5);
   if(!scaled)for(let j=0;j<count;j++)support(mix(a,b,j/count),false);
   bar('brace',a,b,.053);
  }
  if(fan&&!scaled)support(centre,true);
  const seen=new Set();
  for(const triangle of triangles){
   let [a,b,c]=triangle;
   if(!fan){
    const edges=pairs(triangle);
    [a,b]=edges.sort(([a,b],[c,d])=>dist(c,d)-dist(a,b))[0];
    c=triangle.find(q=>q!==a&&q!==b);
   }
   for(const q of [a,b]){
    const key=[q.join(','),c.join(',')].sort().join('|');
    if(seen.has(key)||(!fan&&sides.some(([s,t])=>s===q&&t===c||s===c&&t===q)))continue;
    seen.add(key);
    bar('joist',fan?mix(c,q,Math.min(.5,.14/dist(c,q))):c,q,.053);
   }
   const h=Math.abs(cross(unit(sub(b,a)),sub(c,a))[1]);
   if(h<1e-5)continue;
   sector++;
   const count=Math.ceil(h/.166);
   for(let i=0;i<count;i++){
    const u=i*.166/h,v=Math.min(1,u+.161/h);
    if((v-u)*h<1e-5)continue;
    const points=[mix(a,c,u),mix(b,c,u),...(v===1?[c]:[mix(b,c,v),mix(a,c,v)])];
    prism('board',points,floor,.027,{type:'С'+sector,sector,row:count-i});
   }
  }
 }
 // Continue the HD6 sector method outside the wall. The outside walking
 // surface stays at threshold level, independent of the wet floor layers.
 const terrace=result.terrace={boards:[],joists:[],beams:[],piles:[],caps:[],width:accessories.deck??0};
 if(terrace.width>0){
  const xyz=p=>[p.x,0,p.y],level=deckTop-.027,seat=level-.161;
  let index=0;
  const seen=new Set();
  function runner(kind,a,b,width,top){
   const length=a.distanceTo(b);
   if(length<.0001)return;
   const key=[a,b].map(p=>p.toArray().map(x=>x.toFixed(5)).join('/')).sort().join(':');
   if(seen.has(key))return;
   seen.add(key);
   const v=b.clone().sub(a).normalize(),n=new T.Vector2(v.y,-v.x).multiplyScalar(width/2);
   prism(kind,[a.clone().add(n),b.clone().add(n),b.clone().sub(n),a.clone().sub(n)].map(xyz),
    top,.161,{length,width,terrace:true});
  }
  for(const plan of plans??deckPlan(m,terrace.width)){
   for(const {p,u,sector,row,width} of terraceBoards(plan,plan.width)){
    const points=p.map(xyz),along=[u.x,0,u.y];
    const xs=p.map(q=>q.dot(u));
    prism('board',points,deckTop,.027,{terrace:true,sector:index+sector,row,width,along,
     type:'Т'+(index+sector),length:Math.max(...xs)-Math.min(...xs)});
   }
   index+=plan.ring.length;
   for(const {a,b,c,d} of plan.strips){
    const count=Math.ceil(Math.max(a.distanceTo(b),d.distanceTo(c))/.6);
    for(let i=0;i<=count;i++)runner('joist',a.clone().lerp(b,i/count),d.clone().lerp(c,i/count),.053,level);
   }
   for(const [a,b] of pairs(plan.support))runner('beam',a,b,.108,seat);
   for(const p of plan.piles){
    const x=p.x,z=p.y,head=seat-.161;
    const disk=r=>Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),0,z+r*Math.sin(i*Math.PI/8)]);
    prism('cap',disk(.10),head,.012,{x,z,terrace:true});
    prism('pile',disk(.055),head-.012,head-.012-deckGround-relief(x,z)+.06,{x,z,terrace:true});
   }
  }
 }
 return result;
}

// Merge faces by finish. The individual unmerged solids remain available to
// the PDF and SketchUp writers, even for large compositions.
export function baseMeshes(base,finishes){
 const group=new T.Group(),batches=new Map();
 for(const part of base.parts){
  const key=part.terrace&&part.kind==='board'?'terrace':part.kind==='layer'?'floor':['pile','cap'].includes(part.kind)?'steel':'beam';
  if(!batches.has(key))batches.set(key,{positions:[],uv:[],colors:[]});
  const batch=batches.get(key);
  const origin=part.p[0],u=part.along??unit(sub(part.p[1],origin));
  const seed=part.terrace&&part.kind==='board'?(part.sector*103+part.row*197)%37:0;
  for(const [i,face] of part.surfaces.entries()){
   // Where the finish runs to the shell, only the floor owns the visible
   // walking plane. Retain the complete starter solid in the parts list.
   if(i===0&&part.coveredTop)continue;
   const tris=i<2&&part.kind==='layer'?T.ShapeUtils.triangulateShape(face.map(to2),[]):
    Array.from({length:face.length-2},(_,j)=>[0,j+1,j+2]);
   for(const tri of tris){
    if(i<2&&part.kind==='layer'&&i===0)tri.reverse();
    for(const k of tri){
     const p=face[k],[x,y,z]=sub(p,origin);
     batch.positions.push(...p);batch.uv.push((x*u[0]+z*u[2])*.7+seed*.117,(x*u[2]-z*u[0]+y)*4+seed*.147);
     if(key==='terrace'){
      const shade=(.78+seed*.008)*(i===0?1:.64);
      batch.colors.push(shade,shade,shade);
     }
    }
   }
  }
 }
 for(const [key,b] of batches){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
  if(b.colors.length)geo.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,finishes[key]??finishes.beam);mesh.name=key==='floor'?'interiorFloor':'base-'+key;
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
 }
 return group;
}
