import {terraceBoards,terraceLayout,plankRows} from './terrace-layout.js';
import {relief} from './terrain.js';
import * as T from 'three';
import {entryAnchor} from './entry-preview.js';
import {deckPlan,deckGround,deckTop} from './deck.js';
import {hd6Reference,hd6Finish} from './hd6-reference.js';
import {add,sub,mul,dist,mean,unit,cross,dot} from './geometry.js';

const pairs=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const to2=p=>new T.Vector2(p[0],p[2]);
const at=(p,h)=>[p[0],h,p[2]];
const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const up=[0,1,0];
const names={flashing:'Примыкание входа',vestibuleFloor:'Пол тамбура',threshold:'Добор пола у порога',starter:'Стартовый брус',pile:'Свая',cap:'Оголовок',beam:'Обвязка',brace:'Распорка',joist:'Лага',board:'Доска',layer:'Слой',sleeper:'Подкладной брус сухого пола'};
const codes={flashing:'ПВ',vestibuleFloor:'ПТ',threshold:'ДП',starter:'СБ',pile:'СВ',cap:'ОГ',beam:'ОБ',brace:'РС',joist:'ЛГ',board:'ДС',layer:'СЛ',sleeper:'ПБ'};

// All sizes are in metres. The finished walking plane is the datum for the
// portal, the walls and the stair. A dry floor omits the entire wet build-up.
export function constructionBase(model,accessories={},plans=null,entry=model.opening){
 const m=model.source??model;
 const ref=m.hd6?hd6Reference():null;
 const result={parts:[],flashings:[],vestibuleFloors:[],thresholds:[],starters:[],piles:[],caps:[],beams:[],braces:[],joists:[],boards:[],layers:[],sleepers:[],reference:!!ref};
 const layers=accessories?.heatedFloor===false?[]:hd6Finish;
 const floor=-layers.reduce((v,s)=>v+s.depth,0),lag=layers.length?floor-.027:-.129,beam=lag-.161;
 const scaled=!ref&&m.hd6Scale?hd6Reference():null;
 const rings=ref?[ref.rim]:deckPlan(m,0).map(plan=>plan.ring.map(v=>[v.x,0,v.y]));
 const floorCuts=[];
 let sector=0;
 function prism(kind,points,top,thickness,extra={}){
  const p=points.map(q=>at(q,top)),bottom=top-thickness;
  if(!T.ShapeUtils.isClockWise(p.map(to2)))p.reverse();
  const base=p.map(q=>at(q,bottom));
  const surfaces=[p,base.toReversed(),...pairs(p).map(([a,b],i)=>[b,a,base[i],base[(i+1)%p.length]])];
  const list=(extra.terrace?result.terrace:result)[kind+'s'];
  const id=(extra.terrace?'Т':'')+codes[kind]+'-'+(list.length+1);
  if(extra.width&&extra.length){
   const along=extra.along??(extra.a&&extra.b?unit(sub(extra.b,extra.a)):null);
   if(along){
    const stations=p.map(v=>dot(v,along));
    extra.length=Math.max(...stations)-Math.min(...stations);
   }
  }
  const part={id,kind,name:(extra.terrace?'Терраса · ':'')+names[kind],p,top,bottom,thickness,surfaces,...extra};
  list.push(part);result.parts.push(part);
 }
 function trim(poly,normal,point){
  const out=[];
  for(const [a,b] of pairs(poly)){
   const u=dot(sub(a,point),normal),v=dot(sub(b,point),normal);
   if(u>=-1e-10)out.push(a);
   if(u*v<0&&Math.abs(u)>1e-10&&Math.abs(v)>1e-10)out.push(mix(a,b,u/(u-v)));
  }
  return out;
 }
 function bar(kind,a,b,width,planes=[]){
  if(dist(a,b)<1e-5)return;
  const side=mul(unit(cross(up,sub(b,a))),width/2);
  const top=kind==='beam'?beam:lag;
  let outline=[add(a,side),add(b,side),sub(b,side),sub(a,side)];
  for(const [n,p] of planes)outline=trim(outline,n,p);
  if(outline.length<3)return;
  prism(kind,outline,top,.161,
   {a:at(a,top),b:at(b,top),length:dist(a,b),width});
 }
 function support([x,,z],central){
  const disk=r=>Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),0,z+r*Math.sin(i*Math.PI/8)]);
  const head=central?beam:beam-.161;
  prism('pile',disk(.055),head-.012,head-.012-deckGround,{x,z,central});
  prism('cap',disk(central?.375:.10),head,.012,{x,z,central});
 }
 // Offset each closed course at the intersection of its adjacent edge
 // lines, so both faces at every corner share the same mitre plane.
 function course(points,kind,lo,hi,top,terrace=false){
  const normals=pairs(points).map(([a,b])=>unit(cross(up,sub(b,a))));
  const offset=(v,i,d)=>{
   const a=normals[(i+points.length-1)%points.length],b=normals[i];
   return add(v,mul(add(a,b),d/Math.max(1e-8,1+a[0]*b[0]+a[2]*b[2])));
  };
  for(const [i,a] of points.entries()){
   const j=(i+1)%points.length,b=points[j];
   prism(kind,[offset(a,i,lo),offset(b,j,lo),offset(b,j,hi),offset(a,i,hi)],top,.161,
    {a:at(a,top),b:at(b,top),length:dist(a,b),width:hi-lo,terrace});
  }
 }
 function belt(points){
  course(points,'beam',-.027,.027,beam);
  course(points,'beam',.027,.081,beam);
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
  // The straight HD6 door bridges two angled sectors. Close the step
  // from floor to terrace with a separate plate on either side of the
  // centre mitre. The wings continue to the first row of terrace boards.
  const reveal=plankRows(plans?.[0]?.width??accessories.deck??0)[0]?.start??0;
  const deckEdge=entry?.reference?inset(-reveal):null;
  const inwardPlanes=points=>{
   const cw=Math.sign(pairs(points).reduce((s,[a,b])=>s+a[0]*b[2]-a[2]*b[0],0));
   return pairs(points).map(([a,b])=>[mul(unit(cross(sub(b,a),up)),cw),a]);
  };
  const boundaries=inwardPlanes(inner);
  const wet=layers.length>0;
  // Reference boards stop at the inboard edge of the full 129 mm starter.
  // In generic wet-floor layouts the starter bears on the continuous subfloor.
  const firstJoist=result.joists.length;
  function drySupports(){
   if(wet)return;
   for(const joist of result.joists.slice(firstJoist)){
    const centre=mean(joist.p);
    // Clip only the local sides of a concave perimeter.
    const cuts=boundaries.filter(([n,p])=>{
     const initial=dot(n,sub(centre,p));
     return initial>-.108 && joist.p.some(v=>Math.abs(dot(n,sub(v,p)))<.22);
    });
    const outline=cuts.reduce((poly,[n,p])=>trim(poly,n,p),joist.p);
    if(outline.length>=3)prism('sleeper',outline,-.027,-.027-lag,
      {a:joist.a,b:joist.b,width:joist.width,length:joist.length});
   }
  }
  const starterDepth=(ref||scaled||!wet) ? .129 : Math.min(.129,-floor);
  for(const [i,[a,b]] of pairs(outer).entries()){
   const c=inner[i],d=inner[(i+1)%ring.length];
   if(dist(a,b)<1e-5||dist(c,d)<1e-5)continue;
   const intervals=[[0,1]];
   if(anchor){
    const rel=p=>to2(p).sub(anchor.point),x=p=>entry?.cut?entry.cut.local(p)[0]:rel(p).cross(anchor.axis);
    const l=x(a),r=x(b),half=(accessories.openingWidth??1.04)/2+.05;
    if(Math.abs(l-r)>1e-8){
     const span=entry?.cut?.starterSpan??entry?.thresholdSpan??[-half,half];
     const [lo,hi]=span.map(value=>(value-l)/(r-l)).sort((u,v)=>u-v);
     const mid=mix(a,b,(Math.max(lo,0)+Math.min(hi,1))/2);
     const near=entry?.cut?Math.abs(entry.cut.local(mid)[2])<1.85:Math.abs(rel(mid).dot(anchor.axis))<1.85;
     if(hi>0&&lo<1&&near){
      intervals.length=0;
      if(entry?.cut&&entry.thresholdSpan){
       // Fill only the missing strip between the finished floor and the
       // outside deck. Share the starter's end cuts at both jambs.
       const u=Math.max(0,lo),v=Math.min(1,hi),j=(i+1)%ring.length;
       if(dist(a,b)*(v-u)>1e-5)prism('threshold',[
        mix(ring[i],ring[j],u),mix(ring[i],ring[j],v),mix(c,d,v),mix(c,d,u)
       ],0,.027,{wet});
       if(deckEdge&&Number.isFinite(entry.cut.sillFront)){
        const rim=t=>mix(ring[i],ring[j],t);
        const outward=[anchor.axis.x,0,anchor.axis.y];
        const nose=t=>{
         const p=rim(t),depth=entry.cut.sillFront-entry.cut.local(p)[2];
         // Follow the taper from the M cassette to the door box.
         // Keep the same overhang at both ends of the sloping return.
         const side=x(p)<0?0:1;
         const shift=Math.abs(x(p))<1e-7?0:entry.thresholdSpan[side]-span[side];
         return add(add(p,mul(outward,depth)),mul([outward[2],0,-outward[0]],shift));
        };
        // The room finish meets the back of the straight jamb. The
        // triangular infill displaces the terrace boards below it.
        const footprint=[rim(u),rim(v),nose(v),nose(u)];
        const back=add(rim(u),mul(outward,entry.cut.sillBack-entry.cut.local(rim(u))[2]));
        // The return slopes past the jamb. Cut the finish at the jamb
        // width and wrap the flashing around its exposed outside corner.
        const side=x(rim(u))+x(rim(v))<0?0:1;
        const stop=(entry.thresholdSpan[side]-l)/(r-l);
        const across=[outward[2],0,-outward[0]];
        let extension=trim(footprint,mul(outward,-1),back);
        let plate=trim(footprint,outward,back);
        if(stop>u&&stop<v&&entry.cut.local(rim(stop))[2]<entry.cut.sillBack-1e-8){
         const inward=mul(across,side?-1:1);
         extension=trim(extension,inward,rim(stop));
         const corner=add(rim(stop),mul(outward,entry.cut.sillBack-entry.cut.local(rim(stop))[2]));
         const atBack=p=>Math.abs(dot(sub(p,back),outward))<1e-8;
         plate=plate.flatMap(p=>{
          if(!atBack(p)||dot(sub(p,rim(stop)),inward)>=0)return [p];
          return dot(sub(rim(u),rim(stop)),inward)<0?[rim(u),rim(stop),corner]:[corner,rim(stop),rim(v)];
         });
        }
        if(extension.length>=3){
         prism('threshold',extension,0,.027,{wet});
         floorCuts.push(clipPlanes(extension));
        }
        prism('flashing',plate,0,-deckTop);
        for(const [end,cut] of [[0,u],[1,v]]){
         if(Math.abs(end-cut)<1e-8)continue;
         // The same mitre continues to the first terrace board.
         const run=sub(nose(cut),rim(cut));
         const lip=add(rim(cut),mul(run,-reveal/dot(normals[i],run)));
         const wing=[mix(a,b,cut),mix(a,b,end),deckEdge[end?j:i],lip];
         if(reveal>1e-8)wing.push(rim(cut));
         prism('flashing',wing,0,-deckTop);
        }
       }
      }
      if(lo>0)intervals.push([0,lo]);
      if(hi<1)intervals.push([hi,1]);
     }
    }
   }
   for(const [u,v] of intervals){
    const s=mix(a,b,u),t=mix(a,b,v);
    if(dist(s,t)<1e-5)continue;
    prism('starter',[s,t,mix(c,d,v),mix(c,d,u)],0,starterDepth,{a:s,b:t,length:dist(s,t),width:.065});
   }
  }
  let y=floor;
  for(const {name,depth} of layers){
   y+=depth;prism('layer',inner,Math.abs(y)<1e-9?0:y,depth,{name});
  }
  if(ref){
   const outline=ref.piles.filter(p=>!p.central).map(p=>[p.x,0,p.z]);
   belt(outline);
   for(const {x,z,central} of ref.piles)support([x,0,z],central);
   const ends=ref.joists.map(j=>j.b);
   const innerCourse=inwardPlanes(ends).map(([n,p])=>[n,add(p,mul(n,.0265))]);
   for(const {a,b} of ref.joists)bar('joist',a,b,.053,innerCourse);
   course(ref.joists.map(j=>j.b),'brace',-.0265,.0265,lag);
   for(const {p,type,sector,row} of ref.subfloor){
    const outline=boundaries.reduce((poly,[n,a])=>trim(poly,n,a),p);
    if(outline.length>=3)prism('board',outline,floor,.027,{type,sector,row});
   }
   drySupports();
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

  }
  course(inset(.0265),'brace',-.0265,.0265,lag);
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
    const cuts=[];
    for(const [n,p] of inwardPlanes(ring)){
     if(Math.abs(dot(sub(q,p),n))<1e-7)cuts.push([n,add(p,mul(n,.053))]);
    }
    if(fan){
     const idx=ring.indexOf(q),axis=unit(sub(q,c));
     for(const j of [(idx+ring.length-1)%ring.length,(idx+1)%ring.length]){
      const other=unit(sub(ring[j],c));
      if(dist(axis,other)>1e-8)cuts.push([unit(sub(axis,other)),c]);
     }
    }
    const start=fan?mix(c,q,Math.min(.5,Math.max(.14,.03/Math.sin(Math.PI/ring.length))/dist(c,q))):c;
    bar('joist',start,q,.053,cuts);
   }
   const h=Math.abs(cross(unit(sub(b,a)),sub(c,a))[1]);
   if(h<1e-5)continue;
   sector++;
   const count=Math.ceil(h/.166);
   for(let i=0;i<count;i++){
    const u=i*.166/h,v=Math.min(1,u+.161/h);
    if((v-u)*h<1e-5)continue;
    const points=[mix(a,c,u),mix(b,c,u),...(v===1?[c]:[mix(b,c,v),mix(a,c,v)])];
    const outline=wet&&!scaled?points:boundaries.filter(([n,p])=>[a,b].some(v=>Math.abs(dot(sub(v,p),n))<.108001)).reduce((poly,[n,p])=>trim(poly,n,p),points);
    if(outline.length>=3)prism('board',outline,floor,.027,{type:'С'+sector,sector,row:count-i});
   }
  }
  drySupports();
 }
 // Continue the HD6 sector method outside the wall. The outside walking
 // surface stays at threshold level, independent of the wet floor layers.
 const terrace=result.terrace={boards:[],joists:[],beams:[],piles:[],caps:[],width:accessories.deck??0};
 const hasArea=poly=>poly.length>=3&&Math.abs(T.ShapeUtils.area(poly.map(to2)))>1e-8;
 if(entry?.vestibuleFloor?.length){
  const reach=entry.dimensions.porchDepth+1;
  for(const plan of plans??deckPlan(m,0)){
   // Intersect the actual door footprint with the exterior of the base,
   // including where an oblique entrance spans two facade panels.
   for(const {a,b,c,d} of terraceLayout(plan.ring,reach).strips){
    const sector=[a,b,c,d].map(p=>[p.x,0,p.y]);
    const limits=clipPlanes(sector);
    for(const footprint of entry.vestibuleFloor){
     const polygon=limits.reduce((p,[n,a])=>trim(p,n,a),footprint);
     if(!hasArea(polygon))continue;
     prism('vestibuleFloor',polygon,0,.027-deckTop,{wet:layers.length>0});
     floorCuts.push(clipPlanes(polygon));
    }
   }
  }
 }
 function clipPlanes(poly){
  const middle=mean(poly);
  return pairs(poly).filter(([a,b])=>dist(a,b)>1e-8).map(([a,b])=>{
   const n=unit(cross(sub(b,a),up));
   return [dot(n,sub(middle,a))<0?mul(n,-1):n,a];
  });
 }
 function outsideFloor(poly,planes){
  if(planes.some(([n,a])=>poly.every(p=>dot(n,sub(p,a))<1e-9)))return [poly];
  // A cut plane can cross a distant board even if the bounded footprint
  // misses it. Only keep split pieces for a positive-area intersection.
  const original=poly,outside=[];
  for(const [n,a] of planes){
   const fragment=trim(poly,mul(n,-1),a);
   if(hasArea(fragment))outside.push(fragment);
   poly=trim(poly,n,a);
   if(!hasArea(poly))return [original];
  }
  return outside;
 }
 if(terrace.width>0){
  const xyz=p=>[p.x,0,p.y],level=deckTop-.027,seat=level-.161;
  let index=0;
  const seen=new Set();
  function runner(kind,a,b,width,top,limits=[]){
   const length=a.distanceTo(b);
   if(length<.0001)return;
   const key=[a,b].map(p=>p.toArray().map(x=>Math.round(x*1e5)).join('/')).sort().join(':');
   if(seen.has(key))return;
   seen.add(key);
   const v=b.clone().sub(a).normalize(),n=new T.Vector2(v.y,-v.x).multiplyScalar(width/2);
   let outline=[a.clone().add(n),b.clone().add(n),b.clone().sub(n),a.clone().sub(n)].map(xyz);
   for(const [normal,point] of limits)outline=trim(outline,normal,point);
   if(outline.length<3)return;
   prism(kind,outline,
    top,.161,{length,width,along:xyz(v),terrace:true});
  }
  for(const plan of plans??deckPlan(m,terrace.width)){
   for(const {p,u,sector,row,width} of terraceBoards(plan,plan.width)){
    const points=p.map(xyz),along=[u.x,0,u.y];
    const xs=p.map(q=>q.dot(u));
    const pieces=floorCuts.reduce((parts,planes)=>parts.flatMap(poly=>outsideFloor(poly,planes)),[points]);
    for(const piece of pieces)prism('board',piece,deckTop,.027,{terrace:true,sector:index+sector,row,width,along,
     type:'Т'+(index+sector),length:Math.max(...xs)-Math.min(...xs)});
   }
   index+=plan.ring.length;
   for(const {a,b,c,d} of plan.strips){
    const count=Math.ceil(Math.max(a.distanceTo(b),d.distanceTo(c))/.6);
    for(let i=0;i<=count;i++){
     const start=a.clone().lerp(b,i/count),end=d.clone().lerp(c,i/count);
     const axis=end.clone().sub(start),len=axis.length();
     const cuts=[];
     for(const [left,right,k] of [[a,d,0],[b,c,count]]){
      if(i===k||left.distanceTo(right)<1e-7)continue;
      const n=unit(cross(up,sub(xyz(right),xyz(left))));
      if(dot(n,sub(xyz(start),xyz(left)))<0)n.forEach((v,j)=>n[j]=-v);
      cuts.push([n,add(xyz(left),mul(n,.0265))]);
     }
     if(len>.055)runner('joist',start.addScaledVector(axis,.055/len),end,.053,level,cuts);
    }
   }
   course(plan.support.map(xyz),'beam',-.054,.054,seat,true);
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
  const key=part.terrace&&part.kind==='board'?'terrace':(part.kind==='layer'||part.wet===true)?'floor':['pile','cap','flashing'].includes(part.kind)?'steel':'beam';
  if(!batches.has(key))batches.set(key,{positions:[],uv:[],colors:[]});
  const batch=batches.get(key);
  const origin=part.p[0],u=part.along??unit(sub(part.p[1],origin));
  const seed=part.terrace&&part.kind==='board'?(part.sector*103+part.row*197)%37:0;
  for(const [i,face] of part.surfaces.entries()){

   const polygon=i<2&&(part.kind==='layer'||part.kind==='flashing');
   const tris=polygon?T.ShapeUtils.triangulateShape(face.map(to2),[]):
    Array.from({length:face.length-2},(_,j)=>[0,j+1,j+2]);
   for(const tri of tris){
    if(polygon&&i===0)tri.reverse();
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
