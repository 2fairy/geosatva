// The editor works in metres with Y up. SketchUp stores inches, with Z up.
// A proper rotation keeps the handedness (and front/back of cut faces).
import {add,mul,dist} from './geometry.js';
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
 for(const face of surfaces)surface(group,face.map(weld),material)
}
function cuts(s,side){
 return s.valid?s['end'+side+'Planes'].map(p=>({miter:p.miter,tilt:p.tilt,...(p.butt?{butt:true,mates:p.mates.map(i=>i+1),pointM:p.point}:{}),contactMM2:p.contactArea,neighbour:p.neighbour==null?null:p.neighbour+1})):[]
}
export function modelSKP(m,writer){
 const rails=m.rails.rails,posts=m.postStudy?.posts??[],panels=classifyPanels(m),labels=catalogue(m).items;
 const create=writer.createVff??writer.create;
 const b=create(data({railCount:rails.length,panelCount:panels.size,postCount:posts.length,
  ...(m.postStudy?.type==='tower'?{postType:'tower',postStatus:m.postStudy.status,postReason:m.postStudy.reason??''}:{}),
  missingPanels:m.strictPanels?.missing??0,geometryCheckedOnly:1,
  validation:JSON.stringify(m.rails.validation),dimensionsM:JSON.stringify(m.dim),
  unified:JSON.stringify(m.strictPanels?.unified??[])}));
 if(!writer.createVff)b.setDocumentOptions?.({lengthUnit:2,lengthPrecision:1});
 const wood=b.addMaterial('Дерево',[222,155,78]),warning=b.addMaterial('Проверить стык',[220,82,48]);
 const shell=b.addMaterial('Оболочка',[113,177,151],{opacity:.25}),support=b.addMaterial('Стойки',[151,102,56]);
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
  const s=r.solid,number=r.index+1,issue=railProblem(r),name=(s.valid?'Рейка ':'Ось рейки ')+number;
  const attributes={type:'rail',number,status:!s.valid?'axis-only':issue?'review':'ok',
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
 const outlines=new Map();
 for(const f of m.faces)if(!f.bottom&&!outlines.has(f.faceKey))outlines.set(f.faceKey,{f,edges:[]});
 for(const e of m.edges)for(const key of e.signature.split(','))outlines.get(key)?.edges.push(e);
 let i=0;
 for(const [faceKey,{f,edges}] of outlines){
  const label=labels[i++].group,entry=panels.get(faceKey);
  // One native face per panel. No fan diagonals, internal CSG edges or floor.
  const ring=entry?.outline??singleLoop(edges,f.n);
  if(!ring?.length)throw Error('Не удалось восстановить контур панели '+label);
  b.addGroup(g=>surface(g,ring,shell),{name:'Панель '+i+' · '+label,layer:skin,
   ...data({type:'panel',number:i,label,faceKey,family:f.kind,owner:f.id,corners:ring.length})})
 }
 for(const [i,p] of posts.entries()){
  b.addGroup(g=>body(g,p.surfaces,support),{name:'Стойка '+(i+1),layer:supports,
   ...data({type:'post',number:i+1,owner:p.owner,...(p.tower!=null?{tower:p.tower,floorMM:p.base[1]*1000}:{}),rail:p.railIndex+1,widthMM:p.width,depthMM:p.depth,heightMM:p.height*1000,contactMM2:p.contactArea})})
 }
 return b.toBytes()
}
