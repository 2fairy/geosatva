import {finishes} from './facade-finish.js';
import {Vector3} from 'three';
import {zomeSkin} from './zome-skin.js';
import {skirtFacets} from './skirt-finish.js';
import {frameAudit} from './frame-audit.js';
import {serviceBays} from './lower-belt.js';
import {constructionBase} from './construction-base.js';
// The editor works in metres with Y up. SketchUp stores inches, with Z up.
// A proper rotation keeps the handedness (and front/back of cut faces).
import {add,mul,dist,mag,cross,sub} from './geometry.js';
import {catalogue} from './sheets.js';
import {classifyPanels} from './strict-panels.js';
import {singleLoop} from './panel-outline.js';
import {railProblem} from './joint-focus.js';
const skp=([x,y,z])=>[x/.0254,-z/.0254,y/.0254];
const data=attributes=>({attributeDictName:'Грань',attributes});
const surface=(group,points,material)=>group.addFace(points.map(skp),{material,backMaterial:material,autoTriangulate:false});
// Adjacent clipping planes can compute the same node a few ulps apart.
// SketchUp identifies vertices by exact coordinates, so share a representative
// inside each group only. The threshold is 10 nanometres in world space.
function body(group,surfaces,material){
 const verts=[];
 const weld=p=>{const q=verts.find(q=>dist(p,q)<1e-8);if(q)return q;verts.push(p);return p};
 for(const face of surfaces){
  const ring=[...new Set(face.map(weld))];
  if(ring.length<3)continue;
  const normal=ring.slice(2).reduce((n,p,i)=>add(n,cross(sub(ring[i+1],ring[0]),sub(p,ring[0]))),[0,0,0]);
  if(mag(normal)>1e-12)surface(group,ring,material);
 }
}
function cuts(s,side){
 return s.valid?s['end'+side+'Planes'].map(p=>({miter:p.miter,tilt:p.tilt,...(p.butt?{butt:true,mates:p.mates.map(i=>i+1),pointM:p.point}:{}),contactMM2:p.contactArea,neighbour:p.neighbour==null?null:p.neighbour+1})):[]
}
export function modelSKP(m,writer,accessories){
 const rails=m.rails.rails,posts=m.postStudy?.posts??[],panels=m.opening?new Map(m.faces.filter(f=>!f.bottom).map(f=>[f.faceKey,{}])):classifyPanels(m),labels=catalogue(m).items;
 const create=writer.createVff??writer.create;
 const audit=frameAudit(m),checks=new Map(audit.rows.map(r=>[r.index,r]));
 const checked=index=>{const r=checks.get(index);return {mark:r.mark,geometryIssues:r.issues.join(' · '),geometryContacts:JSON.stringify(r.contacts.map(i=>checks.get(i).mark))}};
 const b=create(data({geometryMembers:audit.rows.length,geometryWarnings:audit.bad,railCount:rails.length,panelCount:panels.size,postCount:posts.length,
  ...(m.postStudy?.type==='tower'?{postType:'tower',postStatus:m.postStudy.status,postReason:m.postStudy.reason??''}:{}),
  missingPanels:m.strictPanels?.missing??0,geometryCheckedOnly:1,
  validation:JSON.stringify(m.opening?{opening:true,verified:false}:m.rails.validation),dimensionsM:JSON.stringify(m.dim),
  unified:JSON.stringify(m.strictPanels?.unified??[])}));
 if(!writer.createVff)b.setDocumentOptions?.({lengthUnit:2,lengthPrecision:1});
 const wood=b.addMaterial('Дерево',[222,155,78]),warning=b.addMaterial('Проверить стык',[220,82,48]);
 const {color}=finishes[m.facadeFinish]??finishes.silver;
 const shell=b.addMaterial('Оболочка',[color>>16,(color>>8)&255,color&255],{opacity:.25}),support=b.addMaterial('Стойки',[151,102,56]);
 const skirtWood=b.addMaterial('Деревянные панели ZOME',[230,207,170]);
 const glass=m.glassCells?.size||m.opening?.fillings?.some(q=>q.material==='glass')?b.addMaterial('Стекло',[137,202,223],{opacity:.42}):null;
 const timber=b.addLayer('Рейки'),skin=b.addLayer('Панели',{hidden:true});
 const axes=rails.some(r=>!r.solid.valid)?b.addLayer('Оси непостроенных реек',{color:[220,82,48]}):null;
 const supports=posts.length?b.addLayer('Стойки'):null;
 // Keep the frame visible initially. Users can turn on the separate panel tag.
 // Set a camera that also accommodates disconnected branches.
 if(b.setCamera&&m.bounds?.flat().every(Number.isFinite)){
  const mid=m.bounds.map(([a,b])=>(a+b)/2),span=Math.hypot(...m.bounds.map(([a,b])=>b-a));
  if(span>0)b.setCamera(skp(add(mid,mul([.94,.82,1.24],span))),skp(mid),{up:[0,0,1],fov:42})
 }
 for(const r of rails){
  const s=r.solid,number=r.index+1,issue=checks.get(r.index).issues.length>0||railProblem(r),name=(s.valid?'Рейка ':'Ось рейки ')+number;
  const attributes={...checked(r.index),type:'rail',number,status:!s.valid?'axis-only':issue?'review':'ok',
   ...(r.edgewise?{edgewise:1,blankWidthMM:r.bundle?.width??r.depth,blankDepthMM:r.bundle?.depth??r.width}:{}),
   ...(r.bundle?{memberCount:3,pieceLengthsMM:JSON.stringify(r.pieceLengths??[]),fastenersChecked:0}:{}),
   owners:r.owners.join(','),widthMM:r.width,depthMM:r.depth,axisLengthMM:dist(r.a,r.b)*1000,
   issues:r.issues.join(','),clashes:r.clashes.map(i=>i+1).join(','),noContact:r.noContact,
   unsupportedEnds:[s.endAContact,s.endBContact].filter(e=>e?.contactArea===0).length,
   limitedSection:Number(!!s.limitedSection),groundCut:Number(!!s.groundCut),
   ...(s.valid?{stockLengthMM:r.stockLength,endA:JSON.stringify(cuts(s,'A')),endB:JSON.stringify(cuts(s,'B'))}:{})};
  b.addGroup(g=>{
   if(s.valid&&r.bundle){
    for(const [i,piece] of s.pieces.entries()){
     g.addGroup(part=>body(part,piece,issue?warning:wood),{
      name:name+' · '+(i===2?'низ':'ребро '+(i+1)),
      ...data({member:i+1,lengthMM:r.pieceLengths[i],widthMM:i===2?r.width:r.bundle.depth,depthMM:i===2?r.bundle.depth:r.bundle.width})
     });
    }
   }else if(s.valid)body(g,s.surfaces,issue?warning:wood);
   else g.addPolyline([skp(r.a),skp(r.b)])
  },{name,layer:s.valid?timber:axes,...data(attributes)})
 }
 const skinGeometry=zomeSkin(m,new Set(m.opening?.excludedCells??[]));
 if(skinGeometry.flashing.length)b.addGroup(g=>body(g,skinGeometry.flashing,shell),{name:'ZOME · капельники, колпак и накладки',layer:skin});
 const outlines=new Map();
 for(const f of m.faces)if(!f.bottom&&!outlines.has(f.faceKey))outlines.set(f.faceKey,{f,edges:[]});
 for(const e of m.edges)for(const key of e.signature.split(','))outlines.get(key)?.edges.push(e);
 let i=0;
 for(const [faceKey,{f,edges}] of outlines){
  const item=labels[i++],label=item.group,entry=panels.get(faceKey),finish=item.glass?glass:m.system==='zome'&&f.kind==='triangle'?skirtWood:shell;
  const wall=f.firstFloor?{firstFloor:1,wallBay:f.wallBay,host:f.host}:{};
  const name=(f.firstFloor?'Панель этажа ':'Панель ')+i+' · '+label;
  const relief=f.skirt&&m.system==='zome';
  if(m.opening){
   const fragments=m.faces.filter(q=>q.faceKey===faceKey&&!q.bottom);
   b.addGroup(g=>{for(const q of fragments){
    const facets=relief?skirtFacets(q):[];
    if(facets.length)for(const triangle of facets)surface(g,triangle,skirtWood);
    else surface(g,skinGeometry.panels.get(q.faceKey)?.p??q.p,finish);
   }},
    {name,layer:skin,...data({...wall,type:'panel',number:i,label,faceKey,glazed:Number(item.glass)})});
   continue;
  }
  const ring=skinGeometry.panels.get(faceKey)?.p??entry?.outline??singleLoop(edges,f.n);
  if(!ring?.length)throw Error('Не удалось восстановить контур панели '+label);
  const facets=relief?skirtFacets(f):[];
  b.addGroup(g=>{if(facets.length)for(const triangle of facets)surface(g,triangle,skirtWood);
   else surface(g,ring,finish)},
   {name,layer:skin,
   ...data({...wall,type:'panel',number:i,label,faceKey,glazed:Number(item.glass),family:f.kind,owner:f.id,corners:ring.length})})
 }
 if(m.opening){
  const layer=b.addLayer('Каркас входа');
  const lining=m.opening.lining;
  if(lining){
   const finish=b.addLayer('Обшивка входа',{hidden:true});
   if(m.opening.reference){
    const world=p=>new Vector3(...p).applyMatrix4(lining.matrix).toArray();
    for(const [parts,layer,material] of [[m.opening.panels.reveals,skin,shell],[lining.parts,finish,wood]]){
     for(const part of parts){
      const ring=part.edges.map(e=>world(e.a));
      b.addGroup(g=>body(g,[ring],material),{name:part.mark+' · '+part.kind,layer,
       ...data({type:'entry-sheet',mark:part.mark,areaM2:part.area})});
     }
    }
    const wraps=m.opening.panels.finish.flatMap(p=>p.triangles.map(t=>t.points.map(world)));
    if(wraps.length)b.addGroup(g=>body(g,wraps,shell),{name:'Облицовка каркаса входа',layer:skin});
   }
   for(const [name,points] of [['Торцы проёма',lining.returns],['Внутренняя обшивка входа',lining.trim??lining.panels]]){
    if(!points.length)continue;
    const triangles=[];
    for(let i=0;i<points.length;i+=9)triangles.push([0,3,6].map(j=>
     new Vector3().fromArray(points,i+j).applyMatrix4(lining.matrix).toArray()));
    b.addGroup(g=>body(g,triangles,wood),{name,layer:finish,...data({type:'lining',schematic:1})});
   }
  }
  if(m.opening.fillings?.length){
   const door=b.addLayer('Заполнение входа'),metal=b.addMaterial('Фурнитура',[90,95,101]);
   for(const q of m.opening.fillings)b.addGroup(g=>body(g,q.surfaces,q.material==='glass'?glass:q.material==='steel'?metal:wood),
    {name:q.name,layer:door,...data({type:'filling',finish:q.material})});
  }
  for(const [i,part] of m.opening.members.entries())b.addGroup(g=>body(g,part.surfaces,checks.get(-i-1).issues.length?warning:wood),{
   name:part.name,layer,...data({...checked(-i-1),type:'entry',volumeM3:part.volume})});
  for(const [i,faces] of m.opening.skins.entries())if(i||!m.opening.reference)b.addGroup(g=>body(g,faces,shell),{
   name:i?'Козырёк':'Откосы входа',layer:skin});
 }
 for(const [i,p] of posts.entries()){
  b.addGroup(g=>body(g,p.surfaces,support),{name:'Стойка '+(i+1),layer:supports,
   ...data({...checked(-1-i-(m.opening?.members.length??0)),type:'post',number:i+1,owner:p.owner,...(p.tower!=null?{tower:p.tower,floorMM:p.base[1]*1000}:{}),rail:p.railIndex+1,widthMM:p.width,depthMM:p.depth,heightMM:p.height*1000,contactMM2:p.contactArea})})
 }
 if(m.lowerBelt?.reserve){
  const zone=b.addLayer(m.firstFloor?'Первый этаж · резерв под коммуникации':'Юбка · резерв под коммуникации',{hidden:true}),tone=b.addMaterial('Резерв',[70,162,210],{opacity:.5});
  for(const bay of serviceBays(m))if(bay.outline.length)b.addGroup(g=>surface(g,bay.outline,tone),
   {name:'Резерв · '+bay.key,layer:zone,...data({type:'service-zone',faceKey:bay.key,heightMM:m.lowerBelt.reserve*1000})});
 }
 if(accessories){
  const base=constructionBase(m,accessories);
  const tags=new Map(),steel=b.addMaterial('Сталь основания',[80,89,95]),floor=b.addMaterial('Пол',[178,177,170]);
  for(const part of base.parts){
   const {id,name,kind,thickness,surfaces}=part;
   if(!tags.has(name))tags.set(name,b.addLayer('Основание · '+name));
   const material=kind==='layer'||part.wet===true?floor:['pile','cap','flashing'].includes(kind)?steel:wood;
   b.addGroup(g=>body(g,surfaces,material),{name:id+' · '+name,layer:tags.get(name),
    ...data({type:kind,id,thicknessMM:thickness*1000,geometryStudy:1,
     ...(part.terrace?{terrace:1,...(part.width?{widthMM:part.width*1000}:{})}:{}),
     ...(part.sector?{sector:part.sector,row:part.row,profile:part.type}:{}),
     ...(part.length?{lengthMM:part.length*1000}:{})})});
  }
  const approach=m.opening?.approach;
  if(approach?.parts.length){
   const layer=b.addLayer('Основание · Лестница входа');
   for(const {id,name,kind,step,width,depth,height,surfaces} of approach.parts){
    b.addGroup(g=>body(g,surfaces,wood),{name:id+' · '+name,layer,
     ...data({type:'approach',kind,id,step,widthMM:width*1000,depthMM:depth*1000,
      heightMM:height*1000,geometryStudy:1})});
   }
  }
 }
 return b.toBytes()
}
